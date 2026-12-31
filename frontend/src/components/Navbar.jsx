import React from 'react';
import {
  ShieldCheck,
  LayoutGrid,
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
    { id: 'overview', label: 'Overview', icon: LayoutGrid },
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
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#09090b]/80 backdrop-blur-xl">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Left Brand */}
        <button
          onClick={() => setActiveTab('overview')}
          className="flex items-center space-x-3 text-left shrink-0 group"
        >
          <div className="p-[1px] rounded-xl bg-gradient-to-br from-violet-500 via-indigo-500 to-emerald-400 shadow-lg shadow-violet-950/40">
            <div className="w-8 h-8 rounded-[11px] bg-[#0d0d12] flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-zinc-100 group-hover:text-emerald-300 transition-colors" />
            </div>
          </div>
          <div className="hidden sm:flex items-center space-x-2">
            <span className="text-sm font-extrabold tracking-tight text-zinc-100">
              MEDIA FORENSICS
            </span>
            <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded-full border border-violet-500/35 bg-violet-500/15 text-violet-300">
              v1.0
            </span>
          </div>
        </button>

        {/* Center Segmented Pill Nav */}
        <nav className="flex items-center rounded-full border border-white/[0.08] bg-zinc-900/90 p-1 space-x-0.5 overflow-x-auto max-w-full">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center space-x-1.5 transition-all whitespace-nowrap ${
                  active
                    ? 'bg-white text-zinc-950 shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                {item.badge > 0 && (
                  <span
                    className={`font-mono px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
                      active
                        ? 'bg-rose-600 text-white'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/35'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Status Pills */}
        <div className="hidden md:flex items-center space-x-2 shrink-0">
          <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full border border-white/[0.08] bg-zinc-900/80 font-mono text-[10px] font-medium text-zinc-400">
            <Cpu className={`w-3 h-3 ${gpuAvailable ? 'text-violet-400' : 'text-zinc-500'}`} />
            <span>{gpuAvailable ? 'GPU Ready' : 'CPU Mode'}</span>
          </div>

          <div
            className={`px-3 py-1 rounded-full text-[11px] font-semibold flex items-center space-x-2 border ${
              apiOnline
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                : 'border-rose-500/40 bg-rose-500/12 text-rose-300'
            }`}
          >
            <span className="relative flex h-2 w-2">
              {apiOnline && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              )}
              <span
                className={`relative inline-flex rounded-full h-2 w-2 ${
                  apiOnline ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-rose-500'
                }`}
              />
            </span>
            <span className="whitespace-nowrap">
              {apiOnline ? 'Engine Online' : 'API Offline'}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
