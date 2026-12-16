// Registro del service worker que hace a VPO Digital instalable y rápida al reabrir.
// Ver public/sw.js: solo guarda la cáscara de la app, nunca datos de pacientes.

const isNativeShell = (): boolean => {
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return !!cap?.isNativePlatform?.();
};

export function registerServiceWorker(): void {
  if (import.meta.env.DEV) return;
  if (!('serviceWorker' in navigator) || isNativeShell()) return;

  window.addEventListener('load', async () => {
    try {
      // Versiones viejas de la app dejaron service workers con otro archivo; se quitan.
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        regs
          .filter((r) => {
            const url = (r.active || r.waiting || r.installing)?.scriptURL || '';
            return !new URL(url, location.href).pathname.endsWith('/sw.js');
          })
          .map((r) => r.unregister()),
      );
      // Al llegar un despliegue nuevo, el service worker nuevo toma el control y
      // la página se recarga una vez para mostrar la versión nueva.
      const hadController = !!navigator.serviceWorker.controller;
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || reloaded) return;
        reloaded = true;
        window.location.reload();
      });
      const reg = await navigator.serviceWorker.register(`/sw.js?v=${encodeURIComponent(__BUILD_ID__)}`, { scope: '/' });
      // Busca versión nueva cada vez que la app vuelve a primer plano.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => undefined);
      });
    } catch (err) {
      console.warn('[pwa] no se pudo registrar el service worker', err);
    }
  });
}

/** true si la app ya corre instalada (pantalla de inicio). */
export function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches === true ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function isIOS(): boolean {
  const ua = navigator.userAgent;
  const iPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return /iPhone|iPad|iPod/i.test(ua) || iPadOS;
}
