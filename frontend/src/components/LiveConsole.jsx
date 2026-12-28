import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import {
  Upload,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  FileImage,
  FileVideo,
  FileAudio,
  Terminal,
  Eye,
  Loader2,
  Clock,
  Cpu,
  Layers,
  GitMerge,
  History,
  Trash2,
  Sparkles,
  ScanLine,
  CheckCircle2,
  ArrowUpRight,
  Zap,
  Scale,
} from 'lucide-react';
import {
  Chart as ChartJS,
  RadialLinearScale,
  PointElement,
  LineElement,
  ArcElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js';
import { Radar, Doughnut } from 'react-chartjs-2';
import ForensicSummaryCard from './ForensicSummaryCard';

ChartJS.register(
  RadialLinearScale,
  PointElement,
  LineElement,
  ArcElement,
  Filler,
  Tooltip,
  Legend
);

const detectMediaType = (file) => {
  const name = (file?.name || '').toLowerCase();
  const type = (file?.type || '').toLowerCase();
  if (type.startsWith('image/') || /\.(jpg|jpeg|png)$/.test(name)) return 'image';
  if (type.startsWith('audio/') || /\.(wav|mp3|flac)$/.test(name)) return 'audio';
  if (type.startsWith('video/') || /\.(mp4|avi|mov|mkv)$/.test(name)) return 'video';
  return null;
};

const formatMetric = (val, suffix = '') =>
  val === null || val === undefined ? '—' : `${val}${suffix}`;

const ENGINE_CHIPS = {
  image: [
    { label: 'ResNet-50 Spatial', color: 'text-cyan-300 border-cyan-500/35 bg-cyan-500/10' },
    { label: 'Grad-CAM', color: 'text-indigo-300 border-indigo-500/35 bg-indigo-500/10' },
    { label: '2-D FFT Spectrum', color: 'text-sky-300 border-sky-500/35 bg-sky-500/10' },
    { label: 'D-S Fusion', color: 'text-amber-300 border-amber-500/35 bg-amber-500/10' },
  ],
  video: [
    { label: 'ResNet-18', color: 'text-cyan-300 border-cyan-500/35 bg-cyan-500/10' },
    { label: 'BiLSTM + Attention', color: 'text-amber-300 border-amber-500/35 bg-amber-500/10' },
    { label: 'Optical Flow', color: 'text-orange-300 border-orange-500/35 bg-orange-500/10' },
    { label: 'RawNet2 Audio', color: 'text-emerald-300 border-emerald-500/35 bg-emerald-500/10' },
    { label: 'SyncNet Lip-Audio', color: 'text-indigo-300 border-indigo-500/35 bg-indigo-500/10' },
  ],
  audio: [
    { label: 'RawNet2 Dual-Branch', color: 'text-emerald-300 border-emerald-500/35 bg-emerald-500/10' },
    { label: 'STFT Phase Cue', color: 'text-teal-300 border-teal-500/35 bg-teal-500/10' },
    { label: 'Mel-Spectrogram', color: 'text-cyan-300 border-cyan-500/35 bg-cyan-500/10' },
    { label: 'D-S Fusion', color: 'text-amber-300 border-amber-500/35 bg-amber-500/10' },
  ],
};

function RadialRiskGauge({ riskPct = 0, tLow = 0.3, tHigh = 0.7, decision = 'PASS' }) {
  const radius = 78;
  const stroke = 14;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(Math.max(Number(riskPct) || 0, 0), 100);
  const dashOffset = circumference * (1 - clamped / 100);

  const color =
    decision === 'FLAG'
      ? { stroke: '#fb7185', glow: 'rgba(244,63,94,0.45)', text: 'text-rose-400', label: 'HIGH RISK' }
      : decision === 'HUMAN_TRIAGE'
      ? { stroke: '#fbbf24', glow: 'rgba(245,158,11,0.45)', text: 'text-amber-300', label: 'BORDERLINE' }
      : { stroke: '#34d399', glow: 'rgba(16,185,129,0.45)', text: 'text-emerald-400', label: 'LOW RISK' };

  const tickPos = (frac) => {
    const angle = frac * 2 * Math.PI - Math.PI / 2;
    return {
      x1: 100 + (radius - stroke / 2 - 2) * Math.cos(angle),
      y1: 100 + (radius - stroke / 2 - 2) * Math.sin(angle),
      x2: 100 + (radius + stroke / 2 + 2) * Math.cos(angle),
      y2: 100 + (radius + stroke / 2 + 2) * Math.sin(angle),
    };
  };
  const lowTick = tickPos(tLow);
  const highTick = tickPos(tHigh);

  return (
    <div className="relative w-48 h-48 mx-auto flex items-center justify-center shrink-0">
      <svg viewBox="0 0 200 200" className="w-full h-full">
        <defs>
          <filter id="gaugeGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {/* Background track */}
        <circle
          cx="100"
          cy="100"
          r={radius}
          fill="none"
          stroke="rgba(30, 41, 59, 0.9)"
          strokeWidth={stroke}
        />
        {/* Active progress arc */}
        <circle
          cx="100"
          cy="100"
          r={radius}
          fill="none"
          stroke={color.stroke}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 100 100)"
          filter="url(#gaugeGlow)"
          style={{ transition: 'stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
        {/* Threshold ticks */}
        <line
          {...lowTick}
          stroke="#34d399"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.9"
        />
        <line
          {...highTick}
          stroke="#fb7185"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.9"
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-slate-400">
          {color.label}
        </span>
        <span className={`text-4xl font-black tabular-nums leading-none mt-1 ${color.text}`}>
          {clamped.toFixed(1)}%
        </span>
        <span className="text-[10px] font-semibold text-slate-500 mt-1.5">
          FAKE POSSIBILITY
        </span>
      </div>
    </div>
  );
}

const riskTier = (val) => {
  if (val >= 0.7) return { label: 'HIGH', cls: 'bg-rose-950/90 text-rose-300 border-rose-700/70', bar: 'from-rose-500 to-orange-400' };
  if (val >= 0.45) return { label: 'MOD', cls: 'bg-amber-950/90 text-amber-300 border-amber-700/70', bar: 'from-amber-400 to-orange-400' };
  if (val >= 0.3) return { label: 'WARN', cls: 'bg-amber-950/70 text-amber-200 border-amber-800/70', bar: 'from-yellow-400 to-amber-400' };
  return { label: 'LOW', cls: 'bg-emerald-950/90 text-emerald-300 border-emerald-700/70', bar: 'from-emerald-400 to-cyan-400' };
};

export default function LiveConsole({
  onAnalysisComplete,
  setTab,
  latestAnalysis,
  sessionHistory = [],
  triageStats,
}) {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [stageIndex, setStageIndex] = useState(-1); // 0..3 during analysis, 4 complete
  const [result, setResult] = useState(latestAnalysis || null);
  const [logs, setLogs] = useState([
    { tag: 'SYSTEM', msg: 'Forensics pipeline armed. 4 engines standing by.', ts: new Date().toLocaleTimeString() },
  ]);
  const [error, setError] = useState('');
  const inputRef = useRef(null);
  const logEndRef = useRef(null);

  useEffect(() => {
    if (latestAnalysis && !result) {
      setResult(latestAnalysis);
      setStageIndex(4);
    }
  }, [latestAnalysis]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const pushLog = (tag, msg) => {
    setLogs((prev) => [
      ...prev.slice(-50),
      { tag, msg, ts: new Date().toLocaleTimeString() },
    ]);
  };

  const handleFileSelect = (file) => {
    setError('');
    const kind = detectMediaType(file);
    if (!kind) {
      setError('Unsupported file type. Upload JPG/PNG, MP4/AVI, or WAV/MP3/FLAC.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(kind === 'image' ? URL.createObjectURL(file) : null);
    setStageIndex(0);
    pushLog('INGEST', `Loaded ${file.name} (${kind.toUpperCase()}, ${(file.size / 1024).toFixed(1)} KB)`);
  };

  const clearSelection = (e) => {
    e.stopPropagation();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setSelectedFile(null);
    setError('');
    setStageIndex(-1);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files?.[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const runAnalysis = async () => {
    if (!selectedFile) return;
    const mediaType = detectMediaType(selectedFile);
    if (!mediaType) return;

    setAnalyzing(true);
    setError('');
    setStageIndex(1);
    pushLog('DISPATCH', `POST /api/v1/analyze/${mediaType} — starting pipeline`);

    if (mediaType === 'image') {
      pushLog('ENGINE', 'ResNet-50 spatial CNN, Grad-CAM hooks & 2-D FFT running...');
    } else if (mediaType === 'audio') {
      pushLog('ENGINE', 'RawNet2 dual-branch CNN & STFT phase variance running...');
    } else {
      pushLog('ENGINE', 'ResNet-18+BiLSTM, Optical Flow, RawNet2 & SyncNet running...');
    }

    const stageTimer = setTimeout(() => setStageIndex(2), 650);
    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const res = await axios.post(
        `http://localhost:8000/api/v1/analyze/${mediaType}`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      clearTimeout(stageTimer);
      setStageIndex(3);
      setResult(res.data);
      const fr = res.data.fusion_result;
      pushLog(
        'FUSION',
        `Completed in ${res.data.processing_time_ms ?? '—'} ms → Risk ${fr.risk_percentage}% | K=${fr.conflict_factor_k ?? 0} | ${fr.triage_decision}`
      );
      if (res.data.triage_queue_id) {
        pushLog('QUEUED', `Routed to Human Triage Queue as ${res.data.triage_queue_id}`);
      }
      setTimeout(() => setStageIndex(4), 180);
      if (onAnalysisComplete) onAnalysisComplete(res.data);
    } catch (err) {
      clearTimeout(stageTimer);
      setStageIndex(0);
      const msg =
        err.response?.data?.detail ||
        'Backend request failed. Ensure FastAPI is running on port 8000.';
      setError(msg);
      pushLog('ERROR', msg);
    } finally {
      setAnalyzing(false);
    }
  };

  const selectedKind = selectedFile ? detectMediaType(selectedFile) : null;
  const fusion = result?.fusion_result;
  const breakdown = fusion?.modality_breakdown || {};
  const masses = fusion?.dempster_shafer_masses || { Fake: 0, Real: 0, Omega: 0 };
  const tLow = fusion?.thresholds?.t_low ?? 0.3;
  const tHigh = fusion?.thresholds?.t_high ?? 0.7;
  const riskPct = fusion?.risk_percentage ?? 0;
  const belFake = fusion?.belief_fake ?? masses.Fake ?? 0;
  const plFake = fusion?.plausibility_fake ?? (masses.Fake + masses.Omega);

  const radarData = {
    labels: ['Image', 'Video', 'Audio', 'Lip-Sync'],
    datasets: [
      {
        label: 'Modality Risk',
        data: [
          breakdown.image ?? 0,
          breakdown.video ?? 0,
          breakdown.audio ?? 0,
          breakdown.cross_modal_sync ?? 0,
        ],
        backgroundColor: 'rgba(34, 211, 238, 0.24)',
        borderColor: '#22d3ee',
        borderWidth: 2,
        pointBackgroundColor: '#67e8f9',
        pointBorderColor: '#070b12',
        pointRadius: 4,
      },
    ],
  };

  const radarOptions = {
    responsive: true,
    maintainAspectRatio: true,
    scales: {
      r: {
        min: 0,
        max: 1,
        ticks: { stepSize: 0.25, color: '#64748b', backdropColor: 'transparent', font: { size: 9 } },
        grid: { color: 'rgba(148, 163, 184, 0.14)' },
        angleLines: { color: 'rgba(148, 163, 184, 0.14)' },
        pointLabels: { color: '#cbd5e1', font: { size: 11, weight: '600' } },
      },
    },
    plugins: { legend: { display: false } },
  };

  const massData = {
    labels: ['Bel(Fake)', 'Bel(Real)', 'Unknown (Ω)'],
    datasets: [
      {
        data: [masses.Fake ?? 0, masses.Real ?? 0, masses.Omega ?? 0],
        backgroundColor: ['#f43f5e', '#10b981', '#f59e0b'],
        borderColor: '#0b111e',
        borderWidth: 3,
        hoverOffset: 6,
      },
    ],
  };

  const massOptions = {
    responsive: true,
    cutout: '70%',
    plugins: {
      legend: {
        position: 'bottom',
        labels: { color: '#cbd5e1', font: { size: 10 }, padding: 10, boxWidth: 10, usePointStyle: true },
      },
    },
  };

  const decisionStyle =
    fusion?.triage_decision === 'FLAG'
      ? {
          card: 'border-rose-500/50 glow-rose',
          badge: 'bg-rose-950/90 text-rose-300 border-rose-700',
          icon: ShieldAlert,
          text: 'text-rose-400',
          marker: 'bg-rose-400 shadow-rose-500/80',
          shortLabel: 'LIKELY FAKE',
        }
      : fusion?.triage_decision === 'HUMAN_TRIAGE'
      ? {
          card: 'border-amber-500/50 glow-amber',
          badge: 'bg-amber-950/90 text-amber-300 border-amber-700',
          icon: AlertTriangle,
          text: 'text-amber-300',
          marker: 'bg-amber-400 shadow-amber-500/80',
          shortLabel: 'BORDERLINE',
        }
      : {
          card: 'border-emerald-500/50 glow-emerald',
          badge: 'bg-emerald-950/90 text-emerald-300 border-emerald-700',
          icon: ShieldCheck,
          text: 'text-emerald-400',
          marker: 'bg-emerald-400 shadow-emerald-500/80',
          shortLabel: 'LIKELY REAL',
        };

  const DecisionIcon = decisionStyle.icon;

  // Signal rows for whatever engines executed
  const signalRows = [];
  if (result?.image_analysis) {
    const ia = result.image_analysis;
    signalRows.push(
      { engine: 'ResNet-50 Spatial', tag: 'CNN', cue: `Blending & texture check • ${ia.image_resolution ?? '224×224'}`, value: ia.spatial_score, weight: '60%' },
      { engine: '2-D FFT Spectrum', tag: 'FREQ', cue: `High-freq energy ratio: ${formatMetric(ia.high_freq_ratio)}`, value: ia.frequency_score, weight: '40%' }
    );
  }
  if (result?.video_analysis) {
    const va = result.video_analysis;
    signalRows.push(
      { engine: 'ResNet-18 + BiLSTM', tag: 'TEMP', cue: `Peak ${formatMetric(va.peak_frame_score)} • Mean ${formatMetric(va.mean_frame_score)} • ${va.total_frames_analyzed ?? 16} frames`, value: va.neural_video_score, weight: '70%' },
      { engine: 'Farnebäck Optical Flow', tag: 'FLOW', cue: `Motion jitter std dev: ${formatMetric(va.optical_flow_jitter_std)}`, value: va.optical_flow_score, weight: '30%' }
    );
  }
  if (result?.audio_analysis) {
    const aa = result.audio_analysis;
    signalRows.push(
      { engine: 'RawNet2 Dual-Branch', tag: 'WAVE', cue: '1-D waveform + 2-D mel-spectrogram CNN', value: aa.rawnet_neural_score, weight: '60%' },
      { engine: 'STFT Phase & Rolloff', tag: 'SPEC', cue: `Phase var: ${formatMetric(aa.phase_variance)} • Rolloff: ${formatMetric(aa.spectral_rolloff_hz, ' Hz')}`, value: aa.phase_vocoder_anomaly_score, weight: '40%' }
    );
  }
  if (result?.cross_modal_syncnet) {
    const sc = result.cross_modal_syncnet;
    signalRows.push({
      engine: 'SyncNet Lip-Audio',
      tag: 'SYNC',
      cue: `Cos dist: ${formatMetric(sc.cosine_distance)} • Offset: ${formatMetric(sc.sync_offset_frames, ' frames')}`,
      value: sc.sync_mismatch_score,
      weight: 'r=0.75',
    });
  }

  const pipelineSteps = [
    { id: 0, label: 'Ingest Media' },
    { id: 1, label: 'Extract Features' },
    { id: 2, label: 'D-S Fusion' },
    { id: 3, label: 'Explainability' },
  ];

  const logTagColor = (tag) => {
    switch (tag) {
      case 'ERROR':
        return 'text-rose-400';
      case 'FUSION':
        return 'text-emerald-400';
      case 'QUEUED':
        return 'text-amber-300';
      case 'DISPATCH':
        return 'text-indigo-300';
      case 'ENGINE':
        return 'text-sky-300';
      default:
        return 'text-cyan-400';
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Hero Command Strip */}
      <div className="panel-elevated rounded-3xl p-6 sm:p-7 relative overflow-hidden">
        {/* Subtle decorative glow */}
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-cyan-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
              <Sparkles className="w-3 h-3" />
              <span>Multimodal Forensics Command Console</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-50 leading-tight">
              Deepfake <span className="gradient-text-cyan">Evidence Intake</span>
            </h2>
            <p className="text-sm text-slate-400 max-w-2xl">
              Drop any image, video, or speech recording to run parallel neural and signal-processing detectors, fuse evidence via Dempster-Shafer theory, and receive an explainable verdict.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-cyan-950/50 border border-cyan-500/30 text-xs font-semibold text-cyan-200">
              <FileImage className="w-3.5 h-3.5 text-cyan-400" />
              <span>JPG · PNG</span>
            </span>
            <span className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-amber-950/40 border border-amber-500/30 text-xs font-semibold text-amber-200">
              <FileVideo className="w-3.5 h-3.5 text-amber-400" />
              <span>MP4 · AVI</span>
            </span>
            <span className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-xs font-semibold text-emerald-200">
              <FileAudio className="w-3.5 h-3.5 text-emerald-400" />
              <span>WAV · MP3 · FLAC</span>
            </span>
          </div>
        </div>

        {/* Hairline KPI Ribbon */}
        <div className="relative grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6 pt-5 border-t border-slate-800/80">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-center shrink-0">
              <Cpu className="w-5 h-5 text-cyan-400" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Detection Engines</p>
              <p className="text-lg font-extrabold text-slate-100 tabular-nums leading-tight">
                4 <span className="text-[11px] font-semibold text-emerald-400">READY</span>
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center shrink-0">
              <GitMerge className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Triage Band</p>
              <p className="text-lg font-extrabold text-amber-300 tabular-nums leading-tight">
                {tLow.toFixed(2)}–{tHigh.toFixed(2)}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Last Latency</p>
              <p className="text-lg font-extrabold text-emerald-300 tabular-nums leading-tight">
                {result?.processing_time_ms ? `${result.processing_time_ms} ms` : '—'}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center shrink-0">
              <Scale className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Queue Pending</p>
              <p className="text-lg font-extrabold text-slate-100 tabular-nums leading-tight">
                {triageStats?.pending_review ?? 0}
                <span className="text-[11px] font-medium text-slate-500 ml-1">
                  / {triageStats?.total_triage_requests ?? 0} total
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Scanner Upload Bay + Pipeline Stepper */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 panel-elevated rounded-3xl p-6 flex flex-col justify-between space-y-5">
          {/* Stepper */}
          <div className="flex items-center justify-between gap-2">
            {pipelineSteps.map((step, i) => {
              const done = stageIndex > step.id;
              const active = stageIndex === step.id && (analyzing || step.id === 0);
              return (
                <React.Fragment key={step.id}>
                  <div className="flex items-center space-x-2 min-w-0">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-extrabold border transition-all shrink-0 ${
                        done
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                          : active
                          ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 animate-pulse'
                          : 'bg-slate-900 border-slate-700 text-slate-500'
                      }`}
                    >
                      {done ? <CheckCircle2 className="w-3.5 h-3.5" /> : step.id + 1}
                    </div>
                    <span
                      className={`text-[11px] font-semibold truncate hidden sm:inline ${
                        done ? 'text-emerald-300' : active ? 'text-cyan-200' : 'text-slate-500'
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                  {i < pipelineSteps.length - 1 && (
                    <div
                      className={`flex-1 h-px transition-colors ${
                        stageIndex > step.id ? 'bg-emerald-500/60' : 'bg-slate-800'
                      }`}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {/* Reticle Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            className={`relative cursor-pointer rounded-2xl p-8 text-center transition-all overflow-hidden border ${
              dragActive
                ? 'border-cyan-400 bg-cyan-500/10'
                : 'border-slate-700/80 hover:border-cyan-500/50 bg-[#050912]/70'
            }`}
          >
            {/* Corner reticles */}
            <span className="reticle-corner top-3 left-3 border-t-2 border-l-2 rounded-tl-md" />
            <span className="reticle-corner top-3 right-3 border-t-2 border-r-2 rounded-tr-md" />
            <span className="reticle-corner bottom-3 left-3 border-b-2 border-l-2 rounded-bl-md" />
            <span className="reticle-corner bottom-3 right-3 border-b-2 border-r-2 rounded-br-md" />

            {/* Scanning beam while analyzing */}
            {analyzing && (
              <div className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_20px_#22d3ee] animate-scanline pointer-events-none" />
            )}

            <input
              ref={inputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.mp4,.avi,.wav,.mp3,.flac"
              className="hidden"
              onChange={(e) =>
                e.target.files?.[0] && handleFileSelect(e.target.files[0])
              }
            />

            {selectedFile ? (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row items-center justify-center gap-5">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="preview"
                      className="w-24 h-24 rounded-xl object-cover border border-cyan-500/50 shadow-lg shadow-cyan-950/60"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-2xl bg-slate-900 border border-slate-700 flex items-center justify-center">
                      {selectedKind === 'video' ? (
                        <FileVideo className="w-9 h-9 text-amber-400" />
                      ) : (
                        <FileAudio className="w-9 h-9 text-emerald-400" />
                      )}
                    </div>
                  )}

                  <div className="text-center sm:text-left space-y-1 min-w-0">
                    <span className="inline-flex items-center space-x-1 text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-cyan-950/90 text-cyan-300 border border-cyan-700/70">
                      <ScanLine className="w-3 h-3" />
                      <span>{selectedKind} ready</span>
                    </span>
                    <p className="text-base font-bold text-slate-100 break-all max-w-sm">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-slate-400 tabular-nums">
                      {(selectedFile.size / 1024).toFixed(1)} KB · Click bay to replace file
                    </p>
                  </div>

                  <button
                    onClick={clearSelection}
                    title="Clear selection"
                    className="sm:ml-auto p-2 rounded-xl bg-slate-900 hover:bg-rose-950/70 text-slate-400 hover:text-rose-300 border border-slate-700 hover:border-rose-700 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Engines that will fire */}
                <div className="flex flex-wrap items-center justify-center gap-1.5 pt-3 border-t border-slate-800/80">
                  {(ENGINE_CHIPS[selectedKind] || []).map((chip) => (
                    <span
                      key={chip.label}
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${chip.color}`}
                    >
                      {chip.label}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3 py-5">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-indigo-500/20 border border-cyan-500/40 flex items-center justify-center mx-auto shadow-lg shadow-cyan-950/50">
                  <Upload className="w-7 h-7 text-cyan-300" />
                </div>
                <div>
                  <p className="text-base font-bold text-slate-100">
                    Drop media into forensic scanner
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    or click to browse local files · auto-purged after processing
                  </p>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-700/80 text-xs text-rose-200 flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            onClick={runAnalysis}
            disabled={!selectedFile || analyzing}
            className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-cyan-500 via-sky-500 to-indigo-500 hover:brightness-110 text-slate-950 font-extrabold text-sm flex items-center justify-center space-x-2 transition-all shadow-lg shadow-cyan-900/50 disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:brightness-100"
          >
            {analyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Scanning &amp; Fusing Evidence...</span>
              </>
            ) : (
              <>
                <ScanLine className="w-4 h-4" />
                <span>Run Multimodal Forensic Analysis</span>
              </>
            )}
          </button>
        </div>

        {/* Pro SOC Terminal Log */}
        <div className="lg:col-span-5 panel-elevated rounded-3xl overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="flex items-center space-x-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
              </div>
              <div className="flex items-center space-x-1.5 text-xs font-mono font-semibold text-slate-300">
                <Terminal className="w-3.5 h-3.5 text-cyan-400" />
                <span>forensics-pipeline.log</span>
              </div>
            </div>
            <button
              onClick={() =>
                setLogs([{ tag: 'SYSTEM', msg: 'Log cleared.', ts: new Date().toLocaleTimeString() }])
              }
              className="text-[10px] font-mono text-slate-500 hover:text-slate-300 transition-colors"
            >
              clear
            </button>
          </div>
          <div className="flex-1 bg-[#04070d]/90 p-4 font-mono text-[11px] space-y-2 overflow-y-auto max-h-72 min-h-[220px]">
            {logs.map((entry, i) => (
              <div key={i} className="leading-relaxed flex items-start space-x-2">
                <span className="text-slate-600 shrink-0">{entry.ts}</span>
                <span className={`font-bold shrink-0 ${logTagColor(entry.tag)}`}>
                  [{entry.tag}]
                </span>
                <span className="text-slate-300 break-words">{entry.msg}</span>
              </div>
            ))}
            <div ref={logEndRef} />
          </div>
        </div>
      </div>

      {/* Results Command Section */}
      {fusion && (
        <div className="space-y-6">
          {/* Verdict Hero + Radial Gauge */}
          <div className={`panel-elevated rounded-3xl p-6 sm:p-7 border ${decisionStyle.card}`}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
              {/* Gauge */}
              <div className="lg:col-span-3 flex flex-col items-center">
                <RadialRiskGauge
                  riskPct={riskPct}
                  tLow={tLow}
                  tHigh={tHigh}
                  decision={fusion.triage_decision}
                />
                <span className={`mt-2 text-xs font-bold px-3 py-1 rounded-full border ${decisionStyle.badge}`}>
                  {fusion.triage_decision}
                </span>
              </div>

              {/* Center Details */}
              <div className="lg:col-span-6 space-y-5">
                <div>
                  <div className="flex items-center space-x-2">
                    <DecisionIcon className={`w-5 h-5 ${decisionStyle.text}`} />
                    <span className="text-xs font-bold uppercase tracking-widest text-slate-400">
                      {decisionStyle.shortLabel} · Confidence {fusion.confidence_level}
                    </span>
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-black text-slate-50 mt-1">
                    {fusion.verdict}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 truncate">
                    {result.file_name} · {result.media_type?.toUpperCase()}
                    {result.file_size_kb ? ` · ${result.file_size_kb} KB` : ''}
                  </p>
                </div>

                {/* Decision Zone Spectrum */}
                <div className="space-y-2">
                  <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <span>Threshold Decision Spectrum</span>
                    <span className="tabular-nums font-mono">
                      T-low {tLow.toFixed(2)} · T-high {tHigh.toFixed(2)}
                    </span>
                  </div>
                  <div className="relative h-4 rounded-full overflow-hidden flex border border-slate-700 bg-slate-950">
                    <div style={{ width: `${tLow * 100}%` }} className="bg-emerald-500/40 border-r border-emerald-400/70" />
                    <div style={{ width: `${Math.max(0, tHigh - tLow) * 100}%` }} className="bg-amber-500/35 border-r border-amber-400/70" />
                    <div style={{ width: `${Math.max(0, 1 - tHigh) * 100}%` }} className="bg-rose-500/40" />
                    <div
                      style={{ left: `calc(${Math.min(Math.max(riskPct, 1), 99)}% - 3px)` }}
                      className={`absolute top-0 bottom-0 w-1.5 rounded-full shadow-lg ${decisionStyle.marker}`}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-500 font-semibold">
                    <span>0% PASS</span>
                    <span>HUMAN TRIAGE</span>
                    <span>FLAG 100%</span>
                  </div>
                </div>

                {/* Belief-Plausibility Interval */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span>Uncertainty Interval [Bel(Fake), Pl(Fake)]</span>
                    <span className="font-mono text-slate-200 tabular-nums">
                      [{belFake.toFixed(3)}, {plFake.toFixed(3)}] · Ω={(masses.Omega ?? 0).toFixed(3)}
                    </span>
                  </div>
                  <div className="relative h-2.5 rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
                    <div
                      style={{ width: `${Math.min(belFake * 100, 100)}%` }}
                      className="h-full bg-gradient-to-r from-rose-600 to-rose-400 absolute left-0"
                    />
                    <div
                      style={{
                        left: `${Math.min(belFake * 100, 100)}%`,
                        width: `${Math.min((plFake - belFake) * 100, 100)}%`,
                      }}
                      className="h-full bg-amber-400/80 absolute"
                    />
                  </div>
                </div>
              </div>

              {/* Right 2×2 Micro-Metrics + Action */}
              <div className="lg:col-span-3 space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3">
                    <p className="text-[10px] uppercase text-slate-400 font-bold">Conflict K</p>
                    <p className="text-lg font-extrabold text-indigo-300 tabular-nums mt-0.5">
                      {(fusion.conflict_factor_k ?? 0).toFixed(3)}
                    </p>
                  </div>
                  <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3">
                    <p className="text-[10px] uppercase text-slate-400 font-bold">Pl(Fake)</p>
                    <p className="text-lg font-extrabold text-rose-300 tabular-nums mt-0.5">
                      {plFake.toFixed(3)}
                    </p>
                  </div>
                  <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3">
                    <p className="text-[10px] uppercase text-slate-400 font-bold">Modalities</p>
                    <p className="text-lg font-extrabold text-cyan-300 tabular-nums mt-0.5">
                      {fusion.active_modality_count ?? Object.keys(breakdown).length}
                    </p>
                  </div>
                  <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3">
                    <p className="text-[10px] uppercase text-slate-400 font-bold">Latency</p>
                    <p className="text-lg font-extrabold text-emerald-300 tabular-nums mt-0.5">
                      {result.processing_time_ms ? `${Math.round(result.processing_time_ms)}ms` : '—'}
                    </p>
                  </div>
                </div>

                {result.triage_queue_id && (
                  <button
                    onClick={() => setTab && setTab('triage')}
                    className="w-full py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 text-xs font-bold font-mono flex items-center justify-center space-x-1.5"
                  >
                    <span>Queued: {result.triage_queue_id}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  onClick={() => setTab && setTab('explainability')}
                  className="w-full py-2.5 px-4 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 text-xs font-bold flex items-center justify-center space-x-2 transition-colors"
                >
                  <Eye className="w-4 h-4" />
                  <span>Open Explainability Studio</span>
                </button>
              </div>
            </div>
          </div>

          {/* Charts + Signal Breakdown Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 panel-elevated rounded-3xl p-6 flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Modality Risk Radar
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Normalized threat score across all 4 channels
                </p>
              </div>
              <div className="max-w-[240px] mx-auto w-full my-3">
                <Radar data={radarData} options={radarOptions} />
              </div>
            </div>

            <div className="lg:col-span-4 panel-elevated rounded-3xl p-6 flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Dempster-Shafer Mass Split
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Combined belief distribution over Real / Fake / Ω
                </p>
              </div>
              <div className="relative max-w-[210px] mx-auto w-full my-3">
                <Doughnut data={massData} options={massOptions} />
                <div className="absolute inset-0 flex flex-col items-center justify-center pb-7 pointer-events-none">
                  <span className="text-[9px] uppercase tracking-widest text-slate-400 font-bold">
                    Unknown Ω
                  </span>
                  <span className="text-lg font-black text-amber-300 tabular-nums">
                    {((masses.Omega ?? 0) * 100).toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 panel-elevated rounded-3xl p-6 space-y-4">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Active Engine Scores
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Weighted sub-signals contributing to the verdict
                </p>
              </div>
              <div className="space-y-3">
                {signalRows.map((row) => {
                  const val = row.value ?? 0;
                  const pct = Math.round(val * 100);
                  const tier = riskTier(val);
                  return (
                    <div
                      key={row.engine}
                      className="bg-slate-950/65 border border-slate-800/90 rounded-xl p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center space-x-2 min-w-0">
                          <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300 shrink-0">
                            {row.tag}
                          </span>
                          <span className="text-xs font-bold text-slate-100 truncate">
                            {row.engine}
                          </span>
                        </div>
                        <div className="flex items-center space-x-1.5 shrink-0">
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${tier.cls}`}>
                            {tier.label}
                          </span>
                          <span className="text-xs font-mono font-extrabold text-slate-100 tabular-nums">
                            {val.toFixed(3)}
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                        <div
                          style={{ width: `${pct}%` }}
                          className={`h-full bg-gradient-to-r ${tier.bar}`}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-500">
                        <span className="truncate">{row.cue}</span>
                        <span className="font-mono shrink-0 ml-2">w={row.weight}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Automated Forensic Summary & Bullet-Point Metric Explanations */}
          <ForensicSummaryCard analysisData={result} />
        </div>
      )}

      {/* Session History */}
      {sessionHistory.length > 0 && (
        <div className="panel-elevated rounded-3xl p-5 space-y-3">
          <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-slate-300">
            <History className="w-4 h-4 text-cyan-400" />
            <span>Recent Session Scans</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {sessionHistory.map((item, idx) => {
              const dec = item.fusion_result?.triage_decision;
              const pill =
                dec === 'FLAG'
                  ? 'text-rose-300 bg-rose-950 border-rose-800'
                  : dec === 'HUMAN_TRIAGE'
                  ? 'text-amber-300 bg-amber-950 border-amber-800'
                  : 'text-emerald-300 bg-emerald-950 border-emerald-800';
              return (
                <button
                  key={`${item.file_name}-${idx}`}
                  onClick={() => {
                    setResult(item);
                    setStageIndex(4);
                    if (onAnalysisComplete) onAnalysisComplete(item);
                  }}
                  className="glass-card text-left rounded-xl p-3.5 border border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-100 truncate">
                      {item.file_name}
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
                      {item.media_type?.toUpperCase()} · {item.analyzed_at} ·{' '}
                      {item.processing_time_ms ?? '—'} ms
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border tabular-nums shrink-0 ${pill}`}>
                    {item.fusion_result?.risk_percentage}%
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
