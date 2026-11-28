<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Submission extends Model
{
    use HasFactory;

    protected $fillable = ['assignment_id', 'student_id', 'content', 'file_path', 'submitted_at', 'score', 'feedback', 'graded_at', 'graded_by'];

    protected function casts(): array
    {
        return ['submitted_at' => 'datetime', 'graded_at' => 'datetime', 'score' => 'decimal:2'];
    }

    public function assignment(): BelongsTo { return $this->belongsTo(Assignment::class); }
    public function student(): BelongsTo { return $this->belongsTo(User::class, 'student_id'); }
    public function grader(): BelongsTo { return $this->belongsTo(User::class, 'graded_by'); }

    public function isGraded(): bool { return $this->graded_at !== null; }

    public function isLate(): bool
    {
        $due = $this->assignment?->due_at;
        return $due !== null && $this->submitted_at !== null && $this->submitted_at->greaterThan($due);
    }
}
