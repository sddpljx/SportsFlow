import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  Award,
  ChevronRight,
  Hexagon,
  History,
  Sparkles,
  Swords,
} from 'lucide-react';
import type {
  LolMatchCardData,
  LolPlayerSeed,
  LolPregamePlayerProfile,
  LolPregamePreviewData,
  LolPregameTeamProfile,
  LolRadarAxes,
  LolRole,
  LolTeamHubSeed,
} from '../types/lol';
import { LolRoleBadge } from './PositionBadge';

interface LolPregamePreviewProps {
  match: LolMatchCardData;
  pregame?: LolPregamePreviewData;
  onInspectPlayer?: (seed: LolPlayerSeed) => void;
  onInspectTeam?: (seed: LolTeamHubSeed) => void;
  onSelectMatchId?: (matchId: string) => void;
}

const AXES_LABELS = [
  '输出转化',
  '团战参团',
  '生存KDA',
  '发育效率',
  '对线压制',
  '视野控制',
] as const;

const ROLE_TABS: Array<{ id: 'team' | LolRole; label: string }> = [
  { id: 'team', label: '战队综合' },
  { id: 'top', label: '上单' },
  { id: 'jungle', label: '打野' },
  { id: 'mid', label: '中单' },
  { id: 'bottom', label: '下路' },
  { id: 'support', label: '辅助' },
];

