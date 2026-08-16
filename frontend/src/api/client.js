/**
 * ChandraVision – Centralized Axios API Client
 */
import axios from 'axios';

const API = axios.create({
  baseURL: 'http://localhost:8000',
  timeout: 120000,  // 2 min for heavy inference
});

export default API;

// ── Endpoints ─────────────────────────────────────────────
export const getDatasets         = ()       => API.get('/datasets');
export const loadDataset         = (key)    => API.post('/load-dataset', { dataset: key });
export const runPreprocess       = ()       => API.post('/preprocess');
export const runSuperResolution  = ()       => API.post('/super-resolution');
export const runTerrainAnalysis  = ()       => API.post('/terrain-analysis');
export const runHazardMap        = ()       => API.post('/hazard-map');
export const runLandingSites     = ()       => API.post('/landing-sites');
export const getDashboard        = ()       => API.get('/dashboard');
export const explainPixel        = (x, y)  => API.get('/explain', { params: { x, y } });

// Image endpoints return URLs (used directly in <img>)
export const previewUrl   = (dataset)     => `http://localhost:8000/preview?dataset=${dataset}`;
export const previewSrUrl = ()            => `http://localhost:8000/preview-sr`;
export const layerUrl     = (type)        => `http://localhost:8000/layer?layer_type=${type}`;
export const reportPdfUrl = ()            => `http://localhost:8000/mission-report`;
export const reportJsonUrl= ()            => `http://localhost:8000/mission-report/json`;
