import { createSignal, onCleanup, onMount } from 'solid-js';
import { Chart, registerables } from 'chart.js';
import type { UreaDataPoint, DialysisParameters } from '../types';
import { COLORS } from '../utils/constants';
import { UreaKineticsEngine } from '../utils/ureaKinetics';

Chart.register(...registerables);

interface UreaTrendViewerProps {
  parameters: DialysisParameters;
  initialUrea: number;
  patientWeight: number;
}

function UreaTrendViewer(props: UreaTrendViewerProps) {
  const [currentBloodUrea, setCurrentBloodUrea] = createSignal(props.initialUrea);
  const [currentKtV, setCurrentKtV] = createSignal(0);
  const [ureaReductionRatio, setUreaReductionRatio] = createSignal(0);
  const [elapsedTime, setElapsedTime] = createSignal(0);
  const [dataPoints, setDataPoints] = createSignal<UreaDataPoint[]>([]);
  
  let ureaChartRef: HTMLCanvasElement | undefined;
  let ureaChart: Chart | undefined;
  let kineticsEngine: UreaKineticsEngine | undefined;
  let intervalId: number;

  onMount(() => {
    kineticsEngine = new UreaKineticsEngine(
      props.initialUrea,
      props.patientWeight,
      props.parameters
    );
    kineticsEngine.start();
    initChart();
    startMonitoring();
  });

  const initChart = () => {
    if (!ureaChartRef) return;
    
    const ctx = ureaChartRef.getContext('2d');
    if (!ctx) return;
    
    ureaChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: [],
        datasets: [
          {
            label: '血液尿素氮 (BUN) mg/dL',
            data: [],
            borderColor: COLORS.blood,
            backgroundColor: 'rgba(231, 76, 60, 0.1)',
            fill: true,
            tension: 0.4,
            pointRadius: 2,
            yAxisID: 'y'
          },
          {
            label: '透析液尿素氮 mg/dL',
            data: [],
            borderColor: COLORS.dialysate,
            backgroundColor: 'rgba(52, 152, 219, 0.1)',
            fill: false,
            tension: 0.4,
            pointRadius: 2,
            yAxisID: 'y'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false
        },
        plugins: {
          legend: {
            labels: {
              color: COLORS.text
            }
          },
          tooltip: {
            callbacks: {
              label: function(context) {
                let label = context.dataset.label || '';
                if (label) {
                  label += ': ';
                }
                if (context.parsed.y !== null) {
                  label += context.parsed.y.toFixed(2) + ' mg/dL';
                }
                return label;
              }
            }
          }
        },
        scales: {
          x: {
            grid: {
              color: 'rgba(255, 255, 255, 0.1)'
            },
            ticks: {
              color: COLORS.text
            },
            title: {
              display: true,
              text: '时间 (分钟)',
              color: COLORS.text
            }
          },
          y: {
            type: 'linear',
            display: true,
            position: 'left',
            grid: {
              color: 'rgba(255, 255, 255, 0.1)'
            },
            ticks: {
              color: COLORS.text
            },
            title: {
              display: true,
              text: '尿素氮浓度 (mg/dL)',
              color: COLORS.text
            }
          }
        }
      }
    });
  };

  const startMonitoring = () => {
    intervalId = window.setInterval(() => {
      if (!kineticsEngine) return;
      const elapsed = kineticsEngine.getElapsedMinutes();
      setElapsedTime(elapsed);
      
      const dataPoint = kineticsEngine.recordDataPoint();
      setDataPoints(prev => [...prev, dataPoint]);
      
      setCurrentBloodUrea(dataPoint.bloodUrea);
      setCurrentKtV(kineticsEngine.getCurrentKtV());
      setUreaReductionRatio(kineticsEngine.getUreaReductionRatio());
      
      updateChart();
    }, 1000);
  };

  const updateChart = () => {
    if (!ureaChart) return;
    
    const points = dataPoints();
    if (points.length === 0) return;
    
    const displayPoints = points.slice(-60);
    
    ureaChart.data.labels = displayPoints.map((_p, i) => {
      const minutes = Math.floor((displayPoints.length - i) / 60);
      const seconds = (displayPoints.length - i) % 60;
      return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }).reverse();
    
    ureaChart.data.datasets[0].data = displayPoints.map(p => p.bloodUrea).reverse();
    ureaChart.data.datasets[1].data = displayPoints.map(p => p.dialysateUrea).reverse();
    
    ureaChart.update('none');
  };

  const formatTime = (minutes: number): string => {
    const mins = Math.floor(minutes);
    const secs = Math.floor((minutes - mins) * 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getTargetKtVStatus = () => {
    const ktV = currentKtV();
    const target = props.parameters.ureaKtV;
    const progress = ktV / target;
    
    if (progress >= 1) return { status: '达标', color: '#27ae60' };
    if (progress >= 0.8) return { status: '进行中', color: '#f39c12' };
    return { status: '需要调整', color: '#e74c3c' };
  };

  onCleanup(() => {
    if (intervalId) {
      clearInterval(intervalId);
    }
    if (ureaChart) {
      ureaChart.destroy();
    }
  });

  return (
    <div class="urea-trend-viewer">
      <div class="dashboard-header">
        <h3>尿素氮消除趋势</h3>
      </div>
      
      <div class="urea-stats-grid">
        <div class="stat-card">
          <div class="stat-label">当前 BUN</div>
          <div class="stat-value large">{currentBloodUrea().toFixed(1)}</div>
          <div class="stat-unit">mg/dL</div>
          <div class="stat-subtext">
            初始值: {props.initialUrea.toFixed(1)} mg/dL
          </div>
        </div>
        
        <div class="stat-card">
          <div class="stat-label">Kt/V 指数</div>
          <div class="stat-value large">{currentKtV().toFixed(3)}</div>
          <div class="stat-subtext">
            目标: {props.parameters.ureaKtV}
          </div>
          <div class="stat-progress">
            <div 
              class="progress-bar" 
              style={{ 
                width: `${Math.min((currentKtV() / props.parameters.ureaKtV) * 100, 100)}%`,
                'background-color': getTargetKtVStatus().color
              }}
            />
          </div>
          <div class="status-badge" style={{ 'background-color': getTargetKtVStatus().color }}>
            {getTargetKtVStatus().status}
          </div>
        </div>
        
        <div class="stat-card">
          <div class="stat-label">尿素下降率 (URR)</div>
          <div class="stat-value large">{ureaReductionRatio().toFixed(1)}%</div>
          <div class="stat-subtext">
            目标: ≥ 65%
          </div>
          <div class={`status-indicator ${ureaReductionRatio() >= 65 ? 'good' : 'warning'}`}>
            {ureaReductionRatio() >= 65 ? '✓ 达标' : '⚠ 未达标'}
          </div>
        </div>
        
        <div class="stat-card">
          <div class="stat-label">预计结束值</div>
          <div class="stat-value large">
            {kineticsEngine ? kineticsEngine.getProjectedEndUrea().toFixed(1) : '-'}
          </div>
          <div class="stat-unit">mg/dL</div>
          <div class="stat-subtext">
            已用时: {formatTime(elapsedTime())}
          </div>
        </div>
      </div>
      
      <div class="chart-container">
        <h4>尿素氮浓度变化趋势</h4>
        <canvas ref={ureaChartRef} height={250} />
      </div>
      
      <div class="info-panel">
        <h4>动力学模型参数</h4>
        <div class="info-grid">
          <div class="info-item">
            <span class="info-label">清除率 (K):</span>
            <span class="info-value">
              {dataPoints().length > 0 ? 
                dataPoints()[dataPoints().length - 1].clearanceRate.toFixed(1) : '-'} mL/min
            </span>
          </div>
          <div class="info-item">
            <span class="info-label">分布容积 (V):</span>
            <span class="info-value">{(props.patientWeight * 0.58).toFixed(1)} L</span>
          </div>
          <div class="info-item">
            <span class="info-label">透析器面积:</span>
            <span class="info-value">{props.parameters.dialyzerSurfaceArea} m²</span>
          </div>
          <div class="info-item">
            <span class="info-label">治疗时长:</span>
            <span class="info-value">{props.parameters.sessionDuration} 分钟</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default UreaTrendViewer;
