import type { FlowParticle, FlowFieldConfig, SimulationState } from '../types';
import { DEFAULT_FLOW_CONFIG } from './constants';

class FlowSimulator {
  private config: FlowFieldConfig;
  private particles: FlowParticle[] = [];
  private velocityField: Float32Array;
  private pressureField: Float32Array;
  private concentrationField: Float32Array;
  private particleIdCounter = 0;

  constructor(config: Partial<FlowFieldConfig> = {}) {
    this.config = { ...DEFAULT_FLOW_CONFIG, ...config };
    const gridSize = this.config.width * this.config.height;
    this.velocityField = new Float32Array(gridSize * 2);
    this.pressureField = new Float32Array(gridSize);
    this.concentrationField = new Float32Array(gridSize);
    this.initFields();
  }

  private initFields(): void {
    const { width, height } = this.config;
    
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        
        if (x === 0) {
          this.velocityField[idx * 2] = this.config.inletVelocity;
          this.velocityField[idx * 2 + 1] = 0;
          this.pressureField[idx] = 1.0;
          this.concentrationField[idx] = 1.0;
        } else if (x === width - 1) {
          this.velocityField[idx * 2] = this.config.inletVelocity;
          this.velocityField[idx * 2 + 1] = 0;
          this.pressureField[idx] = 0;
        } else {
          this.velocityField[idx * 2] = this.config.inletVelocity * (1 + Math.sin(y * 0.1) * 0.3);
          this.velocityField[idx * 2 + 1] = Math.sin(x * 0.05 + y * 0.1) * 0.1;
        }
      }
    }
  }

  private createParticle(): FlowParticle {
    const { height, inletVelocity } = this.config;
    const yPos = Math.random() * height;
    
    return {
      id: this.particleIdCounter++,
      position: { x: 0, y: yPos },
      velocity: { x: inletVelocity, y: (Math.random() - 0.5) * 0.2 },
      concentration: 1.0,
      age: 0
    };
  }

  step(dt: number, bloodFlowRate: number, dialysateFlowRate: number): SimulationState {
    const { width, height, membranePermeability } = this.config;
    const flowRatio = bloodFlowRate / dialysateFlowRate;
    
    const newParticles: FlowParticle[] = [];
    
    for (let i = 0; i < 3; i++) {
      this.particles.push(this.createParticle());
    }
    
    for (const particle of this.particles) {
      const gridX = Math.floor(particle.position.x);
      const gridY = Math.floor(particle.position.y);
      
      if (gridX >= 0 && gridX < width && gridY >= 0 && gridY < height) {
        const idx = gridY * width + gridX;
        
        const vx = this.velocityField[idx * 2] * (1 + (Math.random() - 0.5) * 0.3);
        const vy = this.velocityField[idx * 2 + 1] + (Math.random() - 0.5) * 0.2;
        
        particle.velocity.x = vx * flowRatio;
        particle.velocity.y = vy;
        
        particle.position.x += particle.velocity.x * dt * 50;
        particle.position.y += particle.velocity.y * dt * 50;
        
        const membranePos = width * 0.4;
        if (Math.abs(particle.position.x - membranePos) < 5) {
          const clearanceRate = membranePermeability * (1 - Math.exp(-particle.age * 0.001));
          particle.concentration *= (1 - clearanceRate * dt);
        }
        
        particle.age += dt;
        
        if (particle.position.x < width && particle.position.x >= 0 &&
            particle.position.y >= 0 && particle.position.y < height) {
          newParticles.push(particle);
        }
      }
    }
    
    this.particles = newParticles;
    
    this.updateFields(dt, bloodFlowRate, dialysateFlowRate);
    
    return {
      isRunning: true,
      elapsedTime: 0,
      flowParticles: [...this.particles],
      velocityField: new Float32Array(this.velocityField),
      pressureField: new Float32Array(this.pressureField),
      concentrationField: new Float32Array(this.concentrationField)
    };
  }

  private updateFields(_dt: number, bloodFlowRate: number, dialysateFlowRate: number): void {
    const { width, height, inletVelocity } = this.config;
    const time = Date.now() * 0.001;
    
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        
        const normalizedX = x / width;
        const normalizedY = (y - height / 2) / (height / 2);
        
        const baseFlow = inletVelocity * (bloodFlowRate / 300);
        
        const vortexX = Math.sin(time + normalizedX * 10 + normalizedY * 5) * 0.1;
        const vortexY = Math.cos(time + normalizedX * 5 + normalizedY * 10) * 0.1;
        
        this.velocityField[idx * 2] = baseFlow * (1 + vortexX);
        this.velocityField[idx * 2 + 1] = vortexY * baseFlow;
        
        this.pressureField[idx] = 1 - normalizedX;
        
        const decayRate = normalizedX * this.config.membranePermeability * (dialysateFlowRate / 500);
        this.concentrationField[idx] = Math.exp(-decayRate) * (1 + Math.sin(time + x * 0.01) * 0.1);
      }
    }
  }

  reset(): void {
    this.particles = [];
    this.particleIdCounter = 0;
    this.initFields();
  }

  getConfig(): FlowFieldConfig {
    return { ...this.config };
  }

  updateConfig(config: Partial<FlowFieldConfig>): void {
    this.config = { ...this.config, ...config };
  }
}

export default FlowSimulator;
