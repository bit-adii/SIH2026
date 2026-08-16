import React, { useState } from 'react';
import { Card, CardContent, Typography, Button, Box, Grid, CircularProgress, Tabs, Tab, Paper } from '@mui/material';
import axios from 'axios';

export default function AnalysisStage({ state, setState, onNext }) {
  const [processing, setProcessing] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const [clickData, setClickData] = useState(null);

  const runAnalysis = async () => {
    setProcessing(true);
    try {
      const res = await axios.post(`http://localhost:8000/terrain-analysis?filename=1m_${state.filename}`);
      setState({
        ...state,
        analysisComplete: true,
        terrainInfo: res.data
      });
    } catch (e) {
      console.error(e);
    }
    setProcessing(false);
  };

  const handleImageClick = async (e) => {
    if (!state.analysisComplete) return;
    const rect = e.target.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    
    try {
      const res = await axios.get(`http://localhost:8000/explain?x=${x}&y=${y}&filename=1m_${state.filename}`);
      setClickData(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  const renderLayer = (layerName) => {
    return (
      <Box sx={{ position: 'relative', width: '100%', height: '100%', bgcolor: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <img 
          src={`http://localhost:8000/layer?filename=1m_${state.filename}&layer_type=${layerName}`} 
          alt={`${layerName} map`}
          style={{ width: '100%', height: '100%', objectFit: 'contain', cursor: 'crosshair' }} 
          onClick={handleImageClick}
        />
      </Box>
    );
  };

  return (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <CardContent sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
          <Box>
            <Typography variant="h5" gutterBottom>Terrain Analysis</Typography>
            <Typography variant="body2" color="textSecondary">
              Extract physical features (Slopes, Craters, Boulders, Shadows) from the super-resolved DEM.
            </Typography>
          </Box>
          <Button 
            variant="contained" 
            color="primary" 
            size="large"
            onClick={runAnalysis}
            disabled={processing || state.analysisComplete}
          >
            {processing ? 'Analyzing...' : (state.analysisComplete ? 'Completed' : 'Run Terrain Analysis')}
          </Button>
        </Box>

        {processing && (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexGrow: 1 }}>
            <CircularProgress size={60} sx={{ mb: 2 }} />
            <Typography>Extracting Features via OpenCV & GDAL...</Typography>
          </Box>
        )}

        {state.analysisComplete && !processing && (
          <Grid container spacing={3} sx={{ flexGrow: 1 }}>
            <Grid item xs={12} md={8} sx={{ display: 'flex', flexDirection: 'column' }}>
              <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
                <Tabs value={activeTab} onChange={(e, v) => setActiveTab(v)}>
                  <Tab label="Slope Map" />
                  <Tab label="Crater Map" />
                  <Tab label="Boulder Map" />
                  <Tab label="Shadow Map" />
                </Tabs>
              </Box>
              <Paper variant="outlined" sx={{ flexGrow: 1, mt: 1, display: 'flex', flexDirection: 'column' }}>
                {activeTab === 0 && renderLayer('slope')}
                {activeTab === 1 && renderLayer('crater')}
                {activeTab === 2 && renderLayer('boulder')}
                {activeTab === 3 && renderLayer('shadow')}
              </Paper>
            </Grid>
            <Grid item xs={12} md={4}>
              <Typography variant="h6" gutterBottom>Global Statistics</Typography>
              <Box sx={{ mb: 3 }}>
                <Typography variant="body2"><strong>Max Slope:</strong> {state.terrainInfo.slope_max.toFixed(2)}°</Typography>
                <Typography variant="body2"><strong>Craters Detected:</strong> {state.terrainInfo.craters_detected}</Typography>
                <Typography variant="body2"><strong>Boulders Detected:</strong> {state.terrainInfo.boulders_detected}</Typography>
                <Typography variant="body2"><strong>Shadow Coverage:</strong> {state.terrainInfo.shadow_percentage}</Typography>
              </Box>

              <Typography variant="h6" gutterBottom>Explainable AI (Click Map)</Typography>
              <Paper variant="outlined" sx={{ p: 2, mb: 3, minHeight: 150, bgcolor: clickData ? '#fff' : '#f5f5f5' }}>
                {clickData ? (
                  <Box>
                    <Typography variant="body2" sx={{ mb: 1 }}><strong>Slope:</strong> {clickData.slope.toFixed(2)}°</Typography>
                    <Typography variant="body2" sx={{ mb: 1, color: clickData.crater_presence > 0 ? 'error.main' : 'inherit' }}>
                      <strong>Inside Crater:</strong> {clickData.crater_presence > 0 ? 'Yes' : 'No'}
                    </Typography>
                    <Typography variant="body2" sx={{ mb: 1, color: clickData.boulder_presence > 0 ? 'error.main' : 'inherit' }}>
                      <strong>Boulder Present:</strong> {clickData.boulder_presence > 0 ? 'Yes' : 'No'}
                    </Typography>
                    <Typography variant="body2" sx={{ mb: 1, color: clickData.shadow > 0 ? 'warning.main' : 'inherit' }}>
                      <strong>Shadowed:</strong> {clickData.shadow > 0 ? 'Yes' : 'No'}
                    </Typography>
                  </Box>
                ) : (
                  <Typography variant="body2" color="textSecondary">
                    Click anywhere on the map layers to inspect terrain properties at that exact coordinate.
                  </Typography>
                )}
              </Paper>
              
              <Button variant="contained" color="secondary" fullWidth onClick={onNext}>
                Proceed to Hazard Fusion
              </Button>
            </Grid>
          </Grid>
        )}

        {!processing && !state.analysisComplete && (
          <Box sx={{ flexGrow: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px dashed #ccc', borderRadius: 2 }}>
            <Typography color="textSecondary">Waiting for execution...</Typography>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
