// Enlace de regalo: https://vpo.mx/?regalo=<token>
// Al abrirlo se guarda el token (sobrevive al inicio de sesión con Google) y se
// quita de la barra de direcciones. Cuando hay sesión, App lo canjea una vez.

const KEY = 'vpo_regalo_pendiente';

export type GiftResult =
  | { ok: true; until: string; days: number }
  | { ok: false; reason: 'sin_sesion' | 'invalido' | 'otra_cuenta' | 'ya_usado' | 'caducado' | 'error'; until?: string };

/** Lee ?regalo= de la URL una sola vez, lo guarda y limpia la dirección. */
export function captureGiftToken(): void {
  try {
    const url = new URL(window.location.href);
    const token = url.searchParams.get('regalo');
    if (!token) return;
    localStorage.setItem(KEY, token);
    url.searchParams.delete('regalo');
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
  } catch {
    /* sin acceso a localStorage: el enlace simplemente no se guarda */
  }
}

export function hasPendingGift(): boolean {
  try { return !!localStorage.getItem(KEY); } catch { return false; }
}

export async function redeemPendingGift(supabase: any): Promise<GiftResult | null> {
  let token: string | null = null;
  try { token = localStorage.getItem(KEY); } catch { return null; }
  if (!token || !supabase) return null;

  // Se quita antes de llamar para que dos cargas seguidas no lo canjeen dos veces.
  try { localStorage.removeItem(KEY); } catch { /* nada */ }
  const keep = () => { try { localStorage.setItem(KEY, token as string); } catch { /* nada */ } };

  const { data, error } = await supabase.rpc('redeem_gift_link', { p_token: token });
  if (error) { keep(); return { ok: false, reason: 'error' }; }

  const result = data as GiftResult;

  if (result.ok === false && result.reason === 'sin_sesion') keep();
  return result;
}

const fecha = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

export function giftMessage(r: GiftResult): string {
  if (r.ok === true) return `Listo: tienes VPOs ilimitadas hasta el ${fecha(r.until)}.`;
  const fallo = r as Extract<GiftResult, { ok: false }>;
  switch (fallo.reason) {
    case 'otra_cuenta': return 'Este enlace de regalo es para otra cuenta. Entra con el correo al que te llegó.';
    case 'ya_usado': return fallo.until ? `Este regalo ya está activo hasta el ${fecha(fallo.until)}.` : 'Este enlace ya se usó.';
    case 'caducado': return 'Este enlace de regalo ya caducó. Escríbenos y lo renovamos.';
    case 'invalido': return 'El enlace de regalo no es válido.';
    default: return 'No pudimos activar el regalo. Intenta de nuevo en un momento.';
  }
}

/** Ilimitado por plan o por tiempo. */
export function isUnlimited(profile: { plan_type?: string | null; unlimited_until?: string | null } | null | undefined): boolean {
  if (!profile) return false;
  if (profile.plan_type === 'unlimited') return true;
  return !!profile.unlimited_until && new Date(profile.unlimited_until).getTime() > Date.now();
}
