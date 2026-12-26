import { ArrowRight, Calendar, MapPin } from 'lucide-react';
import { KitStoreState } from '../types/sponsorship';
import {
  formatCurrencyEur,
  formatMatchDateIt,
  getEffectiveSlotPrice,
  getMatchAvailabilitySummary,
} from '../utils/storeLogic';

interface MatchesOverviewProps {
  storeState: KitStoreState;
  onSelectMatchAndOpen: (matchId: string) => void;
}

export function MatchesOverview({
  storeState,
  onSelectMatchAndOpen,
}: MatchesOverviewProps) {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-800 pb-6">
        <div>
          <h1 className="font-display text-4xl font-extrabold tracking-wide text-white">
            Calendario Sponsorizzazioni
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-zinc-400">
            Scegli una gara ufficiale del 7Pumas per aprire il completo 3D e
            prenotare gli spazi liberi su maglia e pantaloncino.
          </p>
        </div>
        <span className="font-mono-tabular text-xs text-zinc-400">
          {storeState.matches.length} partite in calendario
        </span>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {storeState.matches.map((match) => {
          const summary = getMatchAvailabilitySummary(storeState, match.id);
          const minPrice = Math.min(
            getEffectiveSlotPrice(storeState, match.id, 'pantaloncino_fronte_dx'),
            getEffectiveSlotPrice(storeState, match.id, 'manica_sx'),
          );
          const mainPrice = getEffectiveSlotPrice(
            storeState,
            match.id,
            'petto_centrale',
          );

          return (
            <article
              key={match.id}
              className="flex flex-col justify-between rounded-lg border border-zinc-800 bg-[#111114] p-6 transition-colors hover:border-zinc-700"
            >
              <div>
                <div className="flex items-center justify-between gap-3 text-xs text-zinc-400">
                  <span>
                    {match.competition} · {match.round}
                  </span>
                  <span className="font-medium text-zinc-300">
                    {match.isHome ? 'Casa' : 'Trasferta'}
                  </span>
                </div>

                <h2 className="mt-3 font-display text-3xl font-bold tracking-wide text-white">
                  7Pumas vs {match.opponent}
                </h2>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-zinc-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-zinc-500" />
                    {formatMatchDateIt(match.dateIso)} · {match.time}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-zinc-500" />
                    {match.venue}
                  </span>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-3 border-t border-zinc-800/80 pt-4">
                  <div>
                    <p className="text-[11px] text-zinc-500">Slot liberi</p>
                    <p className="mt-0.5 font-mono-tabular text-lg font-semibold text-sky-400">
                      {summary.available}/{summary.total}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-zinc-500">A partire da</p>
                    <p className="mt-0.5 font-mono-tabular text-lg font-semibold text-white">
                      {formatCurrencyEur(minPrice)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-zinc-500">Main Sponsor</p>
                    <p className="mt-0.5 font-mono-tabular text-lg font-semibold text-white">
                      {formatCurrencyEur(mainPrice)}
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectMatchAndOpen(match.id)}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-md bg-white px-4 py-2.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
              >
                Apri completo 3D
                <ArrowRight className="h-4 w-4" />
              </button>
            </article>
          );
        })}
      </div>
    </main>
  );
}
