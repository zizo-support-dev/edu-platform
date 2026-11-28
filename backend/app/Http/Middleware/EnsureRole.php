<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureRole
{
    /**
     * Usage: ->middleware('role:admin,system')
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user || ! $user->is_active) {
            return response()->json(['message' => 'غير مصرح لك بالدخول'], 403);
        }

        $current = $user->role->value ?? null;
        if (! in_array($current, $roles, true)) {
            return response()->json(['message' => 'ليس لديك صلاحية لهذا الإجراء'], 403);
        }

        return $next($request);
    }
}
