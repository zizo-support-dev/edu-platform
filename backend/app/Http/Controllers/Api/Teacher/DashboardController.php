<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Http\Controllers\Api\ApiController;
use App\Models\Assignment;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\LiveSession;
use App\Models\Submission;
use Illuminate\Http\Request;

class DashboardController extends ApiController
{
    public function index(Request $request)
    {
        $teacher = $request->user();
        $subjects = $teacher->taughtSubjects()->withCount(['students'])->get();
        $subjectIds = $subjects->pluck('id');

        $pendingGrading = Submission::whereHas('assignment', fn ($q) => $q->whereIn('subject_id', $subjectIds))
            ->whereNull('graded_at')
            ->count();

        $studentIds = $subjects->flatMap(fn ($s) => $s->students()->pluck('users.id'))->unique();

        return $this->ok([
            'counters' => [
                'subjects' => $subjects->count(),
                'students' => $studentIds->count(),
                'assignments' => Assignment::whereIn('subject_id', $subjectIds)->count(),
                'exams' => Exam::whereIn('subject_id', $subjectIds)->count(),
                'live_sessions' => LiveSession::whereIn('subject_id', $subjectIds)->count(),
                'pending_grading' => $pendingGrading,
                'attempts' => ExamAttempt::whereHas('exam', fn ($q) => $q->whereIn('subject_id', $subjectIds))->count(),
            ],
            'subjects' => $subjects->map(fn ($s) => [
                'id' => $s->id, 'name' => $s->name, 'icon' => $s->icon, 'color' => $s->color,
                'students_count' => $s->students_count,
            ]),
            'upcoming_sessions' => LiveSession::whereIn('subject_id', $subjectIds)
                ->with('subject:id,name,icon,color')
                ->where('starts_at', '>=', now()->subHour())
                ->orderBy('starts_at')
                ->limit(5)
                ->get()
                ->map(fn (LiveSession $s) => $this->sessionShape($s)),
            'pending_submissions' => Submission::whereHas('assignment', fn ($q) => $q->whereIn('subject_id', $subjectIds))
                ->whereNull('graded_at')
                ->with(['student:id,name', 'assignment:id,title,subject_id,max_score', 'assignment.subject:id,name'])
                ->latest('submitted_at')
                ->limit(5)
                ->get()
                ->map(fn (Submission $s) => [
                    'id' => $s->id,
                    'student' => $s->student?->name,
                    'assignment' => $s->assignment?->title,
                    'subject' => $s->assignment?->subject?->name,
                    'submitted_at' => $s->submitted_at?->toIso8601String(),
                ]),
        ]);
    }

    private function sessionShape(LiveSession $s): array
    {
        return [
            'id' => $s->id,
            'title' => $s->title,
            'subject' => $s->subject?->name,
            'icon' => $s->subject?->icon,
            'starts_at' => $s->starts_at?->toIso8601String(),
            'duration_minutes' => $s->duration_minutes,
            'meeting_url' => $s->meeting_url,
            'status' => $s->status,
        ];
    }
}
