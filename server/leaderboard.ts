import type { RecordBook } from './record.js';

export type Run = { runId: string; name: string; stars: number; timeMs: number };
export type ScorePage = {
  rows: Array<Omit<Run, 'runId'> & { rank: number; createdAt: string }>;
  total: number; page: number; pages: number;
};
export type SaveResult = { rank: number; page: number } | { conflict: true };

const json = (body: object, status = 200) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store' },
});
const error = (reason: string, status = 400) => json({ error: reason }, status);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function readRun(request: Request) {
  if (request.headers.get('content-type')?.split(';')[0] !== 'text/plain' ||
      Number(request.headers.get('content-length')) > 1024) return;
  const reader = request.body?.getReader();
  if (!reader) return;
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > 1024) { void reader.cancel(); return; }
    chunks.push(value);
  }
  const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
  return JSON.parse(text) as Partial<Run> | null;
}

export class Leaderboard {
  private recent = new Map<string, { count: number; expires: number }>();

  constructor(private records: Pick<RecordBook, 'scores' | 'saveScore'>, private local = false) {}

  async list(request: Request) {
    const raw = new URL(request.url).searchParams.get('page') ?? '1';
    if (!/^[1-9]\d{0,8}$/.test(raw)) return error('page');
    try {
      return json(await this.records.scores(Number(raw)));
    } catch {
      return error('unavailable', 503);
    }
  }

  // Allow a retry after a lost response. Never persist network addresses.
  private limited(headers: Headers) {
    const peer = headers.get('cf-connecting-ip') ||
      headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'unknown';
    const now = Date.now();
    for (const [id, item] of this.recent) if (item.expires <= now) this.recent.delete(id);
    const current = this.recent.get(peer);
    if (current) return ++current.count > 5;
    if (this.recent.size >= 2000) return true;
    this.recent.set(peer, { count: 1, expires: now + 15000 });
    return false;
  }

  async save(request: Request) {
    const origin = request.headers.get('origin') || '';
    if (origin !== 'https://fabroover.github.io' &&
        !(this.local && /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin))) return error('origin', 403);
    const input = await readRun(request).catch(() => null);
    if (!input) return error('run');
    const { runId, timeMs, stars } = input;
    // Friendly leaderboard: the client simulates the flight. Reject implausible results.
    if (typeof runId !== 'string' || !uuid.test(runId) ||
        typeof timeMs !== 'number' || !Number.isInteger(timeMs) || timeMs < 3000 || timeMs > 86400000 ||
        typeof stars !== 'number' || !Number.isInteger(stars) || stars < 0 || stars > timeMs / 250 + 2)
      return error('run');
    const name = typeof input.name === 'string' ? input.name.trim().normalize('NFC') : '';
    if (!/^[\p{L}\p{N} _.-]{1,16}$/u.test(name)) return error('name');
    if (this.limited(request.headers)) return error('busy', 429);
    try {
      const result = await this.records.saveScore({ runId, name, timeMs, stars });
      return 'conflict' in result ? error('conflict', 409) : json(result);
    } catch {
      return error('unavailable', 503);
    }
  }
}
