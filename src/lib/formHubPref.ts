const FORM_HUB_PREF_KEY = "rq_form_hub_prefer_live_v1";

/** When false (default), Form hub opens on Form Guide instead of Live Pose Check. */
export function preferFormHubLive(): boolean {
  try {
    return window.localStorage.getItem(FORM_HUB_PREF_KEY) === "1";
  } catch {
    return false;
  }
}

export function setFormHubPreferLive(live: boolean): void {
  try {
    window.localStorage.setItem(FORM_HUB_PREF_KEY, live ? "1" : "0");
  } catch {
    /* ignore */
  }
}