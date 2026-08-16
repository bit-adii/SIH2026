"""
ChandraVision – Terrain Analysis
Computes all terrain feature layers and saves them as GeoTIFFs.
"""
import os
import numpy as np
import rasterio
import cv2


# ─────────────────────────────────────────────
# Slope analysis
# ─────────────────────────────────────────────
def calculate_slope(dem: np.ndarray, resolution: float = 1.0) -> np.ndarray:
    """Return slope map in degrees."""
    dy, dx = np.gradient(dem, resolution, resolution)
    slope  = np.arctan(np.sqrt(dx**2 + dy**2)) * (180.0 / np.pi)
    return slope.astype(np.float32)


# ─────────────────────────────────────────────
# Crater detection (Hough circles on edges)
# ─────────────────────────────────────────────
def detect_craters(dem: np.ndarray):
    """
    Returns list of crater dicts + crater_mask array.
    """
    dem_u8 = cv2.normalize(dem, None, 0, 255, cv2.NORM_MINMAX).astype(np.uint8)
    # Blur first to reduce noise sensitivity
    dem_blur = cv2.GaussianBlur(dem_u8, (5, 5), 1)
    edges    = cv2.Canny(dem_blur, 30, 120)
    circles  = cv2.HoughCircles(
        edges, cv2.HOUGH_GRADIENT,
        dp=1.2, minDist=18,
        param1=40, param2=25,
        minRadius=5, maxRadius=60,
    )

    craters      = []
    crater_mask  = np.zeros_like(dem, dtype=np.float32)

    if circles is not None:
        circles = np.round(circles[0]).astype(int)
        for (cx, cy, r) in circles:
            if 0 <= cy < dem.shape[0] and 0 <= cx < dem.shape[1]:
                depth = float(dem.max() - dem[cy, cx])
                craters.append({
                    "x": int(cx), "y": int(cy),
                    "radius_px": int(r),
                    "radius_m":  int(r * 5),      # 5m/px input
                    "depth_m":   round(depth, 1),
                })
                cv2.circle(crater_mask, (cx, cy), r, 1.0, -1)

    return craters, crater_mask


# ─────────────────────────────────────────────
# Boulder detection (high-slope blobs)
# ─────────────────────────────────────────────
def detect_boulders(slope: np.ndarray, threshold_deg: float = 28.0):
    """
    Returns boulder list + binary mask.
    Boulders are identified as high-slope connected blobs.
    """
    boulder_bin = (slope > threshold_deg).astype(np.uint8)
    # Clean up tiny noise
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    boulder_bin = cv2.morphologyEx(boulder_bin, cv2.MORPH_OPEN, kernel)

    n_labels, labels, stats, centroids = cv2.connectedComponentsWithStats(boulder_bin)

    boulders = []
    for i in range(1, n_labels):
        area = int(stats[i, cv2.CC_STAT_AREA])
        if area < 4:
            continue
        cx, cy = int(centroids[i][0]), int(centroids[i][1])
        boulders.append({
            "x": cx, "y": cy,
            "area_px": area,
            "area_m2": area * 25,   # 5m² per pixel
        })

    return boulders, boulder_bin.astype(np.float32)


# ─────────────────────────────────────────────
# Shadow simulation (sun-angle raycasting)
# ─────────────────────────────────────────────
def simulate_shadows(dem: np.ndarray, sun_angle_deg: float = 20.0) -> np.ndarray:
    """
    Simulate cast shadows from a sun at a given elevation angle.
    Returns binary shadow mask (1 = in shadow).
    """
    H, W       = dem.shape
    shadow_map = np.zeros((H, W), dtype=np.float32)
    sun_slope  = np.tan(np.radians(sun_angle_deg))

    for row in range(H):
        max_z = dem[row, 0]
        for col in range(1, W):
            ray_z = max_z - sun_slope
            if dem[row, col] < ray_z:
                shadow_map[row, col] = 1.0
            else:
                max_z = dem[row, col]

    return shadow_map


# ─────────────────────────────────────────────
# Elevation aspect (facing direction)
# ─────────────────────────────────────────────
def calculate_aspect(dem: np.ndarray) -> np.ndarray:
    """Return aspect in degrees (0 = North, clockwise)."""
    dy, dx = np.gradient(dem)
    aspect = np.degrees(np.arctan2(-dy, dx)) % 360
    return aspect.astype(np.float32)


# ─────────────────────────────────────────────
# Main analysis function
# ─────────────────────────────────────────────
def analyze_terrain(input_path: str, output_dir: str) -> dict:
    """
    Run full terrain analysis on a DEM.
    Saves all layers as GeoTIFFs in output_dir.
    Returns a stats dict.
    """
    base = os.path.basename(input_path)

    with rasterio.open(input_path) as src:
        dem       = src.read(1).astype(np.float32)
        crs       = src.crs
        transform = src.transform
        res_x     = src.res[0]

    dem = np.nan_to_num(dem, nan=float(np.nanmin(dem)))

    slope        = calculate_slope(dem, resolution=float(res_x))
    craters, crater_mask = detect_craters(dem)
    boulders, boulder_mask = detect_boulders(slope)
    shadow_map   = simulate_shadows(dem, sun_angle_deg=20.0)
    aspect       = calculate_aspect(dem)

    shadow_pct   = float(np.sum(shadow_map) / shadow_map.size * 100)
    boulder_pct  = float(np.sum(boulder_mask > 0) / boulder_mask.size * 100)

    # ── Save all layers ──────────────────────
    def _save(name, data):
        path = os.path.join(output_dir, f"{name}_{base}")
        os.makedirs(output_dir, exist_ok=True)
        with rasterio.open(
            path, 'w', driver='GTiff',
            height=data.shape[0], width=data.shape[1],
            count=1, dtype=np.float32,
            crs=crs, transform=transform,
        ) as dst:
            dst.write(data.astype(np.float32), 1)

    _save("slope",   slope)
    _save("crater",  crater_mask)
    _save("boulder", boulder_mask)
    _save("shadow",  shadow_map)
    _save("aspect",  aspect)

    return {
        "slope_max":          round(float(np.max(slope)), 2),
        "slope_mean":         round(float(np.mean(slope)), 2),
        "slope_std":          round(float(np.std(slope)), 2),
        "craters_detected":   len(craters),
        "craters":            craters[:50],          # cap list size
        "boulders_detected":  len(boulders),
        "boulder_coverage":   f"{boulder_pct:.1f}%",
        "shadow_percentage":  f"{shadow_pct:.1f}%",
        "elevation_min":      round(float(np.min(dem)), 1),
        "elevation_max":      round(float(np.max(dem)), 1),
        "elevation_mean":     round(float(np.mean(dem)), 1),
    }
