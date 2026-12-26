import { Calendar, ChevronDown } from 'lucide-react';
import { KitStoreState, Matchday } from '../types/sponsorship';
import {
  formatMatchDateIt,
  getMatchAvailabilitySummary,
} from '../utils/storeLogic';

interface MatchSelectorProps {
  matches: Matchday[];
  selectedMatchId: string;
  storeState: Pick<KitStoreState, 'bookings' | 'cart'>;
  onSelectMatch: (matchId: string) => void;
}

export function MatchSelector({
  matches,
  selectedMatchId,
  storeState,
  onSelectMatch,
}: MatchSelectorProps) {
  const selected = matches.find((m) => m.id === selectedMatchId) ?? matches[0];
  const selectedSummary = selected
    ? getMatchAvailabilitySummary(storeState, selected.id)
    : null;

  return (
    <div className="flex items-center justify-between gap-4 border-b border-zinc-800/90 bg-[#111114] px-4 py-2.5 sm:px-6">
      {/* Mobile compact dropdown */}
      <div className="relative flex w-full items-center lg:hidden">
        <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-zinc-400" />
        <label htmlFor="match-select-mobile" className="sr-only">
          Seleziona partita
        </label>
        <select
          id="match-select-mobile"
          value={selectedMatchId}
          onChange={(e) => onSelectMatch(e.target.value)}
          className="w-full appearance-none rounded-md border border-zinc-700 bg-[#09090B] py-2 pr-9 pl-9 text-sm font-medium text-white focus:border-sky-400 focus:outline-none"
        >
          {matches.map((m) => {
            const sum = getMatchAvailabilitySummary(storeState, m.id);
            return (
              <option key={m.id} value={m.id}>
                {formatMatchDateIt(m.dateIso)} · 7Pumas vs {m.opponent} (
                {m.isHome ? 'Casa' : 'Trasferta'}) · {sum.available}/{sum.total}{' '}
                liberi
              </option>
            );
          })}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-zinc-400" />
      </div>

      {/* Desktop horizontal matchday switcher */}
      <div
        className="hidden min-w-0 flex-1 items-center gap-2 overflow-x-auto lg:flex"
        role="tablist"
        aria-label="Prossime partite del 7Pumas"
      >
        {matches.map((match) => {
          const active = match.id === selectedMatchId;
          const summary = getMatchAvailabilitySummary(storeState, match.id);
          return (
            <button
              key={match.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectMatch(match.id)}
              className={`shrink-0 rounded-md border px-3.5 py-2 text-left transition-colors ${
                active
                  ? 'border-sky-400/70 bg-zinc-900 text-white'
                  : 'border-zinc-800/90 bg-transparent text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
              }`}
            >
              <div className="flex items-center gap-2 text-[11px]">
                <span className={active ? 'text-sky-300' : 'text-zinc-500'}>
                  {formatMatchDateIt(match.dateIso)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{match.isHome ? 'Casa' : 'Trasferta'}</span>
              </div>
              <div className="mt-0.5 flex items-center gap-2.5">
                <span className="whitespace-nowrap text-sm font-semibold">
                  7Pumas vs {match.opponent}
                </span>
                <span
                  className={`font-mono-tabular text-[11px] ${
                    summary.available === 0
                      ? 'text-zinc-500'
                      : active
                        ? 'text-sky-300'
                        : 'text-zinc-400'
                  }`}
                >
                  {summary.available}/{summary.total} liberi
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected match quick summary (desktop) */}
      {selected && selectedSummary && (
        <div className="hidden shrink-0 text-right xl:block">
          <p className="text-xs font-medium text-zinc-300">
            {selected.competition} · {selected.time}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            {selected.venue}
          </p>
        </div>
      )}
    </div>
  );
}
