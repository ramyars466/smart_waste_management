import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, X, Loader2, CheckCircle2, Trash2, ScanBarcode, Package, Info, RefreshCw } from 'lucide-react';
import { useLang } from '@/lib/LangContext';

// ─── Bin advice logic ───────────────────────────────────────────────────────
interface BinAdvice {
  binEmoji: string; binName: string; instruction: string; why: string; borderColor: string;
}
function getBinAdvice(packaging: string, categories: string, recycling: string): BinAdvice {
  const combined = `${packaging} ${categories} ${recycling}`.toLowerCase();
  if (combined.includes('glass'))
    return { binEmoji: '🟢', binName: 'Green Bin (Glass)', instruction: 'Rinse and remove the cap. Place in the Green glass recycling bin.', why: 'Glass is 100% infinitely recyclable.', borderColor: '#10b981' };
  if (combined.match(/alumin|aluminum|steel|metal|tin|can/))
    return { binEmoji: '⚪', binName: 'Blue Bin (Metal/Cans)', instruction: 'Rinse and crush the can. Place in the Blue mixed recycling bin.', why: 'Metals are infinitely recyclable and very valuable.', borderColor: '#94a3b8' };
  if (combined.match(/cardboard|carton/))
    return { binEmoji: '🟫', binName: 'Blue Bin (Cardboard)', instruction: 'Flatten the box. If clean and dry, place in the Blue dry-waste bin.', why: 'Cardboard can be recycled 5–7 times.', borderColor: '#92400e' };
  if (combined.match(/paper|papier/))
    return { binEmoji: '🟡', binName: 'Blue Bin (Paper)', instruction: 'Keep dry and grease-free. Place in the Blue dry-waste bin.', why: 'Clean paper is recyclable; grease ruins the batch.', borderColor: '#f59e0b' };
  if (combined.match(/biodegradable|compostable|organic/))
    return { binEmoji: '🟩', binName: 'Brown Bin (Compost)', instruction: 'Place in the Brown or Green organic waste bin.', why: 'Biodegradable materials should never landfill.', borderColor: '#65a30d' };
  if (combined.match(/plastic|pet|hdpe|polypropylene|polyethylene|pp|ps|pvc/))
    return { binEmoji: '🔵', binName: 'Blue Bin (Plastic)', instruction: 'Rinse, remove cap, flatten. Place in the Blue dry-waste bin.', why: '#1 PET and #2 HDPE plastics are most widely recycled globally.', borderColor: '#3b82f6' };
  if (combined.match(/tetra|laminated|multilayer|aseptic/))
    return { binEmoji: '🟠', binName: 'General Waste / Check Local Rules', instruction: 'Multilayer packaging is hard to recycle. Check local drop-off rules.', why: 'Requires specialised facilities not available everywhere.', borderColor: '#f97316' };
  if (combined.match(/food|snack|biscuit|chocolate|beverage|drink|juice/))
    return { binEmoji: '🔵', binName: 'Blue Bin (Dry Waste)', instruction: 'Empty and clean the packet. Flatten if possible. Place in Blue dry-waste bin.', why: 'Food packaging is generally classified as dry waste after cleaning.', borderColor: '#3b82f6' };
  return { binEmoji: '⚫', binName: 'Black Bin (General Waste)', instruction: 'If packaging type is unclear, use the Black general waste bin to avoid contaminating recycling.', why: 'When in doubt, general waste prevents recycling contamination.', borderColor: '#4b5563' };
}

interface ProductResult {
  name: string; brand: string; grade: string; gradeColor: string;
  packaging: string; dropOff: string; categories: string; barcode: string;
  quantity: string; imageUrl: string; ingredients: string; origins: string;
  binAdvice: BinAdvice;
}
function gradeColor(g: string) {
  if (['A', 'A+'].includes(g)) return '#10b981';
  if (g === 'B') return '#84cc16';
  if (g === 'C') return '#f59e0b';
  if (['D', 'E'].includes(g)) return '#ef4444';
  return '#6b7280';
}

