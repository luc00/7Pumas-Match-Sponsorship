import {
  AlertCircle,
  ArrowLeft,
  Check,
  ExternalLink,
  Lock,
  ShoppingBag,
  Trash2,
  Upload,
} from 'lucide-react';
import { ChangeEvent, useRef, useState } from 'react';
import { SAMPLE_LOGOS } from '../data/seed';
import { SLOT_MAP } from '../data/slots';
import {
  CartItem,
  LogoColorMode,
  Matchday,
  SlotId,
  SponsorBooking,
} from '../types/sponsorship';
import {
  formatCurrencyEur,
  formatMatchDateIt,
  validateLogoFile,
  validateWebsiteUrl,
} from '../utils/storeLogic';

export interface LiveDraftPreview {
  slotId: SlotId;
  brandName: string;
  logoDataUrl: string;
  colorMode: LogoColorMode;
  logoScale: number;
}

interface SlotConfiguratorProps {
  match: Matchday;
  slotId: SlotId;
  price: number;
  existingBooking?: SponsorBooking;
  existingCartItem?: CartItem;
  draft: LiveDraftPreview;
  onDraftChange: (next: LiveDraftPreview) => void;
  onBack: () => void;
  onAddToCart: (item: {
    matchId: string;
    slotId: SlotId;
    brandName: string;
    websiteUrl: string;
    logoDataUrl: string;
    logoFileName: string;
    colorMode: LogoColorMode;
    logoScale: number;
    printNotes: string;
  }) => { ok: boolean; error?: string };
  onRemoveFromCart: (key: string) => void;
  onOpenCart: () => void;
}

