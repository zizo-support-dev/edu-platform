<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ExamAttempt extends Model
{
    use HasFactory;

    protected $fillable = ['exam_id', 'student_id', 'started_at', 'submitted_at', 'score', 'total_marks', 'status', 'question_ids', 'pending_grading'];

    protected function casts(): array
    {
        return ['started_at' => 'datetime', 'submitted_at' => 'datetime', 'score' => 'decimal:2', 'total_marks' => 'decimal:2', 'question_ids' => 'array', 'pending_grading' => 'boolean'];
    }

    public function exam(): BelongsTo { return $this->belongsTo(Exam::class); }
    public function student(): BelongsTo { return $this->belongsTo(User::class, 'student_id'); }
    public function answers(): HasMany { return $this->hasMany(ExamAnswer::class, 'attempt_id'); }

    public function isSubmitted(): bool { return $this->status === 'submitted'; }

    public function deadline(): ?\Carbon\Carbon
    {
        if (! $this->exam) {
            return null;
        }
        $byDuration = $this->started_at?->copy()->addMinutes($this->exam->duration_minutes);
        $byExamEnd = $this->exam->ends_at;
        if ($byDuration && $byExamEnd) {
            return $byDuration->lessThan($byExamEnd) ? $byDuration : $byExamEnd;
        }
        return $byDuration ?? $byExamEnd;
    }
}
