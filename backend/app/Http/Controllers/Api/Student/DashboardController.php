<?php

namespace App\Http\Controllers\Api\Student;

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
        $student = $request->user();
        $subjects = $student->enrolledSubjects()->get();
        $subjectIds = $subjects->pluck('id');

        $assignments = Assignment::whereIn('subject_id', $subjectIds)
            ->where('is_published', true)
            ->with('subject:id,name,icon,color')
            ->get();

        $submittedIds = Submission::where('student_id', $student->id)->pluck('assignment_id');
        $pending = $assignments->whereNotIn('id', $submittedIds)->values();

        $graded = Submission::where('student_id', $student->id)
            ->whereNotNull('graded_at')
            ->with('assignment:id,title,max_score,subject_id', 'assignment.subject:id,name,icon,color')
            ->latest('graded_at')
            ->limit(5)
            ->get();

        $attempts = ExamAttempt::where('student_id', $student->id)->where('status', 'submitted')->get();
        $avgPercent = $attempts->filter(fn ($a) => (float) $a->total_marks > 0)
            ->map(fn ($a) => (float) $a->score / (float) $a->total_marks * 100);

        $upcomingExams = Exam::whereIn('subject_id', $subjectIds)
            ->where('is_published', true)
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>=', now()))
            ->with('subject:id,name,icon,color')
            ->orderBy('starts_at')
            ->limit(5)
            ->get();

        return $this->ok([
            'counters' => [
                'subjects' => $subjects->count(),
                'pending_assignments' => $pending->count(),
                'submitted_assignments' => $submittedIds->count(),
                'graded_assignments' => Submission::where('student_id', $student->id)->whereNotNull('graded_at')->count(),
                'exams_available' => $upcomingExams->count(),
                'exams_taken' => $attempts->count(),
                'average_percent' => $avgPercent->count() ? round($avgPercent->avg(), 1) : null,
            ],
            'subjects' => $subjects->map(fn ($s) => [
                'id' => $s->id, 'name' => $s->name, 'icon' => $s->icon, 'color' => $s->color,
            ])->values(),
            'upcoming_exams' => $upcomingExams->map(fn (Exam $e) => [
                'id' => $e->id,
                'title' => $e->title,
                'subject' => $e->subject?->name,
                'icon' => $e->subject?->icon,
                'starts_at' => $e->starts_at?->toIso8601String(),
                'ends_at' => $e->ends_at?->toIso8601String(),
                'duration_minutes' => $e->duration_minutes,
            ])->values(),
            'pending_assignments' => $pending->take(5)->map(fn (Assignment $a) => [
                'id' => $a->id,
                'title' => $a->title,
                'subject' => $a->subject?->name,
                'icon' => $a->subject?->icon,
                'due_at' => $a->due_at?->toIso8601String(),
            ])->values(),
            'recent_grades' => $graded->map(fn (Submission $s) => [
                'id' => $s->id,
                'assignment' => $s->assignment?->title,
                'subject' => $s->assignment?->subject?->name,
                'icon' => $s->assignment?->subject?->icon,
                'score' => (float) $s->score,
                'max_score' => (float) ($s->assignment?->max_score ?? 0),
                'graded_at' => $s->graded_at?->toIso8601String(),
            ])->values(),
            'upcoming_sessions' => LiveSession::whereIn('subject_id', $subjectIds)
                ->where('starts_at', '>=', now()->subMinutes(30))
                ->with('subject:id,name,icon,color')
                ->orderBy('starts_at')
                ->limit(4)
                ->get()
                ->map(fn (LiveSession $s) => [
                    'id' => $s->id,
                    'title' => $s->title,
                    'subject' => $s->subject?->name,
                    'icon' => $s->subject?->icon,
                    'starts_at' => $s->starts_at?->toIso8601String(),
                    'meeting_url' => $s->meeting_url,
                ])->values(),
        ]);
    }
}
