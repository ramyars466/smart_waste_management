# 🌱 SwachhScan: AI-Powered Smart Waste Management

SwachhScan is an intelligent web application designed to revolutionize waste management through artificial intelligence. By leveraging Google's Gemini Vision AI, the platform allows users to scan waste items and instantly receive accurate categorization and disposal instructions. It also features a multilingual Voice Assistant, an interactive map for nearby bins, and a gamified reward system to encourage sustainable habits.

## 🚀 Live Demo

- **Frontend Application (Vercel):** [https://smart-waste-management-ochre.vercel.app](https://smart-waste-management-ochre.vercel.app)
- **Backend API (Render):** [https://smart-waste-management-ss4b.onrender.com/docs](https://smart-waste-management-ss4b.onrender.com/docs)

---

## ✨ Key Features

1. **AI Image Scanning:** 
   - Upload or take a picture of any waste item.
   - The Gemini Vision AI instantly categorizes it (Recyclable, Organic, Hazardous, E-Waste, Trash).
   - Provides specific disposal advice (e.g., "Rinse plastic bottle", "Take batteries to e-waste center").
2. **Barcode Scanner:** 
   - Scan a product barcode using your device camera.
   - Looks up the product via OpenFoodFacts and a local fallback database to determine its packaging and recyclability.
3. **Multilingual Voice Assistant:** 
   - Speak or type a question (e.g., "How do I dispose of a smartphone?").
   - AI answers accurately in English, Kannada, Hindi, Tamil, Telugu, or Malayalam.
4. **Smart Bin Finder:** 
   - Uses the OpenStreetMap API to find nearby public recycling and trash bins based on your location.
5. **Gamification & Rewards:**
   - Earn eco-points for every correct scan.
   - View your carbon footprint reduction and rank on the global leaderboard.
6. **Authentication & Emails:**
   - Secure OTP-based login.
   - Welcome emails and monthly eco-reports sent via SMTP.

---

## 🛠️ Technology Stack

- **Frontend:** React 18, Vite, Tailwind CSS, Shadcn UI, Leaflet (Maps), Recharts, ZXing (Barcode).
- **Backend:** Python, FastAPI, SQLite (User/Scan DB), Uvicorn.
- **AI & APIs:** Google Gemini AI (Vision & Text generation), OpenFoodFacts API, Overpass API.

---

## 💻 Running Locally

To run this project on your local machine, you will need Node.js and Python 3.10+ installed.

### 1. Backend Setup (FastAPI)

```bash
cd backend

# Create a virtual environment (optional but recommended)
python -m venv venv
source venv/bin/activate  # On Windows use: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Create a .env file in the backend folder and add:
# GEMINI_API_KEY=your_gemini_api_key
# SMTP_SERVER=smtp.gmail.com
# SMTP_PORT=587
# GMAIL_SENDER=your_email@gmail.com
# GMAIL_APP_PASSWORD=your_app_password

# Start the backend server
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

### 2. Frontend Setup (React/Vite)

```bash
cd frontend

# Install dependencies (uses legacy-peer-deps for React Leaflet compatibility)
npm install --legacy-peer-deps

# Create a .env file in the frontend folder and add:
# VITE_API_URL=http://localhost:8000

# Start the frontend development server
npm run dev -- --port 8081
```

The app will be available at `http://localhost:8081`.

---

## 📝 Deployment Notes
- **Vercel (Frontend):** Uses `.npmrc` with `legacy-peer-deps=true` to handle React 18 / React Leaflet peer dependency conflicts automatically during the build step.
- **Render (Backend):** The server uses lightweight dependencies (FastAPI + Requests) allowing it to build flawlessly on Render's free tier. 
- **Security:** `.env` and `waste_nexus.db` files are strictly included in `.gitignore` to prevent leaking API keys or user data.
