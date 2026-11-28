<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Api\ApiController;
use App\Models\Assignment;
use App\Models\Submission;
use Illuminate\Http\Request;

class AssignmentController extends ApiController
{
    public function index(Request $request)
    {
        $student = $request->user();
        $subjectIds = $student->enrolledSubjects()->pluck('subjects.id');

        $assignments = Assignment::query()
            ->whereIn('subject_id', $subjectIds)
            ->where('is_published', true)
            ->with('subject:id,name,icon,color')
            ->with(['submissions' => fn ($q) => $q->where('student_id', $student->id)])
            ->orderByDesc('due_at')
            ->get();

        return $this->ok($assignments->map(function (Assignment $a) {
            $sub = $a->submissions->first();
            return [
                'id' => $a->id,
                'title' => $a->title,
                'description' => $a->description,
                'subject' => $a->subject?->name,
                'icon' => $a->subject?->icon,
                'color' => $a->subject?->color,
                'due_at' => $a->due_at?->toIso8601String(),
                'max_score' => (float) $a->max_score,
                'attachment_url' => $a->attachment_path ? \App\Support\Media::url($a->attachment_path) : null,
                'submission' => $sub ? [
                    'id' => $sub->id,
                    'content' => $sub->content,
                    'file_url' => $sub->file_path ? \App\Support\Media::url($sub->file_path) : null,
                    'submitted_at' => $sub->submitted_at?->toIso8601String(),
                    'score' => $sub->score !== null ? (float) $sub->score : null,
                    'feedback' => $sub->feedback,
                    'is_late' => $sub->isLate(),
                    'is_graded' => $sub->graded_at !== null,
                ] : null,
            ];
        })->values());
    }

    public function submit(Request $request, Assignment $assignment)
    {
        $student = $request->user();

        if (! $student->enrolledSubjects()->where('subjects.id', $assignment->subject_id)->exists()) {
            return $this->fail('أنت غير مسجل في هذه المادة', 403);
        }

        if (! $assignment->is_published) {
            return $this->fail('هذا الواجب غير متاح', 403);
        }

        $data = $request->validate([
            'content' => ['nullable', 'string', 'max:20000'],
            'file' => ['nullable', 'file', 'max:10240'],
        ]);

        if (blank($data['content'] ?? null) && ! $request->hasFile('file')) {
            return $this->fail('اكتب إجابة أو ارفع ملف قبل التسليم');
        }

        $existing = Submission::where('assignment_id', $assignment->id)
            ->where('student_id', $student->id)
            ->first();

        if ($existing && $existing->graded_at) {
            return $this->fail('تم تصحيح هذا الواجب، لا يمكن التعديل');
        }

        $payload = [
            'content' => $data['content'] ?? null,
            'submitted_at' => now(),
        ];

        if ($request->hasFile('file')) {
            $payload['file_path'] = \App\Support\Media::store($request->file('file'), 'submissions');
        }

        $submission = Submission::updateOrCreate(
            ['assignment_id' => $assignment->id, 'student_id' => $student->id],
            $payload,
        );

        return $this->ok([
            'id' => $submission->id,
            'submitted_at' => $submission->submitted_at?->toIso8601String(),
            'is_late' => $submission->isLate(),
        ], 'تم تسليم الواجب');
    }
}
