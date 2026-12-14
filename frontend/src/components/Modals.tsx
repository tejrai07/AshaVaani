import React, { useEffect, useState } from 'react';
import { CATEGORIES, DEMO_SCENARIOS } from '../lib/constants';
import { buildPhcReferralText, formatTimeShort, formatVitalPills } from '../lib/export';
import type {
  DemoScenarioKey,
  DraftClinicalRecord,
  KeypadField,
  VisitRecord,
} from '../types/clinical';

// ---------------------------------------------------------------------------
// 1. Settings & Demo Drawer
// ---------------------------------------------------------------------------
interface SettingsSheetProps {
  open: boolean;
  isOnline: boolean;
  isMuted: boolean;
  geminiEnabled: boolean;
  onClose: () => void;
  onToggleOffline: () => void;
  onToggleMute: () => void;
  onSelectDemo: (key: DemoScenarioKey) => void;
  onResetDemo: () => void;
}

export const SettingsSheet: React.FC<SettingsSheetProps> = ({
  open,
  isOnline,
  isMuted,
  geminiEnabled,
  onClose,
  onToggleOffline,
  onToggleMute,
  onSelectDemo,
  onResetDemo,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-ink-primary/40 flex justify-end">
      <div className="flex-1" onClick={onClose} />
      <div className="w-full max-w-[360px] bg-surface h-full border-l border-frame flex flex-col overflow-hidden">
        <div className="px-4 py-3.5 border-b border-hairline flex items-center justify-between">
          <div>
            <h2 className="text-[14px] font-bold text-ink-primary">Demo & Settings</h2>
            <p className="text-[11px] text-ink-secondary">
              Field simulation & voice test scenarios
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-[8px] bg-paper border border-hairline flex items-center justify-center text-ink-secondary hover:text-ink-primary"
            aria-label="Close Demo and Settings"
          >
            <svg
              className="w-4 h-4"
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

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          <div className="space-y-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-ink-tertiary">
              Device & Voice Controls
            </div>

            <div className="flex items-center justify-between p-3 rounded-[10px] bg-paper border border-hairline">
              <div>
                <div className="text-[12px] font-semibold text-ink-primary">
                  Offline Mode Simulation
                </div>
                <div className="text-[11px] text-ink-secondary">
                  {isOnline
                    ? geminiEnabled
                      ? 'Online · Gemini cloud extractor active'
                      : 'Online · On-device zero-key engine'
                    : 'Offline · On-device NLP & IndexedDB queue'}
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleOffline}
                className={
                  isOnline
                    ? 'px-3 py-1.5 rounded-[8px] text-[11px] font-semibold bg-surface border border-hairline text-ink-primary hover:bg-paper transition-colors'
                    : 'px-3 py-1.5 rounded-[8px] text-[11px] font-semibold bg-ochre text-white border border-ochre hover:bg-ochre/90 transition-colors'
                }
              >
                {isOnline ? 'Go Offline' : 'Go Online'}
              </button>
            </div>

            <div className="flex items-center justify-between p-3 rounded-[10px] bg-paper border border-hairline">
              <div>
                <div className="text-[12px] font-semibold text-ink-primary">
                  Spoken Readback (TTS)
                </div>
                <div className="text-[11px] text-ink-secondary">
                  {isMuted ? 'Audio readback muted' : 'Audio confirmation enabled'}
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleMute}
                className="px-3 py-1.5 rounded-[8px] text-[11px] font-semibold bg-surface border border-hairline text-ink-primary hover:bg-paper transition-colors"
              >
                {isMuted ? 'Unmute' : 'Mute'}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-ink-tertiary">
              5 One-Click Voice Scenarios
            </div>

            {DEMO_SCENARIOS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelectDemo(item.key)}
                className={`w-full text-left p-3 rounded-[10px] border transition-colors ${
                  item.key === 'noisy_bp'
                    ? 'bg-ochre-soft hover:bg-ochre-border/40 border-ochre-border'
                    : 'bg-surface hover:bg-paper border-hairline'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 text-[12px] font-semibold ${
                      item.key === 'noisy_bp' ? 'text-ochre' : 'text-ink-primary'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${item.dotClass}`} />
                    {item.title}
                  </span>
                  <span
                    className={`font-mono text-[10px] font-semibold ${
                      item.badgeTone === 'crimson'
                        ? 'text-crimson'
                        : item.badgeTone === 'ochre'
                          ? 'text-ochre'
                          : item.badgeTone === 'child'
                            ? 'text-cat-child'
                            : 'text-sage'
                    }`}
                  >
                    {item.badgeText}
                  </span>
                </div>
                <p className="text-[11px] text-ink-secondary mt-1 line-clamp-2">
                  "{item.transcript}"
                </p>
              </button>
            ))}
          </div>

          <div className="pt-3 border-t border-hairline">
            <button
              type="button"
              onClick={onResetDemo}
              className="w-full py-2.5 px-3 rounded-[8px] bg-paper hover:bg-hairline/70 border border-hairline text-[12px] font-semibold text-ink-primary transition-colors"
            >
              Reset Pre-Seeded Field Register (4 Records)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. Tactile Single-Field Numeric Keypad Modal
