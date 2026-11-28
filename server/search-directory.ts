import type {
  CrossSportPulseResponse,
  SearchDirectoryItem,
  SearchDirectoryResponse,
} from '../src/types/search';
import type { SoccerLeagueKey } from '../src/types/soccer';
import { apiCache } from './cache';
import {
  getNbaLeaders,
  getScoreboardByBeijingDate,
  getStandings,
  getTodayBeijingDate,
  getUpcomingScoreboard,
} from './adapters/espn-nba';
import {
  getSoccerStandings,
  getSoccerUpcoming,
} from './adapters/espn-soccer';
import {
  getLolSchedule,
  getLolSearchEntities,
} from './adapters/riot-lol';
import {
  NBA_PLAYER_CN_MAP,
  RAW_NBA_TEAMS,
  toEspnTeamSlug,
} from './nba-dict';
import {
  SOCCER_CLUBS_BY_ID,
  SOCCER_LEAGUE_ORDER,
  SOCCER_PLAYER_CN_MAP,
} from './soccer-dict';

const NBA_TEAM_ALIASES: Record<string, string> = {
  LAL: '紫金军团 湖勇 Los Angeles Lakers',
  GSW: '金州 勇 湖勇 Golden State Warriors',
  BOS: '绿军 凯子 Boston Celtics',
  LAC: '破船 航母 Los Angeles Clippers',
  DEN: '丹佛 矿工 Denver Nuggets',
  DAL: '小牛 达拉斯 Dallas Mavericks',
  HOU: '休城 窝火 Houston Rockets',
  OKC: '鹅城 雷霆 Oklahoma City Thunder',
  SAS: '银黑军团 圣城 San Antonio Spurs',
  NYK: '大苹果 纽约 New York Knicks',
  PHI: '费城 数字人 Philadelphia 76ers',
  MIL: '鹿 密尔沃基 Milwaukee Bucks',
  MIN: '狼队 明尼苏达 Minnesota Timberwolves',
  PHX: '日 菲尼克斯 Phoenix Suns',
  MIA: '迈阿密 南海岸 Miami Heat',
  CLE: '克城 骑 Cleveland Cavaliers',
  MEM: '熊 孟菲斯 Memphis Grizzlies',
  BKN: '蔡老板 布鲁克林 Brooklyn Nets',
};

const SOCCER_CLUB_ALIASES: Record<string, string> = {
  '86': '皇马 银河战舰 美凌格 Real Madrid RMA',
  '83': '巴萨 红蓝军团 萨村 FC Barcelona BAR',
  '1068': '马竞 床单军团 Atletico Madrid ATM',
  '382': '曼城 蓝月亮 Manchester City MCI',
  '359': '阿森纳 枪手 兵工厂 破厂 Arsenal ARS',
  '364': '利物浦 红军 渣叔 斯洛特 Liverpool LIV',
  '363': '切尔西 蓝军 车子 Chelsea CHE',
  '360': '曼联 红魔 抬联 Manchester United MUN',
  '367': '热刺 白百何 Tottenham Hotspur TOT',
  '132': '拜仁 南大王 仁慕尼黑 Bayern Munich BAY',
  '124': '多特 大黄蜂 横 Borussia Dortmund BVB',
  '131': '药厂 勒沃库森 Bayer Leverkusen LEV',
  '110': '国米 蓝黑军团 小国际 Inter Milan INT',
  '103': 'AC米兰 红黑军团 毛豆 Milan ACM',
  '111': '尤文 斑马军团 老妇人 Juventus JUV',
  '114': '那不勒斯 拿波里 Napoli NAP',
  '160': '大巴黎 PSG 巴黎圣日耳曼 Paris Saint-Germain',
};

const LOL_TEAM_ALIASES: Record<string, string> = {
  BLG: '碧螺春 全华班 Bilibili Gaming',
  TES: '滔搏 水鬼 Top Esports',
  IG: '极 仁川 Invictus Gaming',
  WBG: '微博 Weibo Gaming',
  JDG: '京东 京 JD Gaming',
  EDG: '骑士 国电 EDward Gaming',
  RNG: '皇族 Royal Never Give Up',
  AL: "Anyone's Legend 熊猫",
  LNG: '李宁 LNG Esports',
  T1: 'SKT 大魔王 飞科 T1 Esports',
  GEN: '三星 Gen.G Generation Gaming',
  HLE: '韩华 橘子 Hanwha Life Esports',
  DK: 'DWG 大乌龟 Dplus KIA',
  KT: '通信社 过山车 KT Rolster',
  G2: '乐观家族 兔队 G2 Esports',
};

