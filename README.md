# ChandraVision – AI-Based Lunar Hazard Mapping & Safe Landing Site Selection

This is a production-quality full-stack prototype for the Smart India Hackathon 2026. The application simulates the ISRO pipeline using predefined mock lunar DEM datasets to demonstrate AI-based super-resolution, terrain analysis, hazard mapping, and safe landing site selection.

## Tech Stack
- **Backend:** Python, FastAPI, PyTorch, OpenCV, Rasterio, GDAL, NumPy, SciPy
- **Frontend:** React (Vite), Material UI, Three.js (React Three Fiber)
- **Data:** Mock GeoTIFF datasets

## Project Structure
- `backend/`: FastAPI application containing modular AI and terrain processing logic.
- `frontend/`: React Vite application with a Material UI dashboard and 3D terrain viewer.
- `datasets/`: Predefined mock DEM data.
- `scripts/`: Utilities for generating mock DEM data.

## Setup Instructions

### 1. Backend Setup
1. Open a terminal and navigate to the `backend` directory.
2. Create and activate a virtual environment:
   ```bash
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Run the API Server:
   ```bash
   uvicorn main:app --reload
   ```

### 2. Mock Data Generation
If the datasets folder is empty, generate the initial mock DEM:
```bash
python scripts/generate_mock_dem.py
```
This creates a `mock_5m_dem.tif` in `datasets/mock_dem/`.

### 3. Frontend Setup
1. Open a new terminal and navigate to the `frontend` directory.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Vite dev server:
   ```bash
   npm run dev
   ```

## Usage
1. Open the frontend in your browser (usually `http://localhost:5173`).
2. Follow the Pipeline Execution steps on the left to simulate the pipeline.
3. Observe the 3D Terrain visualization on the right updating with Hazards and Safe Landing Zones.
4. Download the Mission Report PDF after completion.
