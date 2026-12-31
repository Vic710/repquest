import { readJsonObjectBody } from "@/lib/apiJsonBody";
import { sessionUserIdFromRequest } from "@/lib/caller";
import { findUserById } from "@/lib/auth/store";
import { generateReleasePlan, teaserPlan, type GeneratedPlan } from "@/lib/planGeneration";
import { parseReleaseAnswers } from "@/lib/releaseOnboarding";
import { releaseRequiresAccount } from "@/lib/releaseFlags";
import {
  getSubscription,
  readGeneratedPlan,
  readOnboardingAnswers,
  saveGeneratedPlan,
  saveOnboardingAnswers,
  subscriptionAllowsAccess,
} from "@/lib/subscriptionStore";

export const dynamic = "force-dynamic";

function accountOrError(request: Request): string | Response {
  const userId = sessionUserIdFromRequest(request);
  if (!userId) {
    if (!releaseRequiresAccount() && process.env.NODE_ENV !== "production") {
      return "local-athlete";
    }
    return Response.json({ error: "unauthorized", reason: "sign_in_required" }, { status: 401 });
  }
  const user = findUserById(userId);
  if (!user?.emailVerified) {
    return Response.json({ error: "email_unverified" }, { status: 403 });
  }
  return userId;
}

export async function POST(request: Request) {
  const userId = accountOrError(request);
  if (userId instanceof Response) return userId;
  const body = await readJsonObjectBody(request, 8_192);
  if (body instanceof Response) return body;
  const answers = parseReleaseAnswers(body.answers ?? body);
  if (!answers) return Response.json({ error: "Complete the plan questions first." }, { status: 400 });

  saveOnboardingAnswers(userId, JSON.stringify(answers));
  const generated = await generateReleasePlan(answers);
  saveGeneratedPlan(userId, JSON.stringify(generated.plan), generated.source);
  const premium = subscriptionAllowsAccess(getSubscription(userId));
  return Response.json({
    userId,
    source: generated.source,
    premium,
    plan: premium ? generated.plan : teaserPlan(generated.plan),
  });
}

export async function GET(request: Request) {
  const userId = accountOrError(request);
  if (userId instanceof Response) return userId;
  const stored = readGeneratedPlan(userId);
  if (!stored) return Response.json({ error: "No plan yet." }, { status: 404 });
  const plan = JSON.parse(stored.planJson) as GeneratedPlan;
  const premium = subscriptionAllowsAccess(getSubscription(userId));
  const storedAnswers = readOnboardingAnswers(userId);
  return Response.json({
    userId,
    answers: storedAnswers ? parseReleaseAnswers(JSON.parse(storedAnswers)) : null,
    source: stored.source,
    premium,
    plan: premium ? plan : teaserPlan(plan),
  });
}
