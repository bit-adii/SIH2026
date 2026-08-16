/**
 * ReportPage – Mission Report with PDF and JSON export
 */
import React, { useState } from 'react';
import {
  Box, Grid, Card, CardContent, Typography, Button, Divider,
  Alert, Table, TableHead, TableBody, TableRow, TableCell, Chip,
} from '@mui/material';
import { PictureAsPdf, DataObject, Print } from '@mui/icons-material';
import { usePipeline } from '../context/PipelineContext';
import { reportPdfUrl, reportJsonUrl } from '../api/client';

function SectionTitle({ children }) {
  return (
    <Typography variant="subtitle2"
      sx={{ fontWeight: 700, color: '#FF6F00', textTransform: 'uppercase',
            letterSpacing: '0.06em', mb: 1.5, mt: 0.5 }}>
      {children}
    </Typography>
  );
}

function StatRow({ label, value, highlight }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center',
               py: 0.7, borderBottom: '1px solid', borderColor: 'divider' }}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography variant="body2" fontWeight={highlight ? 700 : 500}
        color={highlight ? 'primary.main' : 'text.primary'}>
        {value ?? '–'}
      </Typography>
    </Box>
  );
}

const REC_COLOR = {
  'Highly Recommended': 'success',
  'Recommended':        'success',
  'Acceptable':         'warning',
  'Not Recommended':    'error',
};

