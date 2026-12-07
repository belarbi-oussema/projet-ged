<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;

class Document extends Model
{
    protected $fillable = [
        'title', 'description', 'original_name', 'path', 'mime',
        'size', 'status', 'category_id', 'user_id',
        'ai_summary', 'ai_tags', 'ai_mode', 'content_text', 'starred', 'expires_at', 'version_number',
    ];

    protected function casts(): array
    {
        return [
            'ai_tags' => 'array',
            'starred' => 'boolean',
            'expires_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::created(fn (Document $d) => ActivityLog::record('upload', $d->title, $d->id));

        static::updated(function (Document $d) {
            if ($d->wasChanged('status')) {
                ActivityLog::record($d->status === 'archived' ? 'archive' : 'restore', $d->title, $d->id);
            }
        });

        static::deleting(function (Document $d) {
            ActivityLog::record('delete', $d->title, $d->id);
            Storage::delete($d->path);
            $d->versions()->pluck('path')->each(fn (string $path) => Storage::delete($path));
        });
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function versions(): HasMany
    {
        return $this->hasMany(DocumentVersion::class)->orderByDesc('version_number');
    }

    public function shares(): HasMany
    {
        return $this->hasMany(DocumentShare::class);
    }
}
