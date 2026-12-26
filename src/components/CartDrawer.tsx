import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Download,
  FileJson,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { SLOT_MAP } from '../data/slots';
import { KitStoreState, OrderRecord } from '../types/sponsorship';
import {
  buildBookingsCsv,
  buildPrintSummaryJson,
  calculateCartTotal,
  formatCurrencyEur,
  formatMatchDateIt,
} from '../utils/storeLogic';

interface CartDrawerProps {
  open: boolean;
  storeState: KitStoreState;
  onClose: () => void;
  onRemoveItem: (key: string) => void;
  onCheckout: (customer: {
    customerName: string;
    customerEmail: string;
    companyVat?: string;
    paymentMethod: 'stripe_card' | 'stripe_link';
  }) => { ok: boolean; order?: OrderRecord; error?: string };
}

function triggerFileDownload(filename: string, content: string, mime: string) {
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

export function CartDrawer({
  open,
  storeState,
  onClose,
  onRemoveItem,
  onCheckout,
}: CartDrawerProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [companyVat, setCompanyVat] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'stripe_card' | 'stripe_link'>(
    'stripe_card',
  );
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  if (!open) return null;

  const total = calculateCartTotal(storeState.cart);

  const handlePay = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!customerName.trim()) {
      setError('Inserisci nome e cognome o ragione sociale.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      setError('Inserisci un indirizzo email valido.');
      return;
    }

    /**
     * INTEGRAZIONE STRIPE REALE:
     * In produzione sostituire questo timeout simulato con:
     *   const res = await fetch('/api/checkout/stripe-session', { method: 'POST', body: JSON.stringify(...) });
     *   const { url } = await res.json();
     *   window.location.assign(url);
     * La conferma finale avviene solo sul webhook server Stripe `checkout.session.completed`.
     */
    setProcessing(true);
    window.setTimeout(() => {
      const outcome = onCheckout({
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        companyVat: companyVat.trim() || undefined,
        paymentMethod,
      });
      setProcessing(false);
      if (!outcome.ok || !outcome.order) {
        setError(outcome.error ?? 'Pagamento non riuscito.');
        return;
      }
      setConfirmedOrder(outcome.order);
    }, 650);
  };

  const handleDownloadCsv = () => {
    const csv = buildBookingsCsv(storeState.bookings, storeState.matches);
    triggerFileDownload(
      `7pumas-sponsorizzazioni-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      'text/csv;charset=utf-8;',
    );
  };

  const handleDownloadJson = () => {
    const json = buildPrintSummaryJson(storeState);
    triggerFileDownload(
      `7pumas-sponsorizzazioni-${new Date().toISOString().slice(0, 10)}.json`,
      json,
      'application/json;charset=utf-8;',
    );
  };

  const handleResetAndClose = () => {
    setConfirmedOrder(null);
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-label="Carrello sponsorizzazioni 7Pumas"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-zinc-800 bg-[#111114] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-white" />
            <h2 className="font-display text-2xl font-bold tracking-wide text-white">
              Carrello ({storeState.cart.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label="Chiudi carrello"
            className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Order confirmation view */}
        {confirmedOrder ? (
          <div className="flex flex-1 flex-col overflow-y-auto px-5 py-8">
            <div className="flex flex-col items-center text-center">
              <CheckCircle2 className="h-12 w-12 text-emerald-400" />
              <h3 className="mt-4 font-display text-3xl font-bold text-white">
                Prenotazione Confermata
              </h3>
              <p className="mt-2 text-sm text-zinc-400">
                Gli spazi selezionati sono ora bloccati sul completo ufficiale
                del 7Pumas e inviati alla dirigenza per l’approvazione grafica.
              </p>

              <div className="mt-5 w-full rounded-lg border border-zinc-800 bg-[#09090B] p-4">
                <p className="text-[11px] text-zinc-500">Codice prenotazione</p>
                <p className="mt-1 font-mono-tabular text-xl font-semibold tracking-wider text-sky-300">
                  {confirmedOrder.orderCode}
                </p>
                <p className="mt-2 text-xs text-zinc-400">
                  Totale simulato ·{' '}
                  <span className="font-mono-tabular font-semibold text-white">
                    {formatCurrencyEur(confirmedOrder.totalAmount)}
                  </span>
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-2 border-t border-zinc-800 pt-5">
              <p className="text-xs font-medium text-zinc-400">
                Riepilogo spazi prenotati
              </p>
              {confirmedOrder.items.map((item, idx) => (
                <div
                  key={`${item.matchId}-${item.slotId}-${idx}`}
                  className="flex items-start justify-between gap-3 rounded-md bg-[#09090B] px-3 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">
                      {item.slotLabel} · {item.brandName}
                    </p>
                    <p className="mt-0.5 text-zinc-400">{item.matchLabel}</p>
                  </div>
                  <span className="font-mono-tabular font-medium text-white">
                    {formatCurrencyEur(item.price)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-6 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="flex items-center justify-center gap-1.5 rounded-md border border-zinc-700 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
              >
                <Download className="h-3.5 w-3.5" />
                Esporta CSV
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="flex items-center justify-center gap-1.5 rounded-md border border-zinc-700 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
              >
                <FileJson className="h-3.5 w-3.5" />
                Esporta JSON
              </button>
            </div>

            <button
              type="button"
              onClick={handleResetAndClose}
              className="mt-auto w-full rounded-md bg-white px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
            >
              Torna al configuratore 3D
            </button>
          </div>
        ) : storeState.cart.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <ShoppingBag className="h-10 w-10 text-zinc-700" />
            <p className="mt-4 text-sm font-medium text-zinc-200">
              Il carrello è vuoto
            </p>
            <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-zinc-500">
              Seleziona uno o più spazi disponibili sul modello 3D del completo
              per aggiungerli qui.
            </p>
            {storeState.bookings.length > 0 && (
              <div className="mt-6 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
                >
                  <FileJson className="h-3.5 w-3.5" />
                  Export JSON
                </button>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handlePay} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
              {/* Items */}
              <div className="space-y-2.5">
                {storeState.cart.map((item) => {
                  const match = storeState.matches.find(
                    (m) => m.id === item.matchId,
                  );
                  const slot = SLOT_MAP[item.slotId];
                  return (
                    <div
                      key={item.key}
                      className="flex items-start gap-3 rounded-md border border-zinc-800 bg-[#09090B] p-3"
                    >
                      <div className="flex h-12 w-16 shrink-0 items-center justify-center rounded border border-zinc-800 bg-zinc-950 p-1">
                        <img
                          src={item.logoDataUrl}
                          alt={`Logo ${item.brandName}`}
                          className={`max-h-full max-w-full object-contain ${
                            item.colorMode === 'white'
                              ? 'brightness-0 invert'
                              : ''
                          }`}
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white">
                          {slot.shortLabel} · {item.brandName}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-zinc-400">
                          {match
                            ? `vs ${match.opponent} · ${formatMatchDateIt(match.dateIso)}`
                            : item.matchId}
                        </p>
                        <p className="mt-1 text-[11px] text-zinc-500">
                          {item.colorMode === 'white'
                            ? 'Bianco monocromo'
                            : 'Colori originali'}{' '}
                          · Scala {Math.round(item.logoScale * 100)}%
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-2">
                        <span className="font-mono-tabular text-sm font-semibold text-white">
                          {formatCurrencyEur(item.price)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.key)}
                          aria-label={`Rimuovi ${slot.shortLabel}`}
                          className="text-zinc-500 transition-colors hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Checkout customer form (Stripe-ready simulation) */}
              <div className="space-y-3 border-t border-zinc-800 pt-4">
                <h3 className="text-xs font-semibold text-zinc-300">
                  Dati fatturazione e conferma (Checkout Stripe simulato)
                </h3>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-md border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-200"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
                    <span>{error}</span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="checkout-name"
                    className="block text-xs text-zinc-400"
                  >
                    Nome e cognome / Ragione sociale *
                  </label>
                  <input
                    id="checkout-name"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Es. Rossini S.r.l."
                    className="mt-1 w-full rounded-md border border-zinc-700 bg-[#09090B] px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="checkout-email"
                    className="block text-xs text-zinc-400"
                  >
                    Email per ricevuta e file di stampa *
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="marketing@azienda.it"
                    className="mt-1 w-full rounded-md border border-zinc-700 bg-[#09090B] px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="checkout-vat"
                    className="block text-xs text-zinc-400"
                  >
                    Partita IVA / Codice Fiscale (opzionale)
                  </label>
                  <input
                    id="checkout-vat"
                    type="text"
                    value={companyVat}
                    onChange={(e) => setCompanyVat(e.target.value)}
                    placeholder="IT01234567890"
                    className="mt-1 w-full rounded-md border border-zinc-700 bg-[#09090B] px-3 py-2 font-mono-tabular text-sm text-white placeholder:text-zinc-500 focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('stripe_card')}
                    className={`flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors ${
                      paymentMethod === 'stripe_card'
                        ? 'border-sky-400 bg-zinc-900 text-white'
                        : 'border-zinc-800 text-zinc-400 hover:text-white'
                    }`}
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    Carta / Stripe
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('stripe_link')}
                    className={`flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors ${
                      paymentMethod === 'stripe_link'
                        ? 'border-sky-400 bg-zinc-900 text-white'
                        : 'border-zinc-800 text-zinc-400 hover:text-white'
                    }`}
                  >
                    Link Express
                  </button>
                </div>
              </div>
            </div>

            {/* Footer totals & Pay button */}
            <div className="border-t border-zinc-800 bg-[#09090B] px-5 py-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-400">Totale ({storeState.cart.length} slot)</span>
                <span className="font-mono-tabular text-xl font-semibold text-white">
                  {formatCurrencyEur(total)}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-zinc-500">
                Modalità dimostrativa: nessun addebito reale verrà effettuato.
              </p>
              <button
                type="submit"
                disabled={processing}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-md bg-white px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 disabled:opacity-60"
              >
                {processing
                  ? 'Elaborazione prenotazione...'
                  : `Conferma prenotazione · ${formatCurrencyEur(total)}`}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
