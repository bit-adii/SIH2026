import React, { useState } from 'react';
import { Card, CardContent, Typography, Button, Box, Grid, CircularProgress, Paper, Slider } from '@mui/material';
import axios from 'axios';

export default function SuperResolutionStage({ state, setState, onNext }) {
  const [processing, setProcessing] = useState(false);

  const runSuperResolution = async () => {
    setProcessing(true);
    try {
      const res = await axios.post(`http://localhost:8000/super-resolution?filename=${state.filename}`);
      setState({
        ...state,
        superResComplete: true,
        metrics: res.data
      });
    } catch (e) {
      console.error(e);
    }
    setProcessing(false);
  };

  return (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <CardContent sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
          <Box>
            <Typography variant="h5" gutterBottom>AI Super Resolution (ESRGAN)</Typography>
            <Typography variant="body2" color="textSecondary">
              Upscale 5m DEM to 1m resolution for highly accurate terrain hazard detection.
            </Typography>
          </Box>
          <Button 
            variant="contained" 
            color="primary" 
            size="large"
            onClick={runSuperResolution}
            disabled={processing || state.superResComplete}
          >
            {processing ? 'Processing...' : (state.superResComplete ? 'Completed' : 'Run Super Resolution')}
          </Button>
        </Box>

        {processing && (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexGrow: 1 }}>
            <CircularProgress size={60} sx={{ mb: 2 }} />
            <Typography>Running ESRGAN Inference on GPU...</Typography>
            <Typography variant="caption" color="textSecondary">This typically takes 2-5 seconds for a 512x512 tile.</Typography>
          </Box>
        )}

        {state.superResComplete && !processing && (
          <Grid container spacing={3} sx={{ flexGrow: 1 }}>
            <Grid item xs={12} md={9}>
              <Box sx={{ display: 'flex', gap: 2, height: '100%' }}>
                {/* Before */}
                <Paper variant="outlined" sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                  <Box sx={{ p: 1, bgcolor: '#f5f5f5', borderBottom: '1px solid #ddd' }}>
                    <Typography variant="subtitle2" align="center">Original (5m/px)</Typography>
                  </Box>
                  <Box sx={{ flexGrow: 1, bgcolor: '#000', display: 'flex', justifyContent: 'center', p: 1 }}>
                    <img 
                      src={`http://localhost:8000/preview?filename=${state.filename}`} 
                      alt="5m DEM"
                      style={{ maxHeight: 400, maxWidth: '100%', objectFit: 'contain', filter: 'blur(1px)' }} 
                    />
                  </Box>
                </Paper>
                
                {/* After */}
                <Paper variant="outlined" sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                  <Box sx={{ p: 1, bgcolor: '#e3f2fd', borderBottom: '1px solid #90caf9' }}>
                    <Typography variant="subtitle2" align="center" color="primary">Super Resolved (1m/px)</Typography>
                  </Box>
                  <Box sx={{ flexGrow: 1, bgcolor: '#000', display: 'flex', justifyContent: 'center', p: 1 }}>
                    <img 
                      src={`http://localhost:8000/preview?filename=1m_${state.filename}`} 
                      alt="1m DEM"
                      style={{ maxHeight: 400, maxWidth: '100%', objectFit: 'contain' }} 
                    />
                  </Box>
                </Paper>
              </Box>
            </Grid>
            <Grid item xs={12} md={3}>
              <Typography variant="h6" gutterBottom>Metrics</Typography>
              <Card variant="outlined" sx={{ mb: 2 }}>
                <CardContent>
                  <Typography variant="caption" color="textSecondary">Inference Time</Typography>
                  <Typography variant="h6">{state.metrics?.processing_time}</Typography>
                </CardContent>
              </Card>
              <Card variant="outlined" sx={{ mb: 2 }}>
                <CardContent>
                  <Typography variant="caption" color="textSecondary">PSNR</Typography>
                  <Typography variant="h6" color="success.main">{state.metrics?.psnr} dB</Typography>
                </CardContent>
              </Card>
              <Card variant="outlined" sx={{ mb: 4 }}>
                <CardContent>
                  <Typography variant="caption" color="textSecondary">SSIM</Typography>
                  <Typography variant="h6" color="success.main">{state.metrics?.ssim}</Typography>
                </CardContent>
              </Card>
              <Button variant="contained" color="secondary" fullWidth onClick={onNext}>
                Proceed to Analysis
              </Button>
            </Grid>
          </Grid>
        )}
        
        {!processing && !state.superResComplete && (
          <Box sx={{ flexGrow: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px dashed #ccc', borderRadius: 2 }}>
            <Typography color="textSecondary">Waiting for execution...</Typography>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
