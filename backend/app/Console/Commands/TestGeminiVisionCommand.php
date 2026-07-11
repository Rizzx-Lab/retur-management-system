<?php

namespace App\Console\Commands;

use App\Models\EnumBrand;
use App\Services\GeminiVisionService;
use Illuminate\Console\Command;
use Illuminate\Support\Str;

/**
 * Artisan command to test Gemini Vision OCR accuracy on a sample resi image.
 *
 * This command is for accuracy testing only — it does NOT write to the database.
 * It runs the full two-pass extraction pipeline and prints structured output.
 *
 * Usage:
 *   php artisan vision:test                                       # auto-detection, readable output
 *   php artisan vision:test --image=storage/app/path/to/img.png  # specific image
 *   php artisan vision:test --strategy=minim_structure            # force specific strategy
 *   php artisan vision:test --strategy=structured
 *   php artisan vision:test --json                               # structured JSON output
 *
 * Strategies:
 *   auto           Detect courier first, then pick the best strategy (recommended)
 *   structured     Use the structured-layout prompt (Sicepat, JNE, Lazada Express)
 *   minim_structure Use the minimal-structure prompt (J&T Express, Ninja Express)
 *
 * Note: kota_pelanggan resolution (brand-name matching against enum_brand) is
 * replicated here from ResiScanService so it works without a database connection.
 */
class TestGeminiVisionCommand extends Command
{
    /**
     * Confidence threshold — fields below this are flagged as LOW.
     */
    private const CONFIDENCE_THRESHOLD = 0.70;

    /**
     * The name and signature of the console command.
     */
    protected $signature = 'vision:test
                            {--image= : Path to the resi image (default: storage/app/testing/resi-samples/J&Tresi.png)}
                            {--strategy=auto : Extraction strategy: auto, structured, minim_structure}
                            {--json : Output raw structured JSON instead of a readable console table}
                            {--model= : Override the Gemini model from config (e.g. --model=gemini-3.1-flash-lite)}';

    /**
     * The console command description.
     */
    protected $description = 'Test Gemini Vision OCR accuracy on a sample resi image (no DB writes)';

    public function handle(): int
    {
        $imagePath = $this->resolveImagePath();
        $strategy = $this->option('strategy');
        $json = (bool) $this->option('json');

        // Validate strategy
        $validStrategies = ['auto', 'structured', 'minim_structure'];
        if (!in_array($strategy, $validStrategies, true)) {
            $this->error("Invalid strategy: {$strategy}");
            $this->line('Valid options: ' . implode(', ', $validStrategies));
            return Command::FAILURE;
        }

        // Validate image exists
        if (!file_exists($imagePath)) {
            $this->error("Image not found: {$imagePath}");
            return Command::FAILURE;
        }

        // Allow --model override to temporarily swap the config value.
        // The service reads config('services.gemini.model') at call time.
        // We restore it in the finally block below to keep the change isolated to this run.
        $modelOverride = $this->option('model');
        $originalModel = null;
        if ($modelOverride !== null && $modelOverride !== '') {
            $originalModel = config('services.gemini.model');
            config(['services.gemini.model' => $modelOverride]);
            $this->info("Using model override: {$modelOverride}");
        }

        try {
            $service = new GeminiVisionService();

            // ── PASS 1: Ekspedisi detection ────────────────────────────────────────
            try {
                $detection = $service->detectEkspedisi($imagePath);
            } catch (\Throwable $e) {
                $this->error('Detection failed: ' . $e->getMessage());
                return Command::FAILURE;
            }

            // Determine which extraction method to call
            $extractionStrategy = $strategy;
            if ($strategy === 'auto') {
                $extractionStrategy = $this->strategyForCourier(
                    $detection['detected_courier']
                );
            }

            // ── PASS 2: Field extraction ───────────────────────────────────────────
            try {
                $extraction = match ($extractionStrategy) {
                    'structured'     => $service->extractStructured($imagePath),
                    'minim_structure' => $service->extractMinimalStructure($imagePath),
                    default            => $service->extractMinimalStructure($imagePath),
                };
            } catch (\Throwable $e) {
                $this->error('Extraction failed: ' . $e->getMessage());
                return Command::FAILURE;
            }

            // ── kota_pelanggan resolution (replicated from ResiScanService) ─────────
            $kotaResult = $this->resolveKotaPelanggan(
                $extraction['nama_pengirim']['value'] ?? null,
                $extraction['kota_pengirim']['value'] ?? null,
                $extraction['nama_penerima']['value'] ?? null,
                $extraction['kota_penerima']['value'] ?? null,
            );

            // Build flat confidence_scores array
            $scores = $this->buildConfidenceScores($extraction);

            // ── JSON output ─────────────────────────────────────────────────────────
            $activeModel = $service->modelName();
            if ($json) {
                $this->outputJson($activeModel, $imagePath, $strategy, $extractionStrategy, $detection, $extraction, $scores, $kotaResult);
                return Command::SUCCESS;
            }

            // ── Readable console output ─────────────────────────────────────────────
            $this->outputReadable($activeModel, $imagePath, $strategy, $extractionStrategy, $detection, $extraction, $scores, $kotaResult);
            return Command::SUCCESS;
        } finally {
            // Always restore the original model config so the override is session-only.
            if ($originalModel !== null) {
                config(['services.gemini.model' => $originalModel]);
            }
        }
    }

