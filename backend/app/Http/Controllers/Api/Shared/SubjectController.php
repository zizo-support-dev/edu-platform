<?php

namespace App\Http\Controllers\Api\Shared;

use App\Http\Controllers\Api\ApiController;
use App\Models\Subject;
use Illuminate\Http\Request;

class SubjectController extends ApiController
{
    /** Subjects the current user can see, according to their role. */
    public function index(Request $request)
    {
        $user = $request->user();

        $query = Subject::query()->withCount(['teachers', 'students', 'assignments', 'exams']);

        if ($user->isTeacher()) {
            $query->whereHas('teachers', fn ($q) => $q->where('users.id', $user->id));
        } elseif ($user->isStudent()) {
            $query->whereHas('students', fn ($q) => $q->where('users.id', $user->id));
        }

        $subjects = $query->orderBy('sort_order')->orderBy('name')->get();

        return $this->ok($subjects->map(fn (Subject $s) => [
            'id' => $s->id,
            'name' => $s->name,
            'code' => $s->code,
            'description' => $s->description,
            'color' => $s->color,
            'icon' => $s->icon,
            'is_active' => $s->is_active,
            'teachers_count' => $s->teachers_count,
            'students_count' => $s->students_count,
            'assignments_count' => $s->assignments_count,
            'exams_count' => $s->exams_count,
        ]));
    }
}
