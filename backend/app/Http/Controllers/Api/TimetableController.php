<?php

namespace App\Http\Controllers\Api;

use App\Models\Subject;
use App\Models\TimetableSlot;
use Illuminate\Http\Request;

class TimetableController extends ApiController
{
    /** The weekly timetable for whoever is asking (student/teacher/parent: theirs; admin: everything). */
    public function index(Request $request)
    {
        $user = $request->user();
        $q = TimetableSlot::with(['subject:id,name,icon,color', 'teacher:id,name'])->orderBy('day_of_week')->orderBy('starts_at');

        if ($user->isStudent()) {
            $q->whereIn('subject_id', $user->enrolledSubjects()->pluck('subjects.id'));
        } elseif ($user->isTeacher()) {
            $q->whereIn('subject_id', $user->taughtSubjects()->pluck('subjects.id'));
        } elseif ($user->isParent()) {
            $ids = Subject::whereHas('students', fn ($s) => $s->whereIn('users.id', $user->children()->pluck('users.id')))->pluck('id');
            $q->whereIn('subject_id', $ids);
        } elseif ($sid = $request->query('subject_id')) {
            $q->where('subject_id', $sid);
        }

        return $this->ok($q->get()->map->toApi());
    }

    private function rules(): array
    {
        return [
            'subject_id' => ['required', 'integer', 'exists:subjects,id'],
            'teacher_id' => ['nullable', 'integer', 'exists:users,id'],
            'day_of_week' => ['required', 'integer', 'between:0,6'],
            'starts_at' => ['required', 'regex:/^([01]\d|2[0-3]):[0-5]\d$/'],
            'ends_at' => ['required', 'regex:/^([01]\d|2[0-3]):[0-5]\d$/', 'after:starts_at'],
            'room' => ['nullable', 'string', 'max:60'],
        ];
    }

    private function canManage($user, int $subjectId): bool
    {
        return $user->isAdmin() || ($user->isTeacher() && $user->taughtSubjects()->where('subjects.id', $subjectId)->exists());
    }

    public function store(Request $request)
    {
        $data = $request->validate($this->rules());
        if (! $this->canManage($request->user(), (int) $data['subject_id'])) {
            return $this->fail('لا يمكنك إدارة جدول هذه المادة', 403);
        }
        if ($request->user()->isTeacher()) {
            $data['teacher_id'] = $request->user()->id;
        }
        $slot = TimetableSlot::create($data);

        return $this->ok($slot->load('subject', 'teacher')->toApi(), 'تمت إضافة الحصة', 201);
    }

    public function update(Request $request, TimetableSlot $slot)
    {
        $data = $request->validate($this->rules());
        if (! $this->canManage($request->user(), $slot->subject_id) || ! $this->canManage($request->user(), (int) $data['subject_id'])) {
            return $this->fail('لا يمكنك تعديل هذه الحصة', 403);
        }
        $slot->update($data);

        return $this->ok($slot->fresh()->load('subject', 'teacher')->toApi(), 'تم التحديث');
    }

    public function destroy(Request $request, TimetableSlot $slot)
    {
        if (! $this->canManage($request->user(), $slot->subject_id)) {
            return $this->fail('لا يمكنك حذف هذه الحصة', 403);
        }
        $slot->delete();

        return $this->ok(null, 'تم الحذف');
    }
}
