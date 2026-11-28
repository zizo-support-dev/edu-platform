<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\Role;
use App\Http\Controllers\Api\ApiController;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ParentLinkController extends ApiController
{
    public function show(User $parent)
    {
        if (! $parent->isParent()) {
            return $this->fail('هذا الحساب ليس ولي أمر', 422);
        }

        return $this->ok($parent->children()->orderBy('name')->get(['users.id', 'users.name', 'users.email']));
    }

    public function sync(Request $request, User $parent)
    {
        if (! $parent->isParent()) {
            return $this->fail('هذا الحساب ليس ولي أمر', 422);
        }
        $data = $request->validate([
            'student_ids' => ['present', 'array'],
            'student_ids.*' => ['integer', Rule::exists('users', 'id')->where('role', Role::Student->value)],
        ]);
        $parent->children()->sync($data['student_ids']);

        return $this->ok($parent->children()->orderBy('name')->get(['users.id', 'users.name', 'users.email']), 'تم ربط الأبناء');
    }
}
