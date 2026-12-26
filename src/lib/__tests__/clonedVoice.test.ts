import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CLONED_VOICE_STORAGE_KEY,
  activeClonedVoiceId,
  clearClonedVoicePrefs,
  getClonedVoicePrefs,
  saveClonedVoicePrefs,
  setClonedVoiceEnabled,
  subscribeClonedVoicePrefs,
} from "@/lib/clonedVoice";

const memory = new Map<string, string>();

function stubBrowserStorage() {
  memory.clear();
  const storage = {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memory.set(key, value);
    },
    removeItem: (key: string) => {
      memory.delete(key);
    },
  };
  vi.stubGlobal("window", {
    localStorage: storage,
    dispatchEvent: vi.fn(),
  });
}

beforeEach(() => {
  stubBrowserStorage();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("clonedVoice", () => {
  it("persists and reads voice preferences", () => {
    saveClonedVoicePrefs({
      voiceId: "voice_abc",
      voiceName: "My Coach",
      enabled: true,
    });
    expect(getClonedVoicePrefs()?.voiceId).toBe("voice_abc");
    expect(activeClonedVoiceId()).toBe("voice_abc");
  });

  it("disables cloned voice without deleting prefs", () => {
    saveClonedVoicePrefs({
      voiceId: "voice_abc",
      voiceName: "My Coach",
      enabled: true,
    });
    setClonedVoiceEnabled(false);
    expect(getClonedVoicePrefs()?.enabled).toBe(false);
    expect(activeClonedVoiceId()).toBeNull();
  });

  it("notifies subscribers on save and clear", () => {
    let count = 0;
    const unsub = subscribeClonedVoicePrefs(() => {
      count += 1;
    });
    saveClonedVoicePrefs({ voiceId: "v1", voiceName: "Coach", enabled: true });
    clearClonedVoicePrefs();
    unsub();
    expect(count).toBe(2);
    expect(memory.has(CLONED_VOICE_STORAGE_KEY)).toBe(false);
  });
});