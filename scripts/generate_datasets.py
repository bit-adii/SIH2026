"""
ChandraVision – Mock Dataset Generator
Generates 3 distinct synthetic lunar DEMs for the pipeline.
Run once: python scripts/generate_datasets.py
"""
import numpy as np
import rasterio
from rasterio.transform import from_origin
import os, sys

OUTPUT_DIR = os.path.join(os.path.dirname(__file__), '..', 'datasets', 'mock_dem')

# ─────────────────────────────────────────────
# Perlin-noise terrain base
# ─────────────────────────────────────────────
def _smooth(t):
    return 6*t**5 - 15*t**4 + 10*t**3

def perlin2d(shape, res):
    delta = (res[0] / shape[0], res[1] / shape[1])
    d     = (shape[0] // res[0], shape[1] // res[1])
    grid  = np.mgrid[0:res[0]:delta[0], 0:res[1]:delta[1]].transpose(1, 2, 0) % 1
    angles    = 2 * np.pi * np.random.rand(res[0]+1, res[1]+1)
    gradients = np.dstack((np.cos(angles), np.sin(angles)))
    g00 = gradients[:-1, :-1].repeat(d[0], 0).repeat(d[1], 1)
    g10 = gradients[1:,  :-1].repeat(d[0], 0).repeat(d[1], 1)
    g01 = gradients[:-1, 1: ].repeat(d[0], 0).repeat(d[1], 1)
    g11 = gradients[1:,  1: ].repeat(d[0], 0).repeat(d[1], 1)
    n00 = np.sum(grid * g00, 2)
    n10 = np.sum(np.dstack((grid[:,:,0]-1, grid[:,:,1]  )) * g10, 2)
    n01 = np.sum(np.dstack((grid[:,:,0],   grid[:,:,1]-1)) * g01, 2)
    n11 = np.sum(np.dstack((grid[:,:,0]-1, grid[:,:,1]-1)) * g11, 2)
    t   = _smooth(grid)
    n0  = n00*(1-t[:,:,0]) + t[:,:,0]*n10
    n1  = n01*(1-t[:,:,0]) + t[:,:,0]*n11
    return np.sqrt(2) * ((1-t[:,:,1])*n0 + t[:,:,1]*n1)

# ─────────────────────────────────────────────
# Crater stamp
# ─────────────────────────────────────────────
def stamp_craters(dem, n, min_r, max_r, depth_factor=0.35):
    H, W = dem.shape
    for _ in range(n):
        cx = np.random.randint(0, W)
        cy = np.random.randint(0, H)
        r  = np.random.randint(min_r, max_r)
        d  = r * depth_factor * np.random.uniform(0.6, 1.4)
        yy, xx   = np.ogrid[-cy:H-cy, -cx:W-cx]
        dist_sq  = xx*xx + yy*yy
        # Bowl
        mask  = dist_sq <= r**2
        bowl  = d * (dist_sq / r**2 - 1.0)
        dem[mask] += bowl[mask]
        # Ejecta rim
        rim_mask = (dist_sq > r**2) & (dist_sq <= (r*1.25)**2)
        rim_val  = d * 0.18 * (1.0 - (dist_sq - r**2) / ((r*1.25)**2 - r**2))
        dem[rim_mask] += rim_val[rim_mask]
    return dem

# ─────────────────────────────────────────────
# Save helper
# ─────────────────────────────────────────────
def save_tif(dem, path, resolution=5.0):
    transform = from_origin(0.0, dem.shape[0] * resolution, resolution, resolution)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with rasterio.open(
        path, 'w', driver='GTiff',
        height=dem.shape[0], width=dem.shape[1],
        count=1, dtype=np.float32,
        crs='+proj=latlong', transform=transform,
    ) as dst:
        dst.write(dem.astype(np.float32), 1)
    print(f"  OK Saved {os.path.basename(path)}")

# ─────────────────────────────────────────────
# Dataset 1: Landing Zone Easy
#   Mostly flat, few shallow craters, low hazard
# ─────────────────────────────────────────────
def gen_landing_zone_easy(seed=42):
    np.random.seed(seed)
    SZ = 512
    # Very gentle base terrain
    base = perlin2d((SZ, SZ), (4, 4)) * 8.0
    base += perlin2d((SZ, SZ), (8, 8)) * 3.0
    dem  = base + 1500.0
    # Few small, shallow craters
    dem  = stamp_craters(dem, n=6,  min_r=8,  max_r=20, depth_factor=0.15)
    dem  = stamp_craters(dem, n=15, min_r=3,  max_r=8,  depth_factor=0.10)
    return dem

# ─────────────────────────────────────────────
# Dataset 2: Crater Field
#   Dense craters, medium slopes, medium hazard
# ─────────────────────────────────────────────
def gen_crater_field(seed=99):
    np.random.seed(seed)
    SZ = 512
    base = perlin2d((SZ, SZ), (8, 8)) * 20.0
    base += perlin2d((SZ, SZ), (16,16)) * 8.0
    dem  = base + 1500.0
    # Many craters of varying sizes
    dem  = stamp_craters(dem, n=12, min_r=20, max_r=55, depth_factor=0.30)
    dem  = stamp_craters(dem, n=35, min_r=10, max_r=25, depth_factor=0.25)
    dem  = stamp_craters(dem, n=60, min_r=3,  max_r=12, depth_factor=0.20)
    return dem

# ─────────────────────────────────────────────
# Dataset 3: Rocky Highlands
#   Rough terrain, large craters, high slopes, high hazard
# ─────────────────────────────────────────────
def gen_rocky_highlands(seed=7):
    np.random.seed(seed)
    SZ = 512
    base  = perlin2d((SZ, SZ), (4, 4))  * 80.0
    base += perlin2d((SZ, SZ), (8, 8))  * 35.0
    base += perlin2d((SZ, SZ), (16,16)) * 15.0
    base += perlin2d((SZ, SZ), (32,32)) * 5.0
    dem   = base + 1500.0
    # Large and small craters combined
    dem   = stamp_craters(dem, n=5,  min_r=40, max_r=80, depth_factor=0.40)
    dem   = stamp_craters(dem, n=18, min_r=15, max_r=40, depth_factor=0.35)
    dem   = stamp_craters(dem, n=50, min_r=4,  max_r=15, depth_factor=0.25)
    return dem

# ─────────────────────────────────────────────
# Main
# ─────────────────────────────────────────────
if __name__ == '__main__':
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    print("Generating ChandraVision Mock Datasets...\n")

    datasets = [
        ("landing_zone_easy.tif", gen_landing_zone_easy),
        ("crater_field.tif",      gen_crater_field),
        ("rocky_highlands.tif",   gen_rocky_highlands),
    ]

    for fname, gen_fn in datasets:
        print(f"  -> {fname}")
        dem  = gen_fn()
        path = os.path.join(OUTPUT_DIR, fname)
        save_tif(dem, path)

    print("\nAll datasets generated successfully.")
