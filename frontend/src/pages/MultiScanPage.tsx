import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, Package, MapPin, ChevronDown, ChevronUp, Image } from 'lucide-react';

interface DetectedItem {
  id: number;
  label: string;
  type: string;
  confidence: number;
  color: string;
  borderColor: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export default function MultiScanPage() {
  const [hasImage, setHasImage] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [detected, setDetected] = useState(false);
  const [guideExpanded, setGuideExpanded] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  
  const [liveDetections, setLiveDetections] = useState<DetectedItem[]>([]);
  const [composition, setComposition] = useState<any[]>([]);
  const [separationSteps, setSeparationSteps] = useState<any[]>([]);

  const fileRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImagePreview(URL.createObjectURL(file));
    setHasImage(true);
    setAnalyzing(true);
    setDetected(false);
    
    const formData = new FormData();
    formData.append("image", file);
    const currentUser = JSON.parse(localStorage.getItem('swachhscan_user') || '{}');
    if (currentUser?.email) {
      formData.append("user_email", currentUser.email);
    }

    try {
      const res = await fetch("http://localhost:8000/api/v1/predict/multi", {
        method: "POST",
        body: formData
      });
      const data = await res.json();
      setAnalyzing(false);

      if (data.success && data.detections) {
        let detArr: DetectedItem[] = [];
        let stepsArr: any[] = [];
        let compMap: Record<string, number> = {};

        data.detections.forEach((ai: any, idx: number) => {
           let bdColor = '#10b981';
           let bgColor = 'bg-emerald-500';
           if(ai.category === 'trash') { bdColor = '#ef4444'; bgColor = 'bg-red-500'; }
           if(ai.class === 'Glass') { bdColor = '#3b82f6'; bgColor = 'bg-blue-500'; }
           
           detArr.push({
             id: idx,
             label: ai.class,
             type: ai.category.toUpperCase(),
             confidence: Math.round(ai.confidence * 100),
             color: bgColor,
             borderColor: bdColor,
             x: ai.box[0],
             y: ai.box[1],
             w: ai.box[2],
             h: ai.box[3]
           });

           stepsArr.push({
             step: idx + 1,
             text: ai.advice,
             type: ai.class
           });

           compMap[ai.class] = (compMap[ai.class] || 0) + 1;
        });

        // Calculate composition
        const total = data.detections.length;
        const compArr = Object.keys(compMap).map(k => ({
           type: k,
           pct: Math.round((compMap[k]/total)*100),
           color: k === 'Glass' ? '#3b82f6' : k === 'Trash' ? '#ef4444' : '#10b981'
        }));

        setLiveDetections(detArr);
        setSeparationSteps(stepsArr);
        setComposition(compArr);
        setDetected(true);
      } else {
        alert("YOLO Backend Failed: " + (data.error || "Unknown"));
      }
    } catch(err) {
      setAnalyzing(false);
      alert("Lost connection to YOLO/PyTorch Engine.");
    }
  };

  const handleDemo = () => {
    alert("Please upload a local file to test YOLOv8 Object Detection on your PC!");
  };

  // Donut chart Math
  const donutSize = 140;
  const donutR = 52;
  const donutCirc = 2 * Math.PI * donutR;
  
