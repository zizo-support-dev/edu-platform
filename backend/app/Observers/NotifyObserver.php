<?php

namespace App\Observers;

use App\Models\Announcement;
use App\Models\Assignment;
use App\Models\Exam;
use App\Models\LiveSession;
use App\Models\Submission;
use App\Models\User;
use App\Support\Notifier;
use Illuminate\Support\Facades\Log;

/** Turns platform events into notifications for students and their parents. */
class NotifyObserver
{
    private function students(int $subjectId): array
    {
        return User::whereHas('enrolledSubjects', fn ($q) => $q->where('subjects.id', $subjectId))
            ->where('is_active', true)->with('parents')->get()->all();
    }

    private function safe(callable $fn): void
    {
        try {
            $fn();
        } catch (\Throwable $e) {
            Log::warning('notify failed: '.$e->getMessage());
        }
    }

    public static function register(): void
    {
        $o = new self();

        Assignment::created(fn (Assignment $a) => $a->is_published && $o->safe(fn () => Notifier::send(
            Notifier::withParents($o->students($a->subject_id)), 'assignment', 'واجب جديد: '.$a->title,
            ($a->subject?->name ?? '').($a->due_at ? ' - آخر موعد '.$a->due_at->format('Y-m-d H:i') : ''), '/student/assignments')));

        Submission::updated(function (Submission $s) use ($o) {
            if ($s->wasChanged('graded_at') && $s->graded_at) {
                $o->safe(function () use ($s) {
                    $student = $s->student()->with('parents')->first();
                    if (! $student) {
                        return;
                    }
                    $title = $s->assignment?->title;
                    Notifier::send(Notifier::withParents([$student]), 'grade',
                        'تم تصحيح الواجب: '.$title,
                        "{$student->name}: ".(float) $s->score.' من '.(float) ($s->assignment?->max_score ?? 0), '/student/grades');
                });
            }
        });

        $examPublished = function (Exam $e) use ($o) {
            if ($e->is_published && ($e->wasRecentlyCreated || $e->wasChanged('is_published'))) {
                $o->safe(fn () => Notifier::send(Notifier::withParents($o->students($e->subject_id)), 'exam',
                    'امتحان جديد: '.$e->title, ($e->starts_at ? 'يبدأ '.$e->starts_at->format('Y-m-d H:i') : ''), '/student/exams'));
            }
        };
        Exam::created($examPublished);
        Exam::updated($examPublished);

        Announcement::created(function (Announcement $a) use ($o) {
            $o->safe(function () use ($a) {
                $users = $a->subject_id
                    ? Notifier::withParents(User::whereHas('enrolledSubjects', fn ($q) => $q->where('subjects.id', $a->subject_id))->where('is_active', true)->with('parents')->get())
                    : User::where('is_active', true)->get()->all();
                Notifier::send($users, 'announcement', 'إعلان: '.$a->title, mb_substr((string) $a->body, 0, 200), '/announcements');
            });
        });

        LiveSession::created(fn (LiveSession $l) => $o->safe(fn () => Notifier::send(
            Notifier::withParents($o->students($l->subject_id)), 'live', 'حصة مباشرة: '.$l->title,
            $l->starts_at ? 'الموعد '.$l->starts_at->format('Y-m-d H:i') : null, '/student/live')));
    }
}
