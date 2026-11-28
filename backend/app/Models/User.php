<?php

namespace App\Models;

use App\Enums\Role;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'name', 'email', 'password', 'role', 'phone', 'avatar_path', 'bio', 'is_active', 'created_by',
    ];

    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
            'role' => Role::class,
        ];
    }

    public function isSystem(): bool { return $this->role === Role::System; }
    public function isAdmin(): bool { return in_array($this->role, [Role::System, Role::Admin], true); }
    public function isTeacher(): bool { return $this->role === Role::Teacher; }
    public function isStudent(): bool { return $this->role === Role::Student; }
    public function isParent(): bool { return $this->role === Role::Parent; }

    public function children(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'parent_student', 'parent_id', 'student_id')->withPivot('relation')->withTimestamps();
    }

    public function parents(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'parent_student', 'student_id', 'parent_id')->withTimestamps();
    }

    public function appNotifications(): HasMany { return $this->hasMany(AppNotification::class); }

    public function taughtSubjects(): BelongsToMany
    {
        return $this->belongsToMany(Subject::class, 'subject_teacher', 'teacher_id', 'subject_id')->withTimestamps();
    }

    public function enrolledSubjects(): BelongsToMany
    {
        return $this->belongsToMany(Subject::class, 'enrollments', 'student_id', 'subject_id')->withTimestamps();
    }

    public function assignments(): HasMany { return $this->hasMany(Assignment::class, 'teacher_id'); }
    public function submissions(): HasMany { return $this->hasMany(Submission::class, 'student_id'); }
    public function attempts(): HasMany { return $this->hasMany(ExamAttempt::class, 'student_id'); }

    /** Permission list for the frontend to render menus/buttons. */
    public function permissions(): array
    {
        $map = [
            'system' => ['system.manage', 'users.manage', 'admins.manage', 'subjects.manage', 'reports.view', 'teacher.tools', 'student.tools'],
            'admin' => ['users.manage', 'subjects.manage', 'reports.view'],
            'teacher' => ['teacher.tools', 'grading.manage'],
            'student' => ['student.tools'],
            'parent' => ['parent.tools'],
        ];

        return $map[$this->role->value] ?? [];
    }

    public function toApi(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->role->value,
            'role_label' => $this->role->label(),
            'phone' => $this->phone,
            'bio' => $this->bio,
            'avatar_url' => $this->avatar_path ? \App\Support\Media::url($this->avatar_path) : null,
            'is_active' => $this->is_active,
            'email_verified' => $this->email_verified_at !== null,
            'permissions' => $this->permissions(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
