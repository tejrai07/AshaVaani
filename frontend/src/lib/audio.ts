import { LANG_CONFIG } from './constants';
import type { LangCode } from '../types/clinical';

export type ChimeTone = 'tap' | 'ok' | 'warn' | 'highRisk';

let sharedAudioCtx: AudioContext | null = null;

export function ensureAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function playChime(tone: ChimeTone): void {
  const ctx = ensureAudioContext();
  if (!ctx) return;

  const patterns: Record<ChimeTone, Array<[number, number, number]>> = {
    tap: [[520, 0.06, 0]],
    ok: [
      [587.33, 0.09, 0],
      [880, 0.12, 0.09],
    ],
    warn: [
      [440, 0.11, 0],
      [392, 0.14, 0.12],
    ],
    highRisk: [
      [784, 0.12, 0],
      [987.77, 0.14, 0.14],
      [784, 0.12, 0.3],
    ],
  };

  const notes = patterns[tone] || patterns.tap;
  const now = ctx.currentTime;
  notes.forEach(([freq, dur, offset]) => {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = tone === 'highRisk' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      gain.gain.setValueAtTime(0.08, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.02);
    } catch {
      // Ignore audio errors if blocked by browser autoplay policy
    }
  });
}

export function stopSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

export function speakReadback(
  text: string,
  lang: LangCode,
  isMuted: boolean,
  rate = 1.0,
  onSpeakingChange?: (speaking: boolean) => void
): void {
  if (!text) return;
  if (isMuted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onSpeakingChange?.(false);
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const locale = LANG_CONFIG[lang].locale;
    utterance.lang = locale;
    utterance.rate = rate;

    const voices = window.speechSynthesis.getVoices();
    const match =
      voices.find((v) => v.lang.toLowerCase() === locale.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(lang));
    if (match) utterance.voice = match;

    utterance.onstart = () => onSpeakingChange?.(true);
    utterance.onend = () => onSpeakingChange?.(false);
    utterance.onerror = () => onSpeakingChange?.(false);

    window.speechSynthesis.speak(utterance);
  } catch {
    onSpeakingChange?.(false);
  }
}
