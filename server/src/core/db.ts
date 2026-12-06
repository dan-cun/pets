import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { AuthUser, SavedPlan, SavePlanRequest } from '@baybridge/shared';
import { appConfig } from './config.js';

export interface CacheStore {
  get<T>(key: string): T | null;
  set<T>(key: string, value: T, ttlSeconds: number): void;
  delete(key: string): void;
}

export interface StoredSession {
  sessionId: string;
  user: AuthUser;
  oauthAccessToken: string | null;
  expiresAt: number;
}

export interface SessionStore {
  create(user: AuthUser, oauthAccessToken: string | null, ttlSeconds?: number): StoredSession;
  get(sessionId: string): StoredSession | null;
  delete(sessionId: string): void;
}

export interface PlanStore {
  list(userId: string): SavedPlan[];
  get(userId: string, planId: string): SavedPlan | null;
  create(userId: string, payload: SavePlanRequest): SavedPlan;
  delete(userId: string, planId: string): boolean;
}

function initDatabase(dbFilePath: string): DatabaseSync {
  const fullPath = dbFilePath === ':memory:' ? ':memory:' : resolve(process.cwd(), dbFilePath);
  if (fullPath !== ':memory:') {
    mkdirSync(dirname(fullPath), { recursive: true });
  }
  const db = new DatabaseSync(fullPath);
  if (fullPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA synchronous = NORMAL;');
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS kv_cache (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_kv_cache_exp ON kv_cache(expires_at);

    CREATE TABLE IF NOT EXISTS sessions (
      session_id TEXT PRIMARY KEY,
      user_json TEXT NOT NULL,
      oauth_access_token TEXT,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS saved_plans (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      scenario TEXT NOT NULL,
      title TEXT NOT NULL,
      input_json TEXT NOT NULL,
      calc_result_json TEXT NOT NULL,
      action_card_json TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_saved_plans_user ON saved_plans(user_id, created_at DESC);
  `);
  return db;
}

export const db = initDatabase(appConfig.SQLITE_PATH);
const sessionKey = (token: string) => createHash('sha256').update(token).digest('hex');

export const cacheStore: CacheStore = {
  get<T>(key: string): T | null {
    const now = Math.floor(Date.now() / 1000);
    const row = db
      .prepare('SELECT value_json, expires_at FROM kv_cache WHERE key = ?')
      .get(key) as { value_json: string; expires_at: number } | undefined;
    if (!row) return null;
    if (row.expires_at <= now) {
      db.prepare('DELETE FROM kv_cache WHERE key = ?').run(key);
      return null;
    }
    try {
      return JSON.parse(row.value_json) as T;
    } catch {
      return null;
    }
  },
  set<T>(key: string, value: T, ttlSeconds: number): void {
    const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
    db.prepare(
      `INSERT INTO kv_cache (key, value_json, expires_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, expires_at = excluded.expires_at`
    ).run(key, JSON.stringify(value), expiresAt);
  },
  delete(key: string): void {
    db.prepare('DELETE FROM kv_cache WHERE key = ?').run(key);
  },
};

export const sessionStore: SessionStore = {
  create(user, oauthAccessToken, ttlSeconds = 86400 * 7): StoredSession {
    const sessionId = randomBytes(32).toString('hex');
    const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
    db.prepare(
      'INSERT INTO sessions (session_id, user_json, oauth_access_token, expires_at) VALUES (?, ?, ?, ?)'
    ).run(sessionKey(sessionId), JSON.stringify(user), oauthAccessToken, expiresAt);
    return { sessionId, user, oauthAccessToken, expiresAt };
  },
  get(sessionId: string): StoredSession | null {
    const now = Math.floor(Date.now() / 1000);
    const row = db
      .prepare('SELECT session_id, user_json, oauth_access_token, expires_at FROM sessions WHERE session_id = ?')
      .get(sessionKey(sessionId)) as
      | {
          session_id: string;
          user_json: string;
          oauth_access_token: string | null;
          expires_at: number;
        }
      | undefined;
    if (!row) return null;
    if (row.expires_at <= now) {
      db.prepare('DELETE FROM sessions WHERE session_id = ?').run(row.session_id);
      return null;
    }
    return {
      sessionId,
      user: JSON.parse(row.user_json) as AuthUser,
      oauthAccessToken: row.oauth_access_token,
      expiresAt: row.expires_at,
    };
  },
  delete(sessionId: string): void {
    db.prepare('DELETE FROM sessions WHERE session_id = ?').run(sessionKey(sessionId));
  },
};

export const planStore: PlanStore = {
  list(userId: string): SavedPlan[] {
    const rows = db
      .prepare(
        'SELECT id, user_id, scenario, title, input_json, calc_result_json, action_card_json, created_at FROM saved_plans WHERE user_id = ? ORDER BY created_at DESC LIMIT 50'
      )
      .all(userId) as Array<{
      id: string;
      user_id: string;
      scenario: SavedPlan['scenario'];
      title: string;
      input_json: string;
      calc_result_json: string;
      action_card_json: string | null;
      created_at: string;
    }>;
    return rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      scenario: r.scenario,
      title: r.title,
      input: JSON.parse(r.input_json) as Record<string, unknown>,
      calcResult: JSON.parse(r.calc_result_json) as SavedPlan['calcResult'],
      actionCard: r.action_card_json ? (JSON.parse(r.action_card_json) as SavedPlan['actionCard']) : undefined,
      createdAt: r.created_at,
    }));
  },
  get(userId: string, planId: string): SavedPlan | null {
    const r = db
      .prepare(
        'SELECT id, user_id, scenario, title, input_json, calc_result_json, action_card_json, created_at FROM saved_plans WHERE user_id = ? AND id = ?'
      )
      .get(userId, planId) as
      | {
          id: string;
          user_id: string;
          scenario: SavedPlan['scenario'];
          title: string;
          input_json: string;
          calc_result_json: string;
          action_card_json: string | null;
          created_at: string;
        }
      | undefined;
    if (!r) return null;
    return {
      id: r.id,
      userId: r.user_id,
      scenario: r.scenario,
      title: r.title,
      input: JSON.parse(r.input_json) as Record<string, unknown>,
      calcResult: JSON.parse(r.calc_result_json) as SavedPlan['calcResult'],
      actionCard: r.action_card_json ? (JSON.parse(r.action_card_json) as SavedPlan['actionCard']) : undefined,
      createdAt: r.created_at,
    };
  },
  create(userId: string, payload: SavePlanRequest): SavedPlan {
    const id = randomUUID();
    const createdAt = new Date().toISOString();
    db.prepare(
      `INSERT INTO saved_plans (id, user_id, scenario, title, input_json, calc_result_json, action_card_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      userId,
      payload.scenario,
      payload.title,
      JSON.stringify(payload.input),
      JSON.stringify(payload.calcResult),
      payload.actionCard ? JSON.stringify(payload.actionCard) : null,
      createdAt
    );
    return {
      id,
      userId,
      scenario: payload.scenario,
      title: payload.title,
      input: payload.input,
      calcResult: payload.calcResult,
      actionCard: payload.actionCard,
      createdAt,
    };
  },
  delete(userId: string, planId: string): boolean {
    const res = db
      .prepare('DELETE FROM saved_plans WHERE user_id = ? AND id = ?')
      .run(userId, planId);
    return Number(res.changes) > 0;
  },
};
