<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Models\Subject;

trait GuardTrait
{
    /** Ensure the teacher actually teaches this subject. */
    protected function ownsSubject($user, int $subjectId): bool
    {
        return $user->taughtSubjects()->where('subjects.id', $subjectId)->exists();
    }
}
