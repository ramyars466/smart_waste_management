import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, Zap, AlertTriangle, X, Image as ImageIcon } from 'lucide-react';
import ScanHistory from '@/components/wastewise/ScanHistory';
import ScanResultCard from '@/components/wastewise/ScanResultCard';
import { useLang } from '@/lib/LangContext';
import { useNetworkStatus } from '@/lib/network';
import { db } from '@/lib/db';
import { toast } from 'sonner';
import { initEdgeAI, predictLocal, mapImageNetToWasteCategory } from '@/lib/edgeAI';

// No mock data — all results come from the real backend

interface ScanResult {
  label: string;
  type: 'recyclable'|'hazardous'|'general'|'ewaste'|'organic';
  confidence: number;
  instruction: string;
  binColor: string;
  allClasses: { name: string; value: number }[];
}

export default function ScanPage() {
  const { t } = useLang();
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [hazardousWarning, setHazardousWarning] = useState(false);
  const [pendingResult, setPendingResult] = useState<ScanResult | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const isOnline = useNetworkStatus();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Init edge AI and clean up camera on unmount
  useEffect(() => {
    initEdgeAI();
    return () => stopCamera();
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsCameraOpen(false);
  };

  const dismissWarning = () => {
    setHazardousWarning(false);
    if (pendingResult) {
      setResult(pendingResult);
      setPendingResult(null);
    }
  };

  const openCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { facingMode: 'environment' } 
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setIsCameraOpen(true);
      setImagePreview(null);
      setResult(null);
      setHazardousWarning(false);
    } catch (err) {
      console.error(err);
      alert("Microphone/Camera permission denied or camera not found on this device.");
    }
  };

  const runEdgeInference = async (imgSrc: HTMLImageElement | HTMLVideoElement): Promise<boolean> => {
    try {
      const preds = await predictLocal(imgSrc);
      if (preds.length > 0 && preds[0].probability > 0.8) {
        // High confidence! Skip backend!
        const mapped = mapImageNetToWasteCategory(preds[0].className);
        
        let binColor = 'gray';
        if (mapped.category === 'recyclable') binColor = 'blue';
        else if (mapped.category === 'organic') binColor = 'brown';
        else if (mapped.category === 'hazardous') binColor = 'red';
        else if (mapped.category === 'ewaste') binColor = 'orange';

        const fakeResult: ScanResult = {
          label: mapped.label,
          type: mapped.category as any,
          confidence: Math.round(preds[0].probability * 100),
          instruction: mapped.advice,
          binColor,
          allClasses: preds.map(p => ({ name: p.className.split(',')[0], value: Math.round(p.probability * 100) }))
        };

        if (mapped.category === 'hazardous' || mapped.category === 'general') {
          setPendingResult(fakeResult);
          setHazardousWarning(true);
        } else {
          setResult(fakeResult);
        }
        
        setScanning(false);
        toast.success("Edge AI Prediction: Zero Latency!");
        return true;
      }
    } catch (e) {
      console.warn("Edge AI skipped:", e);
    }
    return false;
  };

  const captureFrame = async () => {
    if (!videoRef.current) return;
    setScanning(true);
    
    // Attempt local Edge AI first
    const isEdgeSuccess = await runEdgeInference(videoRef.current);
    
    const canvas = document.createElement("canvas");
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext("2d");
    if(!ctx) return;
    
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    
    canvas.toBlob(async (blob) => {
        if (!blob) return;
        stopCamera(); // Freeze frame
        
        const file = new File([blob], "webcam_snap.jpg", { type: "image/jpeg" });
        setImagePreview(URL.createObjectURL(file));

        if (isEdgeSuccess) return; // If local Edge AI handled it, do NOT send to backend

        const formData = new FormData();
        formData.append("image", file);
        const currentUser = JSON.parse(localStorage.getItem('swachhscan_user') || '{}');
        if (currentUser?.email) {
          formData.append("user_email", currentUser.email);
        }

        await sendToBackend(formData);
    }, 'image/jpeg');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    stopCamera();
    const url = URL.createObjectURL(file);
    setImagePreview(url);
    setResult(null);
    setHazardousWarning(false);
    setScanning(true);

    // Create an invisible Image element to run Edge AI
    const img = new Image();
    img.src = url;
    img.onload = async () => {
      const isEdgeSuccess = await runEdgeInference(img);
      if (isEdgeSuccess) return;

      const formData = new FormData();
      formData.append("image", file);
      const currentUser = JSON.parse(localStorage.getItem('swachhscan_user') || '{}');
      if (currentUser?.email) {
        formData.append("user_email", currentUser.email);
      }

      await sendToBackend(formData);
    };
  };

  const sendToBackend = async (formData: FormData) => {
    if (!isOnline) {
      const file = formData.get('image') as File;
      if (file) {
        await db.pendingScans.add({
          imageBlob: file,
          userEmail: formData.get('user_email') as string || 'anonymous',
          timestamp: Date.now()
        });
        setScanning(false);
        toast.info("Offline Mode: Scan saved locally. It will be analyzed automatically when you reconnect to the internet.");
      }
      return;
    }

    try {
      const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:8000";
      const response = await fetch(`${apiUrl}/api/v1/predict`, {
        method: "POST",
        body: formData,
      });
      const data = await response.json();
      setScanning(false);
      
      if (data.success && data.detections.length > 0) {
        const ai = data.detections[0];

        // Build all-classes array for confidence bars
        const allClasses = (data.detections || []).map((d: any) => ({
          name: d.class,
          value: Math.round(d.confidence * 100),
        }));

        // Determine bin color
        let binColor = 'gray';
        const cls = (ai.class || '').toLowerCase();
        if (cls === 'glass') binColor = 'green';
        else if (cls === 'metal') binColor = 'gray';
        else if (['plastic','paper','cardboard'].includes(cls)) binColor = 'blue';
        else if (cls === 'organic') binColor = 'brown';
        else if (cls === 'trash') binColor = 'red';

        const typeMap: Record<string, any> = {
          recyclable: 'recyclable', hazardous: 'hazardous', trash: 'general',
          organic: 'organic', ewaste: 'ewaste',
        };

        const picked: ScanResult = {
          label: ai.class,
          type: typeMap[ai.category] || 'general',
          confidence: Math.round(ai.confidence * 100),
          instruction: ai.advice,
          binColor,
          allClasses: allClasses.slice(0, 6),
        };

        if (ai.category === 'trash' || cls === 'trash') {
          setPendingResult(picked);
          setHazardousWarning(true);
        } else {
          setResult(picked);
        }
      } else {
        alert("AI Processing Failed: " + (data.error || "Unknown"));
      }
    } catch (err) {
      setScanning(false);
      console.error(err);
      alert("Failed to connect to Localhost PyTorch backend.");
    }
  };

  return (
    <div className="flex flex-col items-center gap-6 pb-24 px-4 pt-2">
      {!isOnline && (
        <div className="w-full max-w-sm bg-orange-500/10 border border-orange-500/30 text-orange-400 px-4 py-2 rounded-xl text-sm font-semibold flex items-center justify-center gap-2">
          <AlertTriangle className="w-4 h-4" />
          Offline Mode: Scans will be saved locally.
        </div>
      )}
      <AnimatePresence>
        {hazardousWarning && (
          <motion.div
            className="fixed inset-0 z-[9999] flex items-center justify-center"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          >
            <div className="absolute inset-0 bg-red-950/90 backdrop-blur-md" />
            <motion.div
              className="relative z-10 flex flex-col items-center gap-6 px-8 text-center"
              initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }}
            >
              <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ duration: 1, repeat: Infinity }}>
                <AlertTriangle className="w-20 h-20 text-red-400" />
              </motion.div>
              <h2 className="text-3xl font-display font-bold text-red-300">⚠️ CAUTION - UNKNOWN WASTE</h2>
              <p className="text-red-200/80 max-w-xs">
                The AI identified this item as general or hazardous trash. Handle with care. Do NOT place in recycling bins.
              </p>
              <motion.button onClick={dismissWarning} className="px-8 py-3 rounded-xl bg-red-500 text-white font-display font-semibold" whileTap={{ scale: 0.95 }}>
                I Understand — Show AI Data
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        className={`relative w-full max-w-sm aspect-square rounded-3xl border-2 overflow-hidden flex items-center justify-center ${
          scanning ? 'border-primary animate-pulse-mint' : 'border-dashed border-border'
        }`}
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
      >
        {/* Real Live Camera Feed */}
        <video 
           ref={videoRef} 
           autoPlay 
           playsInline 
           muted 
           className={`absolute inset-0 w-full h-full object-cover ${isCameraOpen ? 'block' : 'hidden'}`} 
        />

        {/* Static Image Preview */}
        {imagePreview && (
          <img src={imagePreview} alt="Uploaded waste" className="absolute inset-0 w-full h-full object-cover" />
        )}

        {/* Empty State */}
        {!imagePreview && !isCameraOpen && (
          <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent" />
        )}

        {scanning && (
          <>
            <motion.div
              className="absolute left-0 right-0 h-0.5 bg-primary/80 z-20"
              initial={{ top: '0%' }} animate={{ top: '100%' }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
              style={{ boxShadow: '0 0 20px 6px hsl(var(--accent))' }}
            />
            <div className="absolute inset-0 bg-primary/5 z-10" />
          </>
        )}

        <div className="absolute top-4 left-4 w-12 h-12 border-t-2 border-l-2 border-primary rounded-tl-lg z-20" />
        <div className="absolute top-4 right-4 w-12 h-12 border-t-2 border-r-2 border-primary rounded-tr-lg z-20" />
        <div className="absolute bottom-4 left-4 w-12 h-12 border-b-2 border-l-2 border-primary rounded-bl-lg z-20" />
        <div className="absolute bottom-4 right-4 w-12 h-12 border-b-2 border-r-2 border-primary rounded-br-lg z-20" />

        {!imagePreview && !scanning && !isCameraOpen && (
          <div className="flex flex-col items-center gap-3 z-10">
            <Camera className="w-12 h-12 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground text-center px-8">{t('pointCamera')}</p>
          </div>
        )}

        {scanning && (
          <div className="flex flex-col items-center justify-center absolute inset-0 bg-black/50 z-20">
            <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}>
              <Zap className="w-10 h-10 text-primary" />
            </motion.div>
            <p className="text-sm text-primary font-medium mt-2">{t('analyzingAI')}</p>
          </div>
        )}

        {(imagePreview || isCameraOpen) && !scanning && (
          <button
            onClick={() => { stopCamera(); setImagePreview(null); setResult(null); }}
            className="absolute top-2 right-2 z-30 w-8 h-8 rounded-full bg-black/60 flex items-center justify-center"
          >
            <X className="w-4 h-4 text-white" />
          </button>
        )}
      </motion.div>

      <div className="flex gap-3 w-full max-w-sm">
        {isCameraOpen ? (
           <motion.button
              onClick={captureFrame}
              disabled={scanning}
              className="flex-1 flex items-center justify-center gap-2 py-4 rounded-2xl bg-red-500 hover:bg-red-600 text-white font-display font-semibold text-base transition-all"
              whileTap={{ scale: 0.95 }}
           >
              <Camera className="w-5 h-5" />
              {t('snapPhoto')}
           </motion.button>
        ) : (
           <motion.button
              onClick={openCamera}
              className="flex-1 flex items-center justify-center gap-2 py-4 rounded-2xl bg-primary text-primary-foreground font-display font-semibold text-base transition-all"
              whileTap={{ scale: 0.95 }}
           >
              <Camera className="w-5 h-5" />
              {t('liveCamera')}
           </motion.button>
        )}
        
        <motion.button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center justify-center gap-2 px-5 rounded-2xl border border-border bg-card text-muted-foreground"
          whileTap={{ scale: 0.9 }}
        >
          <ImageIcon className="w-5 h-5" />
          <span className="text-xs font-medium">{t('uploadFile')}</span>
        </motion.button>
        <input ref={fileInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileUpload} />
      </div>

      <AnimatePresence>{result && <ScanResultCard {...result} />}</AnimatePresence>
      <ScanHistory />
    </div>
  );
}
