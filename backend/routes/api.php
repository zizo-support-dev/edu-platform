<?php

use App\Http\Controllers\Api\Admin\DashboardController as AdminDashboardController;
use App\Http\Controllers\Api\Admin\SubjectController as AdminSubjectController;
use App\Http\Controllers\Api\Admin\UserController as AdminUserController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\SetupController;
use App\Http\Controllers\Api\Shared\AnnouncementController;
use App\Http\Controllers\Api\Shared\SubjectController as SharedSubjectController;
use App\Http\Controllers\Api\Student\AssignmentController as StudentAssignmentController;
use App\Http\Controllers\Api\Student\DashboardController as StudentDashboardController;
use App\Http\Controllers\Api\Student\ExamController as StudentExamController;
use App\Http\Controllers\Api\Student\GradeController as StudentGradeController;
use App\Http\Controllers\Api\Student\LiveSessionController as StudentLiveSessionController;
use App\Http\Controllers\Api\Teacher\AssignmentController as TeacherAssignmentController;
use App\Http\Controllers\Api\Teacher\DashboardController as TeacherDashboardController;
use App\Http\Controllers\Api\Teacher\ExamController as TeacherExamController;
use App\Http\Controllers\Api\Teacher\LiveSessionController as TeacherLiveSessionController;
use App\Http\Controllers\Api\AccountController;
use App\Http\Controllers\Api\Admin\ParentLinkController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\Parent\ChildrenController as ParentChildrenController;
use App\Http\Controllers\Api\TimetableController;
use App\Http\Controllers\Api\Teacher\AttendanceController as TeacherAttendanceController;
use App\Http\Controllers\Api\Teacher\EssayGradingController;
use App\Http\Controllers\Api\Teacher\QuestionBankController;
use App\Http\Controllers\Api\Student\AttendanceController as StudentAttendanceController;
use Illuminate\Support\Facades\Route;

Route::get('/settings', [\App\Http\Controllers\Api\SettingsController::class, 'show']);
Route::get('/health', fn () => response()->json(['status' => 'ok', 'time' => now()->toIso8601String()]));

// Maintenance for hosts without a shell: disabled unless SETUP_TOKEN is set.
// GET  /v1/_setup  -> database status,  POST /v1/_setup -> run pending migrations (?seed=1, ?fresh=1)
Route::get('/_setup', [SetupController::class, 'status']);
Route::post('/_setup', [SetupController::class, 'migrate']);

Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
Route::post('/auth/register', [AuthController::class, 'register'])->middleware('throttle:10,1');

