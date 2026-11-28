<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class SettingsController extends Controller
{
    private const DEFAULTS = [
        'school_name' => 'منصة التعليم',
        'school_tagline' => 'Edu Platform',
        'logo_url' => '',
        'primary_color' => '#4f46e5',
        'payments_enabled' => '0',
    ];

    private function all(): array
    {
        $rows = Schema::hasTable('settings') ? DB::table('settings')->pluck('value', 'key')->all() : [];
        return array_merge(self::DEFAULTS, $rows);
    }

    public function show()
    {
        $s = $this->all();
        unset($s['payments_enabled']);
        return response()->json(['success' => true, 'data' => $s]);
    }

    public function update(Request $r)
    {
        $d = $r->validate([
            'school_name' => ['sometimes', 'string', 'max:100'],
            'school_tagline' => ['sometimes', 'nullable', 'string', 'max:100'],
            'logo_url' => ['sometimes', 'nullable', 'url', 'max:500'],
            'primary_color' => ['sometimes', 'regex:/^#[0-9a-fA-F]{6}$/'],
        ]);
        foreach ($d as $k => $v) {
            DB::table('settings')->updateOrInsert(['key' => $k], ['value' => $v ?? '', 'updated_at' => now(), 'created_at' => now()]);
        }
        return response()->json(['success' => true, 'message' => 'تم الحفظ', 'data' => $this->all()]);
    }

    /** Full JSON export of data (no passwords/tokens) for backups. */
    public function backup()
    {
        $out = ['generated_at' => now()->toIso8601String()];
        foreach (['users', 'subjects', 'assignments', 'submissions', 'exams', 'exam_questions', 'exam_attempts', 'exam_answers', 'live_sessions', 'announcements', 'question_bank', 'timetable_slots', 'attendance_records', 'settings'] as $t) {
            if (!Schema::hasTable($t)) continue;
            $rows = DB::table($t)->get()->map(function ($row) {
                $row = (array) $row;
                unset($row['password'], $row['remember_token']);
                return $row;
            });
            $out[$t] = $rows;
        }
        return response()->json($out)->header('Content-Disposition', 'attachment; filename="backup-' . now()->format('Y-m-d') . '.json"');
    }
}
