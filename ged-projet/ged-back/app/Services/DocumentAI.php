<?php

namespace App\Services;

use App\Models\Category;
use App\Models\Document;
use App\Models\User;
use App\Services\DocumentAccess;
use Illuminate\Support\Facades\Http;
use Symfony\Component\Process\ExecutableFinder;
use Symfony\Component\Process\Process;

class DocumentAI
{
    private const STOP = [
        'les','des','une','que','qui','pour','dans','par','sur','avec','est','sont','pas','plus','mais','donc','ces','ses',
        'aux','son','leur','leurs','elle','ils','elles','nous','vous','ont','été','etre','être','cette','ceux','comme',
        'entre','vers','sans','sous','chez','tout','tous','toute','toutes','fait','faire','aussi','ainsi','alors','dont',
        'the','and','for','are','was','were','with','that','this','from','have','has','not','but','you','your','all',
        'can','will','its','his','her','our','their','they','them','been','into','than','then','also','which','when',
        'txt','pdf','docx','doc','xlsx','csv','png','jpg','jpeg','gif','webp','bmp','tif','tiff','svg','file','fichier',
        'mes','mon','ma','moi','résume','résumé','résumés','résumer','resume','resumer','synthèse','synthese',
        'synthétise','synthetise','synthétiser','synthetiser','trouve','trouver','cherche','chercher','donne','donner',
        'montre','montrer','liste','lister','affiche','afficher',
    ];

    private const CATEGORY_KEYWORDS = [
        'contrat' => ['contrat','clause','signature','partie','parties','accord','engagement','durée','résiliation','avenant','contract','agreement'],
        'facture' => ['facture','montant','tva','total','paiement','ttc','devis','règlement','échéance','invoice','payment','amount'],
        'rapport' => ['rapport','analyse','résultats','resultats','conclusion','synthèse','synthese','bilan','étude','report','analysis','summary'],
        'ressources' => ['salarié','salarie','employé','employe','congé','conge','recrutement','paie','candidat','cv','formation','embauche'],
    ];

    public function extractText(string $absPath, ?string $mime, string $name): string
    {
        $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
        $text = '';

        try {
            if (in_array($ext, ['txt','md','csv','tsv','json','xml','html','htm','log','yml','yaml','ini','sql'], true)) {
                $text = (string) file_get_contents($absPath, false, null, 0, 300000);
                if (in_array($ext, ['html','htm','xml'], true)) {
                    $text = strip_tags($text);
                }
            } elseif ($ext === 'svg' || $mime === 'image/svg+xml') {
                $text = $this->extractSvgText($absPath);
            } elseif (in_array($ext, ['png','jpg','jpeg','gif','webp','bmp','tif','tiff'], true)) {
                $text = $this->extractImageText($absPath);
            } elseif ($ext === 'docx' && class_exists(\ZipArchive::class)) {
                $zip = new \ZipArchive();
                if ($zip->open($absPath) === true) {
                    $xml = (string) $zip->getFromName('word/document.xml');
                    $zip->close();
                    $xml = preg_replace('/<\/w:p>/', "\n", $xml);
                    $text = html_entity_decode(strip_tags($xml), ENT_QUOTES | ENT_XML1, 'UTF-8');
                }
            } elseif ($ext === 'pdf') {
                $text = $this->extractPdfText($absPath);
            }
        } catch (\Throwable $e) {
            $text = '';
        }

        if ($text !== '' && ! mb_check_encoding($text, 'UTF-8')) {
            $text = mb_convert_encoding($text, 'UTF-8', 'ISO-8859-1');
        }

        $text = (string) preg_replace('/[ \t]+/u', ' ', $text);

        return trim(mb_substr($text, 0, 60000));
    }

    /** @return array{summary:string, tags:array, category_id:?int, mode:string} */
    public function analyze(
        string $title,
        string $filename,
        string $text,
        ?string $imagePath = null
    ): array
    {
        $key = config('services.anthropic.key');
        if ($key) {
            try {
                $r = $this->analyzeWithClaude($key, $title, $filename, $text, $imagePath);
                if ($r) {
                    return $this->cleanAnalysisSummary($r);
                }
            } catch (\Throwable $e) {
                // Conserver l’analyse locale si le service distant échoue.
            }
        }

        return $this->cleanAnalysisSummary($this->analyzeLocal($title, $filename, $text));
    }

