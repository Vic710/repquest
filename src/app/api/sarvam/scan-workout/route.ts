import { LIMITS, validateScanUpload } from "@/lib/inputValidation";
import { isLanguageCode } from "@/lib/languages";
import { guardSarvamRoute } from "@/lib/sarvamGuard";
import { safeUnexpectedErrorResponse } from "@/lib/security";
import { SarvamConfigError, jsonError } from "@/lib/sarvam";
import { sampleScanWorkout, scanWorkoutDocument } from "@/lib/sarvamLab";

export async function POST(request: Request) {
  const blocked = await guardSarvamRoute(
    request,
    "sarvam-scan-workout",
    LIMITS.scanBytes,
    "heavy",
  );
  if (blocked) return blocked;

  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const body = (await request.json()) as { demo?: boolean; language?: string };
    if (body.demo) {
      return Response.json(sampleScanWorkout());
    }
    return Response.json({ error: "Upload a file or set demo=true." }, { status: 400 });
  }

  try {
    const form = await request.formData();
    const demo = String(form.get("demo") ?? "") === "true" || String(form.get("sample") ?? "") === "true";
    const languageRaw = String(form.get("language") ?? "en-IN");
    const language = isLanguageCode(languageRaw) ? languageRaw : "en-IN";
    if (demo) {
      return Response.json(sampleScanWorkout());
    }
    const file = form.get("file");
    if (!(file instanceof Blob) || file.size === 0) {
      return Response.json({ error: "A PDF or image file is required." }, { status: 400 });
    }
    const filename = file instanceof File && file.name ? file.name : "workout.jpg";
    const invalidScan = validateScanUpload(file, filename, LIMITS.scanBytes);
    if (invalidScan) return invalidScan;
    return Response.json(await scanWorkoutDocument({ file, filename, language }));
  } catch (error) {
    if (error instanceof SarvamConfigError) {
      return jsonError(error);
    }
    return safeUnexpectedErrorResponse();
  }
}
