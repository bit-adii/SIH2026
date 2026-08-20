/**
 * Viewer3DPage – Interactive 3D Terrain Viewer
 * Features:
 *   • Real DEM elevation geometry fetched from backend API (/dem-data)
 *   • Accurate 3D position markers for top landing sites (mapped to real grid coords)
 *   • Selected site highlight beacon from Landing Site page sync
 *   • Camera View Presets (Perspective, Top-Down, Front, Side, Reset)
 *   • Color modes: Elevation, Hazard, Grayscale
 *   • Wireframe toggle & lighting controls
 */
import React, { useMemo, useRef, useState, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';
import {
  Box, Card, CardContent, Typography, FormControlLabel, Switch,
  Divider, Button, Slider, Grid, Chip, CircularProgress, Tooltip,
} from '@mui/material';
import { Visibility, CenterFocusStrong, Terrain, LocationOn } from '@mui/icons-material';
import { usePipeline } from '../context/PipelineContext';
import API from '../api/client';

// ─────────────────────────────────────────────────────────────
// Real DEM Terrain Mesh Component
// ─────────────────────────────────────────────────────────────
function RealTerrainMesh({ demData, colorMode, wireframe }) {
  const meshRef = useRef();

  const { geo, minH, maxH } = useMemo(() => {
    const W = demData?.width || 128;
    const H = demData?.height || 128;
    const data = demData?.data;
    const range = demData?.elevation_range_m || 200;

    const geo = new THREE.PlaneGeometry(100, 100, W - 1, H - 1);
    const pos = geo.attributes.position;
    let minH = Infinity, maxH = -Infinity;

    for (let i = 0; i < pos.count; i++) {
      let z = 0;
      if (data && i < data.length) {
        // Scale normalized elevation to 3D vertical relief (max ~25 units)
        z = data[i] * Math.min(range * 0.1, 25);
      } else {
        // Fallback procedural wave if no data
        const x = pos.getX(i), y = pos.getY(i);
        z = Math.sin(x * 0.08) * Math.cos(y * 0.08) * 4;
      }

      pos.setZ(i, z);
      if (z < minH) minH = z;
      if (z > maxH) maxH = z;
    }

    geo.computeVertexNormals();
    return { geo, minH, maxH };
  }, [demData]);

  // Vertex coloring based on selected color mode
  const colors = useMemo(() => {
    const pos = geo.attributes.position;
    const colArr = new Float32Array(pos.count * 3);
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      const t = (z - minH) / (maxH - minH + 1e-6);

      if (colorMode === 'hazard') {
        if (t > 0.75)      c.setHex(0xC62828); // Very Dangerous
        else if (t > 0.5)  c.setHex(0xE65100); // Danger
        else if (t > 0.25) c.setHex(0xF57F17); // Moderate
        else               c.setHex(0x2E7D32); // Safe
      } else if (colorMode === 'elevation') {
        // Lunar elevation gradient: Deep teal/blue -> Green -> Yellow -> White
        c.setHSL(0.6 - t * 0.55, 0.75, 0.35 + t * 0.35);
      } else {
        // Monochromatic grayscale terrain
        const g = 0.2 + t * 0.6;
        c.setRGB(g, g, g);
      }

      colArr[i * 3]     = c.r;
      colArr[i * 3 + 1] = c.g;
      colArr[i * 3 + 2] = c.b;
    }
    return colArr;
  }, [geo, colorMode, minH, maxH]);

  const buffGeo = useMemo(() => {
    const g = geo.clone();
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return g;
  }, [geo, colors]);

  return (
    <mesh ref={meshRef} geometry={buffGeo} rotation={[-Math.PI / 2, 0, 0]} receiveShadow castShadow>
      <meshStandardMaterial vertexColors wireframe={wireframe} side={THREE.DoubleSide} roughness={0.8} />
    </mesh>
  );
}

