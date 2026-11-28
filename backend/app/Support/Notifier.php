<?php

namespace App\Support;

use App\Models\AppNotification;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

/**
 * In-app notifications (always on, free) plus optional email.
 * Email goes out only if a free provider is configured:
 *  - RESEND_API_KEY (resend.com free tier), or
 *  - any SMTP set via MAIL_MAILER=smtp (e.g. Gmail app password, Brevo free).
 * With neither, only the in-app notification is created.
 */
class Notifier
{
    /** @param iterable<User>|User $users */
    public static function send(iterable|User $users, string $type, string $title, ?string $body = null, ?string $link = null, bool $email = true): void
    {
        $users = $users instanceof User ? [$users] : $users;
        $seen = [];
        foreach ($users as $user) {
            if (! $user || isset($seen[$user->id])) {
                continue;
            }
            $seen[$user->id] = true;
            AppNotification::create([
                'user_id' => $user->id, 'type' => $type, 'title' => $title, 'body' => $body, 'link' => $link,
            ]);
            if ($email && $user->email && self::emailEnabled()) {
                self::email($user->email, $title, trim(($body ?? '')."\n\n".self::appUrl($link)));
            }
        }
    }

    public static function emailEnabled(): bool
    {
        return (bool) env('RESEND_API_KEY') || ! in_array(config('mail.default'), ['log', 'array', null], true);
    }

    public static function appUrl(?string $path = null): string
    {
        $base = rtrim((string) env('FRONTEND_URL', ''), '/');

        return $base ? $base.($path ?: '') : '';
    }

    public static function email(string $to, string $subject, string $text): bool
    {
        try {
            if ($key = env('RESEND_API_KEY')) {
                $from = env('MAIL_FROM_ADDRESS', 'onboarding@resend.dev');
                $res = Http::withToken($key)->timeout(10)->post('https://api.resend.com/emails', [
                    'from' => $from, 'to' => [$to], 'subject' => $subject, 'text' => $text,
                ]);

                return $res->successful();
            }
            if (self::emailEnabled()) {
                Mail::raw($text, fn ($m) => $m->to($to)->subject($subject));

                return true;
            }
        } catch (\Throwable $e) {
            Log::warning('email failed: '.$e->getMessage());
        }

        return false;
    }

    public static function admins(): \Illuminate\Support\Collection
    {
        return User::whereIn('role', ['system', 'admin'])->where('is_active', true)->get();
    }

    /** Students plus their parents. */
    public static function withParents(iterable $students): array
    {
        $out = [];
        foreach ($students as $s) {
            $out[$s->id] = $s;
            foreach ($s->parents as $p) {
                $out[$p->id] = $p;
            }
        }

        return array_values($out);
    }
}
