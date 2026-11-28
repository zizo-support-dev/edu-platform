<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('exams', function (Blueprint $table) {
            $table->unsignedInteger('questions_per_attempt')->nullable();
            $table->boolean('shuffle_options')->default(false);
        });
        Schema::table('exam_attempts', function (Blueprint $table) {
            $table->json('question_ids')->nullable();
            $table->boolean('pending_grading')->default(false);
        });
        Schema::table('exam_answers', function (Blueprint $table) {
            $table->text('feedback')->nullable();
            $table->dateTime('graded_at')->nullable();
        });

        Schema::create('question_bank', function (Blueprint $table) {
            $table->id();
            $table->foreignId('subject_id')->constrained()->cascadeOnDelete();
            $table->foreignId('teacher_id')->constrained('users')->cascadeOnDelete();
            $table->string('type', 20)->default('mcq'); // mcq | true_false | short | essay
            $table->text('question');
            $table->json('options')->nullable();
            $table->text('correct_answer')->nullable();
            $table->decimal('marks', 5, 2)->default(1);
            $table->string('difficulty', 10)->default('medium'); // easy | medium | hard
            $table->string('tag', 60)->nullable();
            $table->timestamps();
            $table->index(['subject_id', 'type']);
        });

        Schema::create('timetable_slots', function (Blueprint $table) {
            $table->id();
            $table->foreignId('subject_id')->constrained()->cascadeOnDelete();
            $table->foreignId('teacher_id')->nullable()->constrained('users')->nullOnDelete();
            $table->unsignedTinyInteger('day_of_week'); // 0 = Saturday ... 6 = Friday
            $table->string('starts_at', 5);
            $table->string('ends_at', 5);
            $table->string('room', 60)->nullable();
            $table->timestamps();
            $table->index(['subject_id', 'day_of_week']);
        });

        Schema::create('attendance_records', function (Blueprint $table) {
            $table->id();
            $table->foreignId('subject_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->date('date');
            $table->string('status', 10); // present | absent | late | excused
            $table->string('note')->nullable();
            $table->foreignId('marked_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['subject_id', 'student_id', 'date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('attendance_records');
        Schema::dropIfExists('timetable_slots');
        Schema::dropIfExists('question_bank');
        Schema::table('exam_answers', fn (Blueprint $t) => $t->dropColumn(['feedback', 'graded_at']));
        Schema::table('exam_attempts', fn (Blueprint $t) => $t->dropColumn(['question_ids', 'pending_grading']));
        Schema::table('exams', fn (Blueprint $t) => $t->dropColumn(['questions_per_attempt', 'shuffle_options']));
    }
};
