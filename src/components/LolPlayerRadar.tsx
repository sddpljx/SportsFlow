import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight, Award, Sparkles } from 'lucide-react';
import type {
  LolPlayerGameStats,
  LolPlayerSeed,
  LolRadarAxes,
  LolRole,
  LolSingleGameSummary,
  LolTeamSide,
} from '../types/lol';
import { LolRoleBadge, PlayerHeadshot } from './PositionBadge';

export const LOL_RADAR_LABELS = [
  '输出转化',
  '团战参团',
  '生存KDA',
  '发育效率',
  '对线压制',
  '视野控制',
] as const;

const ROLE_ORDER: LolRole[] = ['top', 'jungle', 'mid', 'bottom', 'support'];
const ROLE_SHORT_CN: Record<LolRole, string> = {
  top: '上单',
  jungle: '打野',
  mid: '中单',
  bottom: '下路',
  support: '辅助',
};

interface LolPlayerRadarProps {
  activeGame: LolSingleGameSummary;
  seriesGames?: LolSingleGameSummary[];
  teamA: LolTeamSide;
  teamB: LolTeamSide;
  isSpoilerLocked?: boolean;
  focusRole?: LolRole | null;
  onInspectPlayer?: (seed: LolPlayerSeed) => void;
}

interface RadarEntry {
  key: string;
  playerId?: string;
  displayName: string;
  playerHeadshot?: string;
  teamCode: string;
  teamName: string;
  teamLogo: string;
  role: LolRole;
  roleCn: string;
  championNameCn: string;
  championAvatar: string;
  gamesPlayed: number;
  kills: number;
  deaths: number;
  assists: number;
  kdaVal: number;
  gpm: number;
  cspm: number;
  goldShare: number;
  damageShare: number;
  damageConversion: number;
  killParticipation: number;
  wardsPlaced: number;
  wardsDestroyed: number;
  visionPerMin: number;
  goldDiffAt15?: number;
  csDiffAt15?: number;
  rating: number;
  isMvp?: boolean;
  isSvp?: boolean;
  radarAxes: LolRadarAxes;
}

function toSingleEntry(
  p: LolPlayerGameStats,
  team: { code: string; name: string; logo: string }
): RadarEntry {
  const kdaVal = Math.round(((p.kills + p.assists) / Math.max(1, p.deaths)) * 100) / 100;
  return {
    key: `${team.code}:${p.displayName}`,
    playerId: p.esportsPlayerId,
    displayName: p.displayName,
    playerHeadshot: p.playerHeadshot,
    teamCode: team.code,
    teamName: team.name,
    teamLogo: team.logo,
    role: p.role,
    roleCn: p.roleCn,
    championNameCn: p.championNameCn,
    championAvatar: p.championAvatar,
    gamesPlayed: 1,
    kills: p.kills,
    deaths: p.deaths,
    assists: p.assists,
    kdaVal,
    gpm: p.gpm,
    cspm: p.cspm,
    goldShare: p.goldShare,
    damageShare: p.damageShare,
    damageConversion: p.damageConversion,
    killParticipation: p.killParticipation,
    wardsPlaced: p.wardsPlaced,
    wardsDestroyed: p.wardsDestroyed,
    visionPerMin: p.visionPerMin,
    goldDiffAt15: p.goldDiffAt15,
    csDiffAt15: p.csDiffAt15,
    rating: p.rating,
    isMvp: p.isMvp,
    isSvp: p.isSvp,
    radarAxes: p.radarAxes,
  };
}

