import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Navbar from './components/Navbar';
import OverviewPage from './components/OverviewPage';
import LiveConsole from './components/LiveConsole';
import ExplainabilityStudio from './components/ExplainabilityStudio';
import TriageQueue from './components/TriageQueue';
import CalibrationStats from './components/CalibrationStats';
import CyberBackground from './components/CyberBackground';

export default function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [latestAnalysis, setLatestAnalysis] = useState(null);
  const [sessionHistory, setSessionHistory] = useState([]);
  const [apiOnline, setApiOnline] = useState(false);
  const [gpuAvailable, setGpuAvailable] = useState(false);
  const [triageStats, setTriageStats] = useState({
    total_triage_requests: 0,
    pending_review: 0,
    approved_authentic: 0,
    rejected_deepfake: 0,
    avg_risk_score: 0,
    high_risk_pending: 0,
    resolution_rate: 100,
    media_type_breakdown: { image: 0, video: 0, audio: 0 },
  });

  const checkHealth = async () => {
    try {
      const res = await axios.get('http://localhost:8000/api/v1/health');
      if (res.data && res.data.status === 'HEALTHY') {
        setApiOnline(true);
        setGpuAvailable(Boolean(res.data.gpu_available));
      } else {
        setApiOnline(false);
      }
    } catch {
      setApiOnline(false);
    }
  };

  const fetchTriageStats = async () => {
    try {
      const res = await axios.get('http://localhost:8000/api/v1/triage/stats');
      setTriageStats(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    checkHealth();
    fetchTriageStats();
    const interval = setInterval(() => {
      checkHealth();
      fetchTriageStats();
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleAnalysisComplete = (data) => {
    setLatestAnalysis(data);
    setSessionHistory((prev) =>
      [
        { ...data, analyzed_at: new Date().toLocaleTimeString() },
        ...prev.filter((item) => item.file_name !== data.file_name),
      ].slice(0, 6)
    );
    fetchTriageStats();
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col justify-between relative">
      <CyberBackground />

      <div className="relative z-10">
        <Navbar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          apiOnline={apiOnline}
          gpuAvailable={gpuAvailable}
          triageStats={triageStats}
        />

        <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {activeTab === 'overview' && (
            <OverviewPage
              setTab={setActiveTab}
              triageStats={triageStats}
              apiOnline={apiOnline}
            />
          )}

          {activeTab === 'console' && (
            <LiveConsole
              onAnalysisComplete={handleAnalysisComplete}
              setTab={setActiveTab}
              latestAnalysis={latestAnalysis}
              sessionHistory={sessionHistory}
              triageStats={triageStats}
            />
          )}

          {activeTab === 'explainability' && (
            <ExplainabilityStudio
              analysisData={latestAnalysis}
              setTab={setActiveTab}
            />
          )}

          {activeTab === 'triage' && (
            <TriageQueue
              triageStats={triageStats}
              fetchStats={fetchTriageStats}
            />
          )}

          {activeTab === 'calibration' && <CalibrationStats />}
        </main>
      </div>

      <footer className="relative z-10 border-t border-white/[0.07] bg-[#09090b]/80 backdrop-blur-md py-6 mt-14">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between text-xs text-zinc-500 gap-3">
          <div className="flex items-center space-x-2">
            <span className="font-semibold text-zinc-300">
              Media Forensics Studio
            </span>
            <span>·</span>
            <span>Multimodal Deepfake Detection &amp; Analyst Triage</span>
          </div>
          <div className="font-mono text-[11px] text-zinc-500">
            ResNet-50/18 · 2D FFT · BiLSTM · RawNet2 · SyncNet · Dempster-Shafer
          </div>
        </div>
      </footer>
    </div>
  );
}
