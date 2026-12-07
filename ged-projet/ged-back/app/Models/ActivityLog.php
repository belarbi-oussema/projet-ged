<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Auth;

class ActivityLog extends Model
{
    protected $fillable = ['user_id', 'action', 'label', 'document_id'];

    public static function record(string $action, ?string $label = null, ?int $documentId = null, ?int $userId = null): void
    {
        try {
            static::create([
                'user_id' => $userId ?? Auth::guard('sanctum')->id(),
                'action' => $action,
                'label' => $label,
                'document_id' => $documentId,
            ]);
        } catch (\Throwable $e) {
            // Le journal ne doit jamais casser une action utilisateur.
        }
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
