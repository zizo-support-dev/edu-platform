<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AttendanceRecord extends Model
{
    protected $fillable = ['subject_id', 'student_id', 'date', 'status', 'note', 'marked_by'];

    protected function casts(): array
    {
        return ['date' => 'date:Y-m-d'];
    }

    /** Attendance summary for a student (optionally one subject). */
    public static function summary(int $studentId, ?int $subjectId = null): array
    {
        $q = self::where('student_id', $studentId);
        if ($subjectId) {
            $q->where('subject_id', $subjectId);
        }
        $rows = $q->get();
        $count = fn (string $s) => $rows->where('status', $s)->count();
        $total = $rows->count();
        $attended = $count('present') + $count('late');

        return [
            'total' => $total, 'present' => $count('present'), 'late' => $count('late'),
            'absent' => $count('absent'), 'excused' => $count('excused'),
            'percent' => $total ? round($attended / $total * 100, 1) : null,
        ];
    }
}
