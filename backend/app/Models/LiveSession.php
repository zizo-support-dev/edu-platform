<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LiveSession extends Model
{
    use HasFactory;

    protected $fillable = ['subject_id', 'teacher_id', 'title', 'description', 'starts_at', 'duration_minutes', 'platform', 'meeting_url', 'recording_url', 'status'];

    protected function casts(): array
    {
        return ['starts_at' => 'datetime'];
    }

    public function subject(): BelongsTo { return $this->belongsTo(Subject::class); }
    public function teacher(): BelongsTo { return $this->belongsTo(User::class, 'teacher_id'); }
}
