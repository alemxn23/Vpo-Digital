import React from 'react';
import {
  Printer,
  User,
  Activity,
  ClipboardCheck,
  Pill,
  FileImage,
  Settings,
  ClipboardList,
  LogOut,
  Plus,
  History
} from 'lucide-react';
import { getSpecialty, APFEL_RISK } from '../../config/specialties';
import { FREE_VPOS_PER_MONTH } from '../../config/pricing';
import { countApfel } from '../../features/vpo/generateClinicalNote';
import { cardioPathway, CONDUCTA_LABEL } from '../../features/vpo/cardioPathway';
import { VPOData } from '../../types';
import { supabase } from '../../utils/supabase';
import { useVpoValues } from '../../hooks/useVpoValues';

// --- Escala en el encabezado: una píldora con nombre y valor ---
const ScoreBadge: React.FC<{ label: string, value: string | number | undefined, colorClass?: string, subValue?: string }> = ({ label, value, colorClass = "bg-clinical-navy", subValue }) => {
  const hasValue = value !== undefined && value !== null && value !== '' && value !== -1;
  if (!hasValue) return null;

  return (
    <span className={`inline-flex items-baseline gap-1 shrink-0 px-2.5 py-1 rounded-full ${colorClass} text-white text-xs whitespace-nowrap select-none`}>
      <span className="opacity-80">{label}</span>
      <span className="font-semibold">{value}</span>
      {subValue && <span className="opacity-75">{subValue}</span>}
    </span>
  );
};

// Color por gravedad, igual para el encabezado y el resumen final
const getSeverityColor = (val: string | number | undefined, type: 'asa' | 'lee' | 'caprini' | 'goldman' | 'detsky' | 'gupta' | 'other' = 'other') => {
  if (val === undefined || val === null || val === '') return 'bg-gray-400';
  const valStr = val.toString();

  if (typeof val === 'number') {
    if (type === 'caprini' && val >= 5) return 'bg-clinical-red';
    if (type === 'caprini' && val >= 3) return 'bg-orange-500';
    if (type === 'gupta' && val >= 1) return 'bg-clinical-red';
    if (type === 'gupta' && val >= 0.5) return 'bg-orange-500';
    if (type === 'other' && val > 5) return 'bg-clinical-red';
  }

  const highRisk = ['IV', 'V', 'Definitivo', 'III', 'Alto', 'ALTO RIESGO'];
  const modRisk = ['III', 'II', 'Posible', 'Moderado', 'Riesgo Moderado'];

  if (highRisk.includes(valStr)) return 'bg-clinical-red';
  if (modRisk.includes(valStr)) return 'bg-orange-500';

  return 'bg-clinical-navy';
};


export interface DoctorProfile {
  full_name: string;
  cedula_profesional: string;
  verification_status: 'unverified' | 'pending' | 'approved' | 'rejected';
  verified: boolean;
  ine_url?: string;
  selfie_url?: string;
}

