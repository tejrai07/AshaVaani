import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AlertsTab } from './components/AlertsTab';
import { AuthModal } from './components/AuthModal';
import { BottomNav } from './components/BottomNav';
import { FollowupsTab } from './components/FollowupsTab';
import { HeaderBar } from './components/HeaderBar';
import { KeypadModal, PhcModal, SettingsSheet } from './components/Modals';
import { PatientTimelineDrawer } from './components/PatientTimelineDrawer';
import { PhcDoctorDashboard } from './components/PhcDoctorDashboard';
import { RecordTab } from './components/RecordTab';
import { RegisterTab as RegisterTabView, type RegisterFilterCat } from './components/RegisterTab';
import { loadStoredAuth, saveStoredAuth, type AuthSession } from './lib/api';
import { ensureAudioContext, playChime, speakReadback, stopSpeech } from './lib/audio';
import { CATEGORIES, DEMO_SCENARIOS, LANG_CONFIG } from './lib/constants';
import { db, ensureSeeded, resetDemoDatabase, saveVisitLocally } from './lib/db';
import { downloadFilteredCsv } from './lib/export';
import { buildSpokenVitalSummary, parseTargetedVoiceEdit } from './lib/nlpOffline';
import {
  buildVisitSyncPayload,
  classifyFollowup,
  runOfflineToOnlineSync,
} from './lib/sync';
import { evaluateClinicalTriage } from './lib/triage';
import {
  extractClinicalWithFallback,
  fetchVoiceBackendStatus,
  transcribeAudioCloud,
} from './lib/voicePipeline';
import type {
  ActiveTab,
  ClinicalCategory,
  DemoScenarioKey,
  DraftClinicalRecord,
  KeypadField,
  LangCode,
  VisitRecord,
} from './types/clinical';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onstart: (() => void) | null;
  onresult: ((ev: {
    resultIndex: number;
    results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
  }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type ToastTone = 'pine' | 'sage' | 'ochre' | 'crimson';

const IDLE_WAVEFORM = new Array<number>(16).fill(6);

export const App: React.FC = () => {
  const [session, setSession] = useState<AuthSession | null>(() => loadStoredAuth());
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [lang, setLang] = useState<LangCode>('hi');
  const [activeTab, setActiveTab] = useState<ActiveTab>('record');
  const [registerCat, setRegisterCat] = useState<RegisterFilterCat>('all');
  const [registerQuery, setRegisterQuery] = useState('');
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isMuted, setIsMuted] = useState(false);

  const [isListening, setIsListening] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceStateLabel, setVoiceStateLabel] = useState('Idle');
  const [transcript, setTranscript] = useState('Waiting for voice input...');
  const [micNotice, setMicNotice] = useState<string | null>(null);
  const [waveformHeights, setWaveformHeights] = useState<number[]>(IDLE_WAVEFORM);

  const [draft, setDraft] = useState<DraftClinicalRecord | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [lastReadback, setLastReadback] = useState('');

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [keypadField, setKeypadField] = useState<KeypadField>('bp');
  const [detailRecord, setDetailRecord] = useState<VisitRecord | null>(null);
  const [phcRecord, setPhcRecord] = useState<VisitRecord | null>(null);

  const [sarvamEnabled, setSarvamEnabled] = useState(false);
  const [geminiEnabled, setGeminiEnabled] = useState(false);

  const [toast, setToast] = useState<{ message: string; tone: ToastTone } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const demoTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const listeningRef = useRef(false);

  const records = useLiveQuery(
    () => db.visits.orderBy('recorded_at').reverse().toArray(),
    [],
    [] as VisitRecord[]
  );

  const showToast = useCallback((message: string, tone: ToastTone = 'pine') => {
    setToast({ message, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  }, []);

  const performSync = useCallback(
    async (silent = false) => {
      const res = await runOfflineToOnlineSync(session?.access_token);
      if (res.offlineOrFailed) {
        if (!silent) {
          showToast('Backend unreachable — records remain safely queued offline', 'ochre');
        }
        return res;
      }
      if (res.synced > 0) {
        playChime('ok');
        showToast(
          `Synced ${res.synced} offline record${res.synced > 1 ? 's' : ''} to server`,
          'sage'
        );
      } else if (!silent && res.duplicates > 0) {
        showToast('All queued records were already synced', 'pine');
      }
      return res;
    },
    [session?.access_token, showToast]
  );

  useEffect(() => {
    ensureSeeded()
      .then(() => {
        if (navigator.onLine) {
          performSync(true);
        }
      })
      .catch(() => {});

    fetchVoiceBackendStatus().then((status) => {
      setSarvamEnabled(status.sarvam_enabled);
      setGeminiEnabled(status.gemini_enabled);
    });

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
    }

    const onOnline = () => {
      setIsOnline(true);
      performSync(false);
    };
    const onOffline = () => {
      setIsOnline(false);
      showToast('Offline · Queuing visits locally in IndexedDB', 'ochre');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [performSync, showToast]);

  const stopWaveform = useCallback(() => {
    listeningRef.current = false;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    setWaveformHeights(IDLE_WAVEFORM);
  }, []);

  const startSimulatedWaveform = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    listeningRef.current = true;
    const tick = () => {
      if (!listeningRef.current) return;
      setWaveformHeights(
        Array.from({ length: 16 }, (_, i) => {
          const bell = 1 - Math.abs(i - 7.5) / 9;
          return Math.max(6, Math.round((6 + Math.random() * 20) * (0.45 + bell * 0.65)));
        })
      );
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const startRealWaveform = useCallback(async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      startSimulatedWaveform();
      return;
    }
    try {
      const ctx = ensureAudioContext();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      if (!ctx) {
        startSimulatedWaveform();
        return;
      }
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      listeningRef.current = true;

      const tick = () => {
        if (!listeningRef.current) return;
        analyser.getByteFrequencyData(data);
        setWaveformHeights(
          Array.from({ length: 16 }, (_, i) => {
            const v = data[i + 1] || 0;
            return Math.max(6, Math.min(26, Math.round((v / 255) * 26 + 4)));
          })
        );
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      startSimulatedWaveform();
    }
  }, [startSimulatedWaveform]);

  const speakDraftFeedback = useCallback(
    (d: DraftClinicalRecord, currentLang: LangCode) => {
      const prompts = LANG_CONFIG[currentLang].prompts;
      const cat = CATEGORIES[d.category] || CATEGORIES.general;
      const summary = buildSpokenVitalSummary(d);
      const bpIssue = d.confidence_issues.find((i) => i.field === 'bp');

      let speech = '';
      let rate = 1.0;

      if (d.risk_level === 'VERIFY') {
        playChime('warn');
        if (bpIssue && bpIssue.suggested_a && bpIssue.suggested_b) {
          speech = prompts.verifyBP(bpIssue.suggested_a, bpIssue.suggested_b);
        } else if (d.confidence_issues.length > 0) {
          speech = prompts.verifyGeneric(d.confidence_issues[0].label);
        } else {
          speech = prompts.missingField(d.missing_fields[0]?.label || 'vital');
        }
        rate = 0.95;
      } else if (d.risk_level === 'HIGH_RISK') {
        playChime('highRisk');
        speech = prompts.highRisk(d.patient_name || 'Patient', cat.shortLabel, summary);
        rate = 0.9;
      } else {
        playChime('ok');
        speech = prompts.normal(d.patient_name || 'Patient', cat.shortLabel, summary);
        rate = 1.0;
      }

      setLastReadback(speech);
      speakReadback(speech, currentLang, isMuted, rate, setIsSpeaking);
    },
    [isMuted]
  );

  const commitDraft = useCallback(
    async (targetDraft: DraftClinicalRecord, openEscalate = false) => {
      if (targetDraft.risk_level === 'VERIFY') return;

      const cat = CATEGORIES[targetDraft.category] || CATEGORIES.general;
      const now = new Date();
      const due = new Date(now.getTime() + targetDraft.followup_hours * 3600 * 1000);
      const recId = `${cat.idPrefix}-2026-${Math.floor(5000 + Math.random() * 4900)}`;
      const clientUuid =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `visit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      let syncStatus: 'synced' | 'queued' = isOnline ? 'synced' : 'queued';

      const baseRecord: Omit<VisitRecord, 'patient_id'> = {
        id: recId,
        client_uuid: clientUuid,
        patient_name: targetDraft.patient_name || 'Unknown Patient',
        ward: targetDraft.ward || 'Ward Unspecified',
        age_text: targetDraft.age_text,
        phone: targetDraft.phone ?? null,
        abha_id: targetDraft.abha_id ?? null,
        category: targetDraft.category,
        gestation_months: targetDraft.gestation_months,
        postnatal_days: targetDraft.postnatal_days,
        bp_systolic: targetDraft.bp_systolic,
        bp_diastolic: targetDraft.bp_diastolic,
        hb: targetDraft.hb,
        rbs: targetDraft.rbs,
        weight_kg: targetDraft.weight_kg,
        temp_f: targetDraft.temp_f,
        spo2_pct: targetDraft.spo2_pct,
        fever_days: targetDraft.fever_days,
        vaccine_status: targetDraft.vaccine_status,
        med_adherence: targetDraft.med_adherence,
        vaccines: [...targetDraft.vaccines],
        symptoms: [...targetDraft.symptoms],
        stock_needed: [...targetDraft.stock_needed],
        mapped_terms: [...targetDraft.mapped_terms],
        risk_level: targetDraft.risk_level,
        risk_reason: targetDraft.risk_reason,
        syncStatus,
        recorded_at: now.toISOString(),
        followup_due: due.toISOString(),
        raw_transcript: targetDraft.raw_transcript,
        engine_used: targetDraft.engine_used,
        confidence: targetDraft.confidence,
      };

      let canonicalPatientId: string | null = null;

      if (isOnline) {
        try {
          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          if (session?.access_token) {
            headers.Authorization = `Bearer ${session.access_token}`;
          }
          const resp = await fetch('/api/visits/sync', {
            method: 'POST',
            headers,
            body: JSON.stringify({
              visits: [buildVisitSyncPayload({ ...baseRecord, patient_id: '' })],
            }),
          });
          if (!resp.ok) {
            syncStatus = 'queued';
          } else {
            const syncRes = (await resp.json()) as {
              results: Array<{ patient_id: string }>;
            };
            canonicalPatientId = syncRes.results?.[0]?.patient_id ?? null;
          }
        } catch {
          syncStatus = 'queued';
        }
      }

      const saved = await saveVisitLocally(
        { ...baseRecord, syncStatus },
        syncStatus === 'queued'
      );

      if (canonicalPatientId && canonicalPatientId !== saved.patient_id) {
        await db.visits.update(saved.client_uuid, { patient_id: canonicalPatientId });
        saved.patient_id = canonicalPatientId;
      }

      setDraft(null);
      setRetryCount(0);
      playChime('ok');
      const savedMsg = LANG_CONFIG[lang].prompts.saved;
      setLastReadback(savedMsg);
      speakReadback(savedMsg, lang, isMuted, 1.0, setIsSpeaking);

      setRegisterCat(saved.category);
      setActiveTab('register');

      showToast(
        saved.syncStatus === 'synced'
          ? `Saved to ${cat.shortLabel} Register (${recId})`
          : `Queued offline in ${cat.shortLabel} Register`,
        saved.syncStatus === 'synced' ? 'sage' : 'ochre'
      );

      if (openEscalate) {
        window.setTimeout(() => setPhcRecord(saved), 250);
      }
    },
    [isMuted, isOnline, lang, session?.access_token, showToast]
  );

  const runVoicePipeline = useCallback(
    async (rawText: string, allowTargetedEdit = false, confidence = 1.0) => {
      const clean = rawText.trim();
      if (!clean) return;
      setTranscript(clean);

      if (draft && (allowTargetedEdit || clean.length < 48)) {
        const outcome = parseTargetedVoiceEdit(clean, draft, retryCount, evaluateClinicalTriage);
        if (outcome.handled) {
          if (outcome.action === 'commit') {
            await commitDraft(draft, outcome.openEscalate);
            return;
          }

          setDraft(outcome.nextDraft);
          setRetryCount(outcome.retryCount);
          showToast(outcome.toastMessage, outcome.toastTone);

          if (outcome.openKeypadField) {
            playChime('warn');
            const msg = LANG_CONFIG[lang].prompts.retryKeypad;
            setLastReadback(msg);
            speakReadback(msg, lang, isMuted, 1.0, setIsSpeaking);
            setKeypadField(outcome.openKeypadField);
            setKeypadOpen(true);
            return;
          }

          if (outcome.spokenOverride) {
            playChime('ok');
            const msg = LANG_CONFIG[lang].prompts.patched(outcome.spokenOverride);
            setLastReadback(msg);
            speakReadback(msg, lang, isMuted, 1.0, setIsSpeaking);
            return;
          }

          if (outcome.shouldSpeak) {
            speakDraftFeedback(outcome.nextDraft, lang);
          } else {
            playChime('warn');
            const bpIssue = outcome.nextDraft.confidence_issues.find((i) => i.field === 'bp');
            if (bpIssue && bpIssue.suggested_a && bpIssue.suggested_b) {
              const msg = LANG_CONFIG[lang].prompts.verifyBP(
                bpIssue.suggested_a,
                bpIssue.suggested_b
              );
              setLastReadback(msg);
              speakReadback(msg, lang, isMuted, 0.95, setIsSpeaking);
            }
          }
          return;
        }
      }

      setRetryCount(0);
      setDraft(null);
      setIsExtracting(true);
      setVoiceStateLabel('Extracting');

      const nextDraft = await extractClinicalWithFallback(clean, lang, isOnline, confidence);
      setIsExtracting(false);
      setVoiceStateLabel('Ready');
      setDraft(nextDraft);
      speakDraftFeedback(nextDraft, lang);
    },
    [commitDraft, draft, isMuted, isOnline, lang, retryCount, showToast, speakDraftFeedback]
  );

  const toggleMicCapture = useCallback(
    async (isFollowUpEdit = false) => {
      ensureAudioContext();
      stopSpeech();
      setIsSpeaking(false);
      setMicNotice(null);

      if (isListening) {
        if (recognitionRef.current) {
          try {
            recognitionRef.current.stop();
          } catch {
            // ignore
          }
        }
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
        if (demoTimerRef.current) {
          window.clearInterval(demoTimerRef.current);
          demoTimerRef.current = null;
        }
        setIsListening(false);
        setVoiceStateLabel('Idle');
        stopWaveform();
        return;
      }

      if (sarvamEnabled && isOnline && navigator.mediaDevices && typeof MediaRecorder !== 'undefined') {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          micStreamRef.current = stream;
          const recorder = new MediaRecorder(stream);
          mediaRecorderRef.current = recorder;
          audioChunksRef.current = [];

          recorder.ondataavailable = (ev) => {
            if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
          };

          recorder.onstop = async () => {
            setIsListening(false);
            setVoiceStateLabel('Transcribing');
            stopWaveform();
            const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
            if (blob.size > 0) {
              try {
                const res = await transcribeAudioCloud(blob, lang);
                if (res.transcript) {
                  await runVoicePipeline(res.transcript, isFollowUpEdit);
                  return;
                }
              } catch {
                setMicNotice('Cloud STT failed; please try again or use Quick Test Voice.');
              }
            }
            setVoiceStateLabel('Idle');
          };

          playChime('tap');
          setIsListening(true);
          setVoiceStateLabel('Listening');
          setTranscript('Listening (Sarvam STT)... speak naturally now');
          recorder.start();
          await startRealWaveform();
          return;
        } catch {
          // Fall back to Web Speech API
        }
      }

      const w = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionInstance;
        webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
      };
      const SR = w.SpeechRecognition || w.webkitSpeechRecognition;

      if (!SR) {
        setMicNotice(
          'Web Speech API is not supported in this browser. Use any Quick Test Voice scenario or type in the field below.'
        );
        showToast('Use Quick Test Voice or manual simulation input', 'ochre');
        return;
      }

      try {
        const rec = new SR();
        rec.lang = LANG_CONFIG[lang].locale;
        rec.interimResults = true;
        rec.continuous = false;
        recognitionRef.current = rec;

        let finalStr = '';

        rec.onstart = () => {
          playChime('tap');
          setIsListening(true);
          setVoiceStateLabel('Listening');
          startRealWaveform();
          setTranscript('Listening... speak naturally now');
        };

        rec.onresult = (ev) => {
          let interim = '';
          for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
            const t = ev.results[i][0].transcript;
            if (ev.results[i].isFinal) finalStr += `${t} `;
            else interim += t;
          }
          const combined = (finalStr + interim).trim();
          if (combined) setTranscript(combined);
        };

        rec.onerror = (ev) => {
          setIsListening(false);
          setVoiceStateLabel('Idle');
          stopWaveform();
          if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
            setMicNotice(
              'Microphone access blocked by browser. Use any Quick Test Voice scenario below or the Demo drawer.'
            );
          } else if (ev.error === 'no-speech') {
            showToast('No speech detected — tap mic again', 'ochre');
          } else {
            setMicNotice(`Voice capture stopped (${ev.error}). Try Quick Test Voice or type below.`);
          }
        };

        rec.onend = () => {
          const captured = finalStr.trim();
          setIsListening(false);
          setVoiceStateLabel('Idle');
          stopWaveform();
          if (captured) {
            runVoicePipeline(captured, isFollowUpEdit);
          }
        };

        rec.start();
      } catch {
        setIsListening(false);
        setVoiceStateLabel('Idle');
        stopWaveform();
        setMicNotice('Microphone could not start. Use any Quick Test Voice button below.');
      }
    },
    [
      isListening,
      isOnline,
      lang,
      runVoicePipeline,
      sarvamEnabled,
      showToast,
      startRealWaveform,
      stopWaveform,
    ]
  );

  const triggerDemoScenario = useCallback(
    (key: DemoScenarioKey) => {
      const scenario = DEMO_SCENARIOS.find((s) => s.key === key);
      if (!scenario) return;

      setSettingsOpen(false);
      setActiveTab('record');
      ensureAudioContext();
      stopSpeech();
      setIsSpeaking(false);
      if (demoTimerRef.current) window.clearInterval(demoTimerRef.current);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }

      setDraft(null);
      setMicNotice(null);
      playChime('tap');
      setIsListening(true);
      setVoiceStateLabel('Listening');
      startSimulatedWaveform();

      const words = scenario.transcript.split(' ');
      let idx = 0;
      setTranscript('');

      demoTimerRef.current = window.setInterval(() => {
        idx += 1;
        setTranscript(words.slice(0, idx).join(' '));
        if (idx >= words.length) {
          if (demoTimerRef.current) window.clearInterval(demoTimerRef.current);
          demoTimerRef.current = null;
          setIsListening(false);
          setVoiceStateLabel('Idle');
          stopWaveform();
          runVoicePipeline(scenario.transcript, false);
        }
      }, 60);
    },
    [runVoicePipeline, startSimulatedWaveform, stopWaveform]
  );

  const queuedCount = records.filter((r) => r.syncStatus === 'queued').length;
  const highRiskCount = records.filter((r) => r.risk_level === 'HIGH_RISK').length;
  const followupUrgentCount = records.filter((r) => {
    const b = classifyFollowup(r.followup_due).bucket;
    return b === 'overdue' || b === 'due_24h';
  }).length;

  const handleToggleOffline = async () => {
    const next = !isOnline;
    setIsOnline(next);
    if (next) {
      showToast(
        queuedCount > 0 ? `Online — syncing ${queuedCount} queued record(s)...` : 'Online Mode active',
        'pine'
      );
      await performSync(true);
    } else {
      showToast('Offline Mode · On-device NLP & IndexedDB queue active', 'ochre');
    }
  };

  const handleSelectLang = (nextLang: LangCode) => {
    setLang(nextLang);
    showToast(
      `Voice language set to ${LANG_CONFIG[nextLang].name} (${LANG_CONFIG[nextLang].locale})`,
      'pine'
    );
  };

  const handleCopyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Clinical referral text copied', 'sage');
    } catch {
      showToast('Unable to copy automatically', 'ochre');
    }
  };

  const handleMarkNotified = async (rec: VisitRecord, via: string) => {
    await db.visits.update(rec.client_uuid, { notified_via: via });
    showToast(`Referral marked notified via ${via}`, 'sage');
  };

  const toastPalettes: Record<ToastTone, { bar: string; dot: string }> = {
    pine: { bar: 'bg-surface border-hairline text-ink-primary', dot: 'bg-pine' },
    sage: { bar: 'bg-sage-soft border-sage-border text-sage', dot: 'bg-sage' },
    ochre: { bar: 'bg-ochre-soft border-ochre-border text-ochre', dot: 'bg-ochre' },
    crimson: { bar: 'bg-crimson-soft border-crimson-border text-crimson', dot: 'bg-crimson' },
  };

  // Desktop-responsive PHC Doctor Triage Inbox View
  if (session?.user.role === 'PHC_DOCTOR') {
    return (
      <>
        {toast && (
          <div className="fixed top-4 right-4 z-50 max-w-sm">
            <div
              className={`px-3 py-2 rounded-[8px] border text-[12px] font-medium flex items-center gap-2 ${
                toastPalettes[toast.tone].bar
              }`}
            >
              <span className={`w-2 h-2 rounded-full shrink-0 ${toastPalettes[toast.tone].dot}`} />
              <span>{toast.message}</span>
            </div>
          </div>
        )}

        <PhcDoctorDashboard
          session={session}
          onOpenAuth={() => setAuthModalOpen(true)}
          onToast={showToast}
        />

        <AuthModal
          open={authModalOpen}
          session={session}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={(nextSession) => {
            setSession(nextSession);
            showToast(`Signed in as ${nextSession.user.name}`, 'pine');
          }}
          onSignOut={() => {
            saveStoredAuth(null);
            setSession(null);
            showToast('Signed out to ASHA field mode', 'pine');
          }}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen flex justify-center sm:py-4 sm:px-4">
      <div className="w-full max-w-[430px] min-h-screen sm:min-h-[820px] bg-paper sm:border sm:border-frame sm:rounded-[16px] flex flex-col relative overflow-hidden">
        <HeaderBar
          lang={lang}
          isOnline={isOnline}
          queuedCount={queuedCount}
          session={session}
          onSelectLang={handleSelectLang}
          onToggleOffline={handleToggleOffline}
          onOpenAuth={() => setAuthModalOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        {toast && (
          <div
            className={`mx-4 mt-3 px-3 py-2 rounded-[8px] border text-[12px] font-medium flex items-center justify-between gap-2 shrink-0 ${
              toastPalettes[toast.tone].bar
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className={`w-2 h-2 rounded-full shrink-0 ${toastPalettes[toast.tone].dot}`} />
              <span className="truncate">{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-ink-secondary hover:text-ink-primary p-0.5 shrink-0"
              aria-label="Dismiss notification"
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
        )}

        <main className="flex-1 overflow-y-auto px-4 pt-4 pb-24">
          {activeTab === 'record' && (
            <RecordTab
              lang={lang}
              isOnline={isOnline}
              isListening={isListening}
              isExtracting={isExtracting}
              isSpeaking={isSpeaking}
              voiceStateLabel={voiceStateLabel}
              transcript={transcript}
              micNotice={micNotice}
              waveformHeights={waveformHeights}
              draft={draft}
              retryCount={retryCount}
              lastReadback={lastReadback}
              sarvamEnabled={sarvamEnabled}
              onToggleMic={toggleMicCapture}
              onTriggerDemo={triggerDemoScenario}
              onOpenAllDemos={() => setSettingsOpen(true)}
              onSubmitManualText={(text) => {
                ensureAudioContext();
                runVoicePipeline(text, Boolean(draft));
              }}
              onReplayReadback={() => {
                if (!lastReadback) return;
                ensureAudioContext();
                const rate = draft?.risk_level === 'HIGH_RISK' ? 0.9 : 1.0;
                speakReadback(lastReadback, lang, isMuted, rate, setIsSpeaking);
              }}
              onStopReadback={() => {
                stopSpeech();
                setIsSpeaking(false);
              }}
              onChangeCategory={(nextCat: ClinicalCategory) => {
                if (!draft) return;
                const next = evaluateClinicalTriage({ ...draft, category: nextCat });
                setDraft(next);
                showToast(`Re-routed to ${CATEGORIES[nextCat].label}`, 'pine');
              }}
              onUpdateDraftIds={(patch) => {
                if (!draft) return;
                setDraft({ ...draft, ...patch });
              }}
              onDiscardDraft={() => {
                stopSpeech();
                setIsSpeaking(false);
                setDraft(null);
                setRetryCount(0);
                setTranscript('Waiting for voice input...');
              }}
              onOpenKeypad={(field) => {
                setKeypadField(field);
                setKeypadOpen(true);
              }}
              onCommitDraft={(openEsc) => {
                if (draft) commitDraft(draft, openEsc);
              }}
            />
          )}

          {activeTab === 'register' && (
            <RegisterTabView
              records={records}
              filterCat={registerCat}
              searchQuery={registerQuery}
              isOnline={isOnline}
              onChangeFilterCat={setRegisterCat}
              onChangeSearch={setRegisterQuery}
              onExportCsv={(filteredRows) => {
                const ok = downloadFilteredCsv(filteredRows, registerCat);
                if (ok) showToast(`Exported ${filteredRows.length} records to CSV`, 'sage');
                else showToast('No records to export in current filter', 'ochre');
              }}
              onSyncAll={() => {
                if (!isOnline) setIsOnline(true);
                performSync(false);
              }}
              onOpenDetail={(rec) => setDetailRecord(rec)}
            />
          )}

          {activeTab === 'followups' && (
            <FollowupsTab records={records} onOpenDetail={(rec) => setDetailRecord(rec)} />
          )}

          {activeTab === 'alerts' && (
            <AlertsTab
              records={records}
              onOpenPhc={(rec) => setPhcRecord(rec)}
              onOpenDetail={(rec) => setDetailRecord(rec)}
            />
          )}
        </main>

        <BottomNav
          activeTab={activeTab}
          totalRecords={records.length}
          followupUrgentCount={followupUrgentCount}
          highRiskCount={highRiskCount}
          onSelectTab={setActiveTab}
        />

        <SettingsSheet
          open={settingsOpen}
          isOnline={isOnline}
          isMuted={isMuted}
          geminiEnabled={geminiEnabled}
          onClose={() => setSettingsOpen(false)}
          onToggleOffline={handleToggleOffline}
          onToggleMute={() => {
            const next = !isMuted;
            setIsMuted(next);
            if (next) {
              stopSpeech();
              setIsSpeaking(false);
            }
          }}
          onSelectDemo={triggerDemoScenario}
          onResetDemo={async () => {
            await resetDemoDatabase();
            setDraft(null);
            setRetryCount(0);
            setIsOnline(true);
            setSettingsOpen(false);
            showToast('Reset to 4 pre-seeded clinical records', 'pine');
          }}
        />

        <KeypadModal
          open={keypadOpen}
          field={keypadField}
          draft={draft}
          onClose={() => setKeypadOpen(false)}
          onApplyBp={(sys, dia) => {
            if (!draft) return;
            const next = evaluateClinicalTriage({
              ...draft,
              bp_systolic: sys,
              bp_diastolic: dia,
              confidence: Math.max(draft.confidence, 0.95),
            });
            setRetryCount(0);
            setDraft(next);
            setKeypadOpen(false);
            speakDraftFeedback(next, lang);
            showToast(`Verified BP: ${sys}/${dia} mmHg`, 'pine');
          }}
          onApplySingle={(field, value) => {
            if (!draft) return;
            const next = evaluateClinicalTriage({
              ...draft,
              [field]: value,
            });
            setDraft(next);
            setKeypadOpen(false);
            speakDraftFeedback(next, lang);
          }}
        />

        <PatientTimelineDrawer
          record={detailRecord}
          allLocalVisits={records}
          isOnline={isOnline}
          authToken={session?.access_token}
          onClose={() => setDetailRecord(null)}
          onOpenPhc={(rec) => setPhcRecord(rec)}
        />

        <PhcModal
          record={phcRecord}
          onClose={() => setPhcRecord(null)}
          onCopy={handleCopyText}
          onMarkNotified={handleMarkNotified}
        />

        <AuthModal
          open={authModalOpen}
          session={session}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={(nextSession) => {
            setSession(nextSession);
            showToast(`Signed in as ${nextSession.user.name}`, 'pine');
          }}
          onSignOut={() => {
            saveStoredAuth(null);
            setSession(null);
            showToast('Signed out to ASHA field mode', 'pine');
          }}
        />
      </div>
    </div>
  );
};

export default App;
