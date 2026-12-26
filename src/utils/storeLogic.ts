import { SLOT_DEFINITIONS, SLOT_MAP } from '../data/slots';
import {
  ApprovalStatus,
  CartItem,
  KitStoreState,
  Matchday,
  OrderRecord,
  SlotId,
  SlotStatus,
  SponsorBooking,
} from '../types/sponsorship';

export const MAX_LOGO_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_LOGO_TYPES = [
  'image/png',
  'image/svg+xml',
  'image/jpeg',
  'image/jpg',
];

export function makeCartKey(matchId: string, slotId: SlotId): string {
  return `${matchId}__${slotId}`;
}

export function getEffectiveSlotPrice(
  state: Pick<KitStoreState, 'matches' | 'slotPrices'>,
  matchId: string,
  slotId: SlotId,
): number {
  const match = state.matches.find((m) => m.id === matchId);
  const override = match?.priceOverrides?.[slotId];
  if (typeof override === 'number' && Number.isFinite(override) && override >= 0) {
    return override;
  }
  const base = state.slotPrices[slotId];
  if (typeof base === 'number' && Number.isFinite(base) && base >= 0) {
    return base;
  }
  return SLOT_MAP[slotId].defaultPrice;
}

export function getBookingForSlot(
  state: Pick<KitStoreState, 'bookings'>,
  matchId: string,
  slotId: SlotId,
): SponsorBooking | undefined {
  return state.bookings.find(
    (b) =>
      b.matchId === matchId &&
      b.slotId === slotId &&
      b.approvalStatus !== 'rejected',
  );
}

export function getCartItemForSlot(
  state: Pick<KitStoreState, 'cart'>,
  matchId: string,
  slotId: SlotId,
): CartItem | undefined {
  const key = makeCartKey(matchId, slotId);
  return state.cart.find((item) => item.key === key);
}

export function getSlotStatus(
  state: Pick<KitStoreState, 'bookings' | 'cart'>,
  matchId: string,
  slotId: SlotId,
): SlotStatus {
  if (getBookingForSlot(state, matchId, slotId)) return 'booked';
  if (getCartItemForSlot(state, matchId, slotId)) return 'in_cart';
  return 'available';
}

export function getMatchAvailabilitySummary(
  state: Pick<KitStoreState, 'bookings' | 'cart'>,
  matchId: string,
): { available: number; booked: number; inCart: number; total: number } {
  let available = 0;
  let booked = 0;
  let inCart = 0;
  for (const def of SLOT_DEFINITIONS) {
    const status = getSlotStatus(state, matchId, def.id);
    if (status === 'available') available += 1;
    else if (status === 'booked') booked += 1;
    else inCart += 1;
  }
  return { available, booked, inCart, total: SLOT_DEFINITIONS.length };
}

export function calculateCartTotal(cart: CartItem[]): number {
  return cart.reduce((sum, item) => sum + item.price, 0);
}

export function validateLogoFile(file: {
  type: string;
  name: string;
  size: number;
}): { ok: true } | { ok: false; error: string } {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const validExt = ['png', 'svg', 'jpg', 'jpeg'].includes(ext);
  const validMime = ALLOWED_LOGO_TYPES.includes(file.type.toLowerCase());

  if (!validMime && !validExt) {
    return {
      ok: false,
      error:
        'Formato file non valido. Carica un logo in formato PNG, SVG o JPG.',
    };
  }
  if (file.size <= 0) {
    return {
      ok: false,
      error: 'Il file selezionato sembra vuoto.',
    };
  }
  if (file.size > MAX_LOGO_BYTES) {
    return {
      ok: false,
      error: 'Il file supera il limite massimo di 5 MB.',
    };
  }
  return { ok: true };
}

export function validateWebsiteUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^@[a-z0-9._-]+$/i.test(trimmed)) {
    return `https://instagram.com/${trimmed.slice(1)}`;
  }
  if (trimmed.includes('.') && !trimmed.includes(' ')) {
    return `https://${trimmed}`;
  }
  return null;
}

