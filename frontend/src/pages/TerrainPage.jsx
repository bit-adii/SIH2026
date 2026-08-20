/**
 * TerrainPage – Terrain analysis with interactive layer tabs and Explainable AI
 */
import React, { useState } from 'react';
import {
  Box, Grid, Card, CardContent, Typography, Button, CircularProgress,
  Alert, Tabs, Tab, Paper, Divider, Chip,
} from '@mui/material';
import { Terrain, TouchApp } from '@mui/icons-material';
import { runTerrainAnalysis, layerUrl, explainPixel } from '../api/client';
import { usePipeline } from '../context/PipelineContext';

const LAYERS = [
  { id: 'slope',   label: 'Slope Map',    description: 'Terrain slope in degrees derived from elevation gradient.' },
  { id: 'crater',  label: 'Crater Map',   description: 'Impact craters detected via Hough circle transform.' },
  { id: 'boulder', label: 'Boulder Map',  description: 'High-slope connected blobs indicating boulder fields.' },
  { id: 'shadow',  label: 'Shadow Map',   description: 'Permanently shadowed regions (sun elevation 20°).' },
];

export default function TerrainPage({ onNext }) {
  const { state, dispatch } = usePipeline();
  const [running,  setRunning]  = useState(false);
  const [error,    setError]    = useState(null);
  const [tab,      setTab]      = useState(0);
  const [imgKey,   setImgKey]   = useState(0);
  const [explain,  setExplain]  = useState(null);
  const [expLoading, setExpLoading] = useState(false);

  const run = async () => {
    setRunning(true); setError(null);
    try {
      const res = await runTerrainAnalysis();
      dispatch({ type: 'SET_TERRAIN', data: res.data });
      setImgKey(k => k + 1);
    } catch (e) {
      setError(e?.response?.data?.detail || 'Terrain analysis failed.');
    }
    setRunning(false);
  };

  const handleImgClick = async (e) => {
    if (!state.terrainDone) return;
    const rect = e.target.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top)  / rect.height;
    setExpLoading(true);
    try {
      const res = await explainPixel(x, y);
      setExplain(res.data);
    } catch { /* silent */ }
    setExpLoading(false);
  };

  const ta   = state.terrainData;
  const done = state.terrainDone;

  return (
    <Box sx={{ p: 3, overflowY: 'auto', height: '100%' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
        <Box>
          <Typography variant="h5" gutterBottom>Terrain Analysis</Typography>
          <Typography variant="body2" color="text.secondary">
            Extract slope, craters, boulders, and shadow layers from the super-resolved 1m DEM.
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" startIcon={running ? <CircularProgress size={16} color="inherit" /> : <Terrain />}
            onClick={run} disabled={running || !state.srDone}>
            {running ? 'Analyzing…' : done ? 'Re-analyze' : 'Run Terrain Analysis'}
          </Button>
          {done && <Button variant="outlined" onClick={onNext}>Next: Hazard Map</Button>}
        </Box>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Grid container spacing={2.5} sx={{ flexGrow: 1 }}>

        {/* Layer viewer */}
        <Grid item xs={12} md={8}>
          <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
              <Tabs value={tab} onChange={(_, v) => setTab(v)}>
                {LAYERS.map((l, i) => <Tab key={l.id} label={l.label} />)}
              </Tabs>
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ px: 2, pt: 1, pb: 0.5 }}>
              {LAYERS[tab].description}
              {done && ' · Click on the image to inspect pixel values.'}
            </Typography>
            <Box
              sx={{ flexGrow: 1, bgcolor: '#0b0f19', display: 'flex', alignItems: 'center',
                    justifyContent: 'center', minHeight: 380, cursor: done ? 'crosshair' : 'default',
                    position: 'relative' }}
              onClick={handleImgClick}
            >
              {done ? (
                <img
                  key={`${LAYERS[tab].id}-${imgKey}`}
                  src={layerUrl(LAYERS[tab].id)}
                  alt={LAYERS[tab].label}
                  style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block' }}
                />
              ) : running ? (
                <CircularProgress />
              ) : (
                <Typography variant="caption" color="grey.600">Run terrain analysis to view layers</Typography>
              )}
              {expLoading && (
                <Box sx={{ position: 'absolute', top: 8, right: 8, bgcolor: 'rgba(0,0,0,0.6)', borderRadius: 1, px: 1.5, py: 0.5 }}>
                  <Typography variant="caption" color="#fff">Loading…</Typography>
                </Box>
              )}
            </Box>
          </Card>
        </Grid>

        {/* Stats + Explainable AI */}
        <Grid item xs={12} md={4}>
          {ta && (
            <Card sx={{ mb: 2 }}>
              <CardContent>
                <Typography variant="subtitle2" gutterBottom>Global Statistics</Typography>
                <Divider sx={{ mb: 1.5 }} />
                {[
                  ['Max Slope',         `${ta.slope_max}°`],
                  ['Mean Slope',        `${ta.slope_mean}°`],
                  ['Slope Std',         `${ta.slope_std}°`],
                  ['Craters Detected',  ta.craters_detected],
                  ['Boulders Detected', ta.boulders_detected],
                  ['Boulder Coverage',  ta.boulder_coverage],
                  ['Shadow Coverage',   ta.shadow_percentage],
                  ['Elev. Min',         `${ta.elevation_min}m`],
                  ['Elev. Max',         `${ta.elevation_max}m`],
                ].map(([k, v]) => (
                  <Box key={k} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.6, borderBottom: '1px solid', borderColor: 'divider' }}>
                    <Typography variant="body2" color="text.secondary">{k}</Typography>
                    <Typography variant="body2" fontWeight={600}>{v}</Typography>
                  </Box>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 1 }}>
                <TouchApp fontSize="small" color="primary" />
                <Typography variant="subtitle2">Explainable AI — Pixel Inspector</Typography>
              </Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                Click any point on the terrain map to inspect all computed properties.
              </Typography>
              {explain ? (
                <Box>
                  {[
                    {
                      label: 'Elevation',
                      val: explain.elevation_m != null ? `${explain.elevation_m} m` : '–',
                      color: 'default',
                    },
                    {
                      label: 'Slope',
                      val: `${explain.slope_deg}°`,
                      color: explain.slope_deg > 20 ? 'error' : explain.slope_deg > 10 ? 'warning' : 'success',
                    },
                    {
                      label: 'Crater Presence',
                      val: explain.crater_presence > 0 ? 'Yes' : 'No',
                      color: explain.crater_presence > 0 ? 'error' : 'success',
                    },
                    {
                      label: 'Crater Radius',
                      val: explain.crater_radius_m > 0 ? `~${explain.crater_radius_m} m` : '–',
                      color: explain.crater_radius_m > 50 ? 'error' : explain.crater_radius_m > 20 ? 'warning' : 'default',
                    },
                    {
                      label: 'Boulder Density',
                      val: explain.boulder_density > 0 ? 'Present' : 'Clear',
                      color: explain.boulder_density > 0 ? 'warning' : 'success',
                    },
                    {
                      label: 'Shadow Coverage',
                      val: explain.shadow_factor > 0 ? `${(explain.shadow_factor * 100).toFixed(0)}%` : '0%',
                      color: explain.shadow_factor > 0.5 ? 'error' : explain.shadow_factor > 0 ? 'warning' : 'success',
                    },
                    {
                      label: 'Hazard Score',
                      val: explain.hazard_score?.toFixed(4),
                      color: explain.hazard_score > 0.6 ? 'error' : explain.hazard_score > 0.3 ? 'warning' : 'success',
                    },
                    {
                      label: 'Confidence',
                      val: `${explain.confidence}%`,
                      color: explain.confidence > 70 ? 'success' : 'warning',
                    },
                  ].map(({ label, val, color }) => (
                    <Box key={label} sx={{ display: 'flex', justifyContent: 'space-between',
                      alignItems: 'center', py: 0.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                      <Typography variant="body2" color="text.secondary">{label}</Typography>
                      <Chip size="small" label={val} color={color} />
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ p: 2, border: '1px dashed', borderColor: 'divider', borderRadius: 1, textAlign: 'center' }}>
                  <Typography variant="caption" color="text.secondary">
                    {done ? 'Click on the map to inspect a pixel' : 'Run analysis first'}
                  </Typography>
                </Box>
              )}
            </CardContent>
          </Card>

        </Grid>
      </Grid>
    </Box>
  );
}
