/**
 * ChandraVision – Global Pipeline Context
 * Provides pipeline state and dispatch to all pages.
 */
import React, { createContext, useContext, useReducer } from 'react';

const PipelineContext = createContext(null);

const initial = {
  // Dataset
  datasetKey:      null,
  datasetMeta:     null,
  // Pipeline flags
  preprocessDone:  false,
  srDone:          false,
  terrainDone:     false,
  hazardDone:      false,
  landingDone:     false,
  // Results
  preprocessData:  null,
  srData:          null,
  terrainData:     null,
  hazardData:      null,
  sitesData:       null,
  selectedSite:    null,
  dashboardData:   null,
};

function reducer(state, action) {
  switch (action.type) {
    case 'SET_DATASET':
      return { ...initial, datasetKey: action.key, datasetMeta: action.meta };
    case 'SET_PREPROCESS':
      return { ...state, preprocessDone: true, preprocessData: action.data };
    case 'SET_SR':
      return { ...state, srDone: true, srData: action.data };
    case 'SET_TERRAIN':
      return { ...state, terrainDone: true, terrainData: action.data };
    case 'SET_HAZARD':
      return { ...state, hazardDone: true, hazardData: action.data };
    case 'SET_LANDING':
      return { ...state, landingDone: true, sitesData: action.data, selectedSite: action.data?.[0] || null };
    case 'SET_SELECTED_SITE':
      return { ...state, selectedSite: action.site };
    case 'SET_DASHBOARD':
      return { ...state, dashboardData: action.data };
    case 'RESET':
      return { ...initial };
    default:
      return state;
  }
}

export function PipelineProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initial);
  return (
    <PipelineContext.Provider value={{ state, dispatch }}>
      {children}
    </PipelineContext.Provider>
  );
}

export function usePipeline() {
  const ctx = useContext(PipelineContext);
  if (!ctx) throw new Error('usePipeline must be used inside PipelineProvider');
  return ctx;
}
