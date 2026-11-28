<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Api\ApiController;
use Illuminate\Http\Request;

class GradeController extends ApiController
{
    /** Full grade book for the logged in student. */
    public function index(Request $request)
    {
        return $this->ok(\App\Support\GradeBook::build($request->user()));
    }
}