const LOL_PLAYER_ALIASES: Record<string, string> = {
  faker: '李相赫 大魔王 飞科 李哥',
  bin: '陈泽彬 阿宾 彬哥 世一上',
  knight: '卓定 左手 黄金左手',
  jackeylove: '喻文波 阿水 水子哥 jkl',
  theshy: '姜承録 晒哥 shy哥',
  rookie: '宋义进 肉鸡 鸡哥',
  chovy: '郑志勋 右手 超威',
  zeus: '崔祐齐 宙斯 杰斯',
  viper: '朴到贤 老公 毒蛇',
  ruler: '朴载赫 尺帝',
  keria: '柳岷析 k博士 小k',
  oner: '文炫竣 大o',
  canyon: '金建敷 三叔 北极熊',
  xiaohu: '李元浩 小虎 虎大将军 春之虎帝',
  tian: '高天亮 小天',
  gala: '陈伟 嘎啦 gala8',
  meiko: '田野 妹扣',
  '369': '白家浩 9哥 69哥',
  kanavi: '徐进赫 看片哥',
  scout: '李汭燦 学弟 小学弟',
  showmaker: '许秀 荣光哥',
  peyz: '金修奂 小王子',
};

export async function getSearchDirectory(): Promise<SearchDirectoryResponse> {
  const { data } = await apiCache.getOrFetch(
    'search:directory:v1',
    600_000,
    async () => {
      const [
        nbaStandingsRes,
        nbaLeadersRes,
        nbaUpcomingRes,
        lolEntitiesRes,
        soccerUpcomingRes,
        ...soccerStandingsList
      ] = await Promise.allSettled([
        getStandings(),
        getNbaLeaders(),
        getUpcomingScoreboard(false),
        getLolSearchEntities(),
        getSoccerUpcoming('all', false),
        ...SOCCER_LEAGUE_ORDER.map((lg: SoccerLeagueKey) => getSoccerStandings(lg)),
      ]);

      const items: SearchDirectoryItem[] = [];

      // 1. All 30 NBA Teams
      const nbaRecordByAbbr = new Map<string, string>();
      const nbaLogoByAbbr = new Map<string, string>();
      if (nbaStandingsRes.status === 'fulfilled') {
        for (const row of [
          ...nbaStandingsRes.value.east,
          ...nbaStandingsRes.value.west,
        ]) {
          nbaRecordByAbbr.set(
            row.team.abbr,
            `${row.wins}胜${row.losses}负 · #${row.seed}`
          );
          if (row.team.logo) nbaLogoByAbbr.set(row.team.abbr, row.team.logo);
        }
      }

      for (const meta of Object.values(RAW_NBA_TEAMS)) {
        const slug = toEspnTeamSlug(meta.abbr);
        const logo =
          nbaLogoByAbbr.get(meta.abbr) ||
          `https://a.espncdn.com/i/teamlogos/nba/500/scoreboard/${slug}.png`;
        const rec = nbaRecordByAbbr.get(meta.abbr);
        const alias = NBA_TEAM_ALIASES[meta.abbr] || '';
        items.push({
          uid: `nba_team:${meta.abbr}`,
          kind: 'nba_team',
          sport: 'nba',
          id: meta.abbr,
          titleCn: meta.fullNameCn,
          subtitle: rec ? `NBA · ${rec}` : `NBA · ${meta.abbr}`,
          logo,
          color: meta.color,
          teamKey: meta.abbr,
          teamNameCn: meta.nameCn,
          keywords: `${meta.abbr} ${meta.cityCn} ${meta.nameCn} ${meta.fullNameCn} ${alias}`.toLowerCase(),
          priority: NBA_TEAM_ALIASES[meta.abbr] ? 95 : 82,
        });
      }

      // 2. NBA Star Players (Leaders + Active Scoreboard Top Performers)
      const nbaPlayerSeen = new Set<string>();
      const reverseNbaEnByCn = new Map<string, string>();
      for (const [en, cn] of Object.entries(NBA_PLAYER_CN_MAP)) {
        reverseNbaEnByCn.set(cn, en);
      }

      if (nbaLeadersRes.status === 'fulfilled') {
        for (const cat of nbaLeadersRes.value.categories) {
          for (const r of cat.rows) {
            if (!r.playerId || nbaPlayerSeen.has(r.playerId)) continue;
            nbaPlayerSeen.add(r.playerId);
            items.push({
              uid: `nba_player:${r.playerId}`,
              kind: 'nba_player',
              sport: 'nba',
              id: r.playerId,
              titleCn: r.nameCn,
              subtitle: `NBA · ${r.teamNameCn} · ${cat.shortLabelCn} ${r.displayValue}`,
              logo: r.headshot,
              color: r.teamColor,
              teamKey: r.teamAbbr,
              teamNameCn: r.teamNameCn,
              jersey: r.jersey,
              positionCn: r.position,
              keywords: `${r.nameCn} ${r.name} ${r.teamAbbr} ${r.teamNameCn}`.toLowerCase(),
              priority: r.rank <= 5 ? 93 : 80,
            });
          }
        }
      }

      if (nbaUpcomingRes.status === 'fulfilled') {
        const games = [
          ...nbaUpcomingRes.value.liveGames,
          ...nbaUpcomingRes.value.upcomingGroups.flatMap((g) => g.games),
        ];
        for (const g of games) {
          for (const side of [g.away, g.home]) {
            for (const tp of side.topPerformers) {
              if (!tp.id || !/^\d+$/.test(tp.id) || nbaPlayerSeen.has(tp.id)) continue;
              nbaPlayerSeen.add(tp.id);
              items.push({
                uid: `nba_player:${tp.id}`,
                kind: 'nba_player',
                sport: 'nba',
                id: tp.id,
                titleCn: tp.nameCn,
                subtitle: `NBA · ${side.nameCn} · ${tp.labelCn} ${tp.value}`,
                logo:
                  tp.headshot ||
                  `https://a.espncdn.com/i/headshots/nba/players/full/${tp.id}.png`,
                color: side.color,
                teamKey: side.abbr,
                teamNameCn: side.nameCn,
                keywords: `${tp.nameCn} ${tp.name} ${
                  reverseNbaEnByCn.get(tp.nameCn) || ''
                } ${side.abbr} ${side.nameCn}`.toLowerCase(),
                priority: 84,
              });
            }
          }
        }
      }

      // 3. European Football Clubs (Standings + Dictionary)
      const clubInfoById = new Map<
        string,
        {
          nameEn: string;
          leagueCn: string;
          summary: string;
          logo: string;
        }
      >();

      for (const settled of soccerStandingsList) {
        if (settled.status !== 'fulfilled') continue;
        const st = settled.value;
        // Prefer domestic league label over UCL unless only in UCL
        for (const row of st.rows) {
          const prev = clubInfoById.get(row.team.id);
          if (!prev || st.leagueKey !== 'ucl') {
            clubInfoById.set(row.team.id, {
              nameEn: row.team.nameEn,
              leagueCn: st.leagueNameCn,
              summary: `${st.leagueNameCn} #${row.rank} · ${row.points}分`,
              logo: row.team.logo,
            });
          }
        }
      }

      for (const [clubId, meta] of Object.entries(SOCCER_CLUBS_BY_ID)) {
        const extra = clubInfoById.get(clubId);
        const alias = SOCCER_CLUB_ALIASES[clubId] || '';
        items.push({
          uid: `soccer_club:${clubId}`,
          kind: 'soccer_club',
          sport: 'soccer',
          id: clubId,
          titleCn: meta.fullNameCn,
          subtitle: extra ? `足球 · ${extra.summary}` : `足球 · 欧洲俱乐部`,
          logo:
            extra?.logo ||
            `https://a.espncdn.com/i/teamlogos/soccer/500/${clubId}.png`,
          color: meta.color,
          teamKey: clubId,
          teamNameCn: meta.nameCn,
          keywords: `${meta.nameCn} ${meta.fullNameCn} ${
            extra?.nameEn || ''
          } ${alias}`.toLowerCase(),
          priority: SOCCER_CLUB_ALIASES[clubId] ? 95 : extra ? 78 : 60,
        });
      }

      // 4. European Football Players (Scorers & Playmakers across UCL + Top 5 Leagues)
      const soccerPlayerSeen = new Set<string>();
      const reverseSoccerEnByCn = new Map<string, string>();
      for (const [en, cn] of Object.entries(SOCCER_PLAYER_CN_MAP)) {
        reverseSoccerEnByCn.set(cn, en);
      }

      for (const settled of soccerStandingsList) {
        if (settled.status !== 'fulfilled') continue;
        const st = settled.value;
        for (const r of [...st.scorers, ...st.assists]) {
          if (!r.playerId || !/^\d+$/.test(r.playerId) || soccerPlayerSeen.has(r.playerId)) {
            continue;
          }
          soccerPlayerSeen.add(r.playerId);
          items.push({
            uid: `soccer_player:${r.playerId}`,
            kind: 'soccer_player',
            sport: 'soccer',
            id: r.playerId,
            titleCn: r.nameCn,
            subtitle: `足球 · ${r.teamNameCn} · ${r.goals}球 ${r.assists}助`,
            logo: r.teamLogo,
            color: r.teamColor,
            teamKey: r.teamId,
            teamNameCn: r.teamNameCn,
            jersey: r.jersey,
            keywords: `${r.nameCn} ${r.name} ${
              reverseSoccerEnByCn.get(r.nameCn) || ''
            } ${r.teamNameCn} ${r.teamAbbr}`.toLowerCase(),
            priority: r.rank <= 5 ? 92 : 79,
          });
        }
      }

      if (soccerUpcomingRes.status === 'fulfilled') {
        for (const m of [
          ...soccerUpcomingRes.value.liveMatches,
          ...soccerUpcomingRes.value.recentCompletedMatches,
        ]) {
          for (const g of m.goals) {
            if (!g.playerId || soccerPlayerSeen.has(g.playerId)) continue;
            soccerPlayerSeen.add(g.playerId);
            const side = g.teamSide === 'home' ? m.home : m.away;
            items.push({
              uid: `soccer_player:${g.playerId}`,
              kind: 'soccer_player',
              sport: 'soccer',
              id: g.playerId,
              titleCn: g.playerNameCn,
              subtitle: `足球 · ${side.nameCn} · 近期破门射手`,
              logo: side.logo,
              color: side.color,
              teamKey: side.id,
              teamNameCn: side.nameCn,
              keywords: `${g.playerNameCn} ${side.nameCn}`.toLowerCase(),
              priority: 76,
            });
          }
        }
      }

      // 5. LOL Teams & Pro Players
      if (lolEntitiesRes.status === 'fulfilled') {
        for (const t of lolEntitiesRes.value.teams) {
          const alias = LOL_TEAM_ALIASES[t.code] || '';
          items.push({
            uid: `lol_team:${t.code}`,
            kind: 'lol_team',
            sport: 'lol',
            id: t.code,
            titleCn: `${t.code} · ${t.name}`,
            subtitle: `LOL · ${t.leagueName}`,
            logo: t.logo,
            color: '#6366f1',
            teamKey: t.code,
            teamNameCn: t.code,
            keywords: `${t.code} ${t.name} ${t.leagueName} ${alias}`.toLowerCase(),
            priority: t.priority,
          });
        }

        const lolPlayerSeen = new Set<string>();
        for (const p of lolEntitiesRes.value.players) {
          const dedupKey = `${p.teamCode}:${p.summonerName.toLowerCase()}`;
          if (lolPlayerSeen.has(dedupKey)) continue;
          lolPlayerSeen.add(dedupKey);
          const alias = LOL_PLAYER_ALIASES[p.summonerName.toLowerCase()] || '';
          items.push({
            uid: `lol_player:${p.teamCode}:${p.summonerName}`,
            kind: 'lol_player',
            sport: 'lol',
            id: p.summonerName,
            titleCn: p.summonerName,
            subtitle: `LOL · ${p.teamCode} ${p.roleCn}${
              p.fullName ? ` · ${p.fullName}` : ''
            }`,
            logo: p.headshot || p.teamLogo,
            color: '#6366f1',
            teamKey: p.teamCode,
            teamNameCn: p.teamName,
            positionCn: p.roleCn,
            role: p.role,
            keywords: `${p.summonerName} ${p.fullName || ''} ${p.teamCode} ${
              p.teamName
            } ${p.roleCn} ${alias}`.toLowerCase(),
            priority: p.priority,
          });
        }
      }

      items.sort((a, b) => b.priority - a.priority);

      return {
        items,
        fetchedAt: new Date().toISOString(),
      } satisfies SearchDirectoryResponse;
    },
    3600_000
  );

  return data;
}

