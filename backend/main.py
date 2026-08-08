from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Query, BackgroundTasks
from pydantic import BaseModel
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from fastapi.middleware.cors import CORSMiddleware
import sqlite3
import requests
import time
import io
import numpy as np
from PIL import Image
import requests
import socket
import os
import base64
import json
from dotenv import load_dotenv

import redis
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Query, BackgroundTasks, WebSocket, WebSocketDisconnect

# Load environment variables from .env file
load_dotenv()

app = FastAPI(title="SwachhScan API")

# Initialize Redis client (using public Upstash or local)
try:
    redis_client = redis.Redis(host='localhost', port=6379, db=0, decode_responses=True)
    # Test connection
    redis_client.ping()
    print("[OK] Connected to Redis Cache")
except Exception as e:
    print(f"[WARN] Failed to connect to Redis, running without cache: {e}")
    redis_client = None

# WebSocket Manager for Live Global Heatmap
class ConnectionManager:
    def __init__(self):
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except:
                pass

manager = ConnectionManager()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# INIT SQLite DB
def init_db():
    conn = sqlite3.connect('waste_nexus.db')
    c = conn.cursor()
    c.execute('''
        CREATE TABLE IF NOT EXISTS scans (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            class_name TEXT,
            confidence REAL,
            category TEXT,
            advice TEXT,
            user_email TEXT DEFAULT NULL
        )
    ''')
    
    try:
        c.execute("ALTER TABLE scans ADD COLUMN user_email TEXT DEFAULT NULL")
    except sqlite3.OperationalError:
        pass
        
    c.execute('''
        CREATE TABLE IF NOT EXISTS users (
            email TEXT PRIMARY KEY,
            name TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    conn.commit()
    conn.close()

init_db()

def log_scan_to_db(class_name, confidence, category, advice, user_email=None):
    try:
        conn = sqlite3.connect('waste_nexus.db')
        c = conn.cursor()
        c.execute('INSERT INTO scans (class_name, confidence, category, advice, user_email) VALUES (?, ?, ?, ?, ?)', 
                  (class_name, confidence, category, advice, user_email))
        conn.commit()
        conn.close()
    except Exception as e:
        print(f"DB Log Error: {e}")

# LOAD TFLITE
try:
    import tensorflow as tf
    interpreter = tf.lite.Interpreter(model_path="mobilenet_v2_float32.tflite")
    interpreter.allocate_tensors()
    input_details = interpreter.get_input_details()
    output_details = interpreter.get_output_details()
    MODEL_LOADED = True
    print("\n[OK] AI Edge Model Successfully Loaded!\n")
except Exception as e:
    MODEL_LOADED = False
    print(f"\n[FAILED] Failed to load edge model: {e}\n")

CLASS_NAMES = ['cardboard', 'glass', 'metal', 'paper', 'plastic', 'trash']

SEGREGATION_RULES = {
    'cardboard': {'category': 'recyclable', 'advice': 'Flatten boxes completely. Keep dry. Place in the Blue Paper/Cardboard bin.'},
    'glass': {'category': 'recyclable', 'advice': 'Rinse thoroughly and remove all plastic/metal caps. Place in the specialized Glass Caddy.'},
    'metal': {'category': 'recyclable', 'advice': 'Crush cans to save space. Remove paper labels if possible. Place in the Mixed Recycling bin.'},
    'paper': {'category': 'recyclable', 'advice': 'Keep completely dry and grease-free. Place in the Blue Paper/Cardboard bin.'},
    'plastic': {'category': 'recyclable', 'advice': 'Rinse out all liquids and food residue. Crush bottles and put caps back on. Place in Mixed Recycling.'},
    'trash': {'category': 'trash', 'advice': 'General non-recyclable or organic organic waste. Place in the Black General Waste bin.'}
}

def preprocess_image(image_bytes):
    img = Image.open(io.BytesIO(image_bytes)).convert('RGB')
    img = img.resize((224, 224))
    img_array = np.array(img, dtype=np.float32)

    img_array = img_array / 255.0
    mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
    std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
    img_array = (img_array - mean) / std
    
    img_array = np.expand_dims(img_array, axis=0) # [1, 224, 224, 3]
    return img_array

class UserLogin(BaseModel):
    email: str
    name: str

# SMTP Configuration
SMTP_SERVER = os.environ.get("SMTP_SERVER", "smtp.gmail.com")
SMTP_PORT = int(os.environ.get("SMTP_PORT", 587))
GMAIL_SENDER = os.environ.get("GMAIL_SENDER", "")
GMAIL_APP_PASSWORD = os.environ.get("GMAIL_APP_PASSWORD", "")

# Gemini Configuration
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")

def send_welcome_email(to_email: str, name: str):
    if not GMAIL_APP_PASSWORD:
        print(f"Skipping email to {to_email} (No GMAIL_APP_PASSWORD configured)")
        return
        
    try:
        msg = MIMEMultipart()
        msg['From'] = GMAIL_SENDER
        msg['To'] = to_email
        msg['Subject'] = "Welcome to SwachhScan! 🌱"

        html = f"""
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f4fdf8; color: #1f2937; margin: 0; padding: 20px;">
            <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05); border: 1px solid #e5e7eb;">
                <!-- Header -->
                <div style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); padding: 30px 20px; text-align: center;">
                    <h1 style="color: #ffffff; margin: 0; font-size: 28px; letter-spacing: 0.5px;">SwachhScan 🌱</h1>
                    <p style="color: #ecfdf5; margin: 10px 0 0 0; font-size: 16px;">Smart Waste &middot; Global Edition</p>
                </div>
                
                <!-- Body -->
                <div style="padding: 30px 40px;">
                    <h2 style="color: #059669; margin-top: 0;">Welcome to the movement, {name}! 🌍</h2>
                    <p style="font-size: 16px; line-height: 1.6; color: #4b5563;">
                        Thank you for joining <strong>SwachhScan</strong>. You've just taken a massive step toward creating a cleaner, more sustainable planet.
                    </p>
                    
                    <div style="background-color: #f0fdf4; border-left: 4px solid #10b981; padding: 15px; border-radius: 0 8px 8px 0; margin: 25px 0;">
                        <h3 style="margin: 0 0 10px 0; color: #047857; font-size: 16px;">💡 The Reality Check</h3>
                        <p style="margin: 0; font-size: 14px; line-height: 1.5; color: #1f2937;">
                            Every year, the world generates over <b>2 billion tonnes</b> of municipal solid waste. Alarmingly, at least 33% of that is not managed in an environmentally safe manner. Segregating waste properly at the source can increase global recycling efficiency by up to <b>80%</b>!
                        </p>
                    </div>

                    <h3 style="color: #1f2937; margin-top: 30px;">🚀 How SwachhScan Empowers You</h3>
                    <ul style="padding-left: 20px; color: #4b5563; line-height: 1.6; font-size: 15px;">
                        <li style="margin-bottom: 15px;"><b>AI Vision Scanner:</b> Simply point your camera at any waste item. Our advanced Edge AI will instantly identify it and tell you exactly which color-coded bin it belongs in!</li>
                        <li style="margin-bottom: 15px;"><b>Multilingual Voice Assistant:</b> Hands dirty? Tap the microphone and verbally ask the AI (e.g. <i>"Where do I throw a glass bottle?"</i>). Available in English, Hindi, Kannada, Tamil, Telugu, and Malayalam!</li>
                        <li style="margin-bottom: 15px;"><b>Earn Green Points:</b> Every correct recycling scan builds your profile and earns you rewards for taking care of our environment.</li>
                    </ul>
                    
                    <div style="text-align: center; margin-top: 40px; margin-bottom: 20px;">
                        <span style="background-color: #10b981; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 50px; font-weight: bold; font-size: 16px; display: inline-block;">Start Scanning Today</span>
                    </div>
                </div>
                
                <!-- Footer -->
                <div style="background-color: #f9fafb; padding: 20px; text-align: center; border-top: 1px solid #e5e7eb;">
                    <p style="margin: 0; color: #6b7280; font-size: 14px;"><strong>Stay green,</strong><br>The SwachhScan AI Team</p>
                    <p style="margin: 10px 0 0 0; font-size: 11px; color: #9ca3af;">Designed to intelligently solve modern urbanization & global segregation crises.</p>
                </div>
            </div>
        </body>
        </html>
        """
        msg.attach(MIMEText(html, 'html'))
        
        server = smtplib.SMTP(SMTP_SERVER, SMTP_PORT)
        server.starttls()
        server.login(GMAIL_SENDER, GMAIL_APP_PASSWORD)
        server.send_message(msg)
        server.quit()
        print(f"Successfully sent welcome email to {to_email}")
    except Exception as e:
        print(f"Failed to send email: {str(e)}")

@app.post("/api/v1/auth/login")
def login(user: UserLogin):
    try:
        conn = sqlite3.connect('waste_nexus.db')
        c = conn.cursor()
        
        c.execute("SELECT * FROM users WHERE email=?", (user.email,))
        existing_user = c.fetchone()
        
        if not existing_user:
            c.execute('INSERT INTO users (email, name) VALUES (?, ?)', (user.email, user.name))
            
            # Send the welcome email only on the FIRST login (signup)
            send_welcome_email(user.email, user.name)
            
        conn.commit()
        conn.close()
        return {"success": True, "message": "Login successful", "user": {"email": user.email, "name": user.name}}
    except Exception as e:
        return {"success": False, "error": str(e)}

@app.get("/api/v1/admin/users")
def get_admin_users():
    conn = sqlite3.connect('waste_nexus.db')
    c = conn.cursor()
    
    query = """
    SELECT u.email, u.name, u.created_at, COUNT(s.id) as total_scans 
    FROM users u
    LEFT JOIN scans s ON u.email = s.user_email
    GROUP BY u.email, u.name, u.created_at
    ORDER BY u.created_at DESC
    """
    
    c.execute(query)
    rows = c.fetchall()
    conn.close()
    
    users = []
    for row in rows:
        users.append({
            "email": row[0],
            "name": row[1],
            "created_at": row[2],
            "total_scans": row[3]
        })
        
    return {"success": True, "users": users}

@app.get("/")
def health_check():
    return {"status": "online", "ai_brain_active": MODEL_LOADED}

@app.get("/api/v1/stats")
def get_stats(email: str = Query(None)):
    conn = sqlite3.connect('waste_nexus.db')
    c = conn.cursor()
    
    query_suffix = " AND user_email = ?" if email else ""
    params = (email,) if email else ()
    
    c.execute(f"SELECT COUNT(*) FROM scans WHERE date(timestamp) = date('now'){query_suffix}", params)
    today_count = c.fetchone()[0]
    
    query_where = " WHERE category = 'recyclable'" + (f" AND user_email = ?" if email else "")
    c.execute(f"SELECT COUNT(*) FROM scans{query_where}", params)
    diverted_count = c.fetchone()[0]
    
    group_where = f"WHERE user_email = ?" if email else ""
    c.execute(f"SELECT class_name, COUNT(*) FROM scans {group_where} GROUP BY class_name", params)
    composition_raw = c.fetchall()
    composition = [{"label": row[0], "value": row[1]} for row in composition_raw]
    
    conn.close()
    return {
        "success": True,
        "scans_today": today_count,
        "kg_diverted": diverted_count * 0.5,
        "composition": composition
    }

@app.get("/api/v1/history")
def get_scan_history(email: str = Query(None)):
    conn = sqlite3.connect('waste_nexus.db')
    c = conn.cursor()
    
    query = """
        SELECT id, class_name, category, confidence, timestamp
        FROM scans
    """
    params = ()
    if email:
        query += " WHERE user_email = ?"
        params = (email,)
    query += " ORDER BY timestamp DESC LIMIT 10"
    
    c.execute(query, params)
    rows = c.fetchall()
    conn.close()

    from datetime import datetime, timezone
    history = []
    for row in rows:
        scan_id, class_name, category, confidence, ts_str = row
        try:
            ts = datetime.fromisoformat(ts_str)
            # Make timezone-aware if naive
            if ts.tzinfo is None:
                ts = ts.replace(tzinfo=timezone.utc)
            now = datetime.now(timezone.utc)
            diff = int((now - ts).total_seconds())
            if diff < 60:
                rel_time = f"{diff}s ago"
            elif diff < 3600:
                rel_time = f"{diff // 60}m ago"
            elif diff < 86400:
                rel_time = f"{diff // 3600}h ago"
            else:
                rel_time = f"{diff // 86400}d ago"
        except Exception:
            rel_time = "recently"

        history.append({
            "id": str(scan_id),
            "label": class_name,
            "category": category,
            "confidence": round(confidence * 100),
            "time": rel_time
        })

    return {"success": True, "history": history}


@app.get("/api/v1/bins")
def get_nearby_bins(lat: float = 12.9716, lng: float = 77.5946):
    try:
        # Query OpenStreetMap Overpass API for real recycling centers
        overpass_url = "http://overpass-api.de/api/interpreter"
        overpass_query = f"""
        [out:json];
        node["amenity"="recycling"](around:5000, {lat}, {lng});
        out 15;
        """
        response = requests.get(overpass_url, params={'data': overpass_query}, timeout=10)
        data = response.json()
        
        bins = []
        for i, node in enumerate(data.get('elements', [])):
            name = node.get('tags', {}).get('name', f'Community Bin #{i+1}')
            bins.append({
                "id": str(node['id']),
                "name": name,
                "address": "OSM Geolocation",
                "distance": f"Lat/Lng: {node['lat']:.3f}, {node['lon']:.3f}",
                "walkTime": "Auto-Calculated",
                "types": [{"label": "Mixed", "color": "bg-emerald-500"}],
                "rating": 4.5,
                "status": "available",
                "lat": node['lat'],
                "lng": node['lon']
            })
            
        if not bins:
             bins = [{"id": "fb1", "name": "Standard Regional Hub", "address": "Approximate location", "distance": "Nearby", "walkTime": "5 min", "types": [{"label": "Mixed", "color": "bg-blue-500"}], "rating": 4.0, "status": "available", "lat": lat + 0.005, "lng": lng + 0.005}]
             
        return {"success": True, "bins": bins}
    except Exception as e:
        return {"success": False, "error": str(e)}

def call_gemini_vision(image_bytes: bytes):
    if not GEMINI_API_KEY: raise Exception("No Gemini API Key")
    base64_image = base64.b64encode(image_bytes).decode('utf-8')
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key={GEMINI_API_KEY}"
    prompt = """You are an expert waste segregation AI. Analyze the image and identify the main object.
Output EXACTLY as a JSON object containing: 
"class" (string, the name of the object e.g. 'Eyeglasses', 'Banana Peel'), 
"category" (must be one of: 'recyclable', 'trash', 'organic', 'hazardous', 'ewaste'), 
"advice" (string, short advice on disposal),
"confidence" (number between 0.0 and 1.0)
Do NOT output any markdown blocks like ```json or anything else. Just the raw JSON object."""
    payload = {"contents": [{"parts": [{"text": prompt}, {"inline_data": {"mime_type": "image/jpeg", "data": base64_image}}]}], "generationConfig": {"temperature": 0.1}}
    response = requests.post(url, json=payload, timeout=20.0)
    response.raise_for_status()
    text_response = response.json()['candidates'][0]['content']['parts'][0]['text'].strip()
    if text_response.startswith('```json'): text_response = text_response.split('```json')[1].split('```')[0].strip()
    elif text_response.startswith('```'): text_response = text_response.split('```')[1].split('```')[0].strip()
    return json.loads(text_response)

def call_gemini_vision_multi(image_bytes: bytes):
    if not GEMINI_API_KEY: raise Exception("No Gemini API Key")
    base64_image = base64.b64encode(image_bytes).decode('utf-8')
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key={GEMINI_API_KEY}"
    prompt = """You are an expert waste segregation AI. Analyze the image and identify up to 5 main waste or everyday objects.
Output EXACTLY as a JSON array of objects, each containing: 
"class" (string, the name of the object, e.g. 'Eyeglasses', 'Plastic Bottle'), 
"category" (must be one of: 'recyclable', 'trash', 'organic', 'hazardous', 'ewaste'), 
"advice" (string, short advice on disposal),
"confidence" (number between 0.0 and 1.0),
"box_2d" (array of 4 numbers [ymin, xmin, ymax, xmax] as percentages from 0 to 100 representing the bounding box).
Do NOT output any markdown blocks. Just the raw JSON array."""
    payload = {"contents": [{"parts": [{"text": prompt}, {"inline_data": {"mime_type": "image/jpeg", "data": base64_image}}]}], "generationConfig": {"temperature": 0.1}}
    response = requests.post(url, json=payload, timeout=20.0)
    response.raise_for_status()
    text_response = response.json()['candidates'][0]['content']['parts'][0]['text'].strip()
    if text_response.startswith('```json'): text_response = text_response.split('```json')[1].split('```')[0].strip()
    elif text_response.startswith('```'): text_response = text_response.split('```')[1].split('```')[0].strip()
    return json.loads(text_response)

@app.post("/api/v1/predict")
async def predict_waste(image: UploadFile = File(...), user_email: str = Form(None)):
    start_time = time.time()
    content = await image.read()
    
    try:
        gemini_res = call_gemini_vision(content)
        latency = int((time.time() - start_time) * 1000)
        log_scan_to_db(gemini_res["class"].capitalize(), float(gemini_res["confidence"]), gemini_res["category"], gemini_res["advice"], user_email)
        scan_data = {
            "class": gemini_res["class"].capitalize(), 
            "confidence": float(gemini_res["confidence"]), 
            "category": gemini_res["category"],
            "advice": gemini_res["advice"],
            "box": [10, 10, 80, 80]
        }
        
        await manager.broadcast({
            "type": "NEW_SCAN",
            "data": scan_data,
            "timestamp": time.time()
        })
        if redis_client:
            redis_client.incr("global_scans_count")

        return {
            "success": True,
            "latency_ms": latency,
            "detections": [scan_data]
        }
    except Exception as gemini_e:
        print(f"Gemini Vision failed, falling back to TFLite: {gemini_e}")
        if not MODEL_LOADED:
            return {"success": False, "error": "AI models unavailable."}

    try:
        input_data = preprocess_image(content)
        
        interpreter.set_tensor(input_details[0]['index'], input_data)
        interpreter.invoke()
        output_data = interpreter.get_tensor(output_details[0]['index'])
        
        exp_outputs = np.exp(output_data - np.max(output_data))
        probabilities = exp_outputs / exp_outputs.sum(axis=1, keepdims=True)
        pred_idx = np.argmax(probabilities[0])
        confidence = float(probabilities[0][pred_idx])
        predicted_class = CLASS_NAMES[pred_idx]

        latency = int((time.time() - start_time) * 1000)
        rule = SEGREGATION_RULES.get(predicted_class, SEGREGATION_RULES['trash'])
        
        log_scan_to_db(predicted_class.capitalize(), confidence, rule['category'], rule['advice'], user_email)
        
        scan_data = {
            "class": predicted_class.capitalize(),
            "confidence": confidence,
            "category": SEGREGATION_RULES.get(predicted_class, {}).get("category", "general"),
            "advice": SEGREGATION_RULES.get(predicted_class, {}).get("advice", "Dispose responsibly."),
            "box": [10, 10, 80, 80]
        }
        
        await manager.broadcast({
            "type": "NEW_SCAN",
            "data": scan_data,
            "timestamp": time.time()
        })
        if redis_client:
            redis_client.incr("global_scans_count")

        return {
            "success": True,
            "latency_ms": latency,
            "detections": [scan_data]
        }
    except Exception as e:
        return {"success": False, "error": str(e)}

@app.post("/api/v1/predict/multi")
async def predict_multi(image: UploadFile = File(...), user_email: str = Form(None)):
    start_time = time.time()
    content = await image.read()
    
    try:
        gemini_res = call_gemini_vision_multi(content)
        latency = int((time.time() - start_time) * 1000)
        detections = []
        for obj in gemini_res:
            ymin, xmin, ymax, xmax = obj.get("box_2d", [10, 10, 90, 90])
            detections.append({
                "class": obj["class"].capitalize(),
                "confidence": float(obj["confidence"]),
                "category": obj["category"],
                "advice": obj["advice"],
                "box": [xmin, ymin, xmax - xmin, ymax - ymin]
            })
            log_scan_to_db(obj["class"].capitalize(), float(obj["confidence"]), obj["category"], obj["advice"], user_email)
        return {"success": True, "latency_ms": latency, "detections": detections}
    except Exception as gemini_e:
        print(f"Gemini Multi Vision failed, falling back to YOLO+TFLite: {gemini_e}")
        if not MODEL_LOADED:
            return {"success": False, "error": "AI models unavailable."}

    try:
        original_img = Image.open(io.BytesIO(content)).convert('RGB')
        
        try:
            from ultralytics import YOLO
            yolo_model = YOLO("yolov8n.pt") 
            results = yolo_model(original_img)
            boxes = results[0].boxes
            if len(boxes) == 0: raise Exception("YOLO found 0 boxes")
        except:
             # Fallback to single if YOLO not downloaded yet or fails
             return await predict_waste(image, user_email)

        detections = []
        width_img, height_img = original_img.size
        
        for box in boxes[:5]: 
            xyxy = box.xyxy[0].tolist()
            conf = float(box.conf[0])
            
            crop = original_img.crop((xyxy[0], xyxy[1], xyxy[2], xyxy[3]))
            crop_byte_arr = io.BytesIO()
            crop.save(crop_byte_arr, format='JPEG')
            crop_bytes = crop_byte_arr.getvalue()
            
            input_data = preprocess_image(crop_bytes)
            
            interpreter.set_tensor(input_details[0]['index'], input_data)
            interpreter.invoke()
            output_data = interpreter.get_tensor(output_details[0]['index'])
            
            exp_outputs = np.exp(output_data - np.max(output_data))
            probabilities = exp_outputs / exp_outputs.sum(axis=1, keepdims=True)
            pred_idx = np.argmax(probabilities[0])
            tflite_conf = float(probabilities[0][pred_idx])
            predicted_class = CLASS_NAMES[pred_idx]
            
            rule = SEGREGATION_RULES.get(predicted_class, SEGREGATION_RULES['trash'])
            
            rel_x = (xyxy[0] / width_img) * 100
            rel_y = (xyxy[1] / height_img) * 100
            rel_w = ((xyxy[2] - xyxy[0]) / width_img) * 100
            rel_h = ((xyxy[3] - xyxy[1]) / height_img) * 100
            
            detections.append({
                "class": predicted_class.capitalize(), 
                "confidence": tflite_conf, 
                "category": rule['category'],
                "advice": rule['advice'],
                "box": [rel_x, rel_y, rel_w, rel_h]
            })
            log_scan_to_db(predicted_class.capitalize(), float(tflite_conf), rule['category'], rule['advice'], user_email)
        
        latency = int((time.time() - start_time) * 1000)
        return {"success": True, "latency_ms": latency, "detections": detections}
    except Exception as e:
        return {"success": False, "error": str(e)}

@app.get("/api/v1/barcode/{barcode_val}")
def lookup_barcode(barcode_val: str):
    # Local Override DB for common Indian/Local products missing in OpenFoodFacts
    LOCAL_BARCODE_DB = {
        "8901030735103": {
            "product_name": "Alphonso Mango Ice Cream",
            "brands": "Kwality Wall's",
            "packaging": "Cardboard tub, Plastic lid",
            "ecoscore_grade": "C",
            "recycling_instructions": "Rinse thoroughly. Place cardboard tub in Paper bin, and plastic lid in Plastic bin.",
            "categories": "Ice creams, Desserts"
        }
    }
    
    if barcode_val in LOCAL_BARCODE_DB:
        data = LOCAL_BARCODE_DB[barcode_val]
        data["success"] = True
        data["barcode"] = barcode_val
        return data

    try:
        url = f"https://world.openfoodfacts.org/api/v0/product/{barcode_val}.json"
        headers = {"User-Agent": "SwachhScan-Dashboard/1.0 (wastescanner@example.com)"}
        response = requests.get(url, headers=headers, timeout=5)
        response.raise_for_status()
        data = response.json()
        
        if data.get("status") == 1: 
            product = data["product"]
            return {
                "success": True,
                "barcode": barcode_val,
                "product_name": product.get("product_name", "Unknown Product"),
                "packaging": product.get("packaging", "Packaging info not available"),
                "ecoscore_grade": product.get("ecoscore_grade", "N/A").upper(),
                "recycling_instructions": product.get("packaging_text") or product.get("packaging") or "Check local recycling rules for this packaging type.",
                "brands": product.get("brands", "Unknown Brand"),
                "categories": product.get("categories", "")
            }
        else:
            return {"success": False, "error": "Product not found in OpenFoodFacts database. Try another barcode."}
    except requests.exceptions.Timeout:
        return {"success": False, "error": "OpenFoodFacts server is slow right now. Please try again in a moment."}
    except Exception as e:
        return {"success": False, "error": f"API Error: {str(e)}"}


@app.get("/api/v1/voice")
def voice_assistant(query: str, lang: str = "en"):
    q = query.lower()

    # --- Multilingual waste keyword maps ---
    # Each entry: (keyword_variants, item_key)
    MULTILANG_KEYWORDS = {
        "kn": {   # Kannada
            "ಪ್ಲಾಸ್ಟಿಕ್": "plastic", "ಗಾಜು": "glass", "ಗ್ಲಾಸ್": "glass",
            "ಬಾಟಲಿ": "glass", "ಕಾಗದ": "paper", "ಕಾರ್ಡ್‌ಬೋರ್ಡ್": "cardboard",
            "ಕಾರ್ಡ್ಬೋರ್ಡ್": "cardboard", "ಲೋಹ": "metal", "ಅಲ್ಯೂಮಿನಿಯಂ": "metal",
            "ಬ್ಯಾಟರಿ": "battery", "ಸಾವಯವ": "organic", "ಆಹಾರ": "organic",
        },
        "hi": {   # Hindi
            "प्लास्टिक": "plastic", "कांच": "glass", "बोतल": "glass",
            "कागज": "paper", "कार्डबोर्ड": "cardboard", "धातु": "metal",
            "एल्यूमीनियम": "metal", "बैटरी": "battery", "जैविक": "organic",
            "खाना": "organic",
        },
        "ta": {   # Tamil
            "பிளாஸ்டிக்": "plastic", "கண்ணாடி": "glass", "காகிதம்": "paper",
            "அட்டை": "cardboard", "உலோகம்": "metal", "மின்கலம்": "battery",
            "உணவு": "organic",
        },
        "te": {   # Telugu
            "ప్లాస్టిక్": "plastic", "గాజు": "glass", "కాగితం": "paper",
            "కార్డ్‌బోర్డ్": "cardboard", "లోహం": "metal", "బ్యాటరీ": "battery",
            "సేంద్రీయ": "organic",
        },
        "ml": {   # Malayalam
            "പ്ലാസ്റ്റിക്": "plastic", "ഗ്ലാസ്": "glass", "കടലാസ്": "paper",
            "നശിക്കാത്ത": "cardboard", "ലോഹം": "metal", "ബാറ്ററി": "battery",
            "ജൈവ": "organic",
        },
    }

    # Multilingual advice responses
    ADVICE_RESPONSES = {
        "kn": {
            "plastic":   "ಪ್ಲಾಸ್ಟಿಕ್ ಅನ್ನು ತೊಳೆದು ಅಮುಕಿ ನೀಲಿ ಡ್ರೈ ವೇಸ್ಟ್ ಡಬ್ಬದಲ್ಲಿ ಇಡಿ. ಮರುಬಳಕೆ ತ್ರಿಕೋಣ ಸಂಖ್ಯೆ #1 ಅಥವಾ #2 ಹುಡುಕಿ.",
            "glass":     "ಗಾಜು ತೊಳೆದು ಮುಚ್ಚಳ ತೆಗೆದು ಹಸಿರು ಗಾಜಿನ ಡಬ್ಬದಲ್ಲಿ ಇಡಿ.",
            "paper":     "ಒಣ ಮತ್ತು ಎಣ್ಣೆ ಇಲ್ಲದ ಕಾಗದವನ್ನು ನೀಲಿ ಡಬ್ಬದಲ್ಲಿ ಇಡಿ.",
            "cardboard": "ಕಾರ್ಡ್‌ಬೋರ್ಡ್ ಚಪ್ಪಟೆ ಮಾಡಿ ನೀಲಿ ಡ್ರೈ ವೇಸ್ಟ್ ಡಬ್ಬದಲ್ಲಿ ಇಡಿ.",
            "metal":     "ಡಬ್ಬಗಳನ್ನು ತೊಳೆದು ಅಮುಕಿ ನೀಲಿ ಮಿಶ್ರ ಮರುಬಳಕೆ ಡಬ್ಬದಲ್ಲಿ ಇಡಿ.",
            "battery":   "ಬ್ಯಾಟರಿಗಳನ್ನು ಸಾಮಾನ್ಯ ಡಬ್ಬದಲ್ಲಿ ಹಾಕಬೇಡಿ! ಅಧಿಕೃತ ಇ-ತ್ಯಾಜ್ಯ ಕೇಂದ್ರಕ್ಕೆ ಒಯ್ಯಿರಿ.",
            "organic":   "ಆಹಾರ ತ್ಯಾಜ್ಯ ಮತ್ತು ಸಿಪ್ಪೆಗಳನ್ನು ಕಂದು ಅಥವಾ ಹಸಿರು ಸಾವಯವ ಡಬ್ಬದಲ್ಲಿ ಇಡಿ.",
            "default":   "ನಿರ್ದಿಷ್ಟ ತ್ಯಾಜ್ಯ ಪ್ರಕಾರ ತಿಳಿಯಲಿಲ್ಲ. ಪ್ಲಾಸ್ಟಿಕ್, ಗಾಜು, ಕಾಗದ ಅಥವಾ ಬ್ಯಾಟರಿ ಬಗ್ಗೆ ಕೇಳಿ.",
        },
        "hi": {
            "plastic":   "प्लास्टिक को धोकर कुचलें और नीले ड्राई वेस्ट डब्बे में रखें। रीसाइक्लिंग त्रिकोण #1 या #2 देखें।",
            "glass":     "कांच को धोकर ढक्कन हटाएं और हरे कांच के डब्बे में रखें।",
            "paper":     "सूखे और तेल-मुक्त कागज को नीले डब्बे में रखें।",
            "cardboard": "कार्डबोर्ड को चपटा करके नीले ड्राई वेस्ट डब्बे में रखें।",
            "metal":     "डब्बों को धोकर कुचलें और नीले मिश्रित रीसाइक्लिंग डब्बे में रखें।",
            "battery":   "बैटरी को सामान्य डब्बे में न डालें! अधिकृत ई-कचरा केंद्र पर ले जाएं।",
            "organic":   "खाद्य अपशिष्ट और छिलके भूरे या हरे जैविक डब्बे में रखें।",
            "default":   "कचरे का प्रकार पहचाना नहीं गया। प्लास्टिक, कांच, कागज या बैटरी के बारे में पूछें।",
        },
        "en": {
            "plastic":   "Rinse thoroughly, remove the cap, and flatten the bottle. Place in the Blue dry-waste bin. Check for recycling triangle #1 (PET) or #2 (HDPE).",
            "glass":     "Rinse and remove any metal lids. Place in the Green glass bin. Do not mix with ceramic or Pyrex.",
            "paper":     "Keep dry and grease-free. Place in the Blue dry-waste bin. Shred if it contains personal info.",
            "cardboard": "Flatten completely and remove any plastic tape. Place in the Blue dry-waste bin.",
            "metal":     "Rinse and crush cans. Place in the Blue mixed recycling bin. Steel and aluminium are infinitely recyclable.",
            "battery":   "⚠️ Do NOT put batteries in regular bins! Take to an authorized e-waste drop-off point or BBMP collection centre.",
            "organic":   "Place food waste and peels in the Brown or Green organic/wet waste bin. Great for composting!",
            "default":   "I couldn't identify the waste type. Try asking about plastic, glass, paper, cardboard, metal, or battery.",
        },
    }

    # Detect language from query script  
    detected_lang = lang  # default to caller's lang param
    if any('\u0c80' <= ch <= '\u0cff' for ch in query):
        detected_lang = "kn"
    elif any('\u0900' <= ch <= '\u097f' for ch in query):
        detected_lang = "hi"
    elif any('\u0b80' <= ch <= '\u0bff' for ch in query):
        detected_lang = "ta"
    elif any('\u0c00' <= ch <= '\u0c7f' for ch in query):
        detected_lang = "te"
    elif any('\u0d00' <= ch <= '\u0d7f' for ch in query):
        detected_lang = "ml"

    # Attempt to answer with Gemini AI Chatbot via REST API to guarantee strict latency limits
    try:
        q = query.lower()
        lang_mapping = {"en": "English", "kn": "Kannada", "hi": "Hindi", "ta": "Tamil", "te": "Telugu", "ml": "Malayalam"}
        human_lang = lang_mapping.get(detected_lang, "English")
        
        prompt = f"You are an intelligent, helpful AI assistant. Answer the user's question accurately, thoroughly, and warmly, just like ChatGPT would. Provide all required information. Answer in the `{human_lang}` language. Question: {query}"
        
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "maxOutputTokens": 8192
            }
        }
        
        models_to_try = ["gemini-flash-latest", "gemini-1.5-flash", "gemini-1.5-pro"]
        
        for model in models_to_try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={GEMINI_API_KEY}"
            r = requests.post(url, json=payload, timeout=45.0)
            
            if r.status_code == 200:
                data = r.json()
                if "candidates" in data and len(data["candidates"]) > 0:
                    try:
                        answer = data["candidates"][0]["content"]["parts"][0]["text"]
                        cleaned_text = answer.replace('*', '').strip()
                        return {"success": True, "response": cleaned_text}
                    except KeyError:
                        return {"success": True, "response": "I cannot provide that information due to strict safety filters."}
            else:
                print(f"[{model}] Failed with {r.status_code}: {r.text}")
                
        # If all 3 backup models completely fail due to a 503 Overload
        return {"success": True, "response": "My main Google AI servers are currently experiencing extreme global traffic! Please try asking your question again in 30 seconds."}
    except Exception as e:
        print(f"Gemini AI Error: {str(e)}")
        return {"success": True, "response": "I am having trouble connecting to the internet. Please check your network connection and try asking again!"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
@app.websocket("/ws/live-scans")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)
