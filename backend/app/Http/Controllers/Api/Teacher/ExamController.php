<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Http\Controllers\Api\ApiController;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\ExamQuestion;
use Illuminate\Http\Request;

class ExamController extends ApiController
{
    use GuardTrait;

    public function index(Request $request)
    {
        $query = Exam::query()
            ->where('teacher_id', $request->user()->id)
            ->with('subject:id,name,icon,color')
            ->withCount(['questions', 'attempts'])
            ->latest('id');

        if ($subjectId = $request->query('subject_id')) {
            $query->where('subject_id', $subjectId);
        }

        return $this->ok($query->get()->map(fn (Exam $e) => $this->shape($e)));
    }

    public function store(Request $request)
    {
        $teacher = $request->user();

        $data = $request->validate([
            'subject_id' => ['required', 'integer', 'exists:subjects,id'],
            'title' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after:starts_at'],
            'duration_minutes' => ['nullable', 'integer', 'min:1', 'max:480'],
            'pass_mark' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'shuffle_questions' => ['sometimes', 'boolean'],
            'show_answers' => ['sometimes', 'boolean'],
            'is_published' => ['sometimes', 'boolean'],
            'questions_per_attempt' => ['nullable', 'integer', 'min:1', 'max:500'],
            'shuffle_options' => ['sometimes', 'boolean'],
        ]);

        if (! $this->ownsSubject($teacher, (int) $data['subject_id'])) {
            return $this->fail('لا تدرّس هذه المادة', 403);
        }

        $exam = Exam::create($data + [
            'teacher_id' => $teacher->id,
            'duration_minutes' => $data['duration_minutes'] ?? 30,
            'pass_mark' => $data['pass_mark'] ?? 50,
            'is_published' => $data['is_published'] ?? false,
        ]);

        return $this->ok($this->shape($exam->load('subject')), 'تم إنشاء الامتحان', 201);
    }

    public function show(Request $request, Exam $exam)
    {
        if ($exam->teacher_id !== $request->user()->id) {
            return $this->fail('لا يمكنك عرض هذا الامتحان', 403);
        }

        return $this->ok($this->shape($exam->load(['subject', 'questions']), true));
    }

