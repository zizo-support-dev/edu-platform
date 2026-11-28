<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ExamAnswer extends Model
{
    use HasFactory;

    protected $fillable = ['attempt_id', 'question_id', 'answer', 'is_correct', 'marks_awarded'];

    protected function casts(): array
    {
        return ['is_correct' => 'boolean', 'marks_awarded' => 'decimal:2'];
    }

    public function question(): BelongsTo { return $this->belongsTo(ExamQuestion::class, 'question_id'); }
}
