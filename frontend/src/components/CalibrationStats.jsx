import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Activity, RefreshCw, AlertTriangle, Target, Loader2 } from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Line } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler
);

export default function CalibrationStats() {
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sampleLimit, setSampleLimit] = useState(50);
  const [targetFpr, setTargetFpr] = useState(0.01);
  const [targetFnr, setTargetFnr] = useState(0.01);
  const [recalibrating, setRecalibrating] = useState(false);

  const fetchMetrics = async () => {
    setLoading(true);
    try {
      const res = await axios.get('http://localhost:8000/api/v1/calibration/roc');
      setMetrics(res.data.calibration_metrics);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
  }, []);

  const handleRecalibrate = async () => {
    setRecalibrating(true);
    try {
      const res = await axios.post(
        'http://localhost:8000/api/v1/calibration/recalibrate',
        {
          sample_limit: Number(sampleLimit),
          target_fpr: Number(targetFpr),
          target_fnr: Number(targetFnr),
        }
      );
      setMetrics(res.data.metrics);
    } catch (err) {
      console.error(err);
      alert('Failed to recalibrate ROC thresholds.');
    } finally {
      setRecalibrating(false);
    }
  };

  const rocPoints = metrics?.roc_curve || [];
  const sortedByFpr = [...rocPoints].sort((a, b) => a.fpr - b.fpr || a.tpr - b.tpr);

  const rocCurveData = {
    datasets: [
      {
        label: `ROC Curve (AUC ${metrics ? metrics.auc_score.toFixed(4) : '—'})`,
        data: sortedByFpr.map((p) => ({ x: p.fpr, y: p.tpr })),
        borderColor: '#a78bfa',
        backgroundColor: 'rgba(124, 58, 237, 0.16)',
        borderWidth: 2.5,
        pointRadius: 0,
        fill: true,
        tension: 0.12,
      },
      {
        label: 'Random Baseline',
        data: [
          { x: 0, y: 0 },
          { x: 1, y: 1 },
        ],
        borderColor: 'rgba(255, 255, 255, 0.22)',
        borderDash: [5, 5],
        borderWidth: 1.5,
        pointRadius: 0,
        fill: false,
      },
    ],
  };

  const rocCurveOptions = {
    responsive: true,
    scales: {
      x: {
        type: 'linear',
        min: 0,
        max: 1,
        ticks: { color: '#71717a', font: { family: 'JetBrains Mono', size: 10 } },
        grid: { color: 'rgba(255, 255, 255, 0.06)' },
        title: { display: true, text: 'False Positive Rate (FPR)', color: '#a1a1aa', font: { size: 11 } },
      },
      y: {
        min: 0,
        max: 1.02,
        ticks: { color: '#71717a', font: { family: 'JetBrains Mono', size: 10 } },
        grid: { color: 'rgba(255, 255, 255, 0.06)' },
        title: { display: true, text: 'True Positive Rate (TPR)', color: '#a1a1aa', font: { size: 11 } },
      },
    },
    plugins: {
      legend: { labels: { color: '#d4d4d8', font: { size: 11 }, usePointStyle: true } },
      tooltip: {
        backgroundColor: '#18181b',
        borderColor: 'rgba(255,255,255,0.12)',
        borderWidth: 1,
      },
    },
  };

  const sweepData = {
    labels: rocPoints.map((p) => p.threshold.toFixed(2)),
    datasets: [
      {
        label: 'TPR',
        data: rocPoints.map((p) => p.tpr),
        borderColor: '#34d399',
        backgroundColor: 'rgba(16, 185, 129, 0.08)',
        borderWidth: 2,
        pointRadius: 0,
        fill: true,
        tension: 0.22,
      },
      {
        label: 'FPR',
        data: rocPoints.map((p) => p.fpr),
        borderColor: '#fb7185',
        borderWidth: 2,
        pointRadius: 0,
        tension: 0.22,
      },
      {
        label: 'FNR',
        data: rocPoints.map((p) => p.fnr),
        borderColor: '#fbbf24',
        borderWidth: 2,
        pointRadius: 0,
        tension: 0.22,
      },
    ],
  };

  const sweepOptions = {
    responsive: true,
    scales: {
      x: {
        ticks: { color: '#71717a', maxTicksLimit: 11, font: { family: 'JetBrains Mono', size: 10 } },
        grid: { color: 'rgba(255, 255, 255, 0.06)' },
        title: { display: true, text: 'Decision Threshold', color: '#a1a1aa', font: { size: 11 } },
      },
      y: {
        min: 0,
        max: 1.02,
        ticks: { color: '#71717a', font: { family: 'JetBrains Mono', size: 10 } },
        grid: { color: 'rgba(255, 255, 255, 0.06)' },
        title: { display: true, text: 'Rate', color: '#a1a1aa', font: { size: 11 } },
      },
    },
    plugins: {
      legend: { labels: { color: '#d4d4d8', font: { size: 11 }, usePointStyle: true } },
      tooltip: {
        backgroundColor: '#18181b',
        borderColor: 'rgba(255,255,255,0.12)',
        borderWidth: 1,
      },
    },
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="studio-card rounded-3xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-400">
            ● EMPIRICAL THRESHOLD CONTROL
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-100">
            ROC Calibration
          </h1>
          <p className="text-sm text-zinc-400">
            Evaluate false-positive / false-negative trade-offs and tune dual triage thresholds live.
          </p>
        </div>

        <button
          onClick={fetchMetrics}
          className="rounded-full border border-white/[0.12] bg-zinc-900 hover:bg-zinc-800 px-4 py-2 text-xs font-semibold text-zinc-200 inline-flex items-center space-x-1.5 self-start md:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Metrics</span>
        </button>
      </div>

      {/* Synthetic Fallback Warning */}
      {metrics?.is_synthetic_fallback && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 flex items-start space-x-3 text-xs text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Synthetic Fallback Active</p>
            <p className="text-amber-200/80 mt-0.5">
              No JPG/PNG files found in <code className="font-mono">dataset/validation/real</code> or{' '}
              <code className="font-mono">fake</code>. Metrics below use synthetic Beta distributions (100/100).
            </p>
          </div>
        </div>
      )}

      {/* Highlighted KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="studio-card rounded-2xl p-4 glow-violet">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-violet-400">
            AUC-ROC
          </p>
          <p className="font-mono text-2xl font-bold text-zinc-100 tabular-nums mt-1.5">
            {metrics ? metrics.auc_score.toFixed(4) : '—'}
          </p>
        </div>

        <div className="studio-card rounded-2xl p-4 border-emerald-500/25">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-400">
            T_low
          </p>
          <p className="font-mono text-2xl font-bold text-emerald-300 tabular-nums mt-1.5">
            {metrics ? metrics.t_low : '—'}
          </p>
          <p className="font-mono text-[10px] text-zinc-500 mt-0.5 tabular-nums">
            FPR {metrics ? metrics.achieved_fpr_low : '—'}
          </p>
        </div>

        <div className="studio-card rounded-2xl p-4 border-rose-500/25">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-rose-400">
            T_high
          </p>
          <p className="font-mono text-2xl font-bold text-rose-300 tabular-nums mt-1.5">
            {metrics ? metrics.t_high : '—'}
          </p>
          <p className="font-mono text-[10px] text-zinc-500 mt-0.5 tabular-nums">
            FNR {metrics ? metrics.achieved_fnr_high : '—'}
          </p>
        </div>

        <div className="studio-card rounded-2xl p-4">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-400">
            Band Width
          </p>
          <p className="font-mono text-2xl font-bold text-amber-300 tabular-nums mt-1.5">
            {metrics?.triage_band_width ?? '—'}
          </p>
          <p className="font-mono text-[10px] text-zinc-500 mt-0.5">T_high − T_low</p>
        </div>

        <div className="studio-card rounded-2xl p-4">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-sky-400 flex items-center space-x-1">
            <Target className="w-3 h-3" />
            <span>Youden&apos;s J</span>
          </p>
          <p className="font-mono text-2xl font-bold text-sky-300 tabular-nums mt-1.5">
            {metrics?.youden_j ?? '—'}
          </p>
          <p className="font-mono text-[10px] text-zinc-500 mt-0.5 tabular-nums">
            @ {metrics?.youden_optimal_threshold ?? '—'}
          </p>
        </div>

        <div className="studio-card rounded-2xl p-4">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
            Samples
          </p>
          <p className="font-mono text-xl font-bold text-zinc-100 tabular-nums mt-2">
            {metrics ? `${metrics.total_real_samples}/${metrics.total_fake_samples}` : '—'}
          </p>
          <p className="font-mono text-[10px] text-zinc-500 mt-0.5">Real / Fake</p>
        </div>
      </div>

      {/* Sleek Recalibration Toolbar */}
      <div className="studio-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1">
            <div>
              <label className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400 mb-1.5">
                sample_limit
              </label>
              <input
                type="number"
                min="5"
                max="500"
                value={sampleLimit}
                onChange={(e) => setSampleLimit(e.target.value)}
                className="w-full rounded-xl border border-white/[0.1] bg-[#09090b] px-3.5 py-2 font-mono text-xs text-zinc-100 tabular-nums focus:outline-none focus:border-violet-500/60"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400 mb-1.5">
                target_fpr
              </label>
              <input
                type="number"
                step="0.005"
                min="0.001"
                max="0.5"
                value={targetFpr}
                onChange={(e) => setTargetFpr(e.target.value)}
                className="w-full rounded-xl border border-white/[0.1] bg-[#09090b] px-3.5 py-2 font-mono text-xs text-zinc-100 tabular-nums focus:outline-none focus:border-violet-500/60"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400 mb-1.5">
                target_fnr
              </label>
              <input
                type="number"
                step="0.005"
                min="0.001"
                max="0.5"
                value={targetFnr}
                onChange={(e) => setTargetFnr(e.target.value)}
                className="w-full rounded-xl border border-white/[0.1] bg-[#09090b] px-3.5 py-2 font-mono text-xs text-zinc-100 tabular-nums focus:outline-none focus:border-violet-500/60"
              />
            </div>
          </div>

          <button
            onClick={handleRecalibrate}
            disabled={recalibrating}
            className="rounded-full bg-white px-6 py-2.5 text-sm font-bold text-zinc-950 hover:bg-zinc-200 transition-colors inline-flex items-center justify-center space-x-2 disabled:opacity-50 shrink-0"
          >
            {recalibrating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Activity className="w-4 h-4" />
            )}
            <span>{recalibrating ? 'Recalibrating...' : 'Recalibrate Thresholds'}</span>
          </button>
        </div>
      </div>

      {/* Dual Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="studio-card rounded-3xl p-6 space-y-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-violet-400">
              RECEIVER OPERATING CHARACTERISTIC
            </p>
            <h2 className="text-base font-bold text-zinc-100 mt-0.5">
              TPR vs. FPR Curve
            </h2>
          </div>
          <div className="rounded-2xl border border-white/[0.06] bg-[#141419] p-4">
            <Line data={rocCurveData} options={rocCurveOptions} />
          </div>
        </div>

        <div className="studio-card rounded-3xl p-6 space-y-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-400">
              ERROR TRADE-OFF SWEEP
            </p>
            <h2 className="text-base font-bold text-zinc-100 mt-0.5">
              TPR / FPR / FNR Across Thresholds
            </h2>
          </div>
          <div className="rounded-2xl border border-white/[0.06] bg-[#141419] p-4">
            <Line data={sweepData} options={sweepOptions} />
          </div>
        </div>
      </div>
    </div>
  );
}
