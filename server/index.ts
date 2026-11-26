import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serveStatic } from 'hono/bun';
import { streamSSE } from 'hono/streaming';
import {
  getGameDetail,
  getScoreboardByBeijingDate,
  getStandings,
  getTodayBeijingDate,
} from './adapters/espn-nba';
import {
  getLolMatchDetail,
  getLolSchedule,
  getLolStandings,
} from './adapters/riot-lol';
import type { LolRegionFilter } from '../src/types/lol';

const app = new Hono();

app.use('/api/*', cors());

app.get('/api/health', (c) =>
  c.json({
    ok: true,
    service: 'newsflow-gateway',
    sports: ['nba', 'lol'],
    todayBeijing: getTodayBeijingDate(),
    uptimeSec: Math.round(process.uptime()),
  })
);

// ============================================================
// NBA Endpoints
// ============================================================
app.get('/api/nba/scoreboard', async (c) => {
  const date = c.req.query('date') || getTodayBeijingDate();
  const simulate = c.req.query('simulate') === '1';
  try {
    const data = await getScoreboardByBeijingDate(date, simulate);
    return c.json(data);
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to load scoreboard' }, 502);
  }
});

app.get('/api/nba/game/:id', async (c) => {
  const id = c.req.param('id');
  const simulate = c.req.query('simulate') === '1';
  try {
    const detail = await getGameDetail(id, simulate);
    return c.json(detail);
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to load game detail' }, 502);
  }
});

app.get('/api/nba/standings', async (c) => {
  try {
    const standings = await getStandings();
    return c.json(standings);
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to load standings' }, 502);
  }
});

app.get('/api/nba/stream', (c) => {
  const date = c.req.query('date') || getTodayBeijingDate();
  const simulate = c.req.query('simulate') === '1';
  const watchGameId = c.req.query('gameId') || '';

  return streamSSE(c, async (stream) => {
    let closed = false;
    stream.onAbort(() => {
      closed = true;
    });

    const intervalMs = simulate ? 2200 : 12000;
    let seq = 0;

    while (!closed) {
      try {
        const board = await getScoreboardByBeijingDate(date, simulate);
        await stream.writeSSE({
          event: 'scoreboard',
          id: String(++seq),
          data: JSON.stringify(board),
        });

        if (watchGameId && (simulate || board.liveCount > 0)) {
          try {
            const detail = await getGameDetail(watchGameId, simulate);
            await stream.writeSSE({
              event: 'gameDetail',
              id: String(++seq),
              data: JSON.stringify(detail),
            });
          } catch {
            // Ignore transient detail error
          }
        }
      } catch (err: any) {
        await stream.writeSSE({
          event: 'streamError',
          data: JSON.stringify({ message: err?.message || 'Upstream error' }),
        });
      }

      const steps = Math.ceil(intervalMs / 1000);
      for (let i = 0; i < steps && !closed; i++) {
        await stream.sleep(Math.min(1000, intervalMs - i * 1000));
        if (!closed && i > 0 && i % 7 === 0) {
          await stream.writeSSE({ event: 'ping', data: 'ok' });
        }
      }
    }
  });
});

// ============================================================
// LOL (LPL / LCK / Worlds) Endpoints
// ============================================================
app.get('/api/lol/schedule', async (c) => {
  const region = (c.req.query('region') || 'all') as LolRegionFilter;
  const simulate = c.req.query('simulate') === '1';
  try {
    const data = await getLolSchedule(region, simulate);
    return c.json(data);
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to load LoL schedule' }, 502);
  }
});

app.get('/api/lol/match/:id', async (c) => {
  const id = c.req.param('id');
  const gameNum = c.req.query('game') ? Number(c.req.query('game')) : undefined;
  const simulate = c.req.query('simulate') === '1';
  try {
    const detail = await getLolMatchDetail(id, gameNum, simulate);
    return c.json(detail);
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to load LoL match detail' }, 502);
  }
});

app.get('/api/lol/standings', async (c) => {
  try {
    const data = await getLolStandings();
    return c.json(data);
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to load LoL standings' }, 502);
  }
});

app.get('/api/lol/stream', (c) => {
  const region = (c.req.query('region') || 'all') as LolRegionFilter;
  const simulate = c.req.query('simulate') === '1';
  const watchMatchId = c.req.query('matchId') || '';
  const watchGameNum = c.req.query('game') ? Number(c.req.query('game')) : undefined;

  return streamSSE(c, async (stream) => {
    let closed = false;
    stream.onAbort(() => {
      closed = true;
    });

    const intervalMs = simulate ? 2200 : 12000;
    let seq = 0;

    while (!closed) {
      try {
        const sched = await getLolSchedule(region, simulate);
        await stream.writeSSE({
          event: 'lolSchedule',
          id: String(++seq),
          data: JSON.stringify(sched),
        });

        if (watchMatchId && (simulate || sched.liveCount > 0)) {
          try {
            const detail = await getLolMatchDetail(watchMatchId, watchGameNum, simulate);
            await stream.writeSSE({
              event: 'lolMatchDetail',
              id: String(++seq),
              data: JSON.stringify(detail),
            });
          } catch {
            // Ignore transient detail error
          }
        }
      } catch (err: any) {
        await stream.writeSSE({
          event: 'streamError',
          data: JSON.stringify({ message: err?.message || 'Upstream LoL error' }),
        });
      }

      const steps = Math.ceil(intervalMs / 1000);
      for (let i = 0; i < steps && !closed; i++) {
        await stream.sleep(Math.min(1000, intervalMs - i * 1000));
        if (!closed && i > 0 && i % 7 === 0) {
          await stream.writeSSE({ event: 'ping', data: 'ok' });
        }
      }
    }
  });
});

if (process.env.NODE_ENV === 'production') {
  app.use('/*', serveStatic({ root: './dist' }));
  app.get('*', serveStatic({ path: './dist/index.html' }));
}

const port = Number(process.env.PORT || 3001);
console.log(`[newsflow] Hono API gateway listening on http://127.0.0.1:${port}`);

export default {
  port,
  idleTimeout: 120,
  fetch: app.fetch,
};