    // ── Output formatters ─────────────────────────────────────────────────────

    private function outputReadable(
        string $modelName,
        string $imagePath,
        string $requestedStrategy,
        string $usedStrategy,
        array $detection,
        array $extraction,
        array $scores,
        array $kotaResult,
    ): void {
        $strategyLabel = $requestedStrategy === 'auto'
            ? "auto → {$usedStrategy}"
            : $requestedStrategy;

        $this->line('');
        $this->line('════════════════════════════════════════════════════════════');
        $this->line('  Gemini Vision Accuracy Test');
        $this->line('  Image:    ' . $imagePath);
        $this->line('  Model:    ' . $modelName);
        $this->line('  Strategy: ' . $strategyLabel);
        $this->line('════════════════════════════════════════════════════════════');

        // Detection
        $courier = $detection['detected_courier'];
        $dConf = $detection['confidence'];
        $dIcon = $dConf >= 0.7 ? '✓' : '⚠';
        $this->line('');
        $this->line("PASS 1 — EKSPRESI DETECTION");
        $this->line("  {$dIcon} Courier:    {$courier}  (confidence: " . number_format($dConf, 2) . ")");
        if (!empty($detection['reasoning'])) {
            $this->line("    Reason: \"{$detection['reasoning']}\"");
        }

        // Fields table
        $fields = [
            'nomor_resi'    => 'Nomor Resi',
            'jenis_shipping' => 'Jenis Shipping',
            'kode_transit'  => 'Kode Transit',
            'nama_pengirim' => 'Nama Pengirim',
            'kota_pengirim' => 'Kota Pengirim',
            'nama_penerima' => 'Nama Penerima',
            'kota_penerima' => 'Kota Penerima',
            'brand'         => 'Brand',
            'platform'      => 'Platform',
            'ekspedisi'     => 'Ekspedisi',
        ];

        $lowFields = [];
        $this->line('');
        $this->line('PASS 2 — FIELD EXTRACTION');
        $this->line(str_repeat('-', 78));
        $this->line(sprintf('  %-18s  %-35s  %-8s  %s', 'Field', 'Value', 'Conf.', 'Status'));
        $this->line(str_repeat('-', 78));

        foreach ($fields as $key => $label) {
            $data = $extraction[$key] ?? ['value' => null, 'confidence' => 0.0];
            $value = self::unwrapScalar($data['value'] ?? null);
            $conf = $scores[$key] ?? ($data['confidence'] ?? 0.0);

            $displayValue = $value !== null
                ? (is_scalar($value)
                    ? (mb_strlen((string) $value) > 34 ? mb_substr((string) $value, 0, 31) . '...' : $value)
                    : json_encode($value))
                : '(null)';

            $status = $conf >= self::CONFIDENCE_THRESHOLD ? 'OK' : 'LOW';
            if ($status === 'LOW') {
                $lowFields[] = $key;
            }

            $this->line(sprintf(
                '  %-18s  %-35s  %-8s  ',
                $label,
                $displayValue,
                number_format($conf, 2),
            ));
        }

        $this->line(str_repeat('-', 78));

        if (count($lowFields) > 0) {
            $this->warn('  LOW-CONFIDENCE FIELDS (< ' . self::CONFIDENCE_THRESHOLD . '): [' . implode(', ', $lowFields) . ']');
        } else {
            $this->info('  All fields above confidence threshold.');
        }

        // Raw OCR text
        $rawText = self::unwrapScalar($extraction['raw_text'] ?? null);
        $this->line('');
        $this->line('RAW OCR TEXT:');
        $this->line(str_repeat('-', 78));
        if ($rawText !== null && trim((string) $rawText) !== '') {
            $this->line('  ' . str_replace("\n", "\n  ", trim((string) $rawText)));
        } else {
            $this->line('  (no raw text returned)');
        }
        $this->line(str_repeat('-', 78));

        // Notes
        $notes = self::unwrapScalar($extraction['notes'] ?? null);
        if ($notes !== null && trim((string) $notes) !== '') {
            $this->line('');
            $this->line('NOTES: ' . $notes);
        }

        // kota_pelanggan resolution
        $this->line('');
        $this->line('KOTA PELANGGAN RESOLUTION (server-side):');
        $this->line(str_repeat('-', 78));
        $kota = $kotaResult['kota_pelanggan'];
        $side = $kotaResult['matched_side'];
        $brand = $kotaResult['matched_brand_name'];
        $brandNote = $brand ? " — matched brand: \"{$brand}\"" : '';

        $sideLabel = match ($side) {
            'sender_is_store'     => 'SENDER is store (brand matched on sender name) → kota_pelanggan = kota_penerima',
            'recipient_is_store'  => 'RECIPIENT is store (brand matched on recipient name) → kota_pelanggan = kota_pengirim',
            'worker_override'     => 'worker override applied',
            null                  => 'No brand match — ambiguous, kota_pelanggan = (null)',
            default               => $side,
        };

        $this->line("  kota_pelanggan: " . ($kota !== null ? $kota : '(null)') . "{$brandNote}");
        $this->line("  Matched side:   {$sideLabel}");

        $this->line('');
        $this->line('════════════════════════════════════════════════════════════');
        $this->line('  Done. 2 API call(s) made (detect + extract).');
        $this->line('  Run with --json for raw structured output.');
        $this->line('════════════════════════════════════════════════════════════');
        $this->line('');
    }

