import { isSarvamConfigured } from "@/lib/sarvam";

export async function GET() {
  return Response.json({
    ok: true,
    sarvamConfigured: isSarvamConfigured(),
  });
}
