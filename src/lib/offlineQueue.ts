export const OFFLINE_LOG_QUEUE_KEY = "rq_offline_log_queue_v1";

export type OfflineLogPayload = Record<string, unknown>;

type QueueListener = (count: number) => void;

let listeners = new Set<QueueListener>();
let onlineHandlerInstalled = false;

function readQueue(): OfflineLogPayload[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(OFFLINE_LOG_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as OfflineLogPayload[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeQueue(items: OfflineLogPayload[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(OFFLINE_LOG_QUEUE_KEY, JSON.stringify(items));
    notify(items.length);
  } catch {
    /* ignore */
  }
}

function notify(count: number): void {
  for (const listener of listeners) listener(count);
}

export function subscribeOfflineQueue(listener: QueueListener): () => void {
  listeners.add(listener);
  listener(getOfflineQueueCount());
  return () => listeners.delete(listener);
}

export function getOfflineQueueCount(): number {
  return readQueue().length;
}

export function enqueueOfflineLog(payload: OfflineLogPayload): void {
  const queue = readQueue();
  queue.push(payload);
  writeQueue(queue);
}

export async function flushOfflineLogQueue(
  fetchFn: typeof fetch = fetch,
): Promise<number> {
  const queue = readQueue();
  if (queue.length === 0) return 0;

  const remaining: OfflineLogPayload[] = [];
  let flushed = 0;

  for (const payload of queue) {
    try {
      const response = await fetchFn("/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.ok) {
        flushed += 1;
      } else {
        remaining.push(payload);
      }
    } catch {
      remaining.push(payload);
    }
  }

  writeQueue(remaining);
  return flushed;
}

export function installOfflineLogFlushOnOnline(fetchFn: typeof fetch = fetch): void {
  if (typeof window === "undefined" || onlineHandlerInstalled) return;
  onlineHandlerInstalled = true;
  window.addEventListener("online", () => {
    void flushOfflineLogQueue(fetchFn);
  });
}

export function resetOfflineQueueForTests(): void {
  listeners = new Set();
  onlineHandlerInstalled = false;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(OFFLINE_LOG_QUEUE_KEY);
    } catch {
      /* ignore */
    }
  }
}