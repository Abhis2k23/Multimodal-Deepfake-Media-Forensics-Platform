import React, { useState, useEffect } from 'react';
import {
  Scale,
  Clock,
  AlertTriangle,
  FileText,
  Check,
  X,
  Search,
  RefreshCw,
  Download,
  Percent,
  ArrowRight,
} from 'lucide-react';
import axios from 'axios';

export default function TriageQueue({ triageStats, fetchStats }) {
  const [pendingItems, setPendingItems] = useState([]);
  const [allItems, setAllItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Slide-over inspection drawer state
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

  const openDrawer = (item) => {
    setSelectedItem(item);
    setNotes(item.analyst_notes || '');
  };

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
    const header = [
      'item_id',
      'file_name',
      'media_type',
      'risk_score',
      'status',
      'analyst_notes',
      'created_at',
      'reviewed_at',
    ];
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
      item.media_type?.toLowerCase().includes(q) ||
      item.status?.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  // Flatten nested modality breakdown into clean bar items for the drawer
  const flattenBreakdown = (obj, prefix = '') => {
    if (!obj || typeof obj !== 'object') return [];
    const out = [];
    Object.entries(obj).forEach(([k, v]) => {
      if (v && typeof v === 'object') {
        out.push(...flattenBreakdown(v, `${k}.`));
      } else if (typeof v === 'number') {
        out.push({ label: `${prefix}${k}`, value: Math.min(Math.max(v, 0), 1) });
      }
    });
    return out;
  };

  const statusPill = (st) => {
    if (st === 'APPROVED') return 'badge-authentic';
    if (st === 'REJECTED') return 'badge-deepfake';
    return 'badge-borderline';
  };

  const drawerBars = selectedItem ? flattenBreakdown(selectedItem.modality_breakdown) : [];

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header Banner */}
      <div className="studio-card rounded-3xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-400">
            ● HUMAN-IN-THE-LOOP TRIAGE
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-100">
            Analyst Review Queue
          </h1>
          <p className="text-sm text-zinc-400">
            Inspect borderline uncertainty cases (0.30 ≤ Risk ≤ 0.70), attach notes, and record auditable verdicts.
          </p>
        </div>

        <div className="flex items-center space-x-2.5 self-start md:self-auto">
          <button
            onClick={exportCsv}
            disabled={allItems.length === 0}
            className="rounded-full border border-white/[0.12] bg-zinc-900 hover:bg-zinc-800 px-4 py-2 text-xs font-semibold text-zinc-200 inline-flex items-center space-x-1.5 transition-colors disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={loadQueueData}
            className="rounded-full bg-white px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-zinc-200 inline-flex items-center space-x-1.5 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="studio-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
              Total Requests
            </span>
            <FileText className="w-4 h-4 text-zinc-400" />
          </div>
          <p className="font-mono text-3xl font-bold text-zinc-100 tabular-nums mt-2">
            {triageStats?.total_triage_requests ?? 0}
          </p>
        </div>

        <div className="studio-card rounded-2xl p-5 glow-amber">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-400">
              Pending Review
            </span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <p className="font-mono text-3xl font-bold text-amber-300 tabular-nums mt-2">
            {triageStats?.pending_review ?? 0}
          </p>
        </div>

        <div className="studio-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-rose-400">
              High-Risk Pending
            </span>
            <AlertTriangle className="w-4 h-4 text-rose-400" />
          </div>
          <p className="font-mono text-3xl font-bold text-rose-300 tabular-nums mt-2">
            {triageStats?.high_risk_pending ?? 0}
          </p>
        </div>

        <div className="studio-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-400">
              Resolution Rate
            </span>
            <Percent className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="font-mono text-3xl font-bold text-emerald-300 tabular-nums mt-2">
            {triageStats?.resolution_rate ?? 100}%
          </p>
        </div>
      </div>

      {/* Pending Action Cards */}
      {pendingItems.length > 0 && (
        <div className="space-y-3">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-400">
            AWAITING VERDICT ({pendingItems.length})
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {pendingItems.map((item) => (
              <button
                key={item.item_id}
                onClick={() => openDrawer(item)}
                className="studio-card rounded-2xl p-5 text-left hover:border-amber-500/45 transition-all group space-y-4"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold px-2.5 py-0.5 rounded-full badge-borderline">
                    {item.item_id}
                  </span>
                  <span className="font-mono text-[10px] text-zinc-500 tabular-nums">
                    {item.created_at?.split('T')[0]}
                  </span>
                </div>
                <div>
                  <p className="text-sm font-bold text-zinc-100 truncate">
                    {item.file_name}
                  </p>
                  <p className="font-mono text-[10px] uppercase text-zinc-500 mt-0.5">
                    {item.media_type}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-white/[0.07]">
                  <span className="font-mono text-xl font-bold text-amber-300 tabular-nums">
                    {(item.risk_score * 100).toFixed(1)}%
                  </span>
                  <span className="text-xs font-semibold text-zinc-300 group-hover:text-white inline-flex items-center space-x-1">
                    <span>Inspect</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filter Bar + Audit History Table */}
      <div className="studio-card rounded-3xl overflow-hidden">
        <div className="p-5 border-b border-white/[0.07] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center space-x-2">
            <Scale className="w-4 h-4 text-violet-400" />
            <h2 className="text-base font-bold text-zinc-100">
              Audit History
            </h2>
            <span className="font-mono text-xs text-zinc-500 tabular-nums">
              ({filteredHistory.length})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center rounded-full border border-white/[0.08] bg-zinc-900/90 p-1 space-x-0.5">
              {['ALL', 'PENDING', 'APPROVED', 'REJECTED'].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-full font-mono text-[10px] font-semibold transition-all ${
                    statusFilter === st
                      ? 'bg-white text-zinc-950'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3.5 top-2.5" />
              <input
                type="text"
                placeholder="Search ID, file, type..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-full border border-white/[0.1] bg-zinc-950/80 pl-9 pr-4 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-violet-500/60"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-950/60 text-zinc-500 font-mono text-[10px] uppercase tracking-wider border-b border-white/[0.07]">
              <tr>
                <th className="px-5 py-3.5">Case ID</th>
                <th className="px-5 py-3.5">File Name</th>
                <th className="px-5 py-3.5">Media</th>
                <th className="px-5 py-3.5">Risk</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Timestamp</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {filteredHistory.map((item) => (
                <tr
                  key={item.item_id}
                  onClick={() => openDrawer(item)}
                  className="hover:bg-white/[0.03] cursor-pointer transition-colors"
                >
                  <td className="px-5 py-3.5 font-mono text-zinc-300 font-medium whitespace-nowrap">
                    {item.item_id}
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-zinc-100 max-w-xs truncate">
                    {item.file_name}
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded-full border border-white/[0.1] bg-zinc-900 text-zinc-300">
                      {item.media_type}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 font-mono font-bold text-zinc-100 tabular-nums">
                    {(item.risk_score * 100).toFixed(1)}%
                  </td>
                  <td className="px-5 py-3.5">
                    <span className={`font-mono text-[10px] font-bold px-2.5 py-0.5 rounded-full ${statusPill(item.status)}`}>
                      {item.status}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 font-mono text-[11px] text-zinc-500 tabular-nums whitespace-nowrap">
                    {item.created_at?.replace('T', ' ').slice(0, 16)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <span className="text-xs font-semibold text-violet-300 hover:text-violet-200">
                      Inspect →
                    </span>
                  </td>
                </tr>
              ))}
              {filteredHistory.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-zinc-500">
                    No triage records match your current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Right Slide-Over Inspection Drawer */}
      {selectedItem && (
        <div
          onClick={() => setSelectedItem(null)}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex justify-end"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-[#0c0c10] border-l border-white/[0.08] flex flex-col justify-between shadow-2xl animate-slideInRight overflow-y-auto"
          >
            <div className="p-6 space-y-6">
              {/* Drawer Header */}
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/[0.08]">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <span className="font-mono text-xs font-bold text-zinc-100">
                      {selectedItem.item_id}
                    </span>
                    <span className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-full ${statusPill(selectedItem.status)}`}>
                      {selectedItem.status}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-zinc-200 break-all">
                    {selectedItem.file_name}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedItem(null)}
                  className="p-2 rounded-full border border-white/[0.1] bg-zinc-900 text-zinc-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Risk & Metadata */}
              <div className="grid grid-cols-2 gap-3">
                <div className="studio-card-soft rounded-2xl p-4">
                  <p className="font-mono text-[10px] uppercase text-zinc-500">Risk Score</p>
                  <p className="font-mono text-2xl font-bold text-amber-300 tabular-nums mt-1">
                    {(selectedItem.risk_score * 100).toFixed(1)}%
                  </p>
                </div>
                <div className="studio-card-soft rounded-2xl p-4">
                  <p className="font-mono text-[10px] uppercase text-zinc-500">Media Type</p>
                  <p className="font-mono text-lg font-bold text-zinc-100 uppercase mt-1.5">
                    {selectedItem.media_type}
                  </p>
                </div>
              </div>

              {/* Modality Breakdown Bars */}
              {drawerBars.length > 0 && (
                <div className="space-y-3">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
                    Modality Breakdown
                  </p>
                  <div className="space-y-3">
                    {drawerBars.map((b) => {
                      const pct = Math.round(b.value * 100);
                      const col =
                        pct >= 70
                          ? 'bg-rose-500'
                          : pct >= 30
                          ? 'bg-amber-400'
                          : 'bg-emerald-400';
                      return (
                        <div key={b.label} className="space-y-1">
                          <div className="flex justify-between font-mono text-[11px]">
                            <span className="text-zinc-400">{b.label}</span>
                            <span className="text-zinc-100 font-bold tabular-nums">
                              {b.value.toFixed(4)}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden">
                            <div style={{ width: `${pct}%` }} className={`h-full rounded-full ${col}`} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Notes */}
              <div className="space-y-2">
                <label className="block font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
                  Analyst Notes
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Document visual/spectral observations and verdict justification..."
                  className="w-full h-28 rounded-2xl border border-white/[0.1] bg-zinc-950/90 p-3.5 text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-violet-500/60"
                />
              </div>

              {selectedItem.reviewed_at && (
                <p className="font-mono text-[10px] text-zinc-500">
                  Last reviewed: {selectedItem.reviewed_at.replace('T', ' ').slice(0, 19)}
                </p>
              )}
            </div>

            {/* Footer Action Pills */}
            <div className="p-6 border-t border-white/[0.08] bg-[#09090b]/80 grid grid-cols-2 gap-3">
              <button
                onClick={() => handleReviewAction('APPROVE')}
                disabled={isSubmitting}
                className="rounded-full py-2.5 px-4 text-xs font-bold badge-authentic hover:brightness-110 inline-flex items-center justify-center space-x-1.5 transition-all disabled:opacity-40"
              >
                <Check className="w-4 h-4" />
                <span>APPROVE</span>
              </button>
              <button
                onClick={() => handleReviewAction('REJECT')}
                disabled={isSubmitting}
                className="rounded-full py-2.5 px-4 text-xs font-bold badge-deepfake hover:brightness-110 inline-flex items-center justify-center space-x-1.5 transition-all disabled:opacity-40"
              >
                <X className="w-4 h-4" />
                <span>REJECT</span>
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
