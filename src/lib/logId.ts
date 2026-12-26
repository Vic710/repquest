/** IDs from SQLite set_logs: `${Date.now()}-${hex}` — leading numeric epoch, safe for URLs. */
const SET_LOG_ID = /^\d{10,20}-[a-f0-9]{2,32}$/;

export function parseSetLogId(raw: string | undefined): string | null {
  const id = raw?.trim() ?? "";
  if (!id || id.length > 64 || !SET_LOG_ID.test(id)) {
    return null;
  }
  return id;
}