    private function extractSvgText(string $absPath): string
    {
        $svg = file_get_contents($absPath, false, null, 0, 300000);
        if ($svg === false || $svg === '') {
            return '';
        }

        $previousErrorMode = libxml_use_internal_errors(true);
        try {
            $document = new \DOMDocument();
            if (! $document->loadXML($svg, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING)) {
                return '';
            }

            $nodes = (new \DOMXPath($document))->query(
                '//*[local-name()="title" or local-name()="desc" or local-name()="text"]'
                . ' | //@aria-label | //@alt'
            );
            $parts = [];
            foreach ($nodes as $node) {
                $value = trim($node->textContent);
                if ($value !== '') {
                    $parts[] = $value;
                }
            }

            return implode("\n", $parts);
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($previousErrorMode);
        }
    }

    private function extractImageText(string $absPath): string
    {
        $tesseract = (new ExecutableFinder())->find('tesseract');
        if ($tesseract === null) {
            return '';
        }

        $process = new Process([$tesseract, $absPath, 'stdout', '-l', 'fra+eng']);
        $process->setTimeout(30);
        $process->run();

        return $process->isSuccessful() ? $process->getOutput() : '';
    }

    private function extractPdfText(string $absPath): string
    {
        $finder = new ExecutableFinder();
        $pdftotext = $finder->find('pdftotext');
        if ($pdftotext !== null) {
            $process = new Process([$pdftotext, '-q', '-f', '1', '-l', '20', $absPath, '-']);
            $process->setTimeout(20);
            $process->run();
            if ($process->isSuccessful()) {
                $text = trim(str_replace("\f", "\n", $process->getOutput()));
                if ($text !== '') {
                    return $text;
                }
            }
        }

        $pdftoppm = $finder->find('pdftoppm');
        $tesseract = $finder->find('tesseract');
        if ($pdftoppm === null || $tesseract === null) {
            return '';
        }

        $tempPath = tempnam(sys_get_temp_dir(), 'ged-pdf-ocr-');
        if ($tempPath === false) {
            return '';
        }
        unlink($tempPath);
        if (! mkdir($tempPath, 0700)) {
            return '';
        }

        try {
            $prefix = $tempPath . DIRECTORY_SEPARATOR . 'page';
            $render = new Process([$pdftoppm, '-f', '1', '-l', '3', '-r', '180', '-png', $absPath, $prefix]);
            $render->setTimeout(30);
            $render->run();
            if (! $render->isSuccessful()) {
                return '';
            }

            $pages = glob($prefix . '-*.png') ?: [];
            sort($pages, SORT_NATURAL);
            $results = [];
            foreach ($pages as $page) {
                $ocr = new Process([$tesseract, $page, 'stdout', '-l', 'fra+eng']);
                $ocr->setTimeout(15);
                $ocr->run();
                if ($ocr->isSuccessful() && trim($ocr->getOutput()) !== '') {
                    $results[] = trim($ocr->getOutput());
                }
            }

            return implode("\n", $results);
        } finally {
            foreach (glob($tempPath . DIRECTORY_SEPARATOR . '*') ?: [] as $generatedFile) {
                if (is_file($generatedFile)) {
                    unlink($generatedFile);
                }
            }
            rmdir($tempPath);
        }
    }

    public function cleanSummary(string $summary): string
    {
        $summary = preg_replace('/```[\s\S]*?```/u', ' ', $summary) ?? $summary;
        $lines = preg_split('/\R/u', $summary) ?: [];
        $cleanedLines = [];

        foreach ($lines as $line) {
            $line = trim($line);
            if ($line === '') {
                continue;
            }

            if (preg_match('/^\|.*\|/u', $line) ||
                preg_match('/^(?:[│|]\s*)*(?:├|└|\+|`|--)\s*(?:[-─>].*)?$/u', $line)) {
                continue;
            }

            $line = preg_replace('/^\s{0,3}#{1,6}\s*/u', '', $line) ?? $line;
            $line = preg_replace('/^\s*[-+*]\s+/u', '', $line) ?? $line;
            $line = str_replace(['`', '*', '#', '|', '│', '┃', '├', '└', '┌', '┐', '┬', '┴', '┼', '─', '━'], ' ', $line);
            $line = preg_replace('/-{2,}/u', ' ', $line) ?? $line;
            $line = preg_replace('/\s+([,.;:!?])/u', '$1', $line) ?? $line;
            $line = preg_replace('/\s+/u', ' ', $line) ?? $line;
            $line = trim($line);

            if ($line !== '') {
                $cleanedLines[] = $line;
            }
        }

        $cleaned = trim(implode(' ', $cleanedLines));

        return $cleaned !== '' ? $cleaned : "Aucun contenu textuel lisible n'a été extrait du document.";
    }