// --- Header Component ---
export const StickyHeader = ({ onOpenAccount, onOpenProfile, onNewVPO, onOpenSpecialty, onOpenHistory, doctorProfile }: {
  onOpenAccount: () => void;
  onOpenProfile: () => void;
  onNewVPO: () => void;
  onOpenSpecialty: () => void;
  onOpenHistory: () => void;
  doctorProfile: DoctorProfile | null;
}) => {
  const { watch } = useVpoValues();

  // Watch scales
  const asa = watch('asa');
  const lee = watch('lee');
  const caprini = watch('caprini');
  const mets = watch('mets_estimated');
  const khorana = watch('khorana_total');
  const cancerActivo = watch('cancer_activo');
  const stopbang = watch('stopbang_total');
  const ariscat = watch('ariscat_total');
  const gupta = watch('gupta');
  const cha2ds2vasc = watch('cha2ds2vasc');
  const cha2ds2va = watch('cha2ds2va');
  const mallampati = watch('mallampati');
  const apfel = countApfel(watch() as VPOData);
  const ruta = cardioPathway(watch() as VPOData);
  const specialty = getSpecialty(watch('especialidad_live'));

  // Use profile data if available, fall back to form value
  const doctorName = doctorProfile?.full_name || watch('elaboro') || 'Completa tu perfil';
  const cedulaDisplay = doctorProfile?.cedula_profesional || '';
  const isVerified = doctorProfile?.verified || doctorProfile?.verification_status === 'approved';
  // Initials for avatar
  const initials = doctorName.split(' ').filter(Boolean).slice(0, 2).map((w: string) => w[0]).join('').toUpperCase() || 'DR';

  const credits = (watch('paid_credits_live') as number) ?? 0;
  const freeLeft = Math.max(0, FREE_VPOS_PER_MONTH - ((watch('free_vpos_used_today_live') as number) ?? 0));
  const unlimited = watch('is_vip_live') === true || watch('pro_live') === true;

  return (
    <header className="sticky top-0 bg-white/90 backdrop-blur-md border-b border-slate-200 z-30 no-print">
      <div className="w-full max-w-6xl mx-auto px-4 h-14 flex items-center gap-3">
        <button
          onClick={onOpenProfile}
          className="flex items-center gap-2 shrink-0 min-w-0 max-w-[45%] rounded-full pr-2 hover:bg-slate-50 transition-colors"
          title="Mi perfil"
        >
          <span className="w-8 h-8 shrink-0 bg-clinical-navy/10 rounded-full flex items-center justify-center text-clinical-navy font-semibold text-xs">{initials}</span>
          <span className="flex flex-col min-w-0 text-left">
            <span className="text-sm font-semibold text-slate-800 truncate leading-tight">
              {doctorName}
              {isVerified && <span className="ml-1 text-emerald-500" title="Médico verificado" aria-label="verificado">✓</span>}
            </span>
            <span className={`text-xs truncate leading-tight ${cedulaDisplay ? 'text-slate-500' : 'text-amber-600'}`}>{cedulaDisplay ? `Céd. ${cedulaDisplay}` : 'Falta tu cédula'}</span>
          </span>
        </button>

        {/* Escalas de la especialidad del médico, cuando ya tienen valor */}
        <div className="flex-1 flex items-center justify-end gap-1.5 overflow-x-auto no-scrollbar">
          {specialty.headerScales.map((k) => {
            if (k === 'asa') return <ScoreBadge key={k} label="ASA" value={asa} colorClass={getSeverityColor(asa, 'asa')} />;
            if (k === 'lee') return <ScoreBadge key={k} label="Lee" value={lee} colorClass={getSeverityColor(lee, 'lee')} />;
            if (k === 'mets') return <ScoreBadge key={k} label="METs" value={mets} colorClass={mets !== undefined && mets < 4 ? 'bg-clinical-red' : 'bg-clinical-navy'} />;
            if (k === 'caprini') return <ScoreBadge key={k} label="Caprini" value={caprini} colorClass={getSeverityColor(caprini, 'caprini')} />;
            if (k === 'stopbang') return <ScoreBadge key={k} label="STOP-BANG" value={stopbang || undefined} colorClass={stopbang >= 5 ? 'bg-clinical-red' : stopbang >= 3 ? 'bg-orange-500' : 'bg-clinical-navy'} />;
            if (k === 'ariscat') return <ScoreBadge key={k} label="ARISCAT" value={ariscat || undefined} colorClass={ariscat >= 45 ? 'bg-clinical-red' : ariscat >= 26 ? 'bg-orange-500' : 'bg-clinical-navy'} />;
            if (k === 'gupta') return <ScoreBadge key={k} label="Gupta" value={gupta ? `${gupta}%` : undefined} colorClass={getSeverityColor(gupta, 'gupta')} />;
            if (k === 'cha2ds2vasc') return <ScoreBadge key={k} label="CHA₂DS₂-VA" value={cha2ds2va ?? undefined} colorClass={(cha2ds2va ?? 0) >= 2 ? 'bg-orange-500' : 'bg-clinical-navy'} />;
            if (k === 'mallampati') return <ScoreBadge key={k} label="Mallampati" value={mallampati || undefined} colorClass={mallampati === 'III' || mallampati === 'IV' ? 'bg-orange-500' : 'bg-clinical-navy'} />;
            if (k === 'apfel') return <ScoreBadge key={k} label="Apfel" value={`${apfel}/4`} colorClass={apfel >= 3 ? 'bg-orange-500' : 'bg-clinical-navy'} />;
            if (k === 'esc_cx') return <ScoreBadge key={k} label="Riesgo Cx" value={ruta.riesgoCx} colorClass={ruta.riesgoCx === 'alto' ? 'bg-clinical-red' : ruta.riesgoCx === 'intermedio' ? 'bg-orange-500' : 'bg-clinical-navy'} />;
            if (k === 'np') return <ScoreBadge key={k} label="NT-proBNP" value={ruta.npElevado === null ? undefined : ruta.npElevado ? 'alto' : 'normal'} colorClass={ruta.npElevado ? 'bg-clinical-red' : 'bg-clinical-navy'} />;
            if (k === 'conducta') return <ScoreBadge key={k} label="Conducta" value={CONDUCTA_LABEL[ruta.conducta]} colorClass={ruta.conducta === 'diferir' ? 'bg-clinical-red' : ruta.conducta === 'completar' ? 'bg-orange-500' : 'bg-emerald-600'} />;
            return null;
          })}
          {cancerActivo && (
            <ScoreBadge label="Khorana" value={khorana} colorClass={khorana >= 3 ? 'bg-clinical-red' : khorana >= 1 ? 'bg-orange-500' : 'bg-clinical-navy'} />
          )}
        </div>
      </div>

      {/* Segunda línea: especialidad, saldo y las dos acciones de siempre */}
      <div className="w-full max-w-6xl mx-auto px-4 pb-2 flex items-center gap-2">
        <button
          onClick={onOpenSpecialty}
          className="shrink-0 px-2.5 py-1 rounded-full border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50"
          title="Cambiar especialidad"
        >
          {specialty.emoji} {specialty.label}
        </button>
        <button
          onClick={onOpenAccount}
          className="shrink-0 px-2.5 py-1 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-semibold whitespace-nowrap"
          title="Ver estado de cuenta"
        >
          {unlimited ? 'Ilimitado' : `${freeLeft} gratis · ${credits} crédito${credits === 1 ? '' : 's'}`}
        </button>
        <span className="flex-1" />
        <button
          onClick={onOpenHistory}
          className="shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-slate-600 hover:bg-slate-100"
        >
          <History size={14} /> Mi perfil
        </button>
        <button
          onClick={onNewVPO}
          className="shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-clinical-navy text-white hover:brightness-110 active:scale-[0.98]"
        >
          <Plus size={14} /> Nueva VPO
        </button>
      </div>
    </header>
  );
};


