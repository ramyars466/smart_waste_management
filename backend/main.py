from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from typing import List, Optional
import time

app = FastAPI(title="WasteNexus AI API", description="Backend for Smart Waste Classification System")

# Allow CORS for React Frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def health_check():
    return {"status": "online", "model": "YOLOv8 + PyTorch Backend Active"}

@app.post("/api/v1/predict")
async def predict_waste(image: UploadFile = File(...)):
    """
    Mock endpoint that simulates the PyTorch/YOLOv8 inference pipeline.
    In phase 2, this will load the actual ONNX/PyTorch models.
    """
    # Read image contents (mocked processing time)
    content = await image.read()
    time.sleep(0.5) # Simulate inference latency
    
    # Mock Response structure (Multi-object detection + hazard checks)
    return {
        "success": True,
        "latency_ms": 142,
        "image_quality": {
            "brightness": 142,
            "blur_laplacian": 410,
            "status": "PASS"
        },
        "detections": [
            {"class": "Plastic Bottle", "confidence": 0.94, "category": "recyclable", "box": [20, 30, 25, 40]},
            {"class": "Banana Peel", "confidence": 0.88, "category": "organic", "box": [55, 60, 20, 20]},
            {"class": "Li-ion Battery", "confidence": 0.98, "category": "hazard", "box": [70, 20, 15, 10]}
        ],
        "alerts": [
            {"type": "HAZARD", "message": "Li-ion Battery detected. Fire risk."},
            {"type": "CONTAMINATION", "message": "Plastic Bottle appears contaminated. Wash before recycling."}
        ]
    }

@app.get("/api/v1/barcode/{barcode_val}")
def lookup_barcode(barcode_val: str):
    """
    Mock endpoint for Composite Material API lookup using OpenFoodFacts/OpenPackaging.
    """
    return {
        "barcode": barcode_val,
        "product_name": "Tetra Pak Juice Box",
        "material_composition": ["Paper", "Aluminium", "Plastic"],
        "recycling_instructions": "Special drop-off needed. Cannot go in standard paper bin."
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
