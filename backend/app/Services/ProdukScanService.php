<?php

namespace App\Services;

use App\Models\DataProduk;
use App\Models\MasterProduk;
use App\Models\PaketRetur;
use Illuminate\Support\Facades\DB;

/**
 * ProdukScanService - Business logic for Tahap 2 (barcode scan + produk matching).
 *
 * Handles:
 *   - Barcode lookup against master_produk
 *   - Adding product lines to a paket_retur
 *   - Editing/removing lines
 *   - Summary computation
 *   - Finalizing Tahap 2
 *
 * @see context.md Section 3 - Tahap 2 steps 1-5
 * @see context.md Section 7 - Barcode decoding is client-side (ZXing/html5-qrcode)
 */
class ProdukScanService
{
    /**
     * Lookup a barcode against master_produk.
     * Returns match details or a "not found" response (NOT an error).
     *
     * @param string $barcode
     * @return array{success: bool, found: bool, ...}
     */
    public function lookupBarcode(string $barcode): array
    {
        $produk = MasterProduk::with('brand')
            ->active()
            ->byBarcode($barcode)
            ->first();

        if ($produk) {
            return [
                'success' => true,
                'found' => true,
                'master_produk_id' => $produk->id,
                'barcode' => $produk->barcode,
                'nama_produk' => $produk->nama_produk,
                'brand' => [
                    'id' => $produk->brand->id,
                    'nama' => $produk->brand->nama,
                ],
                'harga_satuan' => (float) $produk->harga_satuan,
                'satuan' => $produk->satuan,
            ];
        }

        return [
            'success' => true,
            'found' => false,
            'barcode' => $barcode,
            'message' => 'Barcode tidak ditemukan dalam master produk.',
        ];
    }

    /**
     * Search master products by partial name match.
     * Used for worker mobile product autocomplete.
     *
     * @param string $query Partial product name to search
     * @param int $limit Maximum results (default 15)
     * @return array{success: bool, results: array}
     */
    public function searchProduk(string $query, int $limit = 15): array
    {
        if (mb_strlen(trim($query)) < 2) {
            return [
                'success' => true,
                'results' => [],
            ];
        }

        $results = MasterProduk::with('brand')
            ->active()
            ->where('nama_produk', 'like', '%' . $query . '%')
            ->limit($limit)
            ->get()
            ->map(fn($p) => [
                'id' => $p->id,
                'nama_produk' => $p->nama_produk,
                'barcode' => $p->barcode,
                'brand' => $p->brand ? [
                    'id' => $p->brand->id,
                    'nama' => $p->brand->nama,
                ] : null,
                'harga_satuan' => (float) $p->harga_satuan,
                'satuan' => $p->satuan,
            ])
            ->toArray();

        return [
            'success' => true,
            'results' => $results,
        ];
    }

    /**
     * Check if a paket_retur is eligible for Tahap 2 operations.
     * Must have Tahap 1 completed (or be in progress).
     *
     * @param string $paketId
     * @return array{success: bool, paket?: PaketRetur, message?: string}
     */
    public function checkPaketForTahap2(string $paketId): array
    {
        $paket = PaketRetur::with('dataResi')->find($paketId);

        if (!$paket) {
            return [
                'success' => false,
                'message' => 'Paket tidak ditemukan.',
            ];
        }

        // Tahap 2 blocked if package is still in draft (no resi data at all)
        if ($paket->status === PaketRetur::STATUS_DRAFT) {
            return [
                'success' => false,
                'message' => 'Tahap 1 belum dimulai. Harap selesaikan scan resi terlebih dahulu.',
            ];
        }

        return [
            'success' => true,
            'paket' => $paket,
        ];
    }

