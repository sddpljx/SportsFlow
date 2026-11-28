import { Hono, type Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { AuthUser, FavoriteTeam, SportType } from '../src/types/user';
import { db } from './db';

const SESSION_COOKIE = 'nf_session';
const SESSION_TTL_SEC = 30 * 24 * 3600; // 30 days
const SESSION_TTL_MS = SESSION_TTL_SEC * 1000;
const SESSION_RENEW_THRESHOLD_MS = 15 * 24 * 3600 * 1000;

interface UserRow {
  id: string;
  username: string;
  email: string;
  password_hash: string;
  created_at: number;
}

interface SessionUserRow {
  token_hash: string;
  expires_at: number;
  id: string;
  username: string;
  email: string;
  created_at: number;
}

interface FavoriteRow {
  sport: SportType;
  team_key: string;
  team_name: string;
  team_logo: string;
  created_at: number;
}

const findByUsernameStmt = db.query<{ id: string }, [string]>(
  `SELECT id FROM users WHERE username = ? LIMIT 1`
);
const findByEmailStmt = db.query<{ id: string }, [string]>(
  `SELECT id FROM users WHERE email = ? LIMIT 1`
);
const findByIdentifierStmt = db.query<UserRow, [string, string]>(
  `SELECT id, username, email, password_hash, created_at
   FROM users
   WHERE username = ? OR email = ?
   LIMIT 1`
);
const insertUserStmt = db.query(
  `INSERT INTO users (id, username, email, password_hash, created_at)
   VALUES (?, ?, ?, ?, ?)`
);

const insertSessionStmt = db.query(
  `INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
   VALUES (?, ?, ?, ?)`
);
const findSessionUserStmt = db.query<SessionUserRow, [string, number]>(
  `SELECT s.token_hash, s.expires_at, u.id, u.username, u.email, u.created_at
   FROM sessions s
   JOIN users u ON u.id = s.user_id
   WHERE s.token_hash = ? AND s.expires_at > ?
   LIMIT 1`
);
const renewSessionStmt = db.query(
  `UPDATE sessions SET expires_at = ? WHERE token_hash = ?`
);
const deleteSessionStmt = db.query(
  `DELETE FROM sessions WHERE token_hash = ?`
);

const listFavoritesStmt = db.query<FavoriteRow, [string]>(
  `SELECT sport, team_key, team_name, team_logo, created_at
   FROM user_favorites
   WHERE user_id = ?
   ORDER BY created_at DESC`
);
const existsFavoriteStmt = db.query<{ one: number }, [string, string, string]>(
  `SELECT 1 AS one FROM user_favorites WHERE user_id = ? AND sport = ? AND team_key = ? LIMIT 1`
);
const upsertFavoriteStmt = db.query(
  `INSERT INTO user_favorites (user_id, sport, team_key, team_name, team_logo, created_at)
   VALUES (?, ?, ?, ?, ?, ?)
   ON CONFLICT(user_id, sport, team_key) DO UPDATE SET
     team_name = excluded.team_name,
     team_logo = CASE WHEN excluded.team_logo != '' THEN excluded.team_logo ELSE user_favorites.team_logo END`
);
const deleteFavoriteStmt = db.query(
  `DELETE FROM user_favorites WHERE user_id = ? AND sport = ? AND team_key = ?`
);

const mergeFavoritesTx = db.transaction((userId: string, items: FavoriteTeam[]) => {
  const now = Date.now();
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    upsertFavoriteStmt.run(
      userId,
      it.sport,
      it.teamKey,
      it.teamName,
      it.teamLogo || '',
      it.createdAt || now - i
    );
  }
});

// Simple sliding-window rate limiter for auth endpoints (SNI stream proxy friendly)
const rateBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 60_000;