export function formatCurrencyEur(amount: number): string {
  return new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatMatchDateIt(dateIso: string): string {
  const parts = dateIso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateIso;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return new Intl.DateTimeFormat('it-IT', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(date);
}

export function generateOrderCode(seed?: number): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const rng =
    typeof seed === 'number'
      ? Math.abs(Math.floor(seed * 46656))
      : Math.floor(Math.random() * 46656);
  const suffix = rng.toString(36).toUpperCase().padStart(4, '0').slice(-4);
  return `7P-${yy}${mm}-${suffix}`;
}

export function addOrUpdateCartItem(
  state: KitStoreState,
  draft: Omit<CartItem, 'key' | 'price'>,
): { state: KitStoreState; error?: string } {
  const existingBooking = getBookingForSlot(state, draft.matchId, draft.slotId);
  if (existingBooking) {
    return {
      state,
      error: `Lo spazio "${SLOT_MAP[draft.slotId].shortLabel}" risulta già prenotato da ${existingBooking.brandName} per questa partita.`,
    };
  }
  if (!draft.brandName.trim()) {
    return {
      state,
      error: 'Inserisci il nome del brand sponsor prima di continuare.',
    };
  }
  if (!draft.logoDataUrl) {
    return {
      state,
      error: 'Carica il logo del tuo brand (PNG, SVG o JPG) o scegli un esempio.',
    };
  }

  const key = makeCartKey(draft.matchId, draft.slotId);
  const price = getEffectiveSlotPrice(state, draft.matchId, draft.slotId);
  const nextItem: CartItem = {
    ...draft,
    brandName: draft.brandName.trim(),
    key,
    price,
  };

  const existsIdx = state.cart.findIndex((i) => i.key === key);
  const nextCart =
    existsIdx >= 0
      ? state.cart.map((item, idx) => (idx === existsIdx ? nextItem : item))
      : [...state.cart, nextItem];

  return {
    state: {
      ...state,
      cart: nextCart,
    },
  };
}

export function removeCartItem(
  state: KitStoreState,
  key: string,
): KitStoreState {
  return {
    ...state,
    cart: state.cart.filter((item) => item.key !== key),
  };
}

export function commitCheckout(
  state: KitStoreState,
  customer: {
    customerName: string;
    customerEmail: string;
    companyVat?: string;
    paymentMethod: 'stripe_card' | 'stripe_link';
  },
  orderCode = generateOrderCode(),
): { state: KitStoreState; order?: OrderRecord; error?: string } {
  if (state.cart.length === 0) {
    return { state, error: 'Il carrello è vuoto.' };
  }
  if (!customer.customerName.trim()) {
    return { state, error: 'Inserisci il nome e cognome o ragione sociale.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.customerEmail.trim())) {
    return { state, error: 'Inserisci un indirizzo email valido.' };
  }

  // Verify no slot was booked concurrently
  for (const item of state.cart) {
    const booked = getBookingForSlot(state, item.matchId, item.slotId);
    if (booked) {
      return {
        state,
        error: `Slot "${SLOT_MAP[item.slotId].shortLabel}" già prenotato nel frattempo da ${booked.brandName}.`,
      };
    }
  }

  const nowIso = new Date().toISOString();
  const newBookings: SponsorBooking[] = state.cart.map((item, idx) => ({
    id: `bk-${Date.now()}-${idx}`,
    matchId: item.matchId,
    slotId: item.slotId,
    brandName: item.brandName,
    websiteUrl: item.websiteUrl,
    logoDataUrl: item.logoDataUrl,
    logoFileName: item.logoFileName,
    colorMode: item.colorMode,
    logoScale: item.logoScale,
    printNotes: item.printNotes,
    pricePaid: item.price,
    orderCode,
    approvalStatus: 'pending',
    bookedAt: nowIso,
    customerEmail: customer.customerEmail.trim(),
  }));

  const order: OrderRecord = {
    orderCode,
    createdAt: nowIso,
    customerName: customer.customerName.trim(),
    customerEmail: customer.customerEmail.trim(),
    companyVat: customer.companyVat?.trim() || undefined,
    paymentMethod: customer.paymentMethod,
    totalAmount: calculateCartTotal(state.cart),
    items: state.cart.map((item) => {
      const m = state.matches.find((match) => match.id === item.matchId);
      return {
        matchId: item.matchId,
        matchLabel: m ? `7Pumas vs ${m.opponent} (${formatMatchDateIt(m.dateIso)})` : item.matchId,
        slotId: item.slotId,
        slotLabel: SLOT_MAP[item.slotId].shortLabel,
        brandName: item.brandName,
        price: item.price,
      };
    }),
  };

  return {
    order,
    state: {
      ...state,
      bookings: [...newBookings, ...state.bookings],
      orders: [order, ...state.orders],
      cart: [],
    },
  };
}

export function setBookingApprovalStatus(
  state: KitStoreState,
  bookingId: string,
  approvalStatus: ApprovalStatus,
): KitStoreState {
  return {
    ...state,
    bookings: state.bookings.map((b) =>
      b.id === bookingId ? { ...b, approvalStatus } : b,
    ),
  };
}

export function upsertMatch(
  state: KitStoreState,
  match: Matchday,
): KitStoreState {
  const idx = state.matches.findIndex((m) => m.id === match.id);
  const nextMatches =
    idx >= 0
      ? state.matches.map((m, i) => (i === idx ? match : m))
      : [...state.matches, match];
  nextMatches.sort((a, b) => a.dateIso.localeCompare(b.dateIso));
  return { ...state, matches: nextMatches };
}

export function deleteMatch(
  state: KitStoreState,
  matchId: string,
): KitStoreState {
  return {
    ...state,
    matches: state.matches.filter((m) => m.id !== matchId),
    cart: state.cart.filter((c) => c.matchId !== matchId),
  };
}

export function updateBaseSlotPrice(
  state: KitStoreState,
  slotId: SlotId,
  price: number,
): KitStoreState {
  const safePrice = Math.max(0, Math.round(price));
  return {
    ...state,
    slotPrices: {
      ...state.slotPrices,
      [slotId]: safePrice,
    },
    cart: state.cart.map((item) => {
      if (item.slotId !== slotId) return item;
      const m = state.matches.find((match) => match.id === item.matchId);
      const override = m?.priceOverrides?.[slotId];
      return {
        ...item,
        price: typeof override === 'number' ? override : safePrice,
      };
    }),
  };
}

export function buildBookingsCsv(
  bookings: SponsorBooking[],
  matches: Matchday[],
): string {
  const headers = [
    'Codice Ordine',
    'Partita',
    'Data',
    'Slot',
    'Dimensione Stampa',
    'Brand',
    'URL / Instagram',
    'Colore Logo',
    'Scala',
    'Prezzo EUR',
    'Stato Approvazione',
    'File Logo',
    'Note Tipografia',
    'Email Cliente',
  ];

  const escapeCell = (value: string | number | undefined) => {
    const str = String(value ?? '');
    if (/[",\n;]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = bookings.map((b) => {
    const match = matches.find((m) => m.id === b.matchId);
    const slot = SLOT_MAP[b.slotId];
    return [
      b.orderCode,
      match ? `7Pumas vs ${match.opponent}` : b.matchId,
      match?.dateIso ?? '',
      slot.shortLabel,
      slot.recommendedSizeCm,
      b.brandName,
      b.websiteUrl,
      b.colorMode === 'white' ? 'Bianco monocromo' : 'Originale',
      `${Math.round(b.logoScale * 100)}%`,
      b.pricePaid,
      b.approvalStatus === 'approved'
        ? 'Approvato'
        : b.approvalStatus === 'rejected'
          ? 'Revocato'
          : 'In revisione',
      b.logoFileName,
      b.printNotes,
      b.customerEmail ?? '',
    ]
      .map(escapeCell)
      .join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

export function buildPrintSummaryJson(state: KitStoreState, matchId?: string): string {
  const bookings = matchId
    ? state.bookings.filter((b) => b.matchId === matchId)
    : state.bookings;
  return JSON.stringify(
    {
      club: '7Pumas',
      exportedAt: new Date().toISOString(),
      filterMatchId: matchId ?? 'ALL',
      totalBookings: bookings.length,
      items: bookings.map((b) => {
        const match = state.matches.find((m) => m.id === b.matchId);
        const slot = SLOT_MAP[b.slotId];
        return {
          orderCode: b.orderCode,
          match: match ? `7Pumas vs ${match.opponent}` : b.matchId,
          date: match?.dateIso,
          slotId: b.slotId,
          slotLabel: slot.label,
          recommendedSizeCm: slot.recommendedSizeCm,
          recommendedPx: slot.recommendedPx,
          brandName: b.brandName,
          websiteUrl: b.websiteUrl,
          logoFileName: b.logoFileName,
          colorMode: b.colorMode,
          logoScale: b.logoScale,
          printNotes: b.printNotes,
          approvalStatus: b.approvalStatus,
          pricePaidEur: b.pricePaid,
        };
      }),
    },
    null,
    2,
  );
}
