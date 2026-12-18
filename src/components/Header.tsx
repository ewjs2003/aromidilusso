import React, { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AppSection } from '../types';
import { formatPen, getCartItemUnitPrice } from '../utils/commerce';

export const Header: React.FC = () => {
  const { activeSection, setActiveSection, isAdmin, cart, setCartOpen } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + getCartItemUnitPrice(item) * item.quantity, 0);

  const navItems: { id: AppSection; label: string }[] = [
    { id: 'catalogo', label: 'Catálogo' },
    { id: 'seguimiento', label: 'Envíos' },
    { id: 'cuenta', label: 'Mi Cuenta' },
    { id: 'soporte', label: 'Soporte' },
    ...(isAdmin ? [{ id: 'admin' as AppSection, label: 'Admin' }] : []),
  ];

  const handleNavigate = (section: AppSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8F5]/95 dark:bg-[#11100E]/95 backdrop-blur-md border-b border-[#E6DFD5] dark:border-[#26221E]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-6">
        {/* Zone 1: Left medium golden emblem + brand wordmark */}
        <button
          onClick={() => handleNavigate('catalogo')}
          aria-label="AROMI DI LUSSO — Ir al inicio"
          className="inline-flex items-center gap-3.5 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#9C7640] group"
        >
          <span className="rounded-full overflow-hidden w-14 h-14 sm:w-16 sm:h-16 border border-[#C5A065]/80 bg-[#141210] shrink-0 shadow-xs group-hover:scale-[1.03] transition-transform">
            <img
              src="/assets/aistudio/Emblema_dorado_de_Aromi_di_Lusso_34497b52.png"
              alt="Emblema dorado AROMI DI LUSSO"
              className="w-full h-full object-cover"
            />
          </span>
          <span className="font-display text-xl sm:text-2xl font-semibold tracking-[0.12em] text-[#171513] dark:text-[#F4F1EC] whitespace-nowrap">
            AROMI DI LUSSO
          </span>
        </button>

        {/* Zone 2: Concise single-line nav links */}
        <nav aria-label="Navegación principal" className="hidden lg:flex items-center gap-6">
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavigate(item.id)}
                className={`inline-flex items-center gap-1.5 text-sm font-medium py-1 border-b transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-[#171513] dark:text-[#F4F1EC] border-[#9C7640] dark:border-[#C5A065]'
                    : 'text-[#665E56] dark:text-[#A9A29A] border-transparent hover:text-[#171513] dark:hover:text-[#F4F1EC]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary CTA action (+ mobile drawer toggle on <lg) */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => setCartOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span className="tabular-nums">
              {itemCount > 0 ? `Bolsa (${itemCount}) · ${formatPen(cartSubtotal)}` : 'Bolsa (0)'}
            </span>
          </button>

          <button
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
            className="lg:hidden p-2 text-[#171513] dark:text-[#F4F1EC] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Navegación móvil"
          className="lg:hidden border-t border-[#E6DFD5] dark:border-[#26221E] bg-[#FAF8F5] dark:bg-[#11100E] px-4 py-3 flex flex-col gap-1"
        >
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavigate(item.id)}
                className={`inline-flex items-center gap-2 text-left px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#EFE9DF] dark:bg-[#221F1B] text-[#171513] dark:text-[#F4F1EC]'
                    : 'text-[#665E56] dark:text-[#A9A29A]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
};
