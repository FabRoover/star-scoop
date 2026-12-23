import { createClient, type SupabaseClient } from '@supabase/supabase-js';

type Database = {
  public: {
    Tables: {};
    Views: {};
    Functions: {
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
