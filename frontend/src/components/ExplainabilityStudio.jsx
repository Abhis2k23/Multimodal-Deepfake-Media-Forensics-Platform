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
  Code2,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
} from 'lucide-react';
import ForensicSummaryCard from './ForensicSummaryCard';

export default function ExplainabilityStudio({ analysisData, setTab }) {
  const [zoomCard, setZoomCard] = useState(null);
  const [showRawJson, setShowRawJson] = useState(false);

  if (!analysisData) {
    return (
      <div className="glass-panel rounded-2xl p-12 text-center space-y-4 animate-fadeIn">
        <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center mx-auto">
          <Eye className="w-8 h-8 text-cyan-400" />
        </div>
        <h3 className="text-xl font-bold text-slate-200">
          No Analysis Evidence Loaded
        </h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
          Upload and analyze an image, video, or audio file in the Live Console to inspect Grad-CAM heatmaps, 2D FFT spectra, mel-spectrograms, frame anomaly timelines, and lip-audio desync curves.
        </p>
        {setTab && (
          <button
            onClick={() => setTab('console')}
            className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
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

  const cards = [];

  if (explainability.gradcam_overlay_b64) {
    cards.push({
      key: 'gradcam',
      title: 'Grad-CAM Spatial Activation Overlay',
      subtitle: 'ResNet-50 layer4 regions influencing the spatial manipulation score',
      icon: Sparkles,
      src: explainability.gradcam_overlay_b64,
    });
  }
  if (explainability.fft_spectrum_b64) {
    cards.push({
      key: 'fft',
      title: '2D FFT Frequency Spectrum',
      subtitle: 'Log-magnitude spectrum revealing GAN / diffusion up-sampling residuals',
      icon: Layers,
      src: explainability.fft_spectrum_b64,
    });
  }
  if (explainability.spectrogram_b64) {
    cards.push({
      key: 'spectrogram',
      title: 'Audio Mel-Spectrogram',
      subtitle: '128-bin time-frequency signature for vocoder artefact inspection',
      icon: AudioWaveform,
      src: explainability.spectrogram_b64,
    });
  }
  if (explainability.timeline_b64) {
    cards.push({
      key: 'timeline',
      title: 'Video Frame-by-Frame Anomaly Timeline',
      subtitle: 'BiLSTM + Multi-Head Attention risk scores across sampled frames',
      icon: Activity,
      src: explainability.timeline_b64,
    });
  }
  if (explainability.sync_curve_b64) {
    cards.push({
      key: 'sync_curve',
      title: 'SyncNet Lip-Audio Desynchronisation Curve',
      subtitle: 'Visual aid around clip-level cross-modal embedding mismatch score',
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

  const masses = fusion_result.dempster_shafer_masses || {};

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header Banner */}
      <div className="glass-panel rounded-2xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-100 flex items-center space-x-3">
              <Eye className="w-7 h-7 text-cyan-400" />
              <span>
                Explainability <span className="gradient-text-cyan">Evidence Studio</span>
              </span>
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Inspecting <strong className="text-slate-100">{file_name}</strong> ({media_type?.toUpperCase()})
              {file_size_kb ? ` • ${file_size_kb} KB` : ''}
            </p>
          </div>
          <span
            className={`px-4 py-1.5 rounded-full text-xs font-extrabold border self-start md:self-auto ${
              fusion_result.triage_decision === 'FLAG'
                ? 'bg-rose-950/80 text-rose-300 border-rose-700'
                : fusion_result.triage_decision === 'HUMAN_TRIAGE'
                ? 'bg-amber-950/80 text-amber-300 border-amber-700'
                : 'bg-emerald-950/80 text-emerald-300 border-emerald-700'
            }`}
          >
            {fusion_result.triage_decision} • {fusion_result.risk_percentage}%
          </span>
        </div>

        {/* Telemetry Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-4 border-t border-slate-800/80">
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3">
            <p className="text-[10px] uppercase text-slate-400 font-semibold">Inference Latency</p>
            <p className="text-base font-extrabold text-cyan-300 tabular-nums mt-0.5">
              {processing_time_ms ? `${processing_time_ms} ms` : '—'}
            </p>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3">
            <p className="text-[10px] uppercase text-slate-400 font-semibold">Conflict (K)</p>
            <p className="text-base font-extrabold text-indigo-300 tabular-nums mt-0.5">
              {(fusion_result.conflict_factor_k ?? 0).toFixed(4)}
            </p>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3">
            <p className="text-[10px] uppercase text-slate-400 font-semibold">Bel(Fake) / Pl(Fake)</p>
            <p className="text-base font-extrabold text-rose-300 tabular-nums mt-0.5">
              {(fusion_result.belief_fake ?? masses.Fake ?? 0).toFixed(3)} /{' '}
              {(fusion_result.plausibility_fake ?? 0).toFixed(3)}
            </p>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3">
            <p className="text-[10px] uppercase text-slate-400 font-semibold">Uncertainty (Ω)</p>
            <p className="text-base font-extrabold text-amber-300 tabular-nums mt-0.5">
              {(masses.Omega ?? 0).toFixed(4)}
            </p>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3">
            <p className="text-[10px] uppercase text-slate-400 font-semibold">Artefacts Generated</p>
            <p className="text-base font-extrabold text-emerald-300 tabular-nums mt-0.5">
              {cards.length} PNG
            </p>
          </div>
        </div>
      </div>

      {/* Automated Forensic Summary & Bullet-Point Metric Explanations */}
      <ForensicSummaryCard analysisData={analysisData} />

      {/* Artefact Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.key}
              className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start space-x-3">
                  <div className="p-2 rounded-lg bg-cyan-500/10 border border-cyan-500/25">
                    <Icon className="w-4 h-4 text-cyan-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-100">{card.title}</h3>
                    <p className="text-xs text-slate-400">{card.subtitle}</p>
                  </div>
                </div>
                <div className="flex items-center space-x-1.5">
                  <button
                    onClick={() => setZoomCard(card)}
                    title="Zoom image"
                    className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => downloadImage(card.src, card.key)}
                    title="Download PNG"
                    className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <button
                onClick={() => setZoomCard(card)}
                className="w-full bg-slate-950 rounded-xl p-2 border border-slate-800 hover:border-cyan-500/40 flex items-center justify-center transition-colors"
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

      {/* Structured Modality Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {image_analysis && (
          <div className="glass-panel rounded-2xl p-5 space-y-2 text-xs">
            <h4 className="font-bold text-cyan-300 uppercase tracking-wider text-[11px]">Image Engine Metrics</h4>
            <div className="flex justify-between"><span className="text-slate-400">Resolution</span><span className="font-mono">{image_analysis.image_resolution ?? '—'}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Spatial Score</span><span className="font-mono">{image_analysis.spatial_score}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Frequency Score</span><span className="font-mono">{image_analysis.frequency_score}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">High-Freq Ratio</span><span className="font-mono">{image_analysis.high_freq_ratio ?? '—'}</span></div>
            <div className="flex justify-between pt-2 border-t border-slate-800"><span className="text-slate-300 font-semibold">Image Risk</span><span className="font-bold text-cyan-300">{image_analysis.image_risk_score}</span></div>
          </div>
        )}
        {video_analysis && (
          <div className="glass-panel rounded-2xl p-5 space-y-2 text-xs">
            <h4 className="font-bold text-amber-300 uppercase tracking-wider text-[11px]">Video Engine Metrics</h4>
            <div className="flex justify-between"><span className="text-slate-400">Frames Analyzed</span><span className="font-mono">{video_analysis.total_frames_analyzed ?? 16}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Neural Score</span><span className="font-mono">{video_analysis.neural_video_score}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Optical Flow Score</span><span className="font-mono">{video_analysis.optical_flow_score}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Flow Jitter Std</span><span className="font-mono">{video_analysis.optical_flow_jitter_std ?? '—'}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Peak / Mean Frame</span><span className="font-mono">{video_analysis.peak_frame_score ?? '—'} / {video_analysis.mean_frame_score ?? '—'}</span></div>
            <div className="flex justify-between pt-2 border-t border-slate-800"><span className="text-slate-300 font-semibold">Video Risk</span><span className="font-bold text-amber-300">{video_analysis.video_risk_score}</span></div>
          </div>
        )}
        {audio_analysis && (
          <div className="glass-panel rounded-2xl p-5 space-y-2 text-xs">
            <h4 className="font-bold text-emerald-300 uppercase tracking-wider text-[11px]">Audio Engine Metrics</h4>
            <div className="flex justify-between"><span className="text-slate-400">RawNet2 Score</span><span className="font-mono">{audio_analysis.rawnet_neural_score ?? '—'}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Phase Anomaly</span><span className="font-mono">{audio_analysis.phase_vocoder_anomaly_score ?? '—'}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Phase Variance</span><span className="font-mono">{audio_analysis.phase_variance ?? '—'}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Spectral Rolloff</span><span className="font-mono">{audio_analysis.spectral_rolloff_hz ? `${audio_analysis.spectral_rolloff_hz} Hz` : '—'}</span></div>
            <div className="flex justify-between pt-2 border-t border-slate-800"><span className="text-slate-300 font-semibold">Audio Risk</span><span className="font-bold text-emerald-300">{audio_analysis.audio_risk_score}</span></div>
          </div>
        )}
        {cross_modal_syncnet && (
          <div className="glass-panel rounded-2xl p-5 space-y-2 text-xs">
            <h4 className="font-bold text-indigo-300 uppercase tracking-wider text-[11px]">SyncNet Cross-Modal</h4>
            <div className="flex justify-between"><span className="text-slate-400">Cosine Similarity</span><span className="font-mono">{cross_modal_syncnet.cosine_similarity ?? '—'}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Cosine Distance</span><span className="font-mono">{cross_modal_syncnet.cosine_distance ?? '—'}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Sync Offset</span><span className="font-mono">{cross_modal_syncnet.sync_offset_frames} frames</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Confidence</span><span className="font-mono">{cross_modal_syncnet.confidence_score}</span></div>
            <div className="flex justify-between pt-2 border-t border-slate-800"><span className="text-slate-300 font-semibold">Mismatch Score</span><span className="font-bold text-indigo-300">{cross_modal_syncnet.sync_mismatch_score}</span></div>
          </div>
        )}
      </div>

      {/* Collapsible Raw JSON */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <button
          onClick={() => setShowRawJson((v) => !v)}
          className="w-full px-6 py-4 flex items-center justify-between text-xs font-bold text-slate-300 hover:bg-slate-900/50"
        >
          <span className="flex items-center space-x-2">
            <Code2 className="w-4 h-4 text-cyan-400" />
            <span>Raw Forensic Response JSON</span>
          </span>
          {showRawJson ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        {showRawJson && (
          <pre className="bg-slate-950/90 border-t border-slate-800 p-4 text-[11px] text-cyan-200 overflow-x-auto max-h-96">
            {JSON.stringify(
              {
                image_analysis,
                video_analysis,
                audio_analysis,
                cross_modal_syncnet,
                fusion_result,
              },
              null,
              2
            )}
          </pre>
        )}
      </div>

      {/* Lightbox Zoom Modal */}
      {zoomCard && (
        <div
          onClick={() => setZoomCard(null)}
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel rounded-2xl p-6 max-w-4xl w-full space-y-4 border border-slate-700 animate-scaleUp"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-100">{zoomCard.title}</h3>
                <p className="text-xs text-slate-400">{zoomCard.subtitle}</p>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => downloadImage(zoomCard.src, zoomCard.key)}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-cyan-200 text-xs font-semibold flex items-center space-x-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PNG</span>
                </button>
                <button
                  onClick={() => setZoomCard(null)}
                  className="p-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="bg-slate-950 rounded-xl p-4 flex items-center justify-center border border-slate-800">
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
