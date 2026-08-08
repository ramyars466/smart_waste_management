import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MapContainer, TileLayer, Marker, Popup, CircleMarker } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { Globe, Activity, ShieldCheck, MapPin } from 'lucide-react';
import { toast } from 'sonner';

// Fix Leaflet default marker icon issue
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

interface LiveScan {
  id: string;
  lat: number;
  lng: number;
  class: string;
  category: string;
  timestamp: number;
}

export default function LiveMapPage() {
  const [liveScans, setLiveScans] = useState<LiveScan[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  
  // Ref for the audio sound effect when a scan arrives
  const pingSound = useRef(new Audio('https://cdn.freesound.org/previews/415/415083_5121236-lq.mp3'));

  useEffect(() => {
    // Generate some fake initial pins for aesthetic
    setLiveScans([
      { id: '1', lat: 40.7128, lng: -74.0060, class: 'Plastic Bottle', category: 'recyclable', timestamp: Date.now() },
      { id: '2', lat: 34.0522, lng: -118.2437, class: 'Apple Core', category: 'organic', timestamp: Date.now() },
      { id: '3', lat: 51.5074, lng: -0.1278, class: 'Batteries', category: 'hazardous', timestamp: Date.now() },
    ]);

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = import.meta.env.VITE_API_URL 
        ? import.meta.env.VITE_API_URL.replace('http://', '').replace('https://', '') 
        : 'localhost:8000';
    
    let ws: WebSocket;
    let retryInterval: NodeJS.Timeout;

    const connectWs = () => {
      ws = new WebSocket(`${protocol}//${host}/ws/live-scans`);
      
      ws.onopen = () => {
        setIsConnected(true);
        toast.success("Connected to Global Live Network");
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'NEW_SCAN') {
            // Generate a random lat/lng near the user or globally for visual effect
            // In a real app, this would come from the backend payload if users shared location
            const randomLat = (Math.random() * 180) - 90;
            const randomLng = (Math.random() * 360) - 180;
            
            const newScan: LiveScan = {
              id: Math.random().toString(),
              lat: randomLat,
              lng: randomLng,
              class: data.data.class,
              category: data.data.category,
              timestamp: data.timestamp
            };
            
            setLiveScans(prev => [newScan, ...prev].slice(0, 50));
            
            pingSound.current.volume = 0.2;
            pingSound.current.play().catch(e => console.log("Audio play blocked by browser interaction policy"));
            
            toast.info(`Global Activity: Someone just scanned ${data.data.class}!`);
          }
        } catch (e) {
          console.error("Failed to parse websocket message", e);
        }
      };

      ws.onclose = () => {
        setIsConnected(false);
        // Auto-reconnect
        retryInterval = setTimeout(connectWs, 3000);
      };
      
      ws.onerror = (e) => {
        console.error("WebSocket Error", e);
      }
    };

    connectWs();

    return () => {
      clearTimeout(retryInterval);
      if (ws) ws.close();
    };
  }, []);

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'recyclable': return '#3b82f6'; // blue
      case 'organic': return '#10b981'; // green
      case 'hazardous': return '#ef4444'; // red
      case 'ewaste': return '#f97316'; // orange
      default: return '#6b7280'; // gray
    }
  };

  return (
    <div className="flex flex-col h-[100dvh] bg-background">
      {/* Header Overlay */}
      <div className="absolute top-0 left-0 right-0 z-10 p-4 pt-6 bg-gradient-to-b from-background/90 to-transparent pointer-events-none">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-display font-bold flex items-center gap-2">
              <Globe className="w-8 h-8 text-primary" />
              Global Live
            </h1>
            <p className="text-sm text-muted-foreground mt-1 flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isConnected ? 'bg-green-400' : 'bg-red-400'}`}></span>
                <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></span>
              </span>
              {isConnected ? "Connected to Firehose" : "Reconnecting..."}
            </p>
          </div>
          
          <div className="bg-card/80 backdrop-blur-md border border-border px-4 py-2 rounded-2xl flex items-center gap-3">
             <Activity className="w-5 h-5 text-primary" />
             <div className="text-right">
                <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Total Live Scans</p>
                <p className="text-xl font-mono font-bold">{liveScans.length > 3 ? liveScans.length * 1234 : 'Loading...'}</p>
             </div>
          </div>
        </div>
      </div>

      {/* Full Map */}
      <div className="flex-1 w-full h-full relative z-0">
        <MapContainer 
          center={[20, 0]} 
          zoom={2} 
          scrollWheelZoom={true}
          style={{ height: '100%', width: '100%', background: '#09090b' }}
          className="z-0 grayscale contrast-125"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          />
          
          <AnimatePresence>
            {liveScans.map((scan) => (
              <CircleMarker 
                key={scan.id}
                center={[scan.lat, scan.lng]}
                radius={8}
                pathOptions={{ 
                    color: getCategoryColor(scan.category), 
                    fillColor: getCategoryColor(scan.category), 
                    fillOpacity: 0.6 
                }}
              >
                <Popup className="custom-popup">
                   <div className="font-display font-semibold flex items-center gap-2">
                       <ShieldCheck className="w-4 h-4 text-primary" />
                       {scan.class}
                   </div>
                   <div className="text-xs text-muted-foreground mt-1 capitalize">
                       Category: {scan.category}
                   </div>
                   <div className="text-[10px] text-muted-foreground mt-2">
                       {new Date(scan.timestamp).toLocaleTimeString()}
                   </div>
                </Popup>
              </CircleMarker>
            ))}
          </AnimatePresence>
        </MapContainer>
      </div>
    </div>
  );
}
