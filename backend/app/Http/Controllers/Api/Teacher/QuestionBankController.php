<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Http\Controllers\Api\ApiController;
use App\Models\Exam;
use App\Models\QuestionBank;
use Illuminate\Http\Request;

class QuestionBankController extends ApiController
{
    use GuardTrait;

    public function index(Request $request)
    {
        $q = QuestionBank::where('teacher_id', $request->user()->id)->with('subject:id,name')->latest('id');
        foreach (['subject_id', 'type', 'difficulty', 'tag'] as $f) {
            if ($v = $request->query($f)) {
                $q->where($f, $v);
            }
        }
        if ($s = trim((string) $request->query('search'))) {
            $q->where('question', 'like', "%{$s}%");
        }

        return $this->ok($q->limit(500)->get()->map->toApi());
    }

    private function rules(): array
    {
        return [
            'subject_id' => ['required', 'integer', 'exists:subjects,id'],
            'type' => ['required', 'in:mcq,true_false,short,essay'],
            'question' => ['required', 'string'],
            'options' => ['nullable', 'array'],
            'options.*' => ['string'],
            'correct_answer' => ['required_unless:type,essay', 'nullable', 'string'],
            'marks' => ['required', 'numeric', 'min:0.5', 'max:100'],
            'difficulty' => ['nullable', 'in:easy,medium,hard'],
            'tag' => ['nullable', 'string', 'max:60'],
        ];
    }

    public function store(Request $request)
    {
        $data = $request->validate($this->rules());
        if (! $this->ownsSubject($request->user(), (int) $data['subject_id'])) {
            return $this->fail('لا تدرّس هذه المادة', 403);
        }
        if ($data['type'] === 'mcq' && count($data['options'] ?? []) < 2) {
            return $this->fail('سؤال الاختيار من متعدد يحتاج خيارين على الأقل');
        }
        $item = QuestionBank::create($data + ['teacher_id' => $request->user()->id]);

        return $this->ok($item->load('subject')->toApi(), 'تمت الإضافة لبنك الأسئلة', 201);
    }

    public function update(Request $request, QuestionBank $question)
    {
        if ($question->teacher_id !== $request->user()->id) {
            return $this->fail('غير مسموح', 403);
        }
        $data = $request->validate($this->rules());
        if (! $this->ownsSubject($request->user(), (int) $data['subject_id'])) {
            return $this->fail('لا تدرّس هذه المادة', 403);
        }
        $question->update($data);

        return $this->ok($question->fresh()->load('subject')->toApi(), 'تم التحديث');
    }

    public function destroy(Request $request, QuestionBank $question)
    {
        if ($question->teacher_id !== $request->user()->id) {
            return $this->fail('غير مسموح', 403);
        }
        $question->delete();

        return $this->ok(null, 'تم الحذف');
    }

    /**
     * Copy questions from the bank into an exam. Either explicit ids, or
     * random: pick N random questions matching optional type/difficulty/tag filters.
     */
    public function addToExam(Request $request, Exam $exam)
    {
        if ($exam->teacher_id !== $request->user()->id) {
            return $this->fail('لا يمكنك تعديل هذا الامتحان', 403);
        }
        $data = $request->validate([
            'question_ids' => ['nullable', 'array'],
            'question_ids.*' => ['integer'],
            'random_count' => ['nullable', 'integer', 'min:1', 'max:200'],
            'type' => ['nullable', 'in:mcq,true_false,short,essay'],
            'difficulty' => ['nullable', 'in:easy,medium,hard'],
            'tag' => ['nullable', 'string', 'max:60'],
        ]);

        $q = QuestionBank::where('teacher_id', $request->user()->id)->where('subject_id', $exam->subject_id);
        if (! empty($data['question_ids'])) {
            $q->whereIn('id', $data['question_ids']);
        } else {
            foreach (['type', 'difficulty', 'tag'] as $f) {
                if (! empty($data[$f])) {
                    $q->where($f, $data[$f]);
                }
            }
        }
        $items = $q->get();
        if (empty($data['question_ids']) && ! empty($data['random_count'])) {
            $items = $items->shuffle()->take($data['random_count']);
        }
        if ($items->isEmpty()) {
            return $this->fail('مفيش أسئلة مطابقة في بنك الأسئلة لمادة الامتحان');
        }

        $order = (int) $exam->questions()->max('sort_order');
        foreach ($items as $item) {
            $exam->questions()->create([
                'type' => $item->type, 'question' => $item->question, 'options' => $item->options,
                'correct_answer' => $item->correct_answer ?? '', 'marks' => $item->marks, 'sort_order' => ++$order,
            ]);
        }

        return $this->ok(['added' => $items->count()], 'تمت إضافة '.$items->count().' سؤال للامتحان');
    }
}
