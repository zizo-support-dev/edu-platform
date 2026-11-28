<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Assignment;
use App\Models\Exam;
use App\Models\Subject;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PlatformTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    protected string $seeder = DatabaseSeeder::class;

    private function user(string $email): User
    {
        return User::where('email', $email)->firstOrFail();
    }

    private function actingAsEmail(string $email): User
    {
        $user = $this->user($email);
        Sanctum::actingAs($user);

        return $user;
    }

    public function test_login_returns_token_and_user(): void
    {
        $response = $this->postJson('/api/auth/login', [
            'email' => 'owner@edu.test',
            'password' => 'Passw0rd!',
        ]);

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user.role', 'system');

        $this->assertNotEmpty($response->json('data.token'));
    }

    public function test_inactive_user_cannot_login(): void
    {
        $this->user('student2@edu.test')->update(['is_active' => false]);

        $this->postJson('/api/auth/login', [
            'email' => 'student2@edu.test',
            'password' => 'Passw0rd!',
        ])->assertStatus(403);
    }

    public function test_role_permissions_are_enforced(): void
    {
        $this->actingAsEmail('student1@edu.test');
        $this->getJson('/api/admin/users')->assertStatus(403);
        $this->getJson('/api/teacher/dashboard')->assertStatus(403);

        $this->actingAsEmail('admin@edu.test');
        $this->getJson('/api/teacher/dashboard')->assertStatus(403);
        $this->getJson('/api/admin/users')->assertOk();

        $this->actingAsEmail('owner@edu.test');
        $this->getJson('/api/admin/dashboard')->assertOk();
    }

    public function test_only_system_owner_can_create_admins(): void
    {
        $payload = [
            'name' => 'أدمن تاني',
            'email' => 'admin9@edu.test',
            'password' => 'Passw0rd!',
            'role' => 'admin',
        ];

        $this->actingAsEmail('admin@edu.test');
        $this->postJson('/api/admin/users', $payload)->assertStatus(403);

        $this->actingAsEmail('owner@edu.test');
        $this->postJson('/api/admin/users', $payload)->assertStatus(201);
    }

    public function test_admin_can_add_subject_and_assign_people(): void
    {
        $this->actingAsEmail('admin@edu.test');

        $response = $this->postJson('/api/admin/subjects', [
            'name' => 'الفلسفة',
            'code' => 'PHIL',
            'icon' => '🧠',
            'color' => '#0ea5e9',
        ])->assertStatus(201);

        $subjectId = $response->json('data.id');
        $teacher = $this->user('teacher1@edu.test');
        $student = $this->user('student1@edu.test');

        $this->postJson("/api/admin/subjects/{$subjectId}/teachers", ['teacher_ids' => [$teacher->id]])->assertOk();
        $this->postJson("/api/admin/subjects/{$subjectId}/students", ['student_ids' => [$student->id]])->assertOk();

        $this->assertDatabaseHas('subject_teacher', ['subject_id' => $subjectId, 'teacher_id' => $teacher->id]);
        $this->assertDatabaseHas('enrollments', ['subject_id' => $subjectId, 'student_id' => $student->id]);

        $this->getJson('/api/admin/subjects')->assertOk();
        $this->assertSame(7, Subject::count());
    }

    public function test_homework_flow_from_creation_to_grading(): void
    {
        $teacher = $this->actingAsEmail('teacher1@edu.test');
        $subject = $teacher->taughtSubjects()->firstOrFail();

        $assignment = Assignment::where('subject_id', $subject->id)->firstOrFail();

        $this->actingAsEmail('student1@edu.test');
        $this->postJson("/api/student/assignments/{$assignment->id}/submit", [
            'content' => 'حل الواجب كامل',
        ])->assertOk();

        $this->assertDatabaseHas('submissions', [
            'assignment_id' => $assignment->id,
            'content' => 'حل الواجب كامل',
        ]);

        $this->actingAsEmail('teacher1@edu.test');
        $rows = $this->getJson("/api/teacher/assignments/{$assignment->id}/submissions")->assertOk()->json('data.rows');
        $studentRow = collect($rows)->firstWhere('status', 'pending');
        $this->assertNotNull($studentRow);

        $this->postJson("/api/teacher/submissions/{$studentRow['submission_id']}/grade", [
            'score' => 9,
            'feedback' => 'ممتاز',
        ])->assertOk();

        $this->actingAsEmail('student1@edu.test');
        $grades = $this->getJson('/api/student/grades')->assertOk()->json('data');
        $mathRow = collect($grades)->firstWhere('subject_id', $subject->id);
        $this->assertNotNull($mathRow);
        $this->assertGreaterThan(0, $mathRow['homework']['graded']);
    }

    public function test_exam_is_auto_graded(): void
    {
        $teacher = $this->actingAsEmail('teacher1@edu.test');
        $subject = $teacher->taughtSubjects()->firstOrFail();
        $exam = Exam::where('subject_id', $subject->id)->firstOrFail();

        $this->actingAsEmail('student1@edu.test');
        $start = $this->postJson("/api/student/exams/{$exam->id}/start")->assertOk()->json('data');

        $attemptId = $start['attempt_id'];
        $questions = collect($start['questions']);
        $this->assertCount(3, $questions);

        $answers = [];
        foreach ($questions as $question) {
            if ($question['type'] === 'mcq') {
                $answers[] = ['question_id' => $question['id'], 'answer' => $question['options'][1]];
            } elseif ($question['type'] === 'true_false') {
                $answers[] = ['question_id' => $question['id'], 'answer' => 'صح'];
            } else {
                $answers[] = ['question_id' => $question['id'], 'answer' => 'إجابة غلط'];
            }
        }

        $result = $this->postJson("/api/student/attempts/{$attemptId}/submit", ['answers' => $answers])
            ->assertOk()
            ->json('data');

        $this->assertSame(3.0, (float) $result['score']);
        $this->assertSame(5.0, (float) $result['total_marks']);
        $this->assertSame(60.0, (float) $result['percent']);
        $this->assertTrue($result['passed']);
        $this->assertCount(3, $result['details']);
    }

    public function test_student_cannot_retake_a_submitted_exam(): void
    {
        $teacher = $this->actingAsEmail('teacher1@edu.test');
        $subject = $teacher->taughtSubjects()->firstOrFail();
        $exam = Exam::where('subject_id', $subject->id)->firstOrFail();

        $this->actingAsEmail('student1@edu.test');
        $attemptId = $this->postJson("/api/student/exams/{$exam->id}/start")->json('data.attempt_id');
        $this->postJson("/api/student/attempts/{$attemptId}/submit", ['answers' => []])->assertOk();

        $this->postJson("/api/student/exams/{$exam->id}/start")->assertStatus(409);
    }

    public function test_teacher_cannot_touch_a_subject_he_does_not_teach(): void
    {
        $this->actingAsEmail('teacher1@edu.test');
        $foreignSubject = Subject::where('code', 'SCI')->firstOrFail();

        $this->postJson('/api/teacher/exams', [
            'subject_id' => $foreignSubject->id,
            'title' => 'امتحان مش من حقي',
        ])->assertStatus(403);

        $this->postJson('/api/teacher/live-sessions', [
            'subject_id' => $foreignSubject->id,
            'title' => 'حصة',
            'starts_at' => now()->addDay()->toDateTimeString(),
            'meeting_url' => 'https://meet.google.com/abc-defg-hij',
        ])->assertStatus(403);
    }

    public function test_student_only_sees_enrolled_subjects(): void
    {
        $student = $this->user('student1@edu.test');
        $student->enrolledSubjects()->detach();

        $this->actingAsEmail('student1@edu.test');
        $this->getJson('/api/subjects')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/student/assignments')->assertOk()->assertJsonCount(0, 'data');
    }
}
