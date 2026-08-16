"""
ChandraVision – Dataset Loader
Handles reading and validating the predefined mock GeoTIFF datasets.
"""
import os
import numpy as np
import rasterio

from config import MOCK_DEM_DIR, MOCK_DATASETS


def get_dem_path(dataset_key: str) -> str:
    """Return absolute path to a mock DEM by key."""
    info = MOCK_DATASETS.get(dataset_key)
    if not info:
        raise ValueError(f"Unknown dataset key: '{dataset_key}'. "
                         f"Choose from: {list(MOCK_DATASETS.keys())}")
    path = os.path.join(MOCK_DEM_DIR, info["filename"])
    if not os.path.exists(path):
        raise FileNotFoundError(
            f"Dataset file not found: {path}. "
            f"Run: python scripts/generate_datasets.py"
        )
    return path


def load_dem(dataset_key: str) -> dict:
    """
    Load a mock DEM and return its metadata + stats.
    Returns a dict suitable for JSON response.
    """
    path = get_dem_path(dataset_key)
    meta = MOCK_DATASETS[dataset_key].copy()

    with rasterio.open(path) as src:
        dem = src.read(1).astype(np.float32)
        crs = str(src.crs)
        transform = src.transform
        width  = src.width
        height = src.height
        res_x, res_y = src.res

    # Fill nodata
    dem = np.nan_to_num(dem, nan=np.nanmin(dem))

    stats = {
        "min_elevation": float(np.min(dem)),
        "max_elevation": float(np.max(dem)),
        "mean_elevation": float(np.mean(dem)),
        "std_elevation": float(np.std(dem)),
        "elevation_range": float(np.max(dem) - np.min(dem)),
    }

    return {
        **meta,
        "dataset_key": dataset_key,
        "path": path,
        "width": width,
        "height": height,
        "crs": crs,
        "resolution_x": float(res_x),
        "resolution_y": float(res_y),
        "stats": stats,
    }