    public function update(Request $request, Exam $exam)
    {
        if ($exam->teacher_id !== $request->user()->id) {
            return $this->fail('لا يمكنك تعديل هذا الامتحان', 403);
        }

        $data = $request->validate([
            'title' => ['sometimes', 'string', 'max:150'],
            'description' => ['nullable', 'string'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date'],
            'duration_minutes' => ['sometimes', 'integer', 'min:1', 'max:480'],
            'pass_mark' => ['sometimes', 'numeric', 'min:0', 'max:100'],
            'shuffle_questions' => ['sometimes', 'boolean'],
            'show_answers' => ['sometimes', 'boolean'],
            'is_published' => ['sometimes', 'boolean'],
            'questions_per_attempt' => ['nullable', 'integer', 'min:1', 'max:500'],
            'shuffle_options' => ['sometimes', 'boolean'],
        ]);

        $exam->update($data);

        return $this->ok($this->shape($exam->fresh()->load(['subject', 'questions']), true), 'تم تحديث الامتحان');
    }

    public function destroy(Request $request, Exam $exam)
    {
        if ($exam->teacher_id !== $request->user()->id) {
            return $this->fail('لا يمكنك حذف هذا الامتحان', 403);
        }

        $exam->delete();

        return $this->ok(null, 'تم حذف الامتحان');
    }

    public function storeQuestion(Request $request, Exam $exam)
    {
        if ($exam->teacher_id !== $request->user()->id) {
            return $this->fail('لا يمكنك تعديل هذا الامتحان', 403);
        }

        $data = $this->validateQuestion($request);
        $question = $exam->questions()->create($data + [
            'sort_order' => $data['sort_order'] ?? ((int) $exam->questions()->max('sort_order') + 1),
        ]);

        return $this->ok($this->questionShape($question), 'تمت إضافة السؤال', 201);
    }

    public function updateQuestion(Request $request, ExamQuestion $question)
    {
        if ($question->exam->teacher_id !== $request->user()->id) {
            return $this->fail('لا يمكنك تعديل هذا السؤال', 403);
        }

        $question->update($this->validateQuestion($request));

        return $this->ok($this->questionShape($question->fresh()), 'تم تحديث السؤال');
    }

    public function destroyQuestion(Request $request, ExamQuestion $question)
    {
        if ($question->exam->teacher_id !== $request->user()->id) {
            return $this->fail('لا يمكنك حذف هذا السؤال', 403);
        }

        $question->delete();

        return $this->ok(null, 'تم حذف السؤال');
    }

    /** Per-student results for the exam. */
    public function results(Request $request, Exam $exam)
    {
        if ($exam->teacher_id !== $request->user()->id) {
            return $this->fail('لا يمكنك عرض نتائج هذا الامتحان', 403);
        }

        $students = $exam->subject->students()->orderBy('name')->get();
        $attempts = $exam->attempts()->with('student:id,name,email')->get()->keyBy('student_id');
        $total = $exam->totalMarks();

        $rows = $students->map(function ($student) use ($attempts, $total) {
            $attempt = $attempts->get($student->id);
            return [
                'student_id' => $student->id,
                'student' => $student->name,
                'email' => $student->email,
                'attempt_id' => $attempt?->id,
                'status' => $attempt ? ($attempt->pending_grading ? 'pending_grading' : $attempt->status) : 'not_started',
                'score' => $attempt?->score !== null ? (float) $attempt->score : null,
                'total_marks' => (float) ($attempt?->total_marks ?? $total),
                'submitted_at' => $attempt?->submitted_at?->toIso8601String(),
            ];
        });

        $submitted = $attempts->filter(fn (ExamAttempt $a) => $a->status === 'submitted');
        $scores = $submitted->pluck('score')->filter(fn ($v) => $v !== null)->map(fn ($v) => (float) $v);

        return $this->ok([
            'exam' => $this->shape($exam->load('subject')),
            'total_marks' => $total,
            'rows' => $rows->values(),
            'summary' => [
                'submitted' => $submitted->count(),
                'average' => $scores->count() ? round($scores->avg(), 2) : null,
                'highest' => $scores->count() ? $scores->max() : null,
                'lowest' => $scores->count() ? $scores->min() : null,
                'pass_rate' => $submitted->count()
                    ? round($submitted->filter(fn (ExamAttempt $a) => $total > 0 && ((float) $a->score / $total * 100) >= (float) $exam->pass_mark)->count() / $submitted->count() * 100, 1)
                    : null,
            ],
        ]);
    }

    private function validateQuestion(Request $request): array
    {
        $data = $request->validate([
            'type' => ['required', 'in:mcq,true_false,short,essay'],
            'question' => ['required', 'string'],
            'options' => ['nullable', 'array'],
            'options.*' => ['string'],
            'correct_answer' => ['required_unless:type,essay', 'nullable', 'string'],
            'marks' => ['required', 'numeric', 'min:0.5', 'max:100'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ]);

        $data['correct_answer'] = $data['correct_answer'] ?? '';

        if ($data['type'] === 'mcq' && count($data['options'] ?? []) < 2) {
            abort(response()->json(['success' => false, 'message' => 'سؤال الاختيار من متعدد يحتاج خيارين على الأقل'], 422));
        }

        return $data;
    }

    private function questionShape(ExamQuestion $q): array
    {
        return [
            'id' => $q->id,
            'exam_id' => $q->exam_id,
            'type' => $q->type,
            'question' => $q->question,
            'options' => $q->options ?? [],
            'correct_answer' => $q->correct_answer,
            'marks' => (float) $q->marks,
            'sort_order' => $q->sort_order,
        ];
    }

    private function shape(Exam $e, bool $withQuestions = false): array
    {
        $data = [
            'id' => $e->id,
            'subject_id' => $e->subject_id,
            'subject' => $e->subject?->name,
            'icon' => $e->subject?->icon,
            'color' => $e->subject?->color,
            'title' => $e->title,
            'description' => $e->description,
            'starts_at' => $e->starts_at?->toIso8601String(),
            'ends_at' => $e->ends_at?->toIso8601String(),
            'duration_minutes' => $e->duration_minutes,
            'pass_mark' => (float) $e->pass_mark,
            'shuffle_questions' => $e->shuffle_questions,
            'shuffle_options' => $e->shuffle_options,
            'questions_per_attempt' => $e->questions_per_attempt,
            'show_answers' => $e->show_answers,
            'is_published' => $e->is_published,
            'questions_count' => $e->questions_count ?? $e->questions()->count(),
            'attempts_count' => $e->attempts_count ?? $e->attempts()->count(),
            'total_marks' => (float) $e->questions()->sum('marks'),
        ];

        if ($withQuestions) {
            $data['questions'] = $e->questions->map(fn (ExamQuestion $q) => $this->questionShape($q))->values();
        }

        return $data;
    }
}
