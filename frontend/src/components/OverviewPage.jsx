import React from 'react';
import {
  ArrowRight,
  Image as ImageIcon,
  Video,
  AudioWaveform,
  Upload,
  Cpu,
  GitMerge,
  ShieldCheck,
  Terminal,
  Eye,
  Activity,
  Scale,
  Sparkles,
} from 'lucide-react';

export default function OverviewPage({ setTab, triageStats, apiOnline }) {
  const capabilities = [
    {
      icon: ImageIcon,
      eyebrow: 'IMAGE FORENSICS',
      title: 'ResNet-50, 2D FFT & Grad-CAM',
      desc: 'Detects spatial blending seams alongside high-frequency spectral grids left by GAN and diffusion generators, with layer-4 activation heatmaps.',
      tags: ['Spatial CNN', '2D FFT', 'Grad-CAM'],
      accent: 'text-violet-300 border-violet-500/30 bg-violet-500/10',
      iconWrap: 'border-violet-500/30 bg-violet-500/10 text-violet-300',
    },
    {
      icon: Video,
      eyebrow: 'VIDEO & SYNC FORENSICS',
      title: 'BiLSTM-Attention & SyncNet',
      desc: 'Models temporal flicker across 16 sampled frames, quantifies Farnebäck optical-flow jitter, and cross-checks lip movement against speech embeddings.',
      tags: ['ResNet-18', 'BiLSTM', 'SyncNet'],
      accent: 'text-sky-300 border-sky-500/30 bg-sky-500/10',
      iconWrap: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
    },
    {
      icon: AudioWaveform,
      eyebrow: 'AUDIO FORENSICS',
      title: 'RawNet2 & STFT Phase Analysis',
      desc: 'Combines a dual-branch 1D waveform and 2D mel-spectrogram network with STFT inter-frame phase variance to uncover synthetic vocoder artefacts.',
      tags: ['RawNet2', 'Mel-Spec', 'STFT Phase'],
      accent: 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10',
      iconWrap: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    },
  ];

  const steps = [
    {
      num: 'STEP 01',
      title: 'Upload Media',
      desc: 'Drop JPG/PNG images, MP4/AVI videos, or WAV/MP3/FLAC audio. Temporary files auto-purge after analysis.',
      icon: Upload,
    },
    {
      num: 'STEP 02',
      title: 'Parallel Engines',
      desc: 'Deep neural classifiers run alongside classical FFT, optical-flow, and STFT phase checks.',
      icon: Cpu,
    },
    {
      num: 'STEP 03',
      title: 'Dempster-Shafer Fusion',
      desc: 'Belief masses over Real, Fake, and Unknown (Ω) combine with conflict factor K tracking.',
      icon: GitMerge,
    },
    {
      num: 'STEP 04',
      title: 'Calibrated Verdict & Triage',
      desc: 'Dual ROC thresholds route items to PASS, FLAG, or the persistent Human Triage Queue.',
      icon: ShieldCheck,
    },
  ];

  const previews = [
    {
      id: 'console',
      eyebrow: 'INTAKE & SCORING',
      title: 'Live Forensics Console',
      desc: 'Upload bay, semi-circular risk gauge, horizontal threshold chart, sticky Findings Summary, and raw technical accordion.',
      icon: Terminal,
      accent: 'from-violet-600/20 via-indigo-600/10 to-transparent',
      borderHover: 'hover:border-violet-500/40',
      cta: 'Open Live Console',
    },
    {
      id: 'explainability',
      eyebrow: 'VISUAL EVIDENCE',
      title: 'Explainability Studio',
      desc: 'Inspect Grad-CAM heatmaps and 2D FFT spectra side-by-side or with an interactive draggable compare slider.',
      icon: Eye,
      accent: 'from-sky-600/20 via-indigo-600/10 to-transparent',
      borderHover: 'hover:border-sky-500/40',
      cta: 'Explore Explainability',
    },
    {
      id: 'calibration',
      eyebrow: 'ERROR CONTROL',
      title: 'ROC Threshold Calibration',
      desc: 'Visualize empirical ROC curves, inspect Youden’s J and triage band width, and recalibrate T-low / T-high live.',
      icon: Activity,
      accent: 'from-emerald-600/20 via-teal-600/10 to-transparent',
      borderHover: 'hover:border-emerald-500/40',
      cta: 'Open ROC Calibration',
    },
  ];

  return (
    <div className="space-y-10 animate-fadeIn">
      {/* Hero Container */}
      <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0d0d11]/95 px-6 py-14 sm:px-12 sm:py-16 lg:py-20 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.85)]">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 52% 65% at 50% 0%, rgba(124, 58, 237, 0.22), transparent 70%), radial-gradient(ellipse 40% 50% at 88% 95%, rgba(16, 185, 129, 0.14), transparent 65%)',
          }}
        />

        <div className="relative max-w-4xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center space-x-2 rounded-full border border-white/[0.1] bg-zinc-900/90 px-3.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-300">
            <span
              className={`h-2 w-2 rounded-full ${
                apiOnline ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-amber-400'
              }`}
            />
            <span>Multimodal Deepfake &amp; Media Forensics</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08]">
            <span className="bg-gradient-to-r from-violet-300 via-sky-300 to-emerald-300 bg-clip-text text-transparent">
              Verify Media Integrity
            </span>
            <br />
            <span className="text-zinc-100">With Explainable AI Fusion</span>
          </h1>

          <p className="text-sm sm:text-base text-zinc-400 max-w-2xl mx-auto leading-relaxed">
            Combine <strong className="text-zinc-200">ResNet-50/18 + 2D FFT</strong>,{' '}
            <strong className="text-zinc-200">BiLSTM-Attention</strong>,{' '}
            <strong className="text-zinc-200">RawNet2</strong>, and{' '}
            <strong className="text-zinc-200">SyncNet lip-audio verification</strong> inside a single
            Dempster-Shafer fusion engine with empirical ROC calibration and human-in-the-loop review.
          </p>

          {/* Action Pills */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={() => setTab('console')}
              className="rounded-full bg-white px-6 py-2.5 text-sm font-bold text-zinc-950 hover:bg-zinc-200 transition-colors inline-flex items-center space-x-2 shadow-lg shadow-white/5"
            >
              <span>Open Live Console</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => setTab('explainability')}
              className="rounded-full border border-violet-500/40 bg-violet-600/20 hover:bg-violet-600/30 px-6 py-2.5 text-sm font-semibold text-violet-200 transition-colors inline-flex items-center space-x-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>Explore Explainability</span>
            </button>

            <button
              onClick={() => setTab('triage')}
              className="rounded-full border border-white/[0.14] bg-transparent hover:bg-white/[0.06] px-6 py-2.5 text-sm font-semibold text-zinc-200 transition-colors inline-flex items-center space-x-2"
            >
              <Scale className="w-4 h-4" />
              <span>View Triage Queue</span>
            </button>
          </div>

          {/* Live Stat Chips */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-6">
            <div className="studio-card-soft rounded-full px-4 py-2 flex items-center space-x-2.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Total Cases
              </span>
              <span className="font-mono text-sm font-bold text-zinc-100 tabular-nums">
                {triageStats?.total_triage_requests ?? 0}
              </span>
            </div>

            <div className="studio-card-soft rounded-full px-4 py-2 flex items-center space-x-2.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Pending Review
              </span>
              <span className="font-mono text-sm font-bold text-amber-300 tabular-nums">
                {triageStats?.pending_review ?? 0}
              </span>
            </div>

            <div className="studio-card-soft rounded-full px-4 py-2 flex items-center space-x-2.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Resolution Rate
              </span>
              <span className="font-mono text-sm font-bold text-emerald-300 tabular-nums">
                {triageStats?.resolution_rate ?? 100}%
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* What We Do — 3-Column Bento Grid */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-400">
              WHAT WE DO
            </p>
            <h2 className="text-2xl font-bold text-zinc-100 tracking-tight mt-1">
              Multimodal Detection Engines
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {capabilities.map((cap) => {
            const Icon = cap.icon;
            return (
              <div
                key={cap.eyebrow}
                className="studio-card rounded-3xl p-6 flex flex-col justify-between space-y-5 hover:border-white/[0.14] transition-colors"
              >
                <div className="space-y-4">
                  <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center ${cap.iconWrap}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                      {cap.eyebrow}
                    </p>
                    <h3 className="text-lg font-bold text-zinc-100 mt-1">
                      {cap.title}
                    </h3>
                    <p className="text-sm text-zinc-400 leading-relaxed mt-2">
                      {cap.desc}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {cap.tags.map((t) => (
                    <span
                      key={t}
                      className={`font-mono text-[10px] font-medium px-2.5 py-1 rounded-full border ${cap.accent}`}
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* How We Do It — 4-Step Pipeline Strip */}
      <section className="space-y-4">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-400">
            HOW WE DO IT
          </p>
          <h2 className="text-2xl font-bold text-zinc-100 tracking-tight mt-1">
            End-to-End Forensic Pipeline
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.num}
                className="studio-card rounded-2xl p-5 space-y-3 relative overflow-hidden"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold tracking-[0.18em] text-violet-300">
                    {step.num}
                  </span>
                  <div className="w-8 h-8 rounded-xl border border-white/[0.08] bg-zinc-900 flex items-center justify-center text-zinc-300">
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <h3 className="text-base font-bold text-zinc-100">{step.title}</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">{step.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Platform Preview Cards */}
      <section className="space-y-4">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-sky-400">
            WORKSPACE MODULES
          </p>
          <h2 className="text-2xl font-bold text-zinc-100 tracking-tight mt-1">
            Jump Into Any Studio View
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {previews.map((p) => {
            const Icon = p.icon;
            return (
              <button
                key={p.id}
                onClick={() => setTab(p.id)}
                className={`studio-card rounded-3xl p-6 text-left relative overflow-hidden transition-all group ${p.borderHover}`}
              >
                <div className={`absolute inset-x-0 top-0 h-28 bg-gradient-to-b ${p.accent} pointer-events-none`} />
                <div className="relative space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
                      {p.eyebrow}
                    </span>
                    <div className="w-9 h-9 rounded-xl border border-white/[0.1] bg-zinc-950/80 flex items-center justify-center text-zinc-200">
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-zinc-100">{p.title}</h3>
                    <p className="text-xs text-zinc-400 leading-relaxed mt-1.5">
                      {p.desc}
                    </p>
                  </div>
                  <div className="inline-flex items-center space-x-1.5 text-xs font-bold text-zinc-200 group-hover:text-white pt-1">
                    <span>{p.cta}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
