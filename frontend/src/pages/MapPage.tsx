import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Navigation, ChevronUp, Locate } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useLang } from '@/lib/LangContext';

interface BinData {
  id: string;
  name: string;
  address: string;
  distance: string;
  walkTime: string;
  types: { label: string; color: string }[];
  rating: number;
  status: 'available' | 'uncertain' | 'reported';
  lat: number;
  lng: number;
}

const DEFAULT_LAT = 12.9716;
const DEFAULT_LNG = 77.5946;

const FALLBACK_BINS: BinData[] = [
  { id: 'f1', name: 'Dry Waste Centre', address: 'Downtown District', distance: '1.2 km', walkTime: '15 min', types: [{ label: 'Plastic', color: 'bg-blue-500' }, { label: 'Paper', color: 'bg-emerald-500' }], rating: 4.2, status: 'available', lat: 12.9352, lng: 77.6245 },
  { id: 'f2', name: 'Community Recycling Hub', address: 'Tech Park Area', distance: '2.4 km', walkTime: '28 min', types: [{ label: 'Glass', color: 'bg-emerald-500' }, { label: 'Metal', color: 'bg-orange-500' }], rating: 3.8, status: 'available', lat: 12.9082, lng: 77.6476 },
  { id: 'f3', name: 'Green Earth Collection', address: 'Central Avenue', distance: '3.1 km', walkTime: '35 min', types: [{ label: 'Metal', color: 'bg-orange-500' }], rating: 4.5, status: 'uncertain', lat: 12.9784, lng: 77.6408 },
  { id: 'f4', name: 'Saahas Zero Waste', address: 'Westside Community', distance: '4.8 km', walkTime: '55 min', types: [{ label: 'Plastic', color: 'bg-blue-500' }, { label: 'Organic', color: 'bg-lime-500' }], rating: 4.8, status: 'available', lat: 12.9719, lng: 77.5346 },
];

const statusColors: Record<string, string> = { available: 'bg-emerald-500', uncertain: 'bg-amber-500', reported: 'bg-red-500' };
const statusDotColors: Record<string, string> = { available: '#10b981', uncertain: '#f59e0b', reported: '#ef4444' };

// Map filter key → translation key
const FILTER_KEYS = [
  { id: 'All', key: 'allFilter' },
  { id: 'Plastic', key: 'plastic' },
  { id: 'Glass', key: 'glass' },
  { id: 'Metal', key: 'metal' },
  { id: 'Organic', key: 'organic' },
];

