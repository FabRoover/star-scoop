import { randomUUID } from 'node:crypto';
import { AstraError, generate } from './astra.js';
import type { RecordBook } from './record.js';

const json = (body: object, status = 200) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store' },
});
const error = (reason: string, status = 503) => json({ error: reason }, status);

async function readIdea(request: Request) {
  if (request.headers.get('content-type')?.split(';')[0] !== 'text/plain') return '';
  const reader = request.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > 500) { void reader.cancel(); return ''; }
    chunks.push(value);
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)).trim();
}

export class Studio {
  private last = new Map<string, number>();
  private active = new Set<string>();
  private readonly limit: number;

  constructor(
    private ledger: Pick<RecordBook, 'reserve' | 'settle' | 'configured'>,
    private key = '',
    dollars = '1',
    private write: typeof generate = generate,
    private local = false,
  ) {
    this.limit = /^([1-9]|10)$/.test(dollars) ? Number(dollars) * 1_000_000 : 0;
  }

  private get enabled() { return !!(this.key && this.limit && this.ledger.configured); }
  status() { return json({ enabled: this.enabled }); }

  async create(request: Request) {
    const origin = request.headers.get('origin') || '';
    if (origin !== 'https://fabroover.github.io' &&
        !(this.local && /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin))) return error('origin', 403);
    if (!this.enabled) return error('offline');
    const idea = await readIdea(request).catch(() => '');
    if (!idea || idea.length > 240) return error('prompt', 400);

    // Throttling is best effort. Only the database approves real expenditure.
    const peer = request.headers.get('cf-connecting-ip') ||
      request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'unknown';
    const now = Date.now();
    for (const [p, time] of this.last) if (now - time >= 15000) this.last.delete(p);
    if (this.active.has(peer) || this.last.has(peer) || this.active.size >= 2) return error('busy', 429);
    this.last.set(peer, now);
    this.active.add(peer);
    const id = randomUUID();
    try {
      if (!await this.ledger.reserve(id, this.limit)) return error('budget', 429);
      const { code, effort, costMicros } = await this.write(idea, this.key);
      await this.ledger.settle(id, costMicros).catch(() => {});
      return json({ code, effort });
    } catch (failure) {
      if (failure instanceof AstraError) {
        if (failure.costMicros > 0 && failure.costMicros < 600000)
          await this.ledger.settle(id, failure.costMicros).catch(() => {});
        return error(failure.kind, failure.kind === 'unavailable' ? 503 : 422);
      }
      return error('unavailable');
    } finally {
      this.active.delete(peer);
    }
  }
}
