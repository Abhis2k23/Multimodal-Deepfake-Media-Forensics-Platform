import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Activity, RefreshCw, Sliders, AlertTriangle, Target } from 'lucide-react';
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

  // 1. Classic ROC Curve (TPR vs FPR)
  const sortedByFpr = [...rocPoints].sort((a, b) => a.fpr - b.fpr || a.tpr - b.tpr);
  const rocCurveData = {
    datasets: [
      {
        label: `ROC Curve (AUC = ${metrics ? metrics.auc_score.toFixed(4) : '—'})`,
        data: sortedByFpr.map((p) => ({ x: p.fpr, y: p.tpr })),
        borderColor: '#22d3ee',
        backgroundColor: 'rgba(34, 211, 238, 0.16)',
        borderWidth: 2.5,
        pointRadius: 0,
        fill: true,
        tension: 0.15,
      },
      {
        label: 'Random Chance',
        data: [
          { x: 0, y: 0 },
          { x: 1, y: 1 },
        ],
        borderColor: 'rgba(148, 163, 184, 0.5)',
        borderDash: [6, 6],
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
        ticks: { color: '#94a3b8' },
        grid: { color: 'rgba(148, 163, 184, 0.12)' },
        title: { display: true, text: 'False Positive Rate (FPR)', color: '#cbd5e1' },
      },
      y: {
        min: 0,
        max: 1.02,
        ticks: { color: '#94a3b8' },
        grid: { color: 'rgba(148, 163, 184, 0.12)' },
        title: { display: true, text: 'True Positive Rate (TPR)', color: '#cbd5e1' },
      },
    },
    plugins: {
      legend: { labels: { color: '#cbd5e1', font: { size: 11 } } },
    },
  };

  // 2. Threshold Sweep (TPR / FPR / FNR vs Threshold)
  const sweepData = {
    labels: rocPoints.map((p) => p.threshold.toFixed(2)),
    datasets: [
      {
        label: 'TPR (Sensitivity)',
        data: rocPoints.map((p) => p.tpr),
        borderColor: '#22d3ee',
        backgroundColor: 'rgba(34, 211, 238, 0.08)',
        borderWidth: 2,
        pointRadius: 0,
        fill: true,
        tension: 0.25,
      },
      {
        label: 'FPR',
        data: rocPoints.map((p) => p.fpr),
        borderColor: '#fb7185',
        borderWidth: 2,
        pointRadius: 0,
        tension: 0.25,
      },
      {
        label: 'FNR',
        data: rocPoints.map((p) => p.fnr),
        borderColor: '#fbbf24',
        borderWidth: 2,
        pointRadius: 0,
        tension: 0.25,
      },
    ],
  };

  const sweepOptions = {
    responsive: true,
    scales: {
      x: {
        ticks: { color: '#94a3b8', maxTicksLimit: 11 },
        grid: { color: 'rgba(148, 163, 184, 0.12)' },
        title: { display: true, text: 'Decision Threshold', color: '#cbd5e1' },
      },
      y: {
        min: 0,
        max: 1.02,
        ticks: { color: '#94a3b8' },
        grid: { color: 'rgba(148, 163, 184, 0.12)' },
        title: { display: true, text: 'Rate', color: '#cbd5e1' },
      },
    },
    plugins: {
      legend: { labels: { color: '#cbd5e1', font: { size: 11 } } },
    },
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="glass-panel rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-100 flex items-center space-x-3">
            <Activity className="w-7 h-7 text-cyan-400" />
            <span>
              Empirical ROC <span className="gradient-text-cyan">Calibration</span>
            </span>
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Inspect ROC curves, Youden&apos;s J optimal cutpoint, and dynamic triage thresholds (T-low &amp; T-high).
          </p>
        </div>

        <button
          onClick={fetchMetrics}
          className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 text-xs font-semibold flex items-center space-x-2 self-start md:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Metrics</span>
        </button>
      </div>

      {/* Synthetic Fallback Warning Banner */}
      {metrics?.is_synthetic_fallback && (
        <div className="p-4 rounded-2xl bg-amber-950/50 border border-amber-700/60 flex items-start space-x-3 text-xs text-amber-200">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Synthetic Fallback Active</p>
            <p className="text-amber-200/80 mt-0.5">
              No JPG/PNG files were found in <code>dataset/validation/real</code> or <code>fake</code>, so metrics below come from synthetic Beta(1.5, 6) / Beta(6, 1.5) score distributions (100 samples each).
            </p>
          </div>
        </div>
      )}

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="glass-card rounded-2xl p-4 border border-slate-800 glow-cyan">
          <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
            AUC-ROC
          </p>
          <p className="text-2xl font-extrabold text-slate-100 tabular-nums mt-1.5">
            {metrics ? metrics.auc_score.toFixed(4) : '—'}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 border border-slate-800">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
            T-Low
          </p>
          <p className="text-2xl font-extrabold text-emerald-300 tabular-nums mt-1.5">
            {metrics ? metrics.t_low : '—'}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">
            FPR: {metrics ? metrics.achieved_fpr_low : '—'}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 border border-slate-800">
          <p className="text-[10px] font-bold uppercase tracking-wider text-rose-400">
            T-High
          </p>
          <p className="text-2xl font-extrabold text-rose-300 tabular-nums mt-1.5">
            {metrics ? metrics.t_high : '—'}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">
            FNR: {metrics ? metrics.achieved_fnr_high : '—'}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 border border-slate-800">
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
            Band Width
          </p>
          <p className="text-2xl font-extrabold text-amber-300 tabular-nums mt-1.5">
            {metrics?.triage_band_width ?? '—'}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">T-high − T-low</p>
        </div>

        <div className="glass-card rounded-2xl p-4 border border-slate-800">
          <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-400 flex items-center space-x-1">
            <Target className="w-3 h-3" />
            <span>Youden&apos;s J</span>
          </p>
          <p className="text-2xl font-extrabold text-indigo-300 tabular-nums mt-1.5">
            {metrics?.youden_j ?? '—'}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">
            @ thr {metrics?.youden_optimal_threshold ?? '—'}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 border border-slate-800">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Samples
          </p>
          <p className="text-xl font-extrabold text-slate-100 tabular-nums mt-1.5">
            {metrics
              ? `${metrics.total_real_samples}/${metrics.total_fake_samples}`
              : '—'}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">Real / Fake</p>
        </div>
      </div>

      {/* Dual Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-panel rounded-2xl p-6">
          <h3 className="text-sm font-bold text-slate-200 mb-4">
            Receiver Operating Characteristic (TPR vs FPR)
          </h3>
          <Line data={rocCurveData} options={rocCurveOptions} />
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <h3 className="text-sm font-bold text-slate-200 mb-4">
            Threshold Sweep (TPR / FPR / FNR)
          </h3>
          <Line data={sweepData} options={sweepOptions} />
        </div>
      </div>

      {/* Controls */}
      <div className="glass-panel rounded-2xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1 text-xs">
            <div>
              <label className="block text-slate-400 font-semibold mb-1">
                Sample Limit (per class)
              </label>
              <input
                type="number"
                min="5"
                max="500"
                value={sampleLimit}
                onChange={(e) => setSampleLimit(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-slate-200 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-semibold mb-1">
                Target FPR
              </label>
              <input
                type="number"
                step="0.005"
                min="0.001"
                max="0.5"
                value={targetFpr}
                onChange={(e) => setTargetFpr(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-slate-200 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-semibold mb-1">
                Target FNR
              </label>
              <input
                type="number"
                step="0.005"
                min="0.001"
                max="0.5"
                value={targetFnr}
                onChange={(e) => setTargetFnr(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-slate-200 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          <button
            onClick={handleRecalibrate}
            disabled={recalibrating}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500/25 to-indigo-500/25 hover:from-cyan-500/35 hover:to-indigo-500/35 border border-cyan-500/40 text-cyan-200 font-bold text-xs flex items-center justify-center space-x-2 disabled:opacity-50"
          >
            <Sliders className="w-4 h-4" />
            <span>{recalibrating ? 'Recalibrating...' : 'Trigger Recalibration'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
