import React, { useState } from 'react';
import { Card, CardContent, Typography, Button, Box, Grid, CircularProgress, Paper, Slider, Tooltip } from '@mui/material';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend } from 'recharts';
import axios from 'axios';

export default function HazardStage({ state, setState, onNext }) {
  const [processing, setProcessing] = useState(false);
  const [opacity, setOpacity] = useState(0.8);

  const runHazardFusion = async () => {
    setProcessing(true);
    try {
      const res = await axios.post(`http://localhost:8000/hazard-map?filename=1m_${state.filename}`);
      setState({
        ...state,
        hazardComplete: true,
        hazardsInfo: res.data
      });
    } catch (e) {
      console.error(e);
    }
    setProcessing(false);
  };

  const getHazardData = () => {
    if (!state.hazardsInfo) return [];
    return [
      { name: 'Safe (<0.3)', value: parseFloat(state.hazardsInfo.safe_percent) },
      { name: 'Moderate (0.3 - 0.7)', value: parseFloat(state.hazardsInfo.moderate_percent) },
      { name: 'Danger (>0.7)', value: parseFloat(state.hazardsInfo.danger_percent) },
    ];
  };

  const COLORS = ['#4CAF50', '#FFC107', '#F44336'];

  return (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <CardContent sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
          <Box>
            <Typography variant="h5" gutterBottom>Hazard Fusion Map</Typography>
            <Typography variant="body2" color="textSecondary">
              Calculates a unified hazard score combining physical traits.
            </Typography>
          </Box>
          <Button 
            variant="contained" 
            color="primary" 
            size="large"
            onClick={runHazardFusion}
            disabled={processing || state.hazardComplete}
          >
            {processing ? 'Fusing...' : (state.hazardComplete ? 'Completed' : 'Generate Hazard Map')}
          </Button>
        </Box>

        {processing && (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexGrow: 1 }}>
            <CircularProgress size={60} sx={{ mb: 2 }} />
            <Typography>Applying Weighted Fusion Model...</Typography>
          </Box>
        )}

        {state.hazardComplete && !processing && (
          <Grid container spacing={3} sx={{ flexGrow: 1 }}>
            <Grid item xs={12} md={8} sx={{ display: 'flex', flexDirection: 'column' }}>
              <Paper variant="outlined" sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', position: 'relative' }}>
                <Box sx={{ p: 1, bgcolor: '#f5f5f5', borderBottom: '1px solid #ddd', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="subtitle2">Weighted Hazard Map Overlay</Typography>
                  <Box sx={{ width: 150, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography variant="caption">Opacity</Typography>
                    <Slider size="small" value={opacity} min={0} max={1} step={0.1} onChange={(e, v) => setOpacity(v)} />
                  </Box>
                </Box>
                <Box sx={{ flexGrow: 1, position: 'relative', bgcolor: '#000', overflow: 'hidden' }}>
                  {/* Original DEM as base */}
                  <img 
                    src={`http://localhost:8000/preview?filename=1m_${state.filename}`} 
                    alt="Base DEM"
                    style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'contain' }} 
                  />
                  {/* Hazard overlay */}
                  <img 
                    src={`http://localhost:8000/layer?filename=1m_${state.filename}&layer_type=hazard`} 
                    alt="Hazard Overlay"
                    style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'contain', opacity: opacity, mixBlendMode: 'multiply' }} 
                  />
                </Box>
              </Paper>
            </Grid>
            <Grid item xs={12} md={4} sx={{ display: 'flex', flexDirection: 'column' }}>
              <Typography variant="h6" gutterBottom>Hazard Model</Typography>
              <Paper variant="outlined" sx={{ p: 2, mb: 3, bgcolor: '#2C3E50', color: 'white' }}>
                <Typography variant="body2" align="center" sx={{ fontFamily: 'monospace', fontSize: '1.1rem' }}>
                  H = 0.5S + 0.3B + 0.2Sh
                </Typography>
                <Typography variant="caption" display="block" align="center" sx={{ mt: 1, color: '#aaa' }}>
                  S = Slope, B = Boulders, Sh = Shadows
                </Typography>
              </Paper>

              <Typography variant="h6" gutterBottom>Distribution</Typography>
              <Box sx={{ height: 200, mb: 3 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={getHazardData()} innerRadius={50} outerRadius={80} paddingAngle={2} dataKey="value">
                      {getHazardData().map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </Box>
              
              <Box sx={{ mt: 'auto' }}>
                <Button variant="contained" color="secondary" fullWidth onClick={onNext}>
                  Proceed to Safe Landing Selection
                </Button>
              </Box>
            </Grid>
          </Grid>
        )}

        {!processing && !state.hazardComplete && (
          <Box sx={{ flexGrow: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px dashed #ccc', borderRadius: 2 }}>
            <Typography color="textSecondary">Waiting for execution...</Typography>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
