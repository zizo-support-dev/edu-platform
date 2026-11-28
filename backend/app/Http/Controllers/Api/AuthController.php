<?php

namespace App\Http\Controllers\Api;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends ApiController
{
    public function login(Request $request)
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', $data['email'])->first();

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['البريد الإلكتروني أو كلمة المرور غير صحيحة'],
            ]);
        }

        if (! $user->is_active) {
            return $this->fail('هذا الحساب موقوف، تواصل مع الإدارة', 403);
        }

        $token = $user->createToken('web')->plainTextToken;

        return $this->ok([
            'token' => $token,
            'user' => $user->toApi(),
        ], 'تم تسجيل الدخول');
    }

    /**
     * Public sign-up. Anyone can create a student account; teacher and admin
     * accounts are created by the administration only.
     * New accounts stay inactive until an admin activates them, unless
     * REGISTRATION_AUTO_APPROVE=true is set on the server.
     */
    public function register(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'min:3', 'max:100'],
            'email' => ['required', 'email', 'max:190', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'phone' => ['nullable', 'string', 'max:30'],
        ]);

        $autoApprove = filter_var(env('REGISTRATION_AUTO_APPROVE', false), FILTER_VALIDATE_BOOLEAN);

        $user = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
            'phone' => $data['phone'] ?? null,
            'role' => Role::Student,
            'is_active' => $autoApprove,
        ]);

        if (! $autoApprove) {
            \App\Support\Notifier::send(\App\Support\Notifier::admins(), 'registration', 'طلب تسجيل جديد', "{$user->name} ({$user->email}) محتاج موافقة", '/admin/users');
            return $this->ok([
                'pending_approval' => true,
                'user' => $user->toApi(),
            ], 'تم إنشاء الحساب، وهيظهر بعد موافقة الإدارة', 201);
        }

        $token = $user->createToken('web')->plainTextToken;

        return $this->ok([
            'pending_approval' => false,
            'token' => $token,
            'user' => $user->toApi(),
        ], 'تم إنشاء الحساب وتسجيل الدخول', 201);
    }

    public function me(Request $request)
    {
        return $this->ok($request->user()->toApi());
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return $this->ok(null, 'تم تسجيل الخروج');
    }

    public function changePassword(Request $request)
    {
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $user = $request->user();
        if (! Hash::check($data['current_password'], $user->password)) {
            return $this->fail('كلمة المرور الحالية غير صحيحة');
        }

        $user->update(['password' => $data['password']]);
        $user->tokens()->delete();

        return $this->ok(null, 'تم تغيير كلمة المرور، سجل الدخول من جديد');
    }

    public function updateProfile(Request $request)
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'phone' => ['nullable', 'string', 'max:30'],
            'bio' => ['nullable', 'string', 'max:500'],
        ]);

        $request->user()->update($data);

        return $this->ok($request->user()->fresh()->toApi(), 'تم تحديث الملف الشخصي');
    }
}
