<?php

use Illuminate\Contracts\Http\Kernel;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

require __DIR__.'/../vendor/autoload.php';

$app = require_once __DIR__.'/../bootstrap/app.php';

// Vercel functions only allow writes under /tmp.
$bsPath = '/tmp/bootstrap';
$stPath = '/tmp/storage';
@mkdir($bsPath.'/cache', 0777, true);
foreach (['framework/views', 'framework/cache/data', 'framework/sessions', 'logs'] as $dir) {
    @mkdir($stPath.'/'.$dir, 0777, true);
}
$app->useBootstrapPath($bsPath);
$app->useStoragePath($stPath);

try {
    $kernel = $app->make(Kernel::class);
    $kernel->bootstrap();

    $dbPath = '/tmp/database.sqlite';
    if (!file_exists($dbPath)) {
        // Seeded SQLite database shipped with the function; copy it to the writable /tmp.
        copy(__DIR__.'/../database/database.sqlite', $dbPath);
    }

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
