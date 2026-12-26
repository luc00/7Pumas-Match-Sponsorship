import { useCallback, useEffect, useState } from 'react';
import { INITIAL_STORE_STATE } from '../data/seed';
import {
  ApprovalStatus,
  CartItem,
  KitStoreState,
  Matchday,
  OrderRecord,
  SlotId,
} from '../types/sponsorship';
import {
  addOrUpdateCartItem,
  commitCheckout,
  deleteMatch,
  removeCartItem,
  setBookingApprovalStatus,
  updateBaseSlotPrice,
  upsertMatch,
} from '../utils/storeLogic';

const STORAGE_KEY = '7pumas_match_sponsorship_v2';

/**
 * INTEGRAZIONE DATABASE REALE (Supabase / Firebase):
 * Per passare da localStorage a un backend reale:
 * 1. Sostituire loadPersistedState() con una fetch verso /api/matches e /api/bookings
 *    (oppure query Supabase/Firestore con listener real-time per evitare doppie prenotazioni).
 * 2. Spostare l'upload dei file logo (PNG/SVG/JPG) su Supabase Storage / Firebase Storage
 *    e salvare solo l'URL pubblico firmato in SponsorBooking.logoDataUrl.
 * 3. Spostare commitCheckout() dietro un endpoint server (/api/checkout/stripe-session)
 *    che crea la Stripe Checkout Session e aggiorna la tabella bookings solo alla ricezione
 *    del webhook `checkout.session.completed` verificato con STRIPE_WEBHOOK_SECRET.
 */
function loadPersistedState(): KitStoreState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STORE_STATE;
    const parsed = JSON.parse(raw) as Partial<KitStoreState>;
    if (!parsed || parsed.version !== INITIAL_STORE_STATE.version) {
      return INITIAL_STORE_STATE;
    }
    return {
      ...INITIAL_STORE_STATE,
      ...parsed,
      slotPrices: {
        ...INITIAL_STORE_STATE.slotPrices,
        ...(parsed.slotPrices ?? {}),
      },
      matches:
        Array.isArray(parsed.matches) && parsed.matches.length > 0
          ? parsed.matches
          : INITIAL_STORE_STATE.matches,
      bookings: Array.isArray(parsed.bookings)
        ? parsed.bookings
        : INITIAL_STORE_STATE.bookings,
      cart: Array.isArray(parsed.cart) ? parsed.cart : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
    };
  } catch {
    return INITIAL_STORE_STATE;
  }
}

export function useSponsorshipStore() {
  const [state, setState] = useState<KitStoreState>(loadPersistedState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Gestione fallback se quota localStorage esaurita con loghi di grandi dimensioni
    }
  }, [state]);

  const addToCart = useCallback(
    (draft: Omit<CartItem, 'key' | 'price'>): { ok: boolean; error?: string } => {
      let resultError: string | undefined;
      setState((prev) => {
        const res = addOrUpdateCartItem(prev, draft);
        if (res.error) {
          resultError = res.error;
          return prev;
        }
        return res.state;
      });
      return resultError ? { ok: false, error: resultError } : { ok: true };
    },
    [],
  );

  const removeFromCart = useCallback((key: string) => {
    setState((prev) => removeCartItem(prev, key));
  }, []);

  const clearCart = useCallback(() => {
    setState((prev) => ({ ...prev, cart: [] }));
  }, []);

  const checkout = useCallback(
    (customer: {
      customerName: string;
      customerEmail: string;
      companyVat?: string;
      paymentMethod: 'stripe_card' | 'stripe_link';
    }): { ok: boolean; order?: OrderRecord; error?: string } => {
      let outcome: { ok: boolean; order?: OrderRecord; error?: string } = {
        ok: false,
      };
      setState((prev) => {
        const res = commitCheckout(prev, customer);
        if (res.error || !res.order) {
          outcome = { ok: false, error: res.error ?? 'Errore checkout.' };
          return prev;
        }
        outcome = { ok: true, order: res.order };
        return res.state;
      });
      return outcome;
    },
    [],
  );

  const setApproval = useCallback(
    (bookingId: string, status: ApprovalStatus) => {
      setState((prev) => setBookingApprovalStatus(prev, bookingId, status));
    },
    [],
  );

  const saveMatch = useCallback((match: Matchday) => {
    setState((prev) => upsertMatch(prev, match));
  }, []);

  const removeMatch = useCallback((matchId: string) => {
    setState((prev) => deleteMatch(prev, matchId));
  }, []);

  const setSlotPrice = useCallback((slotId: SlotId, price: number) => {
    setState((prev) => updateBaseSlotPrice(prev, slotId, price));
  }, []);

  const setKitPreviewIdentity = useCallback(
    (name: string, number: string) => {
      setState((prev) => ({
        ...prev,
        previewPlayerName: name.slice(0, 12).toUpperCase(),
        previewPlayerNumber: number.replace(/[^0-9]/g, '').slice(0, 2) || '7',
      }));
    },
    [],
  );

  const resetDemoData = useCallback(() => {
    setState(INITIAL_STORE_STATE);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  return {
    state,
    addToCart,
    removeFromCart,
    clearCart,
    checkout,
    setApproval,
    saveMatch,
    removeMatch,
    setSlotPrice,
    setKitPreviewIdentity,
    resetDemoData,
  };
}
