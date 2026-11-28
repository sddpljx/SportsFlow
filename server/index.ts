import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serveStatic } from 'hono/bun';
import { streamSSE } from 'hono/streaming';
import {
  getGameDetail,
  getNbaLeaders,
  getNbaTeamHub,
  getPlayerGameLog,
  getScoreboardByBeijingDate,
  getStandings,
  getTodayBeijingDate,
  getUpcomingScoreboard,
} from './adapters/espn-nba';
import {
  getLolMatchDetail,
  getLolPlayerTrend,
  getLolSchedule,
  getLolStandings,
  getLolTeamHub,
} from './adapters/riot-lol';
import {
  getSoccerMatchDetail,
  getSoccerPlayerProfile,
  getSoccerScoreboardByBeijingDate,
  getSoccerStandings,
  getSoccerTeamHub,
  getSoccerUpcoming,
} from './adapters/espn-soccer';
import { getCrossSportPulse, getSearchDirectory } from './search-directory';
import { authApp } from './auth';
import { apiCache } from './cache';
import { streamHub } from './stream-hub';
import type { LolRegionFilter } from '../src/types/lol';
import type { SoccerLeagueFilter, SoccerLeagueKey } from '../src/types/soccer';

const app = new Hono();

app.use(
  '/api/*',
  cors({
    origin: (origin) => origin || '*',
    credentials: true,
  })
);

app.route('/api', authApp);

app.get('/api/health', (c) =>
  c.json({
    ok: true,
    service: 'newsflow-gateway',
    sports: ['nba', 'soccer', 'lol'],
    todayBeijing: getTodayBeijingDate(),
    uptimeSec: Math.round(process.uptime()),
    cache: apiCache.stats(),
    streamHub: streamHub.stats(),
  })
);

// ============================================================
// NBA Endpoints
// ============================================================
app.get('/api/nba/upcoming', async (c) => {
  const simulate = c.req.query('simulate') === '1';
  try {
    const data = await getUpcomingScoreboard(simulate);
    return c.json(data);
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to load upcoming schedule' }, 502);
  }
});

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

app.get('/api/nba/leaders', async (c) => {
  try {
    const leaders = await getNbaLeaders();
    return c.json(leaders);
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to load NBA leaders' }, 502);
  }
});

app.get('/api/nba/team/:key', async (c) => {
  const key = c.req.param('key');
  try {
    const hub = await getNbaTeamHub(key);
    return c.json(hub);
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to load NBA team hub' }, 502);
  }
});

app.get('/api/nba/player/:id/gamelog', async (c) => {
  const id = c.req.param('id');
  try {
    const log = await getPlayerGameLog(id);
    return c.json(log);
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to load player game log' }, 502);
  }
});