    /**
     * Check if a paket_retur is locked (Tahap 2 already completed).
     *
     * @param PaketRetur $paket
     * @return array{success: bool, message?: string}
     */
    public function checkLocked(PaketRetur $paket): array
    {
        if ($paket->status === PaketRetur::STATUS_TAHAP2_COMPLETED) {
            return [
                'success' => false,
                'locked' => true,
                'message' => 'Tahap 2 sudah diselesaikan. Data tidak dapat diubah lagi.',
            ];
        }

        return ['success' => true];
    }

    /**
     * Add a product line to a paket_retur.
     *
     * @param string $paketId
     * @param array $data Validated data (from TambahProdukRequest)
     * @param int|null $workerId Optional worker doing Tahap 2
     * @param bool $correctionMode Skip lock guard when true (correction session)
     * @return array{success: bool, ...}
     */
    public function tambahProduk(string $paketId, array $data, ?int $workerId = null, bool $correctionMode = false): array
    {
        // Check paket exists and Tahap 1 is done
        $check = $this->checkPaketForTahap2($paketId);
        if (!$check['success']) {
            return $check;
        }

        /** @var PaketRetur $paket */
        $paket = $check['paket'];

        // Skip lock guard when entering via correction mode
        if (!$correctionMode) {
            $lockCheck = $this->checkLocked($paket);
            if (!$lockCheck['success']) {
                return $lockCheck;
            }
        }

        return DB::transaction(function () use ($paket, $data, $workerId) {
            $isManualInput = false;
            $masterProdukId = null;
            $namaProdukSnapshot = null;
            $barcodeSnapshot = null;
            $brandSnapshot = null;
            $hargaSatuanSnapshot = 0;

            if (!empty($data['master_produk_id'])) {
                // Barcode-matched path
                $masterProduk = MasterProduk::with('brand')->findOrFail($data['master_produk_id']);
                $masterProdukId = $masterProduk->id;
                $namaProdukSnapshot = $masterProduk->nama_produk;
                $barcodeSnapshot = $masterProduk->barcode;
                $brandSnapshot = $masterProduk->brand?->nama;
                $hargaSatuanSnapshot = $masterProduk->harga_satuan;
                $isManualInput = false;
            } else {
                // Manual input path
                $isManualInput = true;
                $namaProdukSnapshot = $data['nama_produk'];
                $barcodeSnapshot = $data['barcode_manual'] ?? null;
                $brandSnapshot = $data['brand_manual'] ?? null;
                $hargaSatuanSnapshot = (float) $data['harga_satuan'];
            }

            $line = DataProduk::create([
                'paket_retur_id' => $paket->id,
                'master_produk_id' => $masterProdukId,
                'is_manual_input' => $isManualInput,
                'nama_produk_snapshot' => $namaProdukSnapshot,
                'barcode_snapshot' => $barcodeSnapshot,
                'brand_snapshot' => $brandSnapshot,
                'qty' => $data['qty'],
                'harga_satuan_snapshot' => $hargaSatuanSnapshot,
                'catatan' => $data['catatan'] ?? null,
                // kerugian_per_baris auto-computed by DataProduk::booted() hook
            ]);

            // Update worker assignments if workerId provided
            // worker_id is the primary field for continuous single-worker flow
            // worker_tahap2_id is kept for backward compatibility
            if ($workerId) {
                if ($paket->worker_id !== $workerId) {
                    $paket->worker_id = $workerId;
                }
                if ($paket->worker_tahap2_id !== $workerId) {
                    $paket->worker_tahap2_id = $workerId;
                }
                $paket->save();
            }

            // Recompute totals on paket_retur
            $paket->recomputeTotals();

            return [
                'success' => true,
                'data_produk_id' => $line->id,
                'paket_retur_id' => $paket->id,
                'line' => $this->formatLine($line),
            ];
        });
    }

