/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { X } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { StorefrontView } from './components/StorefrontView';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { TrackingOrdersView } from './components/TrackingOrdersView';
import { AccountProfileView } from './components/AccountProfileView';
import { LiveSupportChat } from './components/LiveSupportChat';
import { AdminDashboardView } from './components/AdminDashboardView';
import { IndecopiBookEmblem, LibroReclamacionesView } from './components/LibroReclamacionesView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';

const AppShell: React.FC = () => {
  const { activeSection, setActiveSection, toasts, dismissToast, darkMode, toggleDarkMode } = useApp();

  const handleOpenReclamaciones = () => {
    setActiveSection('reclamaciones');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#171513] dark:bg-[#11100E] dark:text-[#F4F1EC] transition-colors duration-200">
      <Header />

      <main className="flex-1">
        {activeSection === 'catalogo' && <StorefrontView />}
        {activeSection === 'seguimiento' && <TrackingOrdersView />}
        {activeSection === 'cuenta' && <AccountProfileView />}
        {activeSection === 'soporte' && <LiveSupportChat />}
        {activeSection === 'reclamaciones' && <LibroReclamacionesView />}
        {activeSection === 'admin' && <AdminDashboardView />}
      </main>

      <footer className="border-t border-[#E6DFD5] dark:border-[#26221E] bg-[#F5F1EB] dark:bg-[#141210] mt-16">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div>
            <p className="font-display text-xl font-semibold tracking-[0.12em] text-[#171513] dark:text-[#F4F1EC]">
              AROMI DI LUSSO
            </p>
            <p className="mt-1 text-xs text-[#665E56] dark:text-[#A9A29A]">
              Alta perfumería alternativa · RUC 10255778523 · Urb.Alborada Sta Rosa I Etapa, mz B lt 37 - SMP
            </p>
            <p className="mt-0.5 text-[11px] text-[#787067] dark:text-[#8E877F]">
              Lima, Perú · Precios en Soles (PEN · S/)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[#5C554E] dark:text-[#A9A29A]">
            <button onClick={() => setActiveSection('catalogo')} className="hover:text-[#171513] dark:hover:text-white cursor-pointer">
              Catálogo
            </button>
            <button onClick={() => setActiveSection('seguimiento')} className="hover:text-[#171513] dark:hover:text-white cursor-pointer">
              Rastrear Pedido
            </button>
            <button onClick={() => setActiveSection('soporte')} className="hover:text-[#171513] dark:hover:text-white cursor-pointer">
              Soporte en Vivo
            </button>
            <button onClick={toggleDarkMode} className="hover:text-[#171513] dark:hover:text-white cursor-pointer">
              {darkMode ? 'Tema Claro' : 'Tema Oscuro'}
            </button>
            <PWAInstallButton />

            {/* Enlace directo visible al Libro de Reclamaciones (Indecopi Perú — sin requerir sesión) */}
            <button
              type="button"
              onClick={handleOpenReclamaciones}
              className="inline-flex items-center gap-2.5 px-3.5 py-2 border border-[#0B3B75]/40 dark:border-[#C5A065]/60 bg-white dark:bg-[#1C1916] hover:border-[#0B3B75] dark:hover:border-[#C5A065] transition-colors cursor-pointer group"
              aria-label="Abrir Libro de Reclamaciones Virtual"
            >
              <IndecopiBookEmblem className="w-11 h-8 shrink-0" />
              <span className="text-left leading-tight">
                <span className="block text-[11px] font-bold tracking-wide text-[#0B3B75] dark:text-[#E6C992] group-hover:underline">
                  Libro de Reclamaciones
                </span>
                <span className="block text-[10px] text-[#665E56] dark:text-[#A9A29A]">
                  Virtual · Indecopi Perú
                </span>
              </span>
            </button>
          </div>
        </div>
      </footer>

      <ProductDetailModal />
      <CartCheckoutDrawer />
      <OfflineIndicator />

      {/* Live Push / Action Toast Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)]"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="bg-[#171513] dark:bg-[#221F1B] text-[#FAF8F5] border border-[#322D28] px-4 py-3.5 shadow-lg flex items-start justify-between gap-3"
            >
              <div>
                <p className="text-xs font-semibold text-[#C5A065]">{toast.title}</p>
                <p className="mt-0.5 text-xs text-[#E3DCD2] leading-relaxed">{toast.body}</p>
              </div>
              <button
                onClick={() => dismissToast(toast.id)}
                aria-label="Cerrar notificación"
                className="text-[#A9A29A] hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
