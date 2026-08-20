"""
ChandraVision – API Routes
All REST endpoints for the lunar hazard mapping pipeline.
"""
import os
import json
import time
import numpy as np
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response, FileResponse, JSONResponse
from pydantic import BaseModel

from config import (
    MOCK_DEM_DIR, PROCESSED_DIR, HAZARDS_DIR, LANDING_DIR,
    REPORTS_DIR, MOCK_DATASETS
)
from core.dataset_loader  import load_dem, get_dem_path
from core.super_resolution import enhance_dem, get_elevation_profile
from core.terrain          import analyze_terrain
from core.hazards          import generate_hazard_map
from core.landing_sites    import find_landing_sites
from core.visualization    import file_to_png, get_pixel_values
from core.report           import generate_pdf_report, generate_json_report

router = APIRouter()

# In-memory session store (single-session prototype)
_session: dict = {}


# ─────────────────────────────────────────────
# 1. List available datasets
# ─────────────────────────────────────────────
@router.get("/datasets")
async def list_datasets():
    """Return all registered mock datasets with metadata."""
    result = []
    for key, info in MOCK_DATASETS.items():
        path = os.path.join(MOCK_DEM_DIR, info["filename"])
        result.append({
            **info,
            "key":      key,
            "available": os.path.exists(path),
        })
    return result


# ─────────────────────────────────────────────
# 2. Load dataset
# ─────────────────────────────────────────────
class LoadDatasetRequest(BaseModel):
    dataset: str   # key e.g. "crater_field"

@router.post("/load-dataset")
async def load_dataset(body: LoadDatasetRequest):
    try:
        meta = load_dem(body.dataset)
    except (ValueError, FileNotFoundError) as e:
        raise HTTPException(status_code=404, detail=str(e))

    # Reset pipeline state for new dataset
    global _session
    _session = {
        "dataset_key": body.dataset,
        "dataset":     meta,
        "orig_dem_path": get_dem_path(body.dataset),
    }
    return meta


# ─────────────────────────────────────────────
# 3. Preprocess
# ─────────────────────────────────────────────
@router.post("/preprocess")
async def preprocess():
    if not _session.get("dataset_key"):
        raise HTTPException(status_code=400, detail="Load a dataset first.")
    # Preprocessing is effectively done in load_dem.
    # Here we just return confirmation + stats.
    ds   = _session["dataset"]
    stat = ds.get("stats", {})
    return {
        "status":            "success",
        "nodata_filled":     True,
        "normalization":     "min-max to [0,1]",
        "elevation_min":     round(stat.get("min_elevation", 0), 2),
        "elevation_max":     round(stat.get("max_elevation", 0), 2),
        "elevation_mean":    round(stat.get("mean_elevation", 0), 2),
        "elevation_std":     round(stat.get("std_elevation", 0), 2),
        "tiles":             1,
        "input_resolution":  "5m/px",
    }


# ─────────────────────────────────────────────
# 4. Super Resolution
# ─────────────────────────────────────────────
@router.post("/super-resolution")
async def super_resolution():
    dk = _session.get("dataset_key")
    if not dk:
        raise HTTPException(status_code=400, detail="Load a dataset first.")

    input_path  = get_dem_path(dk)
    sr_fname    = f"1m_{MOCK_DATASETS[dk]['filename']}"
    output_path = os.path.join(PROCESSED_DIR, sr_fname)
    diff_path   = os.path.join(HAZARDS_DIR, f"diff_{sr_fname}")

    try:
        metrics = enhance_dem(input_path, output_path, diff_path=diff_path, scale=4)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    _session["sr"]             = metrics
    _session["sr_path"]        = output_path
    _session["sr_filename"]    = sr_fname
    _session["orig_dem_path"]  = input_path
    return metrics


# ─────────────────────────────────────────────
# 5. Terrain Analysis
# ─────────────────────────────────────────────
@router.post("/terrain-analysis")
async def terrain_analysis():
    if not _session.get("sr_path"):
        raise HTTPException(status_code=400, detail="Run super-resolution first.")

    try:
        result = analyze_terrain(_session["sr_path"], HAZARDS_DIR)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    _session["terrain"] = result
    return result


# ─────────────────────────────────────────────
# 6. Hazard Map
# ─────────────────────────────────────────────
@router.post("/hazard-map")
async def hazard_map():
    if not _session.get("sr_path"):
        raise HTTPException(status_code=400, detail="Run terrain-analysis first.")

    try:
        result = generate_hazard_map(_session["sr_path"], HAZARDS_DIR)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    _session["hazards"] = result
    return result


