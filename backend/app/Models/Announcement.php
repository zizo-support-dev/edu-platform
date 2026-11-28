<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Announcement extends Model
{
    use HasFactory;

    protected $fillable = ['author_id', 'subject_id', 'title', 'body'];

    public function author(): BelongsTo { return $this->belongsTo(User::class, 'author_id'); }
    public function subject(): BelongsTo { return $this->belongsTo(Subject::class); }
}