    /**
     * Edit an existing product line.
     *
     * @param string $paketId
     * @param int $dataProdukId
     * @param array $data Validated data (from EditProdukRequest)
     * @param bool $correctionMode Skip lock guard when true (correction session)
     * @return array{success: bool, ...}
     */
    public function editProduk(string $paketId, int $dataProdukId, array $data, bool $correctionMode = false): array
    {
        // Check paket exists
        $check = $this->checkPaketForTahap2($paketId);
        if (!$check['success']) {
            return $check;
        }

        /** @var PaketRetur $paket */
        $paket = $check['paket'];

        // Skip lock guard when entering via correction mode
        if (!$correctionMode) {
            $lockCheck = $this->checkLocked($paket);
            if (!$lockCheck['success']) {
                return $lockCheck;
            }
        }

        // Find the line
        $line = DataProduk::where('paket_retur_id', $paket->id)
            ->where('id', $dataProdukId)
            ->first();

        if (!$line) {
            return [
                'success' => false,
                'message' => 'Item produk tidak ditemukan.',
            ];
        }

        return DB::transaction(function () use ($paket, $line, $data) {
            // Update product if switching
            if (!empty($data['master_produk_id'])) {
                $masterProduk = MasterProduk::with('brand')->findOrFail($data['master_produk_id']);
                $line->master_produk_id = $masterProduk->id;
                $line->is_manual_input = false;
                $line->nama_produk_snapshot = $masterProduk->nama_produk;
                $line->barcode_snapshot = $masterProduk->barcode;
                $line->brand_snapshot = $masterProduk->brand?->nama;
                $line->harga_satuan_snapshot = $masterProduk->harga_satuan;
            } elseif (!empty($data['nama_produk']) || !empty($data['harga_satuan'])) {
                // Manual input
                $line->is_manual_input = true;
                $line->master_produk_id = null;
                if (!empty($data['nama_produk'])) {
                    $line->nama_produk_snapshot = $data['nama_produk'];
                }
                if (!empty($data['barcode_manual'])) {
                    $line->barcode_snapshot = $data['barcode_manual'];
                }
                if (!empty($data['brand_manual'])) {
                    $line->brand_snapshot = $data['brand_manual'];
                }
                if (!empty($data['harga_satuan'])) {
                    $line->harga_satuan_snapshot = (float) $data['harga_satuan'];
                }
            }

            // Update common fields
            if (!empty($data['qty'])) {
                $line->qty = $data['qty'];
            }
            if (array_key_exists('catatan', $data)) {
                $line->catatan = $data['catatan'];
            }

            // kerugian_per_baris auto-computed by DataProduk::booted() hook
            $line->save();

            // Recompute totals
            $paket->recomputeTotals();

            return [
                'success' => true,
                'data_produk_id' => $line->id,
                'paket_retur_id' => $paket->id,
                'line' => $this->formatLine($line),
            ];
        });
    }

    /**
     * Delete a product line from a paket_retur.
     *
     * @param string $paketId
     * @param int $dataProdukId
     * @param bool $correctionMode Skip lock guard when true (correction session)
     * @return array{success: bool, ...}
     */
    public function hapusProduk(string $paketId, int $dataProdukId, bool $correctionMode = false): array
    {
        // Check paket exists
        $check = $this->checkPaketForTahap2($paketId);
        if (!$check['success']) {
            return $check;
        }

        /** @var PaketRetur $paket */
        $paket = $check['paket'];

        // Skip lock guard when entering via correction mode
        if (!$correctionMode) {
            $lockCheck = $this->checkLocked($paket);
            if (!$lockCheck['success']) {
                return $lockCheck;
            }
        }

        $line = DataProduk::where('paket_retur_id', $paket->id)
            ->where('id', $dataProdukId)
            ->first();

        if (!$line) {
            return [
                'success' => false,
                'message' => 'Item produk tidak ditemukan.',
            ];
        }

        return DB::transaction(function () use ($paket, $line) {
            $line->delete();

            // Recompute totals
            $paket->recomputeTotals();

            return [
                'success' => true,
                'paket_retur_id' => $paket->id,
                'message' => 'Item produk berhasil dihapus.',
            ];
        });
    }