export default function MapPage() {
  const { t } = useLang();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  const [activeFilter, setActiveFilter] = useState('All');
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [selectedBin, setSelectedBin] = useState<BinData | null>(null);
  const [bins, setBins] = useState<BinData[]>(FALLBACK_BINS);
  const [gpsStatus, setGpsStatus] = useState('');
  const [toast, setToast] = useState('');
  const [navModal, setNavModal] = useState<BinData | null>(null);

  // Set GPS status using translation
  useEffect(() => { setGpsStatus(t('usingBengaluru')); }, []);

  const openNavigation = (lat: number, lng: number) => {
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=walking`, '_blank');
    setNavModal(null);
    setSelectedBin(null);
    setToast('🗺️ Directions opened! Click the SwachhScan tab above to return.');
    setTimeout(() => setToast(''), 6000);
  };

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;
    (container as any)._leaflet_id = undefined;

    const map = L.map(container, {
      center: [DEFAULT_LAT, DEFAULT_LNG],
      zoom: 13,
      zoomControl: false,
    });
    mapInstanceRef.current = map;

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap &copy; CARTO',
    }).addTo(map);

    L.circleMarker([DEFAULT_LAT, DEFAULT_LNG], {
      radius: 9, fillColor: '#3b82f6', color: 'white', weight: 3, fillOpacity: 1,
    }).addTo(map).bindPopup('📍 You are here');

    FALLBACK_BINS.forEach(bin => {
      L.circleMarker([bin.lat, bin.lng], {
        radius: 10,
        fillColor: statusDotColors[bin.status] || '#10b981',
        color: 'white', weight: 2, fillOpacity: 0.9,
      }).addTo(map).bindPopup(`<b>${bin.name}</b><br>${bin.address}`);
    });

    // Try real GPS
    if (navigator.geolocation) {
      const geoId = navigator.geolocation.watchPosition(
        pos => {
          const { latitude: lat, longitude: lng } = pos.coords;
          map.setView([lat, lng], 14);
          setGpsStatus(t('gpsUpdated'));
          fetch(`http://localhost:8000/api/v1/bins?lat=${lat}&lng=${lng}`)
            .then(r => r.json())
            .then(d => { if (d.bins?.length) setBins(d.bins); })
            .catch(() => {});
        },
        () => setGpsStatus(t('usingBengaluru')),
        { timeout: 8000, maximumAge: 60000 }
      );
      return () => { navigator.geolocation.clearWatch(geoId); map.remove(); };
    }

    return () => { map.remove(); };
  }, []);

  const filteredBins = activeFilter === 'All'
    ? bins
    : bins.filter(b => b.types.some(type => type.label === activeFilter));

  return (
    <div className="relative w-full" style={{ height: 'calc(100vh - 64px)' }}>

      {/* Toast notification */}
      {toast && (
        <motion.div
          className="absolute top-16 left-4 right-4 z-[900] px-4 py-3 rounded-2xl bg-primary text-primary-foreground text-xs font-semibold text-center shadow-xl"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
        >
          {toast}
        </motion.div>
      )}
      <div
        ref={mapContainerRef}
        className="absolute inset-0 z-0"
        style={{ background: '#1a1a1a', height: '100%', width: '100%' }}
      />

      {/* GPS Status Badge */}
      <div className="absolute top-4 left-4 z-[500] px-3 py-1.5 rounded-full bg-black/80 backdrop-blur border border-white/10 text-xs font-medium text-white pointer-events-none">
        {gpsStatus}
      </div>

      {/* Relocate button */}
      <motion.button
        className="absolute top-4 right-4 z-[500] w-10 h-10 rounded-full bg-black/80 backdrop-blur border border-white/10 flex items-center justify-center"
        whileTap={{ scale: 0.9 }}
        onClick={() => {
          if (navigator.geolocation && mapInstanceRef.current) {
            navigator.geolocation.getCurrentPosition(p => {
              mapInstanceRef.current?.flyTo([p.coords.latitude, p.coords.longitude], 14);
              setGpsStatus(t('gpsUpdated'));
            });
          }
        }}
      >
        <Locate className="w-4 h-4 text-primary" />
      </motion.button>

      {/* Slide-up Drawer — stops above bottom nav (64px) */}
      <motion.div
        className="absolute bottom-16 left-0 right-0 bg-card border-t border-border rounded-t-3xl z-[600] overflow-hidden"
        animate={{ height: drawerOpen ? '55%' : '56px' }}
        transition={{ type: 'spring', damping: 25 }}
      >
        {/* Handle */}
        <button className="w-full flex justify-center pt-3 pb-2" onClick={() => setDrawerOpen(v => !v)}>
          <motion.div animate={{ rotate: drawerOpen ? 180 : 0 }}>
            <ChevronUp className="w-5 h-5 text-muted-foreground" />
          </motion.div>
        </button>

        {/* Filter pills — fully translated */}
        <div className="flex gap-2 px-4 pb-2 overflow-x-auto scrollbar-hide">
          {FILTER_KEYS.map(f => (
            <button
              key={f.id}
              onClick={() => setActiveFilter(f.id)}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                activeFilter === f.id ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
              }`}
            >
              {t(f.key)}
            </button>
          ))}
        </div>

        {/* Bin list */}
        <div className="px-4 space-y-3 overflow-y-auto pb-24" style={{ maxHeight: 'calc(100% - 88px)' }}>
          {filteredBins.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center pt-6">{t('noBinsFilter')}</p>
          ) : (
            filteredBins.map((bin, i) => (
              <motion.div
                key={bin.id}
                className="waste-card p-3 cursor-pointer"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                onClick={() => setSelectedBin(bin)}
                whileTap={{ scale: 0.98 }}
              >
                <div className="flex items-start gap-2">
                  <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 mt-1.5 ${statusColors[bin.status]}`} />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate">{bin.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{bin.address}</p>
                    <div className="flex gap-1 mt-1 flex-wrap">
                      {bin.types.map(type => (
                        <span key={type.label} className={`px-2 py-0.5 rounded-full text-[10px] text-white font-medium ${type.color}`}>
                          {/* Translate the type label */}
                          {t(type.label.toLowerCase()) || type.label}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-xs font-mono text-muted-foreground">{bin.distance}</p>
                    <p className="text-[10px] text-muted-foreground">{bin.walkTime}</p>
                  </div>
                </div>
                <motion.button
                  className="mt-2 w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold"
                  whileTap={{ scale: 0.95 }}
                  onClick={e => {
                    e.stopPropagation();
                    setNavModal(bin);
                    setDrawerOpen(false);
                  }}
                >
                  <Navigation className="w-3.5 h-3.5" /> {t('navigateGoogleMaps')}
                </motion.button>
              </motion.div>
            ))
          )}
        </div>
      </motion.div>

      {/* Bin Detail Modal */}
      <AnimatePresence>
        {selectedBin && (
          <motion.div
            className="fixed inset-0 z-[700] flex items-end justify-center bg-black/60 backdrop-blur-sm"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setSelectedBin(null)}
          >
            <motion.div
              className="w-full max-w-md bg-card rounded-t-3xl p-6 space-y-4 border-t border-border"
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25 }}
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center gap-3">
                <div className={`w-3 h-3 rounded-full ${statusColors[selectedBin.status]}`} />
                <h3 className="text-lg font-display font-bold">{selectedBin.name}</h3>
              </div>
              <p className="text-sm text-muted-foreground">{selectedBin.address}</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="waste-card p-3 text-center">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{t('distanceLabel')}</p>
                  <p className="text-base font-bold mt-1">{selectedBin.distance}</p>
                </div>
                <div className="waste-card p-3 text-center">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{t('walkTimeLabel')}</p>
                  <p className="text-base font-bold mt-1">{selectedBin.walkTime}</p>
                </div>
              </div>
              <div className="flex gap-2 flex-wrap">
                {selectedBin.types.map(type => (
                  <span key={type.label} className={`px-3 py-1 rounded-full text-white text-xs font-semibold ${type.color}`}>
                    {t(type.label.toLowerCase()) || type.label}
                  </span>
                ))}
              </div>
              <motion.button
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-primary text-primary-foreground font-display font-semibold"
                whileTap={{ scale: 0.97 }}
                onClick={() => { setNavModal(selectedBin); setSelectedBin(null); }}
              >
                <Navigation className="w-4 h-4" /> {t('openInMaps')}
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===== PRE-NAVIGATION MODAL ===== */}
      <AnimatePresence>
        {navModal && (
          <motion.div
            className="fixed inset-0 z-[850] flex items-center justify-center bg-black/70 backdrop-blur-md px-6"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          >
            <motion.div
              className="w-full max-w-sm bg-card rounded-3xl p-6 space-y-5 border border-border shadow-2xl"
              initial={{ scale: 0.88, y: 30 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.88, y: 30 }}
              transition={{ type: 'spring', damping: 22 }}
            >
              {/* Icon */}
              <div className="flex flex-col items-center gap-2 text-center">
                <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center text-3xl">
                  🗺️
                </div>
                <h2 className="text-lg font-display font-bold">Navigate to Bin</h2>
                <p className="text-sm font-semibold text-primary">{navModal.name}</p>
                <p className="text-xs text-muted-foreground">{navModal.address}</p>
              </div>

              {/* How to return info */}
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 space-y-2">
                <p className="text-xs font-bold text-amber-400 uppercase tracking-wider">⚠️ How to come back</p>
                <p className="text-sm text-foreground leading-relaxed">
                  Google Maps will open in a <strong>new browser tab</strong>.
                </p>
                <div className="flex items-center gap-2 bg-muted rounded-xl px-3 py-2">
                  <span className="text-lg">☝️</span>
                  <p className="text-xs text-muted-foreground">
                    Look at the top of your browser and click the tab that says <strong className="text-foreground">"SwachhScan"</strong> to return to this app.
                  </p>
                </div>
              </div>

              {/* Distance info */}
              <div className="flex gap-3">
                <div className="flex-1 bg-muted rounded-xl p-3 text-center">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Distance</p>
                  <p className="text-sm font-bold mt-0.5">{navModal.distance}</p>
                </div>
                <div className="flex-1 bg-muted rounded-xl p-3 text-center">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Walk Time</p>
                  <p className="text-sm font-bold mt-0.5">{navModal.walkTime}</p>
                </div>
              </div>

              {/* Buttons */}
              <div className="flex flex-col gap-2">
                <motion.button
                  className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-primary text-primary-foreground font-display font-semibold text-sm"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => openNavigation(navModal.lat, navModal.lng)}
                >
                  <Navigation className="w-4 h-4" /> Open in Google Maps
                </motion.button>
                <motion.button
                  className="w-full py-3 rounded-xl border border-border text-sm text-muted-foreground font-medium"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setNavModal(null)}
                >
                  Cancel
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