// ---------------------------------------------------------------------------
interface KeypadModalProps {
  open: boolean;
  field: KeypadField;
  draft: DraftClinicalRecord | null;
  onClose: () => void;
  onApplyBp: (sys: number, dia: number) => void;
  onApplySingle: (field: Exclude<KeypadField, 'bp'>, value: number) => void;
}

export const KeypadModal: React.FC<KeypadModalProps> = ({
  open,
  field,
  draft,
  onClose,
  onApplyBp,
  onApplySingle,
}) => {
  const [activeSlot, setActiveSlot] = useState<'a' | 'b'>('b');
  const [bufA, setBufA] = useState('');
  const [bufB, setBufB] = useState('');
  const [singleBuf, setSingleBuf] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !draft) return;
    setErrorText(null);
    if (field === 'bp') {
      const issue = draft.confidence_issues.find((i) => i.field === 'bp');
      setBufA(String(issue?.suggested_a ?? draft.bp_systolic ?? 145));
      setBufB(String(issue?.suggested_b ?? draft.bp_diastolic ?? 95));
      setActiveSlot('b');
    } else {
      const val = draft[field];
      setSingleBuf(val !== null && val !== undefined ? String(val) : '');
    }
  }, [open, field, draft]);

  if (!open || !draft) return null;

  const pressKey = (k: string) => {
    setErrorText(null);
    if (field === 'bp') {
      const getter = activeSlot === 'a' ? bufA : bufB;
      const setter = activeSlot === 'a' ? setBufA : setBufB;
      if (k === 'clear') setter('');
      else if (k === 'back') setter(getter.slice(0, -1));
      else if (getter.length < 3) setter(getter + k);
    } else {
      if (k === 'clear') setSingleBuf('');
      else if (k === 'back') setSingleBuf(singleBuf.slice(0, -1));
      else if (singleBuf.length < 4) setSingleBuf(singleBuf + k);
    }
  };

  const handleApply = () => {
    if (field === 'bp') {
      const s = parseInt(bufA, 10);
      const dia = parseInt(bufB, 10);
      if (
        Number.isNaN(s) ||
        Number.isNaN(dia) ||
        dia >= s ||
        s < 60 ||
        s > 260 ||
        dia < 30 ||
        dia > 150
      ) {
        setErrorText('Systolic (60-260) must be higher than Diastolic (30-150).');
        return;
      }
      onApplyBp(s, dia);
      return;
    }

    const num = parseFloat(singleBuf);
    if (Number.isNaN(num)) {
      setErrorText('Enter a valid number.');
      return;
    }
    if (field === 'gestation_months' && (num < 1 || num > 10)) {
      setErrorText('Enter a valid gestation month (1 to 10).');
      return;
    }
    if (field === 'rbs' && (num < 25 || num > 700)) {
      setErrorText('Enter blood sugar between 25 and 700 mg/dL.');
      return;
    }
    if (field === 'temp_f' && (num < 94 || num > 108)) {
      setErrorText('Enter temperature between 94 and 108 °F.');
      return;
    }
    if (field === 'spo2_pct' && (num < 50 || num > 100)) {
      setErrorText('Enter SpO2 between 50% and 100%.');
      return;
    }
    onApplySingle(field, num);
  };

  const singleLabels: Record<Exclude<KeypadField, 'bp'>, string> = {
    gestation_months: 'Gestation Months (1-10)',
    rbs: 'Blood Sugar (mg/dL)',
    temp_f: 'Temperature (°F)',
    spo2_pct: 'Oxygen Saturation (SpO2 %)',
  };

  return (
    <div className="fixed inset-0 z-50 bg-ink-primary/50 flex items-end sm:items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-[360px] bg-surface border border-frame rounded-[14px] overflow-hidden">
        <div className="px-4 py-3 bg-ochre-soft border-b border-ochre-border flex items-center justify-between">
          <div>
            <h3 className="text-[13px] font-bold text-ochre">
              {field === 'bp' ? 'Verify Blood Pressure (mmHg)' : 'Verify Clinical Value'}
            </h3>
            <p className="text-[11px] text-ink-secondary">
              Single-field tactile fallback · Rest of record untouched
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-[6px] bg-surface border border-ochre-border flex items-center justify-center text-ochre"
            aria-label="Close keypad"
          >
            <svg
              className="w-3.5 h-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="p-4 space-y-3">
          {field === 'bp' ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setActiveSlot('a')}
                className={
                  activeSlot === 'a'
                    ? 'p-2.5 rounded-[8px] border-2 border-ochre bg-ochre-soft text-center'
                    : 'p-2.5 rounded-[8px] border border-hairline bg-paper text-center'
                }
              >
                <div
                  className={`text-[10px] font-semibold uppercase tracking-wider ${
                    activeSlot === 'a' ? 'text-ochre' : 'text-ink-secondary'
                  }`}
                >
                  Systolic
                </div>
                <div className="font-mono text-[22px] font-semibold text-ink-primary mt-0.5">
                  {bufA || '—'}
                </div>
              </button>
              <button
                type="button"
                onClick={() => setActiveSlot('b')}
                className={
                  activeSlot === 'b'
                    ? 'p-2.5 rounded-[8px] border-2 border-ochre bg-ochre-soft text-center'
                    : 'p-2.5 rounded-[8px] border border-hairline bg-paper text-center'
                }
              >
                <div
                  className={`text-[10px] font-semibold uppercase tracking-wider ${
                    activeSlot === 'b' ? 'text-ochre' : 'text-ink-secondary'
                  }`}
                >
                  Diastolic
                </div>
                <div className="font-mono text-[22px] font-semibold text-ink-primary mt-0.5">
                  {bufB || '—'}
                </div>
              </button>
            </div>
          ) : (
            <div className="p-3 rounded-[8px] border-2 border-ochre bg-ochre-soft text-center">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-ochre">
                {singleLabels[field]}
              </div>
              <div className="font-mono text-[24px] font-semibold text-ink-primary mt-0.5">
                {singleBuf || '—'}
              </div>
            </div>
          )}

          {errorText && (
            <div className="text-[11px] font-medium text-crimson bg-crimson-soft border border-crimson-border rounded-[8px] px-3 py-2 text-center">
              {errorText}
            </div>
          )}

          <div className="grid grid-cols-3 gap-1.5">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => pressKey(digit)}
                className="py-3 rounded-[8px] bg-paper hover:bg-hairline border border-hairline font-mono text-[18px] font-semibold text-ink-primary"
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              onClick={() => pressKey('clear')}
              className="py-3 rounded-[8px] bg-ochre-soft hover:bg-ochre-border/60 border border-ochre-border text-[12px] font-semibold text-ochre"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => pressKey('0')}
              className="py-3 rounded-[8px] bg-paper hover:bg-hairline border border-hairline font-mono text-[18px] font-semibold text-ink-primary"
            >
              0
            </button>
            <button
              type="button"
              onClick={() => pressKey('back')}
              className="py-3 rounded-[8px] bg-paper hover:bg-hairline border border-hairline text-[12px] font-semibold text-ink-secondary"
            >
              Del
            </button>
          </div>

          <button
            type="button"
            onClick={handleApply}
            className="w-full py-3 rounded-[8px] bg-pine hover:bg-pine-hover text-white text-[13px] font-semibold transition-colors"
          >
            Apply & Re-Run Clinical Triage
          </button>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. Patient Detail Modal