function checkAuthRateLimit(c: Context, scope = 'global', maxAttempts = 20): boolean {
  const ip =
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
    c.req.header('x-real-ip')?.trim() ||
    'local';
  const bucketKey = `${ip}:${scope}`;
  const now = Date.now();
  const prev = rateBuckets.get(bucketKey) || [];
  const active = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (active.length >= maxAttempts) {
    rateBuckets.set(bucketKey, active);
    return false;
  }
  active.push(now);
  rateBuckets.set(bucketKey, active);

  if (rateBuckets.size > 2000) {
    for (const [k, arr] of rateBuckets) {
      if (arr.every((ts) => now - ts >= RATE_WINDOW_MS)) {
        rateBuckets.delete(k);
      }
    }
  }
  return true;
}

function hashSessionToken(rawToken: string): string {
  return new Bun.CryptoHasher('sha256').update(rawToken).digest('hex');
}

function generateRawToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Buffer.from(bytes).toString('base64url');
}

function writeSessionCookie(c: Context, rawToken: string): void {
  setCookie(c, SESSION_COOKIE, rawToken, {
    httpOnly: true,
    path: '/',
    sameSite: 'Lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_TTL_SEC,
  });
}

function createSessionForUser(c: Context, userId: string): void {
  const rawToken = generateRawToken();
  const tokenHash = hashSessionToken(rawToken);
  const now = Date.now();
  insertSessionStmt.run(tokenHash, userId, now + SESSION_TTL_MS, now);
  writeSessionCookie(c, rawToken);
}

function getAuthenticatedUser(c: Context): AuthUser | null {
  const rawToken = getCookie(c, SESSION_COOKIE);
  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken);
  const now = Date.now();
  const row = findSessionUserStmt.get(tokenHash, now);
  if (!row) {
    deleteCookie(c, SESSION_COOKIE, { path: '/' });
    return null;
  }

  // Sliding expiration renewal
  if (row.expires_at - now < SESSION_RENEW_THRESHOLD_MS) {
    renewSessionStmt.run(now + SESSION_TTL_MS, tokenHash);
    writeSessionCookie(c, rawToken);
  }

  return {
    id: row.id,
    username: row.username,
    email: row.email,
    createdAt: row.created_at,
  };
}

function getUserFavorites(userId: string): FavoriteTeam[] {
  return listFavoritesStmt.all(userId).map((r) => ({
    sport: r.sport,
    teamKey: r.team_key,
    teamName: r.team_name,
    teamLogo: r.team_logo,
    createdAt: r.created_at,
  }));
}

function sanitizeFavoriteInput(raw: any): FavoriteTeam | null {
  if (!raw || typeof raw !== 'object') return null;
  const sport =
    raw.sport === 'nba' || raw.sport === 'lol' || raw.sport === 'soccer'
      ? (raw.sport as SportType)
      : null;
  const teamKey = String(raw.teamKey || '')
    .trim()
    .toUpperCase();
  if (!sport || !teamKey || teamKey.length > 16 || teamKey === 'TBD') return null;
  const teamName = String(raw.teamName || teamKey).trim().slice(0, 64) || teamKey;
  const teamLogo = String(raw.teamLogo || '').trim().slice(0, 512);
  return { sport, teamKey, teamName, teamLogo };
}

