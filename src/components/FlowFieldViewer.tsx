import { createSignal, onCleanup, onMount } from 'solid-js';
import type { SimulationState, DialysisParameters } from '../types';
import { COLORS, DEFAULT_FLOW_CONFIG } from '../utils/constants';
import FlowSimulator from '../utils/flowSimulator';

interface FlowFieldViewerProps {
  parameters: DialysisParameters;
  width?: number;
  height?: number;
}

function FlowFieldViewer(props: FlowFieldViewerProps) {
  const [simulationState, setSimulationState] = createSignal<SimulationState | null>(null);
  let canvasRef: HTMLCanvasElement | undefined;
  let animationFrameId: number;
  let simulator: FlowSimulator;
  let lastTime = 0;

  onMount(() => {
    simulator = new FlowSimulator({
      width: props.width || DEFAULT_FLOW_CONFIG.width,
      height: props.height || DEFAULT_FLOW_CONFIG.height
    });
    startSimulation();
  });

  const startSimulation = () => {
    lastTime = performance.now();
    animate();
  };

  const animate = () => {
    const currentTime = performance.now();
    const dt = Math.min((currentTime - lastTime) / 1000, 0.1);
    lastTime = currentTime;

    const state = simulator.step(dt, props.parameters.bloodFlowRate, props.parameters.dialysateFlowRate);
    setSimulationState(state);
    render();
    
    animationFrameId = requestAnimationFrame(animate);
  };

  const render = () => {
    if (!canvasRef) return;
    
    const ctx = canvasRef.getContext('2d');
    if (!ctx) return;

    const { width, height } = canvasRef;
    const state = simulationState();
    
    ctx.fillStyle = COLORS.background;
    ctx.fillRect(0, 0, width, height);

    drawDialyzerStructure(ctx, width, height);
    drawVelocityVectors(ctx, width, height);
    
    if (state) {
      drawParticles(ctx, state.flowParticles);
    }
    
    drawLegend(ctx, width, height);
  };

  const drawDialyzerStructure = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    const membraneX = width * 0.4;
    
    ctx.fillStyle = 'rgba(231, 76, 60, 0.1)';
    ctx.fillRect(0, 0, membraneX, height);
    
    ctx.fillStyle = 'rgba(52, 152, 219, 0.1)';
    ctx.fillRect(membraneX, 0, width - membraneX, height);
    
    ctx.strokeStyle = COLORS.membrane;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 5]);
    ctx.beginPath();
    ctx.moveTo(membraneX, 0);
    ctx.lineTo(membraneX, height);
    ctx.stroke();
    ctx.setLineDash([]);
    
    ctx.font = '14px sans-serif';
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'center';
    ctx.fillText('血液侧 (Blood)', membraneX / 2, 25);
    ctx.fillText('透析液侧 (Dialysate)', (membraneX + width) / 2, 25);
    
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.blood;
    ctx.fillText('→ 入口', 10, height - 10);
    
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.dialysate;
    ctx.fillText('出口 →', width - 10, height - 10);
  };

  const drawVelocityVectors = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    const state = simulationState();
    if (!state) return;
    
    const gridSize = 40;
    const config = simulator.getConfig();
    const scaleX = width / config.width;
    const scaleY = height / config.height;
    
    for (let x = 50; x < width; x += gridSize) {
      for (let y = 30; y < height - 30; y += gridSize) {
        const gridX = Math.floor(x / scaleX);
        const gridY = Math.floor(y / scaleY);
        
        if (gridX >= 0 && gridX < config.width && gridY >= 0 && gridY < config.height) {
          const idx = gridY * config.width + gridX;
          const vx = state.velocityField[idx * 2];
          const vy = state.velocityField[idx * 2 + 1];
          
          const magnitude = Math.sqrt(vx * vx + vy * vy);
          const normalizedMagnitude = Math.min(magnitude / 0.8, 1);
          
          const hue = 200 - normalizedMagnitude * 150;
          ctx.strokeStyle = `hsl(${hue}, 70%, 50%)`;
          ctx.lineWidth = 1.5;
          
          const arrowLength = 15 + normalizedMagnitude * 15;
          const angle = Math.atan2(vy, vx);
          
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + Math.cos(angle) * arrowLength, y + Math.sin(angle) * arrowLength);
          ctx.stroke();
          
          const headLength = 5;
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(angle) * arrowLength, y + Math.sin(angle) * arrowLength);
          ctx.lineTo(
            x + Math.cos(angle - 0.5) * arrowLength - Math.cos(angle) * headLength,
            y + Math.sin(angle - 0.5) * arrowLength - Math.sin(angle) * headLength
          );
          ctx.lineTo(
            x + Math.cos(angle + 0.5) * arrowLength - Math.cos(angle) * headLength,
            y + Math.sin(angle + 0.5) * arrowLength - Math.sin(angle) * headLength
          );
          ctx.closePath();
          ctx.fillStyle = `hsl(${hue}, 70%, 50%)`;
          ctx.fill();
        }
      }
    }
  };

  const drawParticles = (ctx: CanvasRenderingContext2D, particles: any[]) => {
    if (!canvasRef) return;
    
    const config = simulator.getConfig();
    const scaleX = canvasRef.width / config.width;
    const scaleY = canvasRef.height / config.height;
    
    for (const particle of particles) {
      const x = particle.position.x * scaleX;
      const y = particle.position.y * scaleY;
      
      const alpha = Math.min(particle.concentration, 1);
      const radius = 2 + particle.concentration * 3;
      
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
      
      if (x < canvasRef.width * 0.4) {
        gradient.addColorStop(0, `rgba(231, 76, 60, ${alpha})`);
        gradient.addColorStop(1, `rgba(231, 76, 60, 0)`);
      } else {
        gradient.addColorStop(0, `rgba(52, 152, 219, ${alpha})`);
        gradient.addColorStop(1, `rgba(52, 152, 219, 0)`);
      }
      
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = gradient;
      ctx.fill();
    }
  };

  const drawLegend = (ctx: CanvasRenderingContext2D, width: number, _height: number) => {
    const legendX = width - 120;
    const legendY = 40;
    
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(legendX - 10, legendY - 10, 115, 80);
    
    ctx.font = '12px sans-serif';
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'left';
    ctx.fillText('流速图例', legendX, legendY);
    
    const gradient = ctx.createLinearGradient(legendX, legendY + 10, legendX + 90, legendY + 10);
    gradient.addColorStop(0, 'hsl(200, 70%, 50%)');
    gradient.addColorStop(1, 'hsl(50, 70%, 50%)');
    
    ctx.fillStyle = gradient;
    ctx.fillRect(legendX, legendY + 15, 90, 15);
    
    ctx.fillStyle = COLORS.text;
    ctx.font = '10px sans-serif';
    ctx.fillText('低', legendX, legendY + 45);
    ctx.fillText('高', legendX + 70, legendY + 45);
    
    ctx.fillStyle = COLORS.blood;
    ctx.beginPath();
    ctx.arc(legendX + 10, legendY + 65, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.text;
    ctx.fillText('血液颗粒', legendX + 20, legendY + 69);
  };

  onCleanup(() => {
    if (animationFrameId) {
      cancelAnimationFrame(animationFrameId);
    }
  });

  return (
    <div class="flow-field-container">
      <canvas
        ref={canvasRef}
        width={props.width || DEFAULT_FLOW_CONFIG.width}
        height={props.height || DEFAULT_FLOW_CONFIG.height}
        class="flow-canvas"
      />
    </div>
  );
}

export default FlowFieldViewer;
