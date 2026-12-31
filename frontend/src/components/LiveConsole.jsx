import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import {
  Upload,
  FileImage,
  FileVideo,
  FileAudio,
  AlertTriangle,
  Eye,
  Loader2,
  Trash2,
  ScanLine,
  ChevronDown,
  ChevronUp,
  ArrowUpRight,
  Cpu,
  Clock,
  History,
  Image as ImageIcon,
  Video,
  AudioWaveform,
  Layers,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import ForensicSummaryCard from './ForensicSummaryCard';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

const detectMediaType = (file) => {
  const name = (file?.name || '').toLowerCase();
  const type = (file?.type || '').toLowerCase();
  if (type.startsWith('image/') || /\.(jpg|jpeg|png)$/.test(name)) return 'image';
  if (type.startsWith('audio/') || /\.(wav|mp3|flac)$/.test(name)) return 'audio';
  if (type.startsWith('video/') || /\.(mp4|avi|mov|mkv)$/.test(name)) return 'video';
  return null;
};

// Lightweight custom Chart.js plugin to draw vertical dashed T_low / T_high markers
const thresholdLinesPlugin = {
  id: 'thresholdLines',
  afterDatasetsDraw(chart, args, opts) {
    if (!opts) return;
    const { ctx, chartArea, scales } = chart;
    const xScale = scales.x;
    if (!xScale || !chartArea) return;

    const drawMarker = (val, color, label) => {
      const x = xScale.getPixelForValue(val);
      if (x < chartArea.left || x > chartArea.right) return;
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = color;
      ctx.moveTo(x, chartArea.top);
      ctx.lineTo(x, chartArea.bottom);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.fillText(label, x, chartArea.top - 6);
      ctx.restore();
    };

    if (opts.tLow !== undefined) drawMarker(opts.tLow, '#34d399', `T-low ${opts.tLow.toFixed(2)}`);
    if (opts.tHigh !== undefined) drawMarker(opts.tHigh, '#fb7185', `T-high ${opts.tHigh.toFixed(2)}`);
  },
};

function SemiCircularRiskGauge({ riskPct = 0, tLow = 0.3, tHigh = 0.7, decision = 'PASS' }) {
  const clamped = Math.min(Math.max(Number(riskPct) || 0, 0), 100);
  const radius = 84;
  const semiCircumference = Math.PI * radius;
  const dashOffset = semiCircumference * (1 - clamped / 100);

  const palette =
    decision === 'FLAG'
      ? { stroke: '#fb7185', text: 'text-rose-400', label: 'DEEPFAKE RISK' }
      : decision === 'HUMAN_TRIAGE'
      ? { stroke: '#fbbf24', text: 'text-amber-300', label: 'BORDERLINE RISK' }
      : { stroke: '#34d399', text: 'text-emerald-400', label: 'LOW RISK' };

  return (
    <div className="relative w-full max-w-[260px] mx-auto pt-2">
      <svg viewBox="0 0 220 132" className="w-full h-auto overflow-visible">
        <defs>
          <filter id="semiGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="5" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Background Arc */}
        <path
          d="M 26 112 A 84 84 0 0 1 194 112"
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="16"
          strokeLinecap="round"
        />

        {/* Active Risk Arc */}
        <path
          d="M 26 112 A 84 84 0 0 1 194 112"
          fill="none"
          stroke={palette.stroke}
          strokeWidth="16"
          strokeLinecap="round"
          strokeDasharray={semiCircumference}
          strokeDashoffset={dashOffset}
          filter="url(#semiGlow)"
          style={{ transition: 'stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />

        {/* Threshold Ticks */}
        {[
          { val: tLow, col: '#34d399' },
          { val: tHigh, col: '#fb7185' },
        ].map(({ val, col }) => {
          const angle = Math.PI - val * Math.PI;
          const x1 = 110 + 72 * Math.cos(angle);
          const y1 = 112 - 72 * Math.sin(angle);
          const x2 = 110 + 96 * Math.cos(angle);
          const y2 = 112 - 96 * Math.sin(angle);
          return (
            <line
              key={col}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={col}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          );
        })}

        {/* Labels */}
        <text x="20" y="128" fill="#71717a" fontSize="9" fontFamily="JetBrains Mono, monospace">
          0%
        </text>
        <text x="184" y="128" fill="#71717a" fontSize="9" fontFamily="JetBrains Mono, monospace">
          100%
        </text>
      </svg>

      <div className="absolute inset-x-0 bottom-4 flex flex-col items-center text-center pointer-events-none">
        <span className={`font-mono text-4xl font-bold tabular-nums leading-none ${palette.text}`}>
          {clamped.toFixed(1)}%
        </span>
        <span className="font-mono text-[10px] font-semibold tracking-[0.18em] text-zinc-400 mt-1.5">
          {palette.label}
        </span>
      </div>
    </div>
  );
}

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
  const [result, setResult] = useState(latestAnalysis || null);
  const [showRawSignals, setShowRawSignals] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);
  const resultsRef = useRef(null);

  useEffect(() => {
    if (latestAnalysis && !result) {
      setResult(latestAnalysis);
    }
  }, [latestAnalysis]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileSelect = (file) => {
    setError('');
    const kind = detectMediaType(file);
    if (!kind) {
      setError('Unsupported format. Please upload JPG/PNG, MP4/AVI, or WAV/MP3/FLAC.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(kind === 'image' ? URL.createObjectURL(file) : null);
  };

  const clearSelection = (e) => {
    e.stopPropagation();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setSelectedFile(null);
    setError('');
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
    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const res = await axios.post(
        `http://localhost:8000/api/v1/analyze/${mediaType}`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      setResult(res.data);
      if (onAnalysisComplete) onAnalysisComplete(res.data);
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          'Backend request failed. Ensure FastAPI is running on http://localhost:8000.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const selectedKind = selectedFile ? detectMediaType(selectedFile) : null;
  const fusion = result?.fusion_result;
  const masses = fusion?.dempster_shafer_masses || { Fake: 0, Real: 0, Omega: 0 };
  const tLow = fusion?.thresholds?.t_low ?? 0.3;
  const tHigh = fusion?.thresholds?.t_high ?? 0.7;
  const riskPct = fusion?.risk_percentage ?? 0;

  // Build horizontal bar chart entries for active modality/sub-scores
  const barLabels = [];
  const barValues = [];
  const barColors = [];

  const pushBar = (label, val) => {
    if (val === null || val === undefined) return;
    barLabels.push(label);
    barValues.push(Number(val));
    barColors.push(
      val >= tHigh
        ? 'rgba(244, 63, 94, 0.85)'
        : val >= tLow
        ? 'rgba(245, 158, 11, 0.85)'
        : 'rgba(16, 185, 129, 0.85)'
    );
  };

  if (result?.image_analysis) {
    pushBar('Image Spatial (ResNet-50)', result.image_analysis.spatial_score);
    pushBar('Image Frequency (2D FFT)', result.image_analysis.frequency_score);
  }
  if (result?.video_analysis) {
    pushBar('Video Temporal (BiLSTM)', result.video_analysis.neural_video_score);
    pushBar('Video Flow Jitter', result.video_analysis.optical_flow_score);
  }
  if (result?.audio_analysis) {
    pushBar('Audio RawNet2', result.audio_analysis.rawnet_neural_score);
    pushBar('Audio STFT Phase', result.audio_analysis.phase_vocoder_anomaly_score);
  }
  if (result?.cross_modal_syncnet) {
    pushBar('SyncNet Lip-Audio', result.cross_modal_syncnet.sync_mismatch_score);
  }
  if (fusion) {
    pushBar('Fused Risk Score', fusion.unified_risk_score);
  }

  const horizChartData = {
    labels: barLabels,
    datasets: [
      {
        label: 'Risk Score',
        data: barValues,
        backgroundColor: barColors,
        borderRadius: 6,
        barThickness: 20,
      },
    ],
  };

  const horizChartOptions = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    layout: { padding: { top: 20, right: 12 } },
    scales: {
      x: {
        min: 0,
        max: 1,
        ticks: {
          color: '#71717a',
          font: { family: 'JetBrains Mono', size: 10 },
        },
        grid: { color: 'rgba(255, 255, 255, 0.06)' },
      },
      y: {
        ticks: { color: '#e4e4e7', font: { size: 11, weight: '600' } },
        grid: { display: false },
      },
    },
    plugins: {
      legend: { display: false },
      thresholdLines: { tLow, tHigh },
      tooltip: {
        backgroundColor: '#18181b',
        borderColor: 'rgba(255,255,255,0.12)',
        borderWidth: 1,
        titleColor: '#f4f4f5',
        bodyColor: '#d4d4d8',
      },
    },
  };

  const verdictBadge =
    fusion?.triage_decision === 'FLAG'
      ? { cls: 'badge-deepfake', glow: 'glow-rose', icon: ShieldAlert, text: 'text-rose-300' }
      : fusion?.triage_decision === 'HUMAN_TRIAGE'
      ? { cls: 'badge-borderline', glow: 'glow-amber', icon: AlertTriangle, text: 'text-amber-300' }
      : { cls: 'badge-authentic', glow: 'glow-emerald', icon: ShieldCheck, text: 'text-emerald-300' };

  const VerdictIcon = verdictBadge.icon;

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Compact Studio Hero Banner */}
      <div className="studio-card rounded-3xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-400">
            ● LIVE FORENSICS CONSOLE
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-100">
            Analyze Media Integrity
          </h1>
          <p className="text-sm text-zinc-400">
            Submit an image, video, or audio clip to score authenticity across parallel neural &amp; spectral engines.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="studio-card-soft rounded-full px-3.5 py-1.5 flex items-center space-x-2">
            <Layers className="w-3.5 h-3.5 text-violet-400" />
            <span className="font-mono text-[11px] text-zinc-400">Scans</span>
            <span className="font-mono text-xs font-bold text-zinc-100 tabular-nums">
              {sessionHistory.length}
            </span>
          </div>
          <div className="studio-card-soft rounded-full px-3.5 py-1.5 flex items-center space-x-2">
            <Clock className="w-3.5 h-3.5 text-emerald-400" />
            <span className="font-mono text-[11px] text-zinc-400">Latency</span>
            <span className="font-mono text-xs font-bold text-emerald-300 tabular-nums">
              {result?.processing_time_ms ? `${Math.round(result.processing_time_ms)}ms` : '—'}
            </span>
          </div>
          <div className="studio-card-soft rounded-full px-3.5 py-1.5 flex items-center space-x-2">
            <Cpu className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-mono text-[11px] text-zinc-400">Pending</span>
            <span className="font-mono text-xs font-bold text-amber-300 tabular-nums">
              {triageStats?.pending_review ?? 0}
            </span>
          </div>
        </div>
      </div>

      {/* 12-Col Intake Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 Cols: DropZone + Analyze Button */}
        <div className="lg:col-span-8 studio-card rounded-3xl p-6 space-y-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            className={`relative cursor-pointer overflow-hidden rounded-2xl border-2 border-dashed p-10 sm:p-12 text-center transition-all ${
              dragActive
                ? 'border-violet-400 bg-violet-500/10'
                : selectedFile
                ? 'border-emerald-500/50 bg-emerald-500/[0.06]'
                : 'border-white/[0.12] hover:border-violet-500/45 bg-zinc-950/60'
            }`}
          >
            {analyzing && (
              <div className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-violet-400 to-transparent shadow-[0_0_20px_#a78bfa] animate-scanline pointer-events-none" />
            )}

            <input
              ref={inputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.mp4,.avi,.wav,.mp3,.flac"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
            />

            {selectedFile ? (
              <div className="flex flex-col sm:flex-row items-center justify-center gap-5">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="preview"
                    className="w-24 h-24 rounded-2xl object-cover border border-emerald-500/40 shadow-lg"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 flex items-center justify-center">
                    {selectedKind === 'video' ? (
                      <FileVideo className="w-9 h-9 text-emerald-300" />
                    ) : (
                      <FileAudio className="w-9 h-9 text-emerald-300" />
                    )}
                  </div>
                )}

                <div className="text-center sm:text-left space-y-1 min-w-0">
                  <span className="inline-flex items-center space-x-1 font-mono text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full badge-authentic">
                    <ScanLine className="w-3 h-3" />
                    <span>{selectedKind} attached</span>
                  </span>
                  <p className="text-base font-bold text-zinc-100 break-all max-w-md">
                    {selectedFile.name}
                  </p>
                  <p className="font-mono text-xs text-zinc-400 tabular-nums">
                    {(selectedFile.size / 1024).toFixed(1)} KB · Click to replace file
                  </p>
                </div>

                <button
                  onClick={clearSelection}
                  title="Remove file"
                  className="sm:ml-auto p-2.5 rounded-full border border-white/[0.1] bg-zinc-900 hover:bg-rose-950/70 hover:border-rose-500/40 text-zinc-400 hover:text-rose-300 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="w-14 h-14 rounded-2xl border border-white/[0.1] bg-zinc-900/90 flex items-center justify-center mx-auto">
                  <Upload className="w-6 h-6 text-zinc-200" />
                </div>
                <div>
                  <p className="text-base font-bold text-zinc-100">
                    Drop media file here, or click to browse
                  </p>
                  <p className="text-xs text-zinc-400 mt-1">
                    JPG / PNG · MP4 / AVI · WAV / MP3 / FLAC — purged right after analysis
                  </p>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-300 flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            onClick={runAnalysis}
            disabled={!selectedFile || analyzing}
            className="w-full rounded-full py-3.5 px-6 bg-gradient-to-r from-violet-600 via-indigo-600 to-emerald-600 hover:brightness-110 text-sm font-bold text-white flex items-center justify-center space-x-2 transition-all shadow-lg shadow-violet-950/50 disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:brightness-100"
          >
            {analyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Analyzing Media Across Engines...</span>
              </>
            ) : (
              <>
                <ScanLine className="w-4 h-4" />
                <span>Run Multimodal Forensic Analysis</span>
              </>
            )}
          </button>
        </div>

        {/* Right 4 Cols: How Every Engine Works + Compact Session History */}
        <div className="lg:col-span-4 space-y-5">
          <div className="studio-card rounded-3xl p-5 space-y-3.5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
              HOW EVERY ENGINE WORKS
            </p>
            <div className="space-y-3 text-xs">
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 rounded-xl border border-violet-500/30 bg-violet-500/10 flex items-center justify-center shrink-0">
                  <ImageIcon className="w-4 h-4 text-violet-300" />
                </div>
                <div>
                  <p className="font-semibold text-zinc-100">Image (ResNet-50 + 2D FFT)</p>
                  <p className="text-zinc-400 mt-0.5 leading-relaxed">
                    Scores spatial blending seams (60%) and high-frequency spectral grids (40%).
                  </p>
                </div>
              </div>
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 rounded-xl border border-sky-500/30 bg-sky-500/10 flex items-center justify-center shrink-0">
                  <Video className="w-4 h-4 text-sky-300" />
                </div>
                <div>
                  <p className="font-semibold text-zinc-100">Video (BiLSTM + Flow + SyncNet)</p>
                  <p className="text-zinc-400 mt-0.5 leading-relaxed">
                    Checks temporal flicker, motion jitter, and lip-to-speech embedding alignment.
                  </p>
                </div>
              </div>
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex items-center justify-center shrink-0">
                  <AudioWaveform className="w-4 h-4 text-emerald-300" />
                </div>
                <div>
                  <p className="font-semibold text-zinc-100">Audio (RawNet2 + STFT Phase)</p>
                  <p className="text-zinc-400 mt-0.5 leading-relaxed">
                    Inspects raw waveform, mel-spectrogram, and phase discontinuities for spoofing.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="studio-card rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400 flex items-center space-x-1.5">
                <History className="w-3.5 h-3.5" />
                <span>Session History</span>
              </p>
              <span className="font-mono text-[10px] text-zinc-500 tabular-nums">
                {sessionHistory.length}
              </span>
            </div>

            {sessionHistory.length === 0 ? (
              <p className="text-xs text-zinc-500 py-3">
                Analyzed files from this session will appear here for quick recall.
              </p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {sessionHistory.map((item, idx) => {
                  const dec = item.fusion_result?.triage_decision;
                  const pill =
                    dec === 'FLAG'
                      ? 'badge-deepfake'
                      : dec === 'HUMAN_TRIAGE'
                      ? 'badge-borderline'
                      : 'badge-authentic';
                  return (
                    <button
                      key={`${item.file_name}-${idx}`}
                      onClick={() => {
                        setResult(item);
                        if (onAnalysisComplete) onAnalysisComplete(item);
                      }}
                      className="w-full studio-card-soft rounded-xl p-3 text-left flex items-center justify-between gap-2 hover:border-white/[0.14] transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-200 truncate">
                          {item.file_name}
                        </p>
                        <p className="font-mono text-[10px] text-zinc-500 mt-0.5 tabular-nums">
                          {item.media_type?.toUpperCase()} · {item.analyzed_at}
                        </p>
                      </div>
                      <span className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums shrink-0 ${pill}`}>
                        {item.fusion_result?.risk_percentage}%
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Results Stage */}
      {fusion && (
        <div
          ref={resultsRef}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pt-2 scroll-mt-24"
        >
          {/* Left 7 Cols: Gauge, Horizontal Modality Bar Chart, Collapsible Technical Signals */}
          <div className="lg:col-span-7 space-y-6">
            <div className={`studio-card rounded-3xl p-6 space-y-6 ${verdictBadge.glow}`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-bold ${verdictBadge.cls}`}>
                      <VerdictIcon className="w-3.5 h-3.5" />
                      <span>{fusion.triage_decision}</span>
                    </span>
                    <span className="font-mono text-[10px] px-2.5 py-1 rounded-full border border-white/[0.08] bg-zinc-900 text-zinc-300">
                      {result.media_type?.toUpperCase()}
                    </span>
                    {result.processing_time_ms && (
                      <span className="font-mono text-[10px] px-2.5 py-1 rounded-full border border-white/[0.08] bg-zinc-900 text-zinc-400 tabular-nums">
                        {result.processing_time_ms} ms
                      </span>
                    )}
                    {result.file_size_kb && (
                      <span className="font-mono text-[10px] px-2.5 py-1 rounded-full border border-white/[0.08] bg-zinc-900 text-zinc-400 tabular-nums">
                        {result.file_size_kb} KB
                      </span>
                    )}
                  </div>
                  <h2 className="text-2xl font-extrabold text-zinc-100">
                    {fusion.verdict}
                  </h2>
                  <p className="font-mono text-xs text-zinc-400 truncate max-w-md">
                    {result.file_name}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {result.triage_queue_id && (
                    <button
                      onClick={() => setTab && setTab('triage')}
                      className="rounded-full px-3.5 py-2 text-xs font-mono font-bold badge-borderline inline-flex items-center space-x-1"
                    >
                      <span>{result.triage_queue_id}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    onClick={() => setTab && setTab('explainability')}
                    className="rounded-full bg-white px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-zinc-200 transition-colors inline-flex items-center space-x-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Explainability</span>
                  </button>
                </div>
              </div>

              {/* Semi-circular Risk Gauge */}
              <div className="studio-card-soft rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-around gap-6">
                <SemiCircularRiskGauge
                  riskPct={riskPct}
                  tLow={tLow}
                  tHigh={tHigh}
                  decision={fusion.triage_decision}
                />

                <div className="grid grid-cols-2 gap-3 w-full sm:w-auto sm:min-w-[230px]">
                  <div className="rounded-xl border border-white/[0.07] bg-zinc-950/70 p-3">
                    <p className="font-mono text-[10px] uppercase text-zinc-500">Bel(Fake)</p>
                    <p className="font-mono text-lg font-bold text-rose-300 tabular-nums mt-0.5">
                      {(fusion.belief_fake ?? masses.Fake ?? 0).toFixed(4)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.07] bg-zinc-950/70 p-3">
                    <p className="font-mono text-[10px] uppercase text-zinc-500">Bel(Real)</p>
                    <p className="font-mono text-lg font-bold text-emerald-300 tabular-nums mt-0.5">
                      {(masses.Real ?? 0).toFixed(4)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.07] bg-zinc-950/70 p-3">
                    <p className="font-mono text-[10px] uppercase text-zinc-500">Unknown Ω</p>
                    <p className="font-mono text-lg font-bold text-amber-300 tabular-nums mt-0.5">
                      {(masses.Omega ?? 0).toFixed(4)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.07] bg-zinc-950/70 p-3">
                    <p className="font-mono text-[10px] uppercase text-zinc-500">Conflict K</p>
                    <p className="font-mono text-lg font-bold text-violet-300 tabular-nums mt-0.5">
                      {(fusion.conflict_factor_k ?? 0).toFixed(4)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Horizontal Modality Score Chart */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
                    Active Modality Scores vs. Thresholds
                  </p>
                  <span className="font-mono text-[10px] text-zinc-500 tabular-nums">
                    T-low={tLow.toFixed(2)} · T-high={tHigh.toFixed(2)}
                  </span>
                </div>
                <div
                  className="studio-card-soft rounded-2xl p-4"
                  style={{ height: `${Math.max(180, barLabels.length * 42 + 46)}px` }}
                >
                  <Bar
                    data={horizChartData}
                    options={horizChartOptions}
                    plugins={[thresholdLinesPlugin]}
                  />
                </div>
              </div>
            </div>

            {/* Collapsible Technical Flags & Raw Signals Accordion (collapsed by default) */}
            <div className="studio-card rounded-3xl overflow-hidden">
              <button
                onClick={() => setShowRawSignals((v) => !v)}
                className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-white/[0.02] transition-colors"
              >
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                    DIAGNOSTICS
                  </p>
                  <h3 className="text-sm font-bold text-zinc-100 mt-0.5">
                    Technical Flags &amp; Raw Signals
                  </h3>
                </div>
                {showRawSignals ? (
                  <ChevronUp className="w-4 h-4 text-zinc-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-zinc-400" />
                )}
              </button>

              {showRawSignals && (
                <div className="px-6 pb-6 pt-2 border-t border-white/[0.07] space-y-4">
                  <pre className="rounded-2xl border border-white/[0.07] bg-[#09090b] p-4 font-mono text-[11px] text-zinc-300 overflow-x-auto max-h-96 tabular-nums">
                    {JSON.stringify(
                      {
                        file_name: result.file_name,
                        media_type: result.media_type,
                        file_size_kb: result.file_size_kb,
                        processing_time_ms: result.processing_time_ms,
                        image_analysis: result.image_analysis,
                        video_analysis: result.video_analysis,
                        audio_analysis: result.audio_analysis,
                        cross_modal_syncnet: result.cross_modal_syncnet,
                        fusion_result: result.fusion_result,
                      },
                      null,
                      2
                    )}
                  </pre>
                </div>
              )}
            </div>
          </div>

          {/* Right 5 Cols Sticky: Findings Summary */}
          <div className="lg:col-span-5 lg:sticky lg:top-20">
            <ForensicSummaryCard analysisData={result} />
          </div>
        </div>
      )}
    </div>
  );
}
