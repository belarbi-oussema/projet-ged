<?php

namespace App\GraphQL;

use App\Models\Document;
use App\Services\DocumentAccess;
use App\Services\DocumentAI;
use GraphQL\Error\Error;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;

class AiResolvers
{
    public function ask($root, array $args): array
    {
        return (new DocumentAI())->ask(trim($args['question']), Auth::guard('sanctum')->user());
    }

    public function reanalyze($root, array $args): Document
    {
        $doc = Document::findOrFail($args['id']);
        $this->authorizeManage($doc);
        $ai = new DocumentAI();

        $text = $doc->content_text;
        $imagePath = null;
        if (Storage::exists($doc->path)) {
            $imagePath = Storage::path($doc->path);
            if (! $text) {
                $text = $ai->extractText($imagePath, $doc->mime, $doc->original_name);
            }
        }
        $res = $ai->analyze($doc->title, $doc->original_name, (string) $text, $imagePath);

        $doc->update([
            'content_text' => $text ?: null,
            'ai_summary' => $res['summary'],
            'ai_tags' => $res['tags'],
            'ai_mode' => $res['mode'],
            'category_id' => $doc->category_id ?? $res['category_id'],
        ]);

        return $doc->fresh();
    }

    public function toggleStar($root, array $args): Document
    {
        $doc = Document::findOrFail($args['id']);
        $this->authorizeManage($doc);
        $doc->update(['starred' => ! $doc->starred]);

        return $doc;
    }

    private function authorizeManage(Document $document): void
    {
        $user = Auth::guard('sanctum')->user();
        if (! $user || ! app(DocumentAccess::class)->canManage($document, $user)) {
            throw new Error('Vous ne pouvez pas modifier ce document.');
        }
    }
}