export default function ReportPage() {
  const { state }       = usePipeline();
  const [error, setError] = useState(null);

  const ds      = state.datasetMeta;
  const sr      = state.srData;
  const terrain = state.terrainData;
  const hazards = state.hazardData;
  const sites   = state.sitesData ?? [];

  if (!state.landingDone) {
    return (
      <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
        <Typography variant="h6" color="text.secondary" gutterBottom>Mission Report Not Ready</Typography>
        <Typography variant="body2" color="text.secondary">
          Complete all pipeline stages (Dataset → Super Resolution → Terrain → Hazard → Landing Sites) to generate the report.
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3, overflowY: 'auto', height: '100%' }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
        <Box>
          <Typography variant="h5" gutterBottom>Mission Report</Typography>
          <Typography variant="body2" color="text.secondary">
            Complete summary of the lunar hazard mapping pipeline execution.
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant="contained"
            startIcon={<PictureAsPdf />}
            href={reportPdfUrl()}
            target="_blank"
            rel="noreferrer"
          >
            Export PDF
          </Button>
          <Button
            variant="outlined"
            startIcon={<DataObject />}
            href={reportJsonUrl()}
            target="_blank"
            rel="noreferrer"
          >
            Export JSON
          </Button>
          <Button variant="outlined" startIcon={<Print />} onClick={() => window.print()}>
            Print
          </Button>
        </Box>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {/* Report body */}
      <Grid container spacing={2.5}>

        {/* 1. Mission Configuration */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <SectionTitle>1. Mission Configuration</SectionTitle>
              {ds && <>
                <StatRow label="Dataset"           value={ds.label} />
                <StatRow label="Terrain Type"      value={ds.terrain_type} />
                <StatRow label="Hazard Level"      value={ds.hazard_level} />
                <StatRow label="Input Resolution"  value="5m / pixel" />
                <StatRow label="Output Resolution" value={sr?.output_resolution ?? '1.25m / pixel'} />
                <StatRow label="Dimensions"        value={`${ds.width} × ${ds.height} px`} />
                <StatRow label="CRS"               value={ds.crs} />
              </>}
            </CardContent>
          </Card>
        </Grid>

        {/* 2. AI Super Resolution */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <SectionTitle>2. AI Super Resolution</SectionTitle>
              {sr && <>
                <StatRow label="Architecture"     value="ESRGAN (RRDB blocks)" />
                <StatRow label="Scale Factor"     value={`${sr.scale_factor}×`} />
                <StatRow label="Processing Time"  value={sr.processing_time} />
                <StatRow label="PSNR"             value={`${sr.psnr} dB`} highlight />
                <StatRow label="SSIM"             value={sr.ssim} highlight />
                <StatRow label="Confidence"       value={`${sr.confidence}%`} />
                <StatRow label="Inference Device" value={sr.gpu_used} />
              </>}
            </CardContent>
          </Card>
        </Grid>

        {/* 3. Terrain Analysis */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <SectionTitle>3. Terrain Analysis</SectionTitle>
              {terrain && <>
                <StatRow label="Max Slope"         value={`${terrain.slope_max}°`} />
                <StatRow label="Mean Slope"        value={`${terrain.slope_mean}°`} />
                <StatRow label="Slope Std Dev"     value={`${terrain.slope_std}°`} />
                <StatRow label="Craters Detected"  value={terrain.craters_detected} />
                <StatRow label="Boulders Detected" value={terrain.boulders_detected} />
                <StatRow label="Boulder Coverage"  value={terrain.boulder_coverage} />
                <StatRow label="Shadow Coverage"   value={terrain.shadow_percentage} />
                <StatRow label="Elevation Min"     value={`${terrain.elevation_min} m`} />
                <StatRow label="Elevation Max"     value={`${terrain.elevation_max} m`} />
                <StatRow label="Elevation Mean"    value={`${terrain.elevation_mean} m`} />
              </>}
            </CardContent>
          </Card>
        </Grid>

        {/* 4. Hazard Statistics */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <SectionTitle>4. Hazard Map Statistics</SectionTitle>
              {hazards && <>
                <StatRow label="Fusion Formula"      value="H = 0.5·S + 0.3·B + 0.2·Sh" />
                <StatRow label="Safe Area"           value={`${hazards.safe_percent}%`} />
                <StatRow label="Moderate Area"       value={`${hazards.moderate_percent}%`} />
                <StatRow label="Danger Area"         value={`${hazards.danger_percent}%`} />
                <StatRow label="Very Dangerous"      value={`${hazards.very_dangerous_percent}%`} />
                <StatRow label="Avg Confidence"      value={`${hazards.avg_confidence}%`} highlight />
                <StatRow label="Mean Hazard Score"   value={hazards.mean_hazard} />
                <StatRow label="Max Hazard Score"    value={hazards.max_hazard} />
              </>}
            </CardContent>
          </Card>
        </Grid>

        {/* 5. Top Landing Sites */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <SectionTitle>5. Top 5 Safe Landing Sites</SectionTitle>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Rank</TableCell>
                    <TableCell>Hazard Score</TableCell>
                    <TableCell>Confidence</TableCell>
                    <TableCell>Usable Area (m²)</TableCell>
                    <TableCell>Lander Footprint</TableCell>
                    <TableCell>Grid Position</TableCell>
                    <TableCell>Recommendation</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {sites.map((s, i) => (
                    <TableRow key={s.id} sx={{ bgcolor: i === 0 ? '#F1F8E9' : 'transparent' }}>
                      <TableCell>
                        <Typography variant="body2" fontWeight={i === 0 ? 700 : 400}>#{i + 1}</Typography>
                      </TableCell>
                      <TableCell>{s.hazard_score}</TableCell>
                      <TableCell>{s.confidence}%</TableCell>
                      <TableCell>{s.area_m2?.toLocaleString()}</TableCell>
                      <TableCell>{s.footprint_m} m radius</TableCell>
                      <TableCell>{s.x}, {s.y}</TableCell>
                      <TableCell>
                        <Chip size="small" label={s.recommendation} color={REC_COLOR[s.recommendation] ?? 'default'} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </Grid>

        {/* Footer */}
        <Grid item xs={12}>
          <Box sx={{ textAlign: 'center', py: 2, borderTop: '1px solid', borderColor: 'divider' }}>
            <Typography variant="caption" color="text.secondary">
              ChandraVision AI Pipeline v1.0 · Smart India Hackathon 2026 · ISRO Prototype ·{' '}
              Generated: {new Date().toUTCString()}
            </Typography>
          </Box>
        </Grid>
      </Grid>
    </Box>
  );
}
