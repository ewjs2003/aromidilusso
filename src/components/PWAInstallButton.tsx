import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        onClick={install}
        className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[#D8CEC0] dark:border-[#342F2A] text-[#171513] dark:text-[#F4F1EC] hover:border-[#9C7640] dark:hover:border-[#C5A065] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        Instalar App
      </button>
    );
  }

  return (
    <>
      <button
        onClick={() => setShowGuide(true)}
        className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[#D8CEC0] dark:border-[#342F2A] text-[#171513] dark:text-[#F4F1EC] hover:border-[#9C7640] dark:hover:border-[#C5A065] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Smartphone className="w-3.5 h-3.5" />
        {isIOS ? 'Instalar en iOS' : 'App Móvil (iOS / Android)'}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-modal-title"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#191714] border border-[#E6DFD5] dark:border-[#2C2824] p-6">
            <div className="flex items-start justify-between gap-4">
              <h3 id="pwa-modal-title" className="font-display text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
                Instalar AROMI DI LUSSO
              </h3>
              <button
                onClick={() => setShowGuide(false)}
                aria-label="Cerrar"
                className="p-1.5 text-[#5C554E] hover:text-[#171513] dark:text-[#A9A29A] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-3 text-sm text-[#5C554E] dark:text-[#A9A29A] leading-relaxed">
              Accede al catálogo sin navegador, recibe alertas de ofertas y sigue tus envíos desde la pantalla de inicio en iOS y Android:
            </p>
            <div className="mt-5 space-y-3 text-sm text-[#171513] dark:text-[#F4F1EC]">
              <div className="p-3 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#E6DFD5] dark:border-[#2C2824]">
                <p className="font-semibold">iPhone / iPad (Safari)</p>
                <p className="mt-1 text-xs text-[#5C554E] dark:text-[#A9A29A]">
                  1. Pulsa el botón <strong>Compartir</strong> en la barra inferior.<br />
                  2. Selecciona <strong>Añadir a pantalla de inicio</strong> y confirma.
                </p>
              </div>
              <div className="p-3 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#E6DFD5] dark:border-[#2C2824]">
                <p className="font-semibold">Android (Chrome)</p>
                <p className="mt-1 text-xs text-[#5C554E] dark:text-[#A9A29A]">
                  1. Abre el menú de tres puntos en la esquina superior derecha.<br />
                  2. Pulsa <strong>Instalar aplicación</strong> o <strong>Añadir a pantalla principal</strong>.
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full py-2.5 text-sm font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] hover:opacity-90 transition-opacity cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};
