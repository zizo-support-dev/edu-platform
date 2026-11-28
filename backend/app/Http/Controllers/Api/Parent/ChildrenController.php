<?php

namespace App\Http\Controllers\Api\Parent;

use App\Http\Controllers\Api\ApiController;
use App\Models\Assignment;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\Submission;
use App\Models\User;
use App\Support\GradeBook;
use Illuminate\Http\Request;

/** Read-only view of the parent's own children. */
class ChildrenController extends ApiController
{
    private function child(Request $request, User $student): ?User
    {
        return $request->user()->children()->where('users.id', $student->id)->first();
    }

    public function index(Request $request)
    {
        $children = $request->user()->children()->orderBy('name')->get();

        return $this->ok($children->map(function (User $c) {
            $book = collect(GradeBook::build($c));
            $overall = $book->pluck('overall_percent')->filter(fn ($v) => $v !== null);
            $subjectIds = $c->enrolledSubjects()->pluck('subjects.id');

            return [
                'id' => $c->id,
                'name' => $c->name,
                'email' => $c->email,
                'subjects_count' => $subjectIds->count(),
                'average_percent' => $overall->count() ? round($overall->avg(), 1) : null,
                'pending_assignments' => Assignment::whereIn('subject_id', $subjectIds)->where('is_published', true)
                    ->whereDoesntHave('submissions', fn ($q) => $q->where('student_id', $c->id))
                    ->where(fn ($q) => $q->whereNull('due_at')->orWhere('due_at', '>=', now()))->count(),
                'missing_assignments' => Assignment::whereIn('subject_id', $subjectIds)->where('is_published', true)
                    ->whereDoesntHave('submissions', fn ($q) => $q->where('student_id', $c->id))
                    ->where('due_at', '<', now())->count(),
            ];
        })->values());
    }

    public function overview(Request $request, User $student)
    {
        if (! $this->child($request, $student)) {
            return $this->fail('هذا الطالب غير مرتبط بحسابك', 403);
        }
        $subjectIds = $student->enrolledSubjects()->pluck('subjects.id');

        $assignments = Assignment::whereIn('subject_id', $subjectIds)->where('is_published', true)
            ->with('subject:id,name,icon')->orderBy('due_at')->get();
        $subs = Submission::where('student_id', $student->id)->get()->keyBy('assignment_id');

        $exams = Exam::whereIn('subject_id', $subjectIds)->where('is_published', true)
            ->with('subject:id,name,icon')->orderByDesc('starts_at')->get();
        $attempts = ExamAttempt::where('student_id', $student->id)->get()->keyBy('exam_id');

        return $this->ok([
            'student' => ['id' => $student->id, 'name' => $student->name, 'email' => $student->email],
            'grades' => GradeBook::build($student),
            'attendance' => \App\Http\Controllers\Api\Student\AttendanceController::forStudent($student),
            'assignments' => $assignments->map(function (Assignment $a) use ($subs) {
                $s = $subs->get($a->id);

                return [
                    'id' => $a->id, 'title' => $a->title, 'subject' => $a->subject?->name, 'icon' => $a->subject?->icon,
                    'due_at' => $a->due_at?->toIso8601String(), 'max_score' => (float) $a->max_score,
                    'status' => $s === null ? (($a->due_at && $a->due_at->isPast()) ? 'missing' : 'pending')
                        : ($s->graded_at ? 'graded' : 'submitted'),
                    'score' => $s?->score !== null ? (float) $s->score : null,
                    'feedback' => $s?->feedback,
                ];
            })->values(),
            'exams' => $exams->map(function (Exam $e) use ($attempts) {
                $a = $attempts->get($e->id);

                return [
                    'id' => $e->id, 'title' => $e->title, 'subject' => $e->subject?->name, 'icon' => $e->subject?->icon,
                    'starts_at' => $e->starts_at?->toIso8601String(),
                    'status' => $a ? $a->status : 'not_taken',
                    'score' => $a && $a->status === 'submitted' ? (float) $a->score : null,
                    'total_marks' => $a ? (float) $a->total_marks : $e->totalMarks(),
                    'passed' => $a && $a->status === 'submitted' && (float) $a->total_marks > 0
                        ? ((float) $a->score / (float) $a->total_marks * 100) >= (float) $e->pass_mark : null,
                ];
            })->values(),
        ]);
    }
}
