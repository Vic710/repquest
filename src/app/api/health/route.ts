import { getDb } from "@/lib/db";

function sarvamConfigured(): boolean {
  return Boolean(process.env.SARVAM_API_KEY?.trim());
}

function checkDbReady(): boolean {
  try {
    getDb().prepare("SELECT 1").get();
    return true;
  } catch {
    return false;
  }
}

export async function GET() {
  const timestamp = new Date().toISOString();
  const dbReady = checkDbReady();

  if (!dbReady) {
    return Response.json(
      {
        status: "degraded",
        app: "repquest",
        sarvamConfigured: sarvamConfigured(),
        dbReady: false,
        timestamp,
      },
      { status: 503 },
    );
  }

  return Response.json({
    status: "ok",
    app: "repquest",
    sarvamConfigured: sarvamConfigured(),
    dbReady: true,
    timestamp,
  });
}