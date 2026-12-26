import { KitStoreState, Matchday, SponsorBooking } from '../types/sponsorship';
import { DEFAULT_SLOT_PRICES } from './slots';

function makeSvgDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const SAMPLE_LOGOS = [
  {
    id: 'nova_energy',
    label: 'Nova Energy',
    dataUrl: makeSvgDataUrl(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 120" width="360" height="120">
        <polygon points="32,20 76,20 56,56 88,56 26,104 42,66 14,66" fill="#38BDF8"/>
        <text x="104" y="66" font-family="Arial Black, Helvetica, sans-serif" font-size="44" font-weight="900" letter-spacing="2" fill="#FFFFFF">NOVA</text>
        <text x="106" y="96" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="700" letter-spacing="7" fill="#A1A1AA">ENERGY</text>
      </svg>`,
    ),
  },
  {
    id: 'ferro_motors',
    label: 'Ferro Motors',
    dataUrl: makeSvgDataUrl(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 120" width="360" height="120">
        <rect x="14" y="24" width="68" height="72" rx="6" fill="none" stroke="#F59E0B" stroke-width="8"/>
        <path d="M32 76 L32 42 L64 42 M32 58 L56 58" stroke="#FFFFFF" stroke-width="8" stroke-linecap="square" fill="none"/>
        <text x="100" y="64" font-family="Arial Black, Helvetica, sans-serif" font-size="42" font-weight="900" letter-spacing="3" fill="#FFFFFF">FERRO</text>
        <text x="102" y="94" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="700" letter-spacing="6" fill="#F59E0B">MOTORS</text>
      </svg>`,
    ),
  },
  {
    id: 'krono_lab',
    label: 'Krono Lab',
    dataUrl: makeSvgDataUrl(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 120" width="360" height="120">
        <circle cx="52" cy="60" r="34" fill="none" stroke="#FFFFFF" stroke-width="7"/>
        <polyline points="52,38 52,60 68,70" fill="none" stroke="#10B981" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
        <text x="106" y="68" font-family="Arial Black, Helvetica, sans-serif" font-size="40" font-weight="900" letter-spacing="2" fill="#FFFFFF">KRONO</text>
        <text x="108" y="96" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="700" letter-spacing="8" fill="#10B981">FIT LAB</text>
      </svg>`,
    ),
  },
  {
    id: 'atelier_roma',
    label: 'Atelier Nord',
    dataUrl: makeSvgDataUrl(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 120" width="360" height="120">
        <path d="M22 92 L50 26 L78 92 M34 72 L66 72" fill="none" stroke="#FFFFFF" stroke-width="8" stroke-linecap="square"/>
        <text x="98" y="64" font-family="Georgia, serif" font-size="40" font-weight="700" letter-spacing="4" fill="#FFFFFF">ATELIER</text>
        <line x1="98" y1="76" x2="328" y2="76" stroke="#A1A1AA" stroke-width="2"/>
        <text x="98" y="98" font-family="Arial, Helvetica, sans-serif" font-size="18" font-weight="600" letter-spacing="9" fill="#D4D4D8">NORD</text>
      </svg>`,
    ),
  },
];

export const SEED_MATCHES: Matchday[] = [
  {
    id: 'match-01',
    round: 'Giornata 14',
    opponent: 'Atletico Navigli',
    dateIso: '2027-01-10',
    time: '20:45',
    venue: 'Arena 7Pumas, Milano',
    isHome: true,
    competition: 'Campionato Elite',
  },
  {
    id: 'match-02',
    round: 'Giornata 15',
    opponent: 'Real Brera',
    dateIso: '2027-01-17',
    time: '18:30',
    venue: 'Centro Sportivo Porta Nuova',
    isHome: false,
    competition: 'Campionato Elite',
  },
  {
    id: 'match-03',
    round: 'Quarti di Coppa',
    opponent: 'Sporting Baggio',
    dateIso: '2027-01-24',
    time: '21:00',
    venue: 'Arena 7Pumas, Milano',
    isHome: true,
    competition: 'Coppa Lombardia',
    priceOverrides: {
      petto_centrale: 590,
      basso_retro: 320,
    },
  },
  {
    id: 'match-04',
    round: 'Giornata 16',
    opponent: 'Virtus Lambrate',
    dateIso: '2027-02-01',
    time: '20:30',
    venue: 'Stadio Lambro Park',
    isHome: false,
    competition: 'Campionato Elite',
  },
];

export const SEED_BOOKINGS: SponsorBooking[] = [];

export const INITIAL_STORE_STATE: KitStoreState = {
  version: 1,
  matches: SEED_MATCHES,
  slotPrices: { ...DEFAULT_SLOT_PRICES },
  bookings: SEED_BOOKINGS,
  cart: [],
  orders: [],
  previewPlayerName: 'PUMAS',
  previewPlayerNumber: '7',
};