app.get('/api/nba/stream', (c) => {
  const mode = c.req.query('mode') === 'upcoming' ? 'upcoming' : 'date';
  const date = c.req.query('date') || getTodayBeijingDate();
  const simulate = c.req.query('simulate') === '1';
  const watchGameId = c.req.query('gameId') || '';
  const modeTag = simulate ? 'sim' : 'real';

  return streamSSE(c, async (stream) => {
    let closed = false;
    let writeQueue = Promise.resolve();

    const enqueueSSE = (msg: { event: string; id?: string; data: string }) => {
      if (closed) return;
      writeQueue = writeQueue
        .then(async () => {
          if (!closed) {
            await stream.writeSSE(msg);
          }
        })
        .catch(() => {
          closed = true;
        });
    };

    const unsubBoard =
      mode === 'upcoming'
        ? streamHub.subscribe(
            {
              key: `nba:upcoming:${modeTag}`,
              eventName: 'upcomingScoreboard',
              fetcher: () => getUpcomingScoreboard(simulate, { allowStale: false }),
              resolveIntervalMs: (up) => {
                if (simulate) return 2200;
                return up.liveCount > 0 ? 6_500 : 45_000;
              },
            },
            (event, payloadJson, seq) => {
              enqueueSSE({ event, id: String(seq), data: payloadJson });
            },
            (errMessage) => {
              enqueueSSE({
                event: 'streamError',
                data: JSON.stringify({ message: errMessage }),
              });
            }
          )
        : streamHub.subscribe(
            {
              key: `nba:board:${date}:${modeTag}`,
              eventName: 'scoreboard',
              fetcher: () => getScoreboardByBeijingDate(date, simulate, { allowStale: false }),
              resolveIntervalMs: (board) => {
                if (simulate) return 2200;
                if (board.immutable) return null;
                return board.liveCount > 0 ? 6_500 : 60_000;
              },
            },
            (event, payloadJson, seq) => {
              enqueueSSE({ event, id: String(seq), data: payloadJson });
            },
            (errMessage) => {
              enqueueSSE({
                event: 'streamError',
                data: JSON.stringify({ message: errMessage }),
              });
            }
          );

    const unsubDetail = watchGameId
      ? streamHub.subscribe(
          {
            key: `nba:game:${watchGameId}:${modeTag}`,
            eventName: 'gameDetail',
            fetcher: () => getGameDetail(watchGameId, simulate, { allowStale: false }),
            resolveIntervalMs: (detail) => {
              if (simulate) return 2200;
              if (detail.game.state === 'post') return null;
              return detail.game.state === 'in' ? 6_000 : 60_000;
            },
          },
          (event, payloadJson, seq) => {
            enqueueSSE({ event, id: String(seq), data: payloadJson });
          }
        )
      : null;

    const cleanup = () => {
      if (closed) return;
      closed = true;
      unsubBoard();
      unsubDetail?.();
    };

    stream.onAbort(cleanup);

    try {
      while (!closed) {
        await stream.sleep(15_000);
        if (!closed) {
          enqueueSSE({ event: 'ping', data: 'ok' });
        }
      }
    } finally {
      cleanup();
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

app.get('/api/lol/team/:key', async (c) => {
  const key = c.req.param('key');
  try {
    const hub = await getLolTeamHub(key);
    return c.json(hub);
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to load LoL team hub' }, 502);
  }
});

app.get('/api/lol/player/trend', async (c) => {
  const name = c.req.query('name') || '';
  const team = c.req.query('team') || '';
  const playerId = c.req.query('id') || undefined;
  const role = c.req.query('role') || undefined;
  if (!name && !playerId) {
    return c.json({ error: 'Missing player name or id' }, 400);
  }
  try {
    const trend = await getLolPlayerTrend({
      displayName: name,
      teamCode: team,
      playerId,
      role,
    });
    return c.json(trend);
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to load LoL player trend' }, 502);
  }
});

app.get('/api/lol/stream', (c) => {
  const region = (c.req.query('region') || 'all') as LolRegionFilter;
  const simulate = c.req.query('simulate') === '1';
  const watchMatchId = c.req.query('matchId') || '';
  const watchGameNum = c.req.query('game') ? Number(c.req.query('game')) : undefined;
  const modeTag = simulate ? 'sim' : 'real';

  return streamSSE(c, async (stream) => {
    let closed = false;
    let writeQueue = Promise.resolve();

    const enqueueSSE = (msg: { event: string; id?: string; data: string }) => {
      if (closed) return;
      writeQueue = writeQueue
        .then(async () => {
          if (!closed) {
            await stream.writeSSE(msg);
          }
        })
        .catch(() => {
          closed = true;
        });
    };

    const unsubSched = streamHub.subscribe(
      {
        key: `lol:sched:${region}:${modeTag}`,
        eventName: 'lolSchedule',
        fetcher: () => getLolSchedule(region, simulate),
        resolveIntervalMs: (sched) => {
          if (simulate) return 2200;
          return sched.liveCount > 0 ? 12_000 : 60_000;
        },
      },
      (event, payloadJson, seq) => {
        enqueueSSE({ event, id: String(seq), data: payloadJson });
      },
      (errMessage) => {
        enqueueSSE({
          event: 'streamError',
          data: JSON.stringify({ message: errMessage }),
        });
      }
    );

    const unsubDetail = watchMatchId
      ? streamHub.subscribe(
          {
            key: `lol:match:${watchMatchId}:g${watchGameNum ?? 'auto'}:${modeTag}`,
            eventName: 'lolMatchDetail',
            fetcher: () => getLolMatchDetail(watchMatchId, watchGameNum, simulate),
            resolveIntervalMs: (detail) => {
              if (simulate) return 2200;
              if (detail.match.state === 'completed') return null;
              return detail.match.state === 'inProgress' ? 10_000 : 60_000;
            },
          },
          (event, payloadJson, seq) => {
            enqueueSSE({ event, id: String(seq), data: payloadJson });
          }
        )
      : null;

    const cleanup = () => {
      if (closed) return;
      closed = true;
      unsubSched();
      unsubDetail?.();
    };

    stream.onAbort(cleanup);

    try {
      while (!closed) {
        await stream.sleep(15_000);
        if (!closed) {
          enqueueSSE({ event: 'ping', data: 'ok' });
        }
      }
    } finally {
      cleanup();
    }
  });
});

// ============================================================
// Football (UCL & Top 5 European Leagues) Endpoints
// ============================================================
app.get('/api/soccer/upcoming', async (c) => {
  const league = (c.req.query('league') || 'all') as SoccerLeagueFilter;
  const simulate = c.req.query('simulate') === '1';
  try {
    const data = await getSoccerUpcoming(league, simulate);
    return c.json(data);
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to load upcoming football fixtures' }, 502);
  }
});

app.get('/api/soccer/scoreboard', async (c) => {
  const date = c.req.query('date') || getTodayBeijingDate();
  const league = (c.req.query('league') || 'all') as SoccerLeagueFilter;
  const simulate = c.req.query('simulate') === '1';
  try {
    const data = await getSoccerScoreboardByBeijingDate(date, league, simulate);
    return c.json(data);
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to load football scoreboard' }, 502);
  }
});

app.get('/api/soccer/game/:id', async (c) => {
  const id = c.req.param('id');
  const simulate = c.req.query('simulate') === '1';
  try {
    const detail = await getSoccerMatchDetail(id, simulate);
    return c.json(detail);
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to load football match detail' }, 502);
  }
});

app.get('/api/soccer/standings', async (c) => {
  const league = (c.req.query('league') || 'ucl') as SoccerLeagueKey;
  try {
    const data = await getSoccerStandings(league);
    return c.json(data);
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to load football standings' }, 502);
  }
});

app.get('/api/soccer/team/:id', async (c) => {
  const id = c.req.param('id');
  try {
    const hub = await getSoccerTeamHub(id);
    return c.json(hub);
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to load football club hub' }, 502);
  }
});

app.get('/api/soccer/player/:id', async (c) => {
  const id = c.req.param('id');
  try {
    const profile = await getSoccerPlayerProfile(id);
    return c.json(profile);
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to load football player profile' }, 502);
  }
});

// ============================================================
// Global Search Directory & Cross-Sport Pulse (My Feed + Clutch Alerts)
// ============================================================
app.get('/api/search/directory', async (c) => {
  try {
    const dir = await getSearchDirectory();
    return c.json(dir);
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to build search directory' }, 502);
  }
});

app.get('/api/pulse', async (c) => {
  const simulate = c.req.query('simulate') === '1';
  try {
    const pulse = await getCrossSportPulse(simulate);
    return c.json(pulse);
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to load cross-sport pulse' }, 502);
  }
});

app.get('/api/pulse/stream', (c) => {
  const simulate = c.req.query('simulate') === '1';
  const modeTag = simulate ? 'sim' : 'real';

  return streamSSE(c, async (stream) => {
    let closed = false;
    let writeQueue = Promise.resolve();

    const enqueueSSE = (msg: { event: string; id?: string; data: string }) => {
      if (closed) return;
      writeQueue = writeQueue
        .then(async () => {
          if (!closed) {
            await stream.writeSSE(msg);
          }
        })
        .catch(() => {
          closed = true;
        });
    };

    const unsub = streamHub.subscribe(
      {
        key: `global:pulse:${modeTag}`,
        eventName: 'crossSportPulse',
        fetcher: () => getCrossSportPulse(simulate),
        resolveIntervalMs: (p) => {
          if (simulate) return 2600;
          const totalLive =
            p.nba.liveGames.length +
            p.soccer.liveMatches.length +
            p.lol.liveMatches.length;
          return totalLive > 0 ? 10_000 : 45_000;
        },
      },
      (event, payloadJson, seq) => {
        enqueueSSE({ event, id: String(seq), data: payloadJson });
      },
      (errMessage) => {
        enqueueSSE({
          event: 'streamError',
          data: JSON.stringify({ message: errMessage }),
        });
      }
    );

    const cleanup = () => {
      if (closed) return;
      closed = true;
      unsub();
    };

    stream.onAbort(cleanup);

    try {
      while (!closed) {
        await stream.sleep(15_000);
        if (!closed) {
          enqueueSSE({ event: 'ping', data: 'ok' });
        }
      }
    } finally {
      cleanup();
    }
  });
});

app.get('/api/soccer/stream', (c) => {
  const mode = c.req.query('mode') === 'upcoming' ? 'upcoming' : 'date';
  const date = c.req.query('date') || getTodayBeijingDate();
  const league = (c.req.query('league') || 'all') as SoccerLeagueFilter;
  const simulate = c.req.query('simulate') === '1';
  const watchGameId = c.req.query('gameId') || '';
  const modeTag = simulate ? 'sim' : 'real';

  return streamSSE(c, async (stream) => {
    let closed = false;
    let writeQueue = Promise.resolve();

    const enqueueSSE = (msg: { event: string; id?: string; data: string }) => {
      if (closed) return;
      writeQueue = writeQueue
        .then(async () => {
          if (!closed) {
            await stream.writeSSE(msg);
          }
        })
        .catch(() => {
          closed = true;
        });
    };

    const unsubBoard =
      mode === 'upcoming'
        ? streamHub.subscribe(
            {
              key: `soccer:upcoming:${league}:${modeTag}`,
              eventName: 'soccerUpcoming',
              fetcher: () => getSoccerUpcoming(league, simulate, { allowStale: false }),
              resolveIntervalMs: (up) => {
                if (simulate) return 2200;
                return up.liveCount > 0 ? 10_000 : 60_000;
              },
            },
            (event, payloadJson, seq) => {
              enqueueSSE({ event, id: String(seq), data: payloadJson });
            },
            (errMessage) => {
              enqueueSSE({
                event: 'streamError',
                data: JSON.stringify({ message: errMessage }),
              });
            }
          )
        : streamHub.subscribe(
            {
              key: `soccer:board:${date}:${league}:${modeTag}`,
              eventName: 'soccerScoreboard',
              fetcher: () =>
                getSoccerScoreboardByBeijingDate(date, league, simulate, {
                  allowStale: false,
                }),
              resolveIntervalMs: (board) => {
                if (simulate) return 2200;
                if (board.immutable) return null;
                return board.liveCount > 0 ? 10_000 : 60_000;
              },
            },
            (event, payloadJson, seq) => {
              enqueueSSE({ event, id: String(seq), data: payloadJson });
            },
            (errMessage) => {
              enqueueSSE({
                event: 'streamError',
                data: JSON.stringify({ message: errMessage }),
              });
            }
          );

    const unsubDetail = watchGameId
      ? streamHub.subscribe(
          {
            key: `soccer:game:${watchGameId}:${modeTag}`,
            eventName: 'soccerDetail',
            fetcher: () =>
              getSoccerMatchDetail(watchGameId, simulate, { allowStale: false }),
            resolveIntervalMs: (detail) => {
              if (simulate) return 2200;
              if (detail.match.state === 'post') return null;
              return detail.match.state === 'in' ? 10_000 : 60_000;
            },
          },
          (event, payloadJson, seq) => {
            enqueueSSE({ event, id: String(seq), data: payloadJson });
          }
        )
      : null;

    const cleanup = () => {
      if (closed) return;
      closed = true;
      unsubBoard();
      unsubDetail?.();
    };

    stream.onAbort(cleanup);

    try {
      while (!closed) {
        await stream.sleep(15_000);
        if (!closed) {
          enqueueSSE({ event: 'ping', data: 'ok' });
        }
      }
    } finally {
      cleanup();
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
