<?php

namespace App\GraphQL;

use App\Models\ActivityLog;
use App\Models\Document;
use App\Models\DocumentShare;
use App\Models\DocumentVersion;
use App\Models\User;
use App\Models\UserNotification;
use App\Services\DocumentAccess;
use App\Services\DocumentAI;
use App\Services\DocumentNotificationService;
use Carbon\Carbon;
use GraphQL\Error\Error;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class DocumentFeatureResolvers
{
    public function canDownload(Document $document): bool
    {
        $user = Auth::guard('sanctum')->user();

        return $user ? app(DocumentAccess::class)->canDownload($document, $user) : false;
    }

    public function canManage(Document $document): bool
    {
        $user = Auth::guard('sanctum')->user();

        return $user ? app(DocumentAccess::class)->canManage($document, $user) : false;
    }

    public function shareableUsers($root, array $args)
    {
        $user = $this->user();

        return User::query()->where('is_active', true)
            ->where('id', '<>', $user->getKey())
            ->orderBy('name')
            ->get();
    }

    public function shares($root, array $args)
    {
        $document = Document::findOrFail($args['document_id']);
        $this->authorizeManage($document);

        return $document->shares()->with(['user', 'sharer'])->get();
    }

    public function versions($root, array $args)
    {
        $document = Document::findOrFail($args['document_id']);
        $this->authorizeView($document);

        return $document->versions()->with('creator')->get();
    }

    public function notifications($root, array $args)
    {
        $user = $this->user();
        app(DocumentNotificationService::class)->syncExpiring($user);

        return UserNotification::query()
            ->where('user_id', $user->getKey())
            ->when($args['unread_only'] ?? false, fn ($query) => $query->whereNull('read_at'))
            ->with('document')
            ->latest('id')
            ->limit(40)
            ->get();
    }

    public function markNotificationRead($root, array $args): UserNotification
    {
        $notification = UserNotification::query()
            ->where('user_id', $this->user()->getKey())
            ->findOrFail($args['id']);
        $notification->update(['read_at' => now()]);

        return $notification->fresh('document');
    }

    public function shareDocument($root, array $args): DocumentShare
    {
        $user = $this->user();
        $document = Document::findOrFail($args['document_id']);
        $this->authorizeManage($document);

        if (! in_array($args['permission'], ['view', 'view_download'], true)) {
            throw new Error('Permission de partage invalide.');
        }

        $recipient = User::query()->where('is_active', true)->findOrFail($args['user_id']);
        if ((int) $recipient->getKey() === (int) $document->user_id) {
            throw new Error('Le propriétaire a déjà accès à ce document.');
        }

        $share = $document->shares()->updateOrCreate(
            ['user_id' => $recipient->getKey()],
            ['permission' => $args['permission'], 'shared_by' => $user->getKey()]
        );
        app(DocumentNotificationService::class)->shared($document, $recipient, $user);
        ActivityLog::record('document_share', $document->title, (int) $document->getKey());

        return $share->load(['user', 'sharer']);
    }

    public function revokeDocumentShare($root, array $args): bool
    {
        $document = Document::findOrFail($args['document_id']);
        $this->authorizeManage($document);

        return (bool) $document->shares()->where('user_id', $args['user_id'])->delete();
    }

    public function setExpiry($root, array $args): Document
    {
        $document = Document::findOrFail($args['id']);
        $this->authorizeManage($document);

        $validator = Validator::make($args, [
            'expires_at' => 'nullable|date|after_or_equal:today',
        ]);
        if ($validator->fails()) {
            throw new Error($validator->errors()->first());
        }

        $expiresAt = isset($args['expires_at']) ? Carbon::parse($args['expires_at']) : null;
        $document->update(['expires_at' => $expiresAt]);
        UserNotification::query()
            ->where('document_id', $document->getKey())
            ->where('type', 'document_expiring')
            ->delete();

        return $document->fresh();
    }

    public function uploadVersion($root, array $args): Document
    {
        $user = $this->user();
        $document = Document::findOrFail($args['document_id']);
        $this->authorizeManage($document);

        /** @var UploadedFile $file */
        $file = $args['file'];
        $path = $file->store('documents');
        if (! $path) {
            throw new Error('Le nouveau fichier n’a pas pu être enregistré.');
        }

        try {
            $name = $file->getClientOriginalName();
            $mime = $file->getMimeType() ?? $file->getClientMimeType();
            $ai = app(DocumentAI::class);
            $text = $ai->extractText(Storage::path($path), $mime, $name);
            $analysis = $ai->analyze($document->title, $name, $text, Storage::path($path));

            DB::transaction(function () use ($document, $user, $path, $name, $mime, $file, $text, $analysis): void {
                $this->snapshotCurrentVersion($document, $user);
                $document->update([
                    'path' => $path,
                    'original_name' => $name,
                    'mime' => $mime,
                    'size' => $file->getSize(),
                    'content_text' => $text !== '' ? $text : null,
                    'ai_summary' => $analysis['summary'],
                    'ai_tags' => $analysis['tags'],
                    'ai_mode' => $analysis['mode'],
                    'version_number' => (int) $document->version_number + 1,
                ]);
            });
        } catch (\Throwable $exception) {
            Storage::delete($path);
            throw $exception;
        }

        ActivityLog::record('document_version', $document->title, (int) $document->getKey());

        return $document->fresh();
    }

    public function restoreVersion($root, array $args): Document
    {
        $user = $this->user();
        $document = Document::findOrFail($args['document_id']);
        $this->authorizeManage($document);
        $version = DocumentVersion::query()
            ->where('document_id', $document->getKey())
            ->findOrFail($args['version_id']);

        if (! Storage::exists($version->path)) {
            throw new Error('Le fichier de cette ancienne version est introuvable.');
        }

        $extension = pathinfo($version->original_name, PATHINFO_EXTENSION);
        $restoredPath = 'documents/' . $document->getKey() . '-restore-' . Str::uuid()
            . ($extension !== '' ? '.' . $extension : '');
        if (! Storage::copy($version->path, $restoredPath)) {
            throw new Error('La version sélectionnée n’a pas pu être restaurée.');
        }

        try {
            DB::transaction(function () use ($document, $version, $user, $restoredPath): void {
                $this->snapshotCurrentVersion($document, $user);
                $document->update([
                    'path' => $restoredPath,
                    'original_name' => $version->original_name,
                    'mime' => $version->mime,
                    'size' => $version->size,
                    'content_text' => $version->content_text,
                    'ai_summary' => $version->ai_summary,
                    'ai_tags' => $version->ai_tags,
                    'ai_mode' => $version->ai_mode,
                    'version_number' => (int) $document->version_number + 1,
                ]);
            });
        } catch (\Throwable $exception) {
            Storage::delete($restoredPath);
            throw $exception;
        }

        ActivityLog::record('document_restore_version', $document->title, (int) $document->getKey());

        return $document->fresh();
    }

    public function setStatus($root, array $args): Document
    {
        $document = Document::findOrFail($args['id']);
        $this->authorizeManage($document);
        $document->update(['status' => $args['status']]);

        return $document->fresh();
    }

    public function deleteDocument($root, array $args): Document
    {
        $document = Document::findOrFail($args['id']);
        $this->authorizeManage($document);
        $document->delete();

        return $document;
    }

    private function snapshotCurrentVersion(Document $document, User $user): DocumentVersion
    {
        return $document->versions()->create([
            'version_number' => (int) $document->version_number,
            'path' => $document->path,
            'original_name' => $document->original_name,
            'mime' => $document->mime,
            'size' => $document->size,
            'content_text' => $document->content_text,
            'ai_summary' => $document->ai_summary,
            'ai_tags' => $document->ai_tags,
            'ai_mode' => $document->ai_mode,
            'created_by' => $user->getKey(),
        ]);
    }

    private function user(): User
    {
        $user = Auth::guard('sanctum')->user();
        if (! $user) {
            throw new Error('Authentification requise.');
        }

        return $user;
    }

    private function authorizeView(Document $document): void
    {
        if (! app(DocumentAccess::class)->canView($document, $this->user())) {
            throw new Error('Vous n’avez pas accès à ce document.');
        }
    }

    private function authorizeManage(Document $document): void
    {
        if (! app(DocumentAccess::class)->canManage($document, $this->user())) {
            throw new Error('Seul le propriétaire ou un administrateur peut gérer ce document.');
        }
    }
}
