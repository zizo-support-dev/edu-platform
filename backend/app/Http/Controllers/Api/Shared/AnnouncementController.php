<?php

namespace App\Http\Controllers\Api\Shared;

use App\Http\Controllers\Api\ApiController;
use App\Models\Announcement;
use Illuminate\Http\Request;

class AnnouncementController extends ApiController
{
    public function index(Request $request)
    {
        $user = $request->user();

        $query = Announcement::query()->with(['author:id,name,role', 'subject:id,name'])->latest();

        if ($user->isStudent()) {
            $ids = $user->enrolledSubjects()->pluck('subjects.id');
            $query->where(fn ($q) => $q->whereNull('subject_id')->orWhereIn('subject_id', $ids));
        } elseif ($user->isTeacher()) {
            $ids = $user->taughtSubjects()->pluck('subjects.id');
            $query->where(fn ($q) => $q->whereNull('subject_id')->orWhereIn('subject_id', $ids));
        }

        return $this->ok($query->limit(50)->get()->map(fn (Announcement $a) => [
            'id' => $a->id,
            'title' => $a->title,
            'body' => $a->body,
            'subject' => $a->subject?->name,
            'author' => $a->author?->name,
            'created_at' => $a->created_at?->toIso8601String(),
        ]));
    }

    public function store(Request $request)
    {
        $user = $request->user();
        $data = $request->validate([
            'title' => ['required', 'string', 'max:150'],
            'body' => ['required', 'string'],
            'subject_id' => ['nullable', 'integer', 'exists:subjects,id'],
        ]);

        if ($data['subject_id'] ?? null) {
            if ($user->isTeacher() && ! $user->taughtSubjects()->where('subjects.id', $data['subject_id'])->exists()) {
                return $this->fail('لا يمكنك النشر في مادة لا تدرّسها', 403);
            }
        }

        $announcement = Announcement::create($data + ['author_id' => $user->id]);

        return $this->ok($announcement, 'تم نشر الإعلان', 201);
    }

    public function destroy(Request $request, Announcement $announcement)
    {
        $user = $request->user();
        if (! $user->isAdmin() && $announcement->author_id !== $user->id) {
            return $this->fail('لا يمكنك حذف هذا الإعلان', 403);
        }
        $announcement->delete();

        return $this->ok(null, 'تم حذف الإعلان');
    }
}
