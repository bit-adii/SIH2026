"""
ChandraVision – Central configuration
"""
import os

BASE_DIR       = os.path.dirname(os.path.abspath(__file__))
DATASETS_DIR   = os.path.join(BASE_DIR, '..', 'datasets')

MOCK_DEM_DIR   = os.path.join(DATASETS_DIR, 'mock_dem')
PROCESSED_DIR  = os.path.join(DATASETS_DIR, 'processed')
HAZARDS_DIR    = os.path.join(DATASETS_DIR, 'hazards')
LANDING_DIR    = os.path.join(DATASETS_DIR, 'landing')
REPORTS_DIR    = os.path.join(DATASETS_DIR, 'reports')

# Create dirs on import
for _d in [MOCK_DEM_DIR, PROCESSED_DIR, HAZARDS_DIR, LANDING_DIR, REPORTS_DIR]:
    os.makedirs(_d, exist_ok=True)

# Registered mock datasets
MOCK_DATASETS = {
    "landing_zone_easy": {
        "filename": "landing_zone_easy.tif",
        "label": "Landing Zone Easy",
        "terrain_type": "Flat Mare Plain",
        "hazard_level": "Low",
        "description": "Mostly flat terrain with few shallow craters. Ideal for initial landing site evaluation.",
        "resolution": "5m/px",
        "dimensions": "512×512"
    },
    "crater_field": {
        "filename": "crater_field.tif",
        "label": "Crater Field",
        "terrain_type": "Dense Impact Zone",
        "hazard_level": "Medium",
        "description": "Dense population of craters of varying sizes with medium slopes and complex topology.",
        "resolution": "5m/px",
        "dimensions": "512×512"
    },
    "rocky_highlands": {
        "filename": "rocky_highlands.tif",
        "label": "Rocky Highlands",
        "terrain_type": "Rough Highland Terrain",
        "hazard_level": "High",
        "description": "Rugged highland terrain with high slopes, large craters, and significant boulder fields.",
        "resolution": "5m/px",
        "dimensions": "512×512"
    }
}
