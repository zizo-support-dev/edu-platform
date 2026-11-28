<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\Role;
use App\Http\Controllers\Api\ApiController;
use App\Models\Assignment;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\LiveSession;
use App\Models\Subject;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class DashboardController extends ApiController
{
    public function index()
    {
        $roleCounts = User::query()
            ->select('role', DB::raw('count(*) as total'))
            ->groupBy('role')
            ->pluck('total', 'role');

        $pendingGrading = Submission::whereNull('graded_at')->count();

        $recentUsers = User::latest('id')->limit(6)->get()->map(fn (User $u) => $u->toApi());

        $subjectStats = Subject::query()
            ->withCount(['students', 'teachers', 'assignments', 'exams'])
            ->orderBy('sort_order')
            ->get()
            ->map(fn (Subject $s) => [
                'id' => $s->id,
                'name' => $s->name,
                'icon' => $s->icon,
                'color' => $s->color,
                'students_count' => $s->students_count,
                'teachers_count' => $s->teachers_count,
                'assignments_count' => $s->assignments_count,
                'exams_count' => $s->exams_count,
            ]);

        return $this->ok([
            'counters' => [
                'system_admins' => (int) ($roleCounts[Role::System->value] ?? 0),
                'admins' => (int) ($roleCounts[Role::Admin->value] ?? 0),
                'teachers' => (int) ($roleCounts[Role::Teacher->value] ?? 0),
                'students' => (int) ($roleCounts[Role::Student->value] ?? 0),
                'subjects' => Subject::count(),
                'assignments' => Assignment::count(),
                'exams' => Exam::count(),
                'live_sessions' => LiveSession::count(),
                'submissions' => Submission::count(),
                'pending_grading' => $pendingGrading,
                'exam_attempts' => ExamAttempt::count(),
                'active_users' => User::where('is_active', true)->count(),
            ],
            'recent_users' => $recentUsers,
            'subjects' => $subjectStats,
        ]);
    }
}
