/**
 * DashboardPage – Mission overview with live stats
 */
import React, { useEffect, useState } from 'react';
import {
  Box, Grid, Card, CardContent, Typography, Button, CircularProgress,
  Divider, LinearProgress, Chip,
} from '@mui/material';
import {
  Dataset, AutoFixHigh, Terrain, Warning, LocationOn, Speed, Timer, CheckCircle,
} from '@mui/icons-material';
import { getDashboard } from '../api/client';
import { usePipeline } from '../context/PipelineContext';

function StatCard({ icon, label, value, sub, color = '#FF6F00' }) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ pb: '12px !important' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 1.5 }}>
          <Box sx={{ p: 0.8, bgcolor: `${color}15`, borderRadius: 1.5, mr: 1.5, color }}>
            {icon}
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            {label}
          </Typography>
        </Box>
        <Typography variant="h5" sx={{ fontWeight: 700, color: 'text.primary', mb: 0.3 }}>
          {value ?? '–'}
        </Typography>
        {sub && <Typography variant="caption" color="text.secondary">{sub}</Typography>}
      </CardContent>
    </Card>
  );
}

const PIPELINE_STAGES = [
  { label: 'Dataset Loaded',       key: 'datasetKey'    },
  { label: 'Preprocessed',         key: 'preprocessDone'},
  { label: 'Super Resolution',     key: 'srDone'        },
  { label: 'Terrain Analysis',     key: 'terrainDone'   },
  { label: 'Hazard Map Generated', key: 'hazardDone'    },
  { label: 'Landing Sites Ranked', key: 'landingDone'   },
];

