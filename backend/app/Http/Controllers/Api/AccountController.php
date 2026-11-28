<?php

namespace App\Http\Controllers\Api;

use App\Models\User;
use App\Support\Notifier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** Forgot / reset password and email verification. */
class AccountController extends ApiController
{
    private function issue(User $user, string $type, int $minutes): string
    {
        DB::table('account_tokens')->where('user_id', $user->id)->where('type', $type)->whereNull('used_at')->delete();
        $plain = Str::random(48);
        DB::table('account_tokens')->insert([
            'user_id' => $user->id, 'type' => $type, 'token_hash' => hash('sha256', $plain),
            'expires_at' => now()->addMinutes($minutes), 'created_at' => now(), 'updated_at' => now(),
        ]);

        return $plain;
    }

    private function consume(string $plain, string $type): ?User
    {
        $row = DB::table('account_tokens')
            ->where('type', $type)->where('token_hash', hash('sha256', $plain))
            ->whereNull('used_at')->where('expires_at', '>', now())->first();
        if (! $row) {
            return null;
        }
        DB::table('account_tokens')->where('id', $row->id)->update(['used_at' => now()]);

        return User::find($row->user_id);
    }

    /** Always answers the same way so emails cannot be probed. */
    public function forgot(Request $request)
    {
        $data = $request->validate(['email' => ['required', 'email']]);
        $user = User::where('email', $data['email'])->first();

        if ($user && $user->is_active) {
            $token = $this->issue($user, 'reset', 60);
            $link = Notifier::appUrl('/reset-password?token='.$token.'&email='.urlencode($user->email));
            $sent = Notifier::emailEnabled() && Notifier::email(
                $user->email,
                'استعادة كلمة المرور',
                "لاستعادة كلمة المرور افتح الرابط (صالح لمدة ساعة):\n".$link
            );
            // No email provider: tell the administration so they can reset it by hand.
            if (! $sent) {
                Notifier::send(Notifier::admins(), 'password_request', 'طلب استعادة كلمة المرور',
                    "{$user->name} ({$user->email}) طلب استعادة كلمة المرور. اعمل له كلمة مرور جديدة من صفحة المستخدمين.",
                    '/admin/users', false);
            }
        }

        return $this->ok(null, 'لو الإيميل مسجل عندنا هيوصلك رابط الاستعادة، أو الإدارة هتتواصل معاك');
    }

    public function reset(Request $request)
    {
        $data = $request->validate([
            'token' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $user = $this->consume($data['token'], 'reset');
        if (! $user) {
            return $this->fail('الرابط غير صالح أو انتهت صلاحيته', 422);
        }

        $user->update(['password' => $data['password']]);
        $user->tokens()->delete();

        return $this->ok(null, 'تم تغيير كلمة المرور، سجل الدخول من جديد');
    }

    public function sendVerification(Request $request)
    {
        $user = $request->user();
        if ($user->email_verified_at) {
            return $this->ok(null, 'الإيميل متأكد منه بالفعل');
        }
        $token = $this->issue($user, 'verify', 60 * 48);
        $link = Notifier::appUrl('/verify-email?token='.$token);
        $sent = Notifier::emailEnabled() && Notifier::email($user->email, 'تأكيد البريد الإلكتروني', "اضغط لتأكيد الإيميل:\n".$link);

        return $sent
            ? $this->ok(null, 'بعتنالك رابط التأكيد على الإيميل')
            : $this->ok(null, 'خدمة البريد غير مفعلة حالياً، الإدارة هتأكد الإيميل يدوياً');
    }

    public function verify(Request $request)
    {
        $data = $request->validate(['token' => ['required', 'string']]);
        $user = $this->consume($data['token'], 'verify');
        if (! $user) {
            return $this->fail('الرابط غير صالح أو انتهت صلاحيته', 422);
        }
        $user->forceFill(['email_verified_at' => now()])->save();

        return $this->ok(null, 'تم تأكيد البريد الإلكتروني');
    }
}
