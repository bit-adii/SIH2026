"""
ChandraVision – Hazard Fusion
Combines terrain layers into a single weighted hazard map.
Formula: H = 0.5·Slope + 0.3·Boulder + 0.2·Shadow
"""
import os
import numpy as np
import rasterio

from core.terrain import calculate_slope, detect_boulders, simulate_shadows


def generate_hazard_map(input_path: str, output_dir: str) -> dict:
    """
    Generate weighted hazard + confidence maps and save to output_dir.
    Returns a stats dict.
    """
    base = os.path.basename(input_path)

    with rasterio.open(input_path) as src:
        dem       = src.read(1).astype(np.float32)
        crs       = src.crs
        transform = src.transform
        res_x     = src.res[0]

    dem = np.nan_to_num(dem, nan=float(np.nanmin(dem)))

    # ── Compute or load layers ────────────────
    slope       = calculate_slope(dem, resolution=float(res_x))
    _, boulder_mask = detect_boulders(slope)
    shadow_map  = simulate_shadows(dem, sun_angle_deg=20.0)

    # ── Normalize to [0, 1] ──────────────────
    # Slope: 15° → 1.0 hazard
    slope_norm   = np.clip(slope / 15.0, 0.0, 1.0)
    boulder_norm = boulder_mask.astype(np.float32)
    shadow_norm  = shadow_map.astype(np.float32)

    # ── Weighted fusion ──────────────────────
    hazard = (0.5 * slope_norm) + (0.3 * boulder_norm) + (0.2 * shadow_norm)
    hazard = np.clip(hazard, 0.0, 1.0)

    # ── Confidence = inverse hazard, penalised by shadows ──
    confidence = (1.0 - hazard) * (1.0 - shadow_norm * 0.4)
    confidence = np.clip(confidence, 0.0, 1.0)

    # ── Save maps ─────────────────────────────
    def _save(name, data):
        path = os.path.join(output_dir, f"{name}_{base}")
        os.makedirs(output_dir, exist_ok=True)
        with rasterio.open(
            path, 'w', driver='GTiff',
            height=data.shape[0], width=data.shape[1],
            count=1, dtype=np.float32,
            crs=crs, transform=transform,
        ) as dst:
            dst.write(data, 1)

    _save("hazard",     hazard)
    _save("confidence", confidence)

    # ── Statistics ────────────────────────────
    total = hazard.size
    safe_pct  = float(np.sum(hazard < 0.3)  / total * 100)
    mod_pct   = float(np.sum((hazard >= 0.3) & (hazard < 0.6)) / total * 100)
    danger_pct= float(np.sum((hazard >= 0.6) & (hazard < 0.85)) / total * 100)
    vdanger_pct = float(np.sum(hazard >= 0.85) / total * 100)
    avg_conf  = float(np.mean(confidence) * 100)

    return {
        "safe_percent":           f"{safe_pct:.1f}",
        "moderate_percent":       f"{mod_pct:.1f}",
        "danger_percent":         f"{danger_pct:.1f}",
        "very_dangerous_percent": f"{vdanger_pct:.1f}",
        "avg_confidence":         f"{avg_conf:.1f}",
        "max_hazard":             round(float(np.max(hazard)), 4),
        "mean_hazard":            round(float(np.mean(hazard)), 4),
        "formula": "H = 0.5 × Slope + 0.3 × Boulder + 0.2 × Shadow",
        "weights": {"slope": 0.5, "boulder": 0.3, "shadow": 0.2},
    }
