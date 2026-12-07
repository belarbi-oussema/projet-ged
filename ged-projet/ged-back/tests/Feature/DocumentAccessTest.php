<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\DocumentShare;
use App\Models\User;
use App\Services\DocumentAccess;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DocumentAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_shared_permissions_allow_view_or_download_without_management_access(): void
    {
        $owner = User::factory()->create();
        $recipient = User::factory()->create();
        $other = User::factory()->create();
        $admin = User::factory()->create(['role' => 'admin']);
        $document = Document::create([
            'title' => 'Document partagé',
            'original_name' => 'document.pdf',
            'path' => 'documents/document.pdf',
            'mime' => 'application/pdf',
            'size' => 100,
            'status' => 'active',
            'user_id' => $owner->getKey(),
        ]);
        $share = DocumentShare::create([
            'document_id' => $document->getKey(),
            'user_id' => $recipient->getKey(),
            'permission' => 'view',
            'shared_by' => $owner->getKey(),
        ]);
        $access = app(DocumentAccess::class);

        $this->assertTrue($access->canView($document, $owner));
        $this->assertTrue($access->canView($document, $recipient));
        $this->assertFalse($access->canDownload($document, $recipient));
        $this->assertFalse($access->canManage($document, $recipient));
        $this->assertFalse($access->canView($document, $other));
        $this->assertTrue($access->canManage($document, $admin));
        $this->assertSame([$document->getKey()], $access->visibleTo($recipient)->pluck('id')->all());

        $share->update(['permission' => 'view_download']);
        $this->assertTrue($access->canDownload($document, $recipient));
    }
}
