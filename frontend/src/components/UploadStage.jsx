import React, { useState, useRef } from 'react';
import { Card, CardContent, Typography, Button, Box, Grid, Divider } from '@mui/material';
import { CloudUpload } from '@mui/icons-material';
import axios from 'axios';

export default function UploadStage({ state, setState, onNext }) {
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef(null);

  const handleUseSample = () => {
    setLoading(true);
    setTimeout(() => {
      setState({
        ...state,
        filename: 'mock_5m_dem.tif',
        superResComplete: false
      });
      setLoading(false);
    }, 800);
  };

  const handleFileChange = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    setLoading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await axios.post('http://localhost:8000/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      setState({
        ...state,
        filename: response.data.filename,
        superResComplete: false
      });
    } catch (error) {
      console.error("Upload failed", error);
    }
    setLoading(false);
  };

  const handleBrowseClick = () => {
    fileInputRef.current.click();
  };

  return (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <CardContent sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        <Typography variant="h5" gutterBottom>Upload DEM Dataset</Typography>
        <Typography variant="body2" color="textSecondary" sx={{ mb: 3 }}>
          Upload a 5m resolution GeoTIFF DEM to begin the Lunar Hazard Mapping pipeline.
        </Typography>

        <Grid container spacing={4} sx={{ flexGrow: 1 }}>
          <Grid item xs={12} md={6}>
            <Box 
              sx={{ 
                border: '2px dashed #ccc', 
                borderRadius: 2, 
                height: 300, 
                display: 'flex', 
                flexDirection: 'column',
                alignItems: 'center', 
                justifyContent: 'center',
                bgcolor: '#fafafa',
                cursor: 'pointer',
                '&:hover': { bgcolor: '#f0f0f0' }
              }}
              onClick={handleBrowseClick}
            >
              <CloudUpload sx={{ fontSize: 60, color: '#FF6F00', mb: 2 }} />
              <Typography variant="h6">Drag & Drop DEM file here</Typography>
              <Typography variant="body2" color="textSecondary">or</Typography>
              <Button variant="outlined" sx={{ mt: 2 }} onClick={(e) => { e.stopPropagation(); handleBrowseClick(); }}>
                Browse Files
              </Button>
              <input 
                type="file" 
                ref={fileInputRef} 
                style={{ display: 'none' }} 
                onChange={handleFileChange} 
                accept=".tif,.tiff" 
              />
            </Box>
            
            <Box sx={{ mt: 3, textAlign: 'center' }}>
              <Divider sx={{ mb: 2 }}>OR</Divider>
              <Button 
                variant="contained" 
                color="primary" 
                size="large" 
                onClick={handleUseSample}
                disabled={loading}
              >
                {loading ? 'Loading...' : 'Use Sample Dataset (mock_5m_dem.tif)'}
              </Button>
            </Box>
          </Grid>

          <Grid item xs={12} md={6}>
            <Typography variant="h6" gutterBottom>Dataset Preview</Typography>
            {state.filename ? (
              <Box>
                <Card variant="outlined" sx={{ mb: 2, bgcolor: '#f8f9fa' }}>
                  <CardContent>
                    <Grid container spacing={1}>
                      <Grid item xs={6}><Typography variant="body2" color="textSecondary">File Name:</Typography></Grid>
                      <Grid item xs={6}><Typography variant="body2" sx={{ fontWeight: 'bold' }}>{state.filename}</Typography></Grid>
                      
                      <Grid item xs={6}><Typography variant="body2" color="textSecondary">Dimensions:</Typography></Grid>
                      <Grid item xs={6}><Typography variant="body2">512 x 512</Typography></Grid>
                      
                      <Grid item xs={6}><Typography variant="body2" color="textSecondary">Resolution:</Typography></Grid>
                      <Grid item xs={6}><Typography variant="body2">5m / pixel</Typography></Grid>

                      <Grid item xs={6}><Typography variant="body2" color="textSecondary">CRS:</Typography></Grid>
                      <Grid item xs={6}><Typography variant="body2">GCS_WGS_1984</Typography></Grid>
                    </Grid>
                  </CardContent>
                </Card>
                <Box sx={{ height: 300, border: '1px solid #ddd', borderRadius: 1, overflow: 'hidden', display: 'flex', justifyContent: 'center', bgcolor: '#000' }}>
                  <img 
                    src={`http://localhost:8000/preview?filename=${state.filename}`} 
                    alt="DEM Preview" 
                    style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }}
                    onError={(e) => { e.target.style.display = 'none'; e.target.parentNode.innerHTML = '<div style="color:white; margin:auto">Failed to load preview</div>' }}
                  />
                </Box>
                <Box sx={{ mt: 2, textAlign: 'right' }}>
                  <Button variant="contained" color="secondary" onClick={onNext}>Continue to Super Resolution</Button>
                </Box>
              </Box>
            ) : (
              <Box sx={{ height: 400, border: '1px solid #ddd', borderRadius: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: '#eaeaea' }}>
                <Typography color="textSecondary">No dataset loaded</Typography>
              </Box>
            )}
          </Grid>
        </Grid>
      </CardContent>
    </Card>
  );
}
