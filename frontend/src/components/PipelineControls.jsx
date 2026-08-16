import React from 'react';
import { Card, CardContent, Typography, Button, Stepper, Step, StepLabel, Box } from '@mui/material';
import axios from 'axios';

const steps = [
  'Upload DEM',
  'Super Resolution',
  'Terrain Analysis',
  'Hazard Map',
  'Landing Sites'
];

export default function PipelineControls({ state, setState }) {
  
  const getActiveStep = () => {
    switch (state.stage) {
      case 'uploaded': return 1;
      case 'super_res': return 2;
      case 'terrain': return 3;
      case 'hazards': return 4;
      case 'safe_sites': return 5;
      default: return 0;
    }
  };

  const handleUpload = async () => {
    // Mock upload since we already have a generated file on backend
    // In a real app we'd send FormData
    setState({ ...state, stage: 'uploaded', filename: 'mock_5m_dem.tif' });
  };

  const handleSuperRes = async () => {
    try {
      const res = await axios.post(`http://localhost:8000/super-resolution?filename=${state.filename}`);
      setState({ ...state, stage: 'super_res', metrics: res.data });
    } catch (e) { console.error(e); }
  };

  const handleTerrain = async () => {
    try {
      const res = await axios.post(`http://localhost:8000/terrain-analysis?filename=1m_${state.filename}`);
      setState({ ...state, stage: 'terrain', terrainInfo: res.data });
    } catch (e) { console.error(e); }
  };

  const handleHazards = async () => {
    try {
      const res = await axios.post(`http://localhost:8000/hazard-map?filename=1m_${state.filename}`);
      setState({ ...state, stage: 'hazards', hazardsInfo: res.data });
    } catch (e) { console.error(e); }
  };

  const handleSites = async () => {
    try {
      const res = await axios.post(`http://localhost:8000/landing-sites?hazard_filename=hazard_1m_${state.filename}`);
      setState({ ...state, stage: 'safe_sites', sitesInfo: res.data });
    } catch (e) { console.error(e); }
  };

  return (
    <Card>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          Pipeline Execution
        </Typography>
        <Stepper activeStep={getActiveStep()} orientation="vertical">
          <Step>
            <StepLabel>Initialize & Upload</StepLabel>
            <Box sx={{ mb: 2 }}>
              <Button variant="contained" onClick={handleUpload} disabled={state.stage !== 'idle'}>
                Load Mock DEM
              </Button>
            </Box>
          </Step>
          <Step>
            <StepLabel>AI Super Resolution (5m → 1m)</StepLabel>
            <Box sx={{ mb: 2 }}>
              <Button variant="contained" onClick={handleSuperRes} disabled={state.stage !== 'uploaded'}>
                Run ESRGAN
              </Button>
            </Box>
          </Step>
          <Step>
            <StepLabel>Terrain Analysis</StepLabel>
            <Box sx={{ mb: 2 }}>
              <Button variant="contained" onClick={handleTerrain} disabled={state.stage !== 'super_res'}>
                Analyze Terrain
              </Button>
            </Box>
          </Step>
          <Step>
            <StepLabel>Weighted Hazard Fusion</StepLabel>
            <Box sx={{ mb: 2 }}>
              <Button variant="contained" onClick={handleHazards} disabled={state.stage !== 'terrain'}>
                Generate Hazard Map
              </Button>
            </Box>
          </Step>
          <Step>
            <StepLabel>Safe Landing Selection (A*)</StepLabel>
            <Box sx={{ mb: 2 }}>
              <Button variant="contained" onClick={handleSites} disabled={state.stage !== 'hazards'}>
                Find Safe Sites
              </Button>
            </Box>
          </Step>
        </Stepper>
      </CardContent>
    </Card>
  );
}