# ─────────────────────────────────────────────
# 7. Landing Sites
# ─────────────────────────────────────────────
@router.post("/landing-sites")
async def landing_sites():
    dk = _session.get("dataset_key")
    if not dk or not _session.get("hazards"):
        raise HTTPException(status_code=400, detail="Generate hazard map first.")

    sr_fname    = _session["sr_filename"]
    hazard_path = os.path.join(HAZARDS_DIR, f"hazard_{sr_fname}")

    if not os.path.exists(hazard_path):
        raise HTTPException(status_code=404, detail=f"Hazard map not found: {hazard_path}")

    try:
        sites = find_landing_sites(hazard_path)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    _session["sites"] = sites
    return {"top_sites": sites}


# ─────────────────────────────────────────────
# 8. Image preview endpoints
# ─────────────────────────────────────────────
@router.get("/preview")
async def preview_dem(dataset: str = Query(...)):
    """Return a colormap PNG of the raw DEM for a given dataset key."""
    try:
        path = get_dem_path(dataset)
    except Exception as e:
        raise HTTPException(status_code=404, detail=str(e))

    png = file_to_png(path, layer_type="dem")
    return Response(content=png, media_type="image/png")


@router.get("/preview-sr")
async def preview_sr():
    """Return a colormap PNG of the super-resolved DEM."""
    path = _session.get("sr_path")
    if not path or not os.path.exists(path):
        raise HTTPException(status_code=404, detail="SR DEM not found. Run super-resolution first.")
    png = file_to_png(path, layer_type="dem")
    return Response(content=png, media_type="image/png")


@router.get("/layer")
async def get_layer(layer_type: str = Query(...)):
    """
    Return a colormap PNG for a specific analysis layer.
    layer_type: slope | crater | boulder | shadow | hazard | confidence | diff
    """
    sr_fname = _session.get("sr_filename")
    if not sr_fname:
        raise HTTPException(status_code=400, detail="Run analysis pipeline first.")

    if layer_type == "diff":
        path = os.path.join(HAZARDS_DIR, f"diff_{sr_fname}")
    else:
        path = os.path.join(HAZARDS_DIR, f"{layer_type}_{sr_fname}")

    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail=f"Layer '{layer_type}' not found. Run the corresponding pipeline stage.")

    cmap_name = "hot" if layer_type == "diff" else layer_type
    png = file_to_png(path, layer_type=cmap_name)
    return Response(content=png, media_type="image/png")


# ─────────────────────────────────────────────
# 12. Elevation Profile
# ─────────────────────────────────────────────
@router.get("/elevation-profile")
async def elevation_profile(
    x0: float = Query(...), y0: float = Query(...),
    x1: float = Query(...), y1: float = Query(...),
    n:  int   = Query(default=128),
):
    orig_path = _session.get("orig_dem_path")
    sr_path   = _session.get("sr_path")
    if not orig_path or not sr_path:
        raise HTTPException(status_code=400, detail="Run super-resolution first.")
    try:
        result = get_elevation_profile(orig_path, sr_path, x0, y0, x1, y1, n)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    return result


# ─────────────────────────────────────────────
# 9. Explainable AI – point inspection
# ─────────────────────────────────────────────
@router.get("/explain")
async def explain(x: float = Query(...), y: float = Query(...)):
    """
    Given fractional image coordinates (0–1), return
    per-pixel values for all terrain and hazard layers,
    including raw elevation in metres.
    """
    sr_fname = _session.get("sr_filename")
    sr_path  = _session.get("sr_path")
    if not sr_fname:
        raise HTTPException(status_code=400, detail="Run the full pipeline first.")

    paths = {
        k: os.path.join(HAZARDS_DIR, f"{k}_{sr_fname}")
        for k in ("slope", "crater", "boulder", "shadow", "hazard", "confidence")
    }
    vals = get_pixel_values(paths, x, y)

    # Extract raw elevation at click point
    elevation_m = None
    if sr_path and os.path.exists(sr_path):
        import rasterio
        with rasterio.open(sr_path) as src:
            dem = src.read(1).astype(np.float32)
        H, W = dem.shape
        px   = max(0, min(int(x * W), W - 1))
        py   = max(0, min(int(y * H), H - 1))
        elevation_m = round(float(dem[py, px]), 2)

    # Derive crater radius from crater layer signal
    crater_val = vals.get("crater") or 0.0
    crater_radius_m = round(crater_val * 150.0, 1)  # scaled estimate

    return {
        "elevation_m":      elevation_m,
        "slope_deg":        round(vals.get("slope") or 0.0, 2),
        "crater_presence":  round(crater_val, 3),
        "crater_radius_m":  crater_radius_m,
        "boulder_density":  round(vals.get("boulder") or 0.0, 3),
        "shadow_factor":    round(vals.get("shadow") or 0.0, 3),
        "hazard_score":     round(vals.get("hazard") or 0.0, 4),
        "confidence":       round((vals.get("confidence") or 0.0) * 100, 1),
        "x_frac":           round(x, 4),
        "y_frac":           round(y, 4),
    }


