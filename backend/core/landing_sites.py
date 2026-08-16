"""
ChandraVision – Safe Landing Site Selection
Ranks the top-N candidate landing sites using an A*-inspired
connected-component traversal over the hazard map.
"""
import os
import json
import numpy as np
import rasterio
import cv2


def find_landing_sites(hazard_path: str, top_n: int = 5, lander_radius_px: int = 6) -> list:
    """
    Identify the top-N safest landing sites.

    Algorithm:
    1. Threshold hazard map to safe regions (< 0.3)
    2. Erode to ensure the lander footprint fits
    3. Find connected components and score each
    4. Return top-N by (area DESC, hazard_score ASC)
    """
    with rasterio.open(hazard_path) as src:
        hazard_map = src.read(1).astype(np.float32)

    # Binary safe mask
    safe_mask = (hazard_map < 0.30).astype(np.uint8)

    # Erosion: ensures lander footprint fits
    kernel      = cv2.getStructuringElement(cv2.MORPH_ELLIPSE,
                    (lander_radius_px * 2 + 1, lander_radius_px * 2 + 1))
    safe_eroded = cv2.erode(safe_mask, kernel)

    n_labels, labels, stats, centroids = cv2.connectedComponentsWithStats(safe_eroded)

    sites = []
    for i in range(1, n_labels):
        area = int(stats[i, cv2.CC_STAT_AREA])
        if area < 20:                          # minimum viable footprint
            continue
        cx, cy = int(centroids[i][0]), int(centroids[i][1])
        if not (0 <= cy < hazard_map.shape[0] and 0 <= cx < hazard_map.shape[1]):
            continue

        hz_score = float(hazard_map[cy, cx])
        # Average hazard in a neighbourhood
        r  = lander_radius_px
        y0, y1 = max(0, cy-r), min(hazard_map.shape[0], cy+r)
        x0, x1 = max(0, cx-r), min(hazard_map.shape[1], cx+r)
        patch_hz = float(np.mean(hazard_map[y0:y1, x0:x1]))

        confidence  = round((1.0 - patch_hz) * 100, 1)
        area_m2     = area * 25                # each pixel = 5m × 5m
        footprint_m = round(lander_radius_px * 5.0, 1)

        if patch_hz < 0.10:
            recommendation = "Highly Recommended"
        elif patch_hz < 0.20:
            recommendation = "Recommended"
        elif patch_hz < 0.30:
            recommendation = "Acceptable"
        else:
            recommendation = "Not Recommended"

        sites.append({
            "id":             i,
            "x":              cx,
            "y":              cy,
            "lon":            round(cx * 5.0, 1),   # mock coordinates
            "lat":            round(cy * 5.0, 1),
            "hazard_score":   round(patch_hz, 4),
            "confidence":     confidence,
            "area_px":        area,
            "area_m2":        area_m2,
            "footprint_m":    footprint_m,
            "recommendation": recommendation,
        })

    # Sort: area DESC, hazard ASC
    sites.sort(key=lambda s: (-s["area_m2"], s["hazard_score"]))
    return sites[:top_n]
