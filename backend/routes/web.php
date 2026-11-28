<?php

use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Web routes
|--------------------------------------------------------------------------
| This project is an API-only backend. The user interface is the Next.js
| application in ../frontend. Opening the root URL returns a small JSON
| status document so it is clear the API is up.
*/

Route::get('/', function () {
    return response()->json([
        'name' => config('app.name'),
        'status' => 'ok',
        'api' => url('/api'),
        'health' => url('/api/health'),
        'frontend' => 'http://localhost:3000',
    ]);
});
