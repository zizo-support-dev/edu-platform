<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class QuestionBank extends Model
{
    protected $table = 'question_bank';

    protected $fillable = ['subject_id', 'teacher_id', 'type', 'question', 'options', 'correct_answer', 'marks', 'difficulty', 'tag'];

    protected function casts(): array
    {
        return ['options' => 'array', 'marks' => 'decimal:2'];
    }

    public function subject(): BelongsTo { return $this->belongsTo(Subject::class); }

    public function toApi(): array
    {
        return [
            'id' => $this->id, 'subject_id' => $this->subject_id, 'subject' => $this->subject?->name,
            'type' => $this->type, 'question' => $this->question, 'options' => $this->options ?? [],
            'correct_answer' => $this->correct_answer, 'marks' => (float) $this->marks,
            'difficulty' => $this->difficulty, 'tag' => $this->tag,
        ];
    }
}
