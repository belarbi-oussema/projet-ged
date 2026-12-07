<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use App\Models\Document;
use App\Models\User;
use App\Services\DocumentAI;
use App\Services\DocumentNotificationService;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('documents:clean-summaries {--dry-run}', function (): void {
    $ai = app(DocumentAI::class);
    $dryRun = (bool) $this->option('dry-run');
    $changed = 0;

    Document::query()
        ->whereNotNull('ai_summary')
        ->orderBy('id')
        ->chunkById(100, function (Collection $documents) use ($ai, $dryRun, &$changed): void {
            foreach ($documents as $document) {
                $summary = $ai->cleanSummary((string) $document->ai_summary);
                if ($summary === $document->ai_summary) {
                    continue;
                }

                $changed++;
                if (! $dryRun) {
                    $document->update(['ai_summary' => $summary]);
                }
            }
        });

    $this->info($dryRun
        ? "{$changed} résumé(s) à nettoyer. Relancez sans --dry-run pour appliquer les changements."
        : "{$changed} résumé(s) nettoyé(s).");
})->purpose('Nettoie les résumés Markdown déjà enregistrés dans la GED');

Artisan::command('documents:sync-expiring', function (): void {
    $notifications = app(DocumentNotificationService::class);
    $usersChecked = 0;

    User::query()
        ->where('is_active', true)
        ->orderBy('id')
        ->chunkById(100, function (Collection $users) use ($notifications, &$usersChecked): void {
            foreach ($users as $user) {
                $notifications->syncExpiring($user);
                $usersChecked++;
            }
        });

    $this->info("Rappels d’échéance vérifiés pour {$usersChecked} utilisateur(s) actif(s).");
})->purpose('Crée les rappels pour les documents arrivant à échéance dans les 30 jours');

Schedule::command('documents:sync-expiring')
    ->dailyAt('08:00')
    ->withoutOverlapping();
