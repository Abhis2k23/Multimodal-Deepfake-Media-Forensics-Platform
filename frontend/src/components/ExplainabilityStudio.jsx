import React, { useState } from 'react';
import {
  Eye,
  Layers,
  Sparkles,
  AudioWaveform,
  Activity,
  Download,
  Maximize2,
  X,
  ArrowLeft,
  Columns2,
  SlidersHorizontal,
} from 'lucide-react';
import ForensicSummaryCard from './ForensicSummaryCard';

export default function ExplainabilityStudio({ analysisData, setTab }) {
  const [viewMode, setViewMode] = useState('side'); // 'side' | 'slider'
  const [sliderPos, setSliderPos] = useState(50);
  const [zoomCard, setZoomCard] = useState(null);

  if (!analysisData) {
    return (
      <div className="studio-card rounded-3xl p-14 text-center space-y-4 animate-fadeIn">
        <div className="w-16 h-16 rounded-2xl border border-violet-500/30 bg-violet-500/10 flex items-center justify-center mx-auto">
          <Eye className="w-8 h-8 text-violet-300" />
        </div>
        <h3 className="text-xl font-bold text-zinc-100">
          No Analysis Evidence Loaded
        </h3>
        <p className="text-sm text-zinc-400 max-w-md mx-auto leading-relaxed">
          Analyze an image, video, or audio clip in the Live Console to inspect Grad-CAM overlays, 2D FFT spectra, mel-spectrograms, frame timelines, and lip-audio desync curves.
        </p>
        {setTab && (
          <button
            onClick={() => setTab('console')}
            className="inline-flex items-center space-x-2 rounded-full bg-white px-6 py-2.5 text-sm font-bold text-zinc-950 hover:bg-zinc-200 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Go to Live Console</span>
          </button>
        )}
      </div>
    );
  }

  const {
    media_type,
    file_name,
    file_size_kb,
    processing_time_ms,
    explainability = {},
    fusion_result = {},
    image_analysis,
    video_analysis,
    audio_analysis,
    cross_modal_syncnet,
  } = analysisData;

  const hasImageCompare = Boolean(
    explainability.gradcam_overlay_b64 && explainability.fft_spectrum_b64
  );

  const otherCards = [];
  if (explainability.spectrogram_b64) {
    otherCards.push({
      key: 'spectrogram',
      title: 'Audio Mel-Spectrogram',
      subtitle: '128-bin time-frequency signature for vocoder artefact inspection',
      icon: AudioWaveform,
      src: explainability.spectrogram_b64,
    });
  }
  if (explainability.timeline_b64) {
    otherCards.push({
      key: 'timeline',
      title: 'Video Frame-by-Frame Anomaly Timeline',
      subtitle: 'BiLSTM + Multi-Head Attention risk scores across sampled frames',
      icon: Activity,
      src: explainability.timeline_b64,
    });
  }
  if (explainability.sync_curve_b64) {
    otherCards.push({
      key: 'sync_curve',
      title: 'SyncNet Lip-Audio Desynchronisation Curve',
      subtitle: 'Cross-modal embedding distance around the clip-level mismatch score',
      icon: Activity,
      src: explainability.sync_curve_b64,
    });
  }

  const downloadImage = (src, key) => {
    const a = document.createElement('a');
    a.href = src;
    a.download = `${file_name || 'evidence'}_${key}.png`;
    a.click();
  };

  const verdictPill =
    fusion_result.triage_decision === 'FLAG'
      ? 'badge-deepfake'
      : fusion_result.triage_decision === 'HUMAN_TRIAGE'
      ? 'badge-borderline'
      : 'badge-authentic';

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Studio Header */}
      <div className="studio-card rounded-3xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-400">
            ● VISUAL EXPLAINABILITY STUDIO
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-100">
            Inspect Forensic Evidence
          </h1>
          <p className="font-mono text-xs text-zinc-400">
            {file_name} · {media_type?.toUpperCase()}
            {file_size_kb ? ` · ${file_size_kb} KB` : ''}
            {processing_time_ms ? ` · ${processing_time_ms} ms` : ''}
          </p>
        </div>

        <span className={`px-4 py-1.5 rounded-full font-mono text-xs font-bold self-start md:self-auto tabular-nums ${verdictPill}`}>
          {fusion_result.triage_decision} · {fusion_result.risk_percentage}%
        </span>
      </div>

      {/* Image Forensics 3-Col Metric Strip */}
      {image_analysis && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="studio-card rounded-2xl p-5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
              spatial_score
            </p>
            <p className="font-mono text-3xl font-bold text-zinc-100 tabular-nums mt-2">
              {Number(image_analysis.spatial_score).toFixed(4)}
            </p>
            <p className="text-xs text-zinc-500 mt-1">ResNet-50 spatial CNN (60% weight)</p>
          </div>
          <div className="studio-card rounded-2xl p-5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
              frequency_score
            </p>
            <p className="font-mono text-3xl font-bold text-violet-300 tabular-nums mt-2">
              {Number(image_analysis.frequency_score).toFixed(4)}
            </p>
            <p className="text-xs text-zinc-500 mt-1">2D FFT residual score (40% weight)</p>
          </div>
          <div className="studio-card rounded-2xl p-5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
              high_freq_ratio
            </p>
            <p className="font-mono text-3xl font-bold text-emerald-300 tabular-nums mt-2">
              {image_analysis.high_freq_ratio !== null && image_analysis.high_freq_ratio !== undefined
                ? Number(image_analysis.high_freq_ratio).toFixed(4)
                : '—'}
            </p>
            <p className="text-xs text-zinc-500 mt-1">
              Outer / total FFT energy · {image_analysis.image_resolution ?? '224×224'}
            </p>
          </div>
        </div>
      )}

      {/* Grad-CAM & 2D FFT Interactive Viewer */}
      {hasImageCompare && (
        <div className="studio-card rounded-3xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-zinc-100">
                Grad-CAM Overlay &amp; 2D FFT Spectrum
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Switch between side-by-side cards or drag the divider slider to compare spatial and frequency cues.
              </p>
            </div>

            <div className="inline-flex items-center rounded-full border border-white/[0.08] bg-zinc-900/90 p-1 self-start">
              <button
                onClick={() => setViewMode('side')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center space-x-1.5 transition-all ${
                  viewMode === 'side' ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span>Side-by-Side</span>
              </button>
              <button
                onClick={() => setViewMode('slider')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center space-x-1.5 transition-all ${
                  viewMode === 'slider' ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Compare Slider</span>
              </button>
            </div>
          </div>

          {viewMode === 'side' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {[
                {
                  key: 'gradcam',
                  title: 'Grad-CAM Overlay',
                  subtitle: 'ResNet-50 layer4 regions influencing prediction',
                  icon: Sparkles,
                  src: explainability.gradcam_overlay_b64,
                },
                {
                  key: 'fft',
                  title: '2D FFT Frequency Spectrum',
                  subtitle: 'Log-magnitude high-frequency residual map',
                  icon: Layers,
                  src: explainability.fft_spectrum_b64,
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div key={card.key} className="studio-card-soft rounded-2xl p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start space-x-2.5">
                        <div className="p-2 rounded-xl border border-white/[0.08] bg-zinc-900">
                          <Icon className="w-4 h-4 text-violet-300" />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-zinc-100">{card.title}</h3>
                          <p className="text-xs text-zinc-400">{card.subtitle}</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-1.5">
                        <button
                          onClick={() => setZoomCard(card)}
                          title="Zoom"
                          className="p-1.5 rounded-lg border border-white/[0.08] bg-zinc-900 hover:bg-zinc-800 text-zinc-300"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => downloadImage(card.src, card.key)}
                          title="Download PNG"
                          className="p-1.5 rounded-lg border border-white/[0.08] bg-zinc-900 hover:bg-zinc-800 text-zinc-300"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <button
                      onClick={() => setZoomCard(card)}
                      className="w-full rounded-xl bg-[#09090b] border border-white/[0.07] p-3 flex items-center justify-center hover:border-violet-500/40 transition-colors"
                    >
                      <img
                        src={card.src}
                        alt={card.title}
                        className="max-h-80 w-auto rounded-lg object-contain"
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative mx-auto max-w-2xl aspect-square sm:aspect-[4/3] rounded-2xl overflow-hidden border border-white/[0.08] bg-[#09090b] select-none">
                {/* Base Layer: 2D FFT */}
                <img
                  src={explainability.fft_spectrum_b64}
                  alt="2D FFT Spectrum"
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                />

                {/* Top Clipped Layer: Grad-CAM */}
                <img
                  src={explainability.gradcam_overlay_b64}
                  alt="Grad-CAM Overlay"
                  style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                />

                {/* Violet Divider Line */}
                <div
                  style={{ left: `${sliderPos}%` }}
                  className="absolute top-0 bottom-0 w-0.5 bg-violet-400 shadow-[0_0_16px_rgba(167,139,250,0.9)] pointer-events-none"
                >
                  <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-violet-600 border-2 border-white shadow-lg flex items-center justify-center">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-white" />
                  </div>
                </div>

                {/* Corner labels */}
                <span className="absolute top-3 left-3 font-mono text-[10px] font-semibold px-2.5 py-1 rounded-full bg-black/70 border border-white/[0.12] text-zinc-100 pointer-events-none">
                  Grad-CAM
                </span>
                <span className="absolute top-3 right-3 font-mono text-[10px] font-semibold px-2.5 py-1 rounded-full bg-black/70 border border-white/[0.12] text-zinc-100 pointer-events-none">
                  2D FFT
                </span>

                {/* Accessible Range Overlay */}
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={sliderPos}
                  onChange={(e) => setSliderPos(Number(e.target.value))}
                  aria-label="Compare Grad-CAM and 2D FFT"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
                />
              </div>
              <p className="text-center font-mono text-[11px] text-zinc-500 tabular-nums">
                Drag across frame to compare · Split: {sliderPos}% Grad-CAM / {100 - sliderPos}% FFT
              </p>
            </div>
          )}
        </div>
      )}

      {/* Video / Audio / SyncNet Artefact Cards */}
      {otherCards.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {otherCards.map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.key} className="studio-card rounded-3xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start space-x-2.5">
                    <div className="p-2 rounded-xl border border-white/[0.08] bg-zinc-900">
                      <Icon className="w-4 h-4 text-emerald-300" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-zinc-100">{card.title}</h3>
                      <p className="text-xs text-zinc-400">{card.subtitle}</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-1.5">
                    <button
                      onClick={() => setZoomCard(card)}
                      className="p-1.5 rounded-lg border border-white/[0.08] bg-zinc-900 hover:bg-zinc-800 text-zinc-300"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => downloadImage(card.src, card.key)}
                      className="p-1.5 rounded-lg border border-white/[0.08] bg-zinc-900 hover:bg-zinc-800 text-zinc-300"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <button
                  onClick={() => setZoomCard(card)}
                  className="w-full rounded-2xl bg-[#09090b] border border-white/[0.07] p-3 flex items-center justify-center hover:border-violet-500/40 transition-colors"
                >
                  <img
                    src={card.src}
                    alt={card.title}
                    className="max-h-72 w-auto rounded-lg object-contain"
                  />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Structured Video / Audio / SyncNet Metrics + Findings Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-4">
          {video_analysis && (
            <div className="studio-card rounded-2xl p-5 space-y-2.5 text-xs">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-sky-400">
                VIDEO METRICS
              </p>
              <div className="flex justify-between"><span className="text-zinc-400">Frames Analyzed</span><span className="font-mono tabular-nums">{video_analysis.total_frames_analyzed ?? 16}</span></div>
              <div className="flex justify-between"><span className="text-zinc-400">Neural Score</span><span className="font-mono tabular-nums">{video_analysis.neural_video_score}</span></div>
              <div className="flex justify-between"><span className="text-zinc-400">Optical Flow Score</span><span className="font-mono tabular-nums">{video_analysis.optical_flow_score}</span></div>
              <div className="flex justify-between"><span className="text-zinc-400">Flow Jitter Std</span><span className="font-mono tabular-nums">{video_analysis.optical_flow_jitter_std ?? '—'}</span></div>
              <div className="flex justify-between"><span className="text-zinc-400">Peak / Mean Frame</span><span className="font-mono tabular-nums">{video_analysis.peak_frame_score ?? '—'} / {video_analysis.mean_frame_score ?? '—'}</span></div>
            </div>
          )}

          {audio_analysis && (
            <div className="studio-card rounded-2xl p-5 space-y-2.5 text-xs">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-400">
                AUDIO METRICS
              </p>
              <div className="flex justify-between"><span className="text-zinc-400">RawNet2 Score</span><span className="font-mono tabular-nums">{audio_analysis.rawnet_neural_score ?? '—'}</span></div>
              <div className="flex justify-between"><span className="text-zinc-400">Phase Anomaly</span><span className="font-mono tabular-nums">{audio_analysis.phase_vocoder_anomaly_score ?? '—'}</span></div>
              <div className="flex justify-between"><span className="text-zinc-400">Phase Variance</span><span className="font-mono tabular-nums">{audio_analysis.phase_variance ?? '—'}</span></div>
              <div className="flex justify-between"><span className="text-zinc-400">Spectral Rolloff</span><span className="font-mono tabular-nums">{audio_analysis.spectral_rolloff_hz ? `${audio_analysis.spectral_rolloff_hz} Hz` : '—'}</span></div>
            </div>
          )}

          {cross_modal_syncnet && (
            <div className="studio-card rounded-2xl p-5 space-y-2.5 text-xs">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-violet-400">
                SYNCNET METRICS
              </p>
              <div className="flex justify-between"><span className="text-zinc-400">Mismatch Score</span><span className="font-mono tabular-nums">{cross_modal_syncnet.sync_mismatch_score}</span></div>
              <div className="flex justify-between"><span className="text-zinc-400">Cosine Distance</span><span className="font-mono tabular-nums">{cross_modal_syncnet.cosine_distance ?? '—'}</span></div>
              <div className="flex justify-between"><span className="text-zinc-400">Sync Offset</span><span className="font-mono tabular-nums">{cross_modal_syncnet.sync_offset_frames} frames</span></div>
              <div className="flex justify-between"><span className="text-zinc-400">Confidence</span><span className="font-mono tabular-nums">{cross_modal_syncnet.confidence_score}</span></div>
            </div>
          )}

          {!video_analysis && !audio_analysis && !cross_modal_syncnet && image_analysis && (
            <div className="studio-card rounded-2xl p-5 space-y-2.5 text-xs">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-violet-400">
                FUSION TELEMETRY
              </p>
              <div className="flex justify-between"><span className="text-zinc-400">Image Risk Score</span><span className="font-mono font-bold text-zinc-100 tabular-nums">{image_analysis.image_risk_score}</span></div>
              <div className="flex justify-between"><span className="text-zinc-400">Bel(Fake) / Pl(Fake)</span><span className="font-mono tabular-nums">{(fusion_result.belief_fake ?? 0).toFixed(4)} / {(fusion_result.plausibility_fake ?? 0).toFixed(4)}</span></div>
              <div className="flex justify-between"><span className="text-zinc-400">Unknown Ω</span><span className="font-mono text-amber-300 tabular-nums">{(fusion_result.dempster_shafer_masses?.Omega ?? 0).toFixed(4)}</span></div>
              <div className="flex justify-between"><span className="text-zinc-400">Conflict K</span><span className="font-mono text-violet-300 tabular-nums">{(fusion_result.conflict_factor_k ?? 0).toFixed(4)}</span></div>
            </div>
          )}
        </div>

        <div className="lg:col-span-7">
          <ForensicSummaryCard analysisData={analysisData} />
        </div>
      </div>

      {/* Lightbox Modal */}
      {zoomCard && (
        <div
          onClick={() => setZoomCard(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="studio-card rounded-3xl p-6 max-w-4xl w-full space-y-4 animate-scaleUp"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-zinc-100">{zoomCard.title}</h3>
                <p className="text-xs text-zinc-400">{zoomCard.subtitle}</p>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => downloadImage(zoomCard.src, zoomCard.key)}
                  className="rounded-full bg-white px-4 py-1.5 text-xs font-bold text-zinc-950 hover:bg-zinc-200 inline-flex items-center space-x-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PNG</span>
                </button>
                <button
                  onClick={() => setZoomCard(null)}
                  className="p-2 rounded-full border border-white/[0.1] bg-zinc-900 text-zinc-300 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="rounded-2xl bg-[#09090b] border border-white/[0.07] p-4 flex items-center justify-center">
              <img
                src={zoomCard.src}
                alt={zoomCard.title}
                className="max-h-[70vh] w-auto rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
