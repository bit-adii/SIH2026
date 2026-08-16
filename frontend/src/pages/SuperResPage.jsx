/**
 * SuperResPage – AI Super Resolution with:
 *   • Drag-to-compare slider (Original vs SR)
 *   • Difference Map tab
 *   • Elevation Profile (click 2 points on the image)
 *   • Live metrics panel
 */
import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  Box, Grid, Card, CardContent, Typography, Button, CircularProgress,
  Alert, Chip, Divider, Tabs, Tab, Tooltip,
} from '@mui/material';
import { AutoFixHigh, Info } from '@mui/icons-material';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartTooltip,
  Legend, ResponsiveContainer,
} from 'recharts';
import { runSuperResolution, previewUrl, previewSrUrl, layerUrl } from '../api/client';
import API from '../api/client';
import { usePipeline } from '../context/PipelineContext';

// ── Processing stage list ────────────────────────────────────
const STAGES = [
  'Bicubic ×4 Upscale',
  'Unsharp Masking',
  'Laplacian Detail Injection',
  'Crater Rim Sharpening',
  'Local Contrast Enhancement (CLAHE)',
  'Micro-Texture Synthesis',
  'Elevation Continuity Guard',
];

// ─────────────────────────────────────────────────────────────
// Drag-to-compare slider component
// ─────────────────────────────────────────────────────────────
function CompareSlider({ beforeSrc, afterSrc, height = 440 }) {
  const containerRef = useRef(null);
  const [pos, setPos]         = useState(50);   // percent
  const [dragging, setDragging] = useState(false);

  const updatePos = useCallback((clientX) => {
    if (!containerRef.current) return;
    const rect  = containerRef.current.getBoundingClientRect();
    const pct   = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1) * 100;
    setPos(pct);
  }, []);

  const onMouseDown = (e) => { e.preventDefault(); setDragging(true); };
  const onMouseMove = useCallback((e) => { if (dragging) updatePos(e.clientX); }, [dragging, updatePos]);
  const onMouseUp   = useCallback(() => setDragging(false), []);

  useEffect(() => {
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup',   onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup',   onMouseUp);
    };
  }, [onMouseMove, onMouseUp]);

  return (
    <Box
      ref={containerRef}
      sx={{ position: 'relative', overflow: 'hidden', height, bgcolor: '#0b0f19',
            cursor: dragging ? 'ew-resize' : 'col-resize', userSelect: 'none' }}
    >
      {/* After (SR) – full width, clipped right */}
      <Box sx={{ position: 'absolute', inset: 0 }}>
        {afterSrc && (
          <img src={afterSrc} alt="Super Resolved"
            style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
        )}
      </Box>

      {/* Before (Original) – clipped to slider position */}
      <Box sx={{
        position: 'absolute', inset: 0,
        clipPath: `inset(0 ${100 - pos}% 0 0)`,
      }}>
        {beforeSrc && (
          <img src={beforeSrc} alt="Original DEM"
            style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
        )}
      </Box>

      {/* Divider handle */}
      <Box
        onMouseDown={onMouseDown}
        sx={{
          position: 'absolute', top: 0, bottom: 0,
          left: `${pos}%`, transform: 'translateX(-50%)',
          width: 3, bgcolor: '#FF6F00', cursor: 'ew-resize', zIndex: 10,
        }}
      >
        {/* Handle knob */}
        <Box sx={{
          position: 'absolute', top: '50%', left: '50%',
          transform: 'translate(-50%, -50%)',
          width: 32, height: 32, borderRadius: '50%',
          bgcolor: '#FF6F00', border: '2px solid #fff',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 2px 8px rgba(0,0,0,0.6)',
        }}>
          <Typography sx={{ color: '#fff', fontSize: '10px', fontWeight: 700, lineHeight: 1 }}>⇔</Typography>
        </Box>
      </Box>

      {/* Labels */}
      <Chip label="Original 5m" size="small"
        sx={{ position: 'absolute', top: 10, left: 10, bgcolor: 'rgba(0,0,0,0.7)', color: '#fff', fontSize: '0.7rem' }} />
      <Chip label="SR 1.25m" size="small" color="primary"
        sx={{ position: 'absolute', top: 10, right: 10, fontSize: '0.7rem' }} />
    </Box>
  );
}

