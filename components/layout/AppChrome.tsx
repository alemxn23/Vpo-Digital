import React from 'react';
import {
  Printer,
  User,
  Activity,
  ClipboardCheck,
  FileText,
  Pill,
  FileImage,
  Settings,
  ClipboardList,
  LogOut
} from 'lucide-react';
import { supabase } from '../../utils/supabase';
import { useVpoValues } from '../../hooks/useVpoValues';

// --- Badge Component for Header ---
const ScoreBadge = ({ label, value, colorClass = "bg-clinical-navy", subValue }: { label: string, value: string | number | undefined, colorClass?: string, subValue?: string }) => {
  const hasValue = value !== undefined && value !== null && value !== '' && value !== -1;
  if (!hasValue) return null;

  return (
    <div className={`flex flex-col items-center justify-center px-1.5 py-0.5 rounded-md ${colorClass} text-white min-w-[54px] md:min-w-[60px] shadow-sm transform hover:scale-105 hover:brightness-110 transition-all cursor-default select-none border border-white/20 whitespace-nowrap`}>
      <span className="text-[6.5px] md:text-[7.5px] font-black opacity-80 uppercase tracking-tighter leading-none mb-0.5">{label}</span>
      <div className="flex items-baseline gap-0.5">
        <span className="text-[11px] md:text-[12px] font-black leading-none">{value}</span>
        {subValue && <span className="text-[6.5px] md:text-[7.5px] font-bold opacity-75 leading-none">{subValue}</span>}
      </div>
    </div>
  );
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
export const StickyHeader = ({ onOpenAccount, onOpenProfile, doctorProfile }: {
  onOpenAccount: () => void;
  onOpenProfile: () => void;
  doctorProfile: DoctorProfile | null;
}) => {
  const { watch } = useVpoValues();

  // Watch scales
  const asa = watch('asa');
  const lee = watch('lee');
  const caprini = watch('caprini');
  const goldman = watch('goldman');
  const detsky = watch('detsky');
  const gupta = watch('gupta');
  const cha2ds2vasc = watch('cha2ds2vasc');
  const hasbled = watch('hasbled');
  const ariscat = watch('ariscat_total');
  const duke = watch('duke_resultado');
  const fragilidad = watch('fragilidad_score');
  const mets = watch('mets_estimated');
  const stopbang = watch('stopbang_total');
  const vienna = watch('vienna_cats_total');
  const khorana = watch('khorana_total');
  const cancerActivo = watch('cancer_activo');

  // Use profile data if available, fall back to form value
  const doctorName = doctorProfile?.full_name || watch('elaboro') || 'Dr. Médico';
  const cedulaDisplay = doctorProfile?.cedula_profesional || '—';
  const isVerified = doctorProfile?.verified || doctorProfile?.verification_status === 'approved';
  // Initials for avatar
  const initials = doctorName.split(' ').filter(Boolean).slice(0, 2).map((w: string) => w[0]).join('').toUpperCase() || 'DR';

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

  return (
    <header className="sticky top-0 bg-white/95 backdrop-blur-md border-b border-gray-200 z-30 shadow-sm no-print h-14 md:h-16">
      <div className="w-full max-w-[1440px] mx-auto px-2 md:px-4 h-full flex items-center justify-between gap-2 md:gap-4 overflow-hidden">

        {/* Physician Branding - Clickable */}
        <button
          onClick={onOpenProfile}
          className="flex items-center gap-1.5 shrink-0 bg-slate-50/50 md:bg-white/50 py-1 px-2 rounded-lg border border-slate-100 max-w-[140px] md:max-w-none hover:border-teal-300 hover:bg-teal-50/30 transition-all group"
          title="Ver perfil médico"
        >
          <div className="w-7 h-7 md:w-8 md:h-8 bg-clinical-navy/10 rounded-full flex items-center justify-center text-clinical-navy font-black text-[9px] md:text-[11px] border border-clinical-navy/20 shadow-inner">{initials}</div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1">
              <span className="text-[10px] md:text-[12px] font-black text-slate-800 tracking-tight truncate leading-none mb-0.5 group-hover:text-teal-700 transition-colors">{doctorName}</span>
              {isVerified && <span className="text-emerald-500 text-[10px] leading-none" title="Médico Verificado">✅</span>}
              {!isVerified && doctorProfile?.verification_status === 'pending' && <span className="text-amber-400 text-[10px] leading-none" title="Verificación pendiente">🕐</span>}
            </div>
            <span className="text-[8px] md:text-[9px] font-bold text-slate-500 leading-none">Céd. {cedulaDisplay}</span>
          </div>
        </button>

        {/* Scales Container - Centered on Web, Scrollable always */}
        <div className="flex-1 flex items-center justify-start md:justify-center gap-1.5 md:gap-2 overflow-x-auto no-scrollbar py-1 scroll-smooth">
          <ScoreBadge label="LEE" value={lee} colorClass={getSeverityColor(lee, 'lee')} />
          <ScoreBadge label="ASA" value={asa} colorClass={getSeverityColor(asa, 'asa')} />
          <ScoreBadge label="CAPRINI" value={caprini} subValue="pts" colorClass={getSeverityColor(caprini, 'caprini')} />
          <ScoreBadge label="GOLDMAN" value={goldman} colorClass={getSeverityColor(goldman, 'goldman')} />
          <ScoreBadge label="DETSKY" value={detsky} colorClass={getSeverityColor(detsky, 'detsky')} />
          <ScoreBadge label="GUPTA" value={gupta} subValue="%" colorClass={getSeverityColor(gupta, 'gupta')} />
          <ScoreBadge label="ARISCAT" value={ariscat} subValue="pts" colorClass={getSeverityColor(ariscat)} />
          {/* Oncology Section - Inline with small separator */}
          {cancerActivo && (
            <div className="flex items-center gap-1.5 px-1 border-x border-slate-200">
              <ScoreBadge label="KHORANA" value={khorana} subValue="pts" colorClass={khorana >= 3 ? 'bg-clinical-red' : khorana >= 1 ? 'bg-orange-500' : 'bg-clinical-navy'} />
              <ScoreBadge label="VIENNA" value={vienna} subValue="%" colorClass={vienna >= 8 ? 'bg-clinical-red' : 'bg-clinical-navy'} />
            </div>
          )}
          <ScoreBadge label="CFS" value={fragilidad} subValue="pts" colorClass={getSeverityColor(fragilidad)} />
          <ScoreBadge label="METs" value={mets} subValue="" colorClass={mets !== undefined && mets < 4 ? 'bg-clinical-red' : 'bg-clinical-navy'} />
          <ScoreBadge label="DUKE" value={duke === 'Rechazado' ? undefined : (duke === 'Definitivo' ? 'DEF' : 'POS')} colorClass={getSeverityColor(duke)} />
          <ScoreBadge label="CHA₂DS₂" value={cha2ds2vasc} colorClass={cha2ds2vasc >= 2 ? 'bg-clinical-red' : 'bg-clinical-navy'} />
          <ScoreBadge label="HAS-BLED" value={hasbled} colorClass={hasbled >= 3 ? 'bg-clinical-red' : 'bg-clinical-navy'} />
          <ScoreBadge label="STOP-BANG" value={stopbang} colorClass={getSeverityColor(stopbang)} />

          {/* Credits Display in Header - Clickable */}
          <button onClick={onOpenAccount} className="focus:outline-none" title="Ver estado de cuenta">
            <ScoreBadge label="CRÉDITOS" value={(watch('paid_credits_live') as number) ?? 0} subValue="vpos" colorClass="bg-green-600" />
          </button>
        </div>
      </div>
    </header>
  );
};

export const Sidebar = ({ activeStep, setStep, isAdmin }: { activeStep: number, setStep: (s: number) => void, isAdmin: boolean }) => {

  const handleLogout = async () => {
    if (supabase) {
      // CLEAR ALL CACHED DATA TO PREVENT IDENTITY LEAKS
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('vpo_')) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach(k => localStorage.removeItem(k));

      await supabase.auth.signOut();
      window.location.reload();
    }
  };

  const navItems = [
    { icon: User, label: "Paciente", step: 0 },
    { icon: Activity, label: "Clínica", step: 1 },
    { icon: FileImage, label: "Gabinete", step: 2 },
    { icon: Pill, label: "Fármacos", step: 3 },
    { icon: ClipboardCheck, label: "Escalas", step: 4 },
    { icon: ClipboardList, label: "Recomendaciones", step: 5 },
    { icon: FileText, label: "Nota Médica", step: 6 },
    { icon: Printer, label: "Reporte", step: 7 },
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
        <div className="text-xs font-bold text-gray-400 uppercase tracking-wider px-3 py-2 mb-1">Módulos</div>
        {navItems.map((item) => {
          const isActive = activeStep === item.step;
          return (
            <button
              key={item.label}
              onClick={() => setStep(item.step)}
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
            href="mailto:mcfidel98@gmail.com"
            className="flex flex-col items-center transition-opacity hover:opacity-80 relative"
          >
            {/* Synaptic Animation Overlay */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden">
              <span className="absolute w-1 h-1 bg-cyan-400 rounded-full blur-[1px] opacity-0 animate-[synapse_3s_infinite_0.5s]" style={{ top: '30%', left: '40%' }}></span>
              <span className="absolute w-1 h-1 bg-purple-400 rounded-full blur-[1px] opacity-0 animate-[synapse_4s_infinite_1.5s]" style={{ top: '50%', left: '60%' }}></span>
              <span className="absolute w-0.5 h-0.5 bg-blue-400 rounded-full blur-[0.5px] opacity-0 animate-[synapse_2.5s_infinite_1s]" style={{ top: '40%', left: '50%' }}></span>
            </div>

            <img
              src="/medtech_logo.png?v=8"
              alt="Med-Tech Labs"
              className="h-32 w-auto object-contain mb-1"
            />
            <span className="text-[10px] font-bold text-clinical-navy hover:underline">Contactar Soporte</span>
          </a>
          <p className="text-[9px] text-gray-400 mt-2 font-medium">Act: {new Date().toLocaleDateString()}</p>
        </div>
      </div>
    </aside>
  );
};

export const BottomNav = ({ activeStep, setStep, isAdmin }: { activeStep: number, setStep: (s: number) => void, isAdmin: boolean }) => {
  const navItems = [
    { icon: User, label: "Paciente", step: 0 },
    { icon: Activity, label: "Clínica", step: 1 },
    { icon: FileImage, label: "Gabinete", step: 2 },
    { icon: Pill, label: "Fármacos", step: 3 },
    { icon: ClipboardCheck, label: "Escalas", step: 4 },
    { icon: ClipboardList, label: "Rec.", step: 5 },
    { icon: FileText, label: "Nota", step: 6 },
    { icon: Printer, label: "PDF", step: 7 },
  ];

  if (isAdmin) {
    navItems.push({ icon: Settings, label: "Admin", step: 8 });
  }

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50 pb-safe no-print lg:hidden shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
      <div className="max-w-md mx-auto flex justify-around items-center h-16">
        {navItems.map((item) => {
          const isActive = activeStep === item.step;
          return (
            <button
              key={item.label}
              onClick={() => setStep(item.step)}
              className={`flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors ${isActive ? 'text-clinical-navy' : 'text-gray-400 hover:text-gray-600'}`}
            >
              <item.icon size={isActive ? 24 : 20} strokeWidth={isActive ? 2.5 : 2} />
              <span className={`text-[10px] font-medium ${isActive ? 'font-bold' : ''}`}>{item.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  );
};