export async function getCrossSportPulse(
  simulate = false
): Promise<CrossSportPulseResponse> {
  const todayBeijing = getTodayBeijingDate();
  const [nbaUp, soccerUp, lolSched] = await Promise.all([
    getUpcomingScoreboard(simulate),
    getSoccerUpcoming('all', simulate),
    getLolSchedule('all', simulate),
  ]);

  let nbaRecentCompleted = [] as CrossSportPulseResponse['nba']['recentCompletedGames'];
  if (nbaUp.recentCompletedDate) {
    try {
      const recentBoard = await getScoreboardByBeijingDate(
        nbaUp.recentCompletedDate,
        false
      );
      nbaRecentCompleted = recentBoard.games.filter((g) => g.state === 'post');
    } catch {
      // Ignore fallback error
    }
  }

  return {
    todayBeijing,
    fetchedAt: new Date().toISOString(),
    nba: {
      liveGames: nbaUp.liveGames,
      upcomingGames: nbaUp.upcomingGroups.flatMap((g) => g.games),
      recentCompletedGames: nbaRecentCompleted,
    },
    soccer: {
      liveMatches: soccerUp.liveMatches,
      upcomingMatches: soccerUp.upcomingGroups.flatMap((g) => g.matches),
      recentCompletedMatches: soccerUp.recentCompletedMatches,
    },
    lol: {
      liveMatches: lolSched.matches.filter((m) => m.state === 'inProgress'),
      upcomingMatches: lolSched.matches.filter((m) => m.state === 'unstarted'),
      recentCompletedMatches: lolSched.matches
        .filter((m) => m.state === 'completed')
        .slice(0, 18),
    },
  };
}