    private function cleanAnalysisSummary(array $analysis): array
    {
        $analysis['summary'] = $this->cleanSummary((string) $analysis['summary']);

        return $analysis;
    }

    private function analyzeLocal(string $title, string $filename, string $text): array
    {
        $source = $text !== '' ? $text : ($title . ' ' . pathinfo($filename, PATHINFO_FILENAME));
        $freq = array_count_values($this->words($source));
        arsort($freq);

        $tags = array_slice(array_keys($freq), 0, 6);
        if (! $tags) {
            $tags = array_slice($this->words($title . ' ' . $filename), 0, 4);
        }

        return [
            'summary' => $text !== '' ? $this->summarize($text, $freq) : $this->fallbackSummary($title, $filename),
            'tags' => array_values(array_map('strval', $tags)),
            'category_id' => $this->suggestCategory($title . ' ' . $filename, $text),
            'mode' => 'local',
        ];
    }

    private function fallbackSummary(string $title, string $filename): string
    {
        $ext = strtoupper(pathinfo($filename, PATHINFO_EXTENSION)) ?: 'fichier';

        if (in_array(strtolower($ext), ['png','jpg','jpeg','gif','webp','bmp','tif','tiff'], true)) {
            return "Aucun texte n'a pu être extrait de cette image. Vérifiez Tesseract et les langues fra/eng, "
                . "ou configurez ANTHROPIC_API_KEY pour l'analyse visuelle.";
        }

        if (strtolower($ext) === 'svg') {
            return "Aucun texte lisible n'a été trouvé dans ce SVG. Les SVG contenant du texte sont analysés "
                . "localement ; convertissez les éléments vectoriels en PNG pour une analyse visuelle Anthropic.";
        }

        return "Document {$ext} « {$title} ». Le contenu n'est pas lisible automatiquement (format binaire) : "
            . "l'analyse s'appuie sur le titre et le nom du fichier.";
    }

    private function summarize(string $text, array $freq): string
    {
        $sentences = preg_split('/(?<=[.!?])\s+|\n+/u', $text) ?: [];
        $scored = [];
        foreach ($sentences as $i => $s) {
            $s = trim($s);
            $len = mb_strlen($s);
            if ($len < 25 || $len > 320) {
                continue;
            }
            $w = $this->words($s);
            if (! $w) {
                continue;
            }
            $score = 0;
            foreach ($w as $x) {
                $score += $freq[$x] ?? 0;
            }
            $scored[$i] = $score / sqrt(count($w));
        }

        if (! $scored) {
            return mb_substr(trim($text), 0, 300);
        }

        arsort($scored);
        $keep = array_slice(array_keys($scored), 0, 2);
        sort($keep);

        return mb_substr(implode(' ', array_map(fn ($i) => trim($sentences[$i]), $keep)), 0, 420);
    }

    private function suggestCategory(string $head, string $text): ?int
    {
        $categories = Category::all();
        if ($categories->isEmpty()) {
            return null;
        }

        $headL = mb_strtolower($head);
        $textL = mb_strtolower(mb_substr($text, 0, 20000));
        $best = null;
        $bestScore = 0;

        foreach ($categories as $cat) {
            $name = mb_strtolower($cat->name);
            $kws = [];
            foreach (self::CATEGORY_KEYWORDS as $key => $list) {
                if (str_contains($name, $key)) {
                    $kws = $list;
                }
            }
            $kws[] = $name;

            $score = 0;
            foreach ($kws as $k) {
                $score += 3 * substr_count($headL, $k);
                $score += min(6, substr_count($textL, $k));
            }
            if ($score > $bestScore) {
                $bestScore = $score;
                $best = $cat->id;
            }
        }

        return $bestScore >= 3 ? $best : null;
    }

    private function words(string $text): array
    {
        preg_match_all('/\p{L}[\p{L}\-]{2,}/u', mb_strtolower($text), $m);

        return array_values(array_filter($m[0], fn ($w) => ! in_array($w, self::STOP, true)));
    }

    private function claude(string $key, string|array $content, int $maxTokens = 700): ?string
    {
        $r = Http::withHeaders(['x-api-key' => $key, 'anthropic-version' => '2023-06-01'])
            ->withOptions(['verify' => config('services.anthropic.ca') ?: true])
            ->timeout(45)
            ->post('https://api.anthropic.com/v1/messages', [
                'model' => config('services.anthropic.model'),
                'max_tokens' => $maxTokens,
                'messages' => [['role' => 'user', 'content' => $content]],
            ]);

        return $r->successful() ? $r->json('content.0.text') : null;
    }

