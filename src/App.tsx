import { createSignal, onMount } from 'solid-js';
import FlowFieldViewer from './components/FlowFieldViewer';
import UltrafiltrationDashboard from './components/UltrafiltrationDashboard';
import UreaTrendViewer from './components/UreaTrendViewer';
import DatabaseService from './utils/database';
import { DEFAULT_DIALYSIS_PARAMS } from './utils/constants';
import type { DialysisParameters, PatientProfile } from './types';
import './App.css';

function App() {
  const [parameters, setParameters] = createSignal<DialysisParameters>({
    ...DEFAULT_DIALYSIS_PARAMS
  });
  
  const [patient, setPatient] = createSignal<PatientProfile>({
    id: 1,
    name: '张患者',
    age: 58,
    weight: 70.5,
    gender: 'male',
    dryWeight: 68.0,
    baselineUrea: 65.0,
    createdAt: Date.now(),
    updatedAt: Date.now()
  });

  const [activeTab, setActiveTab] = createSignal<'overview' | 'flow' | 'urea' | 'ultrafiltration'>('overview');
  
  let dbService: DatabaseService | undefined;

  onMount(async () => {
    dbService = new DatabaseService();
    await dbService.init();
    
    const existingPatients = await dbService.getAllPatients();
    if (existingPatients.length === 0) {
      const newPatient = await dbService.createPatient({
        name: '张患者',
        age: 58,
        weight: 70.5,
        gender: 'male',
        dryWeight: 68.0,
        baselineUrea: 65.0
      });
      setPatient(newPatient);
    }
  });

  const updateParameter = (key: keyof DialysisParameters, value: number) => {
    setParameters(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const renderTabContent = () => {
    const patientData = patient();
    const params = parameters();
    
    switch (activeTab()) {
      case 'flow':
        return (
          <div class="section-container">
            <h2>透析液流场实时渲染</h2>
            <p class="section-description">
              实时模拟透析器内血液和透析液的流动状态，显示流速分布和溶质浓度梯度。
            </p>
            <FlowFieldViewer
              parameters={params}
              width={800}
              height={400}
            />
          </div>
        );
      
      case 'urea':
        return (
          <div class="section-container">
            <h2>尿素氮消除趋势</h2>
            <p class="section-description">
              基于单室动力学模型（Single-Pool Kinetics）实时模拟尿素氮清除过程，
              监控 Kt/V 指数和尿素下降率 (URR)。
            </p>
            <UreaTrendViewer
              parameters={params}
              initialUrea={patientData.baselineUrea}
              patientWeight={patientData.weight}
            />
          </div>
        );
      
      case 'ultrafiltration':
        return (
          <div class="section-container">
            <h2>超滤率动态监测</h2>
            <p class="section-description">
              实时监测超滤过程，确保患者达到目标干体重，同时避免超滤过快导致的并发症。
            </p>
            <UltrafiltrationDashboard
              parameters={params}
              patientWeight={patientData.weight}
              dryWeight={patientData.dryWeight}
            />
          </div>
        );
      
      default:
        return (
          <div class="overview-container">
            <div class="overview-cards">
              <div class="overview-card clickable" onClick={() => setActiveTab('flow')}>
                <div class="card-icon">🌊</div>
                <h3>流场模拟</h3>
                <p>查看透析液流场实时渲染</p>
              </div>
              
              <div class="overview-card clickable" onClick={() => setActiveTab('urea')}>
                <div class="card-icon">🧪</div>
                <h3>尿素氮监测</h3>
                <p>查看尿素氮消除趋势</p>
              </div>
              
              <div class="overview-card clickable" onClick={() => setActiveTab('ultrafiltration')}>
                <div class="card-icon">💧</div>
                <h3>超滤监测</h3>
                <p>查看超滤率动态看板</p>
              </div>
            </div>
            
            <div class="patient-info-card">
              <h3>当前患者信息</h3>
              <div class="info-grid">
                <div class="info-row">
                  <span class="info-label">姓名:</span>
                  <span class="info-value">{patientData.name}</span>
                </div>
                <div class="info-row">
                  <span class="info-label">年龄:</span>
                  <span class="info-value">{patientData.age} 岁</span>
                </div>
                <div class="info-row">
                  <span class="info-label">性别:</span>
                  <span class="info-value">{patientData.gender === 'male' ? '男' : '女'}</span>
                </div>
                <div class="info-row">
                  <span class="info-label">当前体重:</span>
                  <span class="info-value">{patientData.weight} kg</span>
                </div>
                <div class="info-row">
                  <span class="info-label">干体重:</span>
                  <span class="info-value">{patientData.dryWeight} kg</span>
                </div>
                <div class="info-row">
                  <span class="info-label">基础尿素氮:</span>
                  <span class="info-value">{patientData.baselineUrea} mg/dL</span>
                </div>
              </div>
            </div>
            
            <div class="parameter-panel">
              <h3>透析参数调节</h3>
              <div class="parameter-controls">
                <div class="parameter-control">
                  <label>血流量 (Qb)</label>
                  <div class="control-row">
                    <input
                      type="range"
                      min="150"
                      max="450"
                      value={params.bloodFlowRate}
                      onInput={(e) => updateParameter('bloodFlowRate', Number(e.currentTarget.value))}
                    />
                    <span class="value-display">{params.bloodFlowRate} mL/min</span>
                  </div>
                </div>
                
                <div class="parameter-control">
                  <label>透析液流量 (Qd)</label>
                  <div class="control-row">
                    <input
                      type="range"
                      min="300"
                      max="800"
                      value={params.dialysateFlowRate}
                      onInput={(e) => updateParameter('dialysateFlowRate', Number(e.currentTarget.value))}
                    />
                    <span class="value-display">{params.dialysateFlowRate} mL/min</span>
                  </div>
                </div>
                
                <div class="parameter-control">
                  <label>超滤率 (UFR)</label>
                  <div class="control-row">
                    <input
                      type="range"
                      min="0"
                      max="20"
                      step="0.5"
                      value={params.ultrafiltrationRate}
                      onInput={(e) => updateParameter('ultrafiltrationRate', Number(e.currentTarget.value))}
                    />
                    <span class="value-display">{params.ultrafiltrationRate} mL/kg/h</span>
                  </div>
                </div>
                
                <div class="parameter-control">
                  <label>透析器表面积</label>
                  <div class="control-row">
                    <input
                      type="range"
                      min="1.0"
                      max="2.5"
                      step="0.1"
                      value={params.dialyzerSurfaceArea}
                      onInput={(e) => updateParameter('dialyzerSurfaceArea', Number(e.currentTarget.value))}
                    />
                    <span class="value-display">{params.dialyzerSurfaceArea} m²</span>
                  </div>
                </div>
                
                <div class="parameter-control">
                  <label>目标 Kt/V</label>
                  <div class="control-row">
                    <input
                      type="range"
                      min="0.8"
                      max="1.8"
                      step="0.1"
                      value={params.ureaKtV}
                      onInput={(e) => updateParameter('ureaKtV', Number(e.currentTarget.value))}
                    />
                    <span class="value-display">{params.ureaKtV}</span>
                  </div>
                </div>
                
                <div class="parameter-control">
                  <label>治疗时长</label>
                  <div class="control-row">
                    <input
                      type="range"
                      min="120"
                      max="300"
                      step="15"
                      value={params.sessionDuration}
                      onInput={(e) => updateParameter('sessionDuration', Number(e.currentTarget.value))}
                    />
                    <span class="value-display">{params.sessionDuration} 分钟</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div class="app-container">
      <header class="app-header">
        <div class="header-content">
          <h1 class="app-title">🩸 KidneyFlow</h1>
          <p class="app-subtitle">血液透析溶质清除率优化系统</p>
        </div>
        <nav class="nav-tabs">
          <button
            class={`nav-tab ${activeTab() === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            总览
          </button>
          <button
            class={`nav-tab ${activeTab() === 'flow' ? 'active' : ''}`}
            onClick={() => setActiveTab('flow')}
          >
            流场模拟
          </button>
          <button
            class={`nav-tab ${activeTab() === 'urea' ? 'active' : ''}`}
            onClick={() => setActiveTab('urea')}
          >
            尿素氮
          </button>
          <button
            class={`nav-tab ${activeTab() === 'ultrafiltration' ? 'active' : ''}`}
            onClick={() => setActiveTab('ultrafiltration')}
          >
            超滤
          </button>
        </nav>
      </header>
      
      <main class="main-content">
        {renderTabContent()}
      </main>
      
      <footer class="app-footer">
        <p>KidneyFlow v1.0.0 | 基于流体力学的血液透析模拟系统</p>
        <p class="tech-stack">
          SolidJS + TypeScript + WebAssembly + IndexedDB + Canvas
        </p>
      </footer>
    </div>
  );
}

export default App;