function aggregateTeamSeriesEntries(
  games: LolSingleGameSummary[],
  targetTeam: LolTeamSide
): RadarEntry[] {
  const map = new Map<
    string,
    {
      base: LolPlayerGameStats;
      champs: string[];
      n: number;
      kills: number;
      deaths: number;
      assists: number;
      gpm: number;
      cspm: number;
      goldShare: number;
      damageShare: number;
      damageConversion: number;
      killParticipation: number;
      wardsPlaced: number;
      wardsDestroyed: number;
      visionPerMin: number;
      gd15Sum: number;
      gd15Cnt: number;
      csd15Sum: number;
      ratingSum: number;
      mvpCnt: number;
      svpCnt: number;
      axesSum: [number, number, number, number, number, number];
    }
  >();

  for (const g of games) {
    const isBlue =
      g.blueTeam.id === targetTeam.id ||
      g.blueTeam.code.toUpperCase() === targetTeam.code.toUpperCase();
    const isRed =
      g.redTeam.id === targetTeam.id ||
      g.redTeam.code.toUpperCase() === targetTeam.code.toUpperCase();
    if (!isBlue && !isRed) continue;

    const roster = isBlue ? g.blueTeam.players : g.redTeam.players;
    for (const p of roster) {
      const k = p.displayName.toLowerCase();
      let acc = map.get(k);
      if (!acc) {
        acc = {
          base: p,
          champs: [],
          n: 0,
          kills: 0,
          deaths: 0,
          assists: 0,
          gpm: 0,
          cspm: 0,
          goldShare: 0,
          damageShare: 0,
          damageConversion: 0,
          killParticipation: 0,
          wardsPlaced: 0,
          wardsDestroyed: 0,
          visionPerMin: 0,
          gd15Sum: 0,
          gd15Cnt: 0,
          csd15Sum: 0,
          ratingSum: 0,
          mvpCnt: 0,
          svpCnt: 0,
          axesSum: [0, 0, 0, 0, 0, 0],
        };
        map.set(k, acc);
      }
      acc.n += 1;
      if (!acc.champs.includes(p.championNameCn)) {
        acc.champs.push(p.championNameCn);
      }
      acc.kills += p.kills;
      acc.deaths += p.deaths;
      acc.assists += p.assists;
      acc.gpm += p.gpm;
      acc.cspm += p.cspm;
      acc.goldShare += p.goldShare;
      acc.damageShare += p.damageShare;
      acc.damageConversion += p.damageConversion;
      acc.killParticipation += p.killParticipation;
      acc.wardsPlaced += p.wardsPlaced;
      acc.wardsDestroyed += p.wardsDestroyed;
      acc.visionPerMin += p.visionPerMin;
      if (typeof p.goldDiffAt15 === 'number') {
        acc.gd15Sum += p.goldDiffAt15;
        acc.gd15Cnt += 1;
        acc.csd15Sum += p.csDiffAt15 ?? 0;
      }
      acc.ratingSum += p.rating;
      if (p.isMvp) acc.mvpCnt += 1;
      if (p.isSvp) acc.svpCnt += 1;
      p.radarAxes.forEach((v, i) => {
        acc!.axesSum[i] += v;
      });
    }
  }

  const out: RadarEntry[] = Array.from(map.values()).map((acc) => {
    const n = Math.max(1, acc.n);
    const p = acc.base;
    const kdaVal =
      Math.round(((acc.kills + acc.assists) / Math.max(1, acc.deaths)) * 100) / 100;
    return {
      key: `${targetTeam.code}:${p.displayName}`,
      playerId: p.esportsPlayerId,
      displayName: p.displayName,
      playerHeadshot: p.playerHeadshot,
      teamCode: targetTeam.code,
      teamName: targetTeam.name,
      teamLogo: targetTeam.logo,
      role: p.role,
      roleCn: p.roleCn,
      championNameCn: acc.champs.slice(0, 3).join(' / '),
      championAvatar: p.championAvatar,
      gamesPlayed: acc.n,
      kills: Math.round((acc.kills / n) * 10) / 10,
      deaths: Math.round((acc.deaths / n) * 10) / 10,
      assists: Math.round((acc.assists / n) * 10) / 10,
      kdaVal,
      gpm: Math.round(acc.gpm / n),
      cspm: Math.round((acc.cspm / n) * 10) / 10,
      goldShare: Math.round((acc.goldShare / n) * 10) / 10,
      damageShare: Math.round((acc.damageShare / n) * 10) / 10,
      damageConversion: Math.round(acc.damageConversion / n),
      killParticipation: Math.round((acc.killParticipation / n) * 10) / 10,
      wardsPlaced: Math.round((acc.wardsPlaced / n) * 10) / 10,
      wardsDestroyed: Math.round((acc.wardsDestroyed / n) * 10) / 10,
      visionPerMin: Math.round((acc.visionPerMin / n) * 100) / 100,
      goldDiffAt15: acc.gd15Cnt > 0 ? Math.round(acc.gd15Sum / acc.gd15Cnt) : undefined,
      csDiffAt15: acc.gd15Cnt > 0 ? Math.round(acc.csd15Sum / acc.gd15Cnt) : undefined,
      rating: Math.round((acc.ratingSum / n) * 10) / 10,
      isMvp: acc.mvpCnt > 0,
      isSvp: acc.svpCnt > 0,
      radarAxes: [
        Math.round(acc.axesSum[0] / n),
        Math.round(acc.axesSum[1] / n),
        Math.round(acc.axesSum[2] / n),
        Math.round(acc.axesSum[3] / n),
        Math.round(acc.axesSum[4] / n),
        Math.round(acc.axesSum[5] / n),
      ],
    };
  });

  out.sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
  return out;
}

