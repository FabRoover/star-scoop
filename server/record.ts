import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Run, ScorePage, SaveResult } from './leaderboard.js';

type Database = {
  public: {
    Tables: {};
    Views: {};
    Functions: {
      star_scoop_scores: {
        Args: { page_number: number };
        Returns: ScorePage;
      };
      star_scoop_save_score: {
        Args: { write_token: string; id: string; pilot: string; score: number; duration_ms: number };
        Returns: SaveResult;
      };
      star_scoop_reserve: {
        Args: { request_id: string; daily_limit: number; write_token: string };
        Returns: boolean;
      };
      star_scoop_settle: {
        Args: { request_id: string; cost_micros: number; write_token: string };
        Returns: boolean;
      };
      star_scoop_best: {
        Args: { candidate_ms: number | null; write_token: string };
        Returns: number | null;
      };
    };
  };
};

// One Render instance. Keep races responsive even while the database is paused.
export class RecordBook {
  bestMs: number | null = null;
  private db?: SupabaseClient<Database>;

  constructor(url?: string, key?: string, private readonly token = '') {
    if (url && key) {
      this.db = createClient<Database>(url, key, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
    }
  }

  get configured() { return !!this.db && /^[a-f0-9]{64}$/.test(this.token); }

  async scores(page: number): Promise<ScorePage> {
    if (!this.db) throw Error('Missing leaderboard');
    const { data, error } = await this.db.rpc('star_scoop_scores', { page_number: page })
      .abortSignal(AbortSignal.timeout(8000));
    if (error || !data) throw Error('Leaderboard unavailable');
    return data;
  }

  async saveScore(run: Run): Promise<SaveResult> {
    if (!this.configured) throw Error('Missing leaderboard');
    const { data, error } = await this.db!.rpc('star_scoop_save_score', {
      write_token: this.token, id: run.runId, pilot: run.name, score: run.stars, duration_ms: run.timeMs,
    }).abortSignal(AbortSignal.timeout(8000));
    if (error || !data) throw Error('Leaderboard unavailable');
    return data;
  }

  async reserve(request_id: string, daily_limit: number) {
    if (!this.configured) throw Error('Missing ledger');
    const { data, error } = await this.db!.rpc('star_scoop_reserve', {
      write_token: this.token, request_id, daily_limit,
    }).abortSignal(AbortSignal.timeout(5000));
    if (error || typeof data !== 'boolean') throw Error('Ledger unavailable');
    return data;
  }

  async settle(request_id: string, cost_micros: number) {
    const { data, error } = await this.db!.rpc('star_scoop_settle', {
      write_token: this.token, request_id, cost_micros,
    }).abortSignal(AbortSignal.timeout(5000));
    // Leaving the full reservation in place is safe if the update failed.
    if (error || data !== true) console.warn('Retained full Astra reservation.');
  }

  async sync(candidate: number | null = null) {
    if (candidate !== null) {
      if (this.bestMs !== null && this.bestMs <= candidate) return;
      this.bestMs = candidate;
    }
    if (!this.db || (candidate !== null && !/^[a-f0-9]{64}$/.test(this.token))) return;
    try {
      const { data, error } = await this.db.rpc('star_scoop_best', {
        candidate_ms: candidate, write_token: candidate === null ? '' : this.token,
      })
        .abortSignal(AbortSignal.timeout(2500));
      if (error) throw error;
      if (typeof data === 'number' && (this.bestMs === null || data < this.bestMs)) {
        this.bestMs = data;
      }
    } catch {
      console.warn('Supabase unavailable. Keeping the race record in memory.');
    }
  }
}
