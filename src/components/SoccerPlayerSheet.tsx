import { useEffect, useId, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  Award,
  ChevronRight,
  Layers,
  Shield,
  Target,
  X,
} from 'lucide-react';
import type {
  SoccerPlayerMatchLogItem,
  SoccerPlayerSeed,
  SoccerTeamHubSeed,
} from '../types/soccer';
import { useSoccerPlayerProfile } from '../hooks/useSoccerData';

interface SoccerPlayerSheetProps {
  seed: SoccerPlayerSeed | null;
  noSpoiler?: boolean;
  onInspectTeam?: (seed: SoccerTeamHubSeed) => void;
  onSelectMatchId?: (matchId: string) => void;
  onClose: () => void;
}

function MatchImpactTrendChart({
  matches,
  accentColor,
  noSpoiler,
}: {
  matches: SoccerPlayerMatchLogItem[];
  accentColor: string;
  noSpoiler: boolean;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const uid = useId().replace(/:/g, '');

  if (matches.length < 2) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-200 bg-zinc-50/70 py-8 text-center text-xs text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/50">
        近况比赛样本不足，暂无法绘制状态曲线
      </div>
    );
  }

  const width = 560;
  const height = 148;
  const padX = 24;
  const padY = 22;

  const minScore = 5.0;
  const maxScore = 10.0;

  const coords = matches.map((m, idx) => {
    const x =
      padX + (idx / Math.max(1, matches.length - 1)) * (width - padX * 2);
    const ratio = Math.max(
      0,
      Math.min(1, (m.impactScore - minScore) / (maxScore - minScore))
    );
    const y = height - padY - ratio * (height - padY * 2);
    return { x, y, m };
  });

  const lineD = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaD = `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${
    height - padY
  } L ${coords[0].x.toFixed(1)} ${height - padY} Z`;

  const active =
    hoverIdx !== null && coords[hoverIdx]
      ? coords[hoverIdx]
      : coords[coords.length - 1];

  return (
    <div className="rounded-3xl border border-zinc-200/85 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 font-extrabold text-zinc-800 dark:text-zinc-100">
          <Activity className="h-3.5 w-3.5 text-emerald-500" />
          <span>近期单场表现评分走势（含欧冠 & 联赛）</span>
        </div>

        <span className="font-bold text-zinc-600 tabular-nums dark:text-zinc-300">
          {active.m.beijingDate.slice(5)} vs {active.m.opponentNameCn} ·{' '}
          <strong className="text-zinc-950 dark:text-white">
            {noSpoiler ? '评分保护' : `${active.m.impactScore.toFixed(1)}分`}
          </strong>
          {!noSpoiler && (active.m.goals > 0 || active.m.assists > 0) && (
            <span className="ml-1.5 text-emerald-600 dark:text-emerald-400">
              ({active.m.goals > 0 ? `${active.m.goals}球` : ''}
              {active.m.goals > 0 && active.m.assists > 0 ? '+' : ''}
              {active.m.assists > 0 ? `${active.m.assists}助` : ''})
            </span>
          )}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-36 w-full touch-none select-none overflow-visible"
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const targetX =
            Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * width;
          let best = 0;
          let bestDist = Infinity;
          coords.forEach((c, i) => {
            const d = Math.abs(c.x - targetX);
            if (d < bestDist) {
              bestDist = d;
              best = i;
            }
          });
          setHoverIdx(best);
        }}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id={`soc-p-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accentColor} stopOpacity={0.32} />
            <stop offset="100%" stopColor={accentColor} stopOpacity={0.02} />
          </linearGradient>
        </defs>

        {/* Reference Baseline 7.0 */}
        {(() => {
          const y7 =
            height -
            padY -
            ((7.0 - minScore) / (maxScore - minScore)) * (height - padY * 2);
          return (
            <line
              x1={padX}
              y1={y7}
              x2={width - padX}
              y2={y7}
              stroke="currentColor"
              strokeDasharray="4 4"
              className="text-zinc-200 dark:text-zinc-800"
            />
          );
        })()}

        <path d={areaD} fill={`url(#soc-p-grad-${uid})`} />

        <motion.path
          d={lineD}
          fill="none"
          stroke={accentColor}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
        />

        {coords.map((c, idx) => {
          const isHov = hoverIdx === idx;
          const hasGoal = !noSpoiler && c.m.goals > 0;
          return (
            <g key={c.m.eventId}>
              {hasGoal && (
                <text
                  x={c.x}
                  y={c.y - 10}
                  textAnchor="middle"
                  className="fill-emerald-600 text-[10px] font-black dark:fill-emerald-400"
                >
                  ⚽{c.m.goals > 1 ? c.m.goals : ''}
                </text>
              )}
              <circle
                cx={c.x}
                cy={c.y}
                r={isHov ? 5.5 : hasGoal ? 4.5 : 3.5}
                fill={hasGoal ? '#10b981' : accentColor}
                className="stroke-white stroke-2 dark:stroke-zinc-900"
              />
            </g>
          );
        })}
      </svg>

      <div className="mt-1 flex items-center justify-between px-2 text-[11px] font-medium text-zinc-400 tabular-nums">
        <span>{matches[0]?.beijingDate.slice(5)}（较早）</span>
        <span>基准 7.0 分</span>
        <span>{matches[matches.length - 1]?.beijingDate.slice(5)}（最新）</span>
      </div>
    </div>
  );
}

