<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Http\Controllers\Api\ApiController;
use App\Models\Exam;
use App\Models\ExamAnswer;
use App\Support\Notifier;
use Illuminate\Http\Request;

class EssayGradingController extends ApiController
{
    public function index(Request $request, Exam $exam)
    {
        if ($exam->teacher_id !== $request->user()->id) {
            return $this->fail('غير مسموح', 403);
        }
        $answers = ExamAnswer::whereHas('question', fn ($q) => $q->where('exam_id', $exam->id)->where('type', 'essay'))
            ->whereHas('attempt', fn ($q) => $q->where('status', 'submitted'))
            ->with(['question', 'attempt.student:id,name'])->orderBy('id')->get();

        return $this->ok($answers->map(fn (ExamAnswer $a) => [
            'id' => $a->id,
            'student' => $a->attempt->student?->name,
            'question' => $a->question->question,
            'answer' => $a->answer,
            'max_marks' => (float) $a->question->marks,
            'marks' => $a->graded_at ? (float) $a->marks_awarded : null,
            'feedback' => $a->feedback,
            'graded' => $a->graded_at !== null,
        ])->values());
    }

    public function grade(Request $request, ExamAnswer $answer)
    {
        $answer->load('question.exam', 'attempt.student.parents');
        if ($answer->question->type !== 'essay' || $answer->question->exam->teacher_id !== $request->user()->id) {
            return $this->fail('غير مسموح', 403);
        }
        $data = $request->validate([
            'marks' => ['required', 'numeric', 'min:0', 'max:'.(float) $answer->question->marks],
            'feedback' => ['nullable', 'string', 'max:2000'],
        ]);

        $answer->update([
            'marks_awarded' => $data['marks'], 'feedback' => $data['feedback'] ?? null,
            'graded_at' => now(), 'is_correct' => (float) $data['marks'] >= (float) $answer->question->marks,
        ]);

        // when every essay of the attempt is graded, finish the attempt and tell the student/parents
        $attempt = $answer->attempt;
        $essayIds = $attempt->exam->questions()->where('type', 'essay')->pluck('id');
        if (is_array($attempt->question_ids)) {
            $essayIds = $essayIds->intersect($attempt->question_ids);
        }
        $remaining = ExamAnswer::where('attempt_id', $attempt->id)->whereIn('question_id', $essayIds)->whereNull('graded_at')->count();
        $score = (float) ExamAnswer::where('attempt_id', $attempt->id)->sum('marks_awarded');
        $attempt->update(['score' => $score, 'pending_grading' => $remaining > 0]);

        if ($remaining === 0) {
            Notifier::send(Notifier::withParents([$attempt->student]), 'grade', 'نتيجة الامتحان: '.$attempt->exam->title,
                $attempt->student->name.': '.$score.' من '.(float) $attempt->total_marks, '/student/exams');
        }

        return $this->ok(['attempt_score' => $score, 'pending_grading' => $remaining > 0], 'تم حفظ الدرجة');
    }
}