// --- Resumen de riesgo del paso final: las 4 escalas de la especialidad ---
export const RiskSummary = () => {
  const { watch } = useVpoValues();
  const specialty = getSpecialty(watch('especialidad_live'));
  const asa = watch('asa');
  const lee = watch('lee');
  const caprini = watch('caprini');
  const mets = watch('mets_estimated');
  const stopbang = watch('stopbang_total');
  const ariscat = watch('ariscat_total');
  const gupta = watch('gupta');
  const cha2ds2vasc = watch('cha2ds2vasc');
  const cha2ds2va = watch('cha2ds2va');
  const mallampati = watch('mallampati');
  const apfel = countApfel(watch() as VPOData);
  const ruta = cardioPathway(watch() as VPOData);

  const tiles = specialty.headerScales.map((k) => {
    switch (k) {
      case 'asa': return { k, label: 'ASA', value: asa, alert: getSeverityColor(asa, 'asa') !== 'bg-clinical-navy' };
      case 'lee': return { k, label: 'Lee', value: lee, alert: getSeverityColor(lee, 'lee') !== 'bg-clinical-navy' };
      case 'mets': return { k, label: 'METs', value: mets !== undefined ? (mets >= 4 ? `${mets}` : `< 4`) : undefined, alert: mets !== undefined && mets < 4 };
      case 'caprini': return { k, label: 'Caprini', value: caprini, alert: getSeverityColor(caprini, 'caprini') !== 'bg-clinical-navy' };
      case 'stopbang': return { k, label: 'STOP-Bang', value: stopbang ?? undefined, alert: stopbang >= 3 };
      case 'ariscat': return { k, label: 'ARISCAT', value: ariscat ?? undefined, alert: ariscat >= 26 };
      case 'gupta': return { k, label: 'Gupta', value: gupta !== undefined && gupta !== null ? `${gupta}%` : undefined, alert: getSeverityColor(gupta, 'gupta') !== 'bg-clinical-navy' };
      case 'cha2ds2vasc': return { k, label: 'CHA₂DS₂-VA · VASc', value: cha2ds2vasc !== undefined && cha2ds2vasc !== null ? `${cha2ds2va ?? '-'} · ${cha2ds2vasc}` : undefined, alert: (cha2ds2va ?? 0) >= 2 };
      case 'mallampati': return { k, label: 'Mallampati', value: mallampati || undefined, alert: mallampati === 'III' || mallampati === 'IV' };
      case 'apfel': return { k, label: 'Apfel (NVPO)', value: `${apfel}/4 · ${APFEL_RISK[apfel]}%`, alert: apfel >= 3 };
      case 'esc_cx': return { k, label: 'Riesgo quirúrgico (ESC)', value: ruta.riesgoCx === 'bajo' ? 'Bajo' : ruta.riesgoCx === 'alto' ? 'Alto' : 'Intermedio', alert: ruta.riesgoCx === 'alto' };
      case 'np': return { k, label: 'NT-proBNP / BNP', value: ruta.npElevado === null ? 'No medido' : ruta.npElevado ? 'Elevado' : 'Normal', alert: ruta.npElevado === true };
      case 'conducta': return { k, label: 'Conducta', value: CONDUCTA_LABEL[ruta.conducta], alert: ruta.conducta !== 'proceder' };
      default: return null;
    }
  }).filter(Boolean) as Array<{ k: string, label: string, value: string | number | undefined, alert: boolean }>;

  return (
    <section className="mb-4 no-print">
      <h2 className="text-sm font-medium text-slate-500 mb-2">Riesgo calculado · {specialty.label}</h2>
      <div className={`grid grid-cols-2 gap-2 ${tiles.length >= 5 ? 'md:grid-cols-5' : 'md:grid-cols-4'}`}>
        {tiles.map((t) => {
          const empty = t.value === undefined || t.value === null || t.value === '' || t.value === -1;
          return (
            <div key={t.k} className={`rounded-xl border p-3 bg-white ${!empty && t.alert ? 'border-amber-300 bg-amber-50' : 'border-slate-200'}`}>
              <p className="text-xs text-slate-500">{t.label}</p>
              <p className={`text-2xl font-semibold mt-0.5 ${empty ? 'text-slate-300' : t.alert ? 'text-amber-700' : 'text-slate-900'}`}>{empty ? '—' : t.value}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
};

// --- Pasos de la valoración: título, avance y botones Anterior/Siguiente ---
export const STEPS = [
  { step: 0, label: 'Paciente', title: 'Paciente', cta: 'Siguiente' },
  { step: 1, label: 'Antecedentes', title: 'Antecedentes', cta: 'Siguiente' },
  { step: 2, label: 'Signos y labs', title: 'Signos y laboratorios', cta: 'Siguiente' },
  { step: 3, label: 'Medicamentos', title: 'Medicamentos', cta: 'Calcular riesgo' },
  { step: 5, label: 'Listo', title: 'Listo', cta: '' },
];

export const StepHeader = ({ activeStep, setStep, isAdmin = false }: { activeStep: number, setStep: (s: number) => void, isAdmin?: boolean }) => {
  const { watch } = useVpoValues();
  const specialty = getSpecialty(watch('especialidad_live'));
  const index = STEPS.findIndex(s => s.step === activeStep);
  if (index < 0) {
    // Fuera de los pasos (panel de admin): solo un regreso
    return (
      <button onClick={() => setStep(0)} className="mb-4 text-sm font-medium text-clinical-navy no-print">← Volver a la valoración</button>
    );
  }
  const current = STEPS[index];
  const prev = STEPS[index - 1];
  const pct = ((index + 1) / STEPS.length) * 100;
  return (
    <div className="mb-5 no-print">
      <div className="flex items-center gap-3">
        {prev ? (
          <button onClick={() => { setStep(prev.step); window.scrollTo({ top: 0 }); }} aria-label={`Volver a ${prev.label}`}
            className="w-10 h-10 shrink-0 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:bg-slate-50">←</button>
        ) : null}
        <div className="flex-1 min-w-0">
          <h1 className="text-xl md:text-2xl font-semibold text-slate-900 leading-tight">{current.title}</h1>
          <p className="text-xs text-slate-500 mt-0.5">Paso {index + 1} de {STEPS.length} · {specialty.label}</p>
        </div>
        {isAdmin && (
          <button onClick={() => setStep(8)} className="shrink-0 p-2 rounded-lg text-slate-400 hover:bg-slate-100 lg:hidden" aria-label="Panel de administración"><Settings size={18} /></button>
        )}
      </div>
      <div className="mt-3 h-1 rounded-full bg-slate-200 overflow-hidden" role="progressbar" aria-valuenow={index + 1} aria-valuemin={1} aria-valuemax={STEPS.length}>
        <div className="h-full bg-clinical-navy rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

// Un solo botón principal, fijo abajo en el celular
export const StepFooter = ({ activeStep, setStep }: { activeStep: number, setStep: (s: number) => void }) => {
  const index = STEPS.findIndex(s => s.step === activeStep);
  if (index < 0) return null;
  const current = STEPS[index];
  const next = STEPS[index + 1];
  if (!next) return null;
  const go = () => { setStep(next.step); window.scrollTo({ top: 0 }); };
  return (
    <>
      <div className="h-24 lg:h-0" aria-hidden />
      <div className="fixed lg:static bottom-0 left-0 right-0 z-40 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] bg-gradient-to-t from-slate-50 via-slate-50 to-slate-50/0 lg:bg-none lg:p-0 lg:mt-8 no-print">
        <div className="max-w-md md:max-w-3xl lg:max-w-none mx-auto lg:flex lg:justify-end">
          <button onClick={go} className="w-full lg:w-auto lg:px-8 h-[54px] rounded-2xl text-base font-semibold bg-clinical-navy text-white shadow-sm hover:brightness-110 active:scale-[0.98] transition-all">
            {current.cta || 'Siguiente'}
          </button>
        </div>
      </div>
    </>
  );
};

/** Cierra sesión y borra todo lo guardado en el navegador (captura, historial, identidad). */
export const cerrarSesion = async () => {
  const keysToRemove: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith('vpo_')) keysToRemove.push(key);
  }
  keysToRemove.forEach((k) => localStorage.removeItem(k));
  if (supabase) await supabase.auth.signOut();
  window.location.reload();
};

export const Sidebar = ({ activeStep, setStep, isAdmin }: { activeStep: number, setStep: (s: number) => void, isAdmin: boolean }) => {

  const handleLogout = cerrarSesion;

  const navItems = [
    { icon: User, label: "Paciente", step: 0 },
    { icon: Activity, label: "Antecedentes", step: 1 },
    { icon: FileImage, label: "Signos y laboratorios", step: 2 },
    { icon: Pill, label: "Medicamentos", step: 3 },
    { icon: ClipboardList, label: "Listo", step: 5 },
  ];

  if (isAdmin) {
    navItems.push({ icon: Settings, label: "Admin", step: 8 });
  }

  return (
    <aside className="hidden lg:flex flex-col w-64 bg-white border-r border-gray-200 h-screen sticky top-0 left-0 z-40 overflow-y-auto no-print shadow-[4px_0_24px_rgba(0,0,0,0.02)]">
      <div className="pt-0 px-2 pb-2 border-b border-gray-100 mb-0">
        <div className="flex flex-col items-center gap-0 w-full mb-1">
          <div className="flex-shrink-0 w-full flex justify-center -mb-2 mt-4">
            <img src="/logo.png?v=8" alt="Logo" className="w-40 h-auto object-contain transition-transform hover:scale-105 duration-300" />
          </div>
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-1.5">
        <div className="text-xs font-bold text-gray-400 px-3 py-2 mb-1">Módulos</div>
        {navItems.map((item) => {
          const isActive = activeStep === item.step;
          return (
            <button
              key={item.label}
              onClick={() => { setStep(item.step); window.scrollTo({ top: 0 }); }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-200 group
                ${isActive
                  ? 'bg-clinical-navy text-white shadow-md shadow-clinical-navy/20'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
            >
              <item.icon size={20} className={isActive ? 'text-white' : 'text-slate-400 group-hover:text-clinical-navy'} strokeWidth={2} />
              <span className={`text-sm ${isActive ? 'font-bold' : 'font-medium'}`}>{item.label}</span>
              {isActive && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-white opacity-50" />}
            </button>
          )
        })}
      </nav>

      <div className="p-6 mt-auto">
        <button
          onClick={handleLogout}
          className="w-full mb-4 flex items-center justify-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-red-500 rounded-xl transition-colors text-xs font-bold"
        >
          <LogOut size={14} />
          Cerrar sesión
        </button>
        <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 flex flex-col items-center">
          <a
            href="mailto:novolutionlabs@gmail.com"
            className="text-xs font-bold text-clinical-navy hover:underline"
          >
            Contactar soporte
          </a>
          <a
            href="https://novolutionlabs.com"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 text-xs text-gray-500 hover:text-clinical-navy"
          >
            Desarrollado por <span className="font-bold">Novolution Labs</span>
          </a>
          <p className="text-xs text-gray-400 mt-2 font-medium">Act: {new Date().toLocaleDateString()}</p>
        </div>
      </div>
    </aside>
  );
};

// La navegación inferior se quitó: el avance es con el botón principal y la flecha de regreso.
export const BottomNav = (_props: { activeStep: number, setStep: (s: number) => void, isAdmin: boolean }) => null;