function sanitizeLocalFavoritesList(rawList: unknown): FavoriteTeam[] {
  if (!Array.isArray(rawList)) return [];
  const out: FavoriteTeam[] = [];
  const seen = new Set<string>();
  for (const item of rawList.slice(0, 80)) {
    const clean = sanitizeFavoriteInput(item);
    if (!clean) continue;
    const k = `${clean.sport}:${clean.teamKey}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(clean);
  }
  return out;
}

const USERNAME_RE = /^[a-zA-Z0-9_\u4e00-\u9fa5-]{2,24}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const authApp = new Hono();

authApp.get('/me', (c) => {
  const user = getAuthenticatedUser(c);
  if (!user) {
    return c.json({ user: null, favorites: [] });
  }
  return c.json({
    user,
    favorites: getUserFavorites(user.id),
  });
});

authApp.post('/auth/register', async (c) => {
  if (!checkAuthRateLimit(c, 'register', 20)) {
    return c.json({ error: '操作过于频繁，请 1 分钟后再试' }, 429);
  }

  const body = await c.req.json().catch(() => null);
  const username = String(body?.username || '').trim();
  const email = String(body?.email || '').trim().toLowerCase();
  const password = String(body?.password || '');
  const localFavorites = sanitizeLocalFavoritesList(body?.localFavorites);

  if (!USERNAME_RE.test(username)) {
    return c.json(
      { error: '用户名需为 2~24 位中英文、数字、下划线或短横线' },
      400
    );
  }
  if (!email || email.length > 120 || !EMAIL_RE.test(email)) {
    return c.json({ error: '请输入有效的邮箱地址' }, 400);
  }
  if (password.length < 6 || password.length > 128) {
    return c.json({ error: '密码长度需在 6~128 位之间' }, 400);
  }

  if (findByUsernameStmt.get(username)) {
    return c.json({ error: '该用户名已被占用' }, 409);
  }
  if (findByEmailStmt.get(email)) {
    return c.json({ error: '该邮箱已注册，请直接登录' }, 409);
  }

  const passwordHash = await Bun.password.hash(password);
  const userId = crypto.randomUUID();
  const now = Date.now();

  try {
    insertUserStmt.run(userId, username, email, passwordHash, now);
  } catch {
    return c.json({ error: '用户名或邮箱已被使用' }, 409);
  }

  if (localFavorites.length > 0) {
    mergeFavoritesTx(userId, localFavorites);
  }

  createSessionForUser(c, userId);

  const user: AuthUser = { id: userId, username, email, createdAt: now };
  return c.json({
    user,
    favorites: getUserFavorites(userId),
  });
});

authApp.post('/auth/login', async (c) => {
  const body = await c.req.json().catch(() => null);
  const identifier = String(body?.identifier || '').trim();
  const password = String(body?.password || '');
  const localFavorites = sanitizeLocalFavoritesList(body?.localFavorites);

  if (!checkAuthRateLimit(c, `login:${identifier.toLowerCase() || 'empty'}`, 12)) {
    return c.json({ error: '登录尝试过于频繁，请 1 分钟后再试' }, 429);
  }

  if (!identifier || !password) {
    return c.json({ error: '请输入用户名/邮箱和密码' }, 400);
  }

  const row = findByIdentifierStmt.get(identifier, identifier.toLowerCase());
  if (!row) {
    return c.json({ error: '账号或密码不正确' }, 401);
  }

  const valid = await Bun.password.verify(password, row.password_hash);
  if (!valid) {
    return c.json({ error: '账号或密码不正确' }, 401);
  }

  if (localFavorites.length > 0) {
    mergeFavoritesTx(row.id, localFavorites);
  }

  createSessionForUser(c, row.id);

  const user: AuthUser = {
    id: row.id,
    username: row.username,
    email: row.email,
    createdAt: row.created_at,
  };
  return c.json({
    user,
    favorites: getUserFavorites(row.id),
  });
});

authApp.post('/auth/logout', (c) => {
  const rawToken = getCookie(c, SESSION_COOKIE);
  if (rawToken) {
    deleteSessionStmt.run(hashSessionToken(rawToken));
  }
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
  return c.json({ ok: true });
});

authApp.post('/me/favorites/toggle', async (c) => {
  const user = getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: '请先登录' }, 401);
  }

  const body = await c.req.json().catch(() => null);
  const item = sanitizeFavoriteInput(body);
  if (!item) {
    return c.json({ error: '无效的球队参数' }, 400);
  }

  const exists = Boolean(existsFavoriteStmt.get(user.id, item.sport, item.teamKey));
  if (exists) {
    deleteFavoriteStmt.run(user.id, item.sport, item.teamKey);
  } else {
    upsertFavoriteStmt.run(
      user.id,
      item.sport,
      item.teamKey,
      item.teamName,
      item.teamLogo,
      Date.now()
    );
  }

  return c.json({
    favorited: !exists,
    favorites: getUserFavorites(user.id),
  });
});