export function SoccerPlayerSheet({
  seed,
  noSpoiler = false,
  onInspectTeam,
  onSelectMatchId,
  onClose,
}: SoccerPlayerSheetProps) {
  const { data, loading, error } = useSoccerPlayerProfile(seed?.id ?? null);

  useEffect(() => {
    if (!seed) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [seed?.id, onClose]);

  const p = data?.player;
  const nameCn = p?.nameCn || seed?.nameCn || '球员档案';
  const headshot = p?.headshot || seed?.headshot;
  const jersey = p?.jersey || seed?.jersey;
  const posCn = p?.positionCn || seed?.positionCn || '球员';
  const teamId = p?.teamId || seed?.teamId || '';
  const teamNameCn = p?.teamNameCn || seed?.teamNameCn || '';
  const teamLogo = p?.teamLogo || seed?.teamLogo || '';
  const accentColor = p?.teamColor || seed?.teamColor || '#10b981';
  const isGk = p?.positionGroup === 'GK';

  const reversedMatches = useMemo(
    () => (data ? [...data.matches].reverse() : []),
    [data]
  );

  return (
    <AnimatePresence>
      {seed && (
        <div className="fixed inset-0 z-[60] flex items-end justify-end md:items-stretch">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 420, damping: 36 }}
            className="relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-zinc-200/80 bg-zinc-50 shadow-2xl md:h-full md:max-h-none md:max-w-xl md:rounded-none md:rounded-l-3xl md:border-t-0 md:border-l dark:border-zinc-800 dark:bg-zinc-950"
          >
            {/* Header */}
            <div className="relative overflow-hidden border-b border-zinc-200/75 bg-white px-4 py-3.5 sm:px-6 dark:border-zinc-800/80 dark:bg-zinc-900">
              <div
                className="pointer-events-none absolute inset-0 opacity-[0.09] dark:opacity-[0.16]"
                style={{
                  background: `linear-gradient(125deg, ${accentColor} 0%, transparent 68%)`,
                }}
              />

              <div className="relative flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3.5">
                  <div
                    style={{ backgroundColor: `${accentColor}18` }}
                    className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-zinc-200/70 text-base font-black text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                  >
                    {headshot ? (
                      <img
                        src={headshot}
                        alt={nameCn}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span>#{jersey || '9'}</span>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2 className="truncate text-lg font-extrabold text-zinc-950 dark:text-white">
                        {nameCn}
                      </h2>
                      {jersey && (
                        <span className="rounded-md bg-zinc-900 px-1.5 py-0.5 text-xs font-black text-white tabular-nums dark:bg-zinc-100 dark:text-zinc-950">
                          #{jersey}
                        </span>
                      )}
                      <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                        {posCn}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                      {teamNameCn && (
                        <button
                          type="button"
                          onClick={() => {
                            if (onInspectTeam && teamId) {
                              onClose();
                              onInspectTeam({
                                id: teamId,
                                nameCn: teamNameCn,
                                logo: teamLogo,
                                color: accentColor,
                              });
                            }
                          }}
                          className="inline-flex items-center gap-1 font-bold text-zinc-800 hover:underline dark:text-zinc-200"
                        >
                          {teamLogo && (
                            <img
                              src={teamLogo}
                              alt={teamNameCn}
                              className="h-4 w-4 object-contain"
                            />
                          )}
                          <span>{teamNameCn}</span>
                        </button>
                      )}
                      {p?.nationalityCn && (
                        <span className="inline-flex items-center gap-1">
                          <span>·</span>
                          {p.flagLogo && (
                            <img
                              src={p.flagLogo}
                              alt={p.nationalityCn}
                              className="h-3.5 w-3.5 object-contain"
                            />
                          )}
                          <span>{p.nationalityCn}</span>
                        </span>
                      )}
                      {p?.age && <span>· {p.age}岁</span>}
                      {p?.heightCm && <span>· {p.heightCm}cm</span>}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭球员档案"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-600 transition hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 pb-8 sm:px-6">
              {loading && !data ? (
                <div className="space-y-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-20 animate-pulse rounded-2xl bg-zinc-200/60 dark:bg-zinc-800/60"
                    />
                  ))}
                </div>
              ) : error && !data ? (
                <div className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-600 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
                  {error}
                </div>
              ) : data ? (
                <>
                  {/* Season Summary Metric Cards */}
                  <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
                    {[
                      {
                        label: '多线出场',
                        val: String(data.totals.appearances),
                        sub: data.seasonLabel.slice(0, 9),
                      },
                      isGk
                        ? {
                            label: '关键扑救',
                            val: String(data.totals.saves),
                            sub: '门线守护',
                          }
                        : {
                            label: '总进球',
                            val: String(data.totals.goals),
                            sub: `射正 ${data.totals.shotsOnTarget}`,
                          },
                      isGk
                        ? {
                            label: '黄 / 红牌',
                            val: `${data.totals.yellowCards}/${data.totals.redCards}`,
                            sub: '纪律记录',
                          }
                        : {
                            label: '总助攻',
                            val: String(data.totals.assists),
                            sub: `射门 ${data.totals.shots}`,
                          },
                      {
                        label: '场均评分',
                        val: data.totals.avgImpact.toFixed(1),
                        sub: '近期综合',
                        highlight: true,
                      },
                    ].map((card) => (
                      <div
                        key={card.label}
                        className="rounded-2xl border border-zinc-200/85 bg-white p-3 text-center dark:border-zinc-800 dark:bg-zinc-900"
                      >
                        <div className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                          {card.label}
                        </div>
                        <div
                          className={`score-display mt-1 text-xl font-black tabular-nums sm:text-2xl ${
                            card.highlight
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-zinc-950 dark:text-white'
                          }`}
                        >
                          {card.val}
                        </div>
                        <div className="mt-0.5 truncate text-[10px] font-medium text-zinc-400">
                          {card.sub}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Multi-Competition Splits */}
                  {data.splits.length > 0 && (
                    <div className="overflow-hidden rounded-3xl border border-zinc-200/85 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                      <div className="flex items-center gap-1.5 border-b border-zinc-100 bg-zinc-50/90 px-4 py-2.5 text-xs font-extrabold text-zinc-800 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-100">
                        <Layers className="h-3.5 w-3.5 text-sky-500" />
                        <span>本赛季各战线数据明细</span>
                      </div>
                      <div className="divide-y divide-zinc-100 text-xs dark:divide-zinc-800/70">
                        {data.splits.map((sp, i) => (
                          <div
                            key={`${sp.leagueSlug}-${i}`}
                            className="flex items-center justify-between gap-2 px-4 py-2.5 tabular-nums"
                          >
                            <span className="font-extrabold text-zinc-800 dark:text-zinc-100">
                              {sp.competitionCn}
                            </span>
                            <div className="flex items-center gap-3 text-zinc-600 dark:text-zinc-300">
                              <span>{sp.appearances}场</span>
                              {isGk ? (
                                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                  {sp.saves}扑救
                                </span>
                              ) : (
                                <>
                                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                    {sp.goals}球
                                  </span>
                                  <span className="font-bold text-sky-600 dark:text-sky-400">
                                    {sp.assists}助
                                  </span>
                                  <span className="hidden text-zinc-400 sm:inline">
                                    射正 {sp.shotsOnTarget}/{sp.shots}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Match Impact Form Curve */}
                  <MatchImpactTrendChart
                    matches={data.matches}
                    accentColor={accentColor}
                    noSpoiler={noSpoiler}
                  />

                  {/* Recent Match Log */}
                  <div className="overflow-hidden rounded-3xl border border-zinc-200/85 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                    <div className="flex items-center justify-between border-b border-zinc-100 bg-zinc-50/90 px-4 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-800/60">
                      <div className="flex items-center gap-1.5 font-extrabold text-zinc-800 dark:text-zinc-100">
                        {isGk ? (
                          <Shield className="h-3.5 w-3.5 text-amber-500" />
                        ) : (
                          <Target className="h-3.5 w-3.5 text-amber-500" />
                        )}
                        <span>最近出场逐场战报 ({reversedMatches.length})</span>
                      </div>
                      <span className="text-[11px] text-zinc-400">点击直达本场详情</span>
                    </div>

                    {reversedMatches.length === 0 ? (
                      <div className="py-10 text-center text-xs text-zinc-400">
                        暂无本赛季近期逐场统计记录
                      </div>
                    ) : (
                      <div className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                        {reversedMatches.map((m) => (
                          <div
                            key={m.eventId}
                            onClick={() => {
                              if (onSelectMatchId) {
                                onClose();
                                onSelectMatchId(m.eventId);
                              }
                            }}
                            className="group flex cursor-pointer items-center justify-between gap-2 px-4 py-3 text-xs transition hover:bg-zinc-50 dark:hover:bg-zinc-800/45"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="w-10 shrink-0 font-semibold text-zinc-400 tabular-nums">
                                {m.beijingDate.slice(5)}
                              </span>
                              <span className="shrink-0 rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10px] font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                                {m.competitionCn}
                              </span>
                              {m.opponentLogo && (
                                <img
                                  src={m.opponentLogo}
                                  alt={m.opponentNameCn}
                                  className="h-4.5 w-4.5 shrink-0 object-contain"
                                />
                              )}
                              <span className="truncate font-bold text-zinc-900 group-hover:underline dark:text-white">
                                {m.isHome ? 'vs ' : '@ '}
                                {m.opponentNameCn}
                              </span>
                            </div>

                            <div className="flex shrink-0 items-center gap-2 tabular-nums">
                              {noSpoiler ? (
                                <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-bold text-zinc-400 dark:bg-zinc-800">
                                  •••
                                </span>
                              ) : (
                                <>
                                  {isGk ? (
                                    m.saves > 0 && (
                                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                        {m.saves}扑救
                                      </span>
                                    )
                                  ) : (
                                    <>
                                      {m.goals > 0 && (
                                        <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                                          ⚽{m.goals}
                                        </span>
                                      )}
                                      {m.assists > 0 && (
                                        <span className="font-bold text-sky-600 dark:text-sky-400">
                                          🎯{m.assists}
                                        </span>
                                      )}
                                      {m.goals === 0 && m.assists === 0 && m.shots > 0 && (
                                        <span className="text-[11px] text-zinc-400">
                                          {m.shots}射
                                        </span>
                                      )}
                                    </>
                                  )}

                                  <span
                                    className={`rounded-md px-1.5 py-0.5 text-[11px] font-black ${
                                      m.result === 'W'
                                        ? 'bg-emerald-500/14 text-emerald-700 dark:text-emerald-300'
                                        : m.result === 'L'
                                        ? 'bg-rose-500/14 text-rose-600 dark:text-rose-300'
                                        : 'bg-zinc-200/80 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                                    }`}
                                  >
                                    {m.scoreText}
                                  </span>

                                  <span className="inline-flex min-w-[34px] items-center justify-center rounded-lg bg-zinc-900 px-1.5 py-0.5 text-[11px] font-extrabold text-white dark:bg-zinc-100 dark:text-zinc-950">
                                    <Award className="mr-0.5 h-2.5 w-2.5 text-amber-400 dark:text-amber-600" />
                                    {m.impactScore.toFixed(1)}
                                  </span>
                                </>
                              )}
                              <ChevronRight className="h-3.5 w-3.5 text-zinc-300 group-hover:text-zinc-600" />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : null}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
