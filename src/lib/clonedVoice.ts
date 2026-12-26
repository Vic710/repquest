export const CLONED_VOICE_STORAGE_KEY = "repquest-cloned-voice-v1";

export interface ClonedVoicePrefs {
  voiceId: string;
  voiceName: string;
  enabled: boolean;
}

const listeners = new Set<() => void>();

export function subscribeClonedVoicePrefs(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notifyClonedVoicePrefs() {
  for (const listener of listeners) {
    listener();
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("repquest:cloned-voice"));
  }
}

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function parsePrefs(raw: string | null): ClonedVoicePrefs | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<ClonedVoicePrefs>;
    if (!data.voiceId?.trim() || !data.voiceName?.trim()) return null;
    return {
      voiceId: data.voiceId.trim(),
      voiceName: data.voiceName.trim(),
      enabled: data.enabled !== false,
    };
  } catch {
    return null;
  }
}

export function getClonedVoicePrefs(): ClonedVoicePrefs | null {
  if (!canUseStorage()) return null;
  return parsePrefs(window.localStorage.getItem(CLONED_VOICE_STORAGE_KEY));
}

export function saveClonedVoicePrefs(prefs: ClonedVoicePrefs): void {
  if (!canUseStorage()) return;
  const normalized: ClonedVoicePrefs = {
    voiceId: prefs.voiceId.trim(),
    voiceName: prefs.voiceName.trim(),
    enabled: prefs.enabled !== false,
  };
  window.localStorage.setItem(CLONED_VOICE_STORAGE_KEY, JSON.stringify(normalized));
  notifyClonedVoicePrefs();
}

export function setClonedVoiceEnabled(enabled: boolean): void {
  const current = getClonedVoicePrefs();
  if (!current) return;
  saveClonedVoicePrefs({ ...current, enabled });
}

export function clearClonedVoicePrefs(): void {
  if (!canUseStorage()) return;
  window.localStorage.removeItem(CLONED_VOICE_STORAGE_KEY);
  notifyClonedVoicePrefs();
}

export function activeClonedVoiceId(): string | null {
  const prefs = getClonedVoicePrefs();
  if (!prefs?.enabled || !prefs.voiceId) return null;
  return prefs.voiceId;
}