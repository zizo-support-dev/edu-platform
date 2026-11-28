<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Http\Controllers\Api\ApiController;
use App\Models\LiveSession;
use Illuminate\Http\Request;

class LiveSessionController extends ApiController
{
    use GuardTrait;

    public function index(Request $request)
    {
        $sessions = LiveSession::query()
            ->where('teacher_id', $request->user()->id)
            ->with('subject:id,name,icon,color')
            ->orderByDesc('starts_at')
            ->get();

        return $this->ok($sessions->map(fn (LiveSession $s) => $this->shape($s)));
    }

    public function store(Request $request)
    {
        $teacher = $request->user();

        $data = $request->validate([
            'subject_id' => ['required', 'integer', 'exists:subjects,id'],
            'title' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string'],
            'starts_at' => ['required', 'date'],
            'duration_minutes' => ['nullable', 'integer', 'min:5', 'max:480'],
            'platform' => ['nullable', 'string', 'max:30'],
            'meeting_url' => ['required', 'url', 'max:500'],
            'recording_url' => ['sometimes', 'nullable', 'url', 'max:500'],
        ]);

        if (! $this->ownsSubject($teacher, (int) $data['subject_id'])) {
            return $this->fail('لا تدرّس هذه المادة', 403);
        }

        $session = LiveSession::create($data + [
            'teacher_id' => $teacher->id,
            'duration_minutes' => $data['duration_minutes'] ?? 60,
            'platform' => $data['platform'] ?? 'google_meet',
            'status' => 'scheduled',
        ]);

        return $this->ok($this->shape($session->load('subject')), 'تم جدولة الحصة', 201);
    }

    public function update(Request $request, LiveSession $liveSession)
    {
        if ($liveSession->teacher_id !== $request->user()->id) {
            return $this->fail('لا يمكنك تعديل هذه الحصة', 403);
        }

        $data = $request->validate([
            'title' => ['sometimes', 'string', 'max:150'],
            'description' => ['nullable', 'string'],
            'starts_at' => ['sometimes', 'date'],
            'duration_minutes' => ['sometimes', 'integer', 'min:5', 'max:480'],
            'platform' => ['sometimes', 'string', 'max:30'],
            'meeting_url' => ['sometimes', 'url', 'max:500'],
            'recording_url' => ['sometimes', 'nullable', 'url', 'max:500'],
            'status' => ['sometimes', 'in:scheduled,live,ended,canceled'],
        ]);

        $liveSession->update($data);

        return $this->ok($this->shape($liveSession->fresh()->load('subject')), 'تم تحديث الحصة');
    }

    public function destroy(Request $request, LiveSession $liveSession)
    {
        if ($liveSession->teacher_id !== $request->user()->id) {
            return $this->fail('لا يمكنك حذف هذه الحصة', 403);
        }

        $liveSession->delete();

        return $this->ok(null, 'تم حذف الحصة');
    }

    private function shape(LiveSession $s): array
    {
        return [
            'id' => $s->id,
            'subject_id' => $s->subject_id,
            'subject' => $s->subject?->name,
            'icon' => $s->subject?->icon,
            'color' => $s->subject?->color,
            'title' => $s->title,
            'description' => $s->description,
            'starts_at' => $s->starts_at?->toIso8601String(),
            'duration_minutes' => $s->duration_minutes,
            'platform' => $s->platform,
            'meeting_url' => $s->meeting_url,
            'recording_url' => $s->recording_url,
            'status' => $s->status,
        ];
    }
}
