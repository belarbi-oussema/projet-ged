<?php

namespace App\Services;

use App\Models\Document;
use App\Models\User;
use App\Models\UserNotification;
use Illuminate\Support\Str;

class DocumentNotificationService
{
    public function shared(Document $document, User $recipient, User $sharedBy): void
    {
        UserNotification::create([
            'user_id' => $recipient->getKey(),
            'document_id' => $document->getKey(),
            'type' => 'document_shared',
            'message' => $sharedBy->name . ' a partagé « ' . $document->title . ' » avec vous.',
            'reference' => 'share:' . Str::uuid(),
        ]);
    }

    public function syncExpiring(User $user): void
    {
        $documents = app(DocumentAccess::class)->visibleTo($user)
            ->where('status', 'active')
            ->whereDate('expires_at', '>=', today())
            ->whereDate('expires_at', '<=', today()->addDays(30))
            ->get(['id', 'title', 'expires_at']);

        foreach ($documents as $document) {
            $date = $document->expires_at->toDateString();
            UserNotification::firstOrCreate(
                [
                    'user_id' => $user->getKey(),
                    'reference' => "expiry:{$document->getKey()}:{$date}",
                ],
                [
                    'document_id' => $document->getKey(),
                    'type' => 'document_expiring',
                    'message' => '« ' . $document->title . ' » arrive à échéance le ' . $document->expires_at->format('d/m/Y') . '.',
                ]
            );
        }
    }
}