function DualHexagonSvg({
  axesA,
  axesB,
  labelA,
  labelB,
}: {
  axesA: LolRadarAxes;
  axesB: LolRadarAxes;
  labelA: string;
  labelB: string;
}) {
  const size = 250;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 84;

  const angleAt = (i: number) => -Math.PI / 2 + (i * Math.PI * 2) / 6;

  const ptAt = (i: number, val: number) => {
    const r = (Math.max(12, Math.min(100, val)) / 100) * maxR;
    const ang = angleAt(i);
    return {
      x: cx + Math.cos(ang) * r,
      y: cy + Math.sin(ang) * r,
    };
  };

  const polyPoints = (axes: LolRadarAxes) =>
    axes
      .map((v, i) => {
        const p = ptAt(i, v);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <div className="flex flex-col items-center">
      <svg viewBox={`0 0 ${size} ${size}`} className="h-56 w-56 overflow-visible">
        {/* Concentric Hex Grids */}
        {[0.25, 0.5, 0.75, 1].map((lvl) => {
          const pts = Array.from({ length: 6 }, (_, i) => {
            const p = ptAt(i, lvl * 100);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={lvl}
              points={pts}
              fill="none"
              stroke="currentColor"
              strokeWidth={1}
              className="text-zinc-200 dark:text-zinc-800"
            />
          );
        })}

        {/* Axis Spokes & Labels */}
        {AXES_LABELS.map((lbl, i) => {
          const outer = ptAt(i, 100);
          const textPos = ptAt(i, 126);
          return (
            <g key={lbl}>
              <line
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke="currentColor"
                strokeWidth={1}
                className="text-zinc-200 dark:text-zinc-800"
              />
              <text
                x={textPos.x}
                y={textPos.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-zinc-500 text-[10.5px] font-bold dark:fill-zinc-400"
              >
                {lbl}
              </text>
            </g>
          );
        })}

        {/* Team A Polygon (Sky) */}
        <polygon
          points={polyPoints(axesA)}
          fill="rgba(14, 165, 233, 0.22)"
          stroke="#0ea5e9"
          strokeWidth={2.2}
          strokeLinejoin="round"
        />

        {/* Team B Polygon (Rose) */}
        <polygon
          points={polyPoints(axesB)}
          fill="rgba(244, 63, 94, 0.20)"
          stroke="#f43f5e"
          strokeWidth={2.2}
          strokeLinejoin="round"
        />
      </svg>

      <div className="mt-1 flex items-center gap-5 text-xs font-extrabold">
        <span className="inline-flex items-center gap-1.5 text-sky-600 dark:text-sky-400">
          <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
          {labelA}
        </span>
        <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
          {labelB}
        </span>
      </div>
    </div>
  );
}

function FormStrip({ form }: { form: ('W' | 'L')[] }) {
  if (form.length === 0) {
    return <span className="text-[11px] text-zinc-400">暂无近期战绩</span>;
  }
  return (
    <div className="inline-flex items-center gap-1">
      {form.map((r, i) => (
        <span
          key={i}
          className={`inline-flex h-4.5 w-4.5 items-center justify-center rounded-md text-[10px] font-black ${
            r === 'W'
              ? 'bg-emerald-500/16 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/16 text-rose-600 dark:text-rose-300'
          }`}
        >
          {r === 'W' ? '胜' : '负'}
        </span>
      ))}
    </div>
  );
}

export function LolPregamePreview({
  match,
  pregame,
  onInspectPlayer,
  onInspectTeam,
  onSelectMatchId,
}: LolPregamePreviewProps) {
  const [focusRole, setFocusRole] = useState<'team' | LolRole>('team');

  if (!pregame) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-zinc-200 bg-zinc-50/70 py-14 text-center text-sm text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/50">
        <Sparkles className="mb-2 h-6 w-6 text-zinc-400" />
        <p className="font-bold text-zinc-700 dark:text-zinc-300">
          正在汇总双方首发阵容与近期峡谷交锋数据…
        </p>
        <p className="mt-1 text-xs text-zinc-400">
          北京时间 {match.beijingDate} {match.beijingTime} · BO{match.bestOf} 系列赛
        </p>
      </div>
    );
  }

  const { teamA, teamB, winPredictor, h2h } = pregame;

  const focusedPair = useMemo(() => {
    if (focusRole === 'team') return null;
    const pA = teamA.starters.find((s) => s.role === focusRole) || teamA.starters[0];
    const pB = teamB.starters.find((s) => s.role === focusRole) || teamB.starters[0];
    return pA && pB ? { pA, pB } : null;
  }, [focusRole, teamA.starters, teamB.starters]);

  const openPlayer = (p: LolPregamePlayerProfile, team: LolPregameTeamProfile) => {
    if (!onInspectPlayer) return;
    onInspectPlayer({
      playerId: p.id,
      displayName: p.displayName,
      teamCode: team.code,
      teamName: team.name,
      teamLogo: team.logo,
      role: p.role,
      roleCn: p.roleCn,
      headshot: p.headshot,
    });
  };

  return (
    <div className="space-y-4">
      {/* 1. Win Predictor & Team Form Header */}
      <div className="rounded-3xl border border-zinc-200/85 bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between text-xs font-extrabold">
          <button
            type="button"
            onClick={() =>
              onInspectTeam?.({
                code: teamA.code,
                id: teamA.id,
                name: teamA.name,
                logo: teamA.logo,
              })
            }
            className="inline-flex items-center gap-2 text-sky-600 hover:underline dark:text-sky-400"
          >
            {teamA.logo && (
              <img src={teamA.logo} alt={teamA.code} className="h-5 w-5 object-contain" />
            )}
            <span className="text-sm">{teamA.code}</span>
            <span className="score-display text-base font-black tabular-nums">
              {winPredictor.teamAPct}%
            </span>
          </button>

          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-400">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            纸面实力与近期状态胜率推演
          </span>

          <button
            type="button"
            onClick={() =>
              onInspectTeam?.({
                code: teamB.code,
                id: teamB.id,
                name: teamB.name,
                logo: teamB.logo,
              })
            }
            className="inline-flex items-center gap-2 text-rose-600 hover:underline dark:text-rose-400"
          >
            <span className="score-display text-base font-black tabular-nums">
              {winPredictor.teamBPct}%
            </span>
            <span className="text-sm">{teamB.code}</span>
            {teamB.logo && (
              <img src={teamB.logo} alt={teamB.code} className="h-5 w-5 object-contain" />
            )}
          </button>
        </div>

        <div className="mt-2.5 flex h-2.5 gap-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
          <motion.div
            initial={{ width: '50%' }}
            animate={{ width: `${winPredictor.teamAPct}%` }}
            transition={{ type: 'spring', stiffness: 280, damping: 30 }}
            className="h-full rounded-l-full bg-sky-500"
          />
          <motion.div
            initial={{ width: '50%' }}
            animate={{ width: `${winPredictor.teamBPct}%` }}
            transition={{ type: 'spring', stiffness: 280, damping: 30 }}
            className="h-full rounded-r-full bg-rose-500"
          />
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-3 border-t border-zinc-100 pt-3 text-xs sm:grid-cols-2 dark:border-zinc-800">
          {[
            { t: teamA, align: 'left' as const },
            { t: teamB, align: 'right' as const },
          ].map(({ t, align }) => (
            <div
              key={t.code}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-zinc-50/90 px-3.5 py-2.5 dark:bg-zinc-800/60 ${
                align === 'right' ? 'sm:flex-row-reverse' : ''
              }`}
            >
              <div>
                <div className="font-extrabold text-zinc-900 dark:text-white">
                  {t.standingSummary || `${t.code} 战队`}
                </div>
                <div className="mt-0.5 text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                  {t.recordSummary || `综合胜率 ${t.winRatePct}%`}
                  {t.avgGameDurationMin ? ` · 场均 ${t.avgGameDurationMin}m` : ''}
                  {t.avgKillsPerGame ? ` · 场均 ${t.avgKillsPerGame} 杀` : ''}
                </div>
              </div>
              <FormStrip form={t.recentForm} />
            </div>
          ))}
        </div>
      </div>

      {/* 2. Team & 5-Lane Hexagon Radar Comparison */}
      <div className="rounded-3xl border border-zinc-200/85 bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-zinc-800 dark:text-zinc-100">
            <Hexagon className="h-4 w-4 text-indigo-500" />
            <span>赛前六维雷达 PK（战队综合 & 五路对位）</span>
          </div>

          <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-xl bg-zinc-100 p-0.5 dark:bg-zinc-800">
            {ROLE_TABS.map((rt) => {
              const active = focusRole === rt.id;
              return (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => setFocusRole(rt.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold whitespace-nowrap transition ${
                    active
                      ? 'bg-white text-zinc-950 shadow-2xs dark:bg-zinc-700 dark:text-white'
                      : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                  }`}
                >
                  {rt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 items-center gap-4 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <DualHexagonSvg
              axesA={focusedPair ? focusedPair.pA.radarAxes : teamA.teamRadarAxes}
              axesB={focusedPair ? focusedPair.pB.radarAxes : teamB.teamRadarAxes}
              labelA={
                focusedPair
                  ? `${teamA.code} ${focusedPair.pA.displayName}`
                  : `${teamA.code} 首发均值`
              }
              labelB={
                focusedPair
                  ? `${teamB.code} ${focusedPair.pB.displayName}`
                  : `${teamB.code} 首发均值`
              }
            />
          </div>

          <div className="space-y-2.5 lg:col-span-7">
            {focusedPair ? (
              <div className="space-y-3 rounded-2xl bg-zinc-50/90 p-3.5 dark:bg-zinc-800/60">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openPlayer(focusedPair.pA, teamA)}
                    className="flex min-w-0 items-center gap-2.5 text-left hover:underline"
                  >
                    {focusedPair.pA.headshot && (
                      <img
                        src={focusedPair.pA.headshot}
                        alt={focusedPair.pA.displayName}
                        className="h-10 w-10 rounded-xl bg-zinc-900 object-cover"
                      />
                    )}
                    <div>
                      <div className="text-sm font-extrabold text-sky-600 dark:text-sky-400">
                        {focusedPair.pA.displayName}
                      </div>
                      <div className="text-[11px] font-semibold text-zinc-500 tabular-nums">
                        评分 {focusedPair.pA.avgRating.toFixed(1)} · KDA {focusedPair.pA.kda}
                      </div>
                    </div>
                  </button>

                  <LolRoleBadge role={focusedPair.pA.role} />

                  <button
                    type="button"
                    onClick={() => openPlayer(focusedPair.pB, teamB)}
                    className="flex min-w-0 flex-row-reverse items-center gap-2.5 text-right hover:underline"
                  >
                    {focusedPair.pB.headshot && (
                      <img
                        src={focusedPair.pB.headshot}
                        alt={focusedPair.pB.displayName}
                        className="h-10 w-10 rounded-xl bg-zinc-900 object-cover"
                      />
                    )}
                    <div>
                      <div className="text-sm font-extrabold text-rose-600 dark:text-rose-400">
                        {focusedPair.pB.displayName}
                      </div>
                      <div className="text-[11px] font-semibold text-zinc-500 tabular-nums">
                        KDA {focusedPair.pB.kda} · 评分 {focusedPair.pB.avgRating.toFixed(1)}
                      </div>
                    </div>
                  </button>
                </div>

                {[
                  {
                    label: '分均经济 (GPM)',
                    a: focusedPair.pA.avgGpm,
                    b: focusedPair.pB.avgGpm,
                    aText: `${focusedPair.pA.avgGpm}`,
                    bText: `${focusedPair.pB.avgGpm}`,
                  },
                  {
                    label: '输出占比',
                    a: focusedPair.pA.avgDamageShare,
                    b: focusedPair.pB.avgDamageShare,
                    aText: `${focusedPair.pA.avgDamageShare}%`,
                    bText: `${focusedPair.pB.avgDamageShare}%`,
                  },
                  {
                    label: '参团率 (KP%)',
                    a: focusedPair.pA.avgKillParticipation,
                    b: focusedPair.pB.avgKillParticipation,
                    aText: `${focusedPair.pA.avgKillParticipation}%`,
                    bText: `${focusedPair.pB.avgKillParticipation}%`,
                  },
                ].map((st) => {
                  const tot = st.a + st.b || 1;
                  const aPct = Math.round((st.a / tot) * 100);
                  return (
                    <div key={st.label} className="space-y-1">
                      <div className="flex justify-between text-xs font-bold tabular-nums">
                        <span className="text-zinc-900 dark:text-white">{st.aText}</span>
                        <span className="text-zinc-400">{st.label}</span>
                        <span className="text-zinc-900 dark:text-white">{st.bText}</span>
                      </div>
                      <div className="flex h-1.5 gap-1 overflow-hidden rounded-full bg-zinc-200/80 dark:bg-zinc-700">
                        <div
                          style={{ width: `${aPct}%` }}
                          className="h-full rounded-l-full bg-sky-500"
                        />
                        <div
                          style={{ width: `${100 - aPct}%` }}
                          className="h-full rounded-r-full bg-rose-500"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                <div className="text-xs font-bold text-zinc-500 dark:text-zinc-400">
                  首发五虎近期状态与招牌英雄池碰撞（点击任意分路聚焦雷达）
                </div>
                {teamA.starters.map((pA, idx) => {
                  const pB = teamB.starters[idx];
                  if (!pB) return null;
                  return (
                    <div
                      key={pA.role}
                      onClick={() => setFocusRole(pA.role)}
                      className="flex cursor-pointer items-center justify-between gap-2 rounded-2xl border border-zinc-200/75 bg-zinc-50/75 px-3 py-2 text-xs transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-800/55"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openPlayer(pA, teamA);
                          }}
                          className="truncate font-extrabold text-zinc-900 hover:underline dark:text-white"
                        >
                          {pA.displayName}
                        </button>
                        <span className="hidden rounded-md bg-sky-500/12 px-1.5 py-0.5 text-[10px] font-black text-sky-700 tabular-nums sm:inline dark:text-sky-300">
                          {pA.avgRating.toFixed(1)}
                        </span>
                        <div className="flex items-center gap-0.5">
                          {pA.signatureChampions.slice(0, 3).map((ch) => (
                            <img
                              key={ch.championId}
                              src={ch.championAvatar}
                              alt={ch.championNameCn}
                              title={`${ch.championNameCn} (${ch.wins}胜/${ch.games}场)`}
                              className="h-5 w-5 rounded-md object-cover ring-1 ring-black/10"
                            />
                          ))}
                        </div>
                      </div>

                      <LolRoleBadge role={pA.role} />

                      <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
                        <div className="flex items-center gap-0.5">
                          {pB.signatureChampions.slice(0, 3).map((ch) => (
                            <img
                              key={ch.championId}
                              src={ch.championAvatar}
                              alt={ch.championNameCn}
                              title={`${ch.championNameCn} (${ch.wins}胜/${ch.games}场)`}
                              className="h-5 w-5 rounded-md object-cover ring-1 ring-black/10"
                            />
                          ))}
                        </div>
                        <span className="hidden rounded-md bg-rose-500/12 px-1.5 py-0.5 text-[10px] font-black text-rose-700 tabular-nums sm:inline dark:text-rose-300">
                          {pB.avgRating.toFixed(1)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openPlayer(pB, teamB);
                          }}
                          className="truncate font-extrabold text-zinc-900 hover:underline dark:text-white"
                        >
                          {pB.displayName}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. Head-to-Head & Recent 5 Series History */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="overflow-hidden rounded-3xl border border-zinc-200/85 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between border-b border-zinc-100 bg-zinc-50/90 px-4 py-3 text-xs font-extrabold text-zinc-800 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-100">
            <span className="inline-flex items-center gap-1.5">
              <Swords className="h-3.5 w-3.5 text-amber-500" />
              近期直接交锋记录
            </span>
            <span className="tabular-nums text-zinc-500">
              {teamA.code} {h2h.teamAWins} - {h2h.teamBWins} {teamB.code}
            </span>
          </div>
          {h2h.matches.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-400">
              当前赛季窗口内暂无双方直接交手记录
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 text-xs dark:divide-zinc-800/70">
              {h2h.matches.map((m) => (
                <div
                  key={m.id}
                  onClick={() => onSelectMatchId?.(m.id)}
                  className={`flex items-center justify-between px-4 py-2.5 tabular-nums ${
                    onSelectMatchId
                      ? 'cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/45'
                      : ''
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-zinc-400">{m.beijingDate.slice(5)}</span>
                    <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10px] font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                      {m.leagueName}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-black text-zinc-900 dark:text-white">
                    <span
                      className={
                        m.winnerCode === teamA.code
                          ? 'text-sky-600 dark:text-sky-400'
                          : 'text-zinc-400'
                      }
                    >
                      {teamA.code} {m.teamAWins}
                    </span>
                    <span className="text-zinc-300">:</span>
                    <span
                      className={
                        m.winnerCode === teamB.code
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-zinc-400'
                      }
                    >
                      {m.teamBWins} {teamB.code}
                    </span>
                    {onSelectMatchId && (
                      <ChevronRight className="h-3.5 w-3.5 text-zinc-300" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="overflow-hidden rounded-3xl border border-zinc-200/85 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-1.5 border-b border-zinc-100 bg-zinc-50/90 px-4 py-3 text-xs font-extrabold text-zinc-800 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-100">
            <History className="h-3.5 w-3.5 text-emerald-500" />
            <span>双方最近已完赛系列赛</span>
          </div>
          <div className="grid grid-cols-2 divide-x divide-zinc-100 text-xs dark:divide-zinc-800">
            {[teamA, teamB].map((tm) => (
              <div key={tm.code} className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                <div className="bg-zinc-50/50 px-3 py-1.5 font-extrabold text-zinc-700 dark:bg-zinc-800/30 dark:text-zinc-200">
                  {tm.code} 近况
                </div>
                {tm.recentMatches.length === 0 ? (
                  <div className="py-6 text-center text-[11px] text-zinc-400">暂无记录</div>
                ) : (
                  tm.recentMatches.slice(0, 4).map((rm) => (
                    <div
                      key={rm.id}
                      onClick={() => onSelectMatchId?.(rm.id)}
                      className={`flex items-center justify-between gap-1 px-3 py-2 tabular-nums ${
                        onSelectMatchId
                          ? 'cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/45'
                          : ''
                      }`}
                    >
                      <span className="truncate font-bold text-zinc-700 dark:text-zinc-200">
                        vs {rm.opponentCode}
                      </span>
                      <span
                        className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10.5px] font-black ${
                          rm.result === 'W'
                            ? 'bg-emerald-500/14 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-500/14 text-rose-600 dark:text-rose-300'
                        }`}
                      >
                        {rm.teamWins}-{rm.oppWins}
                      </span>
                    </div>
                  ))
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
