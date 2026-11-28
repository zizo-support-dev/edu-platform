<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\Role;
use App\Http\Controllers\Api\ApiController;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class SubjectController extends ApiController
{
    public function index(Request $request)
    {
        $subjects = Subject::query()
            ->withCount(['teachers', 'students', 'assignments', 'exams'])
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();

        return $this->ok($subjects->map(fn (Subject $s) => $this->shape($s)));
    }

    public function show(Subject $subject)
    {
        $subject->load(['teachers:id,name,email', 'students:id,name,email']);
        $subject->loadCount(['teachers', 'students', 'assignments', 'exams']);

        return $this->ok($this->shape($subject) + [
            'teachers' => $subject->teachers->map(fn (User $u) => ['id' => $u->id, 'name' => $u->name, 'email' => $u->email]),
            'students' => $subject->students->map(fn (User $u) => ['id' => $u->id, 'name' => $u->name, 'email' => $u->email]),
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'code' => ['required', 'string', 'max:30', 'unique:subjects,code'],
            'description' => ['nullable', 'string'],
            'color' => ['nullable', 'string', 'max:20'],
            'icon' => ['nullable', 'string', 'max:16'],
            'is_active' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ]);

        $subject = Subject::create($data + ['created_by' => $request->user()->id]);

        return $this->ok($this->shape($subject), 'تم إضافة المادة', 201);
    }

    public function update(Request $request, Subject $subject)
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'code' => ['sometimes', 'string', 'max:30', Rule::unique('subjects', 'code')->ignore($subject->id)],
            'description' => ['nullable', 'string'],
            'color' => ['nullable', 'string', 'max:20'],
            'icon' => ['nullable', 'string', 'max:16'],
            'is_active' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ]);

        $subject->update($data);

        return $this->ok($this->shape($subject->fresh()), 'تم تحديث المادة');
    }

    public function destroy(Subject $subject)
    {
        $subject->delete();

        return $this->ok(null, 'تم حذف المادة');
    }

    /** Replace the list of teachers assigned to a subject. */
    public function syncTeachers(Request $request, Subject $subject)
    {
        $data = $request->validate([
            'teacher_ids' => ['array'],
            'teacher_ids.*' => ['integer', Rule::exists('users', 'id')->where('role', Role::Teacher->value)],
        ]);

        $subject->teachers()->sync($data['teacher_ids'] ?? []);

        return $this->ok($this->shape($subject->fresh()), 'تم تحديث معلمي المادة');
    }

    /** Replace the list of students enrolled in a subject. */
    public function syncStudents(Request $request, Subject $subject)
    {
        $data = $request->validate([
            'student_ids' => ['array'],
            'student_ids.*' => ['integer', Rule::exists('users', 'id')->where('role', Role::Student->value)],
        ]);

        $subject->students()->sync($data['student_ids'] ?? []);

        return $this->ok($this->shape($subject->fresh()), 'تم تحديث طلاب المادة');
    }

    private function shape(Subject $s): array
    {
        return [
            'id' => $s->id,
            'name' => $s->name,
            'code' => $s->code,
            'description' => $s->description,
            'color' => $s->color,
            'icon' => $s->icon,
            'is_active' => $s->is_active,
            'sort_order' => $s->sort_order,
            'teachers_count' => $s->teachers_count ?? null,
            'students_count' => $s->students_count ?? null,
            'assignments_count' => $s->assignments_count ?? null,
            'exams_count' => $s->exams_count ?? null,
        ];
    }
}
