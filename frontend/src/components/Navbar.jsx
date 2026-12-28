import React from 'react';
import {
  ShieldCheck,
  Terminal,
  Eye,
  Scale,
  Activity,
  Cpu,
} from 'lucide-react';

export default function Navbar({
  activeTab,
  setActiveTab,
  apiOnline,
  gpuAvailable,
  triageStats,
}) {
  const navItems = [
    { id: 'console', label: 'Live Console', icon: Terminal },
    { id: 'explainability', label: 'Explainability', icon: Eye },
    {
      id: 'triage',
      label: 'Triage Queue',
      icon: Scale,
      badge: triageStats?.pending_review || 0,
    },
    { id: 'calibration', label: 'ROC Calibration', icon: Activity },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#070B12]/80 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <button
          onClick={() => setActiveTab('console')}
          className="flex items-center space-x-3 text-left group"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500/25 to-indigo-500/20 border border-cyan-500/40 flex items-center justify-center shadow-lg shadow-cyan-950/50 group-hover:border-cyan-400 transition-colors">
            <ShieldCheck className="w-5 h-5 text-cyan-300" />
          </div>
          <div className="hidden sm:block leading-tight">
            <h1 className="text-sm font-extrabold tracking-wide text-slate-100">
              MEDIA <span className="gradient-text-cyan">FORENSICS</span>
            </h1>
            <p className="text-[10px] text-slate-400 uppercase tracking-[0.18em]">
              Deepfake Command Center
            </p>
          </div>
        </button>

        <nav className="flex items-center bg-slate-900/70 border border-slate-800/90 rounded-2xl p-1 space-x-1 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-2 transition-all whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-cyan-500/25 to-indigo-500/20 text-cyan-200 border border-cyan-500/40 shadow-sm shadow-cyan-900/40'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-cyan-300' : ''}`} />
                <span>{item.label}</span>
                {item.badge > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center space-x-2">
          <div className="hidden lg:flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-slate-900/80 border border-slate-800 text-[10px] font-semibold text-slate-400">
            <Cpu className={`w-3 h-3 ${gpuAvailable ? 'text-emerald-400' : 'text-slate-500'}`} />
            <span>{gpuAvailable ? 'GPU CUDA' : 'CPU MODE'}</span>
          </div>

          <div
            className={`px-3 py-1 rounded-full text-[11px] font-bold flex items-center space-x-2 border ${
              apiOnline
                ? 'bg-emerald-950/60 text-emerald-300 border-emerald-700/60'
                : 'bg-rose-950/60 text-rose-300 border-rose-700/60'
            }`}
          >
            <span className="relative flex h-2 w-2">
              {apiOnline && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              )}
              <span
                className={`relative inline-flex rounded-full h-2 w-2 ${
                  apiOnline ? 'bg-emerald-400' : 'bg-rose-500'
                }`}
              />
            </span>
            <span>{apiOnline ? 'ONLINE' : 'OFFLINE'}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
