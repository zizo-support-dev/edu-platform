<?php

namespace App\Http\Controllers\Api;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Remote maintenance endpoint for hosts without shell access (Vercel, shared hosting).
 *
 * It is disabled unless SETUP_TOKEN is set, and every call must send the same value
 * in the X-Setup-Token header. Keep the token secret; rotate it if it ever leaks.
 */
class SetupController extends ApiController
{
    private function authorize(Request $request): void
    {
        $expected = (string) env('SETUP_TOKEN');

        if ($expected === '' || ! hash_equals($expected, (string) $request->header('X-Setup-Token'))) {
            abort(404);
        }
    }

    /** GET /v1/_setup — which database is in use and how far migrations got. */
    public function status(Request $request)
    {
        $this->authorize($request);

        $connection = config('database.default');
        $config = config("database.connections.{$connection}");
        $tables = [];
        $error = null;

        try {
            if (Schema::hasTable('migrations')) {
                $tables = DB::table('migrations')->orderBy('id')->pluck('migration')->all();
            }
            $counts = [
                'users' => Schema::hasTable('users') ? DB::table('users')->count() : null,
                'subjects' => Schema::hasTable('subjects') ? DB::table('subjects')->count() : null,
            ];
            $connected = true;
        } catch (\Throwable $e) {
            $counts = null;
            $connected = false;
            $error = $e->getMessage();
        }

        return $this->ok([
            'connected' => $connected,
            'error' => $error,
            'connection' => $connection,
            'database' => $config['database'] ?? null,
            'host' => $config['host'] ?? null,
            'driver' => $config['driver'] ?? null,
            'migrations_applied' => count($tables),
            'migrations' => $tables,
            'counts' => $counts,
        ]);
    }

    /**
     * POST /v1/_setup — apply pending migrations.
     *
     * Query flags: seed=1 to run the demo seeder, fresh=1 to drop every table first
     * (destructive; use it to reset a demo install before handing it to a real school).
     */
    public function migrate(Request $request)
    {
        $this->authorize($request);

        $output = [];
        DB::enableQueryLog();

        try {
            if ($request->boolean('fresh')) {
                Artisan::call('migrate:fresh', ['--force' => true]);
                $output['migrate'] = Artisan::output();
            } else {
                Artisan::call('migrate', ['--force' => true]);
                $output['migrate'] = Artisan::output();
            }

            if ($request->boolean('seed')) {
                Artisan::call('db:seed', ['--force' => true]);
                $output['seed'] = Artisan::output();
            }
        } catch (\Throwable $e) {
            $log = array_map(
                fn ($q) => mb_substr($q['query'], 0, 400),
                array_slice(DB::getQueryLog(), -12)
            );

            return $this->fail($e->getMessage(), 500, [
                'exception' => get_class($e),
                'output' => $output,
                'last_queries' => $log,
            ]);
        }

        return $this->ok([
            'connection' => config('database.default'),
            'output' => $output,
        ], 'تم تحديث قاعدة البيانات');
    }
}
