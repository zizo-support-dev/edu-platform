<?php

namespace Database\Seeders;

use App\Enums\Role;
use App\Models\Announcement;
use App\Models\Assignment;
use App\Models\Exam;
use App\Models\LiveSession;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $password = 'Passw0rd!';

        $system = User::updateOrCreate(
            ['email' => 'owner@edu.test'],
            ['name' => 'عبد الرحمن صبري', 'password' => $password, 'role' => Role::System, 'phone' => '01000000001', 'is_active' => true],
        );

        $admin = User::updateOrCreate(
            ['email' => 'admin@edu.test'],
            ['name' => 'أحمد الأدمن', 'password' => $password, 'role' => Role::Admin, 'phone' => '01000000002', 'created_by' => $system->id],
        );

        $teachers = collect([
            ['name' => 'أ. محمد الرياضيات', 'email' => 'teacher1@edu.test'],
            ['name' => 'أ. سارة العلوم', 'email' => 'teacher2@edu.test'],
            ['name' => 'أ. خالد العربي', 'email' => 'teacher3@edu.test'],
        ])->map(fn ($t) => User::updateOrCreate(
            ['email' => $t['email']],
            ['name' => $t['name'], 'password' => $password, 'role' => Role::Teacher, 'created_by' => $admin->id],
        ));

        $students = collect(range(1, 12))->map(fn ($i) => User::updateOrCreate(
            ['email' => "student{$i}@edu.test"],
            ['name' => "طالب رقم {$i}", 'password' => $password, 'role' => Role::Student, 'created_by' => $admin->id],
        ));

        $subjectsData = [
            ['name' => 'الرياضيات', 'code' => 'MATH', 'icon' => '📐', 'color' => '#4f46e5'],
            ['name' => 'العلوم', 'code' => 'SCI', 'icon' => '🔬', 'color' => '#059669'],
            ['name' => 'اللغة العربية', 'code' => 'AR', 'icon' => '📖', 'color' => '#d97706'],
            ['name' => 'اللغة الإنجليزية', 'code' => 'EN', 'icon' => '🔤', 'color' => '#0284c7'],
            ['name' => 'الدراسات الاجتماعية', 'code' => 'SOC', 'icon' => '🌍', 'color' => '#dc2626'],
            ['name' => 'الحاسب الآلي', 'code' => 'CS', 'icon' => '💻', 'color' => '#7c3aed'],
        ];

        $subjects = collect($subjectsData)->values()->map(fn ($data, $index) => Subject::updateOrCreate(
            ['code' => $data['code']],
            $data + ['sort_order' => $index, 'is_active' => true, 'created_by' => $admin->id],
        ));

        // assign teachers to subjects (round robin) and enroll all students
        foreach ($subjects as $index => $subject) {
            $subject->teachers()->syncWithoutDetaching([$teachers[$index % $teachers->count()]->id]);
            $subject->students()->syncWithoutDetaching($students->pluck('id')->all());
        }

        foreach ($subjects as $index => $subject) {
            $teacher = $subject->teachers()->first();

            Assignment::updateOrCreate(
                ['subject_id' => $subject->id, 'title' => 'واجب '.$subject->name.' الأول'],
                [
                    'teacher_id' => $teacher->id,
                    'description' => 'حل التمارين المطلوبة وارفع صورة الحل.',
                    'due_at' => now()->addDays(3),
                    'max_score' => 10,
                    'is_published' => true,
                ],
            );

            $exam = Exam::updateOrCreate(
                ['subject_id' => $subject->id, 'title' => 'امتحان '.$subject->name.' التجريبي'],
                [
                    'teacher_id' => $teacher->id,
                    'description' => 'امتحان قصير للتدريب، تصحيح تلقائي.',
                    'starts_at' => now()->subHour(),
                    'ends_at' => now()->addDays(7),
                    'duration_minutes' => 30,
                    'pass_mark' => 50,
                    'is_published' => true,
                ],
            );

            if ($exam->questions()->count() === 0) {
                $exam->questions()->createMany([
                    [
                        'type' => 'mcq',
                        'question' => 'سؤال اختيار من متعدد في '.$subject->name.'؟',
                        'options' => ['الخيار الأول', 'الخيار الثاني', 'الخيار الثالث', 'الخيار الرابع'],
                        'correct_answer' => 'الخيار الثاني',
                        'marks' => 2,
                        'sort_order' => 1,
                    ],
                    [
                        'type' => 'true_false',
                        'question' => 'العبارة التالية صحيحة في '.$subject->name.'.',
                        'options' => null,
                        'correct_answer' => 'صح',
                        'marks' => 1,
                        'sort_order' => 2,
                    ],
                    [
                        'type' => 'short',
                        'question' => 'اكتب المصطلح الصحيح.',
                        'options' => null,
                        'correct_answer' => 'مصطلح|term',
                        'marks' => 2,
                        'sort_order' => 3,
                    ],
                ]);
            }

            LiveSession::updateOrCreate(
                ['subject_id' => $subject->id, 'title' => 'حصة مراجعة '.$subject->name],
                [
                    'teacher_id' => $teacher->id,
                    'description' => 'مراجعة سريعة قبل الامتحان.',
                    'starts_at' => now()->addDays($index + 1)->setTime(18, 0),
                    'duration_minutes' => 60,
                    'platform' => 'google_meet',
                    'meeting_url' => 'https://meet.google.com/demo-'.$subject->code,
                    'status' => 'scheduled',
                ],
            );
        }

        Announcement::updateOrCreate(
            ['title' => 'مرحباً بكم في المنصة'],
            [
                'author_id' => $admin->id,
                'subject_id' => null,
                'body' => 'أهلاً بكم في منصة التعليم. يمكن للطلاب متابعة الواجبات والدرجات والامتحانات والحصص المباشرة.',
            ],
        );
    }
}
