<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\Role;
use App\Http\Controllers\Api\ApiController;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class UserController extends ApiController
{
    public function index(Request $request)
    {
        $actor = $request->user();

        $query = User::query()->withCount(['taughtSubjects', 'enrolledSubjects']);

        // admins only see teachers/students; the system owner sees everyone
        if (! $actor->isSystem()) {
            $query->whereIn('role', [Role::Teacher->value, Role::Student->value, Role::Parent->value]);
        }

        if ($role = $request->query('role')) {
            $query->where('role', $role);
        }

        if ($search = trim((string) $request->query('search'))) {
            $query->where(fn ($q) => $q
                ->where('name', 'like', "%{$search}%")
                ->orWhere('email', 'like', "%{$search}%")
                ->orWhere('phone', 'like', "%{$search}%"));
        }

        if ($request->query('status') === 'active') {
            $query->where('is_active', true);
        } elseif ($request->query('status') === 'inactive') {
            $query->where('is_active', false);
        }

        $users = $query->latest('id')->paginate((int) $request->query('per_page', 20));

        return $this->ok([
            'items' => collect($users->items())->map(fn (User $u) => $u->toApi() + [
                'subjects_count' => $u->taught_subjects_count ?? $u->enrolled_subjects_count ?? 0,
            ]),
            'meta' => [
                'current_page' => $users->currentPage(),
                'last_page' => $users->lastPage(),
                'total' => $users->total(),
                'per_page' => $users->perPage(),
            ],
        ]);
    }

    public function store(Request $request)
    {
        $actor = $request->user();

        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:150', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8'],
            'role' => ['required', Rule::enum(Role::class)],
            'phone' => ['nullable', 'string', 'max:30'],
            'bio' => ['nullable', 'string', 'max:500'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $target = Role::from($data['role']);
        if (! $target->manageableBy($actor->role)) {
            return $this->fail('لا يمكنك إنشاء حساب بهذه الصلاحية', 403);
        }

        $user = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
            'role' => $target,
            'phone' => $data['phone'] ?? null,
            'bio' => $data['bio'] ?? null,
            'is_active' => $data['is_active'] ?? true,
            'created_by' => $actor->id,
        ]);

        return $this->ok($user->toApi(), 'تم إنشاء الحساب', 201);
    }

    public function update(Request $request, User $user)
    {
        $actor = $request->user();

        if (! $user->role->manageableBy($actor->role) || ($user->isSystem() && ! $actor->isSystem())) {
            return $this->fail('لا يمكنك تعديل هذا الحساب', 403);
        }

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'email' => ['sometimes', 'email', 'max:150', Rule::unique('users', 'email')->ignore($user->id)],
            'role' => ['sometimes', Rule::enum(Role::class)],
            'phone' => ['nullable', 'string', 'max:30'],
            'bio' => ['nullable', 'string', 'max:500'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if (isset($data['role'])) {
            $target = Role::from($data['role']);
            if (! $target->manageableBy($actor->role)) {
                return $this->fail('لا يمكنك منح هذه الصلاحية', 403);
            }
            $data['role'] = $target;
        }

        $user->update($data);

        return $this->ok($user->fresh()->toApi(), 'تم تحديث الحساب');
    }

    public function destroy(Request $request, User $user)
    {
        $actor = $request->user();

        if ($user->id === $actor->id) {
            return $this->fail('لا يمكنك حذف حسابك الحالي');
        }

        if (! $user->role->manageableBy($actor->role)) {
            return $this->fail('لا يمكنك حذف هذا الحساب', 403);
        }

        $user->delete();

        return $this->ok(null, 'تم حذف الحساب');
    }

    public function resetPassword(Request $request, User $user)
    {
        $actor = $request->user();

        if (! $user->role->manageableBy($actor->role)) {
            return $this->fail('لا يمكنك تعديل هذا الحساب', 403);
        }

        $data = $request->validate(['password' => ['required', 'string', 'min:8']]);

        $user->update(['password' => Hash::make($data['password'])]);
        $user->tokens()->delete();

        return $this->ok(null, 'تم تعيين كلمة مرور جديدة');
    }

    public function toggleActive(Request $request, User $user)
    {
        $actor = $request->user();

        if (! $user->role->manageableBy($actor->role) || $user->id === $actor->id) {
            return $this->fail('لا يمكنك تنفيذ هذا الإجراء على هذا الحساب', 403);
        }

        $user->update(['is_active' => ! $user->is_active]);
        $user->tokens()->delete();

        return $this->ok($user->fresh()->toApi(), $user->is_active ? 'تم تفعيل الحساب' : 'تم إيقاف الحساب');
    }
}
