<?php

namespace App\GraphQL\Queries;

use App\Models\Category;
use App\Services\DocumentAccess;
use App\Support\Metrics;
use Illuminate\Support\Facades\Auth;

class Stats
{
    public function __invoke($root, array $args): array
    {
        $user = Auth::guard('sanctum')->user();
        $documents = $user ? app(DocumentAccess::class)->visibleTo($user) : null;
        $countQuery = $documents ? clone $documents : \App\Models\Document::query();

        return [
            'total' => (clone $countQuery)->count(),
            'active' => (clone $countQuery)->where('status', 'active')->count(),
            'archived' => (clone $countQuery)->where('status', 'archived')->count(),
            'categories' => Category::count(),
            'total_size' => (float) (clone $countQuery)->sum('size'),
            'starred' => (clone $countQuery)->where('starred', true)->count(),
            'ai_analyzed' => (clone $countQuery)->whereNotNull('ai_summary')->count(),
            'by_category' => Metrics::byCategory($documents ? clone $documents : null),
            'by_month' => Metrics::byMonth(6, $documents ? clone $documents : null),
        ];
    }
}