Route::post('/auth/forgot-password', [AccountController::class, 'forgot'])->middleware('throttle:5,1');
Route::post('/auth/reset-password', [AccountController::class, 'reset'])->middleware('throttle:10,1');
Route::post('/auth/verify-email', [AccountController::class, 'verify'])->middleware('throttle:10,1');

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/auth/send-verification', [AccountController::class, 'sendVerification'])->middleware('throttle:3,1');

    // ---------- notifications ----------
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::post('/notifications/read-all', [NotificationController::class, 'readAll']);
    Route::post('/notifications/{notification}/read', [NotificationController::class, 'read']);

    // ---------- timetable (all roles read; admin/teacher write) ----------
    Route::get('/payments/plans', [\App\Http\Controllers\Api\PaymentController::class, 'plans']);
    Route::post('/payments/checkout', [\App\Http\Controllers\Api\PaymentController::class, 'checkout']);
    Route::get('/timetable', [TimetableController::class, 'index']);
    Route::middleware('role:system,admin,teacher')->group(function () {
        Route::post('/timetable', [TimetableController::class, 'store']);
        Route::put('/timetable/{slot}', [TimetableController::class, 'update']);
        Route::delete('/timetable/{slot}', [TimetableController::class, 'destroy']);
    });

    // ---------- parent ----------
    Route::prefix('parent')->middleware('role:parent')->group(function () {
        Route::get('/children', [ParentChildrenController::class, 'index']);
        Route::get('/children/{student}', [ParentChildrenController::class, 'overview']);
    });
    // ---------- account ----------
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::post('/auth/password', [AuthController::class, 'changePassword']);
    Route::put('/auth/profile', [AuthController::class, 'updateProfile']);

    // ---------- shared ----------
    Route::get('/subjects', [SharedSubjectController::class, 'index']);
    Route::get('/announcements', [AnnouncementController::class, 'index']);
    Route::post('/announcements', [AnnouncementController::class, 'store'])->middleware('role:system,admin,teacher');
    Route::delete('/announcements/{announcement}', [AnnouncementController::class, 'destroy']);

    // ---------- admin / system ----------
    Route::prefix('admin')->middleware('role:system,admin')->group(function () {
        Route::get('/dashboard', [AdminDashboardController::class, 'index']);
        Route::put('/settings', [\App\Http\Controllers\Api\SettingsController::class, 'update']);
        Route::get('/backup', [\App\Http\Controllers\Api\SettingsController::class, 'backup']);

        Route::get('/users', [AdminUserController::class, 'index']);
        Route::post('/users', [AdminUserController::class, 'store']);
        Route::put('/users/{user}', [AdminUserController::class, 'update']);
        Route::delete('/users/{user}', [AdminUserController::class, 'destroy']);
        Route::post('/users/{user}/reset-password', [AdminUserController::class, 'resetPassword']);
        Route::get('/parents/{parent}/children', [ParentLinkController::class, 'show']);
        Route::post('/parents/{parent}/children', [ParentLinkController::class, 'sync']);
        Route::post('/users/{user}/toggle-active', [AdminUserController::class, 'toggleActive']);

        Route::get('/subjects', [AdminSubjectController::class, 'index']);
        Route::post('/subjects', [AdminSubjectController::class, 'store']);
        Route::get('/subjects/{subject}', [AdminSubjectController::class, 'show']);
        Route::put('/subjects/{subject}', [AdminSubjectController::class, 'update']);
        Route::delete('/subjects/{subject}', [AdminSubjectController::class, 'destroy']);
        Route::post('/subjects/{subject}/teachers', [AdminSubjectController::class, 'syncTeachers']);
        Route::post('/subjects/{subject}/students', [AdminSubjectController::class, 'syncStudents']);
    });

    // ---------- teacher ----------
    Route::prefix('teacher')->middleware('role:teacher')->group(function () {
        Route::get('/dashboard', [TeacherDashboardController::class, 'index']);

        Route::get('/assignments', [TeacherAssignmentController::class, 'index']);
        Route::post('/assignments', [TeacherAssignmentController::class, 'store']);
        Route::put('/assignments/{assignment}', [TeacherAssignmentController::class, 'update']);
        Route::delete('/assignments/{assignment}', [TeacherAssignmentController::class, 'destroy']);
        Route::get('/assignments/{assignment}/submissions', [TeacherAssignmentController::class, 'submissions']);
        Route::post('/submissions/{submission}/grade', [TeacherAssignmentController::class, 'grade']);

        Route::get('/exams', [TeacherExamController::class, 'index']);
        Route::post('/exams', [TeacherExamController::class, 'store']);
        Route::get('/exams/{exam}', [TeacherExamController::class, 'show']);
        Route::put('/exams/{exam}', [TeacherExamController::class, 'update']);
        Route::delete('/exams/{exam}', [TeacherExamController::class, 'destroy']);
        Route::post('/exams/{exam}/questions', [TeacherExamController::class, 'storeQuestion']);
        Route::put('/questions/{question}', [TeacherExamController::class, 'updateQuestion']);
        Route::delete('/questions/{question}', [TeacherExamController::class, 'destroyQuestion']);
        Route::get('/exams/{exam}/results', [TeacherExamController::class, 'results']);
        Route::get('/exams/{exam}/essays', [EssayGradingController::class, 'index']);
        Route::post('/answers/{answer}/grade', [EssayGradingController::class, 'grade']);
        Route::post('/exams/{exam}/from-bank', [QuestionBankController::class, 'addToExam']);

        Route::get('/question-bank', [QuestionBankController::class, 'index']);
        Route::post('/question-bank', [QuestionBankController::class, 'store']);
        Route::put('/question-bank/{question}', [QuestionBankController::class, 'update']);
        Route::delete('/question-bank/{question}', [QuestionBankController::class, 'destroy']);

        Route::get('/attendance', [TeacherAttendanceController::class, 'roster']);
        Route::post('/attendance', [TeacherAttendanceController::class, 'save']);

        Route::get('/live-sessions', [TeacherLiveSessionController::class, 'index']);
        Route::post('/live-sessions', [TeacherLiveSessionController::class, 'store']);
        Route::put('/live-sessions/{liveSession}', [TeacherLiveSessionController::class, 'update']);
        Route::delete('/live-sessions/{liveSession}', [TeacherLiveSessionController::class, 'destroy']);
    });

    // ---------- student ----------
    Route::prefix('student')->middleware('role:student')->group(function () {
        Route::get('/dashboard', [StudentDashboardController::class, 'index']);

        Route::get('/assignments', [StudentAssignmentController::class, 'index']);
        Route::post('/assignments/{assignment}/submit', [StudentAssignmentController::class, 'submit']);

        Route::get('/exams', [StudentExamController::class, 'index']);
        Route::post('/exams/{exam}/start', [StudentExamController::class, 'start']);
        Route::get('/attempts/{attempt}', [StudentExamController::class, 'showAttempt']);
        Route::post('/attempts/{attempt}/answer', [StudentExamController::class, 'saveAnswer']);
        Route::post('/attempts/{attempt}/submit', [StudentExamController::class, 'submit']);
        Route::get('/attempts/{attempt}/result', [StudentExamController::class, 'result']);

        Route::get('/grades', [StudentGradeController::class, 'index']);
        Route::get('/attendance', [StudentAttendanceController::class, 'index']);
        Route::get('/live-sessions', [StudentLiveSessionController::class, 'index']);
    });
});
