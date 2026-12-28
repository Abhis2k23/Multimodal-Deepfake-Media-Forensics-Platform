import React, { useState } from 'react';
import {
  FileCheck2,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Copy,
  Check,
  Info,
} from 'lucide-react';

const classifyLevel = (score) => {
  if (score === null || score === undefined) return { label: 'N/A', tone: 'text-slate-400', desc: 'not available' };
  if (score >= 0.7) return { label: 'HIGH', tone: 'text-rose-400', desc: 'strong manipulation signal' };
  if (score >= 0.45) return { label: 'MODERATE', tone: 'text-amber-300', desc: 'noticeable/mixed signal' };
  if (score >= 0.3) return { label: 'BORDERLINE', tone: 'text-amber-400', desc: 'slightly elevated / uncertain' };
  return { label: 'LOW', tone: 'text-emerald-400', desc: 'consistent with authentic media' };
};

const classifyConflict = (k) => {
  if (k === null || k === undefined) return 'no conflict measurement available';
  if (k === 0) return 'single-modality input (no cross-engine conflict applies)';
  if (k < 0.2) return 'strong agreement across active engines';
  if (k < 0.4) return 'moderate tension between engines — weigh individual cues carefully';
  return 'significant disagreement between engines — human verification strongly advised';
};

export default function ForensicSummaryCard({ analysisData }) {
  const [copied, setCopied] = useState(false);

  if (!analysisData || !analysisData.fusion_result) return null;

  const {
    file_name,
    media_type,
    file_size_kb,
    processing_time_ms,
    image_analysis,
    video_analysis,
    audio_analysis,
    cross_modal_syncnet,
    fusion_result,
    triage_queue_id,
  } = analysisData;

  const riskScore = fusion_result.unified_risk_score ?? 0;
  const riskPct = Number(fusion_result.risk_percentage ?? riskScore * 100).toFixed(2);
  const authPct = (100 - Number(riskPct)).toFixed(2);
  const decision = fusion_result.triage_decision || 'HUMAN_TRIAGE';
  const tLow = fusion_result.thresholds?.t_low ?? 0.3;
  const tHigh = fusion_result.thresholds?.t_high ?? 0.7;
  const masses = fusion_result.dempster_shafer_masses || {};
  const belFake = fusion_result.belief_fake ?? masses.Fake ?? 0;
  const belReal = masses.Real ?? 0;
  const omega = masses.Omega ?? 0;
  const plFake = fusion_result.plausibility_fake ?? belFake + omega;
  const conflictK = fusion_result.conflict_factor_k ?? 0;
  const activeCount = fusion_result.active_modality_count ?? 1;

  // Determine headline outcome & opinion
  let headline = '';
  let opinionText = '';
  let nextAction = '';
  let theme = {
    border: 'border-amber-500/50 glow-amber',
    badge: 'bg-amber-950/90 text-amber-300 border-amber-700',
    icon: AlertTriangle,
    accent: 'text-amber-300',
  };

  if (decision === 'FLAG') {
    headline = `Likely Fake / Manipulated — ${riskPct}% manipulation possibility`;
    opinionText = `Based on the combined forensic evidence across ${activeCount} active ${activeCount === 1 ? 'modality' : 'modalities'}, this ${media_type} exceeds the upper flag threshold (T-high = ${(tHigh * 100).toFixed(0)}%). The platform considers it likely manipulated (${riskPct}% estimated fake possibility vs ${authPct}% authentic), though an analyst should still inspect the visual artefacts before making a high-stakes decision.`;
    nextAction = 'Flag for escalation and verify the highlighted anomalies (Grad-CAM, FFT spectrum, spectrogram, frame timeline, or lip-sync curve) in Explainability Studio.';
    theme = {
      border: 'border-rose-500/50 glow-rose',
      badge: 'bg-rose-950/90 text-rose-300 border-rose-700',
      icon: ShieldAlert,
      accent: 'text-rose-400',
    };
  } else if (decision === 'PASS') {
    headline = `Likely Real / Authentic — ${authPct}% authenticity estimate (${riskPct}% fake possibility)`;
    opinionText = `Based on the combined forensic evidence across ${activeCount} active ${activeCount === 1 ? 'modality' : 'modalities'}, this ${media_type} falls below the lower pass threshold (T-low = ${(tLow * 100).toFixed(0)}%). The detectors found relatively low signs of manipulation (${riskPct}% estimated fake possibility). Note that a PASS result lowers suspicion but cannot guarantee authenticity against unseen generators.`;
    nextAction = 'No mandatory human escalation required. Retain the record or spot-check visual evidence if the file comes from an untrusted source.';
    theme = {
      border: 'border-emerald-500/50 glow-emerald',
      badge: 'bg-emerald-950/90 text-emerald-300 border-emerald-700',
      icon: ShieldCheck,
      accent: 'text-emerald-400',
    };
  } else {
    headline = `Uncertain / Borderline — ${riskPct}% fake possibility (${authPct}% authentic estimate)`;
    opinionText = `Based on the combined forensic evidence across ${activeCount} active ${activeCount === 1 ? 'modality' : 'modalities'}, this ${media_type} lands inside the human-triage band (${(tLow * 100).toFixed(0)}%–${(tHigh * 100).toFixed(0)}%). Neither authenticity nor manipulation is decisive enough for an automated verdict — ${classifyConflict(conflictK)}.`;
    nextAction = triage_queue_id
      ? `This case was automatically routed to the Human Triage Queue as ${triage_queue_id}. Inspect Explainability Studio, then submit an APPROVE or REJECT verdict with notes in Triage Queue.`
      : 'Review the individual engine signals and visual evidence manually before issuing a final authentic or deepfake verdict.';
  }

  const VerdictIcon = theme.icon;

  // Build categorized bullet explanations for every metric present
  const sections = [];

  // 1. Fusion & Uncertainty Metrics
  const fusionBullets = [
    {
      name: 'Unified Risk Score',
      val: `${riskScore.toFixed(4)} (${riskPct}%)`,
      tone: theme.accent,
      text: `Fused probability-like manipulation score compared against T-low (${tLow.toFixed(2)}) and T-high (${tHigh.toFixed(2)}).`,
    },
    {
      name: 'Bel(Fake) — Belief in Fake',
      val: belFake.toFixed(4),
      tone: 'text-rose-300',
      text: `Direct Dempster-Shafer evidence mass explicitly supporting that the media is manipulated (${(belFake * 100).toFixed(1)}%).`,
    },
    {
      name: 'Bel(Real) — Belief in Real',
      val: belReal.toFixed(4),
      tone: 'text-emerald-300',
      text: `Direct evidence mass explicitly supporting that the media is authentic (${(belReal * 100).toFixed(1)}%).`,
    },
    {
      name: 'Unknown (Ω) — Uncommitted Mass',
      val: omega.toFixed(4),
      tone: 'text-amber-300',
      text: `Remaining uncertainty not committed to either Real or Fake (${(omega * 100).toFixed(1)}%); shrinks as multiple reliable engines agree.`,
    },
    {
      name: 'Pl(Fake) — Plausibility of Fake',
      val: plFake.toFixed(4),
      tone: 'text-rose-200',
      text: `Upper bound on manipulation belief (Bel(Fake) + Ω). Together they form the uncertainty interval [${belFake.toFixed(3)}, ${plFake.toFixed(3)}].`,
    },
    {
      name: 'Conflict Factor (K)',
      val: conflictK.toFixed(4),
      tone: conflictK >= 0.4 ? 'text-rose-400' : conflictK >= 0.2 ? 'text-amber-300' : 'text-indigo-300',
      text: `Measures disagreement between engines — ${classifyConflict(conflictK)}.`,
    },
    {
      name: 'Confidence & Active Modalities',
      val: `${fusion_result.confidence_level || '—'} • ${activeCount} ${activeCount === 1 ? 'modality' : 'modalities'}`,
      tone: 'text-cyan-300',
      text: `Decision confidence derived from the threshold zone and number of independent forensic sources fused.`,
    },
    {
      name: 'Processing Latency & Size',
      val: `${processing_time_ms ?? '—'} ms${file_size_kb ? ` • ${file_size_kb} KB` : ''}`,
      tone: 'text-slate-200',
      text: 'End-to-end inference and explainability chart rendering time for this uploaded file.',
    },
  ];
  sections.push({ title: 'Dempster-Shafer Fusion & Decision Metrics', bullets: fusionBullets });

  // 2. Image Engine
  if (image_analysis) {
    const sp = classifyLevel(image_analysis.spatial_score);
    const fr = classifyLevel(image_analysis.frequency_score);
    const ir = classifyLevel(image_analysis.image_risk_score);
    const bullets = [
      {
        name: 'Image Risk Score',
        val: `${image_analysis.image_risk_score} (${ir.label})`,
        tone: ir.tone,
        text: `Weighted combination (60% Spatial CNN + 40% 2-D FFT) — ${ir.desc}.`,
      },
      {
        name: 'Spatial Score (ResNet-50)',
        val: `${image_analysis.spatial_score} (${sp.label})`,
        tone: sp.tone,
        text: `Deep spatial feature check for blending seams, skin texture anomalies, or lighting inconsistencies — ${sp.desc}.`,
      },
      {
        name: 'Frequency Score (2-D FFT)',
        val: `${image_analysis.frequency_score} (${fr.label})`,
        tone: fr.tone,
        text: `Measures excess high-frequency spectral energy that GAN/diffusion up-sampling layers often leave behind — ${fr.desc}.`,
      },
    ];
    if (image_analysis.high_freq_ratio !== null && image_analysis.high_freq_ratio !== undefined) {
      bullets.push({
        name: 'High-Frequency Energy Ratio',
        val: `${image_analysis.high_freq_ratio}`,
        tone: 'text-cyan-300',
        text: 'Ratio of mean magnitude outside the central low-frequency disc (baseline rescaling maps 0.45 → 0.0 and 0.85 → 1.0).',
      });
    }
    if (image_analysis.image_resolution) {
      bullets.push({
        name: 'Image Resolution',
        val: `${image_analysis.image_resolution} px`,
        tone: 'text-slate-200',
        text: 'Original dimensions before resizing to 224×224 for ResNet-50 inference and Grad-CAM overlay.',
      });
    }
    sections.push({ title: 'Image Forensics Engine (ResNet-50 + 2-D FFT)', bullets });
  }

  // 3. Video Engine
  if (video_analysis) {
    const vn = classifyLevel(video_analysis.neural_video_score);
    const vf = classifyLevel(video_analysis.optical_flow_score);
    const vr = classifyLevel(video_analysis.video_risk_score);
    const bullets = [
      {
        name: 'Video Risk Score',
        val: `${video_analysis.video_risk_score} (${vr.label})`,
        tone: vr.tone,
        text: `Weighted combination (70% BiLSTM-Attention + 30% Optical Flow) — ${vr.desc}.`,
      },
      {
        name: 'Neural Video Score (ResNet-18 + BiLSTM)',
        val: `${video_analysis.neural_video_score} (${vn.label})`,
        tone: vn.tone,
        text: `Evaluates frame appearance and temporal consistency across ${video_analysis.total_frames_analyzed ?? 16} sampled frames — ${vn.desc}.`,
      },
      {
        name: 'Optical Flow Score',
        val: `${video_analysis.optical_flow_score} (${vf.label})`,
        tone: vf.tone,
        text: `Classical Farnebäck motion-smoothness cue detecting erratic flicker or jitter — ${vf.desc}.`,
      },
    ];
    if (video_analysis.optical_flow_jitter_std !== null && video_analysis.optical_flow_jitter_std !== undefined) {
      bullets.push({
        name: 'Flow Jitter Std Dev',
        val: `${video_analysis.optical_flow_jitter_std}`,
        tone: 'text-amber-300',
        text: 'Variability of dense optical-flow magnitude across consecutive frame pairs (clipped at 2.5 to normalize into [0, 1]).',
      });
    }
    if (video_analysis.peak_frame_score !== null && video_analysis.peak_frame_score !== undefined) {
      bullets.push({
        name: 'Peak / Mean / Std Frame Score',
        val: `${video_analysis.peak_frame_score} / ${video_analysis.mean_frame_score} / ${video_analysis.frame_score_std}`,
        tone: 'text-cyan-300',
        text: 'A high peak relative to mean indicates brief localized manipulation spikes; a low std means consistent risk across the clip.',
      });
    }
    sections.push({ title: 'Video Forensics Engine (ResNet-18 + BiLSTM + Flow)', bullets });
  }

  // 4. Audio Engine
  if (audio_analysis) {
    const ar = classifyLevel(audio_analysis.audio_risk_score);
    const bullets = [
      {
        name: 'Audio Risk Score',
        val: `${audio_analysis.audio_risk_score} (${ar.label})`,
        tone: ar.tone,
        text: `Weighted combination (60% RawNet2 neural + 40% STFT phase anomaly) — ${ar.desc}.`,
      },
    ];
    if (audio_analysis.rawnet_neural_score !== null && audio_analysis.rawnet_neural_score !== undefined) {
      const an = classifyLevel(audio_analysis.rawnet_neural_score);
      bullets.push({
        name: 'RawNet2 Dual-Branch Neural Score',
        val: `${audio_analysis.rawnet_neural_score} (${an.label})`,
        tone: an.tone,
        text: `Combined 1-D raw-waveform and 2-D mel-spectrogram CNN score for voice-clone detection — ${an.desc}.`,
      });
    }
    if (audio_analysis.phase_vocoder_anomaly_score !== null && audio_analysis.phase_vocoder_anomaly_score !== undefined) {
      const ap = classifyLevel(audio_analysis.phase_vocoder_anomaly_score);
      bullets.push({
        name: 'Phase Vocoder Anomaly Score',
        val: `${audio_analysis.phase_vocoder_anomaly_score} (${ap.label})`,
        tone: ap.tone,
        text: `Detects unnatural STFT inter-frame phase discontinuities typical of neural speech vocoders — ${ap.desc}.`,
      });
    }
    if (audio_analysis.phase_variance !== null && audio_analysis.phase_variance !== undefined) {
      bullets.push({
        name: 'STFT Phase Variance',
        val: `${audio_analysis.phase_variance}`,
        tone: 'text-emerald-300',
        text: 'Raw variance of adjacent-frame phase differences (rescaled from 1.2 → 0.0 up to 3.2 → 1.0).',
      });
    }
    if (audio_analysis.spectral_rolloff_hz !== null && audio_analysis.spectral_rolloff_hz !== undefined) {
      bullets.push({
        name: 'Spectral Rolloff (85%)',
        val: `${audio_analysis.spectral_rolloff_hz} Hz`,
        tone: 'text-cyan-300',
        text: 'Frequency below which 85% of spectral energy lies; unusually low values can indicate band-limiting or compression artefacts.',
      });
    }
    sections.push({ title: 'Audio Spoofing Engine (RawNet2 + STFT Phase)', bullets });
  }

  // 5. SyncNet Engine
  if (cross_modal_syncnet) {
    const sm = classifyLevel(cross_modal_syncnet.sync_mismatch_score);
    const bullets = [
      {
        name: 'Sync Mismatch Score',
        val: `${cross_modal_syncnet.sync_mismatch_score} (${sm.label})`,
        tone: sm.tone,
        text: `Measures whether mouth movement and accompanying speech appear mismatched — ${sm.desc}.`,
      },
      {
        name: 'Sync Confidence Score',
        val: `${cross_modal_syncnet.confidence_score}`,
        tone: 'text-indigo-300',
        text: 'Complement of mismatch (1 − mismatch); higher means stronger lip-audio alignment.',
      },
      {
        name: 'Estimated Sync Offset',
        val: `${cross_modal_syncnet.sync_offset_frames} frames`,
        tone: 'text-slate-200',
        text: 'Approximate frame shift implied by the cross-modal embedding distance (0 means aligned).',
      },
    ];
    if (cross_modal_syncnet.cosine_distance !== null && cross_modal_syncnet.cosine_distance !== undefined) {
      bullets.push({
        name: 'Cosine Similarity / Distance',
        val: `${cross_modal_syncnet.cosine_similarity} / ${cross_modal_syncnet.cosine_distance}`,
        tone: 'text-cyan-300',
        text: 'Comparison between the 128-D L2-normalized lip-ROI and MFCC audio embeddings (distance 1 − cos mapped from 0.25–0.75 into [0, 1]).',
      });
    }
    sections.push({ title: 'Cross-Modal SyncNet Engine (Lip-Audio Alignment)', bullets });
  }

  const handleCopy = async () => {
    const lines = [
      `FORENSIC SUMMARY — ${file_name} (${media_type?.toUpperCase()})`,
      `Outcome: ${headline}`,
      `Opinion: ${opinionText}`,
      '',
      ...sections.flatMap((s) => [
        `${s.title}:`,
        ...s.bullets.map((b) => `  • ${b.name}: ${b.val} — ${b.text}`),
        '',
      ]),
      `Recommended Action: ${nextAction}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard is restricted
    }
  };

  return (
    <div className={`glass-panel rounded-2xl p-6 border space-y-6 ${theme.border}`}>
      {/* Header + Copy Button */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-start space-x-3">
          <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 shrink-0">
            <VerdictIcon className={`w-6 h-6 ${theme.accent}`} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center space-x-1">
                <FileCheck2 className="w-3.5 h-3.5 text-cyan-400" />
                <span>Automated Forensic Summary &amp; Opinion</span>
              </span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${theme.badge}`}>
                {decision}
              </span>
            </div>
            <h3 className={`text-lg sm:text-xl font-extrabold mt-1 ${theme.accent}`}>
              {headline}
            </h3>
          </div>
        </div>

        <button
          onClick={handleCopy}
          className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center space-x-1.5 self-start shrink-0 transition-colors"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied!' : 'Copy Summary'}</span>
        </button>
      </div>

      {/* Plain-English Forensic Opinion */}
      <div className="bg-slate-950/70 border border-slate-800/90 rounded-xl p-4 space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-cyan-300">
          Platform Opinion
        </p>
        <p className="text-sm text-slate-200 leading-relaxed">{opinionText}</p>
        <p className="text-xs text-slate-400 pt-1">
          <strong className="text-slate-200">Recommended Next Action:</strong> {nextAction}
        </p>
      </div>

      {/* Bullet-Point Metric Explanations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {sections.map((section) => (
          <div
            key={section.title}
            className="bg-slate-950/55 border border-slate-800/90 rounded-xl p-4 space-y-3"
          >
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200 pb-2 border-b border-slate-800">
              {section.title}
            </h4>
            <ul className="space-y-2.5 text-xs">
              {section.bullets.map((b) => (
                <li key={b.name} className="flex items-start space-x-2">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
                  <div className="leading-relaxed">
                    <span className="font-semibold text-slate-100">{b.name}:</span>{' '}
                    <span className={`font-mono font-bold tabular-nums ${b.tone}`}>{b.val}</span>
                    <span className="text-slate-400"> — {b.text}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {/* Responsible-use note */}
      <div className="flex items-start space-x-2 text-[11px] text-slate-500 pt-2 border-t border-slate-800/70">
        <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
        <span>
          Decision-support notice: these percentages are calibrated risk estimates, not legal proof. Trained model checkpoints inside <code>checkpoints/</code> are required for production-grade accuracy; without them, baseline pretrained/initialized weights are used.
        </span>
      </div>
    </div>
  );
}