// ─────────────────────────────────────────────────────────────
// Elevation Profile component (click 2 points on image)
// ─────────────────────────────────────────────────────────────
function ElevationProfile({ srDone }) {
  const [points,  setPoints]  = useState([]);     // [{x,y}] in fractions
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);
  const imgRef = useRef(null);

  const handleClick = async (e) => {
    if (!srDone) return;
    const rect = imgRef.current.getBoundingClientRect();
    const xf   = (e.clientX - rect.left)  / rect.width;
    const yf   = (e.clientY - rect.top)   / rect.height;
    const newPts = [...points, { x: xf, y: yf }].slice(-2);
    setPoints(newPts);

    if (newPts.length === 2) {
      setLoading(true); setError(null);
      try {
        const [p0, p1] = newPts;
        const res = await API.get('/elevation-profile', {
          params: { x0: p0.x, y0: p0.y, x1: p1.x, y1: p1.y, n: 128 },
        });
        setProfile(res.data);
      } catch (e) {
        setError(e?.response?.data?.detail || 'Profile failed.');
      }
      setLoading(false);
    }
  };

  const chartData = profile?.distances_m?.map((d, i) => ({
    dist:     Math.round(d),
    original: profile.original_m[i],
    sr:       profile.sr_m[i],
  }));

  return (
    <Box>
      {/* Image with click-to-select-points */}
      <Box sx={{ position: 'relative', bgcolor: '#0b0f19', height: 260 }}>
        <img
          ref={imgRef}
          src={previewSrUrl()}
          alt="SR DEM (click to select profile points)"
          onClick={handleClick}
          style={{ width: '100%', height: '100%', objectFit: 'contain',
                   cursor: srDone ? 'crosshair' : 'default', display: 'block' }}
        />
        {/* Marker dots */}
        {points.map((p, i) => (
          <Box key={i} sx={{
            position: 'absolute', pointerEvents: 'none',
            left: `${p.x * 100}%`, top: `${p.y * 100}%`,
            transform: 'translate(-50%, -50%)',
            width: 12, height: 12, borderRadius: '50%',
            bgcolor: i === 0 ? '#00E676' : '#FF6F00',
            border: '2px solid #fff', boxShadow: '0 0 4px rgba(0,0,0,0.8)',
          }} />
        ))}
        {/* Line between points */}
        {points.length === 2 && (
          <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
            <line
              x1={`${points[0].x * 100}%`} y1={`${points[0].y * 100}%`}
              x2={`${points[1].x * 100}%`} y2={`${points[1].y * 100}%`}
              stroke="#FF6F00" strokeWidth="2" strokeDasharray="5,3" />
          </svg>
        )}
        <Box sx={{ position: 'absolute', bottom: 8, left: 8, bgcolor: 'rgba(0,0,0,0.65)', borderRadius: 1, px: 1, py: 0.4 }}>
          <Typography variant="caption" sx={{ color: '#ccc' }}>
            {!srDone ? 'Run SR first' : points.length === 0 ? 'Click to set start point' : points.length === 1 ? 'Click to set end point' : 'Profile ready — click to reset'}
          </Typography>
        </Box>
      </Box>

      {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}

      {/* Chart */}
      {loading && <Box sx={{ p: 2, display: 'flex', justifyContent: 'center' }}><CircularProgress size={24} /></Box>}
      {chartData && (
        <Box sx={{ mt: 2 }}>
          <Typography variant="caption" color="text.secondary" gutterBottom display="block">
            Elevation Cross-Section — {profile.distances_m.at(-1)} m transect
          </Typography>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#DDE2EB" />
              <XAxis dataKey="dist" label={{ value: 'Distance (m)', position: 'insideBottom', offset: -4, fontSize: 11 }} tick={{ fontSize: 10 }} />
              <YAxis domain={['auto', 'auto']} label={{ value: 'Elevation (m)', angle: -90, position: 'insideLeft', fontSize: 11 }} tick={{ fontSize: 10 }} />
              <RechartTooltip
                formatter={(v, n) => [`${v.toFixed(1)} m`, n === 'sr' ? 'SR 1m' : 'Original 5m']}
                labelFormatter={v => `Dist: ${v} m`}
              />
              <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="original" stroke="#5C6879" strokeWidth={1.5} dot={false} name="Original 5m" />
              <Line type="monotone" dataKey="sr"       stroke="#FF6F00" strokeWidth={2}   dot={false} name="SR 1.25m" />
            </LineChart>
          </ResponsiveContainer>
        </Box>
      )}
    </Box>
  );
}