// ---------------------------------------------------------------------------
interface DetailModalProps {
  record: VisitRecord | null;
  onClose: () => void;
  onOpenPhc: (record: VisitRecord) => void;
}

export const DetailModal: React.FC<DetailModalProps> = ({
  record,
  onClose,
  onOpenPhc,
}) => {
  if (!record) return null;

  const cat = CATEGORIES[record.category] || CATEGORIES.general;
  const vitals = formatVitalPills(record);

  return (
    <div className="fixed inset-0 z-50 bg-ink-primary/50 flex items-end sm:items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-[390px] bg-surface border border-frame rounded-[14px] overflow-hidden max-h-[85vh] flex flex-col">
        <div className="px-4 py-3 border-b border-hairline flex items-center justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${cat.dotClass}`} />
              <h3 className="text-[15px] font-bold text-ink-primary truncate">
                {record.patient_name}
              </h3>
            </div>
            <p className="font-mono text-[11px] text-ink-secondary mt-0.5">
              {record.id} · {cat.label} · {record.ward}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-[8px] bg-paper border border-hairline flex items-center justify-center text-ink-secondary hover:text-ink-primary"
            aria-label="Close patient detail"
          >
            <svg
              className="w-4 h-4"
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

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <div
            className={`p-3 rounded-[8px] border ${
              record.risk_level === 'HIGH_RISK'
                ? 'bg-crimson-soft border-crimson-border text-crimson'
                : 'bg-sage-soft border-sage-border text-sage'
            }`}
          >
            <div className="font-mono text-[10px] font-semibold uppercase">
              {record.risk_level === 'HIGH_RISK' ? 'High-Risk Referral' : 'Routine Care'}
            </div>
            <p className="text-[12px] text-ink-primary mt-0.5">{record.risk_reason}</p>
          </div>

          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-tertiary mb-1.5">
              Recorded Vitals
            </div>
            <div className="flex flex-wrap gap-1.5">
              {vitals.map((v) => (
                <span
                  key={v}
                  className="font-mono text-[12px] font-medium px-2.5 py-1 rounded-[6px] bg-paper border border-hairline text-ink-primary"
                >
                  {v}
                </span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[12px]">
            <div className="bg-paper border border-hairline rounded-[8px] p-2.5">
              <div className="text-[10px] font-semibold uppercase text-ink-tertiary">Symptoms</div>
              <div className="text-ink-primary font-medium mt-0.5">
                {(record.symptoms || []).join(', ') || 'None'}
              </div>
            </div>
            <div className="bg-paper border border-hairline rounded-[8px] p-2.5">
              <div className="text-[10px] font-semibold uppercase text-ink-tertiary">
                Supplies / Meds
              </div>
              <div className="text-ink-primary font-medium mt-0.5">
                {(record.stock_needed || []).join(', ') || record.med_adherence || 'None'}
              </div>
            </div>
          </div>

          <div className="bg-paper border border-hairline rounded-[8px] p-2.5">
            <div className="text-[10px] font-semibold uppercase text-ink-tertiary">
              Original Spoken Note
            </div>
            <p className="text-[12px] text-ink-secondary mt-1 leading-relaxed">
              "{record.raw_transcript}"
            </p>
          </div>

          <div className="flex items-center justify-between font-mono text-[10px] text-ink-tertiary pt-1">
            <span>Logged: {formatTimeShort(record.recorded_at)}</span>
            <span>Due: {formatTimeShort(record.followup_due)}</span>
          </div>
        </div>

        <div className="p-3.5 border-t border-hairline bg-paper flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenPhc(record);
            }}
            className="flex-1 py-2.5 px-3 rounded-[8px] bg-crimson hover:bg-crimson/90 text-white text-[12px] font-semibold transition-colors"
          >
            Open PHC Doctor Referral
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-[8px] bg-surface hover:bg-hairline/40 border border-hairline text-[12px] font-semibold text-ink-primary transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 4. PHC Doctor Escalation Sheet (WhatsApp / SMS / Copy / Mark Notified)
// ---------------------------------------------------------------------------
interface PhcModalProps {
  record: VisitRecord | null;
  onClose: () => void;
  onCopy: (text: string) => void;
  onMarkNotified: (record: VisitRecord, via: string) => void;
}

export const PhcModal: React.FC<PhcModalProps> = ({
  record,
  onClose,
  onCopy,
  onMarkNotified,
}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [record]);

  if (!record) return null;

  const msg = buildPhcReferralText(record);
  const waHref = `https://wa.me/?text=${encodeURIComponent(msg)}`;
  const smsHref = `sms:?body=${encodeURIComponent(msg)}`;

  return (
    <div className="fixed inset-0 z-50 bg-ink-primary/50 flex items-end sm:items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-[390px] bg-surface border border-frame rounded-[14px] overflow-hidden">
        <div className="px-4 py-3 bg-crimson-soft border-b border-crimson-border flex items-center justify-between">
          <div>
            <h3 className="text-[13px] font-bold text-crimson uppercase tracking-wider">
              PHC Doctor Escalation
            </h3>
            <p className="text-[11px] text-ink-secondary">
              Structured clinical referral for Medical Officer
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-[6px] bg-surface border border-crimson-border flex items-center justify-center text-crimson"
            aria-label="Close escalation sheet"
          >
            <svg
              className="w-3.5 h-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-ink-secondary">
              Recipient: Medical Officer · Block PHC
            </span>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded-[4px] bg-paper border border-hairline text-ink-secondary">
              SMS / WhatsApp
            </span>
          </div>

          <div className="bg-paper border border-hairline rounded-[8px] p-3 max-h-[220px] overflow-y-auto">
            <pre className="whitespace-pre-wrap font-mono text-[11px] text-ink-primary leading-relaxed">
              {msg}
            </pre>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                onCopy(msg);
                setCopied(true);
              }}
              className="py-2.5 px-2 rounded-[8px] bg-ink-primary hover:bg-ink-primary/90 text-white text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors"
            >
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onMarkNotified(record, 'whatsapp')}
              className="py-2.5 px-2 rounded-[8px] bg-pine hover:bg-pine-hover text-white text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors"
            >
              <span>WhatsApp</span>
            </a>

            <a
              href={smsHref}
              onClick={() => onMarkNotified(record, 'sms')}
              className="py-2.5 px-2 rounded-[8px] bg-surface hover:bg-paper border border-frame text-ink-primary text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors"
            >
              <span>SMS</span>
            </a>
          </div>

          <button
            type="button"
            onClick={() => {
              onMarkNotified(record, 'manual');
              onClose();
            }}
            className="w-full py-2 px-3 rounded-[8px] bg-paper hover:bg-hairline/60 border border-hairline text-[11px] font-semibold text-ink-primary transition-colors"
          >
            {record.notified_via
              ? `Notified via ${record.notified_via} · Done`
              : 'Mark PHC Doctor Notified'}
          </button>
        </div>
      </div>
    </div>
  );
};
