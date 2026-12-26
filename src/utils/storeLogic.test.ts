import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_STORE_STATE, SAMPLE_LOGOS } from '../data/seed';
import {
  addOrUpdateCartItem,
  buildBookingsCsv,
  calculateCartTotal,
  commitCheckout,
  getEffectiveSlotPrice,
  getMatchAvailabilitySummary,
  getSlotStatus,
  setBookingApprovalStatus,
  updateBaseSlotPrice,
  validateLogoFile,
  validateWebsiteUrl,
} from './storeLogic';

test('getEffectiveSlotPrice respects per-match override and base price', () => {
  assert.equal(
    getEffectiveSlotPrice(INITIAL_STORE_STATE, 'match-01', 'petto_centrale'),
    450,
  );
  assert.equal(
    getEffectiveSlotPrice(INITIAL_STORE_STATE, 'match-03', 'petto_centrale'),
    590,
  );
});

test('getMatchAvailabilitySummary counts all slots available initially', () => {
  const summary = getMatchAvailabilitySummary(INITIAL_STORE_STATE, 'match-01');
  assert.equal(summary.total, 9);
  assert.equal(summary.booked, 0);
  assert.equal(summary.available, 9);
  assert.equal(summary.inCart, 0);
});

test('addOrUpdateCartItem rejects already booked slots and accepts free slots', () => {
  const bookedState = {
    ...INITIAL_STORE_STATE,
    bookings: [
      {
        id: 'bk-test-1',
        matchId: 'match-01',
        slotId: 'basso_retro' as const,
        brandName: 'Ferro Motors',
        websiteUrl: 'https://ferromotors.it',
        logoDataUrl: SAMPLE_LOGOS[1].dataUrl,
        logoFileName: 'ferro.svg',
        colorMode: 'original' as const,
        logoScale: 1,
        printNotes: '',
        pricePaid: 260,
        orderCode: '7P-TEST-FM01',
        approvalStatus: 'approved' as const,
        bookedAt: '2026-12-20T10:00:00.000Z',
        customerEmail: 'info@ferromotors.it',
      },
    ],
  };

  const rejected = addOrUpdateCartItem(bookedState, {
    matchId: 'match-01',
    slotId: 'basso_retro',
    brandName: 'Test Brand',
    websiteUrl: 'https://test.it',
    logoDataUrl: SAMPLE_LOGOS[0].dataUrl,
    logoFileName: 'test.svg',
    colorMode: 'white',
    logoScale: 1,
    printNotes: '',
  });
  assert.ok(rejected.error?.includes('già prenotato'));

  const accepted = addOrUpdateCartItem(INITIAL_STORE_STATE, {
    matchId: 'match-01',
    slotId: 'petto_centrale',
    brandName: 'Atelier Nord',
    websiteUrl: 'https://atelier.it',
    logoDataUrl: SAMPLE_LOGOS[3].dataUrl,
    logoFileName: 'atelier.svg',
    colorMode: 'original',
    logoScale: 1,
    printNotes: 'Stampa HD',
  });
  assert.equal(accepted.error, undefined);
  assert.equal(accepted.state.cart.length, 1);
  assert.equal(calculateCartTotal(accepted.state.cart), 450);
  assert.equal(
    getSlotStatus(accepted.state, 'match-01', 'petto_centrale'),
    'in_cart',
  );
});

test('commitCheckout moves cart items to booked state and clears cart', () => {
  const added = addOrUpdateCartItem(INITIAL_STORE_STATE, {
    matchId: 'match-01',
    slotId: 'clavicola',
    brandName: 'Nova Energy',
    websiteUrl: 'https://nova.it',
    logoDataUrl: SAMPLE_LOGOS[0].dataUrl,
    logoFileName: 'nova.svg',
    colorMode: 'white',
    logoScale: 1,
    printNotes: '',
  });

  const checkout = commitCheckout(
    added.state,
    {
      customerName: 'Marco Rossi',
      customerEmail: 'marco@nova.it',
      paymentMethod: 'stripe_card',
    },
    '7P-TEST-0001',
  );

  assert.equal(checkout.error, undefined);
  assert.equal(checkout.order?.orderCode, '7P-TEST-0001');
  assert.equal(checkout.state.cart.length, 0);
  assert.equal(
    getSlotStatus(checkout.state, 'match-01', 'clavicola'),
    'booked',
  );
});

