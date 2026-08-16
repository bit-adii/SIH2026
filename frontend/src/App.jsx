/**
 * ChandraVision – App Shell
 * Implements the full navigation layout with 8 pages.
 */
import React, { useState } from 'react';
import {
  ThemeProvider, CssBaseline, Box, AppBar, Toolbar, Typography,
  Drawer, List, ListItemButton, ListItemIcon, ListItemText,
  Divider, Chip, Tooltip,
} from '@mui/material';
import {
  Dashboard, Dataset, AutoFixHigh, Terrain, Warning,
  LocationOn, ViewInAr, Description, FiberManualRecord,
} from '@mui/icons-material';
import theme from './theme';
import { PipelineProvider, usePipeline } from './context/PipelineContext';

import DashboardPage   from './pages/DashboardPage';
import DatasetPage     from './pages/DatasetPage';
import SuperResPage    from './pages/SuperResPage';
import TerrainPage     from './pages/TerrainPage';
import HazardPage      from './pages/HazardPage';
import LandingPage     from './pages/LandingPage';
import Viewer3DPage    from './pages/Viewer3DPage';
import ReportPage      from './pages/ReportPage';

const DRAWER_W = 232;

const PAGES = [
  { id: 'dashboard', label: 'Dashboard',          icon: <Dashboard />,    always: true  },
  { id: 'dataset',   label: 'Select Dataset',     icon: <Dataset />,      always: true  },
  { id: 'superres',  label: 'Super Resolution',   icon: <AutoFixHigh />,  needs: 'datasetKey' },
  { id: 'terrain',   label: 'Terrain Analysis',   icon: <Terrain />,      needs: 'srDone'     },
  { id: 'hazard',    label: 'Hazard Map',          icon: <Warning />,      needs: 'terrainDone'},
  { id: 'landing',   label: 'Landing Sites',       icon: <LocationOn />,   needs: 'hazardDone' },
  { id: 'viewer3d',  label: '3D Terrain Viewer',  icon: <ViewInAr />,     needs: 'datasetKey' },
  { id: 'report',    label: 'Mission Report',      icon: <Description />,  needs: 'landingDone'},
];

function isUnlocked(page, state) {
  if (page.always) return true;
  if (!page.needs) return true;
  return !!state[page.needs];
}

function NavList({ active, setActive }) {
  const { state } = usePipeline();
  return (
    <List disablePadding>
      {PAGES.map((pg, i) => {
        const unlocked = isUnlocked(pg, state);
        const selected = active === pg.id;
        return (
          <React.Fragment key={pg.id}>
            {i === 2 && <Divider sx={{ my: 0.5 }} />}
            <Tooltip title={!unlocked ? 'Complete previous step first' : ''} placement="right">
              <span>
                <ListItemButton
                  disabled={!unlocked}
                  selected={selected}
                  onClick={() => setActive(pg.id)}
                  sx={{
                    mx: 1, borderRadius: 1.5, mb: 0.5,
                    pl: 1.5,
                    borderLeft: selected ? '3px solid #FF6F00' : '3px solid transparent',
                    bgcolor: selected ? 'rgba(255,111,0,0.08)' : 'transparent',
                    '&.Mui-selected': { bgcolor: 'rgba(255,111,0,0.08)' },
                    '&.Mui-disabled': { opacity: 0.4 },
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 36, color: selected ? 'primary.main' : 'text.secondary' }}>
                    {pg.icon}
                  </ListItemIcon>
                  <ListItemText
                    primary={pg.label}
                    primaryTypographyProps={{
                      fontSize: '0.82rem', fontWeight: selected ? 700 : 400,
                      color: selected ? 'primary.main' : 'text.primary',
                    }}
                  />
                </ListItemButton>
              </span>
            </Tooltip>
          </React.Fragment>
        );
      })}
    </List>
  );
}

function AppShell() {
  const [active, setActive] = useState('dashboard');
  const { state } = usePipeline();

  const renderPage = () => {
    switch (active) {
      case 'dashboard': return <DashboardPage onNavigate={setActive} />;
      case 'dataset':   return <DatasetPage   onNext={() => setActive('superres')} />;
      case 'superres':  return <SuperResPage  onNext={() => setActive('terrain')} />;
      case 'terrain':   return <TerrainPage   onNext={() => setActive('hazard')} />;
      case 'hazard':    return <HazardPage    onNext={() => setActive('landing')} />;
      case 'landing':   return <LandingPage   onNext={() => setActive('report')} />;
      case 'viewer3d':  return <Viewer3DPage />;
      case 'report':    return <ReportPage />;
      default:          return <DashboardPage onNavigate={setActive} />;
    }
  };

  return (
    <Box sx={{ display: 'flex', height: '100vh', flexDirection: 'column', bgcolor: 'background.default' }}>

      {/* Top App Bar */}
      <AppBar position="static" elevation={0} sx={{ zIndex: 1201 }}>
        <Toolbar variant="dense" sx={{ minHeight: 48 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, letterSpacing: 0.5, mr: 2 }}>
            ChandraVision
          </Typography>
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)', mr: 'auto' }}>
            AI-Based Lunar Hazard Mapping & Safe Landing Site Selection
          </Typography>
          <Chip
            size="small"
            icon={<FiberManualRecord sx={{ fontSize: '10px !important', color: '#2ecc71 !important' }} />}
            label="API Online"
            sx={{ color: '#fff', borderColor: 'rgba(255,255,255,0.3)', mr: 1.5, fontSize: '0.7rem' }}
            variant="outlined"
          />
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.7)' }}>
            Dataset: {state.datasetMeta?.label ?? 'None selected'}
          </Typography>
        </Toolbar>
      </AppBar>

      <Box sx={{ display: 'flex', flexGrow: 1, overflow: 'hidden' }}>

        {/* Sidebar */}
        <Drawer
          variant="permanent"
          sx={{
            width: DRAWER_W, flexShrink: 0,
            '& .MuiDrawer-paper': { width: DRAWER_W, boxSizing: 'border-box', position: 'relative' },
          }}
        >
          <Box sx={{ px: 1.5, py: 1.5 }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, letterSpacing: '0.08em' }}>
              PIPELINE
            </Typography>
          </Box>
          <NavList active={active} setActive={setActive} />

          <Box sx={{ mt: 'auto', px: 2, py: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
            <Typography variant="caption" color="text.secondary">
              SIH 2026 · ISRO Prototype
            </Typography>
          </Box>
        </Drawer>

        {/* Main Content */}
        <Box
          component="main"
          sx={{ flexGrow: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
        >
          {renderPage()}
        </Box>

      </Box>
    </Box>
  );
}

export default function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <PipelineProvider>
        <AppShell />
      </PipelineProvider>
    </ThemeProvider>
  );
}
