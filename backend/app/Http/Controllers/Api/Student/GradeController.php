<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Api\ApiController;
use App\Models\ExamAttempt;
use App\Models\Submission;
use Illuminate\Http\Request;

class GradeController extends ApiController
{
    /** Full grade book for the logged in student. */
    public function index(Request $request)
    {
        $student = $request->user();
        $subjects = $student->enrolledSubjects()->get();

        $submissions = Submission::where('student_id', $student->id)
            ->with('assignment:id,title,max_score,subject_id,due_at', 'assignment.subject:id,name,icon,color')
            ->get();

        $attempts = ExamAttempt::where('student_id', $student->id)
            ->where('status', 'submitted')
            ->with('exam:id,title,subject_id,pass_mark', 'exam.subject:id,name,icon,color')
            ->get();

        $bySubject = $subjects->map(function ($subject) use ($submissions, $attempts) {
            $subjectSubmissions = $submissions->filter(fn (Submission $s) => $s->assignment?->subject_id === $subject->id);
            $subjectAttempts = $attempts->filter(fn (ExamAttempt $a) => $a->exam?->subject_id === $subject->id);

            $gradedSubmissions = $subjectSubmissions->filter(fn (Submission $s) => $s->graded_at !== null);
            $homeworkPercent = null;
            $earned = $gradedSubmissions->sum(fn (Submission $s) => (float) $s->score);
            $possible = $gradedSubmissions->sum(fn (Submission $s) => (float) ($s->assignment?->max_score ?? 0));
            if ($possible > 0) {
                $homeworkPercent = round($earned / $possible * 100, 1);
            }

            $examPercents = $subjectAttempts
                ->filter(fn (ExamAttempt $a) => (float) $a->total_marks > 0)
                ->map(fn (ExamAttempt $a) => (float) $a->score / (float) $a->total_marks * 100);

            $overall = null;
            if ($homeworkPercent !== null && $examPercents->count()) {
                $overall = round(($homeworkPercent + $examPercents->avg()) / 2, 1);
            } elseif ($homeworkPercent !== null) {
                $overall = $homeworkPercent;
            } elseif ($examPercents->count()) {
                $overall = round($examPercents->avg(), 1);
            }

            return [
                'subject_id' => $subject->id,
                'subject' => $subject->name,
                'icon' => $subject->icon,
                'color' => $subject->color,
                'homework' => [
                    'graded' => $gradedSubmissions->count(),
                    'total' => $subjectSubmissions->count(),
                    'earned' => round($earned, 2),
                    'possible' => round($possible, 2),
                    'percent' => $homeworkPercent,
                ],
                'exams' => [
                    'taken' => $subjectAttempts->count(),
                    'average_percent' => $examPercents->count() ? round($examPercents->avg(), 1) : null,
                ],
                'overall_percent' => $overall,
                'items' => array_merge(
                    $subjectSubmissions->map(fn (Submission $s) => [
                        'type' => 'assignment',
                        'title' => $s->assignment?->title,
                        'score' => $s->score !== null ? (float) $s->score : null,
                        'max_score' => (float) ($s->assignment?->max_score ?? 0),
                        'graded_at' => $s->graded_at?->toIso8601String(),
                        'feedback' => $s->feedback,
                    ])->all(),
                    $subjectAttempts->map(fn (ExamAttempt $a) => [
                        'type' => 'exam',
                        'title' => $a->exam?->title,
                        'score' => (float) $a->score,
                        'max_score' => (float) $a->total_marks,
                        'graded_at' => $a->submitted_at?->toIso8601String(),
                        'feedback' => null,
                    ])->all(),
                ),
            ];
        });

        return $this->ok($bySubject->values());
    }
}
