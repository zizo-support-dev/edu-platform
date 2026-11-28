<?php

use Illuminate\Contracts\Http\Kernel;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

require __DIR__.'/../vendor/autoload.php';

// Vercel functions can only write under /tmp, so every runtime path lives there.
$bsPath = '/tmp/bootstrap';
$stPath = '/tmp/storage';
@mkdir($bsPath.'/cache', 0777, true);
foreach (['framework/views', 'framework/cache/data', 'framework/sessions', 'logs'] as $dir) {
    @mkdir($stPath.'/'.$dir, 0777, true);
}

// Pick the database before the framework boots, because config is read from env only once.
// A real database (Postgres/MySQL) is used whenever DB_CONNECTION points at one; the
// bundled SQLite file is just the zero-setup demo fallback and is not persistent on Vercel.
$connection = getenv('DB_CONNECTION') ?: 'sqlite';
if ($connection === 'sqlite') {
    $dbPath = '/tmp/database.sqlite';
    $seedDb = __DIR__.'/../database/database.sqlite';
    if (! file_exists($dbPath) && is_file($seedDb)) {
        copy($seedDb, $dbPath);
    }
    putenv('DB_DATABASE='.$dbPath);
    $_ENV['DB_DATABASE'] = $dbPath;
    $_SERVER['DB_DATABASE'] = $dbPath;
}

$app = require_once __DIR__.'/../bootstrap/app.php';

$app->useBootstrapPath($bsPath);
$app->useStoragePath($stPath);

try {
    $kernel = $app->make(Kernel::class);
    $kernel->bootstrap();

    $request = Request::capture();
    $response = $kernel->handle($request);
    $response->send();
    $kernel->terminate($request, $response);
} catch (Throwable $e) {
    error_log('BOOT_ERROR '.get_class($e).': '.$e->getMessage().' @ '.$e->getFile().':'.$e->getLine());
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode([
        'error' => get_class($e),
        'message' => $e->getMessage(),
        'file' => $e->getFile().':'.$e->getLine(),
    ]);
}
