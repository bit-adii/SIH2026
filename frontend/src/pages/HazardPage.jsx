/**
 * HazardPage – Weighted hazard map with formula display and confidence overlay
 * Fixes: broken category % expression, full 6-field point inspection
 */
import React, { useState } from 'react';
import {
  Box, Grid, Card, CardContent, Typography, Button, CircularProgress,
  Alert, Slider, Chip, Divider,
} from '@mui/material';
import { Warning, TouchApp } from '@mui/icons-material';
import { runHazardMap, layerUrl, explainPixel } from '../api/client';
import { usePipeline } from '../context/PipelineContext';

// Category key mapping (matches backend field names)
const CATEGORIES = [
  { label: 'Safe',           range: '< 0.3',      color: '#2E7D32', bg: '#E8F5E9', key: 'safe_percent'          },
  { label: 'Moderate',       range: '0.3 – 0.6',  color: '#F57F17', bg: '#FFF8E1', key: 'moderate_percent'      },
  { label: 'Danger',         range: '0.6 – 0.85', color: '#E65100', bg: '#FBE9E7', key: 'danger_percent'        },
  { label: 'Very Dangerous', range: '> 0.85',     color: '#C62828', bg: '#FFEBEE', key: 'very_dangerous_percent'},
];

// Explainable AI field definitions with thresholds for coloring
const EXPLAIN_FIELDS = [
  {
    key: 'elevation_m', label: 'Elevation', fmt: v => v != null ? `${v} m` : '–',
    color: () => 'default',
  },
  {
    key: 'slope_deg', label: 'Slope', fmt: v => `${v}°`,
    color: v => v > 20 ? 'error' : v > 10 ? 'warning' : 'success',
  },
  {
    key: 'crater_presence', label: 'Crater Presence', fmt: v => v > 0 ? 'Yes' : 'No',
    color: v => v > 0 ? 'error' : 'success',
  },
  {
    key: 'crater_radius_m', label: 'Crater Radius', fmt: v => v > 0 ? `~${v} m` : '–',
    color: v => v > 50 ? 'error' : v > 20 ? 'warning' : 'default',
  },
  {
    key: 'boulder_density', label: 'Boulder Density', fmt: v => v > 0 ? 'Present' : 'Clear',
    color: v => v > 0 ? 'warning' : 'success',
  },
  {
    key: 'shadow_factor', label: 'Shadow Coverage', fmt: v => v > 0 ? `${(v * 100).toFixed(0)}%` : '0%',
    color: v => v > 0.5 ? 'error' : v > 0 ? 'warning' : 'success',
  },
  {
    key: 'hazard_score', label: 'Hazard Score', fmt: v => v?.toFixed(4),
    color: v => v > 0.6 ? 'error' : v > 0.3 ? 'warning' : 'success',
  },
  {
    key: 'confidence', label: 'Confidence', fmt: v => `${v}%`,
    color: v => v > 70 ? 'success' : v > 40 ? 'warning' : 'error',
  },
];

