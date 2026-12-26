import {
  Check,
  Download,
  FileJson,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { SLOT_DEFINITIONS, SLOT_MAP } from '../data/slots';
import {
  ApprovalStatus,
  KitStoreState,
  Matchday,
  SlotId,
} from '../types/sponsorship';
import {
  buildBookingsCsv,
  buildPrintSummaryJson,
  formatCurrencyEur,
  formatMatchDateIt,
} from '../utils/storeLogic';

interface AdminModalProps {
  open: boolean;
  storeState: KitStoreState;
  onClose: () => void;
  onSaveMatch: (match: Matchday) => void;
  onDeleteMatch: (matchId: string) => void;
  onSetSlotPrice: (slotId: SlotId, price: number) => void;
  onSetApproval: (bookingId: string, status: ApprovalStatus) => void;
  onResetDemoData: () => void;
}

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function AdminModal({
  open,
  storeState,
  onClose,
  onSaveMatch,
  onDeleteMatch,
  onSetSlotPrice,
  onSetApproval,
  onResetDemoData,
}: AdminModalProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [tab, setTab] = useState<'approvals' | 'matches' | 'prices'>('approvals');

  // New match form
  const [opponent, setOpponent] = useState('');
  const [round, setRound] = useState('Giornata 17');
  const [dateIso, setDateIso] = useState('2027-02-08');
  const [time, setTime] = useState('20:45');
  const [venue, setVenue] = useState('Arena 7Pumas, Milano');
  const [competition, setCompetition] = useState('Campionato Elite');
  const [isHome, setIsHome] = useState(true);
  const [matchError, setMatchError] = useState('');

  if (!open) return null;

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === '7777' || pinInput.trim() === '') {
      setUnlocked(true);
      setPinError('');
    } else {
      setPinError('PIN non valido. Per i test usa 7777 oppure accesso rapido.');
    }
  };

  const handleAddMatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!opponent.trim()) {
      setMatchError('Inserisci il nome della squadra avversaria.');
      return;
    }
    setMatchError('');
    onSaveMatch({
      id: `match-${Date.now()}`,
      round: round.trim() || 'Amichevole',
      opponent: opponent.trim(),
      dateIso,
      time,
      venue: venue.trim() || 'Arena 7Pumas, Milano',
      competition: competition.trim() || 'Campionato Elite',
      isHome,
    });
    setOpponent('');
  };

  const handleExportCsv = () => {
    const csv = buildBookingsCsv(storeState.bookings, storeState.matches);
    downloadText('7pumas-riepilogo-tipografia.csv', csv, 'text/csv;charset=utf-8;');
  };

  const handleExportJson = () => {
    const json = buildPrintSummaryJson(storeState);
    downloadText(
      '7pumas-riepilogo-tipografia.json',
      json,
      'application/json;charset=utf-8;',
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Pannello Dirigenza 7Pumas"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-zinc-800 bg-[#111114] shadow-2xl">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-white">
              Area Dirigenza 7Pumas
            </h2>
            <p className="text-xs text-zinc-400">
              Gestione calendario partite, listino slot e approvazione loghi
              sponsor
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi pannello dirigenza"
            className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!unlocked ? (
          <form onSubmit={handleUnlock} className="mx-auto w-full max-w-sm px-6 py-12 text-center">
            <Lock className="mx-auto h-9 w-9 text-zinc-400" />
            <h3 className="mt-4 font-display text-2xl font-bold text-white">
              Accesso riservato
            </h3>
            <p className="mt-1.5 text-xs text-zinc-400">
              Inserisci il PIN dirigenza (demo: <span className="font-mono-tabular text-sky-300">7777</span>)
              oppure utilizza lo sblocco rapido di test.
            </p>
            <input
              type="password"
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError('');
              }}
              placeholder="PIN (7777)"
              aria-label="PIN dirigenza"
              className="mt-5 w-full rounded-md border border-zinc-700 bg-[#09090B] px-3 py-2 text-center font-mono-tabular text-sm tracking-widest text-white focus:border-sky-400 focus:outline-none"
            />
            {pinError && (
              <p className="mt-2 text-xs text-red-400">{pinError}</p>
            )}
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-md bg-white px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-zinc-200"
              >
                <Unlock className="h-4 w-4" />
                Entra in modalità Dirigenza
              </button>
            </div>
          </form>
        ) : (
          <>
            {/* Navigation tabs + Print export actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-[#09090B]/60 px-5 py-2.5">
              <div className="flex items-center gap-1" role="tablist">
                {(
                  [
                    { id: 'approvals', label: `Loghi & Approvazioni (${storeState.bookings.length})` },
                    { id: 'matches', label: `Partite (${storeState.matches.length})` },
                    { id: 'prices', label: 'Prezzi Slot' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={tab === item.id}
                    onClick={() => setTab(item.id)}
                    className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      tab === item.id
                        ? 'bg-zinc-800 text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 rounded border border-zinc-700 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  CSV tipografia
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-1.5 rounded border border-zinc-700 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  <FileJson className="h-3.5 w-3.5" />
                  JSON
                </button>
              </div>
            </div>

            {/* Tab content */}
            <div className="flex-1 overflow-y-auto px-5 py-5">
              {tab === 'approvals' && (
                <div className="space-y-3">
                  {storeState.bookings.length === 0 ? (
                    <p className="py-10 text-center text-sm text-zinc-500">
                      Nessuna prenotazione sponsor presente.
                    </p>
                  ) : (
                    storeState.bookings.map((bk) => {
                      const match = storeState.matches.find(
                        (m) => m.id === bk.matchId,
                      );
                      const slot = SLOT_MAP[bk.slotId];
                      return (
                        <div
                          key={bk.id}
                          className="flex flex-col gap-3 rounded-md border border-zinc-800 bg-[#09090B] p-4 sm:flex-row sm:items-center"
                        >
                          <div className="flex h-14 w-24 shrink-0 items-center justify-center rounded border border-zinc-800 bg-zinc-950 p-2">
                            <img
                              src={bk.logoDataUrl}
                              alt={`Logo ${bk.brandName}`}
                              className={`max-h-full max-w-full object-contain ${
                                bk.colorMode === 'white'
                                  ? 'brightness-0 invert'
                                  : ''
                              }`}
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-white">
                                {bk.brandName}
                              </span>
                              <span aria-hidden="true" className="text-zinc-600">
                                ·
                              </span>
                              <span className="text-xs text-zinc-400">
                                {slot.shortLabel}
                              </span>
                              <span aria-hidden="true" className="text-zinc-600">
                                ·
                              </span>
                              <span className="font-mono-tabular text-xs text-zinc-400">
                                {bk.orderCode}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-zinc-400">
                              {match
                                ? `7Pumas vs ${match.opponent} (${formatMatchDateIt(match.dateIso)})`
                                : bk.matchId}{' '}
                              · {formatCurrencyEur(bk.pricePaid)} ·{' '}
                              {bk.colorMode === 'white'
                                ? 'Bianco monocromo'
                                : 'Originale'}
                            </p>
                            {bk.printNotes && (
                              <p className="mt-1 text-[11px] text-zinc-500">
                                Note: {bk.printNotes}
                              </p>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span
                              className={`text-xs font-medium ${
                                bk.approvalStatus === 'approved'
                                  ? 'text-emerald-400'
                                  : bk.approvalStatus === 'rejected'
                                    ? 'text-red-400'
                                    : 'text-amber-300'
                              }`}
                            >
                              {bk.approvalStatus === 'approved'
                                ? 'Approvato'
                                : bk.approvalStatus === 'rejected'
                                  ? 'Revocato'
                                  : 'In revisione'}
                            </span>

                            <button
                              type="button"
                              onClick={() => onSetApproval(bk.id, 'approved')}
                              title="Approva grafica"
                              className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Approva
                            </button>
                            <button
                              type="button"
                              onClick={() => onSetApproval(bk.id, 'rejected')}
                              title="Revoca e libera slot"
                              className="inline-flex items-center gap-1 rounded border border-zinc-700 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-red-500/40 hover:text-red-300"
                            >
                              Revoca
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {tab === 'matches' && (
                <div className="space-y-6">
                  {/* Add Match form */}
                  <form
                    onSubmit={handleAddMatch}
                    className="rounded-md border border-zinc-800 bg-[#09090B] p-4"
                  >
                    <h3 className="text-sm font-semibold text-white">
                      Aggiungi nuova partita
                    </h3>
                    {matchError && (
                      <p className="mt-2 text-xs text-red-400">{matchError}</p>
                    )}
                    <div className="mt-3 grid gap-3 sm:grid-cols-3">
                      <input
                        type="text"
                        value={opponent}
                        onChange={(e) => setOpponent(e.target.value)}
                        placeholder="Squadra avversaria *"
                        className="rounded border border-zinc-700 bg-[#111114] px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={round}
                        onChange={(e) => setRound(e.target.value)}
                        placeholder="Turno / Giornata"
                        className="rounded border border-zinc-700 bg-[#111114] px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={competition}
                        onChange={(e) => setCompetition(e.target.value)}
                        placeholder="Competizione"
                        className="rounded border border-zinc-700 bg-[#111114] px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                      />
                      <input
                        type="date"
                        value={dateIso}
                        onChange={(e) => setDateIso(e.target.value)}
                        className="rounded border border-zinc-700 bg-[#111114] px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                      />
                      <input
                        type="time"
                        value={time}
                        onChange={(e) => setTime(e.target.value)}
                        className="rounded border border-zinc-700 bg-[#111114] px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={venue}
                        onChange={(e) => setVenue(e.target.value)}
                        placeholder="Impianto sportivo"
                        className="rounded border border-zinc-700 bg-[#111114] px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                      />
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <label className="flex items-center gap-2 text-xs text-zinc-300">
                        <input
                          type="checkbox"
                          checked={isHome}
                          onChange={(e) => setIsHome(e.target.checked)}
                          className="accent-sky-400"
                        />
                        Partita in casa (Arena 7Pumas)
                      </label>
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 rounded-md bg-white px-4 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Aggiungi partita
                      </button>
                    </div>
                  </form>

                  {/* Matches table */}
                  <div className="divide-y divide-zinc-800/80 rounded-md border border-zinc-800 bg-[#09090B]">
                    {storeState.matches.map((m) => (
                      <div
                        key={m.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                      >
                        <div>
                          <p className="text-sm font-semibold text-white">
                            7Pumas vs {m.opponent}
                          </p>
                          <p className="mt-0.5 text-xs text-zinc-400">
                            {formatMatchDateIt(m.dateIso)} · {m.time} ·{' '}
                            {m.isHome ? 'Casa' : 'Trasferta'} · {m.competition}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteMatch(m.id)}
                          disabled={storeState.matches.length <= 1}
                          aria-label={`Elimina partita contro ${m.opponent}`}
                          className="rounded p-1.5 text-zinc-500 transition-colors hover:text-red-400 disabled:opacity-30"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'prices' && (
                <div className="space-y-2.5">
                  <p className="text-xs text-zinc-400">
                    Modifica il prezzo base per partita di ciascuno spazio. Le
                    variazioni si aggiornano immediatamente sul configuratore e
                    sul carrello.
                  </p>
                  <div className="divide-y divide-zinc-800 rounded-md border border-zinc-800 bg-[#09090B]">
                    {SLOT_DEFINITIONS.map((def) => (
                      <div
                        key={def.id}
                        className="flex items-center justify-between gap-4 px-4 py-3"
                      >
                        <div>
                          <p className="text-sm font-medium text-white">
                            {def.label}
                          </p>
                          <p className="text-xs text-zinc-500">
                            {def.sideLabel} · {def.recommendedSizeCm}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-zinc-500">€</span>
                          <input
                            type="number"
                            min={0}
                            step={10}
                            aria-label={`Prezzo base ${def.shortLabel}`}
                            value={storeState.slotPrices[def.id]}
                            onChange={(e) =>
                              onSetSlotPrice(def.id, Number(e.target.value))
                            }
                            className="w-24 rounded border border-zinc-700 bg-[#111114] px-2.5 py-1.5 text-right font-mono-tabular text-sm text-white focus:border-sky-400 focus:outline-none"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Admin footer */}
            <div className="flex items-center justify-between border-t border-zinc-800 bg-[#09090B]/70 px-5 py-3">
              <button
                type="button"
                onClick={onResetDemoData}
                className="inline-flex items-center gap-1.5 text-xs text-zinc-400 transition-colors hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Ripristina dati iniziali
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-md bg-zinc-800 px-4 py-1.5 text-xs font-medium text-white hover:bg-zinc-700"
              >
                Chiudi
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
