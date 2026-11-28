<?php

namespace App\Enums;

enum Role: string
{
    case System = 'system';
    case Admin = 'admin';
    case Teacher = 'teacher';
    case Student = 'student';

    public function label(): string
    {
        return match ($this) {
            self::System => 'مدير النظام',
            self::Admin => 'أدمن',
            self::Teacher => 'معلم',
            self::Student => 'طالب',
        };
    }

    /** Roles that can be managed by the given actor. */
    public function manageableBy(self $actor): bool
    {
        return match ($actor) {
            self::System => true,
            self::Admin => in_array($this, [self::Teacher, self::Student], true),
            default => false,
        };
    }
}
