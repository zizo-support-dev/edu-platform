<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Exam extends Model
{
    use HasFactory;

    protected $fillable = ['subject_id', 'teacher_id', 'title', 'description', 'starts_at', 'ends_at', 'duration_minutes', 'pass_mark', 'shuffle_questions', 'show_answers', 'is_published', 'questions_per_attempt', 'shuffle_options'];

    protected function casts(): array
    {
        return [
            'starts_at' => 'datetime', 'ends_at' => 'datetime',
            'shuffle_questions' => 'boolean', 'shuffle_options' => 'boolean', 'show_answers' => 'boolean', 'is_published' => 'boolean',
            'pass_mark' => 'decimal:2',
        ];
    }

    public function subject(): BelongsTo { return $this->belongsTo(Subject::class); }
    public function teacher(): BelongsTo { return $this->belongsTo(User::class, 'teacher_id'); }
    public function questions(): HasMany { return $this->hasMany(ExamQuestion::class)->orderBy('sort_order')->orderBy('id'); }
    public function attempts(): HasMany { return $this->hasMany(ExamAttempt::class); }

    public function totalMarks(): float
    {
        return (float) $this->questions()->sum('marks');
    }

    public function isOpen(): bool
    {
        if (! $this->is_published) {
            return false;
        }
        $now = now();
        if ($this->starts_at && $now->lessThan($this->starts_at)) {
            return false;
        }
        if ($this->ends_at && $now->greaterThan($this->ends_at)) {
            return false;
        }
        return true;
    }
}
