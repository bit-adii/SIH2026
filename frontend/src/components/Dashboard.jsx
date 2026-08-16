import React from 'react';
import { Card, CardContent, Typography, Box, Divider, List, ListItem, ListItemText } from '@mui/material';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';

export default function Dashboard({ state }) {
  
  const COLORS = ['#4CAF50', '#FF9800', '#F44336'];
  
  const getHazardData = () => {
    if (!state.hazardsInfo) return [];
    return [
      { name: 'Safe', value: parseFloat(state.hazardsInfo.safe_percent) },
      { name: 'Moderate', value: parseFloat(state.hazardsInfo.moderate_percent) },
      { name: 'Danger', value: parseFloat(state.hazardsInfo.danger_percent) },
    ];
  };

  return (
    <Card sx={{ flexGrow: 1 }}>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          Mission Status
        </Typography>
        
        <Box sx={{ mt: 2 }}>
          <Typography variant="body2" color="textSecondary">Current Stage:</Typography>
          <Typography variant="body1" sx={{ fontWeight: 'bold' }}>{state.stage.toUpperCase()}</Typography>
        </Box>
        
        {state.metrics && (
          <Box sx={{ mt: 2 }}>
            <Divider sx={{ my: 1 }} />
            <Typography variant="subtitle2">AI Super Resolution</Typography>
            <Typography variant="body2">Time: {state.metrics.processing_time}</Typography>
            <Typography variant="body2">PSNR: {state.metrics.psnr} dB</Typography>
            <Typography variant="body2">SSIM: {state.metrics.ssim}</Typography>
          </Box>
        )}

        {state.terrainInfo && (
          <Box sx={{ mt: 2 }}>
            <Divider sx={{ my: 1 }} />
            <Typography variant="subtitle2">Terrain Analysis</Typography>
            <Typography variant="body2">Max Slope: {state.terrainInfo.slope_max.toFixed(1)}°</Typography>
            <Typography variant="body2">Craters: {state.terrainInfo.craters_detected}</Typography>
            <Typography variant="body2">Shadows: {state.terrainInfo.shadow_percentage}</Typography>
          </Box>
        )}

        {state.hazardsInfo && (
          <Box sx={{ mt: 2, height: 150 }}>
            <Divider sx={{ my: 1 }} />
            <Typography variant="subtitle2">Hazard Distribution</Typography>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={getHazardData()} innerRadius={40} outerRadius={60} paddingAngle={5} dataKey="value">
                  {getHazardData().map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </Box>
        )}

        {state.sitesInfo && (
          <Box sx={{ mt: 2 }}>
            <Divider sx={{ my: 1 }} />
            <Typography variant="subtitle2">Top Landing Sites</Typography>
            <List dense>
              {state.sitesInfo.top_sites.map((site, idx) => (
                <ListItem key={idx} disablePadding>
                  <ListItemText 
                    primary={`Site ${idx + 1}: ${site.recommendation}`} 
                    secondary={`Conf: ${site.confidence.toFixed(1)}% | Area: ${site.available_area} sqm`}
                  />
                </ListItem>
              ))}
            </List>
            <Button 
              variant="outlined" 
              color="primary" 
              fullWidth 
              sx={{ mt: 1 }}
              href={`http://localhost:8000/mission-report?filename=${state.filename}`}
              target="_blank"
            >
              Download Report
            </Button>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