    private function outputJson(
        string $modelName,
        string $imagePath,
        string $requestedStrategy,
        string $usedStrategy,
        array $detection,
        array $extraction,
        array $scores,
        array $kotaResult,
    ): void {
        $lowFields = [];
        foreach ($scores as $field => $score) {
            if (is_numeric($score) && $score < self::CONFIDENCE_THRESHOLD) {
                $lowFields[] = $field;
            }
        }

        $output = [
            'model'            => $modelName,
            'image'            => $imagePath,
            'strategy_requested' => $requestedStrategy,
            'strategy_used'   => $usedStrategy,
            'detection'        => [
                'courier'    => $detection['detected_courier'],
                'confidence' => $detection['confidence'],
                'reasoning'  => $detection['reasoning'] ?? '',
            ],
            'extraction'       => [],
            'confidence_scores' => $scores,
            'raw_text'        => self::unwrapScalar($extraction['raw_text'] ?? null),
            'notes'           => self::unwrapScalar($extraction['notes'] ?? null),
            'flags'           => [
                'low_confidence_fields' => $lowFields,
            ],
            'kota_pelanggan'   => [
                'value'             => $kotaResult['kota_pelanggan'],
                'matched_side'      => $kotaResult['matched_side'],
                'matched_brand_name' => $kotaResult['matched_brand_name'],
            ],
        ];

        // Nest per-field values with confidence scores in extraction block
        $fieldKeys = [
            'nomor_resi', 'jenis_shipping', 'kode_transit',
            'nama_pengirim', 'kota_pengirim',
            'nama_penerima', 'kota_penerima',
            'brand', 'platform', 'ekspedisi',
        ];
        foreach ($fieldKeys as $key) {
            $data = $extraction[$key] ?? ['value' => null, 'confidence' => 0.0];
            $output['extraction'][$key] = [
                'value'      => $data['value'] ?? null,
                'confidence' => $scores[$key] ?? ($data['confidence'] ?? 0.0),
            ];
        }

        $this->line(json_encode($output, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
    }

    // ── Helpers ────────────────────────────────────────────────────────────────

    /**
     * Unwrap a value that may be a nested ['value' => X, 'confidence' => Y] structure
     * into a plain scalar. Also handles plain scalars and null.
     *
     * Handles cases where Gemini returns:
     *   - A plain string           → returned as-is
     *   - ['value' => string, ...] → returns the string
     *   - [['value' => s, ...], ...] → joins values with ", "
     *   - Any other array          → json_encodes it safely
     */
    private static function unwrapScalar(mixed $value): mixed
    {
        // Handle arrays that contain another ['value' => ...] layer (Gemini sometimes
        // nests the structured output under an extra array wrapper).
        while (is_array($value) && !array_key_exists('value', $value)) {
            // Flatten one level — take the first element or join all string values.
            if (count($value) === 1) {
                $value = reset($value);
            } else {
                // Multiple candidates — extract string values and join.
                $parts = [];
                foreach ($value as $item) {
                    if (is_array($item) && array_key_exists('value', $item)) {
                        $parts[] = (string) $item['value'];
                    } elseif (is_scalar($item)) {
                        $parts[] = (string) $item;
                    }
                }
                $value = $parts ? implode(', ', $parts) : json_encode($value);
            }
        }

        // Unwrap the final ['value' => X, 'confidence' => Y] wrapper.
        while (is_array($value) && array_key_exists('value', $value)) {
            $value = $value['value'];
        }

        return $value;
    }

    private function resolveImagePath(): string
    {
        $path = $this->option('image');

        if ($path !== null && $path !== '') {
            // Resolve relative paths from the project base directory (where artisan lives)
            if (!str_starts_with($path, '/') && !preg_match('/^[A-Za-z]:/', $path)) {
                $path = base_path($path);
            }
            return $path;
        }

        // Default path
        $default = storage_path('app/testing/resi-samples/J&Tresi.png');
        if (file_exists($default)) {
            return $default;
        }

        return $default;
    }

    private function strategyForCourier(string $courier): string
    {
        $structuredCouriers = ['Sicepat', 'SiCepat', 'JNE', 'Lazada Express'];
        $minimStructureCouriers = ['J&T Express', 'J&T Cargo', 'Ninja Express', 'unknown'];

        if (in_array($courier, $structuredCouriers, true)) {
            return 'structured';
        }

        if (in_array($courier, $minimStructureCouriers, true)) {
            return 'minim_structure';
        }

        // Unknown courier — fall back to minim_structure (most forgiving)
        return 'minim_structure';
    }

    private function buildConfidenceScores(array $extraction): array
    {
        $fields = [
            'jenis_shipping', 'kode_transit', 'nomor_resi',
            'nama_pengirim', 'kota_pengirim',
            'nama_penerima', 'kota_penerima',
            'brand', 'platform', 'ekspedisi',
        ];

        $scores = [];
        foreach ($fields as $field) {
            $scores[$field] = $extraction[$field]['confidence'] ?? 0.0;
        }

        return $scores;
    }

    /**
     * Replicate ResiScanService::resolveKotaPelanggan() logic.
     * Matches sender/recipient names against enum_brand to determine which side
     * is the customer, then returns the city on the opposite side.
     *
     * @return array{kota_pelanggan: string|null, matched_side: string|null, matched_brand_name: string|null}
     */
    private function resolveKotaPelanggan(
        ?string $namaPengirim,
        ?string $kotaPengirim,
        ?string $namaPenerima,
        ?string $kotaPenerima,
    ): array {
        // Try matching sender name against enum_brand
        $brandPengirim = $this->fuzzyMatchBrand($namaPengirim);
        if ($brandPengirim !== null) {
            return [
                'kota_pelanggan'    => $kotaPenerima,
                'matched_side'      => 'sender_is_store',
                'matched_brand_name' => $brandPengirim,
            ];
        }

        // Try matching recipient name against enum_brand
        $brandPenerima = $this->fuzzyMatchBrand($namaPenerima);
        if ($brandPenerima !== null) {
            return [
                'kota_pelanggan'    => $kotaPengirim,
                'matched_side'      => 'recipient_is_store',
                'matched_brand_name' => $brandPenerima,
            ];
        }

        return [
            'kota_pelanggan'    => null,
            'matched_side'      => null,
            'matched_brand_name' => null,
        ];
    }

    /**
     * Fuzzy-match a name against enum_brand.nama.
     * Strategy: exact → case-insensitive → slug/partial.
     * Returns the matched brand name string, or null.
     */
    private function fuzzyMatchBrand(?string $name): ?string
    {
        if (!$name || trim($name) === '') {
            return null;
        }

        $normalized = trim($name);

        try {
            // Step 1: Exact match
            $record = EnumBrand::where('nama', $normalized)->first();
            if ($record) {
                return $record->nama;
            }

            // Step 2: Case-insensitive match
            $record = EnumBrand::whereRaw('UPPER(nama) = ?', [strtoupper($normalized)])->first();
            if ($record) {
                return $record->nama;
            }

            // Step 3: Slug partial match
            $inputSlug = Str::slug($normalized);

            $record = EnumBrand::where('slug', 'like', '%' . $inputSlug . '%')->first();
            if ($record) {
                return $record->nama;
            }

            // Reverse: brand's slug is contained within the input
            $allBrands = EnumBrand::all();
            foreach ($allBrands as $brand) {
                if (str_contains(Str::slug($normalized), $brand->slug) && strlen($inputSlug) >= 3) {
                    return $brand->nama;
                }
            }
        } catch (\Throwable) {
            // DB not available — skip brand matching
        }

        return null;
    }
}
