import React, { useState, useEffect } from 'react';
import {
  Scale,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  FileText,
  Check,
  X,
  Search,
  RefreshCw,
  Download,
  TrendingUp,
  Percent,
} from 'lucide-react';
import axios from 'axios';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

export default function TriageQueue({ triageStats, fetchStats }) {
  const [pendingItems, setPendingItems] = useState([]);
  const [allItems, setAllItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Review Drawer state
  const [selectedItem, setSelectedItem] = useState(null);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadQueueData = async () => {
    setLoading(true);
    try {
      const [pendingRes, allRes] = await Promise.all([
        axios.get('http://localhost:8000/api/v1/triage/queue'),
        axios.get('http://localhost:8000/api/v1/triage/all'),
      ]);
      setPendingItems(pendingRes.data.items || []);
      setAllItems(allRes.data.items || []);
      if (fetchStats) fetchStats();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueueData();
  }, []);

  const handleReviewAction = async (action) => {
    if (!selectedItem) return;
    setIsSubmitting(true);
    try {
      await axios.post('http://localhost:8000/api/v1/triage/review', {
        item_id: selectedItem.item_id,
        action: action,
        notes: notes,
      });

      setSelectedItem(null);
      setNotes('');
      await loadQueueData();
    } catch (err) {
      console.error(err);
      alert('Failed to submit verdict.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const exportCsv = () => {
    const header = ['item_id', 'file_name', 'media_type', 'risk_score', 'status', 'analyst_notes', 'created_at', 'reviewed_at'];
    const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = allItems.map((it) => header.map((k) => escape(it[k])).join(','));
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `triage_audit_history_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredHistory = allItems.filter((item) => {
    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    const q = searchQuery.toLowerCase();
    const matchesQuery =
      item.file_name?.toLowerCase().includes(q) ||
      item.item_id?.toLowerCase().includes(q) ||
      item.status?.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const mediaBreakdown = triageStats?.media_type_breakdown || { image: 0, video: 0, audio: 0 };
  const barData = {
    labels: ['Image', 'Video', 'Audio'],
    datasets: [
      {
        label: 'Queued Cases',
        data: [mediaBreakdown.image || 0, mediaBreakdown.video || 0, mediaBreakdown.audio || 0],
        backgroundColor: [
          'rgba(34, 211, 238, 0.7)',
          'rgba(251, 191, 36, 0.7)',
          'rgba(52, 211, 153, 0.7)',
        ],
        borderRadius: 8,
      },
    ],
  };

  const barOptions = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      x: { ticks: { color: '#cbd5e1' }, grid: { display: false } },
      y: {
        beginAtZero: true,
        ticks: { color: '#64748b', stepSize: 1 },
        grid: { color: 'rgba(148, 163, 184, 0.12)' },
      },
    },
    plugins: { legend: { display: false } },
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header Banner */}
      <div className="glass-panel rounded-2xl p-6 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-100 flex items-center space-x-3">
              <Scale className="w-7 h-7 text-amber-400" />
              <span>
                Human-in-the-Loop <span className="gradient-text-cyan">Triage Queue</span>
              </span>
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Active analyst workstation for borderline uncertainty cases (0.30 ≤ Risk ≤ 0.70).
            </p>
          </div>

          <div className="flex items-center space-x-2 self-start md:self-auto">
            <button
              onClick={exportCsv}
              disabled={allItems.length === 0}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 text-xs font-semibold flex items-center space-x-2 transition-all disabled:opacity-40"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={loadQueueData}
              className="px-4 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/40 text-xs font-semibold flex items-center space-x-2 transition-all"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* Primary Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card rounded-2xl p-5 border border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Total Requests
            </span>
            <FileText className="w-5 h-5 text-cyan-400" />
          </div>
          <p className="text-3xl font-extrabold text-slate-100 tabular-nums mt-2">
            {triageStats?.total_triage_requests || 0}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-slate-800 glow-amber">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
              Pending Review
            </span>
            <Clock className="w-5 h-5 text-amber-400" />
          </div>
          <p className="text-3xl font-extrabold text-amber-300 tabular-nums mt-2">
            {triageStats?.pending_review || 0}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              Approved Authentic
            </span>
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          </div>
          <p className="text-3xl font-extrabold text-emerald-300 tabular-nums mt-2">
            {triageStats?.approved_authentic || 0}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-400">
              Rejected Deepfake
            </span>
            <XCircle className="w-5 h-5 text-rose-400" />
          </div>
          <p className="text-3xl font-extrabold text-rose-300 tabular-nums mt-2">
            {triageStats?.rejected_deepfake || 0}
          </p>
        </div>
      </div>

      {/* Extended Operational Metrics + Breakdown Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="glass-panel rounded-2xl p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase font-bold text-slate-400">Resolution Rate</span>
              <Percent className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-3xl font-extrabold text-emerald-300 tabular-nums mt-2">
              {triageStats?.resolution_rate ?? 100}%
            </p>
            <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden mt-3">
              <div
                style={{ width: `${triageStats?.resolution_rate ?? 100}%` }}
                className="h-full bg-emerald-400"
              />
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase font-bold text-slate-400">Avg Queue Risk</span>
              <TrendingUp className="w-4 h-4 text-cyan-400" />
            </div>
            <p className="text-3xl font-extrabold text-cyan-300 tabular-nums mt-2">
              {((triageStats?.avg_risk_score ?? 0) * 100).toFixed(1)}%
            </p>
            <p className="text-[11px] text-slate-500 mt-2">Mean across all logged cases</p>
          </div>

          <div className="glass-panel rounded-2xl p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase font-bold text-slate-400">High-Risk Pending</span>
              <AlertTriangle className="w-4 h-4 text-rose-400" />
            </div>
            <p className="text-3xl font-extrabold text-rose-300 tabular-nums mt-2">
              {triageStats?.high_risk_pending ?? 0}
            </p>
            <p className="text-[11px] text-slate-500 mt-2">Pending cases with risk ≥ 50%</p>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">
            Cases by Media Type
          </h3>
          <div className="h-32">
            <Bar data={barData} options={barOptions} />
          </div>
        </div>
      </div>

      {/* Pending Items Grid */}
      <div className="space-y-4">
        <h3 className="text-lg font-bold text-slate-200 flex items-center space-x-2">
          <AlertTriangle className="w-5 h-5 text-amber-400" />
          <span>Pending Analyst Verification ({pendingItems.length})</span>
        </h3>

        {pendingItems.length === 0 ? (
          <div className="glass-panel rounded-2xl p-10 text-center space-y-3 border border-slate-800">
            <CheckCircle2 className="w-11 h-11 text-emerald-400 mx-auto opacity-80" />
            <h4 className="text-lg font-bold text-slate-200">All Triage Queues Clear!</h4>
            <p className="text-xs text-slate-400">
              There are currently no pending borderline uncertainty cases awaiting human analyst review.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {pendingItems.map((item) => (
              <div
                key={item.item_id}
                className="glass-panel rounded-2xl p-6 border border-slate-800 hover:border-amber-500/40 transition-colors space-y-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-amber-950/80 text-amber-300 border border-amber-800/60 font-mono">
                    {item.item_id}
                  </span>
                  <span className="text-xs text-slate-400">
                    {item.created_at?.split('T')[0]}
                  </span>
                </div>

                <div>
                  <h4 className="text-base font-bold text-slate-100 truncate">
                    {item.file_name}
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Type:{' '}
                    <span className="text-slate-200 uppercase font-semibold">
                      {item.media_type}
                    </span>
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                  <div>
                    <p className="text-[10px] text-slate-400 font-semibold uppercase">
                      Risk Score
                    </p>
                    <p className="text-2xl font-extrabold text-amber-400 tabular-nums">
                      {(item.risk_score * 100).toFixed(1)}%
                    </p>
                  </div>

                  <button
                    onClick={() => {
                      setSelectedItem(item);
                      setNotes('');
                    }}
                    className="px-5 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-bold transition-all"
                  >
                    Submit Analyst Verdict →
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Review Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-panel rounded-2xl p-6 max-w-lg w-full border border-slate-700 space-y-6 shadow-2xl animate-scaleUp">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="text-lg font-bold text-slate-100">
                Review Case Verdict: {selectedItem.item_id}
              </h3>
              <button
                onClick={() => setSelectedItem(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <p>
                <span className="text-slate-400">File Name:</span>{' '}
                <strong className="text-white">{selectedItem.file_name}</strong>
              </p>
              <p>
                <span className="text-slate-400">Risk Score:</span>{' '}
                <strong className="text-amber-400 tabular-nums">
                  {(selectedItem.risk_score * 100).toFixed(1)}%
                </strong>
              </p>
              <p>
                <span className="text-slate-400">Media Type:</span>{' '}
                <strong className="text-slate-200 uppercase">
                  {selectedItem.media_type}
                </strong>
              </p>

              {selectedItem.modality_breakdown && (
                <div>
                  <span className="block text-xs font-semibold text-slate-300 mb-1">
                    Modality Breakdown
                  </span>
                  <pre className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-[11px] text-cyan-300 overflow-x-auto">
                    {JSON.stringify(selectedItem.modality_breakdown, null, 2)}
                  </pre>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Analyst Notes &amp; Justification
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Enter detailed notes regarding spatial/spectral inspection..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-xs text-slate-200 focus:outline-none focus:border-cyan-500 h-24"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2">
              <button
                onClick={() => handleReviewAction('APPROVE')}
                disabled={isSubmitting}
                className="py-3 px-4 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-bold text-sm flex items-center justify-center space-x-2 transition-all disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                <span>Approve Authentic</span>
              </button>

              <button
                onClick={() => handleReviewAction('REJECT')}
                disabled={isSubmitting}
                className="py-3 px-4 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 font-bold text-sm flex items-center justify-center space-x-2 transition-all disabled:opacity-50"
              >
                <X className="w-4 h-4" />
                <span>Reject Deepfake</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Audit History Table */}
      <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <h3 className="text-lg font-bold text-slate-200">
            Complete Triage Audit History ({filteredHistory.length})
          </h3>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center bg-slate-900/90 border border-slate-800 rounded-xl p-1 space-x-1">
              {['ALL', 'PENDING', 'APPROVED', 'REJECTED'].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                    statusFilter === st
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search file or ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-900/80 text-slate-400 uppercase font-semibold border-b border-slate-800">
              <tr>
                <th className="p-3">ID</th>
                <th className="p-3">File Name</th>
                <th className="p-3">Type</th>
                <th className="p-3">Risk Score</th>
                <th className="p-3">Status</th>
                <th className="p-3">Analyst Notes</th>
                <th className="p-3">Submitted</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {filteredHistory.map((item) => (
                <tr key={item.item_id} className="hover:bg-slate-900/40">
                  <td className="p-3 font-mono text-slate-400">{item.item_id}</td>
                  <td className="p-3 font-semibold text-slate-200 max-w-xs truncate">
                    {item.file_name}
                  </td>
                  <td className="p-3 uppercase text-slate-400">
                    {item.media_type}
                  </td>
                  <td className="p-3 font-bold text-cyan-400 tabular-nums">
                    {(item.risk_score * 100).toFixed(1)}%
                  </td>
                  <td className="p-3">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        item.status === 'APPROVED'
                          ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                          : item.status === 'REJECTED'
                          ? 'bg-rose-950 text-rose-400 border border-rose-800'
                          : 'bg-amber-950 text-amber-400 border border-amber-800'
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="p-3 text-slate-400 max-w-xs truncate">
                    {item.analyst_notes || '—'}
                  </td>
                  <td className="p-3 text-slate-500">
                    {item.created_at?.split('T')[0]}
                  </td>
                </tr>
              ))}
              {filteredHistory.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500">
                    No matching triage records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
