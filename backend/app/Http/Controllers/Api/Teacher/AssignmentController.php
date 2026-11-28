<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Http\Controllers\Api\ApiController;
use App\Models\Assignment;
use App\Models\Submission;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class AssignmentController extends ApiController
{
    use GuardTrait;

    public function index(Request $request)
    {
        $teacher = $request->user();

        $query = Assignment::query()
            ->where('teacher_id', $teacher->id)
            ->with('subject:id,name,icon,color')
            ->withCount(['submissions', 'submissions as graded_count' => fn ($q) => $q->whereNotNull('graded_at')])
            ->latest('id');

        if ($subjectId = $request->query('subject_id')) {
            $query->where('subject_id', $subjectId);
        }

        return $this->ok($query->get()->map(fn (Assignment $a) => $this->shape($a)));
    }

    public function store(Request $request)
    {
        $teacher = $request->user();

        $data = $request->validate([
            'subject_id' => ['required', 'integer', 'exists:subjects,id'],
            'title' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string'],
            'due_at' => ['nullable', 'date'],
            'max_score' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'is_published' => ['sometimes', 'boolean'],
            'attachment' => ['nullable', 'file', 'max:10240'],
        ]);

        if (! $this->ownsSubject($teacher, (int) $data['subject_id'])) {
            return $this->fail('لا تدرّس هذه المادة', 403);
        }

        if ($request->hasFile('attachment')) {
            $data['attachment_path'] = \App\Support\Media::store($request->file('attachment'), 'assignments');
        }
        unset($data['attachment']);

        $assignment = Assignment::create($data + [
            'teacher_id' => $teacher->id,
            'is_published' => $data['is_published'] ?? true,
            'max_score' => $data['max_score'] ?? 10,
        ]);

        return $this->ok($this->shape($assignment->load('subject')), 'تم إضافة الواجب', 201);
    }

    public function update(Request $request, Assignment $assignment)
    {
        $teacher = $request->user();
        if ($assignment->teacher_id !== $teacher->id) {
            return $this->fail('لا يمكنك تعديل هذا الواجب', 403);
        }

        $data = $request->validate([
            'title' => ['sometimes', 'string', 'max:150'],
            'description' => ['nullable', 'string'],
            'due_at' => ['nullable', 'date'],
            'max_score' => ['sometimes', 'numeric', 'min:0', 'max:100'],
            'is_published' => ['sometimes', 'boolean'],
            'attachment' => ['nullable', 'file', 'max:10240'],
        ]);

        if ($request->hasFile('attachment')) {
            $data['attachment_path'] = \App\Support\Media::store($request->file('attachment'), 'assignments');
        }
        unset($data['attachment']);

        $assignment->update($data);

        return $this->ok($this->shape($assignment->fresh()->load('subject')), 'تم تحديث الواجب');
    }

    public function destroy(Request $request, Assignment $assignment)
    {
        if ($assignment->teacher_id !== $request->user()->id) {
            return $this->fail('لا يمكنك حذف هذا الواجب', 403);
        }

        $assignment->delete();

        return $this->ok(null, 'تم حذف الواجب');
    }

    /** All students of the subject with their submission state. */
    public function submissions(Request $request, Assignment $assignment)
    {
        $teacher = $request->user();
        if ($assignment->teacher_id !== $teacher->id) {
            return $this->fail('لا يمكنك عرض هذا الواجب', 403);
        }

        $students = $assignment->subject->students()->orderBy('name')->get();
        $submissions = $assignment->submissions()->get()->keyBy('student_id');

        return $this->ok([
            'assignment' => $this->shape($assignment->load('subject')),
            'rows' => $students->map(function ($student) use ($submissions) {
                $sub = $submissions->get($student->id);
                return [
                    'student_id' => $student->id,
                    'student' => $student->name,
                    'email' => $student->email,
                    'submission_id' => $sub?->id,
                    'submitted_at' => $sub?->submitted_at?->toIso8601String(),
                    'content' => $sub?->content,
                    'file_url' => $sub?->file_path ? \App\Support\Media::url($sub->file_path) : null,
                    'score' => $sub?->score !== null ? (float) $sub->score : null,
                    'feedback' => $sub?->feedback,
                    'is_late' => $sub?->isLate() ?? false,
                    'status' => $sub === null ? 'missing' : ($sub->graded_at ? 'graded' : 'pending'),
                ];
            }),
        ]);
    }

    /** Grade (or re-grade) a submission. */
    public function grade(Request $request, Submission $submission)
    {
        $teacher = $request->user();
        $assignment = $submission->assignment;

        if (! $assignment || $assignment->teacher_id !== $teacher->id) {
            return $this->fail('لا يمكنك تصحيح هذا التسليم', 403);
        }

        $data = $request->validate([
            'score' => ['required', 'numeric', 'min:0', 'max:'.(float) $assignment->max_score],
            'feedback' => ['nullable', 'string', 'max:2000'],
        ]);

        $submission->update([
            'score' => $data['score'],
            'feedback' => $data['feedback'] ?? null,
            'graded_at' => now(),
            'graded_by' => $teacher->id,
        ]);

        return $this->ok([
            'id' => $submission->id,
            'score' => (float) $submission->score,
            'feedback' => $submission->feedback,
            'graded_at' => $submission->graded_at?->toIso8601String(),
        ], 'تم حفظ الدرجة');
    }

    private function shape(Assignment $a): array
    {
        return [
            'id' => $a->id,
            'subject_id' => $a->subject_id,
            'subject' => $a->subject?->name,
            'icon' => $a->subject?->icon,
            'color' => $a->subject?->color,
            'title' => $a->title,
            'description' => $a->description,
            'due_at' => $a->due_at?->toIso8601String(),
            'max_score' => (float) $a->max_score,
            'is_published' => $a->is_published,
            'attachment_url' => $a->attachment_path ? \App\Support\Media::url($a->attachment_path) : null,
            'submissions_count' => $a->submissions_count ?? $a->submissions()->count(),
            'graded_count' => $a->graded_count ?? $a->submissions()->whereNotNull('graded_at')->count(),
            'created_at' => $a->created_at?->toIso8601String(),
        ];
    }
}