    private function analyzeWithClaude(
        string $key,
        string $title,
        string $filename,
        string $text,
        ?string $imagePath
    ): ?array {
        $cats = Category::pluck('name')->implode(', ');
        $prompt = "Tu analyses un document pour une GED. Titre: {$title}. Fichier: {$filename}.\n"
            . "Categories possibles: {$cats}.\nContenu extrait par OCR ou du texte SVG:\n"
            . mb_substr($text, 0, 6000) . "\n\n"
            . 'Reponds UNIQUEMENT en JSON: {"summary":"resume en francais, 2 phrases max","tags":["5 mots-cles max"],"category":"une categorie de la liste ou null"}';

        $image = $this->anthropicImageBlock($imagePath);
        if ($image !== null) {
            $prompt = "Analyse aussi visuellement l'image jointe, y compris les éléments graphiques et le texte visible. "
                . $prompt;
            $content = [$image, ['type' => 'text', 'text' => $prompt]];
        } elseif ($text === '' && (
            $this->isImageFile($imagePath) ||
            strtolower(pathinfo($filename, PATHINFO_EXTENSION)) === 'svg'
        )) {
            return null;
        } else {
            $content = $prompt;
        }

        $out = $this->claude($key, $content);
        if (! $out || ! preg_match('/\{.*\}/s', $out, $m)) {
            return null;
        }
        $j = json_decode($m[0], true);
        if (! is_array($j) || empty($j['summary'])) {
            return null;
        }

        $catId = null;
        if (! empty($j['category'])) {
            $catId = Category::whereRaw('lower(name) = ?', [mb_strtolower($j['category'])])->value('id');
        }

        return [
            'summary' => mb_substr((string) $j['summary'], 0, 600),
            'tags' => array_slice(array_map('strval', (array) ($j['tags'] ?? [])), 0, 6),
            'category_id' => $catId,
            'mode' => 'claude',
        ];
    }

    private function isImageFile(?string $imagePath): bool
    {
        if ($imagePath === null || ! is_file($imagePath)) {
            return false;
        }

        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($imagePath);

        return is_string($mime) && str_starts_with($mime, 'image/');
    }

    private function anthropicImageBlock(?string $imagePath): ?array
    {
        if ($imagePath === null || ! is_file($imagePath)) {
            return null;
        }

        $size = filesize($imagePath);
        if ($size === false || $size === 0 || $size > 5 * 1024 * 1024) {
            return null;
        }

        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($imagePath);
        if (! in_array($mime, ['image/jpeg', 'image/png', 'image/gif', 'image/webp'], true)) {
            return null;
        }

        $image = file_get_contents($imagePath);
        if ($image === false) {
            return null;
        }

        return [
            'type' => 'image',
            'source' => [
                'type' => 'base64',
                'media_type' => $mime,
                'data' => base64_encode($image),
            ],
        ];
    }

