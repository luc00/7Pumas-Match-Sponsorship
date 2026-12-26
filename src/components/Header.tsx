import { Menu, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import { CLUB_LOGO_URL } from '../three/kitTextures';
import { formatCurrencyEur } from '../utils/storeLogic';

interface HeaderProps {
  cartCount: number;
  cartTotal: number;
  activeView: 'configurator' | 'matches' | 'admin';
  onNavigate: (view: 'configurator' | 'matches' | 'admin') => void;
  onOpenCart: () => void;
}

export function Header({
  cartCount,
  cartTotal,
  activeView,
  onNavigate,
  onOpenCart,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (view: 'configurator' | 'matches' | 'admin') => {
    setMobileMenuOpen(false);
    onNavigate(view);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/90 bg-[#09090B]">
      <div className="flex h-16 items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6">
        {/* Zone 1: Brand mark */}
        <button
          type="button"
          onClick={() => handleNav('configurator')}
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-left transition-opacity hover:opacity-85"
        >
          <img
            src={CLUB_LOGO_URL}
            alt="Logo ufficiale 7Pumas"
            referrerPolicy="no-referrer"
            className="h-9 w-9 rounded object-contain mix-blend-screen"
          />
          <span className="font-display text-2xl font-extrabold tracking-wide text-white">
            7Pumas
          </span>
        </button>

        {/* Zone 2: Clean single-line text nav links (desktop) */}
        <nav
          className="hidden items-center gap-7 md:flex"
          aria-label="Navigazione principale"
        >
          <button
            type="button"
            onClick={() => handleNav('configurator')}
            className={`whitespace-nowrap shrink-0 border-b-2 py-1 text-sm font-medium transition-colors ${
              activeView === 'configurator'
                ? 'border-white text-white'
                : 'border-transparent text-zinc-400 hover:text-white'
            }`}
          >
            Configuratore
          </button>
          <button
            type="button"
            onClick={() => handleNav('matches')}
            className={`whitespace-nowrap shrink-0 border-b-2 py-1 text-sm font-medium transition-colors ${
              activeView === 'matches'
                ? 'border-white text-white'
                : 'border-transparent text-zinc-400 hover:text-white'
            }`}
          >
            Partite
          </button>
          <button
            type="button"
            onClick={() => handleNav('admin')}
            className={`whitespace-nowrap shrink-0 border-b-2 py-1 text-sm font-medium transition-colors ${
              activeView === 'admin'
                ? 'border-sky-400 text-sky-300'
                : 'border-transparent text-zinc-400 hover:text-white'
            }`}
          >
            Dirigenza
          </button>
        </nav>

        {/* Zone 3: Single primary action button + mobile menu trigger */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenCart}
            className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md bg-white px-3.5 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 sm:px-4"
            aria-label={`Apri carrello, ${cartCount} spazi selezionati`}
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Carrello ({cartCount})</span>
            {cartTotal > 0 && (
              <span className="hidden font-mono-tabular text-zinc-700 sm:inline">
                · {formatCurrencyEur(cartTotal)}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Chiudi menu' : 'Apri menu navigazione'}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-zinc-800 text-zinc-300 transition-colors hover:bg-zinc-900 hover:text-white md:hidden"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile collapsible navigation drawer */}
      {mobileMenuOpen && (
        <nav
          className="flex flex-col border-t border-zinc-800/90 bg-[#111114] px-4 py-2 md:hidden"
          aria-label="Navigazione mobile"
        >
          {(
            [
              { id: 'configurator', label: 'Configuratore 3D' },
              { id: 'matches', label: 'Partite' },
              { id: 'admin', label: 'Area Dirigenza' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`border-b border-zinc-800/60 py-3 text-left text-sm font-medium last:border-b-0 ${
                activeView === item.id
                  ? item.id === 'admin'
                    ? 'text-sky-300'
                    : 'text-white'
                  : 'text-zinc-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      )}
    </header>
  );
}
