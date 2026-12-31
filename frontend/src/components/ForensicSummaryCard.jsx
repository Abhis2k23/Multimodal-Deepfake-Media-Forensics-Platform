import React, { useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Copy,
  Check,
  CheckSquare,
  Info,
} from 'lucide-react';

const getStatus = (score, tLow = 0.3, tHigh = 0.7) => {
  if (score === null || score === undefined) {
    return {
      label: 'Skipped',
      pill: 'border-white/[0.1] bg-zinc-800/70 text-zinc-400',
      flagged: false,
      level: 'na',
    };
  }
  if (score >= tHigh) {
    return {
      label: 'Warning Sign',
      pill: 'badge-deepfake',
      flagged: true,
      level: 'high',
    };
  }
  if (score >= tLow) {
    return {
      label: 'Worth Checking',
      pill: 'badge-borderline',
      flagged: true,
      level: 'mid',
    };
  }
  return {
    label: 'Looks Normal',
    pill: 'badge-authentic',
    flagged: false,
    level: 'low',
  };
};

const conflictSummary = (k) => {
  if (k === null || k === undefined || k === 0) {
    return 'Single modality analyzed — no cross-engine disagreement.';
  }
  if (k < 0.2) {
    return 'Active engines largely agree with minimal conflict.';
  }
  if (k < 0.4) {
    return 'Moderate tension between engines — review individual test cards below.';
  }
  return 'High disagreement between engines (elevated conflict K) — manual verification advised.';
};

