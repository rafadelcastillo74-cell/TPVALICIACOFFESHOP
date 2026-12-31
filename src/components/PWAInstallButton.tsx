import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        title="Instalar Comandero en el dispositivo"
        className={`inline-flex items-center justify-center gap-1.5 font-semibold text-white bg-[#9F2B2B] hover:bg-[#832222] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'h-8 px-2.5 text-[11px]' : 'min-h-[44px] px-4 text-sm w-full'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Instalar</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          title="Añadir a pantalla de inicio"
          className={`inline-flex items-center justify-center gap-1.5 font-semibold text-[#9F2B2B] bg-[#9F2B2B]/8 hover:bg-[#9F2B2B]/14 border border-[#9F2B2B]/25 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'h-8 px-2.5 text-[11px]' : 'min-h-[44px] px-4 text-sm w-full'
          }`}
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>Instalar</span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
            onClick={() => setShowGuide(false)}
          >
            <div
              className="bg-white w-full max-w-xs rounded-2xl border border-[#E5E0D8] p-5 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <img
                    src="./apple-touch-icon.png"
                    alt="Icono Comandero"
                    className="w-12 h-12 rounded-xl border border-[#E5E0D8] shrink-0"
                  />
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#1C1917] leading-tight">
                      Instalar Comandero
                    </h3>
                    <p className="text-xs text-[#78716C]">iPhone y iPad</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Cerrar"
                  className="p-1 text-[#78716C] hover:text-[#1C1917] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-sm text-[#57534E] space-y-2 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="font-bold text-[#1C1917]">1.</span>
                  <span>
                    Pulsa el botón <Share className="w-3.5 h-3.5 inline mx-0.5 -mt-0.5" /> <strong>Compartir</strong> en la barra del navegador.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-[#1C1917]">2.</span>
                  <span>
                    Selecciona <strong>Añadir a pantalla de inicio</strong>.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full min-h-[42px] bg-[#1C1917] text-white text-sm font-semibold rounded-xl cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