// ─────────────────────────────────────────────────────────────
// Real Landing Site 3D Markers
// ─────────────────────────────────────────────────────────────
function SiteMarkers3D({ sites, show, selectedSite, demData }) {
  if (!show || !sites?.length) return null;

  const width = demData?.width || 128;
  const height = demData?.height || 128;
  const data = demData?.data;
  const range = demData?.elevation_range_m || 200;
  const maxRelief = Math.min(range * 0.1, 25);

  return sites.slice(0, 5).map((site, i) => {
    // Map grid coordinates (0-512) to 3D plane (-50 to +50)
    // In Three.js plane: X is left/right (-50 to 50), Z is top/bottom (-50 to 50)
    const normX = (site.x / 512);
    const normY = (site.y / 512);
    const posX = normX * 100 - 50;
    const posZ = normY * 100 - 50;

    // Estimate elevation Y offset at site position
    let elevY = 3;
    if (data) {
      const gridX = Math.min(Math.floor(normX * width), width - 1);
      const gridY = Math.min(Math.floor(normY * height), height - 1);
      const idx = gridY * width + gridX;
      if (idx >= 0 && idx < data.length) {
        elevY = data[idx] * maxRelief + 2;
      }
    }

    const isSelected = selectedSite && selectedSite.x === site.x && selectedSite.y === site.y;

    return (
      <group key={site.id || i} position={[posX, elevY, posZ]}>
        {/* Beacon cylinder */}
        <mesh position={[0, isSelected ? 4 : 2, 0]}>
          <cylinderGeometry args={[isSelected ? 1.8 : 1.2, isSelected ? 1.8 : 1.2, isSelected ? 8 : 4, 16]} />
          <meshStandardMaterial
            color={isSelected ? '#00E676' : i === 0 ? '#FFC107' : '#42A5F5'}
            emissive={isSelected ? '#00E676' : i === 0 ? '#FF8F00' : '#1565C0'}
            emissiveIntensity={0.6}
          />
        </mesh>

        {/* Selection ring marker */}
        {isSelected && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.2, 0]}>
            <ringGeometry args={[3, 4.5, 32]} />
            <meshBasicMaterial color="#00E676" side={THREE.DoubleSide} transparent opacity={0.8} />
          </mesh>
        )}
      </group>
    );
  });
}