# ─────────────────────────────────────────────
# 13. DEM data for 3D viewer
# ─────────────────────────────────────────────
@router.get("/dem-data")
async def dem_data(
    source: str = Query(default="original"),
    resolution: int = Query(default=128),
):
    """
    Return a downsampled DEM elevation grid as a flat JSON array.
    Used by the 3D terrain viewer to build real geometry.
    source: 'original' | 'sr'
    """
    import rasterio
    from PIL import Image

    if source == "sr":
        path = _session.get("sr_path")
    else:
        path = _session.get("orig_dem_path")
        if not path and _session.get("dataset_key"):
            path = get_dem_path(_session["dataset_key"])

    if not path or not os.path.exists(path):
        raise HTTPException(status_code=404,
            detail="DEM not available. Load a dataset first.")

    with rasterio.open(path) as src:
        dem = src.read(1).astype(np.float32)

    dem = np.nan_to_num(dem, nan=float(np.nanmin(dem)))
    dem_min = float(dem.min())
    dem_max = float(dem.max())

    # Downsample to requested resolution
    pil_img = Image.fromarray(dem)
    pil_ds  = pil_img.resize((resolution, resolution), Image.BILINEAR)
    dem_ds  = np.array(pil_ds, dtype=np.float32)

    # Normalize to [0, 1]
    dem_norm = (dem_ds - dem_min) / (dem_max - dem_min + 1e-8)

    return {
        "width":           resolution,
        "height":          resolution,
        "data":            dem_norm.flatten().tolist(),
        "elevation_min_m": dem_min,
        "elevation_max_m": dem_max,
        "elevation_range_m": dem_max - dem_min,
    }


# ─────────────────────────────────────────────
# 10. Dashboard summary
# ─────────────────────────────────────────────
@router.get("/dashboard")
async def dashboard():
    ds      = _session.get("dataset", {})
    hz      = _session.get("hazards", {})
    sites   = _session.get("sites",   [])
    sr      = _session.get("sr",      {})
    terrain = _session.get("terrain", {})

    return {
        "mission_status":       "Active" if _session.get("dataset_key") else "Idle",
        "current_dataset":      ds.get("label", "None"),
        "hazard_level":         ds.get("hazard_level", "–"),
        "safe_area":            hz.get("safe_percent", "–"),
        "avg_confidence":       hz.get("avg_confidence", "–"),
        "safe_sites":           len(sites),
        "processing_time":      sr.get("processing_time", "–"),
        "psnr":                 sr.get("psnr", "–"),
        "ssim":                 sr.get("ssim", "–"),
        "craters_detected":     terrain.get("craters_detected", "–"),
        "boulders_detected":    terrain.get("boulders_detected", "–"),
        "slope_max":            terrain.get("slope_max", "–"),
    }


# ─────────────────────────────────────────────
# 11. Reports
# ─────────────────────────────────────────────
@router.get("/mission-report")
async def mission_report_pdf():
    if not _session.get("dataset_key"):
        raise HTTPException(status_code=400, detail="No active session.")
    try:
        path = generate_pdf_report(_session)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    fname = os.path.basename(path)
    return FileResponse(path, media_type="application/pdf", filename=fname)


@router.get("/mission-report/json")
async def mission_report_json():
    if not _session.get("dataset_key"):
        raise HTTPException(status_code=400, detail="No active session.")
    try:
        path = generate_json_report(_session)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    with open(path) as f:
        data = json.load(f)
    return JSONResponse(content=data)
