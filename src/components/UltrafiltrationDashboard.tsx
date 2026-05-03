import { createSignal, onCleanup, onMount } from 'solid-js';
import { Chart, registerables } from 'chart.js';
import type { DialysisParameters, UltrafiltrationPoint } from '../types';
import { COLORS } from '../utils/constants';

Chart.register(...registerables);

interface UltrafiltrationDashboardProps {
  parameters: DialysisParameters;
  patientWeight: number;
  dryWeight: number;
}

function UltrafiltrationDashboard(props: UltrafiltrationDashboardProps) {
  const [currentUltrafiltration, setCurrentUltrafiltration] = createSignal(0);
  const [ultrafiltrationRate, setUltrafiltrationRate] = createSignal(0);
  const [ultrafiltrationLog, setUltrafiltrationLog] = createSignal<UltrafiltrationPoint[]>([]);
  const [elapsedTime, setElapsedTime] = createSignal(0);
  const [sessionProgress, setSessionProgress] = createSignal(0);
  
  let ufChartRef: HTMLCanvasElement | undefined;
  let ufChart: Chart | undefined;
  let startTime: number;
  let intervalId: number;

  const targetUltrafiltration = () => props.patientWeight - props.dryWeight;
  const progressPercentage = () => Math.min((currentUltrafiltration() / targetUltrafiltration()) * 100, 100);

  onMount(() => {
    startTime = Date.now();
    initChart();
    startMonitoring();
  });

  const initChart = () => {
    if (!ufChartRef) return;
    
    const ctx = ufChartRef.getContext('2d');
    if (!ctx) return;
    
    ufChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: [],
        datasets: [
          {
            label: '累计超滤 (mL)',
            data: [],
            borderColor: COLORS.dialysate,
            backgroundColor: 'rgba(52, 152, 219, 0.1)',
            fill: true,
            tension: 0.4,
            pointRadius: 0
          },
          {
            label: '目标超滤 (mL)',
            data: [],
            borderColor: COLORS.blood,
            borderDash: [5, 5],
            pointRadius: 0,
            fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            labels: {
              color: COLORS.text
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
            grid: {
              color: 'rgba(255, 255, 255, 0.1)'
            },
            ticks: {
              color: COLORS.text
            },
            title: {
              display: true,
              text: '超滤量 (mL)',
              color: COLORS.text
            }
          }
        }
      }
    });
  };

  const startMonitoring = () => {
    intervalId = window.setInterval(() => {
      const elapsed = (Date.now() - startTime) / 1000;
      const elapsedMinutes = elapsed / 60;
      
      setElapsedTime(elapsedMinutes);
      setSessionProgress(Math.min((elapsedMinutes / props.parameters.sessionDuration) * 100, 100));
      
      const targetUF = targetUltrafiltration() * 1000;
      const currentUF = Math.min(
        (elapsedMinutes / props.parameters.sessionDuration) * targetUF,
        targetUF
      );
      
      const ufRate = props.parameters.ultrafiltrationRate;
      const actualUF = currentUF + (Math.random() - 0.5) * 10;
      
      setCurrentUltrafiltration(actualUF / 1000);
      setUltrafiltrationRate(ufRate);
      
      const dataPoint: UltrafiltrationPoint = {
        timestamp: Date.now(),
        currentUltrafiltration: actualUF,
        targetUltrafiltration: targetUF,
        ultrafiltrationRate: ufRate
      };
      
      setUltrafiltrationLog(prev => [...prev, dataPoint]);
      
      updateChart();
    }, 1000);
  };

  const updateChart = () => {
    if (!ufChart) return;
    
    const log = ultrafiltrationLog();
    if (log.length === 0) return;
    
    const recentPoints = log.slice(-60);
    
    ufChart.data.labels = recentPoints.map((_, i) => {
      const minutes = Math.floor((recentPoints.length - i) / 60);
      const seconds = (recentPoints.length - i) % 60;
      return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }).reverse();
    
    ufChart.data.datasets[0].data = recentPoints.map(p => p.currentUltrafiltration).reverse();
    ufChart.data.datasets[1].data = recentPoints.map(p => p.targetUltrafiltration).reverse();
    
    ufChart.update('none');
  };

  const formatTime = (minutes: number): string => {
    const mins = Math.floor(minutes);
    const secs = Math.floor((minutes - mins) * 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getTimeRemaining = () => {
    return Math.max(props.parameters.sessionDuration - elapsedTime(), 0);
  };

  onCleanup(() => {
    if (intervalId) {
      clearInterval(intervalId);
    }
    if (ufChart) {
      ufChart.destroy();
    }
  });

  return (
    <div class="uf-dashboard">
      <div class="dashboard-header">
        <h3>超滤率动态看板</h3>
      </div>
      
      <div class="uf-stats-grid">
        <div class="stat-card">
          <div class="stat-label">当前超滤量</div>
          <div class="stat-value">{currentUltrafiltration().toFixed(2)} kg</div>
          <div class="stat-progress">
            <div 
              class="progress-bar" 
              style={{ width: `${progressPercentage()}%` }}
            />
          </div>
          <div class="stat-subtext">
            目标: {targetUltrafiltration().toFixed(2)} kg ({progressPercentage().toFixed(1)}%)
          </div>
        </div>
        
        <div class="stat-card">
          <div class="stat-label">超滤率</div>
          <div class="stat-value">{ultrafiltrationRate().toFixed(1)} mL/kg/h</div>
          <div class="stat-subtext">
            推荐范围: 8-12 mL/kg/h
          </div>
        </div>
        
        <div class="stat-card">
          <div class="stat-label">治疗进度</div>
          <div class="stat-value">{sessionProgress().toFixed(1)}%</div>
          <div class="stat-progress">
            <div 
              class="progress-bar blue" 
              style={{ width: `${sessionProgress()}%` }}
            />
          </div>
          <div class="stat-subtext">
            已用时: {formatTime(elapsedTime())}
          </div>
        </div>
        
        <div class="stat-card">
          <div class="stat-label">预计剩余时间</div>
          <div class="stat-value">{formatTime(getTimeRemaining())}</div>
          <div class="stat-subtext">
            总时长: {props.parameters.sessionDuration} 分钟
          </div>
        </div>
      </div>
      
      <div class="chart-container">
        <h4>超滤趋势图</h4>
        <canvas ref={ufChartRef} height={200} />
      </div>
      
      <div class="parameter-grid">
        <div class="parameter-item">
          <span class="parameter-label">患者体重:</span>
          <span class="parameter-value">{props.patientWeight} kg</span>
        </div>
        <div class="parameter-item">
          <span class="parameter-label">干体重:</span>
          <span class="parameter-value">{props.dryWeight} kg</span>
        </div>
        <div class="parameter-item">
          <span class="parameter-label">血流量:</span>
          <span class="parameter-value">{props.parameters.bloodFlowRate} mL/min</span>
        </div>
        <div class="parameter-item">
          <span class="parameter-label">透析液流量:</span>
          <span class="parameter-value">{props.parameters.dialysateFlowRate} mL/min</span>
        </div>
      </div>
    </div>
  );
}

export default UltrafiltrationDashboard;