export default function HazardPage({ onNext }) {
  const { state, dispatch } = usePipeline();
  const [running,  setRunning]  = useState(false);
  const [error,    setError]    = useState(null);
  const [opacity,  setOpacity]  = useState(0.85);
  const [showConf, setShowConf] = useState(false);
  const [imgKey,   setImgKey]   = useState(0);
  const [explain,  setExplain]  = useState(null);
  const [expLoading, setExpLoading] = useState(false);

  const run = async () => {
    setRunning(true); setError(null);
    try {
      const res = await runHazardMap();
      dispatch({ type: 'SET_HAZARD', data: res.data });
      setImgKey(k => k + 1);
    } catch (e) {
      setError(e?.response?.data?.detail || 'Hazard map generation failed.');
    }
    setRunning(false);
  };

  const handleClick = async (e) => {
    if (!state.hazardDone) return;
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

  const hz   = state.hazardData;
  const done = state.hazardDone;

  return (
    <Box sx={{ p: 3, overflowY: 'auto', height: '100%' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
        <Box>
          <Typography variant="h5" gutterBottom>Hazard Fusion Map</Typography>
          <Typography variant="body2" color="text.secondary">
            Weighted combination of terrain layers into a unified risk score. Click the map to inspect any pixel.
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" startIcon={running ? <CircularProgress size={16} color="inherit" /> : <Warning />}
            onClick={run} disabled={running || !state.terrainDone}>
            {running ? 'Computing…' : done ? 'Recompute' : 'Generate Hazard Map'}
          </Button>
          {done && <Button variant="outlined" onClick={onNext}>Next: Landing Sites</Button>}
        </Box>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Grid container spacing={2.5}>

        {/* Hazard map viewer */}
        <Grid item xs={12} md={8}>
          <Card sx={{ display: 'flex', flexDirection: 'column' }}>
            <CardContent sx={{ pb: '8px !important' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Typography variant="subtitle2">
                  {showConf ? 'Confidence Map' : 'Hazard Map'}
                </Typography>
                <Box sx={{ display: 'flex', gap: 1, ml: 'auto', alignItems: 'center' }}>
                  <Button size="small" variant={!showConf ? 'contained' : 'outlined'} onClick={() => setShowConf(false)}>Hazard</Button>
                  <Button size="small" variant={showConf ? 'contained' : 'outlined'} onClick={() => setShowConf(true)} disabled={!done}>Confidence</Button>
                </Box>
                <Box sx={{ width: 140, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Typography variant="caption" color="text.secondary" noWrap>Opacity</Typography>
                  <Slider size="small" value={opacity} min={0.1} max={1} step={0.05}
                    onChange={(_, v) => setOpacity(v)} />
                </Box>
              </Box>
            </CardContent>
            <Box
              sx={{
                bgcolor: '#0b0f19', height: 420,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: done ? 'crosshair' : 'default',
                position: 'relative',
              }}
              onClick={handleClick}
            >
              {done ? (
                <img
                  key={`${showConf ? 'confidence' : 'hazard'}-${imgKey}`}
                  src={layerUrl(showConf ? 'confidence' : 'hazard')}
                  alt="Hazard Map"
                  style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', opacity }}
                />
              ) : running ? (
                <CircularProgress />
              ) : (
                <Typography variant="caption" color="grey.600">Generate hazard map to view</Typography>
              )}
              {expLoading && (
                <Box sx={{ position: 'absolute', top: 8, right: 8,
                  bgcolor: 'rgba(0,0,0,0.7)', borderRadius: 1, px: 1.5, py: 0.5 }}>
                  <Typography variant="caption" sx={{ color: '#fff' }}>Inspecting…</Typography>
                </Box>
              )}
              {done && (
                <Box sx={{ position: 'absolute', bottom: 8, left: 8,
                  bgcolor: 'rgba(0,0,0,0.65)', borderRadius: 1, px: 1.5, py: 0.5 }}>
                  <Typography variant="caption" sx={{ color: '#ccc' }}>
                    Click any point to inspect its values
                  </Typography>
                </Box>
              )}
            </Box>
          </Card>
        </Grid>

        {/* Right panel */}
        <Grid item xs={12} md={4}>

          {/* Fusion formula */}
          <Card sx={{ mb: 2, bgcolor: '#1A2332', color: '#fff' }}>
            <CardContent>
              <Typography variant="subtitle2" color="rgba(255,255,255,0.7)" gutterBottom>
                Fusion Formula
              </Typography>
              <Typography variant="h6" sx={{ fontFamily: 'monospace', letterSpacing: 1, mb: 1 }}>
                H = 0.5·S + 0.3·B + 0.2·Sh
              </Typography>
              <Divider sx={{ borderColor: 'rgba(255,255,255,0.15)', mb: 1.5 }} />
              {[['S = Slope', '0.5'], ['B = Boulders', '0.3'], ['Sh = Shadows', '0.2']].map(([l, w]) => (
                <Box key={l} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.3 }}>
                  <Typography variant="body2" color="rgba(255,255,255,0.6)">{l}</Typography>
                  <Chip size="small" label={`w = ${w}`}
                    sx={{ color: '#fff', borderColor: 'rgba(255,255,255,0.3)' }} variant="outlined" />
                </Box>
              ))}
            </CardContent>
          </Card>

          {/* Risk category legend — FIX: use direct key lookup */}
          <Card sx={{ mb: 2 }}>
            <CardContent>
              <Typography variant="subtitle2" gutterBottom>Risk Categories</Typography>
              {CATEGORIES.map(c => (
                <Box key={c.label}
                  sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    py: 0.7, px: 1, mb: 0.5, borderRadius: 1, bgcolor: c.bg }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: c.color }} />
                    <Typography variant="body2" fontWeight={600} color={c.color}>{c.label}</Typography>
                  </Box>
                  <Box sx={{ textAlign: 'right' }}>
                    <Typography variant="caption" color="text.secondary">{c.range}</Typography>
                    {/* FIX: direct key lookup instead of the broken find() chain */}
                    {hz && (
                      <Typography variant="body2" fontWeight={700} color={c.color} display="block">
                        {hz[c.key] ?? '–'}%
                      </Typography>
                    )}
                  </Box>
                </Box>
              ))}
            </CardContent>
          </Card>

          {/* Hazard stats */}
          {hz && (
            <Card sx={{ mb: 2 }}>
              <CardContent>
                <Typography variant="subtitle2" gutterBottom>Hazard Statistics</Typography>
                <Divider sx={{ mb: 1.5 }} />
                {[
                  ['Safe Area',      `${hz.safe_percent}%`],
                  ['Moderate',       `${hz.moderate_percent}%`],
                  ['Danger',         `${hz.danger_percent}%`],
                  ['Very Dangerous', `${hz.very_dangerous_percent}%`],
                  ['Avg Confidence', `${hz.avg_confidence}%`],
                  ['Mean Hazard',    hz.mean_hazard],
                  ['Max Hazard',     hz.max_hazard],
                ].map(([k, v]) => (
                  <Box key={k} sx={{ display: 'flex', justifyContent: 'space-between',
                    py: 0.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                    <Typography variant="body2" color="text.secondary">{k}</Typography>
                    <Typography variant="body2" fontWeight={600}>{v}</Typography>
                  </Box>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Explainable AI point inspection — FIX: all 8 fields with colour-coded chips */}
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 1 }}>
                <TouchApp fontSize="small" color="primary" />
                <Typography variant="subtitle2">Point Inspection</Typography>
              </Box>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
                Click any point on the hazard map to inspect all computed values.
              </Typography>
              {explain ? (
                <Box>
                  {EXPLAIN_FIELDS.map(f => {
                    const val = explain[f.key];
                    return (
                      <Box key={f.key}
                        sx={{ display: 'flex', justifyContent: 'space-between',
                          alignItems: 'center', py: 0.5,
                          borderBottom: '1px solid', borderColor: 'divider' }}>
                        <Typography variant="body2" color="text.secondary">{f.label}</Typography>
                        <Chip size="small" label={f.fmt(val)} color={f.color(val)} />
                      </Box>
                    );
                  })}
                </Box>
              ) : (
                <Box sx={{ p: 2, border: '1px dashed', borderColor: 'divider',
                  borderRadius: 1, textAlign: 'center' }}>
                  <Typography variant="caption" color="text.secondary">
                    {done ? 'Click on the map above' : 'Generate hazard map first'}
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
