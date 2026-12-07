<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Document;
use App\Models\User;
use App\Services\DocumentAI;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class DocumentAITest extends TestCase
{
    use RefreshDatabase;

    public function test_recent_question_returns_three_latest_active_documents_including_binary_files(): void
    {
        config(['services.anthropic.key' => null]);
        $user = User::factory()->create();
        $this->createDocument($user, 'Ancien document', 'active', '2026-12-01 10:00:00');
        $this->createDocument($user, 'Document archivé', 'archived', '2026-12-07 10:00:00');
        $binary = $this->createDocument(
            $user,
            'photo colier',
            'active',
            '2026-12-06 10:00:00',
            'image/jpeg'
        );
        $second = $this->createDocument($user, 'Rapport récent', 'active', '2026-12-05 10:00:00');
        $third = $this->createDocument($user, 'Facture récente', 'active', '2026-12-04 10:00:00');

        $answer = app(DocumentAI::class)->ask('Quels sont mes derniers documents ?');
        $sourceIds = array_map(fn (Document $document) => $document->getKey(), $answer['sources']);

        $this->assertSame([$binary->getKey(), $second->getKey(), $third->getKey()], $sourceIds);
        $this->assertCount(count(array_unique($sourceIds)), $sourceIds);
        $this->assertStringContainsString('derniers documents actifs', $answer['answer']);
    }

    public function test_assistant_filters_category_queries_and_deduplicates_logical_document_copies(): void
    {
        config(['services.anthropic.key' => null]);
        $user = User::factory()->create();
        $factures = Category::create(['name' => 'Factures']);
        $rapports = Category::create(['name' => 'Rapports']);
        $contrats = Category::create(['name' => 'Contrats']);

        $this->createDocument(
            $user,
            'Facture avril',
            'active',
            '2026-12-01 10:00:00',
            'application/pdf',
            'Facture avril : total 250 EUR.',
            $factures->getKey(),
            'facture-avril.pdf'
        );
        $this->createDocument(
            $user,
            'Facture mai',
            'active',
            '2026-12-02 10:00:00',
            'application/pdf',
            'Facture mai : total 300 EUR.',
            $factures->getKey(),
            'facture-mai.pdf'
        );
        $this->createDocument(
            $user,
            'README [Rapports]',
            'active',
            '2026-12-03 10:00:00',
            'text/markdown',
            'Aucun contenu textuel lisible n\'a été extrait du document.',
            $rapports->getKey(),
            'README.md'
        );
        $this->createDocument(
            $user,
            'README [Rapports]',
            'active',
            '2026-12-03 10:00:00',
            'text/markdown',
            'Aucun contenu textuel lisible n\'a été extrait du document.',
            $rapports->getKey(),
            'README.md'
        );
        $this->createDocument(
            $user,
            'README [Contrats]',
            'active',
            '2026-12-04 10:00:00',
            'text/markdown',
            'Aucun contenu textuel lisible n\'a été extrait du document.',
            $contrats->getKey(),
            'README.md'
        );

        $invoiceAnswer = app(DocumentAI::class)->ask('Résume mes factures');
        $this->assertCount(2, $invoiceAnswer['sources']);
        foreach ($invoiceAnswer['sources'] as $source) {
            $this->assertSame((int) $factures->getKey(), (int) $source->category_id);
        }
        $this->assertStringNotContainsString('Aucun contenu textuel lisible', $invoiceAnswer['answer']);

        $readmeAnswer = app(DocumentAI::class)->ask('README');
        $this->assertCount(2, $readmeAnswer['sources']);
        $this->assertSame(
            1,
            count(array_filter(
                $readmeAnswer['sources'],
                fn (Document $document) => (int) $document->category_id === (int) $rapports->getKey()
            ))
        );
    }

    public function test_clean_summary_removes_markdown_tables_and_ascii_trees(): void
    {
        $summary = "# Rapport\n"
            . "Le projet utilise **Laravel** et `GraphQL`.\n"
            . "| API GraphQL | Laravel | | |--\n"
            . "|---|---|\n"
            . "├── app/\n"
            . "|   └── Services/";

        $cleaned = app(DocumentAI::class)->cleanSummary($summary);

        $this->assertSame('Rapport Le projet utilise Laravel et GraphQL.', $cleaned);
        $this->assertDoesNotMatchRegularExpression('/[|#*`]|--/u', $cleaned);
    }

    public function test_svg_text_is_extracted_without_including_script_or_style_contents(): void
    {
        $path = tempnam(sys_get_temp_dir(), 'ged-svg-');
        file_put_contents(
            $path,
            '<svg xmlns="http://www.w3.org/2000/svg"><title>Contrat de vente</title>'
                . '<text>Montant : 2 000 EUR</text><script>ignore()</script><style>.x{}</style></svg>'
        );

        try {
            $text = app(DocumentAI::class)->extractText($path, 'image/svg+xml', 'contrat.svg');
        } finally {
            unlink($path);
        }

        $this->assertSame("Contrat de vente\nMontant : 2 000 EUR", $text);
    }

    public function test_anthropic_receives_supported_image_uploads_as_vision_content(): void
    {
        config(['services.anthropic.key' => 'test-key']);
        Http::fake([
            'https://api.anthropic.com/v1/messages' => Http::response([
                'content' => [[
                    'type' => 'text',
                    'text' => '{"summary":"Le document présente un contrat de vente.","tags":["contrat"],"category":null}',
                ]],
            ]),
        ]);

        $path = tempnam(sys_get_temp_dir(), 'ged-image-');
        file_put_contents(
            $path,
            base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0y8AAAAASUVORK5CYII=')
        );

        try {
            $result = app(DocumentAI::class)->analyze('Contrat de vente', 'contrat.png', '', $path);
        } finally {
            unlink($path);
        }

        $this->assertSame('Le document présente un contrat de vente.', $result['summary']);
        Http::assertSent(function (Request $request): bool {
            $content = $request['messages'][0]['content'];

            return $content[0]['type'] === 'image'
                && $content[0]['source']['media_type'] === 'image/png'
                && $content[1]['type'] === 'text';
        });
    }

    public function test_svg_without_embedded_text_is_not_sent_as_a_misleading_text_only_analysis(): void
    {
        config(['services.anthropic.key' => 'test-key']);
        Http::fake();
        $path = tempnam(sys_get_temp_dir(), 'ged-svg-');
        file_put_contents($path, '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0 L10 10"/></svg>');

        try {
            $result = app(DocumentAI::class)->analyze('Contrat de vente', 'contrat.svg', '', $path);
        } finally {
            unlink($path);
        }

        $this->assertSame('local', $result['mode']);
        $this->assertStringContainsString('convertissez les éléments vectoriels en PNG', $result['summary']);
        Http::assertNothingSent();
    }

    public function test_existing_summaries_can_be_cleaned_without_touching_them_in_dry_run(): void
    {
        $user = User::factory()->create();
        $document = $this->createDocument(
            $user,
            'README',
            'active',
            '2026-12-01 10:00:00',
            'text/markdown',
            '| API GraphQL | Laravel |'
        );

        Artisan::call('documents:clean-summaries', ['--dry-run' => true]);
        $this->assertSame('| API GraphQL | Laravel |', $document->fresh()->ai_summary);

        Artisan::call('documents:clean-summaries');
        $this->assertSame('Aucun contenu textuel lisible n\'a été extrait du document.', $document->fresh()->ai_summary);
    }

    private function createDocument(
        User $user,
        string $title,
        string $status,
        string $createdAt,
        string $mime = 'application/pdf',
        ?string $summary = null,
        ?int $categoryId = null,
        ?string $originalName = null
    ): Document {
        $document = Document::create([
            'title' => $title,
            'original_name' => $originalName ?? $title,
            'path' => 'documents/'.$title,
            'mime' => $mime,
            'size' => 100,
            'status' => $status,
            'category_id' => $categoryId,
            'user_id' => $user->getKey(),
            'ai_summary' => $summary,
        ]);

        $document->forceFill([
            'created_at' => $createdAt,
            'updated_at' => $createdAt,
        ])->saveQuietly();

        return $document;
    }
}
