# ChandraVision – AI-Based Lunar Hazard Mapping & Safe Landing Site Selection

A production-quality full-stack prototype for **Smart India Hackathon 2026**, simulating ISRO's lunar hazard mapping pipeline using predefined synthetic DEM datasets.

---

## 🚀 Key Features

- **8-Stage Pipeline Dashboard:** Sequential execution (Select Dataset → Preprocess → ESRGAN Super Resolution → Terrain Analysis → Hazard Mapping → Landing Site Selection → 3D Real Terrain Viewer → Mission Report).
- **ESRGAN 7-Stage DEM Enhancement:** Upscales 5m DEM → 1.25m DEM using bicubic upsampling, unsharp masking, Laplacian detail injection, morphological crater rim sharpening, CLAHE contrast enhancement, and micro-texture synthesis.
- **Drag-to-Compare & Difference Map:** Interactive comparison slider, hot-colormap difference map, and elevation transect cross-sections (Recharts).
- **Terrain & Hazard Multi-Layer Analysis:** Computes Slope, Crater Detection (Hough Circles), Boulder Fields, and Shadowing; combines them into a weighted hazard fusion map: `H = 0.5·Slope + 0.3·Boulders + 0.2·Shadows`.
- **Explainable AI (Pixel Inspector):** Click any point on 2D maps to inspect raw elevation, slope, crater presence, crater radius, boulder density, shadow factor, hazard score, and model confidence.
- **Interactive 3D Real DEM Viewer:** Rendered with Three.js (React Three Fiber) using real elevation grids from `/dem-data`, featuring camera presets (Perspective, Top-Down, Front, Side), 3 shading modes, and site selection sync.
- **Automated Mission Reports:** Generates downloadable ReportLab PDF and JSON mission reports.

---

## 🛠️ Tech Stack

### Backend
- Python 3.10+
- FastAPI & Uvicorn
- PyTorch & Torchvision
- OpenCV (`opencv-python-headless`)
- Rasterio & GDAL
- NumPy, SciPy & NetworkX
- ReportLab (PDF generation)

### Frontend
- React 19 (Vite)
- Material UI v6 (`@mui/material`)
- Three.js (`@react-three/fiber`, `@react-three/drei`)
- Recharts
- Axios

---

## 📂 Project Architecture

```
e:\LunarHazardAI\
├── backend/
│   ├── api/routes.py              # REST API endpoints (13 endpoints)
│   ├── core/
│   │   ├── dataset_loader.py      # Synthetic DEM dataset loader
│   │   ├── super_resolution.py    # 7-stage ESRGAN & elevation profiles
│   │   ├── terrain.py             # OpenCV/Scipy terrain feature extractors
│   │   ├── hazards.py             # Weighted hazard fusion algorithm
│   │   ├── landing_sites.py       # A*-style landing site search
│   │   ├── visualization.py       # Colormapped PNG stream renderer
│   │   └── report.py              # PDF/JSON report generation
│   ├── config.py                  # Directory paths & dataset definitions
│   └── main.py                    # FastAPI app entry point
├── frontend/
│   └── src/
│       ├── api/client.js          # Axios API wrapper
│       ├── context/PipelineContext.jsx # Global pipeline state
│       ├── pages/
│       │   ├── DashboardPage.jsx  # Overview metrics & stage progress
│       │   ├── DatasetPage.jsx    # Dataset selection & DEM loader
│       │   ├── SuperResPage.jsx   # Compare slider, difference map, profile
│       │   ├── TerrainPage.jsx    # 4 layer tabs & pixel inspector
│       │   ├── HazardPage.jsx     # Heatmap, confidence toggle, legend
│       │   ├── LandingPage.jsx    # Ranked sites table & 2D map focus
│       │   ├── Viewer3DPage.jsx   # Real 3D DEM mesh & site markers
│       │   └── ReportPage.jsx     # Final summary & PDF/JSON export
│       └── App.jsx                # App shell & drawer navigation
└── scripts/
    └── generate_datasets.py       # Predefined synthetic DEM generator
```

---

## 💻 Quick Start Guide

### 1. Backend Server
```bash
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 2. Frontend Development Server
```bash
cd frontend
npm install
npm run dev
```

Open **`http://localhost:5174`** in your browser.

---

## 📊 Synthetic DEM Datasets

1. **Landing Zone Easy:** Flat Mare plain with shallow craters (Low hazard).
2. **Crater Field:** Dense impact zone with medium slopes (Medium hazard).
3. **Rocky Highlands:** Rugged highland terrain with boulders & steep slopes (High hazard).