test('revoking a booking frees the slot again', () => {
  const bookedState = {
    ...INITIAL_STORE_STATE,
    bookings: [
      {
        id: 'bk-test-revoke',
        matchId: 'match-01',
        slotId: 'basso_retro' as const,
        brandName: 'Ferro Motors',
        websiteUrl: 'https://ferromotors.it',
        logoDataUrl: SAMPLE_LOGOS[1].dataUrl,
        logoFileName: 'ferro.svg',
        colorMode: 'original' as const,
        logoScale: 1,
        printNotes: '',
        pricePaid: 260,
        orderCode: '7P-TEST-FM02',
        approvalStatus: 'pending' as const,
        bookedAt: '2026-12-20T10:00:00.000Z',
        customerEmail: 'info@ferromotors.it',
      },
    ],
  };
  const next = setBookingApprovalStatus(
    bookedState,
    'bk-test-revoke',
    'rejected',
  );
  assert.equal(getSlotStatus(next, 'match-01', 'basso_retro'), 'available');
});

test('updateBaseSlotPrice updates non-overridden cart item prices', () => {
  const added = addOrUpdateCartItem(INITIAL_STORE_STATE, {
    matchId: 'match-01',
    slotId: 'clavicola',
    brandName: 'Krono',
    websiteUrl: '',
    logoDataUrl: SAMPLE_LOGOS[2].dataUrl,
    logoFileName: 'krono.svg',
    colorMode: 'original',
    logoScale: 1,
    printNotes: '',
  });
  const repriced = updateBaseSlotPrice(added.state, 'clavicola', 220);
  assert.equal(repriced.cart[0].price, 220);
});

test('validateLogoFile rejects unsupported formats and oversized files', () => {
  assert.equal(
    validateLogoFile({ name: 'logo.png', type: 'image/png', size: 1024 }).ok,
    true,
  );
  assert.equal(
    validateLogoFile({ name: 'brochure.pdf', type: 'application/pdf', size: 1024 }).ok,
    false,
  );
  assert.equal(
    validateLogoFile({
      name: 'huge.png',
      type: 'image/png',
      size: 6 * 1024 * 1024,
    }).ok,
    false,
  );
});

test('validateWebsiteUrl normalizes instagram handles and bare domains', () => {
  assert.equal(
    validateWebsiteUrl('@7pumas'),
    'https://instagram.com/7pumas',
  );
  assert.equal(validateWebsiteUrl('7pumas.it'), 'https://7pumas.it');
  assert.equal(validateWebsiteUrl('https://7pumas.it'), 'https://7pumas.it');
  assert.equal(validateWebsiteUrl(''), null);
});

test('buildBookingsCsv escapes commas and outputs expected Italian headers', () => {
  const bookings = [
    {
      id: 'bk-csv-1',
      matchId: 'match-01',
      slotId: 'petto_centrale' as const,
      brandName: 'Brand, Srl',
      websiteUrl: 'https://brand.it',
      logoDataUrl: SAMPLE_LOGOS[0].dataUrl,
      logoFileName: 'brand.svg',
      colorMode: 'white' as const,
      logoScale: 1,
      printNotes: 'Nota, prova',
      pricePaid: 450,
      orderCode: '7P-CSV-0001',
      approvalStatus: 'approved' as const,
      bookedAt: '2026-12-20T10:00:00.000Z',
      customerEmail: 'info@brand.it',
    },
  ];
  const csv = buildBookingsCsv(bookings, INITIAL_STORE_STATE.matches);
  const lines = csv.split('\n');
  assert.ok(lines[0].includes('Codice Ordine'));
  assert.ok(lines[0].includes('Stato Approvazione'));
  assert.ok(lines[1].includes('"Brand, Srl"'));
  assert.equal(lines.length, bookings.length + 1);
});
