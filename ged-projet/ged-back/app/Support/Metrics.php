<?php

namespace App\Support;

use App\Models\Category;
use App\Models\Document;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

class Metrics
{
    public static function byCategory(?Builder $documents = null): array
    {
        if ($documents === null) {
            $rows = Category::withCount('documents')->orderByDesc('documents_count')->get()
                ->map(fn ($c) => ['label' => $c->name, 'value' => (float) $c->documents_count])->all();
        } else {
            $counts = (clone $documents)
                ->selectRaw('category_id, COUNT(*) AS document_count')
                ->whereNotNull('category_id')
                ->groupBy('category_id')
                ->pluck('document_count', 'category_id');
            $rows = Category::query()->orderBy('name')->get()
                ->map(fn ($category) => [
                    'label' => $category->name,
                    'value' => (float) ($counts[$category->getKey()] ?? 0),
                ])->all();
        }

        $noneQuery = $documents ? clone $documents : Document::query();
        $none = $noneQuery->whereNull('category_id')->count();
        if ($none > 0) {
            $rows[] = ['label' => 'Sans catégorie', 'value' => (float) $none];
        }

        return $rows;
    }

    public static function byMonth(int $months = 6, ?Builder $documents = null): array
    {
        $start = now()->startOfMonth()->subMonths($months - 1);
        $query = $documents ? clone $documents : Document::query();
        $counts = $query->where('created_at', '>=', $start)->pluck('created_at')
            ->countBy(fn ($d) => $d->format('Y-m'));

        $out = [];
        for ($i = 0; $i < $months; $i++) {
            $m = $start->copy()->addMonths($i);
            $out[] = ['label' => $m->format('m/Y'), 'value' => (float) ($counts[$m->format('Y-m')] ?? 0)];
        }

        return $out;
    }

    public static function byUser(): array
    {
        return User::withCount('documents')->orderByDesc('documents_count')->get()
            ->map(fn ($u) => ['label' => $u->name, 'value' => (float) $u->documents_count])->all();
    }
}
