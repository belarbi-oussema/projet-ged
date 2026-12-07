<?php

namespace App\GraphQL\Queries;

use App\Models\Document;
use App\Services\DocumentAccess;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Auth;

class DocumentsBuilder
{
    public function build($root, array $args): Builder
    {
        $user = Auth::guard('sanctum')->user();
        $query = $user
            ? app(DocumentAccess::class)->visibleTo($user)
            : Document::query();
        $query->latest();

        if (! empty($args['search'])) {
            $term = '%' . $args['search'] . '%';
            $query->where(function ($q) use ($term) {
                $q->where('title', 'like', $term)
                  ->orWhere('original_name', 'like', $term)
                  ->orWhere('description', 'like', $term)
                  ->orWhere('ai_summary', 'like', $term)
                  ->orWhere('ai_tags', 'like', $term)
                  ->orWhere('content_text', 'like', $term);
            });
        }

        if (! empty($args['date_from'])) {
            $query->whereDate('created_at', '>=', $args['date_from']);
        }

        if (! empty($args['date_to'])) {
            $query->whereDate('created_at', '<=', $args['date_to']);
        }

        if ($user && ($args['visibility'] ?? null) === 'owned') {
            $query->where('user_id', $user->getKey());
        } elseif ($user && ($args['visibility'] ?? null) === 'shared') {
            $query->whereHas('shares', fn (Builder $shares) => $shares->where('user_id', $user->getKey()));
        }

        $fileType = $args['file_type'] ?? null;
        if ($fileType === 'pdf') {
            $query->where(fn (Builder $q) => $q
                ->where('mime', 'application/pdf')
                ->orWhere('original_name', 'like', '%.pdf'));
        } elseif ($fileType === 'image') {
            $query->where(fn (Builder $q) => $q
                ->where('mime', 'like', 'image/%')
                ->orWhere(function (Builder $extensions): void {
                    $extensions->where('original_name', 'like', '%.png')
                        ->orWhere('original_name', 'like', '%.jpg')
                        ->orWhere('original_name', 'like', '%.jpeg')
                        ->orWhere('original_name', 'like', '%.gif')
                        ->orWhere('original_name', 'like', '%.webp')
                        ->orWhere('original_name', 'like', '%.tif')
                        ->orWhere('original_name', 'like', '%.tiff')
                        ->orWhere('original_name', 'like', '%.bmp')
                        ->orWhere('original_name', 'like', '%.svg');
                }));
        } elseif ($fileType === 'office') {
            $query->where(fn (Builder $q) => $q
                ->where('original_name', 'like', '%.doc')
                ->orWhere('original_name', 'like', '%.docx')
                ->orWhere('original_name', 'like', '%.xls')
                ->orWhere('original_name', 'like', '%.xlsx')
                ->orWhere('original_name', 'like', '%.ppt')
                ->orWhere('original_name', 'like', '%.pptx'));
        } elseif ($fileType === 'text') {
            $query->where(fn (Builder $q) => $q
                ->where('mime', 'like', 'text/%')
                ->orWhere('original_name', 'like', '%.txt')
                ->orWhere('original_name', 'like', '%.md')
                ->orWhere('original_name', 'like', '%.csv'));
        }

        return $query;
    }
}
