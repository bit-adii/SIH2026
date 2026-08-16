"""
ChandraVision – Visualization Utilities
Converts GeoTIFF arrays to colormapped PNG byte streams
for the frontend without any file I/O.
"""
import io
import os
import numpy as np
import rasterio
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import matplotlib.colors as mcolors
from matplotlib.colors import LinearSegmentedColormap


# ── Custom lunar hazard colormap ────────────────────
HAZARD_COLORS = LinearSegmentedColormap.from_list(
    "lunar_hazard",
    [(0.0, "#2ecc71"),   # green  = safe
     (0.3, "#f1c40f"),   # yellow = moderate
     (0.6, "#e67e22"),   # orange = danger
     (1.0, "#c0392b")],  # red    = very dangerous
)
CMAPS = {
    "dem":       "terrain",
    "slope":     "magma",
    "crater":    "Greys_r",
    "boulder":   "Oranges",
    "shadow":    "Blues_r",
    "hazard":    HAZARD_COLORS,
    "confidence":"RdYlGn",
    "aspect":    "hsv",
    "hot":       "hot",
    "diff":      "hot",
}


def _load_array(path: str) -> np.ndarray:
    with rasterio.open(path) as src:
        arr = src.read(1).astype(np.float32)
    return np.nan_to_num(arr, nan=float(np.nanmin(arr)))


def array_to_png(array: np.ndarray, cmap_name: str = "terrain",
                 figsize: int = 8, dpi: int = 150) -> bytes:
    """Render a 2D array to a PNG byte string using the given colormap."""
    cmap = CMAPS.get(cmap_name, cmap_name)
    arr  = np.nan_to_num(array, nan=float(np.nanmin(array)))

    fig, ax = plt.subplots(figsize=(figsize, figsize), dpi=dpi)
    ax.imshow(arr, cmap=cmap, aspect="equal",
              vmin=arr.min(), vmax=arr.max())
    ax.axis("off")
    fig.tight_layout(pad=0)
    buf = io.BytesIO()
    fig.savefig(buf, format="png", bbox_inches="tight", pad_inches=0)
    plt.close(fig)
    buf.seek(0)
    return buf.read()


def file_to_png(path: str, layer_type: str = "dem") -> bytes:
    """Convenience: load a TIFF file and render it to PNG bytes."""
    arr = _load_array(path)
    return array_to_png(arr, cmap_name=layer_type)


def get_pixel_values(paths: dict, x_frac: float, y_frac: float) -> dict:
    """
    Given fractional image coordinates (0–1), return the pixel
    value at that location from each provided layer file.
    paths = { "slope": "/path/to/slope_xxx.tif", ... }
    """
    result = {}
    for key, path in paths.items():
        if os.path.exists(path):
            arr = _load_array(path)
            px  = int(x_frac * arr.shape[1])
            py  = int(y_frac * arr.shape[0])
            px  = max(0, min(px, arr.shape[1] - 1))
            py  = max(0, min(py, arr.shape[0] - 1))
            result[key] = float(arr[py, px])
        else:
            result[key] = None
    return result
