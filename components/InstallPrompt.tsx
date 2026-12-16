import React, { useEffect, useState } from 'react';
import { Download, Share, SquarePlus, X } from 'lucide-react';
import { isIOS, isStandalone } from '../utils/pwa';

// Aviso para instalar VPO Digital como app en el teléfono.
// - Android/Chrome: botón "Instalar" con el diálogo nativo del navegador.
// - iPhone/iPad: pasos de "Agregar a pantalla de inicio" (iOS no tiene botón).
// No aparece si la app ya está instalada ni durante 14 días después de cerrarlo.

const DISMISS_KEY = 'pwa_install_dismissed_at';
const DISMISS_DAYS = 14;
const SHOW_DELAY_MS = 3500;

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type Mode = 'hidden' | 'android' | 'android-menu' | 'ios';

const recentlyDismissed = (): boolean => {
  const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
  return at > 0 && Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000;
};

const isTouchPhoneOrTablet = (): boolean =>
  window.matchMedia?.('(pointer: coarse)')?.matches ?? false;

// Navegadores dentro de otras apps (WhatsApp, Instagram, Facebook) no pueden instalar.
const isInAppBrowser = (): boolean => /FBAN|FBAV|Instagram|Line\/|WhatsApp/i.test(navigator.userAgent);

export const InstallPrompt: React.FC = () => {
  const [mode, setMode] = useState<Mode>('hidden');
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [showSteps, setShowSteps] = useState(false);

  useEffect(() => {
    if (isStandalone() || recentlyDismissed() || !isTouchPhoneOrTablet()) return;

    let gotPrompt = false;
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      gotPrompt = true;
      setDeferred(e as BeforeInstallPromptEvent);
      setMode('android');
    };
    const onInstalled = () => {
      setMode('hidden');
      setDeferred(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    const timer = window.setTimeout(() => {
      if (gotPrompt) return;
      if (isIOS()) setMode('ios');
      else if (/Android/i.test(navigator.userAgent)) setMode('android-menu');
    }, SHOW_DELAY_MS);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
      window.clearTimeout(timer);
    };
  }, []);

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setMode('hidden');
    setShowSteps(false);
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setDeferred(null);
    if (outcome === 'accepted') setMode('hidden');
    else dismiss();
  };

  if (mode === 'hidden') return null;

  const inApp = isInAppBrowser();

  return (
    <div
      className="fixed inset-x-3 z-[60] no-print lg:max-w-md lg:left-auto lg:right-6 animate-clinical-enter"
      style={{ bottom: 'calc(4.75rem + env(safe-area-inset-bottom))' }}
      role="dialog"
      aria-label="Instalar VPO Digital"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 p-4">
        <div className="flex items-start gap-3">
          <img src="/icons/icon-192.png" alt="" className="w-11 h-11 rounded-xl border border-slate-100 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-[15px] font-black text-slate-800 leading-tight">Instala VPO Digital</p>
            <p className="text-[13px] text-slate-500 leading-snug mt-0.5">
              Ábrela desde tu pantalla de inicio, a pantalla completa, para valorar en la cama del paciente.
            </p>
          </div>
          <button
            onClick={dismiss}
            className="-m-2 p-2 text-slate-400 hover:text-slate-600 shrink-0"
            aria-label="Ahora no"
          >
            <X size={20} />
          </button>
        </div>

        {mode === 'android' && (
          <div className="mt-3 flex gap-2">
            <button
              onClick={install}
              className="flex-1 min-h-[44px] bg-clinical-navy text-white rounded-xl font-black text-sm flex items-center justify-center gap-2 active:scale-[0.98]"
            >
              <Download size={18} /> Instalar
            </button>
            <button onClick={dismiss} className="min-h-[44px] px-4 rounded-xl font-bold text-sm text-slate-500 bg-slate-100">
              Ahora no
            </button>
          </div>
        )}

        {mode === 'android-menu' && (
          <p className="mt-3 text-[13px] text-slate-600 leading-snug bg-slate-50 rounded-xl p-3">
            Abre el menú <b>⋮</b> del navegador y toca <b>Instalar app</b> o <b>Agregar a la pantalla principal</b>.
          </p>
        )}

        {mode === 'ios' && !showSteps && (
          <button
            onClick={() => setShowSteps(true)}
            className="mt-3 w-full min-h-[44px] bg-clinical-navy text-white rounded-xl font-black text-sm flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            <Share size={18} /> Cómo instalarla
          </button>
        )}

        {mode === 'ios' && showSteps && (
          <ol className="mt-3 space-y-2 text-[14px] text-slate-700">
            {inApp && (
              <li className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-[13px] text-amber-800">
                Estás dentro de otra app. Primero abre este enlace en <b>Safari</b>.
              </li>
            )}
            <li className="flex items-center gap-3 bg-slate-50 rounded-xl p-3">
              <span className="w-6 h-6 rounded-full bg-clinical-navy text-white text-xs font-black flex items-center justify-center shrink-0">1</span>
              <span>
                Toca <Share size={16} className="inline -mt-1 text-blue-600" /> <b>Compartir</b> (en Safari está abajo; en
                Chrome, junto a la dirección).
              </span>
            </li>
            <li className="flex items-center gap-3 bg-slate-50 rounded-xl p-3">
              <span className="w-6 h-6 rounded-full bg-clinical-navy text-white text-xs font-black flex items-center justify-center shrink-0">2</span>
              <span>
                Baja y elige <SquarePlus size={16} className="inline -mt-1" /> <b>Agregar a pantalla de inicio</b>.
              </span>
            </li>
            <li className="flex items-center gap-3 bg-slate-50 rounded-xl p-3">
              <span className="w-6 h-6 rounded-full bg-clinical-navy text-white text-xs font-black flex items-center justify-center shrink-0">3</span>
              <span>
                Toca <b>Agregar</b>. Listo: VPO Digital queda junto a tus apps.
              </span>
            </li>
          </ol>
        )}
      </div>
    </div>
  );
};

export default InstallPrompt;
