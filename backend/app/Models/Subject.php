<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Subject extends Model
{
    use HasFactory;

    protected $fillable = ['name', 'code', 'description', 'color', 'icon', 'is_active', 'sort_order', 'created_by'];

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }

    public function teachers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'subject_teacher', 'subject_id', 'teacher_id')->withTimestamps();
    }

    public function students(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'enrollments', 'subject_id', 'student_id')->withTimestamps();
    }

    public function assignments(): HasMany { return $this->hasMany(Assignment::class); }
    public function exams(): HasMany { return $this->hasMany(Exam::class); }
    public function liveSessions(): HasMany { return $this->hasMany(LiveSession::class); }
}