    public function ask(string $question, ?User $user = null): array
    {
        $q = mb_strtolower($question);
        $terms = array_values(array_unique($this->words($question)));
        $documents = $user ? app(DocumentAccess::class)->visibleTo($user) : Document::query();
        $total = (clone $documents)->count();
        $active = (clone $documents)->where('status', 'active')->count();
        $isRecent = preg_match(
            '/\b(?:dernier(?:s|e|es)?|récents?|récentes?|recents?|recentes?|nouveaux?|nouvelle?s?)\b/u',
            $q
        ) === 1;

        $scored = [];
        if ($isRecent) {
            $top = (clone $documents)
                ->with('category')
                ->where('status', 'active')
                ->distinct()
                ->orderBy('created_at', 'desc')
                ->orderBy('id', 'desc')
                ->take(3)
                ->get()
                ->keyBy('id')
                ->values()
                ->all();
            $top = $this->deduplicateDocuments($top, 3);
        } else {
            $query = (clone $documents)->with('category');
            $categoryIds = $this->mentionedCategoryIds($q);
            if ($categoryIds !== []) {
                $query->whereIn('category_id', $categoryIds);
            }

            foreach ($query->get() as $d) {
                $score = 0;
                if (in_array((int) $d->category_id, $categoryIds, true)) {
                    $score += 5;
                }

                $tags = mb_strtolower(implode(' ', $d->ai_tags ?? []));
                $summary = $this->searchableSummary($d->ai_summary);
                foreach ($terms as $t) {
                    $score += 5 * substr_count(mb_strtolower($d->title . ' ' . $d->original_name), $t);
                    $score += 4 * substr_count($tags, $t);
                    $score += 3 * substr_count(mb_strtolower($summary . ' ' . $d->description), $t);
                    $score += min(5, substr_count(mb_strtolower(mb_substr((string) $d->content_text, 0, 30000)), $t));
                    $score += 3 * substr_count(mb_strtolower((string) $d->category?->name), $t);
                }
                if ($score >= 3) {
                    $scored[] = ['score' => $score, 'doc' => $d];
                }
            }

            usort($scored, fn ($a, $b) => $b['score'] <=> $a['score']);
            $top = $this->deduplicateDocuments(
                array_map(fn ($item) => $item['doc'], $scored),
                5
            );
        }

        $isCount = str_contains($q, 'combien');

        $key = $isRecent ? null : config('services.anthropic.key');
        if ($key && $total > 0) {
            try {
                $ctx = '';
                foreach ($top as $i => $d) {
                    $summary = $this->searchableSummary($d->ai_summary);
                    $ctx .= '[' . ($i + 1) . '] ' . $d->title . ' | cat: ' . ($d->category?->name ?? '-')
                        . ' | tags: ' . implode(', ', $d->ai_tags ?? []) . "\n    " . $summary . "\n    "
                        . mb_substr((string) $d->content_text, 0, 1200) . "\n";
                }
                $prompt = "Tu es l'assistant d'une GED. Base: {$total} documents ({$active} actifs). "
                    . "Documents pertinents:\n{$ctx}\nQuestion: {$question}\n"
                    . "Reponds en francais, de facon concise, en citant les titres. Si l'info manque, dis-le.";
                $ans = $this->claude($key, $prompt, 600);
                if ($ans) {
                    return ['answer' => trim($ans), 'mode' => 'claude', 'sources' => $top];
                }
            } catch (\Throwable $e) {
                // Conserver la réponse locale si le service externe est indisponible.
            }
        }

        $lines = [];
        if ($isCount) {
            $lines[] = "Votre base contient {$total} document(s) : {$active} actif(s) et " . ($total - $active) . ' archivé(s).';
        }
        if ($top) {
            $lines[] = $isRecent
                ? 'Voici les derniers documents actifs :'
                : count($top) . ' document(s) en rapport avec votre question :';
            foreach ($top as $d) {
                $summary = $this->searchableSummary($d->ai_summary);
                $lines[] = '• ' . $d->title . ($d->category ? ' [' . $d->category->name . ']' : '')
                    . ($summary !== '' ? ' — ' . mb_substr($summary, 0, 160) : '');
            }
        } elseif (! $isCount) {
            $lines[] = "Je n'ai trouvé aucun document correspondant. Essayez d'autres mots-clés (titre, catégorie, sujet).";
        }

        return ['answer' => implode("\n", $lines), 'mode' => 'local', 'sources' => $top];
    }

    private function mentionedCategoryIds(string $question): array
    {
        $categoryIds = [];
        foreach (Category::query()->get() as $category) {
            $name = mb_strtolower(trim($category->name));
            $singular = preg_replace('/s(?=\s|$)/u', '', $name) ?? $name;

            if (str_contains($question, $name) || ($singular !== $name && str_contains($question, $singular))) {
                $categoryIds[] = (int) $category->getKey();
            }
        }

        return $categoryIds;
    }

    private function deduplicateDocuments(array $documents, int $limit): array
    {
        $seenIds = [];
        $seenIdentities = [];
        $unique = [];

        foreach ($documents as $document) {
            $id = (string) $document->getKey();
            $identity = $this->documentIdentity($document);
            if (isset($seenIds[$id]) || isset($seenIdentities[$identity])) {
                continue;
            }

            $seenIds[$id] = true;
            $seenIdentities[$identity] = true;
            $unique[] = $document;
            if (count($unique) === $limit) {
                break;
            }
        }

        return $unique;
    }

    private function documentIdentity(Document $document): string
    {
        return implode("\0", [
            mb_strtolower(trim($document->title)),
            mb_strtolower(trim($document->original_name)),
            (string) ($document->category_id ?? ''),
            mb_strtolower((string) $document->mime),
            (string) $document->size,
        ]);
    }

    private function searchableSummary(?string $summary): string
    {
        $summary = trim((string) $summary);
        $normalized = mb_strtolower($summary);

        foreach ([
            'aucun contenu textuel lisible',
            "aucun texte n'a pu être extrait",
            "aucun texte lisible n'a été trouvé",
            'aucun texte lisible n’a été trouvé',
            "le contenu n'est pas lisible automatiquement",
        ] as $placeholder) {
            if (str_contains($normalized, $placeholder)) {
                return '';
            }
        }

        return $summary;
    }
}
