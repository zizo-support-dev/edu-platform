<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('settings', function (Blueprint $t) {
            $t->string('key')->primary();
            $t->text('value')->nullable();
            $t->timestamps();
        });
        Schema::table('live_sessions', function (Blueprint $t) {
            $t->string('recording_url', 500)->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('settings');
        Schema::table('live_sessions', fn (Blueprint $t) => $t->dropColumn('recording_url'));
    }
};