// ─── Direct OpenFoodFacts lookup (bypasses backend for speed) ────────────────
async function fetchFromOpenFoodFacts(barcode: string): Promise<ProductResult | null> {
  try {
    // Try world DB first, then IN-specific
    const urls = [
      `https://world.openfoodfacts.org/api/v0/product/${barcode}.json`,
      `https://in.openfoodfacts.org/api/v0/product/${barcode}.json`,
    ];
    for (const url of urls) {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'SwachhScan/1.0 (wastescanner@example.com)' },
        signal: AbortSignal.timeout(8000), // 8s timeout
      });
      if (!res.ok) continue;
      const data = await res.json();
      if (data.status === 1 && data.product) {
        const p = data.product;
        const packaging = p.packaging || p.packaging_tags?.join(', ') || '';
        const categories = p.categories || p.categories_tags?.slice(0, 4).join(', ') || '';
        const recycling = p.packaging_text_en || p.packaging_text || p.recycling_instructions_to_recycle_en || '';
        const g = (p.ecoscore_grade || 'N/A').toUpperCase();
        return {
          name: p.product_name_en || p.product_name || p.abbreviated_product_name || 'Unknown Product',
          brand: p.brands || p.brand_owner || 'Unknown Brand',
          grade: g, gradeColor: gradeColor(g),
          packaging, dropOff: recycling, categories, barcode,
          quantity: p.quantity || p.net_weight || '',
          imageUrl: p.image_front_small_url || p.image_url || '',
          ingredients: p.ingredients_text_en || p.ingredients_text || '',
          origins: p.origins || p.countries || '',
          binAdvice: getBinAdvice(packaging, categories, recycling),
        };
      }
    }
  } catch {}
  return null;
}

