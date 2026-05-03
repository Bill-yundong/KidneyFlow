import type { UreaDataPoint, DialysisParameters } from '../types';

export class UreaKineticsEngine {
  private initialUrea: number;
  private patientWeight: number;
  private parameters: DialysisParameters;
  private dataPoints: UreaDataPoint[] = [];
  private startTime: number = 0;
  
  constructor(initialUrea: number, patientWeight: number, parameters: DialysisParameters) {
    this.initialUrea = initialUrea;
    this.patientWeight = patientWeight;
    this.parameters = parameters;
  }

  start(): void {
    this.startTime = Date.now();
    this.dataPoints = [];
    this.recordDataPoint(0);
  }

  getElapsedMinutes(): number {
    return (Date.now() - this.startTime) / 1000 / 60;
  }

  calculateUreaAtTime(minutes: number): number {
    const clearanceRate = this.calculateClearanceRate();
    
    const singlePoolKinetics = this.initialUrea * Math.exp(
      -clearanceRate * minutes / this.getV()
    );
    
    const reboundFactor = this.calculateReboundFactor(minutes);
    
    return singlePoolKinetics * reboundFactor;
  }

  private calculateClearanceRate(): number {
    const { bloodFlowRate, dialysateFlowRate, dialyzerSurfaceArea } = this.parameters;
    
    const Qb = bloodFlowRate;
    const Qd = dialysateFlowRate;
    const KoA = 800 * dialyzerSurfaceArea;
    
    const clearance = (Qb * Qd * (1 - Math.exp(-KoA * (1/Qb + 1/Qd)))) / 
                      (Qb - Qd * Math.exp(-KoA * (1/Qb + 1/Qd)));
    
    return Math.min(clearance, Qb * 0.9);
  }

  private getV(): number {
    return this.patientWeight * 0.58;
  }

  private calculateReboundFactor(minutes: number): number {
    if (minutes < this.parameters.sessionDuration) {
      return 1;
    }
    
    const reboundMinutes = minutes - this.parameters.sessionDuration;
    return 1 + 0.3 * (1 - Math.exp(-reboundMinutes / 30));
  }

  calculateDialysateUrea(bloodUrea: number, _minutes: number): number {
    const clearanceRate = this.calculateClearanceRate();
    const { dialysateFlowRate } = this.parameters;
    
    const extractionRatio = Math.min(
      clearanceRate / (this.parameters.bloodFlowRate * 0.9),
      0.9
    );
    
    return bloodUrea * extractionRatio * (dialysateFlowRate > 0 ? 
      this.parameters.bloodFlowRate / dialysateFlowRate : 0);
  }

  recordDataPoint(minutes?: number): UreaDataPoint {
    const elapsedMinutes = minutes ?? this.getElapsedMinutes();
    const bloodUrea = this.calculateUreaAtTime(elapsedMinutes);
    const dialysateUrea = this.calculateDialysateUrea(bloodUrea, elapsedMinutes);
    const clearanceRate = this.calculateClearanceRate();
    
    const dataPoint: UreaDataPoint = {
      timestamp: Date.now(),
      bloodUrea,
      dialysateUrea,
      clearanceRate
    };
    
    this.dataPoints.push(dataPoint);
    return dataPoint;
  }

  getDataPoints(): UreaDataPoint[] {
    return [...this.dataPoints];
  }

  getCurrentKtV(): number {
    const elapsedMinutes = this.getElapsedMinutes();
    const clearanceRate = this.calculateClearanceRate();
    const V = this.getV();
    
    return (clearanceRate * elapsedMinutes) / V / 60;
  }

  getUreaReductionRatio(): number {
    if (this.dataPoints.length < 2) return 0;
    
    const firstPoint = this.dataPoints[0];
    const lastPoint = this.dataPoints[this.dataPoints.length - 1];
    
    return ((firstPoint.bloodUrea - lastPoint.bloodUrea) / firstPoint.bloodUrea) * 100;
  }

  getProjectedEndUrea(): number {
    return this.calculateUreaAtTime(this.parameters.sessionDuration);
  }

  updateParameters(parameters: Partial<DialysisParameters>): void {
    this.parameters = { ...this.parameters, ...parameters };
  }

  reset(): void {
    this.dataPoints = [];
    this.startTime = Date.now();
  }
}

export default UreaKineticsEngine;
