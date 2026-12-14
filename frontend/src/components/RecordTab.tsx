import React, { useState } from 'react';
import { CATEGORIES, DEMO_SCENARIOS, LANG_CONFIG } from '../lib/constants';
import type {
  ClinicalCategory,
  DemoScenarioKey,
  DraftClinicalRecord,
  KeypadField,
  LangCode,
} from '../types/clinical';

interface RecordTabProps {
  lang: LangCode;
  isOnline: boolean;
  isListening: boolean;
  isExtracting: boolean;
  isSpeaking: boolean;
  voiceStateLabel: string;
  transcript: string;
  micNotice: string | null;
  waveformHeights: number[];
  draft: DraftClinicalRecord | null;
  retryCount: number;
  lastReadback: string;
  sarvamEnabled: boolean;
  onToggleMic: (isFollowUpEdit?: boolean) => void;
  onTriggerDemo: (key: DemoScenarioKey) => void;
  onOpenAllDemos: () => void;
  onSubmitManualText: (text: string) => void;
  onReplayReadback: () => void;
  onStopReadback: () => void;
  onChangeCategory: (category: ClinicalCategory) => void;
  onUpdateDraftIds: (patch: { phone?: string | null; abha_id?: string | null }) => void;
  onDiscardDraft: () => void;
  onOpenKeypad: (field: KeypadField) => void;
  onCommitDraft: (openEscalate: boolean) => void;
}

interface FieldTileProps {
  label: string;
  value: string;
  mono?: boolean;
  status?: 'normal' | 'warn' | 'high' | 'missing';
  actionLabel?: string;
  onAction?: () => void;
}