// ─── Main Component ──────────────────────────────────────────────────────────
export default function BarcodePage() {
  const { t } = useLang();
  const [mode, setMode] = useState<'idle' | 'camera' | 'manual'>('idle');
  const [result, setResult] = useState<ProductResult | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [error, setError] = useState('');
  const [detectedCode, setDetectedCode] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [cameraStatus, setCameraStatus] = useState('');
  const [scanFlash, setScanFlash] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const activeRef = useRef(false);
  const detectorRef = useRef<any>(null); // reuse single detector instance

  useEffect(() => () => stopCamera(), []);

  const stopCamera = useCallback(() => {
    activeRef.current = false;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
    detectorRef.current = null;
    setMode('idle');
  }, []);

  // Build BarcodeDetector ONCE and reuse across all frames
  const getDetector = useCallback(async () => {
    if (detectorRef.current) return detectorRef.current;
    if ('BarcodeDetector' in window) {
      try {
        detectorRef.current = new (window as any).BarcodeDetector({
          formats: ['ean_13', 'ean_8', 'qr_code', 'code_128', 'code_39', 'upc_a', 'upc_e'],
        });
        return detectorRef.current;
      } catch {}
    }
    return null;
  }, []);

  const runBarcodeLoop = useCallback(async () => {
    const detector = await getDetector();

    if (!detector) {
      // ZXing fallback — initialize once
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        const reader = new BrowserMultiFormatReader();
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d')!;

        const tick = async () => {
          if (!activeRef.current || !videoRef.current) return;
          const v = videoRef.current;
          if (v.readyState >= 2 && v.videoWidth > 0) {
            canvas.width = v.videoWidth; canvas.height = v.videoHeight;
            ctx.drawImage(v, 0, 0);
            try {
              const res = await reader.decodeFromCanvas(canvas);
              if (res && activeRef.current) { handleDetected(res.getText()); return; }
            } catch {} // no barcode in this frame — normal
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch {
        setError('Barcode detection not supported. Please use manual entry below.');
        stopCamera();
      }
      return;
    }

    // Native BarcodeDetector — ultra fast, reuse same instance
    const tick = async () => {
      if (!activeRef.current || !videoRef.current) return;
      const v = videoRef.current;
      if (v.readyState >= 2 && v.videoWidth > 0) {
        try {
          const barcodes = await detector.detect(v);
          if (barcodes?.length > 0 && activeRef.current) {
            handleDetected(barcodes[0].rawValue);
            return;
          }
        } catch {}
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [getDetector, stopCamera]);

  const handleDetected = (code: string) => {
    setScanFlash(true);
    setTimeout(() => setScanFlash(false), 400);
    stopCamera();
    setDetectedCode(code);
    lookupBarcode(code);
  };

  const startCamera = async () => {
    setError(''); setResult(null); setDetectedCode('');
    activeRef.current = true;
    setCameraStatus('Opening camera…');
    setMode('camera');
    try {
      // Use lower resolution for FASTER barcode detection
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30 },
        },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current!.play();
          setCameraStatus('🎯 Point at a barcode — scanning automatically');
          runBarcodeLoop();
        };
      }
    } catch (e: any) {
      stopCamera();
      setError(e?.message?.includes('denied')
        ? 'Camera permission denied. Tap the camera icon in the address bar to allow.'
        : `Camera error: ${e?.message}. Use manual entry below.`);
    }
  };

  const lookupBarcode = async (barcode: string) => {
    setLookupLoading(true); setResult(null); setError('');

    // 1️⃣ Try direct OpenFoodFacts (fastest - no backend needed)
    const direct = await fetchFromOpenFoodFacts(barcode);
    if (direct) { setResult(direct); setLookupLoading(false); return; }

    // 2️⃣ Fallback to our backend (which also calls OpenFoodFacts)
    try {
      const res = await fetch(`http://localhost:8000/api/v1/barcode/${barcode}`, {
        signal: AbortSignal.timeout(10000),
      });
      const data = await res.json();
      if (data.success) {
        const p = data.packaging || '', c = data.categories || '', r = data.recycling_instructions || '';
        setResult({
          name: data.product_name || 'Unknown Product',
          brand: data.brands || 'Unknown Brand',
          grade: data.ecoscore_grade || 'N/A',
          gradeColor: gradeColor(data.ecoscore_grade || ''),
          packaging: p, dropOff: r, categories: c, barcode,
          quantity: '', imageUrl: '', ingredients: '', origins: '',
          binAdvice: getBinAdvice(p, c, r),
        });
        setLookupLoading(false); return;
      }
    } catch {}

    // 3️⃣ Indian product not in OpenFoodFacts — provide generic advice based on barcode prefix
    const prefix = barcode.substring(0, 3);
    const isIndian = ['890'].includes(prefix); // 890 = India GS1 prefix
    if (isIndian) {
      setResult({
        name: `Indian Product (${barcode})`,
        brand: 'Brand not found in database',
        grade: 'N/A', gradeColor: '#6b7280',
        packaging: 'plastic', dropOff: '', categories: 'food',
        barcode, quantity: '', imageUrl: '', ingredients: '', origins: 'India',
        binAdvice: getBinAdvice('plastic', 'food', ''),
      });
      setError('⚠️ This product is not in the OpenFoodFacts global database yet. Showing generic advice based on barcode prefix 890 (India). You can contribute by adding it at openfoodfacts.org');
    } else {
      setError(`Product barcode ${barcode} not found in any database. Check if the barcode was scanned correctly, or try manual entry.`);
    }
    setLookupLoading(false);
  };

  const handleManual = () => {
    const code = manualInput.trim();
    if (!code) return;
    setDetectedCode(code); setManualInput(''); setMode('idle');
    lookupBarcode(code);
  };

  return (
    <div className="px-4 pb-24 pt-2 space-y-4 max-w-md mx-auto">
      <div>
        <h1 className="text-xl font-display font-bold">{t('barcode')}</h1>
        <p className="text-xs text-muted-foreground mt-0.5">Scan any product barcode for real packaging & recycling info.</p>
      </div>

      {/* Error */}
      {error && (
        <motion.div className="flex items-start gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <span className="flex-1 leading-relaxed">{error}</span>
          <button onClick={() => setError('')}><X className="w-3.5 h-3.5 flex-shrink-0" /></button>
        </motion.div>
      )}

      {/* Camera viewfinder */}
      <AnimatePresence>
        {mode === 'camera' && (
          <motion.div
            className="relative w-full rounded-2xl overflow-hidden bg-black border border-border"
            style={{ aspectRatio: '4/3' }}
            initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
          >
            <video ref={videoRef} muted playsInline className="w-full h-full object-cover" />

            {/* Scan flash */}
            {scanFlash && <div className="absolute inset-0 bg-primary/30 z-20 pointer-events-none" />}

            {/* Overlay */}
            <div className="absolute inset-0 pointer-events-none">
              <div className="absolute inset-0 bg-black/40" />
              <div className="absolute inset-0 flex items-center justify-center">
                {/* Wider box for EAN-13 barcodes */}
                <div className="relative w-72 h-24" style={{ boxShadow: '0 0 0 9999px rgba(0,0,0,0.50)' }}>
                  {/* Scanning line */}
                  <motion.div
                    className="absolute left-0 right-0 h-0.5 bg-primary z-10"
                    style={{ boxShadow: '0 0 10px 3px hsl(var(--primary)/0.9)' }}
                    initial={{ top: '0%' }} animate={{ top: '100%' }}
                    transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
                  />
                  {/* Corners */}
                  <div className="absolute top-0 left-0 w-8 h-8 border-t-[3px] border-l-[3px] border-primary rounded-tl-lg" />
                  <div className="absolute top-0 right-0 w-8 h-8 border-t-[3px] border-r-[3px] border-primary rounded-tr-lg" />
                  <div className="absolute bottom-0 left-0 w-8 h-8 border-b-[3px] border-l-[3px] border-primary rounded-bl-lg" />
                  <div className="absolute bottom-0 right-0 w-8 h-8 border-b-[3px] border-r-[3px] border-primary rounded-br-lg" />
                </div>
              </div>
            </div>

            <div className="absolute bottom-0 inset-x-0 bg-black/80 py-2 px-3 text-center z-20">
              <p className="text-xs text-white font-medium">{cameraStatus}</p>
              <p className="text-[10px] text-white/50">Hold steady — keep barcode inside the box</p>
            </div>
            <button onClick={stopCamera} className="absolute top-3 right-3 z-30 w-8 h-8 bg-black/70 rounded-full flex items-center justify-center border border-white/20">
              <X className="w-4 h-4 text-white" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Loading state */}
      {lookupLoading && (
        <motion.div className="flex flex-col items-center gap-3 py-10" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <Loader2 className="w-10 h-10 text-primary animate-spin" />
          <p className="text-sm text-muted-foreground text-center">
            Looking up <span className="font-mono text-primary font-bold">{detectedCode}</span>
          </p>
          <p className="text-xs text-muted-foreground">Checking OpenFoodFacts global database…</p>
        </motion.div>
      )}

      {/* Buttons */}
      {mode !== 'camera' && !lookupLoading && !result && (
        <div className="flex flex-col gap-3">
          <motion.button onClick={startCamera} className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl bg-primary text-primary-foreground font-display font-semibold text-base" whileTap={{ scale: 0.96 }}>
            <Camera className="w-5 h-5" /> {t('openCameraBarcode')}
          </motion.button>
          <div className="flex items-center gap-3"><div className="flex-1 h-px bg-border" /><span className="text-xs text-muted-foreground">{t('orTypeManually')}</span><div className="flex-1 h-px bg-border" /></div>
          <div className="flex gap-2">
            <input
              type="number" inputMode="numeric"
              value={manualInput}
              onChange={e => setManualInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleManual()}
              className="flex-1 px-4 py-3 bg-muted border border-border rounded-xl text-foreground font-mono text-sm outline-none focus:border-primary"
              placeholder="e.g. 8904304780939"
              autoFocus
            />
            <motion.button onClick={handleManual} disabled={!manualInput.trim()} className="px-5 rounded-xl bg-card border border-border disabled:opacity-50" whileTap={{ scale: 0.95 }}>
              <ScanBarcode className="w-4 h-4" />
            </motion.button>
          </div>
          <p className="text-[10px] text-muted-foreground text-center">
            Try: <button onClick={() => setManualInput('3017620422003')} className="text-primary underline">3017620422003</button> (Nutella) ·{' '}
            <button onClick={() => setManualInput('5000159407236')} className="text-primary underline">5000159407236</button> (Cadbury)
          </p>
        </div>
      )}

      {/* Result */}
      <AnimatePresence>
        {result && !lookupLoading && (
          <motion.div className="space-y-4" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-medium">
              <CheckCircle2 className="w-4 h-4" />
              Product found · <span className="font-mono">{result.barcode}</span>
            </div>

            {/* Product card */}
            <div className="waste-card space-y-3">
              <div className="flex items-start gap-3">
                {result.imageUrl && (
                  <img src={result.imageUrl} alt={result.name} className="w-16 h-16 object-contain rounded-lg border border-border flex-shrink-0 bg-white p-1" />
                )}
                <div className="flex-1 min-w-0">
                  <h2 className="text-lg font-display font-bold leading-snug">{result.name}</h2>
                  <p className="text-xs text-muted-foreground">{result.brand}</p>
                  {result.quantity && <p className="text-xs text-primary mt-0.5 font-mono">{result.quantity}</p>}
                  {result.categories && (
                    <p className="text-[10px] text-muted-foreground mt-1 line-clamp-2">
                      {result.categories.split(',').slice(0, 4).join(' · ')}
                    </p>
                  )}
                  {result.origins && <p className="text-[10px] text-muted-foreground">🌍 {result.origins}</p>}
                </div>
                <div
                  className="w-14 h-14 rounded-xl flex flex-col items-center justify-center text-white shadow-lg flex-shrink-0"
                  style={{ background: result.gradeColor, boxShadow: `0 0 20px ${result.gradeColor}60` }}
                >
                  <span className="text-xl font-bold">{result.grade}</span>
                  <span className="text-[8px] opacity-80">ECO</span>
                </div>
              </div>
              <p className="text-[10px] text-muted-foreground border-t border-border pt-2">🌿 A = Most eco-friendly · E = Least eco-friendly</p>
            </div>

            {/* Bin recommendation */}
            <motion.div
              className="waste-card space-y-3 border-l-4"
              style={{ borderColor: result.binAdvice.borderColor }}
              initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 }}
            >
              <div className="flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-primary" />
                <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">🗑️ Which Bin?</h3>
              </div>
              <div className="flex items-start gap-3">
                <span className="text-4xl">{result.binAdvice.binEmoji}</span>
                <div>
                  <p className="font-bold text-base" style={{ color: result.binAdvice.borderColor }}>{result.binAdvice.binName}</p>
                  <p className="text-sm text-foreground mt-1 leading-relaxed">{result.binAdvice.instruction}</p>
                </div>
              </div>
              <div className="bg-muted/50 rounded-lg p-2.5">
                <p className="text-[11px] text-muted-foreground leading-relaxed">💡 <strong>Why:</strong> {result.binAdvice.why}</p>
              </div>
            </motion.div>

            {/* Packaging info */}
            {result.packaging && (
              <div className="waste-card space-y-1.5">
                <div className="flex items-center gap-1.5"><Package className="w-3.5 h-3.5 text-muted-foreground" /><h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Packaging Material</h3></div>
                <p className="text-sm leading-relaxed">{result.packaging}</p>
              </div>
            )}

            {/* Ingredients (short) */}
            {result.ingredients && (
              <div className="waste-card space-y-1.5">
                <div className="flex items-center gap-1.5"><Info className="w-3.5 h-3.5 text-muted-foreground" /><h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Ingredients (summary)</h3></div>
                <p className="text-xs leading-relaxed text-muted-foreground line-clamp-3">{result.ingredients}</p>
              </div>
            )}

            {/* Recycling notes */}
            {result.dropOff && result.dropOff !== result.packaging && (
              <div className="waste-card space-y-1.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">📋 Manufacturer Instructions</h3>
                <p className="text-sm leading-relaxed">{result.dropOff}</p>
              </div>
            )}

            <motion.button
              onClick={() => { setResult(null); setDetectedCode(''); setError(''); }}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-border text-muted-foreground text-sm font-medium"
              whileTap={{ scale: 0.96 }}
            >
              <RefreshCw className="w-4 h-4" /> {t('scanAnotherProduct')}
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