// ─────────────────────────────────────────────────────────────
// Main Viewer3DPage Component
// ─────────────────────────────────────────────────────────────
export default function Viewer3DPage() {
  const { state } = usePipeline();
  const orbitRef = useRef();

  const [demData, setDemData]         = useState(null);
  const [loadingDem, setLoadingDem]   = useState(false);
  const [wireframe, setWireframe]     = useState(false);
  const [colorMode, setColorMode]     = useState('elevation');
  const [showSites, setShowSites]     = useState(true);
  const [ambIntensity, setAmb]         = useState(0.4);
  const [dirIntensity, setDir]         = useState(1.5);
  const [sourceMode, setSourceMode]   = useState(state.srDone ? 'sr' : 'original');

  // Fetch real DEM data from backend
  useEffect(() => {
    if (!state.datasetKey) return;
    setLoadingDem(true);
    API.get('/dem-data', { params: { source: sourceMode, resolution: 128 } })
      .then(res => setDemData(res.data))
      .catch(() => setDemData(null))
      .finally(() => setLoadingDem(false));
  }, [state.datasetKey, sourceMode, state.srDone]);

  // Camera preset handlers
  const setCameraView = (view) => {
    if (!orbitRef.current) return;
    const controls = orbitRef.current;
    controls.target.set(0, 0, 0);

    switch (view) {
      case 'top':
        controls.object.position.set(0, 110, 0.1);
        break;
      case 'front':
        controls.object.position.set(0, 20, 100);
        break;
      case 'side':
        controls.object.position.set(100, 20, 0);
        break;
      case 'perspective':
      default:
        controls.object.position.set(0, 65, 95);
        break;
    }
    controls.update();
  };

  return (
    <Box sx={{ display: 'flex', height: '100%', overflow: 'hidden' }}>

      {/* 3D Viewport */}
      <Box sx={{ flexGrow: 1, bgcolor: '#060a14', position: 'relative' }}>
        {loadingDem ? (
          <Box sx={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 2 }}>
            <CircularProgress color="primary" />
            <Typography variant="body2" color="rgba(255,255,255,0.7)">Loading 3D Terrain Grid...</Typography>
          </Box>
        ) : (
          <Canvas shadows>
            <PerspectiveCamera makeDefault position={[0, 65, 95]} fov={45} />
            <ambientLight intensity={ambIntensity} />
            <directionalLight position={[100, 80, 50]} intensity={dirIntensity} castShadow />
            <directionalLight position={[-80, 40, -60]} intensity={0.4} color="#c0d8ff" />

            <RealTerrainMesh demData={demData} colorMode={colorMode} wireframe={wireframe} />
            <SiteMarkers3D sites={state.sitesData} show={showSites} selectedSite={state.selectedSite} demData={demData} />

            <OrbitControls ref={orbitRef} enablePan enableZoom enableRotate makeDefault maxPolarAngle={Math.PI / 2 - 0.02} />
            <gridHelper args={[200, 40, '#1a2332', '#0f1825']} position={[0, -1, 0]} />
          </Canvas>
        )}

        {/* Top-left Info Badge */}
        <Box sx={{ position: 'absolute', top: 12, left: 12, bgcolor: 'rgba(0,0,0,0.75)', borderRadius: 1.5, px: 2, py: 1, border: '1px solid rgba(255,255,255,0.1)' }}>
          <Typography variant="caption" sx={{ color: '#FF6F00', fontFamily: 'monospace', fontWeight: 700, display: 'block' }}>
            CHANDRAVISION 3D REAL TERRAIN VIEWER
          </Typography>
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.72rem' }}>
            Data Source: {sourceMode === 'sr' ? 'Super-Resolved 1.25m DEM' : 'Original 5m DEM'} | Relief Range: {demData?.elevation_range_m?.toFixed(1) ?? '–'} m
          </Typography>
        </Box>

        {/* Selected site floating notification */}
        {state.selectedSite && (
          <Box sx={{ position: 'absolute', bottom: 16, left: 16, bgcolor: 'rgba(0,230,118,0.15)', border: '1px solid #00E676', borderRadius: 1.5, px: 2, py: 1, color: '#fff' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <LocationOn sx={{ color: '#00E676', fontSize: 18 }} />
              <Typography variant="body2" fontWeight={700}>
                Focused Landing Site: Site #{state.sitesData ? state.sitesData.indexOf(state.selectedSite) + 1 : 1}
              </Typography>
            </Box>
            <Typography variant="caption" color="rgba(255,255,255,0.8)">
              Hazard: {state.selectedSite.hazard_score} | Grid: ({state.selectedSite.x}, {state.selectedSite.y})
            </Typography>
          </Box>
        )}
      </Box>

      {/* Control Panel */}
      <Box sx={{ width: 270, bgcolor: 'background.paper', borderLeft: '1px solid', borderColor: 'divider',
                  p: 2, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>

        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>3D Terrain Controls</Typography>
        <Divider />

        {/* Data Source Switch */}
        <Box>
          <Typography variant="caption" color="text.secondary" gutterBottom display="block" fontWeight={700}>DEM SOURCE</Typography>
          <Grid container spacing={1}>
            <Grid item xs={6}>
              <Button fullWidth size="small" variant={sourceMode === 'original' ? 'contained' : 'outlined'}
                onClick={() => setSourceMode('original')}>Original 5m</Button>
            </Grid>
            <Grid item xs={6}>
              <Button fullWidth size="small" variant={sourceMode === 'sr' ? 'contained' : 'outlined'}
                disabled={!state.srDone} onClick={() => setSourceMode('sr')}>SR 1.25m</Button>
            </Grid>
          </Grid>
        </Box>

        <Divider />

        {/* Camera Presets */}
        <Box>
          <Typography variant="caption" color="text.secondary" gutterBottom display="block" fontWeight={700}>CAMERA PRESETS</Typography>
          <Grid container spacing={0.8}>
            <Grid item xs={6}>
              <Button fullWidth size="small" variant="outlined" onClick={() => setCameraView('perspective')}>Perspective</Button>
            </Grid>
            <Grid item xs={6}>
              <Button fullWidth size="small" variant="outlined" onClick={() => setCameraView('top')}>Top Down</Button>
            </Grid>
            <Grid item xs={6}>
              <Button fullWidth size="small" variant="outlined" onClick={() => setCameraView('front')}>Front View</Button>
            </Grid>
            <Grid item xs={6}>
              <Button fullWidth size="small" variant="outlined" onClick={() => setCameraView('side')}>Side View</Button>
            </Grid>
          </Grid>
        </Box>

        <Divider />

        {/* Color Mode */}
        <Box>
          <Typography variant="caption" color="text.secondary" gutterBottom display="block" fontWeight={700}>COLOR SHADING</Typography>
          {['elevation', 'hazard', 'grayscale'].map(m => (
            <Button key={m} fullWidth size="small" variant={colorMode === m ? 'contained' : 'outlined'}
              sx={{ mb: 0.5, textTransform: 'capitalize' }} onClick={() => setColorMode(m)}>
              {m}
            </Button>
          ))}
        </Box>

        <Divider />

        {/* Toggles */}
        <Box>
          <Typography variant="caption" color="text.secondary" gutterBottom display="block" fontWeight={700}>VISIBILITY LAYERS</Typography>
          <FormControlLabel
            label={<Typography variant="body2">Wireframe Mesh</Typography>}
            control={<Switch checked={wireframe} size="small" onChange={e => setWireframe(e.target.checked)} />}
          />
          <FormControlLabel
            label={<Typography variant="body2">Landing Sites</Typography>}
            control={<Switch checked={showSites} size="small" onChange={e => setShowSites(e.target.checked)} disabled={!state.landingDone} />}
          />
        </Box>

        <Divider />

        {/* Lighting Sliders */}
        <Box>
          <Typography variant="caption" color="text.secondary" gutterBottom display="block" fontWeight={700}>SUN LIGHTING</Typography>
          <Typography variant="caption" display="block">Ambient Light</Typography>
          <Slider size="small" value={ambIntensity} min={0} max={1.5} step={0.05} onChange={(_, v) => setAmb(v)} />
          <Typography variant="caption" display="block">Sun Intensity</Typography>
          <Slider size="small" value={dirIntensity} min={0} max={3} step={0.1} onChange={(_, v) => setDir(v)} />
        </Box>

        <Box sx={{ mt: 'auto', pt: 1, borderTop: '1px solid', borderColor: 'divider' }}>
          <Typography variant="caption" color="text.secondary">
            Left drag: Orbit | Right drag: Pan | Scroll: Zoom
          </Typography>
        </Box>

      </Box>
    </Box>
  );
}
