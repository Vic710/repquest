import { isLanguageCode } from "@/lib/languages";
import { guardSarvamRoute } from "@/lib/sarvamGuard";
import { createClonedVoice, speakClonedVoice } from "@/lib/sarvamLab";

const MAX_CREATE_BYTES = 12_000_000;
const MAX_SPEAK_BYTES = 10_000_000;

export async function POST(request: Request) {
  const blocked = await guardSarvamRoute(request, "sarvam-voice-clone", MAX_CREATE_BYTES);
  if (blocked) return blocked;

  try {
    const form = await request.formData();
    const mode = String(form.get("mode") ?? "speak");

    if (mode === "create") {
      const file = form.get("file");
      if (!(file instanceof Blob) || file.size === 0) {
        return Response.json({ error: "A 5-15s audio file is required." }, { status: 400 });
      }
      if (file.size > MAX_CREATE_BYTES) {
        return Response.json({ error: "Reference audio is too large." }, { status: 413 });
      }
      const name = String(form.get("name") ?? "RepQuest Coach").trim().slice(0, 100) || "RepQuest Coach";
      const languageRaw = String(form.get("language") ?? "en-IN");
      const language = isLanguageCode(languageRaw) ? languageRaw : "en-IN";
      const filename = file instanceof File && file.name ? file.name : "reference.wav";
      return Response.json(await createClonedVoice({ file, filename, name, language }));
    }

    const text = String(form.get("text") ?? "").trim();
    if (!text) {
      return Response.json({ error: "text is required" }, { status: 400 });
    }
    if (text.length > 1000) {
      return Response.json({ error: "Keep clone text under 1000 characters." }, { status: 400 });
    }
    const languageRaw = String(form.get("language_code") ?? "en-IN");
    const languageCode = isLanguageCode(languageRaw) ? languageRaw : "en-IN";
    const voiceId = String(form.get("voice_id") ?? "").trim();
    const refAudio = form.get("ref_audio");
    if (!voiceId && !(refAudio instanceof Blob && refAudio.size > 0)) {
      return Response.json(
        { error: "Provide voice_id or a ref_audio clip." },
        { status: 400 },
      );
    }
    if (refAudio instanceof Blob && refAudio.size > MAX_SPEAK_BYTES) {
      return Response.json({ error: "Reference audio must stay under 10MB." }, { status: 413 });
    }

    const spoken = await speakClonedVoice({
      voiceId: voiceId || undefined,
      refAudio: refAudio instanceof Blob ? refAudio : undefined,
      filename: refAudio instanceof File && refAudio.name ? refAudio.name : "reference.wav",
      text,
      languageCode,
    });
    return Response.json(spoken);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Voice clone failed";
    return Response.json({ error: message }, { status: 502 });
  }
}