export default function ForensicSummaryCard({ analysisData }) {
  const [copied, setCopied] = useState(false);

  if (!analysisData || !analysisData.fusion_result) return null;

  const {
    file_name,
    media_type,
    image_analysis,
    video_analysis,
    audio_analysis,
    cross_modal_syncnet,
    fusion_result,
    triage_queue_id,
  } = analysisData;

  const riskScore = fusion_result.unified_risk_score ?? 0;
  const riskPct = Number(fusion_result.risk_percentage ?? riskScore * 100).toFixed(1);
  const decision = fusion_result.triage_decision || 'HUMAN_TRIAGE';
  const tLow = fusion_result.thresholds?.t_low ?? 0.3;
  const tHigh = fusion_result.thresholds?.t_high ?? 0.7;
  const masses = fusion_result.dempster_shafer_masses || {};
  const belFake = fusion_result.belief_fake ?? masses.Fake ?? 0;
  const omega = masses.Omega ?? 0;
  const plFake = fusion_result.plausibility_fake ?? belFake + omega;
  const conflictK = fusion_result.conflict_factor_k ?? 0;

  // Build test-by-test cards
  const tests = [];

  if (image_analysis) {
    const sp = getStatus(image_analysis.spatial_score, tLow, tHigh);
    tests.push({
      key: 'spatial',
      name: 'Spatial ResNet-50',
      score: image_analysis.spatial_score,
      status: sp,
      checked: 'Facial textures, edge seams, lighting consistency, and spatial artifacts at 224×224 resolution.',
      indicates:
        sp.level === 'high'
          ? 'Strong spatial cues associated with synthetic editing or face manipulation.'
          : sp.level === 'mid'
          ? 'Mild spatial irregularities detected — confirm visually with the Grad-CAM overlay.'
          : 'Spatial texture and structure appear consistent with authentic camera imagery.',
    });

    const fr = getStatus(image_analysis.frequency_score, tLow, tHigh);
    tests.push({
      key: 'fft',
      name: '2D FFT Spectrum',
      score: image_analysis.frequency_score,
      status: fr,
      checked: 'High-frequency radial energy ratio outside the central low-frequency disc.',
      indicates:
        fr.level === 'high'
          ? 'Elevated high-frequency energy typical of GAN or diffusion up-sampling layers.'
          : fr.level === 'mid'
          ? 'Slightly elevated spectral energy — can stem from heavy compression, sharpening, or synthesis.'
          : 'Frequency decay profile looks natural with no strong periodic grid anomaly.',
    });
  }

  if (video_analysis) {
    const vn = getStatus(video_analysis.neural_video_score, tLow, tHigh);
    tests.push({
      key: 'bilstm',
      name: 'BiLSTM Temporal',
      score: video_analysis.neural_video_score,
      status: vn,
      checked: `Frame-to-frame appearance and identity drift across ${video_analysis.total_frames_analyzed ?? 16} sampled frames using ResNet-18 + BiLSTM + Attention.`,
      indicates:
        vn.level === 'high'
          ? 'Strong temporal inconsistency across frames consistent with manipulated video.'
          : vn.level === 'mid'
          ? 'Mixed temporal signals — inspect the frame anomaly timeline for localized spikes.'
          : 'Frame sequence appears temporally coherent and consistent.',
    });

    const vf = getStatus(video_analysis.optical_flow_score, tLow, tHigh);
    tests.push({
      key: 'flow',
      name: 'Optical-Flow Motion',
      score: video_analysis.optical_flow_score,
      status: vf,
      checked: 'Dense Farnebäck motion magnitude smoothness between consecutive frame pairs.',
      indicates:
        vf.level === 'high'
          ? 'Erratic frame-to-frame motion jitter typical of frame-wise synthesis.'
          : vf.level === 'mid'
          ? 'Moderate motion variability — may reflect rapid camera movement or subtle flicker.'
          : 'Inter-frame motion flows smoothly with low jitter.',
    });
  }

  if (audio_analysis) {
    if (audio_analysis.rawnet_neural_score !== null && audio_analysis.rawnet_neural_score !== undefined) {
      const an = getStatus(audio_analysis.rawnet_neural_score, tLow, tHigh);
      tests.push({
        key: 'rawnet',
        name: 'RawNet2 Audio',
        score: audio_analysis.rawnet_neural_score,
        status: an,
        checked: 'Dual-branch 1D raw waveform and 2D 128-bin mel-spectrogram analysis over a 4-second clip.',
        indicates:
          an.level === 'high'
            ? 'Learned audio patterns strongly resemble synthetic or cloned speech.'
            : an.level === 'mid'
            ? 'Borderline voice-spoofing likelihood — listen closely and check the mel-spectrogram.'
            : 'Audio waveform and spectral profile appear consistent with natural speech.',
      });
    }

    if (audio_analysis.phase_vocoder_anomaly_score !== null && audio_analysis.phase_vocoder_anomaly_score !== undefined) {
      const ap = getStatus(audio_analysis.phase_vocoder_anomaly_score, tLow, tHigh);
      tests.push({
        key: 'phase',
        name: 'STFT Phase Check',
        score: audio_analysis.phase_vocoder_anomaly_score,
        status: ap,
        checked: 'Inter-frame STFT phase-difference variance for neural vocoder discontinuities.',
        indicates:
          ap.level === 'high'
            ? 'High phase irregularity typical of neural vocoder waveform reconstruction.'
            : ap.level === 'mid'
            ? 'Noticeable phase variance — could arise from noise, codecs, or synthetic speech.'
            : 'Phase progression across adjacent frames falls in the expected natural range.',
      });
    }
  }

  if (cross_modal_syncnet) {
    const sm = getStatus(cross_modal_syncnet.sync_mismatch_score, tLow, tHigh);
    tests.push({
      key: 'syncnet',
      name: 'SyncNet Lip-Sync',
      score: cross_modal_syncnet.sync_mismatch_score,
      status: sm,
      checked: 'Alignment between 5-frame lower-center lip movement and 24-MFCC speech embeddings.',
      indicates:
        sm.level === 'high'
          ? 'Strong lip-audio mismatch suggesting dubbed, replaced, or re-voiced video.'
          : sm.level === 'mid'
          ? 'Mild audio-visual offset — verify the speaker face is centered and clearly visible.'
          : 'Lip movements track closely with accompanying speech.',
    });
  }

  const flaggedCount = tests.filter((t) => t.status.flagged).length;

  // Overall takeaway callout
  let takeaway = {
    title: 'Uncertain — Human Review Advised',
    text: `Fused risk (${riskPct}%) sits inside the triage band (${(tLow * 100).toFixed(0)}%–${(tHigh * 100).toFixed(0)}%). Evidence is inconclusive for an automatic verdict.`,
    wrap: 'border-amber-500/35 bg-amber-500/10',
    accent: 'text-amber-300',
    icon: AlertTriangle,
    nextSteps: [
      triage_queue_id
        ? `Locate case ${triage_queue_id} in Triage Queue to record a final verdict.`
        : 'Escalate this item to an analyst for secondary inspection.',
      'Open Explainability Studio to compare visual heatmaps and frequency spectra.',
      'Check if compression, cropping, or off-center faces may have elevated uncertain cues.',
    ],
  };

  if (decision === 'FLAG') {
    takeaway = {
      title: 'High Risk — Likely Manipulated',
      text: `Fused risk (${riskPct}%) exceeds T-high (${(tHigh * 100).toFixed(0)}%). Multiple cues indicate possible synthetic generation or tampering.`,
      wrap: 'border-rose-500/40 bg-rose-500/10',
      accent: 'text-rose-300',
      icon: ShieldAlert,
      nextSteps: [
        'Hold or flag the media before distribution or publication.',
        'Inspect Explainability Studio to verify anomalies align with the face or audio.',
        'Cross-check original source metadata and provenance if available.',
      ],
    };
  } else if (decision === 'PASS') {
    takeaway = {
      title: 'Low Risk — Likely Authentic',
      text: `Fused risk (${riskPct}%) falls below T-low (${(tLow * 100).toFixed(0)}%). Detectors found minimal signs of manipulation.`,
      wrap: 'border-emerald-500/35 bg-emerald-500/10',
      accent: 'text-emerald-300',
      icon: ShieldCheck,
      nextSteps: [
        'No mandatory triage escalation is required under current thresholds.',
        'Spot-check Explainability Studio if the upload comes from an untrusted source.',
        'Re-evaluate with calibrated checkpoints when available.',
      ],
    };
  }

  const TakeawayIcon = takeaway.icon;

  const handleCopy = async () => {
    const lines = [
      `FINDINGS SUMMARY — ${file_name} (${media_type?.toUpperCase()})`,
      `${takeaway.title} (${flaggedCount}/${tests.length} Flagged)`,
      takeaway.text,
      `Certainty: [Bel=${belFake.toFixed(3)}, Pl=${plFake.toFixed(3)}], Ω=${omega.toFixed(3)}, K=${conflictK.toFixed(3)} — ${conflictSummary(conflictK)}`,
      '',
      ...tests.map(
        (t) => `• ${t.name} [${t.status.label} | ${Number(t.score).toFixed(3)}]: ${t.indicates}`
      ),
      '',
      'Next Steps:',
      ...takeaway.nextSteps.map((s) => `- ${s}`),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="studio-card rounded-3xl p-5 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-violet-400">
            FINDINGS SUMMARY
          </p>
          <h3 className="text-lg font-bold text-zinc-100 mt-0.5">
            What We Tested &amp; What It Means
          </h3>
        </div>
        <div className="flex items-center space-x-2 shrink-0">
          <span
            className={`font-mono text-[10px] font-bold px-2.5 py-1 rounded-full tabular-nums ${
              flaggedCount > 0 ? 'badge-borderline' : 'badge-authentic'
            }`}
          >
            {flaggedCount}/{tests.length} Flagged
          </span>
          <button
            onClick={handleCopy}
            title="Copy summary"
            className="p-2 rounded-full border border-white/[0.08] bg-zinc-900 hover:bg-zinc-800 text-zinc-300 transition-colors"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Overall Takeaway Callout */}
      <div className={`rounded-2xl border p-4 space-y-2 ${takeaway.wrap}`}>
        <div className="flex items-center space-x-2">
          <TakeawayIcon className={`w-4 h-4 shrink-0 ${takeaway.accent}`} />
          <span className={`text-sm font-bold ${takeaway.accent}`}>
            {takeaway.title}
          </span>
        </div>
        <p className="text-xs text-zinc-200 leading-relaxed">{takeaway.text}</p>
        <div className="pt-2 border-t border-white/[0.08] flex items-start space-x-2 text-[11px] text-zinc-400">
          <Info className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
          <span className="leading-relaxed">
            <strong className="text-zinc-200 font-mono">
              Ω={omega.toFixed(3)} · K={conflictK.toFixed(3)}
            </strong>{' '}
            — {conflictSummary(conflictK)} Belief interval{' '}
            <span className="font-mono text-zinc-200">
              [{belFake.toFixed(3)}, {plFake.toFixed(3)}]
            </span>
            .
          </span>
        </div>
      </div>

      {/* Test-by-Test Cards */}
      <div className="space-y-2.5">
        {tests.map((t) => (
          <div
            key={t.key}
            className="studio-card-soft rounded-2xl p-3.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center space-x-2 min-w-0">
                <span className="text-xs font-bold text-zinc-100 truncate">
                  {t.name}
                </span>
                <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                  {Number(t.score).toFixed(3)}
                </span>
              </div>
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${t.status.pill}`}
              >
                {t.status.label}
              </span>
            </div>
            <div className="space-y-1 text-[11px] leading-relaxed">
              <p className="text-zinc-400">
                <span className="font-semibold text-zinc-300">What we checked:</span>{' '}
                {t.checked}
              </p>
              <p className="text-zinc-300">
                <span className="font-semibold text-zinc-100">What it indicates:</span>{' '}
                {t.indicates}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Actionable Next Steps */}
      <div className="pt-3 border-t border-white/[0.07] space-y-2">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400 flex items-center space-x-1.5">
          <CheckSquare className="w-3.5 h-3.5 text-emerald-400" />
          <span>Recommended Next Steps</span>
        </p>
        <ul className="space-y-1.5">
          {takeaway.nextSteps.map((step, i) => (
            <li key={i} className="flex items-start space-x-2 text-xs text-zinc-300">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-violet-400 shrink-0" />
              <span className="leading-relaxed">{step}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
