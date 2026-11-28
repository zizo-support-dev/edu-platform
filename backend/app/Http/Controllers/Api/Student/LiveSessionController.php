<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Api\ApiController;
use App\Models\LiveSession;
use Illuminate\Http\Request;

class LiveSessionController extends ApiController
{
    public function index(Request $request)
    {
        $subjectIds = $request->user()->enrolledSubjects()->pluck('subjects.id');

        $sessions = LiveSession::query()
            ->whereIn('subject_id', $subjectIds)
            ->with('subject:id,name,icon,color', 'teacher:id,name')
            ->orderByDesc('starts_at')
            ->limit(60)
            ->get();

        return $this->ok($sessions->map(fn (LiveSession $s) => [
            'id' => $s->id,
            'title' => $s->title,
            'description' => $s->description,
            'subject' => $s->subject?->name,
            'icon' => $s->subject?->icon,
            'color' => $s->subject?->color,
            'teacher' => $s->teacher?->name,
            'starts_at' => $s->starts_at?->toIso8601String(),
            'duration_minutes' => $s->duration_minutes,
            'platform' => $s->platform,
            'meeting_url' => $s->meeting_url,
            'recording_url' => $s->recording_url,
            'status' => $s->status,
        ]));
    }
}
