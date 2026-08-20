/**
 * DatasetPage – Select one of 3 predefined mock datasets
 */
import React, { useEffect, useState } from 'react';
import {
  Box, Grid, Card, CardContent, CardActions, Typography, Button,
  Chip, CircularProgress, Alert, Divider,
} from '@mui/material';
import { Dataset, CheckCircle, Warning, Landscape } from '@mui/icons-material';
import { getDatasets, loadDataset, runPreprocess, previewUrl } from '../api/client';
import { usePipeline } from '../context/PipelineContext';

const HAZARD_COLORS = {
  Low:    'success',
  Medium: 'warning',
  High:   'error',
};

const TERRAIN_ICONS = {
  'Flat Mare Plain':   <Landscape sx={{ fontSize: 40, color: '#2E7D32' }} />,
  'Dense Impact Zone': <Warning   sx={{ fontSize: 40, color: '#F57F17' }} />,
  'Rough Highland Terrain': <Landscape sx={{ fontSize: 40, color: '#C62828' }} />,
};

export default function DatasetPage({ onNext }) {
  const { state, dispatch } = usePipeline();
  const [datasets, setDatasets] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [loadingKey, setLoadingKey] = useState(null);
  const [error,    setError]    = useState(null);
  const [imgKey,   setImgKey]   = useState(0);

  useEffect(() => {
    getDatasets()
      .then(r => setDatasets(r.data))
      .catch(() => setError('Cannot reach backend. Is the server running?'))
      .finally(() => setLoading(false));
  }, []);

  const handleLoad = async (key) => {
    setLoadingKey(key);
    setError(null);
    try {
      const res = await loadDataset(key);
      dispatch({ type: 'SET_DATASET', key, meta: res.data });

      // Run automatic preprocessing step
      const prepRes = await runPreprocess();
      dispatch({ type: 'SET_PREPROCESS', data: prepRes.data });

      setImgKey(k => k + 1);
    } catch (e) {
      setError(e?.response?.data?.detail || 'Failed to load dataset.');
    }
    setLoadingKey(null);
  };

  return (
    <Box sx={{ p: 3, overflowY: 'auto', height: '100%' }}>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" gutterBottom>Select Dataset</Typography>
        <Typography variant="body2" color="text.secondary">
          Choose one of three predefined synthetic lunar DEM datasets to begin the pipeline.
          No file upload is required.
        </Typography>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', pt: 8 }}>
          <CircularProgress />
        </Box>
      ) : (
        <Grid container spacing={2.5}>
          {datasets.map(ds => {
            const active = state.datasetKey === ds.key;
            return (
              <Grid item xs={12} md={4} key={ds.key}>
                <Card sx={{
                  height: '100%', display: 'flex', flexDirection: 'column',
                  outline: active ? '2px solid #FF6F00' : 'none',
                  outlineOffset: 2,
                }}>
                  {/* Preview image */}
                  <Box sx={{ height: 200, bgcolor: '#0b0f19', position: 'relative', overflow: 'hidden', borderRadius: '8px 8px 0 0' }}>
                    {ds.available ? (
                      <img
                        key={`${ds.key}-${imgKey}`}
                        src={active ? previewUrl(ds.key) : previewUrl(ds.key)}
                        alt={ds.label}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#fff' }}>
                        <Typography variant="caption">Dataset not found. Run generate_datasets.py</Typography>
                      </Box>
                    )}
                    <Chip
                      size="small"
                      label={ds.hazard_level + ' Hazard'}
                      color={HAZARD_COLORS[ds.hazard_level] ?? 'default'}
                      sx={{ position: 'absolute', top: 8, right: 8 }}
                    />
                    {active && (
                      <Chip
                        size="small"
                        icon={<CheckCircle sx={{ fontSize: '12px !important' }} />}
                        label="Active"
                        color="primary"
                        sx={{ position: 'absolute', top: 8, left: 8 }}
                      />
                    )}
                  </Box>

                  <CardContent sx={{ flexGrow: 1 }}>
                    <Typography variant="h6" gutterBottom>{ds.label}</Typography>
                    <Chip size="small" label={ds.terrain_type} variant="outlined" sx={{ mb: 1.5 }} />
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                      {ds.description}
                    </Typography>
                    <Divider sx={{ mb: 1.5 }} />
                    <Grid container spacing={1}>
                      {[['Dimensions', ds.dimensions], ['Resolution', ds.resolution]].map(([k, v]) => (
                        <Grid item xs={6} key={k}>
                          <Typography variant="caption" color="text.secondary" display="block">{k}</Typography>
                          <Typography variant="body2" fontWeight={600}>{v}</Typography>
                        </Grid>
                      ))}
                    </Grid>
                  </CardContent>

                  <CardActions sx={{ px: 2, pb: 2 }}>
                    <Button
                      fullWidth
                      variant={active ? 'outlined' : 'contained'}
                      color="primary"
                      disabled={!ds.available || loadingKey === ds.key}
                      onClick={() => handleLoad(ds.key)}
                      startIcon={loadingKey === ds.key ? <CircularProgress size={16} color="inherit" /> : null}
                    >
                      {loadingKey === ds.key ? 'Loading…' : active ? 'Reload Dataset' : 'Load Dataset'}
                    </Button>
                  </CardActions>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}

      {/* Active dataset meta panel */}
      {state.datasetMeta && (
        <Card sx={{ mt: 3 }}>
          <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="subtitle2">Loaded Dataset — {state.datasetMeta.label}</Typography>
              <Button variant="contained" size="small" onClick={onNext}>
                Proceed to Super Resolution
              </Button>
            </Box>
            <Grid container spacing={2}>
              {[
                ['Filename', state.datasetMeta.filename],
                ['Dimensions', `${state.datasetMeta.width} × ${state.datasetMeta.height} px`],
                ['Resolution', `${state.datasetMeta.resolution_x}m / pixel`],
                ['CRS', state.datasetMeta.crs],
                ['Elev. Min', `${state.datasetMeta.stats?.min_elevation?.toFixed(1)} m`],
                ['Elev. Max', `${state.datasetMeta.stats?.max_elevation?.toFixed(1)} m`],
                ['Elev. Mean', `${state.datasetMeta.stats?.mean_elevation?.toFixed(1)} m`],
                ['Elev. Range', `${state.datasetMeta.stats?.elevation_range?.toFixed(1)} m`],
              ].map(([k, v]) => (
                <Grid item xs={6} sm={3} key={k}>
                  <Typography variant="caption" color="text.secondary" display="block">{k}</Typography>
                  <Typography variant="body2" fontWeight={600}>{v}</Typography>
                </Grid>
              ))}
            </Grid>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
