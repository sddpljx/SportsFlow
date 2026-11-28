import { Database } from 'bun:sqlite';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const dataDir = resolve(process.env.DATA_DIR || './data');
mkdirSync(dataDir, { recursive: true });

export const dbPath = join(dataDir, 'newsflow.db');
export const db = new Database(dbPath, { create: true });

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;

  CREATE TABLE IF NOT EXISTS cache_snapshots (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    stale_until INTEGER NOT NULL,
    immutable INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_cache_cleanup
    ON cache_snapshots(immutable, stale_until);

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

  CREATE TABLE IF NOT EXISTS user_favorites (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sport TEXT NOT NULL CHECK(sport IN ('nba', 'lol', 'soccer')),
    team_key TEXT NOT NULL,
    team_name TEXT NOT NULL,
    team_logo TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, sport, team_key)
  );

  CREATE INDEX IF NOT EXISTS idx_favorites_user
    ON user_favorites(user_id, created_at DESC);
`);

// Safe idempotent migration for pre-v1.8 databases where user_favorites CHECK lacked 'soccer'
const favTableSqlRow = db
  .query<{ sql: string }, []>(
    `SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'user_favorites'`
  )
  .get();

if (favTableSqlRow?.sql && !favTableSqlRow.sql.includes("'soccer'")) {
  db.exec(`
    BEGIN IMMEDIATE;
    CREATE TABLE user_favorites_v2 (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      sport TEXT NOT NULL CHECK(sport IN ('nba', 'lol', 'soccer')),
      team_key TEXT NOT NULL,
      team_name TEXT NOT NULL,
      team_logo TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, sport, team_key)
    );
    INSERT INTO user_favorites_v2 (user_id, sport, team_key, team_name, team_logo, created_at)
      SELECT user_id, sport, team_key, team_name, team_logo, created_at FROM user_favorites;
    DROP TABLE user_favorites;
    ALTER TABLE user_favorites_v2 RENAME TO user_favorites;
    CREATE INDEX IF NOT EXISTS idx_favorites_user
      ON user_favorites(user_id, created_at DESC);
    COMMIT;
  `);
}

const FOURTEEN_DAYS_MS = 14 * 24 * 3600 * 1000;

const cleanupExpiredSessionsStmt = db.query(
  `DELETE FROM sessions WHERE expires_at <= ?`
);
const cleanupOldSnapshotsStmt = db.query(
  `DELETE FROM cache_snapshots WHERE immutable = 0 AND stale_until < ?`
);
const cacheCountStmt = db.query<{ total: number; immutableCount: number }, []>(
  `SELECT COUNT(*) AS total, COALESCE(SUM(immutable), 0) AS immutableCount FROM cache_snapshots`
);

export function runDbMaintenance(): void {
  const now = Date.now();
  try {
    cleanupExpiredSessionsStmt.run(now);
    cleanupOldSnapshotsStmt.run(now - FOURTEEN_DAYS_MS);
  } catch (err) {
    console.warn('[newsflow:db] maintenance warning:', err);
  }
}

export function getDbCacheCounts(): { total: number; immutableCount: number } {
  return cacheCountStmt.get() ?? { total: 0, immutableCount: 0 };
}

runDbMaintenance();
const maintenanceTimer = setInterval(runDbMaintenance, 3600_000);
maintenanceTimer.unref?.();
