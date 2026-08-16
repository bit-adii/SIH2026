import React, { useState } from 'react';
import { Card, CardContent, Typography, Button, Box, Grid, CircularProgress, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip } from '@mui/material';
import axios from 'axios';

export default function LandingStage({ state, setState, onNext }) {
  const [processing, setProcessing] = useState(false);
  const [selectedSite, setSelectedSite] = useState(null);

  const runLandingSelection = async () => {
    setProcessing(true);
    try {
      const res = await axios.post(`http://localhost:8000/landing-sites?hazard_filename=hazard_1m_${state.filename}`);
      setState({
        ...state,
        landingComplete: true,
        sitesInfo: res.data
      });
    } catch (e) {
      console.error(e);
    }
    setProcessing(false);
  };

  const getChipColor = (recommendation) => {
    if (recommendation.includes('Highly')) return 'success';
    if (recommendation.includes('Acceptable')) return 'warning';
    return 'error';
  };

  return (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <CardContent sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
          <Box>
            <Typography variant="h5" gutterBottom>Safe Landing Site Selection</Typography>
            <Typography variant="body2" color="textSecondary">
              Uses A* traversal on hazard clusters to rank top landing zones based on footprint and confidence.
            </Typography>
          </Box>
          <Button 
            variant="contained" 
            color="primary" 
            size="large"
            onClick={runLandingSelection}
            disabled={processing || state.landingComplete}
          >
            {processing ? 'Searching...' : (state.landingComplete ? 'Completed' : 'Find Safe Sites')}
          </Button>
        </Box>

        {processing && (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexGrow: 1 }}>
            <CircularProgress size={60} sx={{ mb: 2 }} />
            <Typography>Computing Pathfinding Algorithms...</Typography>
          </Box>
        )}

        {state.landingComplete && !processing && (
          <Grid container spacing={3} sx={{ flexGrow: 1 }}>
            <Grid item xs={12} md={7} sx={{ display: 'flex', flexDirection: 'column' }}>
              <Typography variant="h6" gutterBottom>Ranked Sites</Typography>
              <TableContainer component={Paper} variant="outlined" sx={{ flexGrow: 1 }}>
                <Table stickyHeader size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Rank</TableCell>
                      <TableCell>Hazard Score</TableCell>
                      <TableCell>Confidence</TableCell>
                      <TableCell>Area (sqm)</TableCell>
                      <TableCell>Recommendation</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {state.sitesInfo?.top_sites.map((site, index) => (
                      <TableRow 
                        key={site.id} 
                        hover
                        selected={selectedSite?.id === site.id}
                        onClick={() => setSelectedSite(site)}
                        sx={{ cursor: 'pointer' }}
                      >
                        <TableCell>{index + 1}</TableCell>
                        <TableCell>{site.hazard_score.toFixed(3)}</TableCell>
                        <TableCell>{site.confidence.toFixed(1)}%</TableCell>
                        <TableCell>{site.available_area}</TableCell>
                        <TableCell>
                          <Chip size="small" label={site.recommendation} color={getChipColor(site.recommendation)} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Grid>
            
            <Grid item xs={12} md={5} sx={{ display: 'flex', flexDirection: 'column' }}>
              <Typography variant="h6" gutterBottom>Selected Site View</Typography>
              <Paper variant="outlined" sx={{ flexGrow: 1, mb: 3, bgcolor: '#000', position: 'relative', overflow: 'hidden' }}>
                <img 
                  src={`http://localhost:8000/preview?filename=1m_${state.filename}`} 
                  alt="Base DEM"
                  style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'contain' }} 
                />
                <img 
                  src={`http://localhost:8000/layer?filename=1m_${state.filename}&layer_type=hazard`} 
                  alt="Hazard Overlay"
                  style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'contain', opacity: 0.5, mixBlendMode: 'multiply' }} 
                />
                {selectedSite && (
                  <Box 
                    sx={{
                      position: 'absolute',
                      top: '50%',
                      left: '50%',
                      transform: 'translate(-50%, -50%)',
                      border: '2px solid #00E676',
                      borderRadius: '50%',
                      width: 40,
                      height: 40,
                      boxShadow: '0 0 10px #00E676'
                    }}
                  />
                )}
              </Paper>
              
              <Box sx={{ mt: 'auto' }}>
                <Button variant="contained" color="secondary" fullWidth onClick={onNext}>
                  Proceed to Mission Report
                </Button>
              </Box>
            </Grid>
          </Grid>
        )}

        {!processing && !state.landingComplete && (
          <Box sx={{ flexGrow: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px dashed #ccc', borderRadius: 2 }}>
            <Typography color="textSecondary">Waiting for execution...</Typography>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
