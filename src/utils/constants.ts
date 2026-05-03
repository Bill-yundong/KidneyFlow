export const DEFAULT_DIALYSIS_PARAMS = {
  bloodFlowRate: 300,
  dialysateFlowRate: 500,
  ultrafiltrationRate: 10,
  dialyzerSurfaceArea: 1.8,
  ureaKtV: 1.2,
  sessionDuration: 240
};

export const DEFAULT_FLOW_CONFIG = {
  width: 800,
  height: 400,
  gridSize: 20,
  inletVelocity: 0.5,
  outletPressure: 0,
  membranePermeability: 0.8
};

export const COLORS = {
  blood: '#e74c3c',
  dialysate: '#3498db',
  membrane: '#95a5a6',
  lowVelocity: '#2c3e50',
  highVelocity: '#e67e22',
  lowConcentration: '#1abc9c',
  highConcentration: '#f39c12',
  text: '#ecf0f1',
  background: '#1a1a2e',
  card: '#16213e',
  accent: '#0f3460'
};

export const INDEXEDDB_CONFIG = {
  dbName: 'KidneyFlowDB',
  dbVersion: 1,
  stores: {
    patients: 'id',
    sessions: 'id'
  }
};
