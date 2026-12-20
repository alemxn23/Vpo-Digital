import React, { useMemo, useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { X, ShieldCheck, ShieldAlert, Search, Trash2, LogOut, CreditCard, FolderOpen } from 'lucide-react';
import { VPOData } from '../types';
import { supabase } from '../utils/supabase';
import { getSpecialty } from '../config/specialties';
import { FREE_VPOS_PER_MONTH } from '../config/pricing';
import { readHistory, searchHistory, clearHistory } from '../features/history/localHistory';
import { DoctorProfile } from './layout/AppChrome';
import LogoUploader from './LogoUploader';

interface Props {
  profile: DoctorProfile | null;
  /** true cuando faltan nombre o cédula: se pide completar antes de seguir. */
  mustComplete?: boolean;
  onClose: () => void;
  onSaved: (name: string, cedula: string) => void;
  onOpenVerification: () => void;
  onOpenAccount: () => void;
  onOpenSpecialty: () => void;
  onOpenDriveHistory: () => void;
  onLogout: () => void;
}

const fecha = (iso: string) => {
  try {
    return new Date(iso).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
  } catch {
    return iso;
  }
};

/** Mi perfil: datos del médico, cuenta, Mis VPOs y logos, en un solo lugar. */
const ProfileModal: React.FC<Props> = ({ profile, mustComplete, onClose, onSaved, onOpenVerification, onOpenAccount, onOpenSpecialty, onOpenDriveHistory, onLogout }) => {
  const { getValues, setValue, watch } = useFormContext<VPOData>();
  const [name, setName] = useState(profile?.full_name || '');
  const [cedula, setCedula] = useState(profile?.cedula_profesional || '');
  const [unidad, setUnidad] = useState(getValues('unidadMedica') || '');
  const [servicio, setServicio] = useState(getValues('servicioSolicitante') || '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [query, setQuery] = useState('');
  const [history, setHistory] = useState(readHistory);

  const verified = profile?.verified || profile?.verification_status === 'approved';
  const pending = profile?.verification_status === 'pending';
  const specialty = getSpecialty(watch('especialidad_live'));
  const unlimited = watch('is_vip_live') === true || watch('pro_live') === true;
  const isPro = watch('pro_live') === true;
  const credits = Number(watch('paid_credits_live') ?? 0);
  const freeLeft = Math.max(0, FREE_VPOS_PER_MONTH - Number(watch('free_vpos_used_today_live') ?? 0));
  const results = useMemo(() => searchHistory(history, query), [history, query]);

  const save = async () => {
    setMsg(null);
    if (name.trim().length < 5) return setMsg({ ok: false, text: 'Escribe tu nombre completo como va en la firma.' });
    if (cedula.trim().length < 5) return setMsg({ ok: false, text: 'Escribe tu cédula profesional.' });
    setSaving(true);
    try {
      // Unidad y servicio se quedan en este teléfono; nombre y cédula van a tu cuenta.
      localStorage.setItem('vpo_unidad_medica', unidad.trim());
      localStorage.setItem('vpo_servicio', servicio.trim());
      setValue('unidadMedica', unidad.trim());
      setValue('servicioSolicitante', servicio.trim());

      const changed = name.trim() !== (profile?.full_name || '') || cedula.trim() !== (profile?.cedula_profesional || '');
      if (changed && supabase) {
        const { data: auth } = await supabase.auth.getUser();
        if (!auth?.user) throw new Error('Tu sesión terminó. Vuelve a entrar.');
        const { error } = await supabase
          .from('profiles')
          .update({ full_name: name.trim(), cedula_profesional: cedula.trim() })
          .eq('id', auth.user.id);
        if (error) throw error;
      }
      setValue('elaboro', name.trim());
      setValue('matricula', cedula.trim());
      onSaved(name.trim(), cedula.trim());
      setMsg({ ok: true, text: 'Guardado' });
      if (mustComplete) onClose();
    } catch (e: any) {
      setMsg({ ok: false, text: e?.message || 'No se pudo guardar. Intenta de nuevo.' });
    } finally {
      setSaving(false);
    }
  };

  const input = 'mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-base text-slate-900 focus:border-clinical-navy focus:outline-none disabled:bg-slate-50 disabled:text-slate-500';

  return (
    <div className="fixed inset-0 z-[60] bg-slate-900/40 flex items-end sm:items-center justify-center" role="dialog" aria-modal="true">
      <div className="bg-slate-50 w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl shadow-xl">
        <div className="sticky top-0 bg-white/95 backdrop-blur border-b border-slate-100 px-5 py-4 flex items-center gap-3 z-10">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-slate-900">{mustComplete ? 'Completa tu perfil' : 'Mi perfil'}</h2>
            <p className="text-xs text-slate-500">{mustComplete ? 'Tu nombre y cédula salen en la nota y en la firma del PDF.' : 'Tus datos, tu cuenta y tus VPOs.'}</p>
          </div>
          {!mustComplete && (
            <button onClick={onClose} className="ml-auto p-2 rounded-full hover:bg-slate-100" aria-label="Cerrar"><X size={20} /></button>
          )}
        </div>

        <div className="p-4 space-y-4">
          {/* Datos */}
          <section className="bg-white rounded-2xl border border-slate-100 p-4 space-y-3">
            <label className="block text-sm text-slate-600">Nombre completo
              <input className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder="Dr. Nombre Apellido Apellido" autoComplete="name" />
            </label>
            <label className="block text-sm text-slate-600">Cédula profesional
              <input className={input} value={cedula} onChange={(e) => setCedula(e.target.value.replace(/[^0-9A-Za-z]/g, ''))} inputMode="numeric" disabled={verified} />
              {verified && <span className="text-xs text-slate-400">Verificada; para cambiarla escribe a soporte.</span>}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-sm text-slate-600">Unidad médica
                <input className={input} value={unidad} onChange={(e) => setUnidad(e.target.value)} placeholder="Hospital" />
              </label>
              <label className="block text-sm text-slate-600">Servicio
                <input className={input} value={servicio} onChange={(e) => setServicio(e.target.value)} placeholder="Medicina interna" />
              </label>
            </div>
            <button type="button" onClick={onOpenSpecialty} className="text-sm text-clinical-navy font-medium">
              Especialidad: {specialty.emoji} {specialty.label} · cambiar
            </button>
            {msg && <p className={`text-sm ${msg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{msg.text}</p>}
            <button onClick={save} disabled={saving} className="w-full h-12 rounded-xl bg-clinical-navy text-white font-semibold disabled:opacity-60">
              {saving ? 'Guardando…' : 'Guardar'}
            </button>
          </section>

          {!mustComplete && (
            <>
              {/* Verificación */}
              <section className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-3">
                {verified ? <ShieldCheck className="text-emerald-600 shrink-0" /> : <ShieldAlert className="text-amber-500 shrink-0" />}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800">{verified ? 'Cédula verificada' : pending ? 'Verificación en revisión' : 'Cédula sin verificar'}</p>
                  <p className="text-xs text-slate-500">{verified ? 'Tu nombre lleva la palomita de verificado.' : 'Se revisa tu cédula con una foto de tu INE.'}</p>
                </div>
                {!verified && !pending && (
                  <button onClick={onOpenVerification} className="ml-auto shrink-0 text-sm font-semibold text-clinical-navy">Verificar</button>
                )}
              </section>

              {/* Cuenta */}
              <section className="bg-white rounded-2xl border border-slate-100 p-4">
                <div className="flex items-center gap-3">
                  <CreditCard className="text-clinical-navy shrink-0" size={20} />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800">{isPro ? 'Plan Pro' : unlimited ? 'Plan ilimitado' : 'Plan gratis'}</p>
                    <p className="text-xs text-slate-500">
                      {unlimited ? 'VPOs sin límite' : `${freeLeft} de ${FREE_VPOS_PER_MONTH} gratis este mes · ${credits} crédito${credits === 1 ? '' : 's'}`}
                    </p>
                  </div>
                  <button onClick={onOpenAccount} className="ml-auto shrink-0 text-sm font-semibold text-clinical-navy">{unlimited ? 'Ver cuenta' : 'Comprar'}</button>
                </div>
              </section>

              {/* Mis VPOs */}
              <section className="bg-white rounded-2xl border border-slate-100 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <h3 className="text-sm font-semibold text-slate-800">Mis VPOs</h3>
                  <span className="text-xs text-slate-400">{history.length} en este teléfono</span>
                  {isPro && (
                    <button onClick={onOpenDriveHistory} className="ml-auto flex items-center gap-1 text-xs font-semibold text-clinical-navy"><FolderOpen size={14} /> Abrir desde Drive</button>
                  )}
                </div>
                {history.length > 0 && (
                  <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 mb-2">
                    <Search size={16} className="text-slate-400" />
                    <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar paciente, ficha o cirugía" className="flex-1 bg-transparent outline-none text-sm" />
                  </label>
                )}
                {history.length === 0 ? (
                  <p className="text-sm text-slate-500">Cada PDF que descargues se anota aquí con la fecha, el paciente, la cirugía y las escalas.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                    {results.map((e) => (
                      <li key={e.id} className="py-2.5">
                        <div className="flex items-baseline gap-2">
                          <span className="text-sm font-medium text-slate-900 truncate">{e.paciente}</span>
                          <span className="ml-auto shrink-0 text-xs text-slate-400">{fecha(e.fecha)}</span>
                        </div>
                        <p className="text-xs text-slate-500 truncate">
                          {[e.cirugia, e.urgencia && 'urgencia', e.asa && `ASA ${e.asa}`, e.lee && `Lee ${e.lee}`, `Caprini ${e.caprini}`].filter(Boolean).join(' · ')}
                        </p>
                      </li>
                    ))}
                    {results.length === 0 && <li className="py-2 text-sm text-slate-500">Sin resultados.</li>}
                  </ul>
                )}
                {history.length > 0 && (
                  <button
                    onClick={() => { if (window.confirm('¿Borrar el historial de este teléfono? Los PDF que ya descargaste no se borran.')) { clearHistory(); setHistory([]); } }}
                    className="mt-2 flex items-center gap-1 text-xs text-slate-500 hover:text-red-600"
                  >
                    <Trash2 size={13} /> Borrar historial de este teléfono
                  </button>
                )}
                <p className="mt-2 text-[11px] text-slate-400">Se guarda solo en este teléfono y se borra al cerrar sesión. {isPro ? 'Con Pro, la valoración completa queda en tu Drive.' : 'Con el plan Pro también se guarda en tu Drive.'}</p>
              </section>

              {/* Logos */}
              <details className="bg-white rounded-2xl border border-slate-100">
                <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-slate-800">Mis logos en el PDF</summary>
                <div className="px-3 pb-3"><LogoUploader /></div>
              </details>

              <button onClick={onLogout} className="w-full flex items-center justify-center gap-2 h-11 rounded-xl text-sm font-medium text-slate-600 hover:text-red-600 hover:bg-white">
                <LogOut size={16} /> Cerrar sesión
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProfileModal;
