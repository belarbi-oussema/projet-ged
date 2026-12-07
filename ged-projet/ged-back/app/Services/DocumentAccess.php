<?php

namespace App\Services;

use App\Models\Document;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

class DocumentAccess
{
    public function visibleTo(User $user): Builder
    {
        $query = Document::query();
        if ($user->role === 'admin') {
            return $query;
        }

        return $query->where(function (Builder $documents) use ($user): void {
            $documents->where('user_id', $user->getKey())
                ->orWhereHas('shares', fn (Builder $shares) => $shares->where('user_id', $user->getKey()));
        });
    }

    public function canView(Document $document, User $user): bool
    {
        return $user->role === 'admin'
            || (int) $document->user_id === (int) $user->getKey()
            || $document->shares()->where('user_id', $user->getKey())->exists();
    }

    public function canDownload(Document $document, User $user): bool
    {
        if ($user->role === 'admin' || (int) $document->user_id === (int) $user->getKey()) {
            return true;
        }

        return $document->shares()
            ->where('user_id', $user->getKey())
            ->where('permission', 'view_download')
            ->exists();
    }

    public function canManage(Document $document, User $user): bool
    {
        return $user->role === 'admin' || (int) $document->user_id === (int) $user->getKey();
    }
}