    /**
     * Get summary of all product lines + total kerugian for a paket.
     *
     * @param string $paketId
     * @return array{success: bool, ...}
     */
    public function getRingkasan(string $paketId): array
    {
        $check = $this->checkPaketForTahap2($paketId);
        if (!$check['success']) {
            return $check;
        }

        /** @var PaketRetur $paket */
        $paket = $check['paket'];

        $lines = $paket->dataProduk()
            ->orderBy('id')
            ->get()
            ->map(fn($line) => $this->formatLine($line))
            ->values();

        $isLocked = $paket->status === PaketRetur::STATUS_TAHAP2_COMPLETED;
        $tahap1Selesai = $paket->status !== PaketRetur::STATUS_DRAFT;

        return [
            'success' => true,
            'paket_retur_id' => $paket->id,
            'status' => $paket->status,
            'tahap1_selesai' => $tahap1Selesai,
            'tahap2_selesai' => $isLocked,
            'locked' => $isLocked,
            'total_lines' => $lines->count(),
            'total_kerugian_produk' => (float) $paket->total_kerugian_produk,
            'total_kerugian' => (float) ($paket->total_kerugian ?? $paket->total_kerugian_produk ?? 0),
            'lines' => $lines->toArray(),
        ];
    }

    /**
     * Finalize Tahap 2: lock the record, update status.
     *
     * @param string $paketId
     * @param int|null $workerId
     * @return array{success: bool, ...}
     */
    public function finalizeTahap2(string $paketId, ?int $workerId = null): array
    {
        // Check paket exists
        $check = $this->checkPaketForTahap2($paketId);
        if (!$check['success']) {
            return $check;
        }

        /** @var PaketRetur $paket */
        $paket = $check['paket'];

        // Check not already locked
        $lockCheck = $this->checkLocked($paket);
        if (!$lockCheck['success']) {
            return $lockCheck;
        }

        // Require at least one product line
        if ($paket->dataProduk()->count() === 0) {
            return [
                'success' => false,
                'message' => 'Belum ada produk yang ditambahkan. Tambahkan minimal satu produk sebelum menyelesaikan Tahap 2.',
            ];
        }

        return DB::transaction(function () use ($paket, $workerId) {
            $paket->status = PaketRetur::STATUS_TAHAP2_COMPLETED;
            $paket->tahap2_completed_at = now();

            // Update worker assignments if workerId provided
            // worker_id is the primary field for continuous single-worker flow
            // worker_tahap2_id is kept for backward compatibility
            if ($workerId) {
                $paket->worker_id = $workerId;
                $paket->worker_tahap2_id = $workerId;
            }

            // Final recompute
            $paket->recomputeTotals();
            $paket->save();

            return [
                'success' => true,
                'message' => 'Tahap 2 berhasil diselesaikan.',
                'paket_retur_id' => $paket->id,
                'status' => $paket->status,
                'total_kerugian' => (float) $paket->total_kerugian,
            ];
        });
    }

    /**
     * Format a DataProduk line for API response.
     *
     * @param DataProduk $line
     * @return array
     */
    private function formatLine(DataProduk $line): array
    {
        return [
            'id' => $line->id,
            'master_produk_id' => $line->master_produk_id,
            'is_manual_input' => $line->is_manual_input,
            'nama_produk_snapshot' => $line->nama_produk_snapshot,
            'barcode_snapshot' => $line->barcode_snapshot,
            'brand_snapshot' => $line->brand_snapshot,
            'qty' => $line->qty,
            'harga_satuan_snapshot' => (float) $line->harga_satuan_snapshot,
            'kerugian_per_baris' => (float) $line->kerugian_per_baris,
            'catatan' => $line->catatan,
            'created_at' => $line->created_at?->toIso8601String(),
        ];
    }
}
