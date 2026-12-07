<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\DocumentShare;
use App\Models\User;
use App\Models\UserNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DocumentNotificationTest extends TestCase
{
    use RefreshDatabase;

    public function test_daily_sync_notifies_owners_and_shared_users_once_for_upcoming_expiry(): void
    {
        $owner = User::factory()->create();
        $recipient = User::factory()->create();
        $unrelated = User::factory()->create();
        $document = $this->createDocument($owner, 'À échéance', today()->addDays(15)->toDateString());

        DocumentShare::create([
            'document_id' => $document->getKey(),
            'user_id' => $recipient->getKey(),
            'permission' => 'view',
            'shared_by' => $owner->getKey(),
        ]);
        $this->createDocument($owner, 'Archivé', today()->addDays(10)->toDateString(), 'archived');
        $this->createDocument($owner, 'Hors période', today()->addDays(31)->toDateString());

        $this->artisan('documents:sync-expiring')->assertSuccessful();

        $this->assertDatabaseHas('user_notifications', [
            'user_id' => $owner->getKey(),
            'document_id' => $document->getKey(),
            'type' => 'document_expiring',
        ]);
        $this->assertDatabaseHas('user_notifications', [
            'user_id' => $recipient->getKey(),
            'document_id' => $document->getKey(),
            'type' => 'document_expiring',
        ]);
        $this->assertSame(2, UserNotification::query()->count());
        $this->assertSame(0, UserNotification::query()->where('user_id', $unrelated->getKey())->count());

        $this->artisan('documents:sync-expiring')->assertSuccessful();
        $this->assertSame(2, UserNotification::query()->count());
    }

    private function createDocument(User $owner, string $title, string $expiresAt, string $status = 'active'): Document
    {
        return Document::create([
            'title' => $title,
            'original_name' => $title . '.pdf',
            'path' => 'documents/' . $title . '.pdf',
            'mime' => 'application/pdf',
            'size' => 100,
            'status' => $status,
            'user_id' => $owner->getKey(),
            'expires_at' => $expiresAt,
        ]);
    }
}
