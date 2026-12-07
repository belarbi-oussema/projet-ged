<?php

use App\Models\ActivityLog;
use App\Models\Document;
use App\Services\DocumentAccess;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;

Route::middleware('auth:sanctum')->get('/documents/{document}/download', function (Document $document) {
    $user = Auth::guard('sanctum')->user();
    abort_unless($user && app(DocumentAccess::class)->canDownload($document, $user), 403);
    ActivityLog::record('download', $document->title, $document->id);

    return Storage::download($document->path, $document->original_name);
});
