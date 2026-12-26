import { ArrowUpRight, Check, Lock, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { SLOT_DEFINITIONS } from '../data/slots';
import { KitStoreState, SlotId, SlotZone } from '../types/sponsorship';
import {
  formatCurrencyEur,
  getBookingForSlot,
  getCartItemForSlot,
  getEffectiveSlotPrice,
  getSlotStatus,
} from '../utils/storeLogic';

interface SlotListPanelProps {
  matchId: string;
  storeState: KitStoreState;
  selectedSlotId: SlotId | null;
  onSelectSlot: (slotId: SlotId) => void;
  onChangeIdentity: (name: string, number: string) => void;
}

export function SlotListPanel({
  matchId,
  storeState,
  selectedSlotId,
  onSelectSlot,
  onChangeIdentity,
}: SlotListPanelProps) {
  const [zoneFilter, setZoneFilter] = useState<'all' | SlotZone>('all');

  const filtered = SLOT_DEFINITIONS.filter(
    (s) => zoneFilter === 'all' || s.zone === zoneFilter,
  );

  return (
    <div className="flex h-full flex-col">
      {/* Header & Zone filter tabs */}
      <div className="border-b border-zinc-800/90 px-5 pt-5 pb-4">
        <h2 className="font-display text-2xl font-bold tracking-wide text-white">
          Spazi Sponsor
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-zinc-400">
          Seleziona uno slot direttamente sul modello 3D oppure dall’elenco qui
          sotto per configurare il tuo logo.
        </p>

        <div
          className="mt-4 flex items-center gap-1 rounded-md bg-[#09090B] p-1"
          role="tablist"
          aria-label="Filtra spazi per zona completo"
        >
          {(
            [
              { id: 'all', label: 'Tutti (9)' },
              { id: 'maglia', label: 'Maglia (6)' },
              { id: 'pantaloncino', label: 'Shorts (3)' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={zoneFilter === tab.id}
              onClick={() => setZoneFilter(tab.id)}
              className={`flex-1 whitespace-nowrap rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                zoneFilter === tab.id
                  ? 'bg-zinc-800 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Slot List */}
      <div className="flex-1 divide-y divide-zinc-800/70 overflow-y-auto px-2 py-1">
        {filtered.map((slot) => {
          const status = getSlotStatus(storeState, matchId, slot.id);
          const booking = getBookingForSlot(storeState, matchId, slot.id);
          const cartItem = getCartItemForSlot(storeState, matchId, slot.id);
          const price = getEffectiveSlotPrice(storeState, matchId, slot.id);
          const isSelected = selectedSlotId === slot.id;

          return (
            <button
              key={slot.id}
              type="button"
              onClick={() => onSelectSlot(slot.id)}
              className={`group flex w-full items-start justify-between gap-3 rounded-md px-3 py-3.5 text-left transition-colors ${
                isSelected
                  ? 'bg-zinc-800/90'
                  : 'hover:bg-zinc-900/90'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-semibold text-white">
                    {slot.label}
                  </span>
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-400">
                  <span>{slot.sideLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    {slot.recommendedSizeCm}
                  </span>
                </div>

                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium">
                  {status === 'available' && (
                    <span className="text-sky-400">Disponibile</span>
                  )}
                  {status === 'in_cart' && (
                    <span className="inline-flex items-center gap-1 text-amber-300">
                      <ShoppingBag className="h-3 w-3" />
                      In carrello · {cartItem?.brandName}
                    </span>
                  )}
                  {status === 'booked' && (
                    <span className="inline-flex items-center gap-1 text-zinc-400">
                      <Lock className="h-3 w-3" />
                      Prenotato · {booking?.brandName}
                      {booking?.approvalStatus === 'approved' && (
                        <Check className="h-3 w-3 text-emerald-400" />
                      )}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <span className="font-mono-tabular text-sm font-semibold text-white">
                  {formatCurrencyEur(price)}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-zinc-600 transition-colors group-hover:text-sky-400" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Official kit indicator */}
      <div className="border-t border-zinc-800/90 bg-[#09090B]/70 px-5 py-3">
        <p className="text-[11px] text-zinc-400">
          Completo ufficiale 7Pumas · Modello 3D fedele al kit gara
        </p>
      </div>
    </div>
  );
}
