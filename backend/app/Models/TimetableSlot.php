<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TimetableSlot extends Model
{
    protected $fillable = ['subject_id', 'teacher_id', 'day_of_week', 'starts_at', 'ends_at', 'room'];

    public function subject(): BelongsTo { return $this->belongsTo(Subject::class); }
    public function teacher(): BelongsTo { return $this->belongsTo(User::class, 'teacher_id'); }

    public function toApi(): array
    {
        return [
            'id' => $this->id, 'subject_id' => $this->subject_id, 'subject' => $this->subject?->name,
            'icon' => $this->subject?->icon, 'color' => $this->subject?->color,
            'teacher_id' => $this->teacher_id, 'teacher' => $this->teacher?->name,
            'day_of_week' => (int) $this->day_of_week, 'starts_at' => $this->starts_at, 'ends_at' => $this->ends_at,
            'room' => $this->room,
        ];
    }
}
