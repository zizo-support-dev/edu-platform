<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Api\ApiController;
use App\Models\AttendanceRecord;
use Illuminate\Http\Request;

class AttendanceController extends ApiController
{
    public function index(Request $request)
    {
        return $this->ok(self::forStudent($request->user()));
    }

    public static function forStudent($student): array
    {
        $subjects = $student->enrolledSubjects()->get();
        $records = AttendanceRecord::where('student_id', $student->id)->orderByDesc('date')->get();

        return [
            'overall' => AttendanceRecord::summary($student->id),
            'subjects' => $subjects->map(fn ($s) => [
                'subject_id' => $s->id, 'subject' => $s->name, 'icon' => $s->icon,
            ] + AttendanceRecord::summary($student->id, $s->id))->values(),
            'recent' => $records->take(30)->map(fn ($r) => [
                'date' => $r->date->toDateString(), 'status' => $r->status, 'note' => $r->note,
                'subject' => $subjects->firstWhere('id', $r->subject_id)?->name,
            ])->values(),
        ];
    }
}
