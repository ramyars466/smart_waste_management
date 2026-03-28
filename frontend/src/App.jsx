import React, { useState, useEffect } from 'react';
import { 
  Camera, Upload, AlertTriangle, ShieldAlert, Cpu, 
  WifiOff, Barcode, CheckCircle2, Zap 
} from 'lucide-react';

function App() {
  const [analyzing, setAnalyzing] = useState(false);
  const [barcode, setBarcode] = useState('');
  
  // Mock bounding boxes for YOLOv8 Multi-Object Detection
  const detections = [
    { id: 1, class: 'Plastic Bottle', conf: 0.94, color: '#3b82f6', x: 20, y: 30, w: 25, h: 40, type: 'recyclable' },
    { id: 2, class: 'Banana Peel', conf: 0.88, color: '#10b981', x: 55, y: 60, w: 20, h: 20, type: 'organic' },
    { id: 3, class: 'Li-ion Battery', conf: 0.98, color: '#ef4444', x: 70, y: 20, w: 15, h: 10, type: 'hazard', alert: true },
  ];

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <div className="glass-panel sidebar">
        <div className="logo-area">
          <Cpu color="#10b981" size={28} />
          <span>WasteNexus AI</span>
        </div>
        
        <div style={{ marginTop: '3rem', flex: 1 }}>
          <div className="metric-row">
            <span style={{ color: 'var(--text-muted)' }}>Status</span>
            <span className="status-badge"><CheckCircle2 size={16} /> Online</span>
          </div>
          <div className="metric-row">
            <span style={{ color: 'var(--text-muted)' }}>Edge AI</span>
            <span className="status-badge offline"><WifiOff size={16} /> TFLite Ready</span>
          </div>
          <div className="metric-row" style={{ marginTop: '1rem' }}>
            <span style={{ color: 'var(--text-muted)' }}>Latency</span>
            <span style={{ fontWeight: 600, color: 'var(--accent-green)' }}>84ms</span>
          </div>
        </div>

        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          City Analytics Module: <strong>Active</strong><br/>
          Gamified Rewards: <strong>v2.0 Beta</strong>
        </div>
      </div>

      {/* Main Camera / Detector View */}
      <div className="main-content">
        <div className="header glass-panel">
          <h3>Live Detection Feed</h3>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <button className="scan-btn" style={{ padding: '0.5rem 1rem', width: 'auto', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Camera size={18} /> Use Camera
            </button>
            <button className="scan-btn" style={{ background: 'rgba(255,255,255,0.1)', color: 'white', border: '1px solid var(--panel-border)', padding: '0.5rem 1rem', width: 'auto', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Upload size={18} /> Upload Image
            </button>
          </div>
        </div>

        <div className="glass-panel camera-container">
          {/* Mock Image Gradient to simulate a dark bag of waste */}
          <div style={{ width: '100%', height: '100%', background: 'linear-gradient(45deg, #1e293b, #334155)', position: 'absolute' }} />
          
          <div style={{ position: 'absolute', zIndex: 5, color: 'rgba(255,255,255,0.3)', fontWeight: 600, fontSize: '1.5rem', letterSpacing: '4px' }}>
             YOLOv8 MULTI-OBJECT DETECTOR 
          </div>

          {/* Bound Boxes rendering */}
          {detections.map(det => (
            <div key={det.id} className="yolo-box" style={{ 
              left: `${det.x}%`, top: `${det.y}%`, width: `${det.w}%`, height: `${det.h}%`,
              borderColor: det.color,
              boxShadow: det.alert ? '0 0 20px rgba(239,68,68,0.5)' : 'none'
            }}>
              <div className="yolo-label" style={{ background: det.color }}>
                {det.class} {(det.conf * 100).toFixed(0)}%
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right Intelligence Panel */}
      <div className="right-panel">
        
        {/* IQ Assessment */}
        <div className="glass-panel" style={{ padding: '1.2rem' }}>
          <h4 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <Zap size={18} color="var(--accent-blue)" /> Pre-Processing (Quality)
          </h4>
          
          <div className="metric-row">
            <span>Brightness</span>
            <span style={{ color: 'var(--accent-green)' }}>Good (142)</span>
          </div>
          <div className="metric-bar-bg"><div className="metric-bar-fill" style={{ width: '75%', background: 'var(--accent-green)' }} /></div>
          
          <div className="metric-row" style={{ marginTop: '0.8rem' }}>
            <span>Blur (Laplacian)</span>
            <span style={{ color: 'var(--accent-green)' }}>Sharp (410)</span>
          </div>
          <div className="metric-bar-bg"><div className="metric-bar-fill" style={{ width: '85%', background: 'var(--accent-green)' }} /></div>
        </div>

        {/* Alerts & Analysis */}
        <div className="glass-panel" style={{ padding: '1.2rem', flex: 1 }}>
          <h4 style={{ marginBottom: '1rem' }}>Smart Analysis Results</h4>
          
          <div className="analysis-card hazard pulse">
            <div className="card-title" style={{ color: 'var(--accent-red)' }}>
              <ShieldAlert size={18} /> HAZARDOUS MATERIAL
            </div>
            <div className="card-desc">
              <strong>Li-ion Battery detected.</strong> Fire risk. Do not place in general waste. Show map to nearest E-waste facility?
            </div>
          </div>

          <div className="analysis-card contamination">
            <div className="card-title" style={{ color: 'var(--accent-orange)' }}>
              <AlertTriangle size={18} /> CONTAMINATION WARNING
            </div>
            <div className="card-desc">
              Plastic Bottle appears to have residual liquid/oil. Please rinse before recycling to avoid ruining the batch.
            </div>
          </div>

          <div className="analysis-card">
            <div className="card-title" style={{ color: 'var(--accent-blue)' }}>
              <Barcode size={18} /> COMPOSITE LOOKUP
            </div>
            <div className="card-desc">
              Scan barcode for complex packaging (e.g. Tetra Pak).
              <input 
                type="text" 
                className="barcode-input" 
                placeholder="Scan or enter barcode..."
                value={barcode}
                onChange={e => setBarcode(e.target.value)}
              />
              <button className="scan-btn">Lookup Material Data</button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

export default App;
