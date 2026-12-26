import { useEffect, useMemo, useState } from 'react';
import { AdminModal } from './components/AdminModal';
import { CartDrawer } from './components/CartDrawer';
import { Header } from './components/Header';
import { MatchesOverview } from './components/MatchesOverview';
import { MatchSelector } from './components/MatchSelector';
import {
  LiveDraftPreview,
  SlotConfigurator,
} from './components/SlotConfigurator';
import { SlotListPanel } from './components/SlotListPanel';
import { ActiveSlotVisual, Viewer3D } from './components/Viewer3D';
import { SLOT_DEFINITIONS, SLOT_MAP } from './data/slots';
import { useSponsorshipStore } from './hooks/useSponsorshipStore';
import { CameraPreset, SlotId } from './types/sponsorship';
import {
  calculateCartTotal,
  getBookingForSlot,
  getCartItemForSlot,
  getEffectiveSlotPrice,
  getSlotStatus,
} from './utils/storeLogic';

export default function App() {
  const {
    state,
    addToCart,
    removeFromCart,
    checkout,
    setApproval,
    saveMatch,
    removeMatch,
    setSlotPrice,
    setKitPreviewIdentity,
    resetDemoData,
  } = useSponsorshipStore();

  const [selectedMatchId, setSelectedMatchId] = useState<string>(
    state.matches[0]?.id ?? 'match-01',
  );
  const [selectedSlotId, setSelectedSlotId] = useState<SlotId | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('full');
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [activeView, setActiveView] = useState<'configurator' | 'matches'>(
    'configurator',
  );
  const [cartOpen, setCartOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Live uncommitted configurator draft so uploaded logos preview immediately on 3D
  const [liveDraft, setLiveDraft] = useState<LiveDraftPreview>({
    slotId: 'petto_centrale',
    brandName: '',
    logoDataUrl: '',
    colorMode: 'original',
    logoScale: 1.0,
  });

  // Ensure selectedMatchId remains valid if admin deletes a match
  useEffect(() => {
    if (!state.matches.some((m) => m.id === selectedMatchId)) {
      setSelectedMatchId(state.matches[0]?.id ?? '');
    }
  }, [state.matches, selectedMatchId]);

  const activeMatch =
    state.matches.find((m) => m.id === selectedMatchId) ?? state.matches[0];

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  };

  const handleSelectSlot = (slotId: SlotId) => {
    setSelectedSlotId(slotId);
    const preset = SLOT_MAP[slotId].cameraPreset;
    setCameraPreset(preset);
    setCameraTrigger((n) => n + 1);

    const cartItem = activeMatch
      ? getCartItemForSlot(state, activeMatch.id, slotId)
      : undefined;

    setLiveDraft({
      slotId,
      brandName: cartItem?.brandName ?? '',
      logoDataUrl: cartItem?.logoDataUrl ?? '',
      colorMode: cartItem?.colorMode ?? 'original',
      logoScale: cartItem?.logoScale ?? 1.0,
    });
  };

  const handlePresetChange = (preset: CameraPreset) => {
    setCameraPreset(preset);
    setCameraTrigger((n) => n + 1);
  };

  const handleNavigate = (view: 'configurator' | 'matches' | 'admin') => {
    if (view === 'admin') {
      setAdminOpen(true);
      return;
    }
    setActiveView(view);
  };

  // Compute live 3D visual state for each of the 9 slots
  const slotVisuals = useMemo(() => {
    const map = {} as Record<SlotId, ActiveSlotVisual>;
    for (const def of SLOT_DEFINITIONS) {
      const matchId = activeMatch?.id ?? '';
      const status = getSlotStatus(state, matchId, def.id);
      const booking = getBookingForSlot(state, matchId, def.id);
      const cartItem = getCartItemForSlot(state, matchId, def.id);

      const isDraftingThis =
        selectedSlotId === def.id &&
        status !== 'booked' &&
        liveDraft.slotId === def.id &&
        Boolean(liveDraft.logoDataUrl);

      if (booking) {
        map[def.id] = {
          status: 'booked',
          brandName: booking.brandName,
          logoDataUrl: booking.logoDataUrl,
          colorMode: booking.colorMode,
          logoScale: booking.logoScale,
        };
      } else if (isDraftingThis) {
        map[def.id] = {
          status,
          brandName: liveDraft.brandName || cartItem?.brandName,
          logoDataUrl: liveDraft.logoDataUrl,
          colorMode: liveDraft.colorMode,
          logoScale: liveDraft.logoScale,
        };
      } else if (cartItem) {
        map[def.id] = {
          status: 'in_cart',
          brandName: cartItem.brandName,
          logoDataUrl: cartItem.logoDataUrl,
          colorMode: cartItem.colorMode,
          logoScale: cartItem.logoScale,
        };
      } else {
        map[def.id] = { status: 'available' };
      }
    }
    return map;
  }, [activeMatch?.id, liveDraft, selectedSlotId, state]);

  const cartTotal = useMemo(() => calculateCartTotal(state.cart), [state.cart]);

  const selectedBooking =
    activeMatch && selectedSlotId
      ? getBookingForSlot(state, activeMatch.id, selectedSlotId)
      : undefined;

  const selectedCartItem =
    activeMatch && selectedSlotId
      ? getCartItemForSlot(state, activeMatch.id, selectedSlotId)
      : undefined;

  const selectedPrice =
    activeMatch && selectedSlotId
      ? getEffectiveSlotPrice(state, activeMatch.id, selectedSlotId)
      : 0;

  return (
    <div className="flex min-h-screen flex-col bg-[#09090B] text-white lg:h-screen lg:overflow-hidden">
      <Header
        cartCount={state.cart.length}
        cartTotal={cartTotal}
        activeView={adminOpen ? 'admin' : activeView}
        onNavigate={handleNavigate}
        onOpenCart={() => setCartOpen(true)}
      />

      {activeView === 'matches' ? (
        <div className="flex-1 overflow-y-auto">
          <MatchesOverview
            storeState={state}
            onSelectMatchAndOpen={(matchId) => {
              setSelectedMatchId(matchId);
              setSelectedSlotId(null);
              setActiveView('configurator');
            }}
          />
        </div>
      ) : (
        <div className="flex flex-1 flex-col lg:min-h-0">
          {/* Matchday Switcher bar */}
          <MatchSelector
            matches={state.matches}
            selectedMatchId={activeMatch?.id ?? ''}
            storeState={state}
            onSelectMatch={(matchId) => {
              setSelectedMatchId(matchId);
              if (selectedSlotId) {
                const nextCart = getCartItemForSlot(state, matchId, selectedSlotId);
                setLiveDraft({
                  slotId: selectedSlotId,
                  brandName: nextCart?.brandName ?? '',
                  logoDataUrl: nextCart?.logoDataUrl ?? '',
                  colorMode: nextCart?.colorMode ?? 'original',
                  logoScale: nextCart?.logoScale ?? 1.0,
                });
              }
            }}
          />

          {/* Main 2-column workspace: Unobstructed 3D Viewport + Side Panel */}
          <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
            {/* 3D Interactive Kit Viewer */}
            <section
              className="relative h-[54vh] min-h-[380px] w-full shrink-0 lg:h-full lg:flex-1"
              aria-label="Anteprima 3D del completo da gioco 7Pumas"
            >
              <Viewer3D
                slotVisuals={slotVisuals}
                selectedSlotId={selectedSlotId}
                cameraPreset={cameraPreset}
                cameraTrigger={cameraTrigger}
                previewPlayerName={state.previewPlayerName}
                previewPlayerNumber={state.previewPlayerNumber}
                onSelectSlot={handleSelectSlot}
                onPresetChange={handlePresetChange}
              />
            </section>

            {/* Right Sidebar: Slot Map / Live Configurator */}
            <aside className="w-full border-t border-zinc-800/90 bg-[#111114] lg:h-full lg:w-[390px] lg:shrink-0 lg:border-t-0 lg:border-l xl:w-[420px]">
              {selectedSlotId && activeMatch ? (
                <SlotConfigurator
                  key={`${activeMatch.id}-${selectedSlotId}`}
                  match={activeMatch}
                  slotId={selectedSlotId}
                  price={selectedPrice}
                  existingBooking={selectedBooking}
                  existingCartItem={selectedCartItem}
                  draft={liveDraft}
                  onDraftChange={setLiveDraft}
                  onBack={() => {
                    setSelectedSlotId(null);
                    setLiveDraft((prev) => ({
                      ...prev,
                      brandName: '',
                      logoDataUrl: '',
                    }));
                  }}
                  onAddToCart={(item) => {
                    const res = addToCart(item);
                    if (res.ok) {
                      showToast(
                        `${SLOT_MAP[item.slotId].shortLabel} aggiunto al carrello.`,
                      );
                    }
                    return res;
                  }}
                  onRemoveFromCart={(key) => {
                    removeFromCart(key);
                    showToast('Spazio rimosso dal carrello.');
                  }}
                  onOpenCart={() => setCartOpen(true)}
                />
              ) : (
                <SlotListPanel
                  matchId={activeMatch?.id ?? ''}
                  storeState={state}
                  selectedSlotId={selectedSlotId}
                  onSelectSlot={handleSelectSlot}
                  onChangeIdentity={setKitPreviewIdentity}
                />
              )}
            </aside>
          </div>
        </div>
      )}

      <CartDrawer
        open={cartOpen}
        storeState={state}
        onClose={() => setCartOpen(false)}
        onRemoveItem={(key) => {
          removeFromCart(key);
          showToast('Spazio rimosso dal carrello.');
        }}
        onCheckout={checkout}
      />

      <AdminModal
        open={adminOpen}
        storeState={state}
        onClose={() => setAdminOpen(false)}
        onSaveMatch={(m) => {
          saveMatch(m);
          showToast(`Partita vs ${m.opponent} salvata.`);
        }}
        onDeleteMatch={(id) => {
          removeMatch(id);
          showToast('Partita rimossa dal calendario.');
        }}
        onSetSlotPrice={(slotId, price) => setSlotPrice(slotId, price)}
        onSetApproval={(bookingId, status) => {
          setApproval(bookingId, status);
          showToast(
            status === 'approved'
              ? 'Grafica sponsor approvata.'
              : 'Prenotazione revocata e spazio liberato.',
          );
        }}
        onResetDemoData={() => {
          resetDemoData();
          setSelectedSlotId(null);
          showToast('Dati dimostrativi ripristinati.');
        }}
      />

      {/* Subtle transient feedback toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-5 z-50 rounded-md border border-zinc-700 bg-[#111114] px-4 py-2.5 text-xs font-medium text-white shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
