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
        $response = $this->postJson('/v1/auth/login', [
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

        $this->postJson('/v1/auth/login', [
            'email' => 'student2@edu.test',
            'password' => 'Passw0rd!',
        ])->assertStatus(403);
    }

    public function test_role_permissions_are_enforced(): void
    {
        $this->actingAsEmail('student1@edu.test');
        $this->getJson('/v1/admin/users')->assertStatus(403);
        $this->getJson('/v1/teacher/dashboard')->assertStatus(403);

        $this->actingAsEmail('admin@edu.test');
        $this->getJson('/v1/teacher/dashboard')->assertStatus(403);
        $this->getJson('/v1/admin/users')->assertOk();

        $this->actingAsEmail('owner@edu.test');
        $this->getJson('/v1/admin/dashboard')->assertOk();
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
        $this->postJson('/v1/admin/users', $payload)->assertStatus(403);

        $this->actingAsEmail('owner@edu.test');
        $this->postJson('/v1/admin/users', $payload)->assertStatus(201);
    }

    public function test_admin_can_add_subject_and_assign_people(): void
    {
        $this->actingAsEmail('admin@edu.test');

        $response = $this->postJson('/v1/admin/subjects', [
            'name' => 'الفلسفة',
            'code' => 'PHIL',
            'icon' => '🧠',
            'color' => '#0ea5e9',
        ])->assertStatus(201);

        $subjectId = $response->json('data.id');
        $teacher = $this->user('teacher1@edu.test');
        $student = $this->user('student1@edu.test');

        $this->postJson("/v1/admin/subjects/{$subjectId}/teachers", ['teacher_ids' => [$teacher->id]])->assertOk();
        $this->postJson("/v1/admin/subjects/{$subjectId}/students", ['student_ids' => [$student->id]])->assertOk();

        $this->assertDatabaseHas('subject_teacher', ['subject_id' => $subjectId, 'teacher_id' => $teacher->id]);
        $this->assertDatabaseHas('enrollments', ['subject_id' => $subjectId, 'student_id' => $student->id]);

        $this->getJson('/v1/admin/subjects')->assertOk();
        $this->assertSame(7, Subject::count());
    }

    public function test_homework_flow_from_creation_to_grading(): void
    {
        $teacher = $this->actingAsEmail('teacher1@edu.test');
        $subject = $teacher->taughtSubjects()->firstOrFail();

        $assignment = Assignment::where('subject_id', $subject->id)->firstOrFail();

        $this->actingAsEmail('student1@edu.test');
        $this->postJson("/v1/student/assignments/{$assignment->id}/submit", [
            'content' => 'حل الواجب كامل',
        ])->assertOk();

        $this->assertDatabaseHas('submissions', [
            'assignment_id' => $assignment->id,
            'content' => 'حل الواجب كامل',
        ]);

        $this->actingAsEmail('teacher1@edu.test');
        $rows = $this->getJson("/v1/teacher/assignments/{$assignment->id}/submissions")->assertOk()->json('data.rows');
        $studentRow = collect($rows)->firstWhere('status', 'pending');
        $this->assertNotNull($studentRow);

        $this->postJson("/v1/teacher/submissions/{$studentRow['submission_id']}/grade", [
            'score' => 9,
            'feedback' => 'ممتاز',
        ])->assertOk();

        $this->actingAsEmail('student1@edu.test');
        $grades = $this->getJson('/v1/student/grades')->assertOk()->json('data');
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
        $start = $this->postJson("/v1/student/exams/{$exam->id}/start")->assertOk()->json('data');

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

        $result = $this->postJson("/v1/student/attempts/{$attemptId}/submit", ['answers' => $answers])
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
        $attemptId = $this->postJson("/v1/student/exams/{$exam->id}/start")->json('data.attempt_id');
        $this->postJson("/v1/student/attempts/{$attemptId}/submit", ['answers' => []])->assertOk();

        $this->postJson("/v1/student/exams/{$exam->id}/start")->assertStatus(409);
    }

    public function test_teacher_cannot_touch_a_subject_he_does_not_teach(): void
    {
        $this->actingAsEmail('teacher1@edu.test');
        $foreignSubject = Subject::where('code', 'SCI')->firstOrFail();

        $this->postJson('/v1/teacher/exams', [
            'subject_id' => $foreignSubject->id,
            'title' => 'امتحان مش من حقي',
        ])->assertStatus(403);

        $this->postJson('/v1/teacher/live-sessions', [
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
        $this->getJson('/v1/subjects')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/v1/student/assignments')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_parent_sees_only_own_children_and_gets_notified(): void
    {
        $admin = $this->actingAsEmail('admin@edu.test');
        $parent = User::create(['name' => 'ولي أمر', 'email' => 'parent1@edu.test', 'password' => 'Passw0rd!', 'role' => Role::Parent, 'is_active' => true]);
        $s1 = $this->user('student1@edu.test');
        $s2 = $this->user('student2@edu.test');
        $this->postJson('/v1/admin/parents/'.$parent->id.'/children', ['student_ids' => [$s1->id]])->assertOk();

        // teacher publishes an assignment -> student and parent get notified
        $teacher = $this->actingAsEmail('teacher1@edu.test');
        $subject = $teacher->taughtSubjects()->first();
        $this->postJson('/v1/teacher/assignments', ['subject_id' => $subject->id, 'title' => 'واجب إشعار', 'max_score' => 10])->assertCreated();

        $this->assertDatabaseHas('app_notifications', ['user_id' => $parent->id, 'type' => 'assignment']);
        $this->assertDatabaseHas('app_notifications', ['user_id' => $s1->id, 'type' => 'assignment']);

        Sanctum::actingAs($parent);
        $this->getJson('/v1/parent/children')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/v1/parent/children/'.$s1->id)->assertOk()->assertJsonPath('data.student.id', $s1->id);
        $this->getJson('/v1/parent/children/'.$s2->id)->assertStatus(403);
        $this->getJson('/v1/student/dashboard')->assertStatus(403);
        $this->getJson('/v1/notifications')->assertOk()->assertJsonPath('data.unread', 1);
    }

    public function test_forgot_and_reset_password_flow(): void
    {
        $user = $this->user('student3@edu.test');
        $this->postJson('/v1/auth/forgot-password', ['email' => 'student3@edu.test'])->assertOk();
        $this->postJson('/v1/auth/forgot-password', ['email' => 'nobody@edu.test'])->assertOk();
        // no mail provider in tests -> admins are notified instead
        $this->assertDatabaseHas('app_notifications', ['type' => 'password_request']);

        $plain = 'tokentokentokentokentokentokentokentokentoken1234';
        \DB::table('account_tokens')->insert([
            'user_id' => $user->id, 'type' => 'reset', 'token_hash' => hash('sha256', $plain),
            'expires_at' => now()->addHour(), 'created_at' => now(), 'updated_at' => now(),
        ]);
        $this->postJson('/v1/auth/reset-password', ['token' => 'wrong', 'password' => 'NewPassw0rd!', 'password_confirmation' => 'NewPassw0rd!'])->assertStatus(422);
        $this->postJson('/v1/auth/reset-password', ['token' => $plain, 'password' => 'NewPassw0rd!', 'password_confirmation' => 'NewPassw0rd!'])->assertOk();
        // token is single use
        $this->postJson('/v1/auth/reset-password', ['token' => $plain, 'password' => 'Another123!', 'password_confirmation' => 'Another123!'])->assertStatus(422);
        $this->postJson('/v1/auth/login', ['email' => 'student3@edu.test', 'password' => 'NewPassw0rd!'])->assertOk();
    }

    public function test_email_verification_token(): void
    {
        $user = $this->user('student4@edu.test');
        $plain = 'verifyverifyverifyverifyverifyverifyverify123456789';
        \DB::table('account_tokens')->insert([
            'user_id' => $user->id, 'type' => 'verify', 'token_hash' => hash('sha256', $plain),
            'expires_at' => now()->addHour(), 'created_at' => now(), 'updated_at' => now(),
        ]);
        $this->postJson('/v1/auth/verify-email', ['token' => $plain])->assertOk();
        $this->assertNotNull($user->fresh()->email_verified_at);
    }

    public function test_question_bank_random_exam_and_essay_grading(): void
    {
        $teacher = $this->actingAsEmail('teacher1@edu.test');
        $subject = $teacher->taughtSubjects()->first();

        foreach (range(1, 6) as $i) {
            $this->postJson('/v1/teacher/question-bank', [
                'subject_id' => $subject->id, 'type' => 'mcq', 'question' => "سؤال {$i}",
                'options' => ['أ', 'ب', 'ج'], 'correct_answer' => 'أ', 'marks' => 1, 'difficulty' => 'easy',
            ])->assertCreated();
        }
        $this->postJson('/v1/teacher/question-bank', [
            'subject_id' => $subject->id, 'type' => 'essay', 'question' => 'اشرح', 'marks' => 4,
        ])->assertCreated();

        $examId = $this->postJson('/v1/teacher/exams', [
            'subject_id' => $subject->id, 'title' => 'امتحان عشوائي', 'is_published' => true,
            'questions_per_attempt' => 3, 'shuffle_options' => true, 'duration_minutes' => 30,
        ])->assertCreated()->json('data.id');

        $this->postJson("/v1/teacher/exams/{$examId}/from-bank", ['random_count' => 4, 'type' => 'mcq'])->assertOk()->assertJsonPath('data.added', 4);
        $this->postJson("/v1/teacher/exams/{$examId}/from-bank", ['type' => 'essay'])->assertOk()->assertJsonPath('data.added', 1);

        // student gets a random subset of 3 questions and a score only after the essay is graded
        $student = $this->actingAsEmail('student1@edu.test');
        $start = $this->postJson("/v1/student/exams/{$examId}/start")->assertOk();
        $this->assertCount(3, $start->json('data.questions'));
        $attemptId = $start->json('data.attempt_id');

        $questions = $start->json('data.questions');
        $answers = array_map(fn ($q) => ['question_id' => $q['id'], 'answer' => $q['type'] === 'essay' ? 'إجابة مقالية' : 'أ'], $questions);
        $res = $this->postJson("/v1/student/attempts/{$attemptId}/submit", ['answers' => $answers])->assertOk();

        $hasEssay = collect($questions)->contains(fn ($q) => $q['type'] === 'essay');
        $this->assertSame($hasEssay, (bool) $res->json('data.pending_grading'));

        if ($hasEssay) {
            $teacher = $this->actingAsEmail('teacher1@edu.test');
            $essays = $this->getJson("/v1/teacher/exams/{$examId}/essays")->assertOk();
            $this->assertCount(1, $essays->json('data'));
            $this->postJson('/v1/teacher/answers/'.$essays->json('data.0.id').'/grade', ['marks' => 3, 'feedback' => 'جيد'])->assertOk()
                ->assertJsonPath('data.pending_grading', false);
            $this->postJson('/v1/teacher/answers/'.$essays->json('data.0.id').'/grade', ['marks' => 9])->assertStatus(422);
            $this->assertDatabaseHas('app_notifications', ['user_id' => $student->id, 'type' => 'grade']);
        }
    }

    public function test_timetable_and_attendance(): void
    {
        $teacher = $this->actingAsEmail('teacher1@edu.test');
        $subject = $teacher->taughtSubjects()->first();
        $other = \App\Models\Subject::whereDoesntHave('teachers', fn ($q) => $q->where('users.id', $teacher->id))->first();

        $this->postJson('/v1/timetable', ['subject_id' => $subject->id, 'day_of_week' => 1, 'starts_at' => '09:00', 'ends_at' => '09:45', 'room' => '101'])->assertCreated();
        $this->postJson('/v1/timetable', ['subject_id' => $other->id, 'day_of_week' => 1, 'starts_at' => '09:00', 'ends_at' => '09:45'])->assertStatus(403);
        $this->postJson('/v1/timetable', ['subject_id' => $subject->id, 'day_of_week' => 1, 'starts_at' => '10:00', 'ends_at' => '09:00'])->assertStatus(422);

        $student = $this->user('student1@edu.test');
        $parent = User::create(['name' => 'ولي', 'email' => 'p2@edu.test', 'password' => 'Passw0rd!', 'role' => Role::Parent, 'is_active' => true]);
        $parent->children()->sync([$student->id]);

        $roster = $this->getJson('/v1/teacher/attendance?subject_id='.$subject->id.'&date=2026-11-29')->assertOk();
        $this->assertGreaterThan(0, count($roster->json('data.rows')));

        $this->postJson('/v1/teacher/attendance', [
            'subject_id' => $subject->id, 'date' => '2026-11-29',
            'records' => [['student_id' => $student->id, 'status' => 'absent'], ['student_id' => $this->user('student2@edu.test')->id, 'status' => 'present']],
        ])->assertOk()->assertJsonPath('data.saved', 2);
        $this->assertDatabaseHas('app_notifications', ['user_id' => $parent->id, 'type' => 'attendance']);

        Sanctum::actingAs($student);
        $this->getJson('/v1/student/attendance')->assertOk()->assertJsonPath('data.overall.absent', 1);
        $this->getJson('/v1/timetable')->assertOk()->assertJsonCount(1, 'data');

        Sanctum::actingAs($parent);
        $this->getJson('/v1/parent/children/'.$student->id)->assertOk()->assertJsonPath('data.attendance.overall.absent', 1);
        $this->postJson('/v1/teacher/attendance', [])->assertStatus(403);
    }

    public function test_essay_exam_pending_until_graded(): void
    {
        $teacher = $this->actingAsEmail('teacher1@edu.test');
        $subject = $teacher->taughtSubjects()->first();
        $examId = $this->postJson('/v1/teacher/exams', ['subject_id' => $subject->id, 'title' => 'مقالي', 'is_published' => true])->json('data.id');
        $this->postJson("/v1/teacher/exams/{$examId}/questions", ['type' => 'essay', 'question' => 'اشرح', 'marks' => 4])->assertCreated();
        $this->postJson("/v1/teacher/exams/{$examId}/questions", ['type' => 'true_false', 'question' => 'صح؟', 'correct_answer' => 'صح', 'marks' => 1])->assertCreated();

        $student = $this->actingAsEmail('student1@edu.test');
        $start = $this->postJson("/v1/student/exams/{$examId}/start")->assertOk();
        $aid = $start->json('data.attempt_id');
        $answers = array_map(fn ($q) => ['question_id' => $q['id'], 'answer' => $q['type'] === 'essay' ? 'نص' : 'صح'], $start->json('data.questions'));
        $this->postJson("/v1/student/attempts/{$aid}/submit", ['answers' => $answers])->assertOk()
            ->assertJsonPath('data.pending_grading', true)->assertJsonPath('data.passed', null)->assertJsonPath('data.score', 1);
        $this->assertSame([], collect($this->getJson('/v1/student/grades')->json('data'))->flatMap(fn ($r) => $r['items'])->where('title', 'مقالي')->all());

        $this->actingAsEmail('teacher1@edu.test');
        $r = $this->getJson("/v1/teacher/exams/{$examId}/essays"); $essay = $r->json('data.0');
        $this->postJson('/v1/teacher/answers/'.$essay['id'].'/grade', ['marks' => 4])->assertOk()->assertJsonPath('data.attempt_score', 5);

        Sanctum::actingAs($student);
        $this->getJson("/v1/student/attempts/{$aid}/result")->assertOk()->assertJsonPath('data.pending_grading', false)->assertJsonPath('data.passed', true);
    }
}