// ─────────────────────────────────────────────────────────────
// Main Page
// ─────────────────────────────────────────────────────────────
function MetricCard({ label, value, unit, color = '#1A2332', sub }) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ pb: '12px !important' }}>
        <Typography variant="caption" color="text.secondary" display="block"
          sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', mb: 0.5 }}>
          {label}
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.5 }}>
          <Typography variant="h5" sx={{ fontWeight: 700, color }}>{value ?? '–'}</Typography>
          {unit && <Typography variant="caption" color="text.secondary">{unit}</Typography>}
        </Box>
        {sub && <Typography variant="caption" color="text.secondary">{sub}</Typography>}
      </CardContent>
    </Card>
  );
}

export default function SuperResPage({ onNext }) {
  const { state, dispatch } = usePipeline();
  const [running,  setRunning]  = useState(false);
  const [stageIdx, setStageIdx] = useState(-1);
  const [error,    setError]    = useState(null);
  const [imgKey,   setImgKey]   = useState(0);
  const [tab,      setTab]      = useState(0);  // 0=compare 1=diff 2=profile

  const run = async () => {
    setRunning(true); setError(null); setTab(0);
    for (let i = 0; i < STAGES.length; i++) {
      setStageIdx(i);
      await new Promise(r => setTimeout(r, 320));
    }
    try {
      const res = await runSuperResolution();
      dispatch({ type: 'SET_SR', data: res.data });
      setImgKey(k => k + 1);
      setStageIdx(STAGES.length);
    } catch (e) {
      setError(e?.response?.data?.detail || 'Super resolution failed.');
      setStageIdx(-1);
    }
    setRunning(false);
  };

  const done = state.srDone;
  const sr   = state.srData;

  return (
    <Box sx={{ p: 3, overflowY: 'auto', height: '100%' }}>

      {/* ── Header ─────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
        <Box>
          <Typography variant="h5" gutterBottom>AI Super Resolution</Typography>
          <Typography variant="body2" color="text.secondary">
            ESRGAN mock inference — 7-stage DEM enhancement pipeline. Reconstructs sub-pixel terrain detail from 5m → 1.25m resolution.
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1, ml: 2 }}>
          <Button variant="contained" onClick={run}
            disabled={running || !state.datasetKey}
            startIcon={running ? <CircularProgress size={16} color="inherit" /> : <AutoFixHigh />}>
            {running ? STAGES[Math.min(stageIdx, STAGES.length - 1)] + '…' : done ? 'Re-run' : 'Run SR'}
          </Button>
          {done && <Button variant="outlined" onClick={onNext}>Next: Terrain →</Button>}
        </Box>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {/* ── Processing stages ──────────────────────────────── */}
      {(running || (done && stageIdx >= 0)) && (
        <Card sx={{ mb: 2.5 }}>
          <CardContent sx={{ pb: '12px !important' }}>
            <Typography variant="subtitle2" gutterBottom>Processing Pipeline</Typography>
            <Grid container spacing={0.5}>
              {STAGES.map((s, i) => (
                <Grid item key={s}>
                  <Chip
                    size="small"
                    label={s}
                    icon={
                      i < stageIdx  ? <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#2E7D32', ml: '4px !important' }} /> :
                      i === stageIdx ? <CircularProgress size={10} sx={{ ml: '4px !important' }} /> :
                      <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#DDE2EB', ml: '4px !important' }} />
                    }
                    sx={{
                      bgcolor: i < stageIdx ? '#F1F8E9' : i === stageIdx ? 'primary.50' : 'transparent',
                      border: '1px solid', fontSize: '0.7rem',
                      borderColor: i < stageIdx ? '#A5D6A7' : i === stageIdx ? 'primary.main' : '#DDE2EB',
                    }}
                  />
                </Grid>
              ))}
            </Grid>
          </CardContent>
        </Card>
      )}

      {/* ── Main workspace ─────────────────────────────────── */}
      <Grid container spacing={2.5}>

        {/* Left: Image viewer tabs */}
        <Grid item xs={12} md={8}>
          <Card>
            <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
              <Tabs value={tab} onChange={(_, v) => setTab(v)}>
                <Tab label="Compare" />
                <Tab label="Difference Map" disabled={!done} />
                <Tab label="Elevation Profile" disabled={!done} />
              </Tabs>
            </Box>

            {/* Tab 0: Compare Slider */}
            {tab === 0 && (
              state.datasetKey || done ? (
                <CompareSlider
                  key={imgKey}
                  beforeSrc={state.datasetKey ? previewUrl(state.datasetKey) : null}
                  afterSrc={done ? previewSrUrl() : null}
                  height={440}
                />
              ) : (
                <Box sx={{ height: 440, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: '#0b0f19' }}>
                  <Typography variant="caption" color="grey.600">Load a dataset and run SR</Typography>
                </Box>
              )
            )}

            {/* Tab 1: Difference Map */}
            {tab === 1 && (
              <Box>
                <Box sx={{ px: 2, pt: 1.5, pb: 0.5 }}>
                  <Typography variant="caption" color="text.secondary">
                    Difference map shows newly reconstructed terrain features (hot = high enhancement).
                    Red/white regions indicate sharpened crater rims, ridges, and recovered micro-texture.
                  </Typography>
                </Box>
                <Box sx={{ bgcolor: '#0b0f19', height: 400, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {done ? (
                    <img key={`diff-${imgKey}`} src={layerUrl('diff')} alt="Difference Map"
                      style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                  ) : (
                    <Typography variant="caption" color="grey.600">Run SR to generate difference map</Typography>
                  )}
                </Box>
                {done && (
                  <Box sx={{ px: 2, py: 1, display: 'flex', gap: 1, alignItems: 'center' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Box sx={{ width: 60, height: 10, background: 'linear-gradient(to right, #000, #ff0000, #ffff00, #ffffff)', borderRadius: 1 }} />
                      <Typography variant="caption" color="text.secondary">Low → High reconstruction</Typography>
                    </Box>
                  </Box>
                )}
              </Box>
            )}

            {/* Tab 2: Elevation Profile */}
            {tab === 2 && (
              <Box sx={{ p: 2 }}>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
                  Click two points on the image to draw an elevation cross-section comparing
                  the original 5m DEM and super-resolved 1.25m DEM.
                </Typography>
                <ElevationProfile srDone={done} />
              </Box>
            )}
          </Card>
        </Grid>

        {/* Right: Metrics + Pipeline info */}
        <Grid item xs={12} md={4}>

          {/* Model info */}
          <Card sx={{ mb: 2, bgcolor: '#1A2332', color: '#fff' }}>
            <CardContent sx={{ pb: '12px !important' }}>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                Model
              </Typography>
              <Typography variant="h6" sx={{ fontWeight: 700, mt: 0.5 }}>ESRGAN</Typography>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)' }}>Mock Inference · 7-Stage Pipeline</Typography>
              <Divider sx={{ borderColor: 'rgba(255,255,255,0.15)', my: 1.5 }} />
              {[
                ['Architecture', 'RRDB × 4 blocks'],
                ['Input Res.',   '5m / pixel'],
                ['Output Res.',  sr?.output_resolution ?? '1.25m / pixel'],
                ['Scale Factor', `${sr?.scale_factor ?? 4}×`],
                ['Device',       sr?.gpu_used ?? '–'],
              ].map(([k, v]) => (
                <Box key={k} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.4 }}>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)' }}>{k}</Typography>
                  <Typography variant="caption" sx={{ color: '#fff', fontWeight: 600 }}>{v}</Typography>
                </Box>
              ))}
            </CardContent>
          </Card>

          {/* Quality metrics grid */}
          <Grid container spacing={1.5} sx={{ mb: 2 }}>
            <Grid item xs={6}>
              <MetricCard label="PSNR" value={sr?.psnr ?? '–'} unit="dB" color="#1565C0"
                sub="Peak Signal-to-Noise Ratio" />
            </Grid>
            <Grid item xs={6}>
              <MetricCard label="SSIM" value={sr?.ssim ?? '–'} color="#2E7D32"
                sub="Structural Similarity" />
            </Grid>
            <Grid item xs={6}>
              <MetricCard label="Confidence" value={sr ? `${sr.confidence}%` : '–'} color="#6A1B9A"
                sub="Model confidence" />
            </Grid>
            <Grid item xs={6}>
              <MetricCard label="Time" value={sr?.processing_time ?? '–'} color="#E65100"
                sub="Inference duration" />
            </Grid>
          </Grid>

          {/* Enhancement details */}
          {done && (
            <Card>
              <CardContent sx={{ pb: '12px !important' }}>
                <Typography variant="subtitle2" gutterBottom>Enhancement Techniques</Typography>
                <Divider sx={{ mb: 1.5 }} />
                {STAGES.map((s, i) => (
                  <Box key={s} sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 0.4 }}>
                    <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#2E7D32', flexShrink: 0 }} />
                    <Typography variant="caption" color="text.secondary">{s}</Typography>
                  </Box>
                ))}
              </CardContent>
            </Card>
          )}
        </Grid>
      </Grid>
    </Box>
  );
}
