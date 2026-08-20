/**
 * LandingPage – Top 5 safe landing sites with interactive preview
 */
import React, { useState } from 'react';
import {
  Box, Grid, Card, CardContent, Typography, Button, CircularProgress,
  Alert, Table, TableHead, TableBody, TableRow, TableCell, Chip, Divider,
} from '@mui/material';
import { LocationOn, Star, CheckCircle } from '@mui/icons-material';
import { runLandingSites, layerUrl } from '../api/client';
import { usePipeline } from '../context/PipelineContext';

const REC_COLOR = { 
  'Highly Recommended': 'success', 
  'Recommended': 'success', 
  'Acceptable': 'warning', 
  'Not Recommended': 'error' 
};

export default function LandingPage({ onNext }) {
  const { state, dispatch } = usePipeline();
  const [running, setRunning]   = useState(false);
  const [error,   setError]     = useState(null);
  const [selected, setSelected] = useState(null);
  const [imgKey,  setImgKey]    = useState(0);

  const run = async () => {
    setRunning(true); setError(null); setSelected(null);
    try {
      const res = await runLandingSites();
      dispatch({ type: 'SET_LANDING', data: res.data.top_sites });
      setImgKey(k => k + 1);
    } catch (e) {
      setError(e?.response?.data?.detail || 'Landing site selection failed.');
    }
    setRunning(false);
  };

  const sites = state.sitesData ?? [];
  const done  = state.landingDone;
  const sel   = selected !== null ? sites[selected] : null;

  return (
    <Box sx={{ p: 3, overflowY: 'auto', height: '100%' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
        <Box>
          <Typography variant="h5" gutterBottom>Safe Landing Site Selection</Typography>
          <Typography variant="body2" color="text.secondary">
            A* traversal over hazard clusters identifies the safest candidate landing zones.
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" startIcon={running ? <CircularProgress size={16} color="inherit" /> : <LocationOn />}
            onClick={run} disabled={running || !state.hazardDone}>
            {running ? 'Searching…' : done ? 'Re-run' : 'Find Safe Sites'}
          </Button>
          {done && <Button variant="outlined" onClick={onNext}>Next: Mission Report</Button>}
        </Box>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {/* Top recommendation banner */}
      {done && sites.length > 0 && (
        <Card sx={{ mb: 3, bgcolor: '#E8F5E9', border: '1px solid #A5D6A7' }}>
          <CardContent sx={{ pb: '12px !important' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Star sx={{ color: '#2E7D32', fontSize: 28 }} />
              <Box sx={{ flexGrow: 1 }}>
                <Typography variant="subtitle1" fontWeight={700} color="#1B5E20">
                  Primary Recommendation: Site #{1}
                </Typography>
                <Typography variant="body2" color="#2E7D32">
                  Hazard Score: {sites[0].hazard_score} · Confidence: {sites[0].confidence}% · Area: {sites[0].area_m2} m²
                </Typography>
              </Box>
              <Chip label={sites[0].recommendation} color="success" icon={<CheckCircle />} />
            </Box>
          </CardContent>
        </Card>
      )}

      <Grid container spacing={2.5}>

        {/* Sites table */}
        <Grid item xs={12} md={7}>
          <Card>
            <CardContent sx={{ pb: '4px !important' }}>
              <Typography variant="subtitle2" gutterBottom>Ranked Landing Zones</Typography>
            </CardContent>
            {done ? (
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Rank</TableCell>
                    <TableCell>Hazard Score</TableCell>
                    <TableCell>Confidence</TableCell>
                    <TableCell>Area (m²)</TableCell>
                    <TableCell>Footprint (m)</TableCell>
                    <TableCell>Recommendation</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {sites.map((site, i) => (
                    <TableRow
                      key={site.id}
                      hover
                      selected={selected === i}
                      onClick={() => {
                        const next = selected === i ? null : i;
                        setSelected(next);
                        dispatch({ type: 'SET_SELECTED_SITE', site: next !== null ? sites[next] : null });
                      }}
                      sx={{ cursor: 'pointer', bgcolor: selected === i ? 'rgba(255,111,0,0.06)' : 'transparent' }}
                    >
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          {i === 0 && <Star sx={{ fontSize: 14, color: '#FFC107' }} />}
                          <Typography variant="body2" fontWeight={i === 0 ? 700 : 400}>#{i + 1}</Typography>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Chip size="small" label={site.hazard_score}
                          sx={{ bgcolor: site.hazard_score < 0.1 ? '#E8F5E9' : site.hazard_score < 0.2 ? '#FFF8E1' : '#FBE9E7',
                                color: site.hazard_score < 0.1 ? '#2E7D32' : site.hazard_score < 0.2 ? '#F57F17' : '#C62828' }} />
                      </TableCell>
                      <TableCell>{site.confidence}%</TableCell>
                      <TableCell>{site.area_m2.toLocaleString()}</TableCell>
                      <TableCell>{site.footprint_m}m</TableCell>
                      <TableCell>
                        <Chip size="small" label={site.recommendation} color={REC_COLOR[site.recommendation] ?? 'default'} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : running ? (
              <Box sx={{ p: 4, display: 'flex', justifyContent: 'center' }}>
                <CircularProgress />
              </Box>
            ) : (
              <Box sx={{ p: 4, textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">Run the landing site finder to display results</Typography>
              </Box>
            )}
          </Card>

          {/* Selected site detail */}
          {sel && (
            <Card sx={{ mt: 2 }}>
              <CardContent>
                <Typography variant="subtitle2" gutterBottom>Site #{sites.indexOf(sel) + 1} — Detail</Typography>
                <Divider sx={{ mb: 1.5 }} />
                <Grid container spacing={1}>
                  {[
                    ['Hazard Score',  sel.hazard_score],
                    ['Confidence',    `${sel.confidence}%`],
                    ['Area',          `${sel.area_m2} m²`],
                    ['Footprint',     `${sel.footprint_m} m radius`],
                    ['Recommendation',sel.recommendation],
                    ['Grid X',        sel.x],
                    ['Grid Y',        sel.y],
                  ].map(([k, v]) => (
                    <Grid item xs={6} key={k}>
                      <Typography variant="caption" color="text.secondary" display="block">{k}</Typography>
                      <Typography variant="body2" fontWeight={600}>{v}</Typography>
                    </Grid>
                  ))}
                </Grid>
              </CardContent>
            </Card>
          )}
        </Grid>

        {/* Map preview */}
        <Grid item xs={12} md={5}>
          <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <CardContent sx={{ pb: '8px !important' }}>
              <Typography variant="subtitle2">2D Hazard Map Preview</Typography>
              <Typography variant="caption" color="text.secondary">Select a row to highlight the site</Typography>
            </CardContent>
            <Box sx={{ flexGrow: 1, bgcolor: '#0b0f19', display: 'flex', alignItems: 'center',
                       justifyContent: 'center', minHeight: 340, position: 'relative' }}>
              {done ? (
                <>
                  <img key={imgKey} src={layerUrl('hazard')} alt="Hazard Map"
                    style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', opacity: 0.85 }} />
                  {sel && (
                    <Box sx={{
                      position: 'absolute',
                      left: `${(sel.x / 512) * 100}%`,
                      top:  `${(sel.y / 512) * 100}%`,
                      transform: 'translate(-50%, -50%)',
                      width: 24, height: 24,
                      border: '3px solid #00E676',
                      borderRadius: '50%',
                      boxShadow: '0 0 0 3px rgba(0,230,118,0.4)',
                      pointerEvents: 'none',
                    }} />
                  )}
                </>
              ) : (
                <Typography variant="caption" color="grey.600">
                  {running ? 'Computing…' : 'Run to view map'}
                </Typography>
              )}
            </Box>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
