<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ExamQuestion extends Model
{
    use HasFactory;

    protected $fillable = ['exam_id', 'type', 'question', 'options', 'correct_answer', 'marks', 'sort_order'];

    protected function casts(): array
    {
        return ['options' => 'array', 'marks' => 'decimal:2'];
    }

    public function exam(): BelongsTo { return $this->belongsTo(Exam::class); }

    /** Compare a student answer with the stored correct answer. */
    public function isCorrect(?string $answer): bool
    {
        if ($this->type === 'essay' || $answer === null) {
            return false;
        }
        $normalize = static function (?string $value): string {
            $value = (string) $value;
            $value = str_replace(['أ', 'إ', 'آ'], 'ا', $value);
            $value = preg_replace('/\s+/u', ' ', trim($value)) ?? '';
            return mb_strtolower($value);
        };

        if ($this->type === 'short') {
            // short answers: compare against accepted variants split by |
            $accepted = array_filter(array_map('trim', explode('|', (string) $this->correct_answer)));
            foreach ($accepted as $candidate) {
                if ($normalize($candidate) === $normalize($answer)) {
                    return true;
                }
            }
            return false;
        }

        return $normalize($this->correct_answer) === $normalize($answer);
    }

    /** Deterministic per-attempt option order so a reload keeps the same layout. */
    public function publicShapeFor(int $attemptId, bool $shuffleOptions): array
    {
        $shape = $this->publicShape();
        if ($shuffleOptions && $this->type === 'mcq') {
            $opts = $shape['options'];
            usort($opts, fn ($a, $b) => crc32($attemptId.'|'.$this->id.'|'.$a) <=> crc32($attemptId.'|'.$this->id.'|'.$b));
            $shape['options'] = array_values($opts);
        }

        return $shape;
    }

    public function publicShape(): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type,
            'question' => $this->question,
            'options' => $this->type === 'true_false' ? ['صح', 'خطأ'] : ($this->type === 'essay' ? [] : ($this->options ?? [])),
            'marks' => (float) $this->marks,
            'sort_order' => $this->sort_order,
        ];
    }
}
