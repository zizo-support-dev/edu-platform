<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Api\ApiController;
use App\Models\Exam;
use App\Models\ExamAnswer;
use App\Models\ExamAttempt;
use App\Models\ExamQuestion;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ExamController extends ApiController
{
    public function index(Request $request)
    {
        $student = $request->user();
        $subjectIds = $student->enrolledSubjects()->pluck('subjects.id');

        $exams = Exam::query()
            ->whereIn('subject_id', $subjectIds)
            ->where('is_published', true)
            ->with('subject:id,name,icon,color')
            ->with(['attempts' => fn ($q) => $q->where('student_id', $student->id)])
            ->orderByDesc('starts_at')
            ->get();

        return $this->ok($exams->map(function (Exam $exam) {
            $attempt = $exam->attempts->first();
            return [
                'id' => $exam->id,
                'title' => $exam->title,
                'description' => $exam->description,
                'subject' => $exam->subject?->name,
                'icon' => $exam->subject?->icon,
                'color' => $exam->subject?->color,
                'starts_at' => $exam->starts_at?->toIso8601String(),
                'ends_at' => $exam->ends_at?->toIso8601String(),
                'duration_minutes' => $exam->duration_minutes,
                'questions_count' => $exam->questions()->count(),
                'total_marks' => $exam->totalMarks(),
                'pass_mark' => (float) $exam->pass_mark,
                'is_open' => $exam->isOpen(),
                'attempt' => $attempt ? [
                    'id' => $attempt->id,
                    'status' => $attempt->status,
                    'score' => $attempt->score !== null ? (float) $attempt->score : null,
                    'total_marks' => (float) $attempt->total_marks,
                    'pending_grading' => (bool) $attempt->pending_grading,
                    'started_at' => $attempt->started_at?->toIso8601String(),
                    'submitted_at' => $attempt->submitted_at?->toIso8601String(),
                ] : null,
            ];
        })->values());
    }

    /** Start (or resume) an attempt. */
    public function start(Request $request, Exam $exam)
    {
        $student = $request->user();

        if (! $student->enrolledSubjects()->where('subjects.id', $exam->subject_id)->exists()) {
            return $this->fail('أنت غير مسجل في هذه المادة', 403);
        }

        if (! $exam->isOpen()) {
            return $this->fail('هذا الامتحان غير متاح حالياً', 403);
        }

        if ($exam->questions()->count() === 0) {
            return $this->fail('الامتحان لا يحتوي على أسئلة بعد', 422);
        }

        $attempt = ExamAttempt::where(['exam_id' => $exam->id, 'student_id' => $student->id])->first();
        if (! $attempt) {
            // each student gets their own random subset/order when the exam asks for it
            $all = $exam->questions()->get();
            $picked = $all;
            if ($exam->questions_per_attempt && $exam->questions_per_attempt < $all->count()) {
                $picked = $all->random($exam->questions_per_attempt);
            }
            if ($exam->shuffle_questions) {
                $picked = $picked->shuffle();
            }
            $attempt = ExamAttempt::create([
                'exam_id' => $exam->id,
                'student_id' => $student->id,
                'started_at' => now(),
                'status' => 'in_progress',
                'question_ids' => $picked->pluck('id')->values()->all(),
                'total_marks' => (float) $picked->sum('marks'),
            ]);
        }

        if ($attempt->status === 'submitted') {
            return $this->fail('لقد أديت هذا الامتحان بالفعل', 409);
        }

        return $this->ok($this->attemptPayload($attempt->load('exam.questions')));
    }

    public function showAttempt(Request $request, ExamAttempt $attempt)
    {
        if ($attempt->student_id !== $request->user()->id) {
            return $this->fail('لا يمكنك عرض هذا الامتحان', 403);
        }

        return $this->ok($this->attemptPayload($attempt->load('exam.questions')));
    }

    /** Autosave a single answer. */
    public function saveAnswer(Request $request, ExamAttempt $attempt)
    {
        if ($attempt->student_id !== $request->user()->id) {
            return $this->fail('لا يمكنك تعديل هذا الامتحان', 403);
        }

        if ($attempt->isSubmitted()) {
            return $this->fail('تم تسليم الامتحان بالفعل', 409);
        }

        $deadline = $attempt->deadline();
        if ($deadline && now()->greaterThan($deadline)) {
            return $this->fail('انتهى وقت الامتحان', 409);
        }

        $data = $request->validate([
            'question_id' => ['required', 'integer', 'exists:exam_questions,id'],
            'answer' => ['nullable', 'string', 'max:5000'],
        ]);

        $question = $this->attemptQuestions($attempt)->firstWhere('id', $data['question_id']);
        abort_if(! $question, 404);

        $answer = ExamAnswer::updateOrCreate(
            ['attempt_id' => $attempt->id, 'question_id' => $question->id],
            ['answer' => $data['answer']],
        );

        return $this->ok([
            'question_id' => $question->id,
            'answer' => $answer->answer,
            'remaining_seconds' => $deadline ? max(0, (int) now()->diffInSeconds($deadline, false)) : null,
        ], 'تم حفظ الإجابة');
    }

    /** Submit and auto-grade. */
    public function submit(Request $request, ExamAttempt $attempt)
    {
        if ($attempt->student_id !== $request->user()->id) {
            return $this->fail('لا يمكنك تعديل هذا الامتحان', 403);
        }

        if ($attempt->isSubmitted()) {
            return $this->ok($this->resultPayload($attempt), 'الامتحان مسلّم بالفعل');
        }

        $data = $request->validate([
            'answers' => ['nullable', 'array'],
            'answers.*.question_id' => ['required_with:answers', 'integer'],
            'answers.*.answer' => ['nullable', 'string', 'max:5000'],
        ]);

        DB::transaction(function () use ($attempt, $data) {
            $questions = $this->attemptQuestions($attempt)->keyBy('id');

            // persist any answers sent with the submit request
            foreach ($data['answers'] ?? [] as $row) {
                $question = $questions->get($row['question_id']);
                if (! $question) {
                    continue;
                }
                ExamAnswer::updateOrCreate(
                    ['attempt_id' => $attempt->id, 'question_id' => $question->id],
                    ['answer' => $row['answer'] ?? null],
                );
            }

            $existing = $attempt->answers()->get()->keyBy('question_id');
            $score = 0.0;
            $total = 0.0;
            $hasEssay = false;

            foreach ($questions as $question) {
                $total += (float) $question->marks;
                $answer = $existing->get($question->id);
                $value = $answer?->answer;
                if ($question->type === 'essay') {
                    $hasEssay = true;
                    ExamAnswer::updateOrCreate(
                        ['attempt_id' => $attempt->id, 'question_id' => $question->id],
                        ['answer' => $value, 'is_correct' => null, 'marks_awarded' => 0, 'graded_at' => null],
                    );
                    continue;
                }
                $correct = $question->isCorrect($value);

                ExamAnswer::updateOrCreate(
                    ['attempt_id' => $attempt->id, 'question_id' => $question->id],
                    [
                        'answer' => $value,
                        'is_correct' => $correct,
                        'marks_awarded' => $correct ? (float) $question->marks : 0,
                    ],
                );

                if ($correct) {
                    $score += (float) $question->marks;
                }
            }

            $attempt->update([
                'submitted_at' => now(),
                'status' => 'submitted',
                'score' => $score,
                'total_marks' => $total,
                'pending_grading' => $hasEssay,
            ]);
            if ($hasEssay) {
                \App\Support\Notifier::send($attempt->exam->teacher, 'essay', 'إجابات مقالية محتاجة تصحيح', $attempt->student->name.' - '.$attempt->exam->title, '/teacher/exams/'.$attempt->exam_id, false);
            }
        });

        return $this->ok($this->resultPayload($attempt->fresh()), 'تم تسليم الامتحان وتصحيحه تلقائياً');
    }

    public function result(Request $request, ExamAttempt $attempt)
    {
        if ($attempt->student_id !== $request->user()->id) {
            return $this->fail('لا يمكنك عرض هذا الامتحان', 403);
        }

        if (! $attempt->isSubmitted()) {
            return $this->fail('لم تسلّم الامتحان بعد', 409);
        }

        return $this->ok($this->resultPayload($attempt));
    }

    /** The questions this attempt covers, in the attempt's own order. */
    private function attemptQuestions(ExamAttempt $attempt)
    {
        $all = $attempt->exam->questions()->get();
        $ids = $attempt->question_ids;
        if (! $ids) {
            return $all;
        }
        $byId = $all->keyBy('id');

        return collect($ids)->map(fn ($id) => $byId->get($id))->filter()->values();
    }

    private function attemptPayload(ExamAttempt $attempt): array
    {
        $exam = $attempt->exam;
        $questions = $this->attemptQuestions($attempt);

        $saved = $attempt->answers()->get()->keyBy('question_id');
        $deadline = $attempt->deadline();

        return [
            'attempt_id' => $attempt->id,
            'status' => $attempt->status,
            'exam' => [
                'id' => $exam->id,
                'title' => $exam->title,
                'description' => $exam->description,
                'duration_minutes' => $exam->duration_minutes,
                'total_marks' => (float) $questions->sum('marks'),
            ],
            'started_at' => $attempt->started_at?->toIso8601String(),
            'deadline' => $deadline?->toIso8601String(),
            'remaining_seconds' => $deadline ? max(0, (int) now()->diffInSeconds($deadline, false)) : null,
            'questions' => $questions->map(function (ExamQuestion $q) use ($saved, $attempt, $exam) {
                return $q->publicShapeFor($attempt->id, (bool) $exam->shuffle_options) + ['saved_answer' => $saved->get($q->id)?->answer];
            })->values(),
        ];
    }

    private function resultPayload(ExamAttempt $attempt): array
    {
        $exam = $attempt->exam;
        $questions = $this->attemptQuestions($attempt)->keyBy('id');
        $answers = $attempt->answers()->get()->keyBy('question_id');
        $total = (float) $questions->sum('marks');
        $score = (float) ($attempt->score ?? 0);
        $percent = $total > 0 ? round($score / $total * 100, 1) : 0.0;

        $details = $exam->show_answers
            ? $questions->map(fn (ExamQuestion $q) => [
                'question_id' => $q->id,
                'question' => $q->question,
                'type' => $q->type,
                'answer' => $answers->get($q->id)?->answer,
                'correct_answer' => $q->type === 'essay' ? null : $q->correct_answer,
                'is_correct' => $answers->get($q->id)?->is_correct,
                'feedback' => $answers->get($q->id)?->feedback,
                'pending' => $q->type === 'essay' && $answers->get($q->id)?->graded_at === null,
                'marks_awarded' => (float) ($answers->get($q->id)?->marks_awarded ?? 0),
                'marks' => (float) $q->marks,
            ])->values()
            : null;

        return [
            'attempt_id' => $attempt->id,
            'exam_id' => $exam->id,
            'title' => $exam->title,
            'subject' => $exam->subject?->name,
            'score' => $score,
            'total_marks' => $total,
            'percent' => $percent,
            'pass_mark' => (float) $exam->pass_mark,
            'pending_grading' => (bool) $attempt->pending_grading,
            'passed' => $attempt->pending_grading ? null : $percent >= (float) $exam->pass_mark,
            'submitted_at' => $attempt->submitted_at?->toIso8601String(),
            'show_answers' => $exam->show_answers,
            'details' => $details,
        ];
    }
}
