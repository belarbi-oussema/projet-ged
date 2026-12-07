<?php

namespace App\GraphQL\Mutations;

use App\Models\Document;
use App\Services\DocumentAI;
use Carbon\Carbon;
use GraphQL\Error\Error;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;

class UploadDocument
{
    public function __invoke($root, array $args): Document
    {
        $validator = Validator::make($args, [
            'expires_at' => 'nullable|date|after_or_equal:today',
        ]);
        if ($validator->fails()) {
            throw new Error($validator->errors()->first());
        }

        /** @var UploadedFile $file */
        $file = $args['file'];
        $size = $file->getSize();
        $mime = $file->getMimeType() ?? $file->getClientMimeType();
        $name = $file->getClientOriginalName();
        $path = $file->store('documents');

        $ai = new DocumentAI();
        $text = $ai->extractText(Storage::path($path), $mime, $name);
        $res = $ai->analyze($args['title'], $name, $text, Storage::path($path));

        return Document::create([
            'title' => $args['title'],
            'description' => $args['description'] ?? null,
            'category_id' => $args['category_id'] ?? $res['category_id'],
            'original_name' => $name,
            'path' => $path,
            'mime' => $mime,
            'size' => $size,
            'status' => 'active',
            'user_id' => Auth::guard('sanctum')->id(),
            'expires_at' => isset($args['expires_at']) ? Carbon::parse($args['expires_at']) : null,
            'content_text' => $text !== '' ? $text : null,
            'ai_summary' => $res['summary'],
            'ai_tags' => $res['tags'],
            'ai_mode' => $res['mode'],
        ]);
    }
}
