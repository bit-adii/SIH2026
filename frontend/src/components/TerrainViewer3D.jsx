import React, { useRef, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Card, CardContent, Typography, Box, FormControlLabel, Switch, Paper, Divider } from '@mui/material';
import * as THREE from 'three';

// Generate some mock procedural terrain for the viewer
function TerrainMesh({ wireframe, showHazards, showSites }) {
  const meshRef = useRef();
  
  const { geometry, colors } = useMemo(() => {
    const geo = new THREE.PlaneGeometry(100, 100, 128, 128);
    const pos = geo.attributes.position;
    const colors = [];
    const color = new THREE.Color();
    
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      
      // Procedural height (mock)
      let z = Math.sin(x * 0.1) * Math.cos(y * 0.1) * 2;
      z += Math.sin(x * 0.05 + y * 0.05) * 4;
      
      // Add a mock crater
      const dist = Math.sqrt(x*x + y*y);
      if (dist < 15) {
        z -= (15 - dist) * 0.5;
      }
      
      pos.setZ(i, z);
      
      // Determine color
      if (showHazards) {
        // High slope or crater
        if (Math.abs(z) > 3 || (dist < 15 && dist > 10)) {
          color.setHex(0xF44336); // Danger
        } else if (dist < 10) {
          color.setHex(0xFF9800); // Mod
        } else {
          color.setHex(0x4CAF50); // Safe
        }
      } else {
        color.setHex(0x9E9E9E); // Base lunar gray
      }
      colors.push(color.r, color.g, color.b);
    }
    
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return { geometry: geo, colors };
  }, [showHazards]);

  return (
    <mesh ref={meshRef} geometry={geometry} rotation={[-Math.PI / 2, 0, 0]}>
      <meshStandardMaterial 
        vertexColors 
        wireframe={wireframe} 
        side={THREE.DoubleSide} 
        roughness={0.8}
      />
    </mesh>
  );
}

// Landing Sites
function LandingSites({ visible }) {
  if (!visible) return null;
  return (
    <mesh position={[20, 2, 20]}>
      <cylinderGeometry args={[2, 2, 4, 16]} />
      <meshStandardMaterial color="#00BCD4" />
    </mesh>
  );
}

export default function TerrainViewer3D({ state }) {
  const [wireframe, setWireframe] = useState(false);
  const [showHazards, setShowHazards] = useState(false);
  const [showSites, setShowSites] = useState(false);

  const isTerrainReady = state.superResComplete;
  const isHazardsReady = state.hazardComplete;
  const isSitesReady = state.landingComplete;

  return (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'row' }}>
      {/* 3D Viewport */}
      <Box sx={{ flexGrow: 1, position: 'relative', bgcolor: '#0b0f19' }}>
        {!isTerrainReady && (
          <Box sx={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', color: 'white', zIndex: 10 }}>
            <Typography>Run pipeline to generate 3D Terrain</Typography>
          </Box>
        )}
        <Canvas camera={{ position: [0, 50, 80], fov: 45 }}>
          <ambientLight intensity={0.4} />
          <directionalLight position={[100, 50, 0]} intensity={1.5} castShadow />
          {isTerrainReady && (
            <TerrainMesh wireframe={wireframe} showHazards={showHazards} showSites={showSites} />
          )}
          {isSitesReady && <LandingSites visible={showSites} />}
          <OrbitControls enablePan={true} enableZoom={true} enableRotate={true} />
        </Canvas>
      </Box>

      {/* Controls Sidebar */}
      <Box sx={{ width: 250, borderLeft: '1px solid #ddd', p: 2, display: 'flex', flexDirection: 'column' }}>
        <Typography variant="h6" gutterBottom>View Controls</Typography>
        <Divider sx={{ mb: 2 }} />
        
        <FormControlLabel 
          control={<Switch checked={wireframe} onChange={(e) => setWireframe(e.target.checked)} disabled={!isTerrainReady} />} 
          label="Wireframe Mode" 
        />
        
        <FormControlLabel 
          control={<Switch checked={showHazards} onChange={(e) => setShowHazards(e.target.checked)} disabled={!isHazardsReady} />} 
          label="Hazard Overlay" 
        />
        
        <FormControlLabel 
          control={<Switch checked={showSites} onChange={(e) => setShowSites(e.target.checked)} disabled={!isSitesReady} />} 
          label="Landing Zones" 
        />

        <Box sx={{ mt: 'auto' }}>
          <Typography variant="caption" color="textSecondary">
            Navigation:<br/>
            - Left Click: Rotate<br/>
            - Right Click: Pan<br/>
            - Scroll: Zoom
          </Typography>
        </Box>
      </Box>
    </Card>
  );
}