export default function DashboardPage({ onNavigate }) {
  const { state, dispatch } = usePipeline();
  const [dash, setDash]     = useState(null);
  const [loading, setLoading]= useState(false);

  const fetchDash = async () => {
    setLoading(true);
    try {
      const res = await getDashboard();
      setDash(res.data);
      dispatch({ type: 'SET_DASHBOARD', data: res.data });
    } catch { /* offline */ }
    setLoading(false);
  };

  useEffect(() => { fetchDash(); }, [state.landingDone]);

  const completed = PIPELINE_STAGES.filter(s => !!state[s.key]).length;
  const progress  = Math.round(completed / PIPELINE_STAGES.length * 100);

  return (
    <Box sx={{ p: 3, overflowY: 'auto', height: '100%' }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
        <Box>
          <Typography variant="h5" gutterBottom>Mission Dashboard</Typography>
          <Typography variant="body2" color="text.secondary">
            Real-time overview of the lunar hazard mapping pipeline
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button size="small" variant="outlined" onClick={fetchDash} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </Button>
          <Button size="small" variant="contained" onClick={() => onNavigate('dataset')}>
            {state.datasetKey ? 'Change Dataset' : 'Load Dataset'}
          </Button>
        </Box>
      </Box>

      {/* Stat cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} sm={4} md={2}>
          <StatCard icon={<Dataset fontSize="small" />} label="Mission Status"
            value={<Chip label={dash?.mission_status ?? 'Idle'} size="small" color={dash?.mission_status === 'Active' ? 'success' : 'default'} />} />
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <StatCard icon={<Dataset fontSize="small" />} label="Current Dataset"
            value={dash?.current_dataset ?? '–'} color="#1565C0"
            sub={dash?.hazard_level ? `Hazard: ${dash.hazard_level}` : undefined} />
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <StatCard icon={<Warning fontSize="small" />} label="Safe Area"
            value={dash?.safe_area ? `${dash.safe_area}%` : '–'} color="#2E7D32"
            sub="Of total terrain" />
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <StatCard icon={<LocationOn fontSize="small" />} label="Safe Sites"
            value={dash?.safe_sites ?? '–'} color="#6A1B9A"
            sub="Landing candidates" />
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <StatCard icon={<Speed fontSize="small" />} label="Avg Confidence"
            value={dash?.avg_confidence ? `${dash.avg_confidence}%` : '–'} color="#00838F"
            sub="Model confidence" />
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <StatCard icon={<Timer fontSize="small" />} label="Processing Time"
            value={dash?.processing_time ?? '–'} color="#E65100"
            sub="ESRGAN inference" />
        </Grid>
      </Grid>

      {/* Pipeline progress */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="subtitle2" gutterBottom>Pipeline Progress</Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
            <LinearProgress variant="determinate" value={progress}
              sx={{ flexGrow: 1, mr: 2, height: 8, borderRadius: 4 }} />
            <Typography variant="body2" sx={{ fontWeight: 700 }}>{progress}%</Typography>
          </Box>
          <Grid container spacing={1}>
            {PIPELINE_STAGES.map(s => (
              <Grid item key={s.key}>
                <Chip
                  size="small"
                  icon={<CheckCircle sx={{ fontSize: '14px !important' }} />}
                  label={s.label}
                  color={state[s.key] ? 'success' : 'default'}
                  variant={state[s.key] ? 'filled' : 'outlined'}
                />
              </Grid>
            ))}
          </Grid>
        </CardContent>
      </Card>

      {/* Terrain & Hazard quick stats */}
      {state.terrainData && (
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="subtitle2" gutterBottom>Terrain Statistics</Typography>
                <Divider sx={{ mb: 1.5 }} />
                {[
                  ['Max Slope',         `${state.terrainData.slope_max}°`],
                  ['Mean Slope',        `${state.terrainData.slope_mean}°`],
                  ['Craters Detected',  state.terrainData.craters_detected],
                  ['Boulders Detected', state.terrainData.boulders_detected],
                  ['Shadow Coverage',   state.terrainData.shadow_percentage],
                ].map(([k, v]) => (
                  <Box key={k} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                    <Typography variant="body2" color="text.secondary">{k}</Typography>
                    <Typography variant="body2" fontWeight={600}>{v}</Typography>
                  </Box>
                ))}
              </CardContent>
            </Card>
          </Grid>
          {state.hazardData && (
            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="subtitle2" gutterBottom>Hazard Distribution</Typography>
                  <Divider sx={{ mb: 1.5 }} />
                  {[
                    ['Safe',           `${state.hazardData.safe_percent}%`,           '#2E7D32'],
                    ['Moderate',       `${state.hazardData.moderate_percent}%`,        '#F57F17'],
                    ['Danger',         `${state.hazardData.danger_percent}%`,          '#E65100'],
                    ['Very Dangerous', `${state.hazardData.very_dangerous_percent}%`,  '#C62828'],
                    ['Avg Confidence', `${state.hazardData.avg_confidence}%`,          '#1565C0'],
                  ].map(([k, v, c]) => (
                    <Box key={k} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                      <Typography variant="body2" color="text.secondary">{k}</Typography>
                      <Typography variant="body2" fontWeight={600} sx={{ color: c }}>{v}</Typography>
                    </Box>
                  ))}
                </CardContent>
              </Card>
            </Grid>
          )}
        </Grid>
      )}

      {/* Quick actions */}
      <Card>
        <CardContent>
          <Typography variant="subtitle2" gutterBottom>Quick Actions</Typography>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 1 }}>
            <Button size="small" variant="outlined" onClick={() => onNavigate('dataset')}>Select Dataset</Button>
            <Button size="small" variant="outlined" onClick={() => onNavigate('superres')} disabled={!state.datasetKey}>Super Resolution</Button>
            <Button size="small" variant="outlined" onClick={() => onNavigate('terrain')} disabled={!state.srDone}>Terrain Analysis</Button>
            <Button size="small" variant="outlined" onClick={() => onNavigate('hazard')} disabled={!state.terrainDone}>Hazard Map</Button>
            <Button size="small" variant="outlined" onClick={() => onNavigate('landing')} disabled={!state.hazardDone}>Landing Sites</Button>
            <Button size="small" variant="outlined" onClick={() => onNavigate('viewer3d')} disabled={!state.datasetKey}>3D Viewer</Button>
            <Button size="small" variant="contained" onClick={() => onNavigate('report')} disabled={!state.landingDone}>Mission Report</Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
