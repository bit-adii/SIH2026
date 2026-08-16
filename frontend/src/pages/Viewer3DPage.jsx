/**
 * Viewer3DPage – Interactive Three.js terrain viewer with controls
 */
import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';
import {
  Box, Card, CardContent, Typography, FormControlLabel, Switch,
  Divider, Button, Slider, Grid,
} from '@mui/material';
import { usePipeline } from '../context/PipelineContext';

// ── Procedural terrain mesh ─────────────────────────────
function TerrainMesh({ colorMode, wireframe, terrainData }) {
  const meshRef = useRef();
  const W = 128, H = 128;

  const { geo, minH, maxH } = useMemo(() => {
    const geo   = new THREE.PlaneGeometry(100, 100, W - 1, H - 1);
    const pos   = geo.attributes.position;
    let minH = Infinity, maxH = -Infinity;

    // Base noise terrain
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      let z = Math.sin(x * 0.08) * Math.cos(y * 0.08) * 3.5
            + Math.sin(x * 0.04 + y * 0.04) * 6
            + Math.cos(x * 0.12) * 1.5;

      // Add crater-like depressions
      const d1 = Math.sqrt((x - 10) ** 2 + (y + 5) ** 2);
      if (d1 < 18) z -= (18 - d1) * 0.45;

      const d2 = Math.sqrt((x + 20) ** 2 + (y - 15) ** 2);
      if (d2 < 10) z -= (10 - d2) * 0.6;

      if (terrainData) {
        // Scale to real max slope if available
        z *= Math.min(terrainData.slope_max / 15, 3);
      }

      pos.setZ(i, z);
      if (z < minH) minH = z;
      if (z > maxH) maxH = z;
    }
    geo.computeVertexNormals();
    return { geo, minH, maxH };
  }, [terrainData]);

  const colors = useMemo(() => {
    const pos   = geo.attributes.position;
    const colArr = new Float32Array(pos.count * 3);
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      const t = (z - minH) / (maxH - minH + 1e-6);

      if (colorMode === 'hazard') {
        if (t > 0.75)      c.setHex(0xC62828);
        else if (t > 0.5)  c.setHex(0xE65100);
        else if (t > 0.25) c.setHex(0xF57F17);
        else               c.setHex(0x2E7D32);
      } else if (colorMode === 'elevation') {
        c.setHSL(0.6 - t * 0.5, 0.7, 0.35 + t * 0.3);
      } else {
        const g = 0.25 + t * 0.5;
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
      <meshStandardMaterial vertexColors wireframe={wireframe} side={THREE.DoubleSide} roughness={0.85} />
    </mesh>
  );
}

// ── Landing site markers ─────────────────────────────────
function SiteMarkers({ sites, show }) {
  if (!show || !sites?.length) return null;
  return sites.slice(0, 5).map((_, i) => {
    const angle  = (i / 5) * Math.PI * 2;
    const radius = 20 + i * 5;
    return (
      <group key={i} position={[Math.cos(angle) * radius, 3, Math.sin(angle) * radius]}>
        <mesh>
          <cylinderGeometry args={[1.5, 1.5, 4, 16]} />
          <meshStandardMaterial color={i === 0 ? '#00E676' : '#42A5F5'} />
        </mesh>
      </group>
    );
  });
}

export default function Viewer3DPage() {
  const { state } = usePipeline();
  const orbitRef  = useRef();
  const [wireframe,  setWireframe]  = useState(false);
  const [colorMode,  setColorMode]  = useState('elevation');
  const [showSites,  setShowSites]  = useState(false);
  const [ambIntensity, setAmb]      = useState(0.4);
  const [dirIntensity, setDir]      = useState(1.5);

  const resetCamera = () => {
    if (orbitRef.current) {
      orbitRef.current.reset();
    }
  };

  return (
    <Box sx={{ display: 'flex', height: '100%', overflow: 'hidden' }}>

      {/* 3D Viewport */}
      <Box sx={{ flexGrow: 1, bgcolor: '#060a14', position: 'relative' }}>
        <Canvas shadows>
          <PerspectiveCamera makeDefault position={[0, 60, 90]} fov={45} />
          <ambientLight intensity={ambIntensity} />
          <directionalLight position={[100, 80, 50]} intensity={dirIntensity} castShadow />
          <directionalLight position={[-80, 40, -60]} intensity={0.4} color="#c0d8ff" />
          <TerrainMesh colorMode={colorMode} wireframe={wireframe} terrainData={state.terrainData} />
          <SiteMarkers sites={state.sitesData} show={showSites} />
          <OrbitControls ref={orbitRef} enablePan enableZoom enableRotate makeDefault />
          {/* Grid floor */}
          <gridHelper args={[200, 40, '#1a2332', '#0f1825']} position={[0, -10, 0]} />
        </Canvas>

        {/* Overlay info */}
        <Box sx={{ position: 'absolute', top: 12, left: 12, bgcolor: 'rgba(0,0,0,0.7)', borderRadius: 1, px: 1.5, py: 0.75 }}>
          <Typography variant="caption" sx={{ color: '#fff', fontFamily: 'monospace' }}>
            ChandraVision 3D Terrain Viewer · {colorMode.toUpperCase()} MODE
          </Typography>
        </Box>
      </Box>

      {/* Control Panel */}
      <Box sx={{ width: 260, bgcolor: 'background.paper', borderLeft: '1px solid', borderColor: 'divider',
                  p: 2, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>

        <Typography variant="subtitle2">View Controls</Typography>
        <Divider />

        {/* Color mode */}
        <Box>
          <Typography variant="caption" color="text.secondary" gutterBottom display="block">COLOR MODE</Typography>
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
          <Typography variant="caption" color="text.secondary" gutterBottom display="block">LAYERS</Typography>
          <FormControlLabel
            label={<Typography variant="body2">Wireframe</Typography>}
            control={<Switch checked={wireframe} size="small" onChange={e => setWireframe(e.target.checked)} />}
          />
          <FormControlLabel
            label={<Typography variant="body2">Landing Sites</Typography>}
            control={<Switch checked={showSites} size="small" onChange={e => setShowSites(e.target.checked)} disabled={!state.landingDone} />}
          />
        </Box>

        <Divider />

        {/* Lighting */}
        <Box>
          <Typography variant="caption" color="text.secondary" gutterBottom display="block">LIGHTING</Typography>
          <Typography variant="caption" display="block" sx={{ mb: 0.5 }}>Ambient</Typography>
          <Slider size="small" value={ambIntensity} min={0} max={1.5} step={0.05} onChange={(_, v) => setAmb(v)} />
          <Typography variant="caption" display="block" sx={{ mb: 0.5 }}>Directional</Typography>
          <Slider size="small" value={dirIntensity} min={0} max={3} step={0.1} onChange={(_, v) => setDir(v)} />
        </Box>

        <Divider />

        {/* Camera presets */}
        <Box>
          <Typography variant="caption" color="text.secondary" gutterBottom display="block">CAMERA</Typography>
          <Button fullWidth size="small" variant="outlined" sx={{ mb: 0.5 }} onClick={resetCamera}>Reset Camera</Button>
        </Box>

        <Divider />

        {/* Legend */}
        {colorMode === 'hazard' && (
          <Box>
            <Typography variant="caption" color="text.secondary" gutterBottom display="block">HAZARD LEGEND</Typography>
            {[['#2E7D32','Safe'], ['#F57F17','Moderate'], ['#E65100','Danger'], ['#C62828','Very Dangerous']].map(([col, lab]) => (
              <Box key={lab} sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                <Box sx={{ width: 12, height: 12, borderRadius: '50%', bgcolor: col }} />
                <Typography variant="caption">{lab}</Typography>
              </Box>
            ))}
          </Box>
        )}

        <Box sx={{ mt: 'auto' }}>
          <Typography variant="caption" color="text.secondary">
            Navigation<br />
            Left drag: Rotate<br />
            Right drag: Pan<br />
            Scroll: Zoom
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}