  return (
    <div className="px-4 pb-24 pt-2 space-y-5 max-w-lg mx-auto">
      <h1 className="text-xl font-display font-bold">Ultralytics Dual-AI Scan</h1>
      <p className="text-xs text-muted-foreground">Upload a photo. YOLOv8 will find every item, crop it, and MobileNetV2 will classify them simultaneously.</p>

      {!hasImage ? (
        <motion.div
          className="waste-card flex flex-col items-center gap-4 py-10 cursor-pointer"
          onClick={() => fileRef.current?.click()}
          whileTap={{ scale: 0.98 }}
          whileHover={{ scale: 1.01 }}
        >
          <Upload className="w-10 h-10 text-muted-foreground/40" />
          <p className="text-sm text-muted-foreground">Tap to run YOLOv8 Object Detection</p>
          <div className="flex gap-3">
            <motion.button
              onClick={(e) => { e.stopPropagation(); fileRef.current?.click(); }}
              className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold"
              whileTap={{ scale: 0.95 }}
            >
              <Image className="w-4 h-4 inline mr-1" /> Upload Image
            </motion.button>
          </div>
        </motion.div>
      ) : (
        <>
          <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-muted border border-border">
            {imagePreview ? (
              <img src={imagePreview} className="absolute inset-0 w-full h-full object-contain" alt="Mixed waste" />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-muted to-muted/50 flex items-center justify-center">
                <Package className="w-16 h-16 text-muted-foreground/20" />
              </div>
            )}

            {analyzing && (
              <motion.div
                className="absolute inset-0 bg-black/40 z-20 flex flex-col items-center justify-center text-white font-mono text-sm"
              >
                  <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity }} className="mb-2">⚙️</motion.div>
                  YOLOv8 NANO -&gt; PyTorch TFLITE
              </motion.div>
            )}

            {detected && liveDetections.map((d, i) => (
              <motion.div
                key={d.id}
                className="absolute z-10"
                style={{ left: `${d.x}%`, top: `${d.y}%`, width: `${d.w}%`, height: `${d.h}%` }}
                initial={{ opacity: 0, pathLength: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: i * 0.3 }}
              >
                <svg className="absolute inset-0 w-full h-full overflow-visible">
                  <motion.rect
                    x="0" y="0"
                    width="100%" height="100%"
                    rx="6"
                    fill="none"
                    stroke={d.borderColor}
                    strokeWidth="3"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.8, delay: i * 0.3 }}
                  />
                </svg>
                <motion.div
                  className="absolute -top-6 left-0 px-2 py-0.5 rounded text-[10px] font-mono font-bold text-white shadow-xl"
                  style={{ backgroundColor: d.borderColor }}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.3 + 0.5 }}
                >
                  {d.label} {(d.confidence).toFixed(0)}%
                </motion.div>
              </motion.div>
            ))}
          </div>

          {detected && (
            <AnimatePresence>
              <motion.div
                className="waste-card flex items-center gap-6"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <svg width={donutSize} height={donutSize} className="-rotate-90">
                  {composition.map(c => {
                    const segLen = (c.pct / 100) * donutCirc;
                    let donutOffset = 0;
                    const el = (
                      <circle
                        key={c.type}
                        cx={donutSize / 2} cy={donutSize / 2} r={donutR}
                        fill="none" stroke={c.color} strokeWidth={18}
                        strokeDasharray={`${segLen} ${donutCirc - segLen}`}
                        strokeDashoffset={-donutOffset}
                      />
                    );
                    donutOffset += segLen;
                    return el;
                  })}
                </svg>
                <div className="space-y-2">
                  {composition.map(c => (
                     <div key={c.type} className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: c.color }} />
                      <span className="text-xs font-medium">{c.type}</span>
                      <span className="text-xs font-mono text-muted-foreground">{c.pct}%</span>
                    </div>
                  ))}
                </div>
              </motion.div>

              <motion.div
                className="waste-card space-y-3"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
              >
                <button onClick={() => setGuideExpanded(!guideExpanded)} className="w-full flex items-center justify-between">
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Dynamic Segregation Output</h3>
                  {guideExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                </button>
                <AnimatePresence>
                  {guideExpanded && (
                    <motion.div
                      className="space-y-2"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                    >
                      {separationSteps.map((s, i) => (
                        <motion.div
                          key={s.step}
                          className="flex items-start gap-3 p-3 rounded-xl bg-muted/50"
                          initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.1 }}
                        >
                          <div className="w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold flex-shrink-0">
                            {s.step}
                          </div>
                          <div>
                            <p className="text-sm">{s.text}</p>
                            <span className="text-[10px] text-muted-foreground">{s.type}</span>
                          </div>
                        </motion.div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
              
              <motion.button onClick={() => fileRef.current?.click()} className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl border border-border bg-card text-muted-foreground font-display font-semibold">
                Reset & Scan Another
              </motion.button>
            </AnimatePresence>
          )}
        </>
      )}

      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleUpload} />
    </div>
  );
}
