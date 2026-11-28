<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Http\Controllers\Api\ApiController;
use App\Models\AttendanceRecord;
use App\Models\Subject;
use App\Support\Notifier;
use Illuminate\Http\Request;

class AttendanceController extends ApiController
{
    use GuardTrait;

    /** Roster of the subject for a date, with each student's status and running attendance percent. */
    public function roster(Request $request)
    {
        $data = $request->validate([
            'subject_id' => ['required', 'integer', 'exists:subjects,id'],
            'date' => ['nullable', 'date'],
        ]);
        if (! $this->ownsSubject($request->user(), (int) $data['subject_id'])) {
            return $this->fail('لا تدرّس هذه المادة', 403);
        }
        $date = \Carbon\Carbon::parse($data['date'] ?? now())->toDateString();
        $subject = Subject::findOrFail($data['subject_id']);
        $records = AttendanceRecord::where('subject_id', $subject->id)->where('date', $date)->get()->keyBy('student_id');

        return $this->ok([
            'date' => $date,
            'subject' => ['id' => $subject->id, 'name' => $subject->name],
            'rows' => $subject->students()->orderBy('name')->get()->map(fn ($s) => [
                'student_id' => $s->id, 'student' => $s->name,
                'status' => $records->get($s->id)?->status, 'note' => $records->get($s->id)?->note,
                'percent' => AttendanceRecord::summary($s->id, $subject->id)['percent'],
            ])->values(),
        ]);
    }

    public function save(Request $request)
    {
        $data = $request->validate([
            'subject_id' => ['required', 'integer', 'exists:subjects,id'],
            'date' => ['required', 'date'],
            'records' => ['required', 'array', 'min:1'],
            'records.*.student_id' => ['required', 'integer'],
            'records.*.status' => ['required', 'in:present,absent,late,excused'],
            'records.*.note' => ['nullable', 'string', 'max:200'],
        ]);
        $teacher = $request->user();
        if (! $this->ownsSubject($teacher, (int) $data['subject_id'])) {
            return $this->fail('لا تدرّس هذه المادة', 403);
        }
        $subject = Subject::findOrFail($data['subject_id']);
        $date = \Carbon\Carbon::parse($data['date'])->toDateString();
        $enrolled = $subject->students()->with('parents')->get()->keyBy('id');

        $saved = 0;
        foreach ($data['records'] as $r) {
            $student = $enrolled->get($r['student_id']);
            if (! $student) {
                continue;
            }
            $existing = AttendanceRecord::where(['subject_id' => $subject->id, 'student_id' => $student->id, 'date' => $date])->first();
            $record = AttendanceRecord::updateOrCreate(
                ['subject_id' => $subject->id, 'student_id' => $student->id, 'date' => $date],
                ['status' => $r['status'], 'note' => $r['note'] ?? null, 'marked_by' => $teacher->id],
            );
            $saved++;
            if ($r['status'] === 'absent' && $existing?->status !== 'absent') {
                Notifier::send(Notifier::withParents([$student]), 'attendance', 'غياب: '.$student->name,
                    $subject->name.' - '.$date, '/student/attendance');
            }
        }

        return $this->ok(['saved' => $saved], 'تم حفظ الحضور');
    }
}