function formatSignedGold(val?: number): string {
  if (typeof val !== 'number') return '—';
  if (Math.abs(val) < 50) return '均势';
  const sign = val > 0 ? '+' : '-';
  const abs = Math.abs(val);
  return abs >= 1000 ? `${sign}${(abs / 1000).toFixed(1)}k` : `${sign}${abs}G`;
}

export function SinglePlayerHexagon({
  axes,
  color = '#0ea5e9',
  valueLabels,
}: {
  axes: LolRadarAxes;
  color?: string;
  valueLabels?: [string, string, string, string, string, string];
}) {
  const cx = 185;
  const cy = 146;
  const maxR = 94;

  const vertexAt = (idx: number, pct: number): [number, number] => {
    const angle = -Math.PI / 2 + (idx * Math.PI * 2) / 6;
    const r = (pct / 100) * maxR;
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
  };

  const polyPts = (vals: number[]) =>
    vals
      .map((v, i) => {
        const [x, y] = vertexAt(i, v);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <svg viewBox="0 0 370 292" className="w-full select-none overflow-visible">
      {[25, 50, 75, 100].map((ring) => (
        <polygon
          key={ring}
          points={polyPts([ring, ring, ring, ring, ring, ring])}
          fill="none"
          stroke="currentColor"
          strokeWidth={ring === 100 ? 1.5 : 1}
          strokeDasharray={ring === 50 ? '3 3' : undefined}
          className="text-zinc-200 dark:text-zinc-800"
        />
      ))}

      {LOL_RADAR_LABELS.map((_, idx) => {
        const [vx, vy] = vertexAt(idx, 100);
        return (
          <line
            key={idx}
            x1={cx}
            y1={cy}
            x2={vx}
            y2={vy}
            stroke="currentColor"
            strokeWidth={1}
            className="text-zinc-200 dark:text-zinc-800"
          />
        );
      })}

      <motion.polygon
        initial={false}
        points={polyPts(axes)}
        animate={{ points: polyPts(axes) }}
        transition={{ type: 'spring', stiffness: 320, damping: 30 }}
        fill={color}
        fillOpacity={0.24}
        stroke={color}
        strokeWidth={2.5}
        strokeLinejoin="round"
      />

      {axes.map((v, i) => {
        const [vx, vy] = vertexAt(i, v);
        return (
          <circle
            key={i}
            cx={vx}
            cy={vy}
            r={4}
            fill={color}
            className="stroke-white stroke-[1.5] dark:stroke-zinc-900"
          />
        );
      })}

      {LOL_RADAR_LABELS.map((label, i) => {
        const [lx, ly] = vertexAt(i, 126);
        const anchor = i === 0 || i === 3 ? 'middle' : i < 3 ? 'start' : 'end';
        const sub = valueLabels ? valueLabels[i] : `${axes[i]}`;
        return (
          <g key={label}>
            <text
              x={lx}
              y={ly - 4}
              textAnchor={anchor}
              className="fill-zinc-700 text-xs font-bold dark:fill-zinc-200"
            >
              {label}
            </text>
            <text
              x={lx}
              y={ly + 11}
              textAnchor={anchor}
              fill={color}
              className="text-[11.5px] font-extrabold tabular-nums"
            >
              {sub}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function LolPlayerRadar({
  activeGame,
  seriesGames = [],
  teamA,
  teamB,
  isSpoilerLocked = false,
  focusRole,
  onInspectPlayer,
}: LolPlayerRadarProps) {
  const usableSeriesGames = useMemo(() => {
    const valid = seriesGames.filter(
      (g) => g.state === 'completed' || g.state === 'inProgress'
    );
    if (isSpoilerLocked) {
      return valid.filter((g) => g.gameNumber <= activeGame.gameNumber);
    }
    return valid;
  }, [seriesGames, isSpoilerLocked, activeGame.gameNumber]);

  const canUseSeriesAvg = usableSeriesGames.length >= 2;
  const [scope, setScope] = useState<'single' | 'series'>('single');
  const [activeRole, setActiveRole] = useState<LolRole>('mid');
  const [leftKey, setLeftKey] = useState<string>('');
  const [rightKey, setRightKey] = useState<string>('');

  useEffect(() => {
    if (!canUseSeriesAvg && scope === 'series') {
      setScope('single');
    }
  }, [canUseSeriesAvg, scope]);

  const leftList = useMemo(() => {
    if (scope === 'series' && canUseSeriesAvg) {
      return aggregateTeamSeriesEntries(usableSeriesGames, teamA);
    }
    return activeGame.blueTeam.players.map((p) =>
      toSingleEntry(p, activeGame.blueTeam)
    );
  }, [scope, canUseSeriesAvg, usableSeriesGames, teamA, activeGame]);

  const rightList = useMemo(() => {
    if (scope === 'series' && canUseSeriesAvg) {
      return aggregateTeamSeriesEntries(usableSeriesGames, teamB);
    }
    return activeGame.redTeam.players.map((p) =>
      toSingleEntry(p, activeGame.redTeam)
    );
  }, [scope, canUseSeriesAvg, usableSeriesGames, teamB, activeGame]);

  const selectRolePair = (role: LolRole) => {
    setActiveRole(role);
    const lHit = leftList.find((p) => p.role === role) ?? leftList[0];
    const rHit = rightList.find((p) => p.role === role) ?? rightList[0];
    if (lHit) setLeftKey(lHit.key);
    if (rHit) setRightKey(rHit.key);
  };

  useEffect(() => {
    if (focusRole) {
      selectRolePair(focusRole);
    }
  }, [focusRole]);

  useEffect(() => {
    if (leftList.length > 0 && !leftList.some((p) => p.key === leftKey)) {
      const byRole = leftList.find((p) => p.role === activeRole) ?? leftList[0];
      setLeftKey(byRole.key);
    }
  }, [leftList, leftKey, activeRole]);

  useEffect(() => {
    if (rightList.length > 0 && !rightList.some((p) => p.key === rightKey)) {
      const byRole = rightList.find((p) => p.role === activeRole) ?? rightList[0];
      setRightKey(byRole.key);
    }
  }, [rightList, rightKey, activeRole]);

  if (leftList.length === 0 || rightList.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-zinc-400">
        暂无本局选手六边形数据
      </div>
    );
  }

  const leftM = leftList.find((p) => p.key === leftKey) ?? leftList[0];
  const rightM = rightList.find((p) => p.key === rightKey) ?? rightList[0];
  const leftColor = '#0ea5e9';
  const rightColor = '#f43f5e';

  const cx = 195;
  const cy = 156;
  const maxR = 104;

  const vertexAt = (idx: number, pct: number): [number, number] => {
    const angle = -Math.PI / 2 + (idx * Math.PI * 2) / 6;
    const r = (pct / 100) * maxR;
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
  };

  const polygonPoints = (axes: number[]) =>
    axes
      .map((val, i) => {
        const [x, y] = vertexAt(i, val);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  const rawStatPair = (idx: number): [string, string] => {
    switch (idx) {
      case 0:
        return [
          `${leftM.damageShare.toFixed(1)}%`,
          `${rightM.damageShare.toFixed(1)}%`,
        ];
      case 1:
        return [
          `${leftM.killParticipation.toFixed(0)}%`,
          `${rightM.killParticipation.toFixed(0)}%`,
        ];
      case 2:
        return [leftM.kdaVal.toFixed(1), rightM.kdaVal.toFixed(1)];
      case 3:
        return [`${leftM.gpm}/m`, `${rightM.gpm}/m`];
      case 4:
        return [
          formatSignedGold(leftM.goldDiffAt15),
          formatSignedGold(rightM.goldDiffAt15),
        ];
      default:
        return [
          `${leftM.visionPerMin.toFixed(2)}/m`,
          `${rightM.visionPerMin.toFixed(2)}/m`,
        ];
    }
  };

  const renderBreakdownCard = (m: RadarEntry, color: string, isLeft: boolean) => {
    const convOver = m.damageConversion >= 110;
    return (
      <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: color }}
            />
            <span className="truncate text-sm font-extrabold text-zinc-900 dark:text-white">
              {m.displayName}
            </span>
            <span className="shrink-0 text-xs font-semibold text-zinc-400">
              {m.teamCode}
            </span>
            {m.isMvp && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/16 px-1.5 py-0.5 text-[10px] font-black text-amber-700 ring-1 ring-amber-500/35 dark:text-amber-300">
                <Award className="h-2.5 w-2.5" />
                MVP
              </span>
            )}
            {m.isSvp && !m.isMvp && (
              <span className="inline-flex items-center rounded-full bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-black text-violet-700 ring-1 ring-violet-500/30 dark:text-violet-300">
                SVP
              </span>
            )}
          </div>

          <span
            className={`score-display shrink-0 rounded-lg px-2 py-0.5 text-sm font-black tabular-nums ${
              isLeft
                ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
                : 'bg-rose-500/12 text-rose-600 dark:text-rose-300'
            }`}
          >
            {m.rating.toFixed(1)} 分
          </span>
        </div>

        {/* Damage Share vs Gold Share Conversion Bar */}
        <div className="mt-3 space-y-1.5">
          <div className="flex items-center justify-between text-xs tabular-nums">
            <span className="font-semibold text-zinc-500 dark:text-zinc-400">
              伤害占比 {m.damageShare.toFixed(1)}% · 经济占比 {m.goldShare.toFixed(1)}%
            </span>
            <span
              className={`font-extrabold ${
                convOver
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-zinc-700 dark:text-zinc-200'
              }`}
            >
              转化率 {m.damageConversion}%
            </span>
          </div>
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
            <div
              style={{
                width: `${Math.min(100, m.damageShare * 2.4)}%`,
                backgroundColor: color,
              }}
              className="h-full rounded-full transition-all"
            />
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-zinc-100 pt-2.5 text-center tabular-nums dark:border-zinc-800">
          <div>
            <div className="text-[11px] text-zinc-400">15分钟对位</div>
            <div
              className={`mt-0.5 text-xs font-extrabold sm:text-sm ${
                (m.goldDiffAt15 ?? 0) > 100
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : (m.goldDiffAt15 ?? 0) < -100
                  ? 'text-rose-500 dark:text-rose-400'
                  : 'text-zinc-700 dark:text-zinc-200'
              }`}
            >
              {formatSignedGold(m.goldDiffAt15)}
            </div>
          </div>

          <div>
            <div className="text-[11px] text-zinc-400">分均经济/刀</div>
            <div className="mt-0.5 text-xs font-extrabold text-zinc-800 sm:text-sm dark:text-zinc-100">
              {m.gpm} / {m.cspm.toFixed(1)}
            </div>
          </div>

          <div>
            <div className="text-[11px] text-zinc-400">插眼 / 排眼</div>
            <div className="mt-0.5 text-xs font-extrabold text-zinc-800 sm:text-sm dark:text-zinc-100">
              {m.wardsPlaced} / {m.wardsDestroyed}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3.5">
      {/* Top Toolbar: Quick Role Matchup Switcher + Single vs Series Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
          {ROLE_ORDER.map((r) => {
            const isSamePair = leftM.role === r && rightM.role === r;
            return (
              <button
                key={r}
                type="button"
                onClick={() => selectRolePair(r)}
                className={`rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap transition ${
                  isSamePair
                    ? 'bg-zinc-900 text-white shadow-2xs dark:bg-zinc-100 dark:text-zinc-950'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                }`}
              >
                {ROLE_SHORT_CN[r]}对位
              </button>
            );
          })}
        </div>

        {canUseSeriesAvg && (
          <div className="inline-flex rounded-xl bg-zinc-100 p-0.5 text-xs dark:bg-zinc-800">
            <button
              type="button"
              onClick={() => setScope('single')}
              className={`rounded-lg px-2.5 py-1 font-bold transition ${
                scope === 'single'
                  ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-700 dark:text-white'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
              }`}
            >
              第 {activeGame.gameNumber} 局
            </button>
            <button
              type="button"
              onClick={() => setScope('series')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold transition ${
                scope === 'series'
                  ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-700 dark:text-white'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
              }`}
            >
              <Sparkles className="h-3 w-3 text-amber-500" />
              <span>系列赛场均 ({usableSeriesGames.length}局)</span>
            </button>
          </div>
        )}
      </div>

      {/* Head-to-Head Player Selector Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {[
          {
            m: leftM,
            list: leftList,
            selectedKey: leftM.key,
            onSelect: setLeftKey,
            color: leftColor,
            sideTag: scope === 'single' ? `蓝方 · ${leftM.teamCode}` : leftM.teamCode,
          },
          {
            m: rightM,
            list: rightList,
            selectedKey: rightM.key,
            onSelect: setRightKey,
            color: rightColor,
            sideTag: scope === 'single' ? `红方 · ${rightM.teamCode}` : rightM.teamCode,
          },
        ].map(({ m, list, selectedKey, onSelect, color, sideTag }, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/60"
          >
            <div className="flex items-center gap-3">
              <div className="relative shrink-0">
                <PlayerHeadshot
                  src={m.playerHeadshot || m.championAvatar}
                  nameCn={m.displayName}
                  teamColor={color}
                  sizeClass="h-12 w-12"
                  roundedClass="rounded-2xl"
                />
                <img
                  src={m.championAvatar}
                  alt={m.championNameCn}
                  className="absolute -right-1 -bottom-1 h-5 w-5 rounded-full border border-white bg-zinc-900 object-cover dark:border-zinc-900"
                />
              </div>

              <div className="min-w-0 flex-1">
                <select
                  value={selectedKey}
                  onChange={(e) => onSelect(e.target.value)}
                  aria-label={`选择${m.teamCode}对比选手`}
                  className="w-full cursor-pointer truncate rounded-lg bg-transparent py-0.5 text-sm font-extrabold text-zinc-900 focus:outline-none dark:text-white"
                >
                  {list.map((entry) => (
                    <option
                      key={entry.key}
                      value={entry.key}
                      className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      [{entry.roleCn}] {entry.displayName} · {entry.championNameCn} (
                      {entry.kills}/{entry.deaths}/{entry.assists})
                    </option>
                  ))}
                </select>

                <div className="mt-1 flex flex-wrap items-center justify-between gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold">{sideTag}</span>
                    <LolRoleBadge role={m.role} roleCn={m.roleCn} compact />
                  </div>

                  {onInspectPlayer && (
                    <button
                      type="button"
                      onClick={() =>
                        onInspectPlayer({
                          playerId: m.playerId,
                          displayName: m.displayName,
                          teamCode: m.teamCode,
                          teamName: m.teamName,
                          teamLogo: m.teamLogo,
                          role: m.role,
                          roleCn: m.roleCn,
                          headshot: m.playerHeadshot,
                        })
                      }
                      className="inline-flex shrink-0 items-center gap-0.5 font-bold text-zinc-600 transition hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white"
                    >
                      <span>近期状态</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Six-Axis Hexagon Radar Canvas */}
      <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/75 p-4.5 dark:border-zinc-800 dark:bg-zinc-900/60">
        <div className="mx-auto max-w-[420px]">
          <svg viewBox="0 0 390 314" className="w-full select-none overflow-visible">
            {[25, 50, 75, 100].map((ring) => (
              <polygon
                key={ring}
                points={polygonPoints([ring, ring, ring, ring, ring, ring])}
                fill="none"
                stroke="currentColor"
                strokeWidth={ring === 100 ? 1.5 : 1}
                strokeDasharray={ring === 50 ? '3 3' : undefined}
                className="text-zinc-200 dark:text-zinc-800"
              />
            ))}

            {LOL_RADAR_LABELS.map((_, idx) => {
              const [vx, vy] = vertexAt(idx, 100);
              return (
                <line
                  key={idx}
                  x1={cx}
                  y1={cy}
                  x2={vx}
                  y2={vy}
                  stroke="currentColor"
                  strokeWidth={1}
                  className="text-zinc-200 dark:text-zinc-800"
                />
              );
            })}

            <motion.polygon
              initial={false}
              points={polygonPoints(leftM.radarAxes)}
              animate={{ points: polygonPoints(leftM.radarAxes) }}
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
              fill={leftColor}
              fillOpacity={0.22}
              stroke={leftColor}
              strokeWidth={2.5}
              strokeLinejoin="round"
            />

            <motion.polygon
              initial={false}
              points={polygonPoints(rightM.radarAxes)}
              animate={{ points: polygonPoints(rightM.radarAxes) }}
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
              fill={rightColor}
              fillOpacity={0.22}
              stroke={rightColor}
              strokeWidth={2.5}
              strokeLinejoin="round"
            />

            {leftM.radarAxes.map((v, i) => {
              const [vx, vy] = vertexAt(i, v);
              return (
                <circle
                  key={`l-${i}`}
                  cx={vx}
                  cy={vy}
                  r={4}
                  fill={leftColor}
                  className="stroke-white stroke-[1.5] dark:stroke-zinc-900"
                />
              );
            })}
            {rightM.radarAxes.map((v, i) => {
              const [vx, vy] = vertexAt(i, v);
              return (
                <circle
                  key={`r-${i}`}
                  cx={vx}
                  cy={vy}
                  r={4}
                  fill={rightColor}
                  className="stroke-white stroke-[1.5] dark:stroke-zinc-900"
                />
              );
            })}

            {LOL_RADAR_LABELS.map((label, i) => {
              const [lx, ly] = vertexAt(i, 128);
              const [vLeft, vRight] = rawStatPair(i);
              const anchor =
                i === 0 || i === 3 ? 'middle' : i < 3 ? 'start' : 'end';
              return (
                <g key={label}>
                  <text
                    x={lx}
                    y={ly - 5}
                    textAnchor={anchor}
                    className="fill-zinc-700 text-xs font-bold dark:fill-zinc-200"
                  >
                    {label}
                  </text>
                  <text
                    x={lx}
                    y={ly + 11}
                    textAnchor={anchor}
                    className="text-[11px] font-extrabold tabular-nums"
                  >
                    <tspan fill={leftColor}>{vLeft}</tspan>
                    <tspan className="fill-zinc-400"> / </tspan>
                    <tspan fill={rightColor}>{vRight}</tspan>
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="mt-2 text-center text-[11px] text-zinc-400 dark:text-zinc-500">
          六维模型已按选手分路（上/野/中/下/辅）进行职业基准校准，对线压制优先采信 15:00 官方帧对位差
        </div>
      </div>

      {/* Deep Efficiency & Laning Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {renderBreakdownCard(leftM, leftColor, true)}
        {renderBreakdownCard(rightM, rightColor, false)}
      </div>
    </div>
  );
}