export function SlotConfigurator({
  match,
  slotId,
  price,
  existingBooking,
  existingCartItem,
  draft,
  onDraftChange,
  onBack,
  onAddToCart,
  onRemoveFromCart,
  onOpenCart,
}: SlotConfiguratorProps) {
  const slot = SLOT_MAP[slotId];
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [websiteUrl, setWebsiteUrl] = useState(
    existingCartItem?.websiteUrl ?? '',
  );
  const [logoFileName, setLogoFileName] = useState(
    existingCartItem?.logoFileName ?? '',
  );
  const [printNotes, setPrintNotes] = useState(
    existingCartItem?.printNotes ?? '',
  );
  const [error, setError] = useState<string | null>(null);
  const [justAdded, setJustAdded] = useState(false);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateLogoFile({
      name: file.name,
      type: file.type,
      size: file.size,
    });
    if (!validation.ok) {
      setError(validation.error);
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        setError('Impossibile leggere il file selezionato.');
        return;
      }
      setLogoFileName(file.name);
      onDraftChange({
        ...draft,
        logoDataUrl: result,
      });
    };
    reader.onerror = () => {
      setError('Errore durante il caricamento del file logo.');
    };
    reader.readAsDataURL(file);
  };

  const handleUseSampleLogo = (sample: (typeof SAMPLE_LOGOS)[number]) => {
    setError(null);
    setLogoFileName(`${sample.id}.svg`);
    onDraftChange({
      ...draft,
      brandName: draft.brandName || sample.label,
      logoDataUrl: sample.dataUrl,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!draft.brandName.trim()) {
      setError('Inserisci il nome del tuo brand.');
      return;
    }
    if (!draft.logoDataUrl) {
      setError('Carica un file logo (PNG, SVG o JPG) o scegli un esempio.');
      return;
    }
    if (websiteUrl.trim() && !validateWebsiteUrl(websiteUrl)) {
      setError(
        'Inserisci un URL sito valido (es. https://tuobrand.it) o handle @instagram.',
      );
      return;
    }

    const normalizedUrl = validateWebsiteUrl(websiteUrl) ?? '';
    const res = onAddToCart({
      matchId: match.id,
      slotId,
      brandName: draft.brandName.trim(),
      websiteUrl: normalizedUrl,
      logoDataUrl: draft.logoDataUrl,
      logoFileName: logoFileName || `${draft.brandName.trim().toLowerCase().replace(/\s+/g, '-')}.png`,
      colorMode: draft.colorMode,
      logoScale: draft.logoScale,
      printNotes: printNotes.trim(),
    });

    if (!res.ok) {
      setError(res.error ?? 'Impossibile aggiungere lo spazio al carrello.');
      return;
    }

    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1800);
  };

  // Booked slot read-only view
  if (existingBooking) {
    return (
      <div className="flex h-full flex-col">
        <div className="border-b border-zinc-800/90 px-5 pt-4 pb-4">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Torna agli spazi
          </button>
          <h2 className="mt-3 font-display text-2xl font-bold tracking-wide text-white">
            {slot.label}
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            7Pumas vs {match.opponent} · {formatMatchDateIt(match.dateIso)}
          </p>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-6">
          <div className="rounded-lg border border-zinc-800 bg-[#09090B] p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-300">
              <Lock className="h-4 w-4 text-zinc-400" />
              <span>Spazio già prenotato per questa partita</span>
            </div>

            <div className="mt-5 flex h-28 items-center justify-center rounded-md border border-zinc-800 bg-zinc-950 p-4">
              <img
                src={existingBooking.logoDataUrl}
                alt={`Logo ${existingBooking.brandName}`}
                className={`max-h-full max-w-full object-contain ${
                  existingBooking.colorMode === 'white'
                    ? 'brightness-0 invert'
                    : ''
                }`}
              />
            </div>

            <dl className="mt-5 space-y-3 text-xs">
              <div className="flex justify-between gap-2 border-b border-zinc-800/70 pb-2.5">
                <dt className="text-zinc-500">Sponsor</dt>
                <dd className="font-semibold text-white">
                  {existingBooking.brandName}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-zinc-800/70 pb-2.5">
                <dt className="text-zinc-500">Codice ordine</dt>
                <dd className="font-mono-tabular text-zinc-300">
                  {existingBooking.orderCode}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-zinc-800/70 pb-2.5">
                <dt className="text-zinc-500">Stato grafica</dt>
                <dd className="font-medium text-zinc-200">
                  {existingBooking.approvalStatus === 'approved'
                    ? 'Approvata'
                    : 'In revisione tipografia'}
                </dd>
              </div>
              {existingBooking.websiteUrl && (
                <div className="flex justify-between gap-2">
                  <dt className="text-zinc-500">Canale</dt>
                  <dd>
                    <a
                      href={existingBooking.websiteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                    >
                      Visita link
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </dd>
                </div>
              )}
            </dl>

            <p className="mt-6 text-xs leading-relaxed text-zinc-400">
              Puoi comunque prenotare questo spazio in un’altra partita usando il
              selettore gara in alto.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex h-full flex-col">
      <div className="border-b border-zinc-800/90 px-5 pt-4 pb-4">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Torna agli spazi
        </button>

        <div className="mt-3 flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold leading-tight tracking-wide text-white">
              {slot.label}
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              {slot.sideLabel} · {slot.recommendedSizeCm}
            </p>
          </div>
          <span className="shrink-0 font-mono-tabular text-xl font-semibold text-white">
            {formatCurrencyEur(price)}
          </span>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-zinc-400">
          {slot.description}
        </p>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-red-500/40 bg-red-950/40 px-3 py-2.5 text-xs text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Brand name */}
        <div>
          <label
            htmlFor="sponsor-brand-name"
            className="block text-xs font-medium text-zinc-300"
          >
            Nome brand *
          </label>
          <input
            id="sponsor-brand-name"
            type="text"
            value={draft.brandName}
            onChange={(e) => {
              setError(null);
              onDraftChange({ ...draft, brandName: e.target.value });
            }}
            placeholder="Es. Officina Milano"
            className="mt-1.5 w-full rounded-md border border-zinc-700 bg-[#09090B] px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-sky-400 focus:outline-none"
          />
        </div>

        {/* Website / Instagram */}
        <div>
          <label
            htmlFor="sponsor-website"
            className="block text-xs font-medium text-zinc-300"
          >
            Sito web o Instagram
          </label>
          <input
            id="sponsor-website"
            type="text"
            value={websiteUrl}
            onChange={(e) => {
              setError(null);
              setWebsiteUrl(e.target.value);
            }}
            placeholder="https://tuobrand.it oppure @tuobrand"
            className="mt-1.5 w-full rounded-md border border-zinc-700 bg-[#09090B] px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-sky-400 focus:outline-none"
          />
        </div>

        {/* Logo upload */}
        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="sponsor-logo-upload"
              className="text-xs font-medium text-zinc-300"
            >
              Logo (PNG, SVG, JPG · max 5 MB) *
            </label>
            <span className="font-mono-tabular text-[11px] text-zinc-500">
              {slot.recommendedPx}
            </span>
          </div>

          <input
            ref={fileInputRef}
            id="sponsor-logo-upload"
            type="file"
            accept=".png,.svg,.jpg,.jpeg,image/png,image/svg+xml,image/jpeg"
            onChange={handleFileChange}
            className="sr-only"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-1.5 flex w-full flex-col items-center justify-center rounded-md border border-dashed border-zinc-700 bg-[#09090B] px-4 py-4 text-center transition-colors hover:border-sky-400/70"
          >
            {draft.logoDataUrl ? (
              <div className="flex w-full items-center gap-3">
                <div className="flex h-12 w-20 shrink-0 items-center justify-center rounded border border-zinc-800 bg-zinc-950 p-1.5">
                  <img
                    src={draft.logoDataUrl}
                    alt="Anteprima logo caricato"
                    className={`max-h-full max-w-full object-contain ${
                      draft.colorMode === 'white' ? 'brightness-0 invert' : ''
                    }`}
                  />
                </div>
                <div className="min-w-0 flex-1 text-left">
                  <p className="truncate text-xs font-medium text-white">
                    {logoFileName || 'logo-selezionato'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-sky-400">
                    Clicca per sostituire il file
                  </p>
                </div>
              </div>
            ) : (
              <>
                <Upload className="h-5 w-5 text-zinc-400" />
                <span className="mt-1.5 text-xs font-medium text-zinc-200">
                  Carica il tuo logo
                </span>
                <span className="mt-0.5 text-[11px] text-zinc-500">
                  Anteprima immediata curva sul completo 3D
                </span>
              </>
            )}
          </button>

          {/* Quick example logos for instant live 3D try-on */}
          <div className="mt-2.5">
            <span className="text-[11px] text-zinc-500">
              Oppure prova con un logo demo:
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              {SAMPLE_LOGOS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleUseSampleLogo(sample)}
                  className="truncate rounded border border-zinc-800 bg-zinc-900/70 px-2.5 py-1.5 text-left text-[11px] font-medium text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Logo Color Mode */}
        <div>
          <span className="block text-xs font-medium text-zinc-300">
            Resa colore su tessuto nero
          </span>
          <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-md bg-[#09090B] p-1">
            {(
              [
                { id: 'original', label: 'Colori originali' },
                { id: 'white', label: 'Bianco monocromo' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onDraftChange({ ...draft, colorMode: opt.id })}
                className={`whitespace-nowrap rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  draft.colorMode === opt.id
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scale slider */}
        <div>
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="logo-scale-range" className="font-medium text-zinc-300">
              Scala logo sul 3D
            </label>
            <span className="font-mono-tabular text-zinc-400">
              {Math.round(draft.logoScale * 100)}%
            </span>
          </div>
          <input
            id="logo-scale-range"
            type="range"
            min={0.65}
            max={1.2}
            step={0.05}
            value={draft.logoScale}
            onChange={(e) =>
              onDraftChange({
                ...draft,
                logoScale: parseFloat(e.target.value),
              })
            }
            className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-zinc-800 accent-sky-400"
          />
        </div>

        {/* Print notes */}
        <div>
          <label
            htmlFor="sponsor-print-notes"
            className="block text-xs font-medium text-zinc-300"
          >
            Note per la tipografia (opzionale)
          </label>
          <textarea
            id="sponsor-print-notes"
            rows={2}
            value={printNotes}
            onChange={(e) => setPrintNotes(e.target.value)}
            placeholder="Es. mantenere margini laterali, bordo fustellato..."
            className="mt-1.5 w-full resize-none rounded-md border border-zinc-700 bg-[#09090B] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-sky-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Footer CTA */}
      <div className="space-y-2 border-t border-zinc-800/90 bg-[#09090B]/80 px-5 py-4">
        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-md bg-white px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
        >
          {justAdded ? (
            <>
              <Check className="h-4 w-4" />
              Aggiunto al carrello
            </>
          ) : (
            <>
              <ShoppingBag className="h-4 w-4" />
              {existingCartItem
                ? 'Aggiorna spazio nel carrello'
                : `Aggiungi al carrello · ${formatCurrencyEur(price)}`}
            </>
          )}
        </button>

        {existingCartItem && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenCart}
              className="flex-1 rounded-md border border-zinc-700 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
            >
              Vai al checkout
            </button>
            <button
              type="button"
              onClick={() => onRemoveFromCart(existingCartItem.key)}
              aria-label="Rimuovi spazio dal carrello"
              className="flex items-center justify-center rounded-md border border-zinc-800 p-2 text-zinc-400 transition-colors hover:border-red-500/40 hover:text-red-400"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </form>
  );
}
