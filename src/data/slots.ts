import { SlotDefinition, SlotId } from '../types/sponsorship';

export const SLOT_DEFINITIONS: SlotDefinition[] = [
  {
    id: 'petto_centrale',
    label: 'Petto Centrale (Main Sponsor)',
    shortLabel: 'Petto Centrale',
    zone: 'maglia',
    sideLabel: 'Fronte Maglia',
    recommendedSizeCm: '24 × 10 cm',
    recommendedPx: '2400 × 1000 px',
    defaultPrice: 450,
    description:
      'Massima visibilità televisiva, fotografica e social al centro del petto sopra il pattern geometrico del puma.',
    cameraPreset: 'front',
    aspectRatio: 2.35,
  },
  {
    id: 'clavicola',
    label: 'Clavicola / Petto Alto',
    shortLabel: 'Clavicola',
    zone: 'maglia',
    sideLabel: 'Fronte Maglia',
    recommendedSizeCm: '9 × 4,5 cm',
    recommendedPx: '1200 × 600 px',
    defaultPrice: 180,
    description:
      'Spazio alto sinistro speculare allo stemma 7Pumas, ideale per inquadrature ravvicinate e interviste.',
    cameraPreset: 'front',
    aspectRatio: 2.0,
  },
  {
    id: 'manica_sx',
    label: 'Manica Sinistra',
    shortLabel: 'Manica SX',
    zone: 'maglia',
    sideLabel: 'Lato Sinistro',
    recommendedSizeCm: '8 × 5 cm',
    recommendedPx: '1000 × 625 px',
    defaultPrice: 140,
    description:
      'Applicazione laterale sulla manica sinistra ad alto impatto nelle foto in azione e nei contrasti.',
    cameraPreset: 'left',
    aspectRatio: 1.6,
  },
  {
    id: 'manica_dx',
    label: 'Manica Destra',
    shortLabel: 'Manica DX',
    zone: 'maglia',
    sideLabel: 'Lato Destro',
    recommendedSizeCm: '8 × 5 cm',
    recommendedPx: '1000 × 625 px',
    defaultPrice: 140,
    description:
      'Spazio speculare sulla manica destra, perfetto per co-sponsor o brand partner locali.',
    cameraPreset: 'right',
    aspectRatio: 1.6,
  },
  {
    id: 'alto_retro',
    label: 'Alto Retro (sotto colletto)',
    shortLabel: 'Alto Retro',
    zone: 'maglia',
    sideLabel: 'Retro Maglia',
    recommendedSizeCm: '12 × 4,5 cm',
    recommendedPx: '1400 × 525 px',
    defaultPrice: 160,
    description:
      'Fascia superiore posteriore sopra il nome giocatore, visibile nelle riprese da dietro e negli highlight.',
    cameraPreset: 'back',
    aspectRatio: 2.6,
  },
  {
    id: 'basso_retro',
    label: 'Basso Retro (sotto numero)',
    shortLabel: 'Basso Retro',
    zone: 'maglia',
    sideLabel: 'Retro Maglia',
    recommendedSizeCm: '24 × 8 cm',
    recommendedPx: '2400 × 800 px',
    defaultPrice: 260,
    description:
      'Ampia area orizzontale sotto il numero gara, secondo spazio più grande dell’intera divisa.',
    cameraPreset: 'back',
    aspectRatio: 2.8,
  },
  {
    id: 'pantaloncino_fronte_dx',
    label: 'Pantaloncino Fronte DX',
    shortLabel: 'Short Fronte DX',
    zone: 'pantaloncino',
    sideLabel: 'Fronte Shorts',
    recommendedSizeCm: '9 × 5 cm',
    recommendedPx: '1100 × 610 px',
    defaultPrice: 120,
    description:
      'Cosciale destro anteriore sopra il bordo inferiore, abbinato allo stemma del club sul lato opposto.',
    cameraPreset: 'shorts',
    aspectRatio: 1.8,
  },
  {
    id: 'pantaloncino_fronte_sx',
    label: 'Pantaloncino Fronte SX',
    shortLabel: 'Short Fronte SX',
    zone: 'pantaloncino',
    sideLabel: 'Fronte Shorts',
    recommendedSizeCm: '9 × 5 cm',
    recommendedPx: '1100 × 610 px',
    defaultPrice: 120,
    description:
      'Cosciale sinistro anteriore sopra il numero pantaloncino, alta leggibilità in campo aperto.',
    cameraPreset: 'shorts',
    aspectRatio: 1.8,
  },
  {
    id: 'pantaloncino_retro',
    label: 'Pantaloncino Retro',
    shortLabel: 'Short Retro',
    zone: 'pantaloncino',
    sideLabel: 'Retro Shorts',
    recommendedSizeCm: '16 × 6 cm',
    recommendedPx: '1800 × 675 px',
    defaultPrice: 150,
    description:
      'Posizione posteriore centrale lungo il bacino dei pantaloncini, ideale per brand dinamici.',
    cameraPreset: 'back',
    aspectRatio: 2.5,
  },
];

export const SLOT_MAP: Record<SlotId, SlotDefinition> = SLOT_DEFINITIONS.reduce(
  (acc, slot) => {
    acc[slot.id] = slot;
    return acc;
  },
  {} as Record<SlotId, SlotDefinition>,
);

export const DEFAULT_SLOT_PRICES: Record<SlotId, number> =
  SLOT_DEFINITIONS.reduce(
    (acc, slot) => {
      acc[slot.id] = slot.defaultPrice;
      return acc;
    },
    {} as Record<SlotId, number>,
  );
