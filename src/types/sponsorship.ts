export type SlotId =
  | 'petto_centrale'
  | 'clavicola'
  | 'manica_sx'
  | 'manica_dx'
  | 'alto_retro'
  | 'basso_retro'
  | 'pantaloncino_fronte_dx'
  | 'pantaloncino_fronte_sx'
  | 'pantaloncino_retro';

export type SlotZone = 'maglia' | 'pantaloncino';

export type LogoColorMode = 'original' | 'white';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export type CameraPreset =
  | 'full'
  | 'front'
  | 'back'
  | 'left'
  | 'right'
  | 'shorts';

export interface SlotDefinition {
  id: SlotId;
  label: string;
  shortLabel: string;
  zone: SlotZone;
  sideLabel: string;
  recommendedSizeCm: string;
  recommendedPx: string;
  defaultPrice: number;
  description: string;
  cameraPreset: CameraPreset;
  /** Aspect ratio (width / height) of the printable decal patch on the 3D kit */
  aspectRatio: number;
}

export interface SponsorBooking {
  id: string;
  matchId: string;
  slotId: SlotId;
  brandName: string;
  websiteUrl: string;
  logoDataUrl: string;
  logoFileName: string;
  colorMode: LogoColorMode;
  logoScale: number; // 0.65 to 1.25
  printNotes: string;
  pricePaid: number;
  orderCode: string;
  approvalStatus: ApprovalStatus;
  bookedAt: string;
  customerEmail?: string;
}

export interface Matchday {
  id: string;
  round: string;
  opponent: string;
  dateIso: string; // YYYY-MM-DD
  time: string; // HH:mm
  venue: string;
  isHome: boolean;
  competition: string;
  /** Optional per-match price overrides keyed by SlotId */
  priceOverrides?: Partial<Record<SlotId, number>>;
}

export interface CartItem {
  key: string; // `${matchId}__${slotId}`
  matchId: string;
  slotId: SlotId;
  brandName: string;
  websiteUrl: string;
  logoDataUrl: string;
  logoFileName: string;
  colorMode: LogoColorMode;
  logoScale: number;
  printNotes: string;
  price: number;
}

export interface OrderRecord {
  orderCode: string;
  createdAt: string;
  customerName: string;
  customerEmail: string;
  companyVat?: string;
  paymentMethod: 'stripe_card' | 'stripe_link';
  totalAmount: number;
  items: Array<{
    matchId: string;
    matchLabel: string;
    slotId: SlotId;
    slotLabel: string;
    brandName: string;
    price: number;
  }>;
}

export interface KitStoreState {
  version: number;
  matches: Matchday[];
  slotPrices: Record<SlotId, number>;
  bookings: SponsorBooking[];
  cart: CartItem[];
  orders: OrderRecord[];
  previewPlayerName: string;
  previewPlayerNumber: string;
}

export type SlotStatus = 'available' | 'in_cart' | 'booked';
