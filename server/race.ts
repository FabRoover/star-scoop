import { Studio } from './studio.js';
import { Leaderboard } from './leaderboard.js';
import { randomInt } from 'node:crypto';
import { type Client, Room, createEndpoint, createRouter, defineRoom, defineServer } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import type { RecordBook } from './record.js';

const countdownMs = 3000;
type Score = { stars: number; lives: number };

abstract class Race extends Room {
  maxClients = 2;
  maxMessagesPerSecond = 20;
  private scores = new Map<Client, Score>();
  private startAt = Infinity;
  private done = false;
  protected abstract records: RecordBook;

  onCreate() {
    this.clock.setTimeout(() => {
      if (this.startAt === Infinity) void this.disconnect();
    }, 90_000);

    this.onMessage('ready', client => {
      if (this.scores.has(client) || this.done) return;
      this.scores.set(client, { stars: 0, lives: 3 });
      if (this.scores.size !== 2) return;
      void this.lock();
      this.startAt = performance.now() + countdownMs;
      this.broadcast('start', {
        seed: randomInt(1, 0x80000000), countdownMs, bestMs: this.records.bestMs,
      });
      this.clock.setTimeout(() => {
        this.done = true;
        void this.disconnect();
      }, countdownMs + 300_000);
    });

    this.onMessage('progress', (client, score: Score) => {
      const previous = this.scores.get(client);
      const elapsed = performance.now() - this.startAt;
      if (this.done || elapsed < 0 || !score || !previous) return;
      const { stars, lives } = score;
      if (!Number.isInteger(stars) || !Number.isInteger(lives)) return;
      if (stars < previous.stars || stars > previous.stars + 1 || stars * 500 > elapsed) return;
      if (lives > previous.lives || lives < previous.lives - 1) return;
      if (stars === previous.stars && lives === previous.lives) return;
      this.scores.set(client, { stars, lives });
      this.broadcast('rival', { stars, lives }, { except: client });
      if (lives === 0) this.finish(this.clients.find(c => c !== client), 'lives');
      else if (stars === 10) this.finish(client, 'stars');
    });
  }

  onLeave(client: Client) {
    this.scores.delete(client);
    if (this.startAt !== Infinity) this.finish(this.clients[0], 'disconnect');
  }

  private finish(winner: Client | undefined, reason: 'stars' | 'lives' | 'disconnect') {
    if (this.done || !winner) return;
    this.done = true;
    const timeMs = Math.max(0, Math.round(performance.now() - this.startAt));
    if (reason === 'stars') void this.records.sync(timeMs);
    for (const client of this.clients) {
      client.send('finish', { won: winner === client, reason, timeMs, bestMs: this.records.bestMs });
    }
    this.clock.setTimeout(() => void this.disconnect(), 5000);
  }
}

export function raceServer(records: RecordBook, studio = new Studio(records)) {
  const board = new Leaderboard(records, !process.env.RENDER);
  return defineServer({
    greet: false,
    transport: new WebSocketTransport({ maxPayload: 4096 }),
    rooms: { race: defineRoom(class extends Race { protected records = records; }) },
    routes: createRouter({
      scores: createEndpoint('/api/scores', { method: 'GET', requireRequest: true },
        async ctx => board.list(ctx.request)),
      saveScore: createEndpoint('/api/scores', { method: 'POST', requireRequest: true, disableBody: true },
        async ctx => board.save(ctx.request)),
      status: createEndpoint('/api/astra', { method: 'GET' }, async () => studio.status()),
      invent: createEndpoint('/api/astra', { method: 'POST', requireRequest: true, disableBody: true },
        async ctx => studio.create(ctx.request)),
      health: createEndpoint('/health', { method: 'GET' }, async () => Response.json({ ok: true })),
    }),
  });
}