const FieldTile: React.FC<FieldTileProps> = ({
  label,
  value,
  mono = false,
  status = 'normal',
  actionLabel,
  onAction,
}) => {
  let boxClass = 'bg-paper border-hairline';
  let valClass = 'text-ink-primary';
  let badge: React.ReactNode = null;

  if (status === 'warn') {
    boxClass = 'bg-ochre-soft border-ochre';
    valClass = 'text-ochre';
    badge = <span className="font-mono text-[9px] font-semibold uppercase text-ochre">Verify</span>;
  } else if (status === 'high') {
    boxClass = 'bg-crimson-soft border-crimson-border';
    valClass = 'text-crimson';
    badge = <span className="font-mono text-[9px] font-semibold uppercase text-crimson">High</span>;
  } else if (status === 'missing') {
    boxClass = 'bg-ochre-soft border-ochre-border';
    valClass = 'text-ochre';
    badge = <span className="font-mono text-[9px] font-semibold uppercase text-ochre">Missing</span>;
  }

  return (
    <div
      onClick={onAction}
      className={`p-2.5 rounded-[8px] border ${boxClass} flex flex-col justify-between ${
        onAction ? 'cursor-pointer' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-tertiary">
          {label}
        </span>
        {badge}
      </div>
      <div
        className={`${mono ? 'font-mono' : 'font-sans'} text-[13px] font-semibold ${valClass} mt-1 truncate`}
      >
        {value || '—'}
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onAction();
          }}
          className="mt-2 w-full py-1 px-2 rounded-[6px] bg-ochre text-white text-[10px] font-semibold hover:bg-ochre/90 transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};

export const RecordTab: React.FC<RecordTabProps> = ({
  lang,
  isOnline,
  isListening,
  isExtracting,
  isSpeaking,
  voiceStateLabel,
  transcript,
  micNotice,
  waveformHeights,
  draft,
  retryCount,
  lastReadback,
  sarvamEnabled,
  onToggleMic,
  onTriggerDemo,
  onOpenAllDemos,
  onSubmitManualText,
  onReplayReadback,
  onStopReadback,
  onChangeCategory,
  onUpdateDraftIds,
  onDiscardDraft,
  onOpenKeypad,
  onCommitDraft,
}) => {
  const [manualInput, setManualInput] = useState('');
  const cfg = LANG_CONFIG[lang];

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = manualInput.trim();
    if (!trimmed) return;
    setManualInput('');
    onSubmitManualText(trimmed);
  };

  const renderLiveSheet = () => {
    if (!draft) return null;

    const cat = CATEGORIES[draft.category] || CATEGORIES.general;
    const bpIssue = draft.confidence_issues.find((i) => i.field === 'bp');
    const bpMissing = draft.missing_fields.some((m) => m.field === 'bp');
    const bpHigh =
      !bpIssue &&
      draft.bp_systolic !== null &&
      draft.bp_diastolic !== null &&
      (draft.bp_systolic >= 140 || draft.bp_diastolic >= 90);
    const sugarHigh = draft.rbs !== null && (draft.rbs >= 200 || draft.rbs < 70);
    const tempHigh = draft.temp_f !== null && draft.temp_f >= 102;
    const spo2Low = draft.spo2_pct !== null && draft.spo2_pct < 94;
    const hbLow = draft.hb !== null && draft.hb < 7.0;

    const supplies = [...(draft.stock_needed || [])];
    if (
      draft.med_adherence &&
      !supplies.some((x) =>
        x.toLowerCase().includes(draft.med_adherence!.toLowerCase().split(' ')[0])
      )
    ) {
      supplies.push(draft.med_adherence);
    }

    return (
      <div className="space-y-3">
        {/* Triage Status Banner */}
        {draft.risk_level === 'VERIFY' ? (
          <div className="rounded-[12px] border border-ochre-border bg-ochre-soft p-3.5">
            <div className="flex items-start gap-2.5">
              <svg
                className="w-4 h-4 text-ochre shrink-0 mt-0.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-ochre">
                  Verification Required · Record Held
                </div>
                <p className="text-[12px] text-ink-primary mt-0.5 leading-snug">
                  {draft.risk_reason}
                </p>
              </div>
            </div>
          </div>
        ) : draft.risk_level === 'HIGH_RISK' ? (
          <div className="rounded-[12px] border border-crimson-border bg-crimson-soft p-3.5">
            <div className="flex items-start gap-2.5">
              <svg
                className="w-4 h-4 text-crimson shrink-0 mt-0.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-crimson">
                  High-Risk Escalation · {cat.shortLabel}
                </div>
                <p className="text-[12px] font-medium text-ink-primary mt-0.5 leading-snug">
                  {draft.risk_reason}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-[12px] border border-sage-border bg-sage-soft p-3.5">
            <div className="flex items-start gap-2.5">
              <svg
                className="w-4 h-4 text-sage shrink-0 mt-0.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-sage">
                  Verified · Ready for {cat.shortLabel} Register
                </div>
                <p className="text-[12px] text-ink-primary mt-0.5 leading-snug">
                  {draft.risk_reason}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Spoken Readback Bar */}
        <div className="bg-surface border border-hairline rounded-[12px] p-3.5">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full ${
                  isSpeaking ? 'bg-crimson animate-pulse' : 'bg-pine'
                }`}
              />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                {isSpeaking ? 'Speaking Readback...' : 'Spoken Readback'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onReplayReadback}
                className="px-2 py-1 rounded-[6px] bg-paper hover:bg-hairline/70 border border-hairline text-[11px] font-semibold text-ink-primary transition-colors"
              >
                Replay
              </button>
              {isSpeaking && (
                <button
                  type="button"
                  onClick={onStopReadback}
                  className="px-2 py-1 rounded-[6px] bg-crimson-soft border border-crimson-border text-[11px] font-semibold text-crimson transition-colors"
                >
                  Stop
                </button>
              )}
            </div>
          </div>
          <p className="text-[12px] text-ink-primary leading-relaxed">{lastReadback}</p>
        </div>

        {/* Structured Clinical Record Card */}
        <div className="bg-surface border border-hairline rounded-[12px] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-hairline">
            <div className="flex items-center gap-2 min-w-0">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${cat.dotClass}`} />
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-ink-primary truncate">{cat.label}</div>
                <div className="font-mono text-[10px] text-ink-tertiary truncate">
                  {draft.engine_used} · Auto-Routed
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <select
                value={draft.category}
                aria-label="Change clinical category"
                onChange={(e) => onChangeCategory(e.target.value as ClinicalCategory)}
                className="text-[11px] font-medium bg-paper border border-hairline rounded-[6px] px-2 py-1 text-ink-secondary focus:outline-none focus:border-pine"
              >
                <option value="maternal">Maternal</option>
                <option value="child">Child</option>
                <option value="ncd">NCD</option>
                <option value="general">General</option>
              </select>
              <button
                type="button"
                onClick={onDiscardDraft}
                className="p-1.5 rounded-[6px] bg-paper hover:bg-hairline/60 border border-hairline text-ink-secondary hover:text-ink-primary"
                title="Discard current draft"
                aria-label="Discard current draft"
              >
                <svg
                  className="w-3.5 h-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          </div>

          {/* Dynamic Category-Specific Vitals Grid */}
          <div className="grid grid-cols-2 gap-2">
            <FieldTile
              label="Patient Name"
              value={draft.patient_name || 'Missing'}
              status={
                draft.missing_fields.some((m) => m.field === 'patient_name')
                  ? 'missing'
                  : 'normal'
              }
            />
            <FieldTile label="Ward / Area" value={draft.ward} mono />

            {draft.category === 'maternal' && (
              <>
                <FieldTile
                  label={draft.postnatal_days ? 'Postnatal Stage' : 'Gestation'}
                  value={
                    draft.postnatal_days
                      ? `Day ${draft.postnatal_days} PNC`
                      : draft.gestation_months
                        ? `${draft.gestation_months} Months ANC`
                        : 'Not stated'
                  }
                  mono
                  status={
                    draft.confidence_issues.some((i) => i.field === 'gestation_months')
                      ? 'warn'
                      : 'normal'
                  }
                  actionLabel={
                    draft.confidence_issues.some((i) => i.field === 'gestation_months')
                      ? 'Fix Month'
                      : undefined
                  }
                  onAction={() => onOpenKeypad('gestation_months')}
                />
                <FieldTile
                  label="Blood Pressure"
                  value={
                    draft.bp_systolic !== null && draft.bp_diastolic !== null
                      ? `${draft.bp_systolic}/${draft.bp_diastolic} mmHg`
                      : 'Missing'
                  }
                  mono
                  status={
                    bpIssue ? 'warn' : bpMissing ? 'missing' : bpHigh ? 'high' : 'normal'
                  }
                  actionLabel={bpIssue ? `Fix BP (${retryCount}/2 retries)` : undefined}
                  onAction={() => onOpenKeypad('bp')}
                />
                {draft.hb !== null && (
                  <FieldTile
                    label="Hemoglobin (Hb)"
                    value={`${draft.hb} g/dL`}
                    mono
                    status={hbLow ? 'high' : 'normal'}
                  />
                )}
              </>
            )}

            {draft.category === 'child' && (
              <>
                <FieldTile label="Child Age" value={draft.age_text || 'Not stated'} mono />
                <FieldTile
                  label="Weight"
                  value={draft.weight_kg !== null ? `${draft.weight_kg} kg` : 'Not stated'}
                  mono
                />
                <FieldTile
                  label="Temperature"
                  value={draft.temp_f !== null ? `${draft.temp_f} °F` : 'Not stated'}
                  mono
                  status={tempHigh ? 'high' : 'normal'}
                  onAction={() => onOpenKeypad('temp_f')}
                />
                <FieldTile
                  label="Immunization"
                  value={draft.vaccine_status || 'Up to date / None noted'}
                  status={
                    draft.vaccine_status && /due/i.test(draft.vaccine_status)
                      ? 'warn'
                      : 'normal'
                  }
                />
              </>
            )}

            {draft.category === 'ncd' && (
              <>
                <FieldTile label="Patient Age" value={draft.age_text || 'Adult 30+'} mono />
                <FieldTile
                  label="Blood Sugar (RBS)"
                  value={draft.rbs !== null ? `${draft.rbs} mg/dL` : 'Not stated'}
                  mono
                  status={sugarHigh ? 'high' : 'normal'}
                  onAction={() => onOpenKeypad('rbs')}
                />
                <FieldTile
                  label="Blood Pressure"
                  value={
                    draft.bp_systolic !== null && draft.bp_diastolic !== null
                      ? `${draft.bp_systolic}/${draft.bp_diastolic} mmHg`
                      : 'Not stated'
                  }
                  mono
                  status={bpIssue ? 'warn' : bpHigh ? 'high' : 'normal'}
                  actionLabel={bpIssue ? `Fix BP (${retryCount}/2 retries)` : undefined}
                  onAction={() => onOpenKeypad('bp')}
                />
                <FieldTile
                  label="Med Adherence"
                  value={draft.med_adherence || 'Regular / Not stated'}
                  status={draft.med_adherence ? 'warn' : 'normal'}
                />
              </>
            )}

            {draft.category === 'general' && (
              <>
                <FieldTile label="Patient Age" value={draft.age_text || 'Not stated'} mono />
                <FieldTile
                  label="Temperature"
                  value={draft.temp_f !== null ? `${draft.temp_f} °F` : 'Not stated'}
                  mono
                  status={tempHigh ? 'high' : 'normal'}
                  onAction={() => onOpenKeypad('temp_f')}
                />
                <FieldTile
                  label="Oxygen (SpO2)"
                  value={draft.spo2_pct !== null ? `SpO2 ${draft.spo2_pct}%` : 'Not stated'}
                  mono
                  status={spo2Low ? 'high' : 'normal'}
                  onAction={() => onOpenKeypad('spo2_pct')}
                />
                <FieldTile
                  label="Fever Duration"
                  value={draft.fever_days !== null ? `${draft.fever_days} days` : 'Not stated'}
                  mono
                  status={draft.fever_days !== null && draft.fever_days >= 5 ? 'high' : 'normal'}
                />
              </>
            )}
          </div>

          {/* Optional Longitudinal Linking (Phone / ABHA ID) */}
          <div className="grid grid-cols-2 gap-2">
            <input
              type="tel"
              value={draft.phone || ''}
              onChange={(e) => onUpdateDraftIds({ phone: e.target.value || null })}
              placeholder="Phone (optional)"
              className="px-2.5 py-1.5 rounded-[6px] bg-paper border border-hairline font-mono text-[11px] text-ink-primary placeholder:text-ink-tertiary focus:outline-none focus:border-pine"
            />
            <input
              type="text"
              value={draft.abha_id || ''}
              onChange={(e) => onUpdateDraftIds({ abha_id: e.target.value || null })}
              placeholder="ABHA ID (optional)"
              className="px-2.5 py-1.5 rounded-[6px] bg-paper border border-hairline font-mono text-[11px] text-ink-primary placeholder:text-ink-tertiary focus:outline-none focus:border-pine"
            />
          </div>

          {/* Symptoms & Supplies */}
          <div className="space-y-2 pt-1">
            <div className="bg-paper border border-hairline rounded-[8px] p-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-tertiary mb-1.5">
                Clinical Findings & Symptoms
              </div>
              <div className="flex flex-wrap gap-1.5">
                {draft.symptoms.length > 0 ? (
                  draft.symptoms.map((s) => (
                    <span
                      key={s}
                      className={`px-2 py-1 rounded-[6px] text-[11px] font-medium border ${
                        draft.risk_level === 'HIGH_RISK'
                          ? 'bg-crimson-soft border-crimson-border text-crimson'
                          : 'bg-surface border-hairline text-ink-primary'
                      }`}
                    >
                      {s}
                    </span>
                  ))
                ) : (
                  <span className="text-[11px] text-ink-tertiary">No danger symptoms reported</span>
                )}
              </div>
            </div>

            <div className="bg-paper border border-hairline rounded-[8px] p-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-tertiary mb-1.5">
                {draft.category === 'ncd'
                  ? 'Medication Refills / Adherence'
                  : 'Supplies / Stock Needed'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {supplies.length > 0 ? (
                  supplies.map((s) => (
                    <span
                      key={s}
                      className="px-2 py-1 rounded-[6px] text-[11px] font-medium bg-surface border border-hairline text-pine"
                    >
                      {s}
                    </span>
                  ))
                ) : (
                  <span className="text-[11px] text-ink-tertiary">None noted</span>
                )}
              </div>
            </div>
          </div>

          {/* Vernacular Normalization Chips */}
          {draft.mapped_terms.length > 0 && (
            <div className="pt-2 border-t border-hairline">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-tertiary mb-1.5">
                Vernacular Normalization
              </div>
              <div className="flex flex-wrap gap-1.5">
                {draft.mapped_terms.map((m) => (
                  <span
                    key={`${m.raw}-${m.clinical}`}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-paper border border-hairline text-[11px]"
                  >
                    <span className="text-ink-secondary">"{m.raw}"</span>
                    <span className="font-mono text-ink-tertiary">-&gt;</span>
                    <span className="font-semibold text-ink-primary">{m.clinical}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Targeted Voice Edit & Commit Card */}
        <div className="bg-surface border border-hairline rounded-[12px] p-3.5 space-y-2.5">
          <button
            type="button"
            onClick={() => onToggleMic(true)}
            className="w-full py-2.5 px-3 rounded-[8px] bg-paper hover:bg-hairline/50 border border-frame text-ink-primary text-[12px] font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <svg
              className="w-4 h-4 text-pine shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" y1="19" x2="12" y2="22" />
            </svg>
            <span className="truncate">
              {bpIssue
                ? `Say "BP ${bpIssue.suggested_a} by ${bpIssue.suggested_b}" or "Haan"`
                : draft.risk_level === 'VERIFY'
                  ? `Speak Missing ${draft.missing_fields[0]?.label || 'Detail'}`
                  : 'Speak Confirm ("Haan, save karo") or Voice Edit'}
            </span>
          </button>

          {/* Contextual Quick Voice Edits */}
          <div className="flex flex-wrap gap-1.5">
            {bpIssue ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onSubmitManualText(`BP ${bpIssue.suggested_a} by ${bpIssue.suggested_b} hai`)
                  }
                  className="px-2.5 py-1.5 rounded-[6px] bg-ochre-soft border border-ochre-border text-[11px] font-semibold text-ochre hover:bg-ochre-border/40"
                >
                  Say: "BP {bpIssue.suggested_a} by {bpIssue.suggested_b} hai"
                </button>
                <button
                  type="button"
                  onClick={() => onSubmitManualText('BP 145 by 195')}
                  className="px-2.5 py-1.5 rounded-[6px] bg-paper border border-hairline text-[11px] font-medium text-ink-secondary hover:text-ink-primary"
                >
                  Test Failed Retry ({retryCount}/2)
                </button>
                <button
                  type="button"
                  onClick={() => onOpenKeypad('bp')}
                  className="px-2.5 py-1.5 rounded-[6px] bg-surface border border-frame text-[11px] font-semibold text-ink-primary"
                >
                  Open Keypad
                </button>
              </>
            ) : draft.risk_level === 'VERIFY' ? (
              draft.missing_fields[0]?.field === 'bp' ? (
                <button
                  type="button"
                  onClick={() => onSubmitManualText('BP 120 by 80 hai')}
                  className="px-2.5 py-1.5 rounded-[6px] bg-paper border border-hairline text-[11px] font-semibold text-ink-primary"
                >
                  Say: "BP 120 by 80 hai"
                </button>
              ) : null
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onSubmitManualText('Ward 4 nahi, Ward 6 hai')}
                  className="px-2.5 py-1.5 rounded-[6px] bg-paper border border-hairline text-[11px] font-medium text-ink-primary hover:bg-hairline/50"
                >
                  Voice Edit: "Ward 4 nahi, Ward 6 hai"
                </button>
                <button
                  type="button"
                  onClick={() => onSubmitManualText('Haan, save karo')}
                  className="px-2.5 py-1.5 rounded-[6px] bg-pine-soft border border-pine/20 text-[11px] font-semibold text-pine"
                >
                  Confirm: "Haan, save karo"
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            disabled={draft.risk_level === 'VERIFY'}
            onClick={() => onCommitDraft(draft.risk_level === 'HIGH_RISK')}
            className={
              draft.risk_level === 'VERIFY'
                ? 'w-full py-3 px-4 rounded-[8px] text-[13px] font-semibold text-ochre bg-ochre-soft border border-ochre-border cursor-not-allowed flex items-center justify-center'
                : draft.risk_level === 'HIGH_RISK'
                  ? 'w-full py-3 px-4 rounded-[8px] text-[13px] font-semibold text-white bg-crimson hover:bg-crimson/90 transition-colors flex items-center justify-center gap-2'
                  : 'w-full py-3 px-4 rounded-[8px] text-[13px] font-semibold text-white bg-pine hover:bg-pine-hover transition-colors flex items-center justify-center gap-2'
            }
          >
            {draft.risk_level === 'VERIFY'
              ? 'Verify Flagged Vital Before Saving'
              : draft.risk_level === 'HIGH_RISK'
                ? `Save to ${cat.shortLabel} Register & Escalate to PHC`
                : `Confirm & Save to ${cat.shortLabel} Register`}
          </button>
        </div>
      </div>
    );
  };

  return (
    <section className="space-y-3.5">
      {/* Voice Capture Instrument Card */}
      <div className="bg-surface border border-hairline rounded-[12px] p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-[13px] font-semibold text-ink-primary tracking-tight">
              Universal Voice Intake
            </h2>
            <p className="text-[11px] text-ink-secondary mt-0.5">
              Auto-routes to Maternal, Child, NCD, or General
              {sarvamEnabled && isOnline ? ' · Sarvam STT ready' : ''}
            </p>
          </div>
          <span
            className={`font-mono text-[10px] font-medium uppercase tracking-wider px-2 py-1 rounded-[6px] border ${
              isListening
                ? 'bg-crimson-soft border-crimson-border text-crimson font-semibold'
                : 'bg-paper border-hairline text-ink-secondary'
            }`}
          >
            {voiceStateLabel}
          </span>
        </div>

        {/* Tactile Mic Trigger */}
        <div className="flex flex-col items-center py-3">
          <div className="relative flex items-center justify-center w-36 h-36">
            {isListening && (
              <span className="absolute inset-0 rounded-full border-2 border-crimson/40 animate-ping" />
            )}
            <span className="absolute inset-2 rounded-full border border-hairline" />

            <button
              type="button"
              onClick={() => onToggleMic(false)}
              className={`relative z-10 w-28 h-28 rounded-full text-white border-4 border-paper flex flex-col items-center justify-center gap-1.5 transition-all active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-pine focus:ring-offset-2 ${
                isListening
                  ? 'bg-crimson hover:bg-crimson/90'
                  : 'bg-pine hover:bg-pine-hover'
              }`}
              aria-label="Tap to record patient visit by voice"
            >
              {isListening ? (
                <svg
                  className="w-7 h-7"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
                </svg>
              ) : (
                <svg
                  className="w-8 h-8"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                  <line x1="12" y1="19" x2="12" y2="22" />
                  <line x1="8" y1="22" x2="16" y2="22" />
                </svg>
              )}
              <span className="text-[11px] font-semibold tracking-wide uppercase">
                {isListening ? cfg.listenLabel : cfg.speakLabel}
              </span>
            </button>
          </div>

          {/* 16-Bar Live Web Audio Waveform */}
          <div
            className="flex items-end justify-center gap-1 h-7 mt-2 mb-3 w-full max-w-[220px]"
            aria-hidden="true"
          >
            {waveformHeights.map((h, idx) => (
              <span
                key={idx}
                style={{ height: `${h}px` }}
                className={`w-1.5 rounded-full transition-all duration-75 ${
                  isListening ? 'bg-pine' : 'bg-hairline'
                }`}
              />
            ))}
          </div>

          <p className="text-[12px] text-ink-secondary text-center leading-relaxed max-w-[320px]">
            {cfg.guide}
          </p>
        </div>

        {/* Live Transcript Box */}
        <div className="bg-paper border border-hairline rounded-[8px] p-3 mt-1">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-tertiary">
              Transcript
            </span>
            <span className="font-mono text-[10px] text-ink-tertiary">{cfg.locale}</span>
          </div>
          <p
            className={`text-[13px] leading-relaxed min-h-[38px] ${
              transcript && transcript !== 'Waiting for voice input...'
                ? isListening
                  ? 'text-pine font-medium'
                  : 'text-ink-primary font-medium'
                : 'text-ink-secondary'
            }`}
          >
            {transcript}
          </p>
        </div>

        {micNotice && (
          <div className="mt-2.5 px-3 py-2 rounded-[8px] bg-ochre-soft border border-ochre-border text-[11px] font-medium text-ochre leading-snug">
            {micNotice}
          </div>
        )}

        {/* Quick Test Voice Chip Strip (5 Scenarios) */}
        {!draft && (
          <div className="mt-3 pt-3 border-t border-hairline">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-medium text-ink-secondary">
                Quick test voice...
              </span>
              <button
                type="button"
                onClick={onOpenAllDemos}
                className="text-[11px] font-semibold text-pine hover:underline"
              >
                All demos
              </button>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {DEMO_SCENARIOS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onTriggerDemo(item.key)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] border text-[11px] font-medium transition-colors ${
                    item.key === 'noisy_bp'
                      ? 'bg-ochre-soft hover:bg-ochre-border/40 border-ochre-border text-ochre'
                      : 'bg-paper hover:bg-hairline/60 border-hairline text-ink-primary'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${item.dotClass}`} />
                  <span>{item.chipLabel}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Manual Simulation / Voice Edit Form */}
        <form
          onSubmit={handleManualSubmit}
          className="mt-3 pt-3 border-t border-hairline flex items-center gap-2"
        >
          <input
            type="text"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder='Simulate spoken note or edit (e.g. "Ward 4 nahi, Ward 6 hai")'
            className="flex-1 min-w-0 px-3 py-2 rounded-[8px] bg-paper border border-hairline text-[12px] text-ink-primary placeholder:text-ink-tertiary focus:outline-none focus:border-pine focus:bg-surface transition-colors"
          />
          <button
            type="submit"
            className="shrink-0 px-3.5 py-2 rounded-[8px] bg-ink-primary hover:bg-ink-primary/90 text-white text-[12px] font-semibold transition-colors"
          >
            Run
          </button>
        </form>
      </div>

      {/* Processing Indicator Card */}
      {isExtracting && (
        <div className="bg-surface border border-hairline rounded-[12px] p-4 flex items-center gap-3">
          <svg
            className="w-5 h-5 text-pine animate-spin shrink-0"
            viewBox="0 0 24 24"
            fill="none"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="3"
            />
            <path
              className="opacity-85"
              fill="currentColor"
              d="M4 12a8 8 0 0 1 8-8V0C5.373 0 0 5.373 0 12h4z"
            />
          </svg>
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-ink-primary">
              {isOnline
                ? 'Classifying & extracting clinical fields...'
                : 'Extracting via On-Device Offline Engine...'}
            </div>
            <div className="text-[11px] text-ink-secondary">
              Extracting vitals, colloquial terms, and NHM triage rules
            </div>
          </div>
        </div>
      )}

      {/* Auto-Routed Live Clinical Sheet */}
      {renderLiveSheet()}
    </section>
  );
};
