function flagOn(value: string | undefined): boolean {
  const normalized = value?.trim().toLowerCase();
  return normalized === "1" || normalized === "true" || normalized === "yes";
}

function flagOff(value: string | undefined): boolean {
  const normalized = value?.trim().toLowerCase();
  return normalized === "0" || normalized === "false" || normalized === "no";
}

/** Server-side release funnel. Off by default so the judge demo stays unchanged. */
export function isReleaseMode(): boolean {
  return flagOn(process.env.REPQUEST_RELEASE_MODE) || flagOn(process.env.NEXT_PUBLIC_REPQUEST_RELEASE_MODE);
}

/**
 * Guest/demo path. Defaults on.
 * Set REPQUEST_GUEST_DEMO=0 to require an account in release mode.
 */
export function isGuestDemoEnabled(): boolean {
  if (flagOff(process.env.REPQUEST_GUEST_DEMO)) return false;
  return true;
}

export function releaseRequiresAccount(): boolean {
  return isReleaseMode() && !isGuestDemoEnabled();
}

export function releaseRequiresSubscription(): boolean {
  return isReleaseMode() && !isGuestDemoEnabled();
}
