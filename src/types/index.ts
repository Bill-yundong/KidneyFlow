export interface Vector2D {
  x: number;
  y: number;
}

export interface FlowParticle {
  id: number;
  position: Vector2D;
  velocity: Vector2D;
  concentration: number;
  age: number;
}

export interface DialysisParameters {
  bloodFlowRate: number;
  dialysateFlowRate: number;
  ultrafiltrationRate: number;
  dialyzerSurfaceArea: number;
  ureaKtV: number;
  sessionDuration: number;
}

export interface PatientProfile {
  id?: number;
  name: string;
  age: number;
  weight: number;
  gender: 'male' | 'female';
  dryWeight: number;
  baselineUrea: number;
  createdAt: number;
  updatedAt: number;
}

export interface DialysisSession {
  id?: number;
  patientId: number;
  startTime: number;
  endTime?: number;
  parameters: DialysisParameters;
  ureaTrend: UreaDataPoint[];
  ultrafiltrationLog: UltrafiltrationPoint[];
  status: 'active' | 'completed' | 'interrupted';
}

export interface UreaDataPoint {
  timestamp: number;
  bloodUrea: number;
  dialysateUrea: number;
  clearanceRate: number;
}

export interface UltrafiltrationPoint {
  timestamp: number;
  currentUltrafiltration: number;
  targetUltrafiltration: number;
  ultrafiltrationRate: number;
}

export interface FlowFieldConfig {
  width: number;
  height: number;
  gridSize: number;
  inletVelocity: number;
  outletPressure: number;
  membranePermeability: number;
}

export interface SimulationState {
  isRunning: boolean;
  elapsedTime: number;
  flowParticles: FlowParticle[];
  velocityField: Float32Array;
  pressureField: Float32Array;
  concentrationField: Float32Array;
}

export interface WasmModule {
  memory: WebAssembly.Memory;
  initSimulation: (width: number, height: number) => void;
  stepSimulation: (dt: number, bloodFlow: number, dialysateFlow: number) => void;
  getVelocityField: () => number;
  getPressureField: () => number;
  getConcentrationField: () => number;
  calculateUreaClearance: (time: number, ktV: number, initialUrea: number) => number;
  freeSimulation: () => void;
}
