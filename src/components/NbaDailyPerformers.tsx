import { useMemo } from 'react';
import { Award, ChevronRight } from 'lucide-react';
import type { NormalizedGame, PlayerCardSeed } from '../types/nba';
import { PlayerHeadshot } from './PositionBadge';

interface NbaDailyPerformersProps {
  games: NormalizedGame[];
  title?: string;
  noSpoiler?: boolean;
  onInspectPlayer?: (seed: PlayerCardSeed) => void;
  onSelectGame?: (game: NormalizedGame) => void;
}

function translateRatingStatLine(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/\bPTS\b/gi, '分')
    .replace(/\bREB\b/gi, '板')
    .replace(/\bAST\b/gi, '助')
    .replace(/\bSTL\b/gi, '断')
    .replace(/\bBLK\b/gi, '帽')
    .replace(/\b3PM\b/gi, '三分')
    .replace(/,\s*/g, ' · ');
}

export function NbaDailyPerformers({
  games,
  title = '本轮高光球星 Top 5',
  noSpoiler = false,
  onInspectPlayer,
  onSelectGame,
}: NbaDailyPerformersProps) {
  const stars = useMemo(() => {
    if (noSpoiler) return [];
    const activeGames = games.filter((g) => g.state === 'post' || g.state === 'in');
    if (activeGames.length === 0) return [];

    interface Candidate {
      playerId: string;
      name: string;
      nameCn: string;
      headshot?: string;
      pts: number;
      statLineCn: string;
      teamAbbr: string;
      teamNameCn: string;
      teamColor: string;
      oppNameCn: string;
      won: boolean;
      isLive: boolean;
      game: NormalizedGame;
      impactScore: number;
    }

    const byPlayer = new Map<string, Candidate>();

    for (const g of activeGames) {
      for (const [side, opp] of [
        [g.away, g.home],
        [g.home, g.away],
      ] as const) {
        const ptsPerf = side.topPerformers.find((p) => p.category === 'points');
        const ratingPerf = side.topPerformers.find((p) => p.category === 'rating');
        const rebPerf = side.topPerformers.find((p) => p.category === 'rebounds');
        const astPerf = side.topPerformers.find((p) => p.category === 'assists');

        const hero = ratingPerf || ptsPerf;
        if (!hero || !hero.id) continue;

        let pts = parseFloat(ptsPerf?.id === hero.id ? ptsPerf.value : '0') || 0;
        if (!pts && ratingPerf?.value) {
          const m = ratingPerf.value.match(/(\d+)\s*PTS/i);
          if (m) pts = Number(m[1]) || 0;
        }
        if (pts < 18) continue;

        let statLineCn = ratingPerf?.id === hero.id ? translateRatingStatLine(ratingPerf.value) : '';
        if (!statLineCn) {
          const parts = [`${pts}分`];
          if (rebPerf?.id === hero.id && rebPerf.value) parts.push(`${rebPerf.value}板`);
          if (astPerf?.id === hero.id && astPerf.value) parts.push(`${astPerf.value}助`);
          statLineCn = parts.join(' · ');
        }

        const rebMatch = (ratingPerf?.value || '').match(/(\d+)\s*REB/i);
        const astMatch = (ratingPerf?.value || '').match(/(\d+)\s*AST/i);
        const reb = rebMatch ? Number(rebMatch[1]) : 0;
        const ast = astMatch ? Number(astMatch[1]) : 0;
        const impactScore = pts + reb * 0.65 + ast * 0.85 + (side.winner ? 2.5 : 0);

        const prev = byPlayer.get(hero.id);
        if (!prev || impactScore > prev.impactScore) {
          byPlayer.set(hero.id, {
            playerId: hero.id,
            name: hero.name,
            nameCn: hero.nameCn,
            headshot: hero.headshot,
            pts,
            statLineCn,
            teamAbbr: side.abbr,
            teamNameCn: side.nameCn,
            teamColor: side.color,
            oppNameCn: opp.nameCn,
            won: side.winner,
            isLive: g.state === 'in',
            game: g,
            impactScore,
          });
        }
      }
    }

    return Array.from(byPlayer.values())
      .sort((a, b) => b.impactScore - a.impactScore)
      .slice(0, 5);
  }, [games, noSpoiler]);

  if (stars.length === 0) return null;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between px-0.5">
        <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-zinc-700 sm:text-[13px] dark:text-zinc-200">
          <Award className="h-4 w-4 text-amber-500" />
          <span>{title}</span>
        </div>
        <span className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
          点击球星看近10场走势
        </span>
      </div>

      <div className="no-scrollbar -mx-0.5 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-0.5 pb-1">
        {stars.map((s, idx) => (
          <div
            key={s.playerId}
            onClick={() =>
              onInspectPlayer?.({
                id: s.playerId,
                name: s.name,
                nameCn: s.nameCn,
                headshot: s.headshot,
                teamAbbr: s.teamAbbr,
                teamNameCn: s.teamNameCn,
                teamColor: s.teamColor,
              })
            }
            className="group relative w-[216px] shrink-0 cursor-pointer snap-start overflow-hidden rounded-2xl border border-zinc-200/80 bg-white p-3 transition hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-md sm:w-[232px] dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
          >
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.07] dark:opacity-[0.14]"
              style={{
                background: `radial-gradient(circle at 12% 0%, ${s.teamColor}, transparent 72%)`,
              }}
            />

            <div className="relative flex items-center gap-2.5">
              <div className="relative shrink-0">
                <PlayerHeadshot
                  src={s.headshot}
                  nameCn={s.nameCn}
                  teamColor={s.teamColor}
                  sizeClass="h-10 w-10"
                />
                <span
                  className={`absolute -top-1 -left-1 inline-flex h-4.5 w-4.5 items-center justify-center rounded-full text-[10px] font-black ring-2 ring-white dark:ring-zinc-900 ${
                    idx === 0
                      ? 'bg-amber-500 text-white'
                      : 'bg-zinc-900 text-white dark:bg-zinc-200 dark:text-zinc-950'
                  }`}
                >
                  {idx + 1}
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-extrabold text-zinc-900 group-hover:underline dark:text-white">
                    {s.nameCn}
                  </span>
                  {s.isLive && (
                    <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-500" />
                  )}
                </div>
                <div className="mt-0.5 truncate text-xs font-black text-amber-600 tabular-nums dark:text-amber-400">
                  {s.statLineCn}
                </div>
              </div>
            </div>

            <div className="relative mt-2.5 flex items-center justify-between border-t border-zinc-100 pt-2 text-[11px] font-semibold text-zinc-500 dark:border-zinc-800/80 dark:text-zinc-400">
              <span className="truncate">
                {s.teamNameCn} {s.won ? '胜' : '战'} {s.oppNameCn}
              </span>
              {onSelectGame && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectGame(s.game);
                  }}
                  className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-zinc-100 px-2 py-0.5 text-[10.5px] font-bold text-zinc-600 transition hover:bg-zinc-200 hover:text-zinc-900 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:text-white"
                >
                  <span>战报</span>
                  <ChevronRight className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
