import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { useForm, FormProvider } from 'react-hook-form';
import { VPOData, Gender } from './types';
import {
  Printer,
  ClipboardCheck,
  Copy,
  Loader2,
  Save,
  MessageCircle,
} from 'lucide-react';
import PatientInfo from './components/PatientInfo';
import RiskFactors from './components/RiskFactors';
import LabsAndVitals from './components/LabsAndVitals';
import MedicationReconciliation from './components/MedicationReconciliation';
import RiskScales from './components/RiskScales';
import Recommendations from './components/Recommendations';
import PrintView from './components/PrintView';
import Gabinete from './components/Gabinete';
import LogoUploader from './components/LogoUploader';
import { supabase } from './utils/supabase';
import { AuthGuard } from './components/AuthGuard';
import { redeemPendingGift, giftMessage, isUnlimited } from './features/promo/giftLink';
import { CompleteProfileModal } from './components/CompleteProfileModal';
import { StickyHeader, Sidebar, BottomNav, DoctorProfile, StepHeader, StepFooter } from './components/layout/AppChrome';
import { generateClinicalNote } from './features/vpo/generateClinicalNote';
import { generateVpoPdf } from './features/pdf/generateVpoPdf';
import { DEFAULT_GOOGLE_CLIENT_ID, base64ToBlob, getOrCreateFolder, uploadFileToDrive } from './features/drive/googleDrive';

// Pantallas que no todos abren: se descargan sólo cuando se muestran.
const PaywallModal = lazy(() => import('./components/PaywallModal'));
const HistoryModal = lazy(() => import('./components/HistoryModal'));
const AdminPanel = lazy(() => import('./components/AdminPanel'));
const DoctorProfileModal = lazy(() => import('./components/DoctorProfileModal').then(m => ({ default: m.DoctorProfileModal })));

// Returns "today" as YYYY-MM-DD in America/Mexico_City, matching the
// `(now() AT TIME ZONE 'America/Mexico_City')::date` logic in consume_vpo_credit().
const getMexicoCityDateString = (): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date());

declare global {
  interface Window {
    google: any;
  }
}

const App: React.FC = () => {
  const [activeStep, setActiveStep] = useState(0);
  // El paso final junta la nota en texto y el PDF; esto elige cuál se ve.
  const [toast, setToast] = useState<string | null>(null);
  const [driveFolderUrl, setDriveFolderUrl] = useState<string | null>(null);
  const driveToken = useRef<{ token: string; expiresAt: number } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const notify = (message: string) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4000);
  };
  const [isUploading, setIsUploading] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const [paywallMode, setPaywallMode] = useState<'paywall' | 'account'>('paywall');
  const [isCheckingCredits, setIsCheckingCredits] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [doctorProfile, setDoctorProfile] = useState<DoctorProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const methods = useForm<VPOData>({
    defaultValues: {
      fecha: new Date().toISOString().split('T')[0],
      hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      unidadMedica: localStorage.getItem('vpo_unidad_medica') || '',
      servicioSolicitante: localStorage.getItem('vpo_servicio') || '',
      elaboro: '',
      matricula: '',
      tipoCirugia: 'Electiva',
      esUrgencia: false,
      genero: Gender.MALE,
      ritmo: 'SINSUSAL',
      asa: 'II',
      lee: 'I',
      mets_estimated: 4,
      mets_method: 'auto',
      khorana_total: 0,
      vienna_cats_total: 0,
      ariscat_total: 0,
      caprini: 3,
      goldman: 'I',
      detsky: 'I',
      gupta: 0.1,
      cha2ds2vasc: 0,
      hasbled: 0,
      fragilidad_score: 1,
      stopbang_total: 0,
      cancer_activo: false
    }
  });

  const { setValue } = methods;

  const openAccountModal = () => {
    setPaywallMode('account');
    setShowPaywall(true);
  };

  // Fetch credits from Supabase
  useEffect(() => {
    if (!supabase) {
      console.warn("Supabase not initialized. Using default credit values.");
      // Set defaults so the unlock flow works: 1 FREE VPO available
      setValue('paid_credits_live', 0);
      setValue('free_vpos_used_today_live', 0);
      setValue('is_vip_live', false);
      return;
    }

    const fetchCredits = async () => {
      try {
        const { data: authData } = await supabase.auth.getUser();
        const user = authData?.user;
        if (user) {
          setIsAdmin(user.email === 'mcfidel98@gmail.com');

          // Si entró con Google, el mismo permiso trae acceso a su Drive (drive.file).
          // Supabase sólo lo entrega justo después del inicio de sesión y dura ~1 h.
          const { data: sessionData } = await supabase.auth.getSession();
          const providerToken = sessionData?.session?.provider_token;
          if (providerToken && !driveToken.current) {
            driveToken.current = { token: providerToken, expiresAt: Date.now() + 55 * 60 * 1000 };
          }

          // Enlace de regalo pendiente (?regalo=...): se canjea una vez con la sesión ya abierta.
          const gift = await redeemPendingGift(supabase);
          if (gift && !(gift.ok === false && (gift as any).reason === 'sin_sesion')) notify(giftMessage(gift));

          const { data: profile, error: profileFetchErr } = await supabase
            .from('profiles')
            .select('paid_credits, free_vpos_used_today, plan_type, unlimited_until, plan_pro, full_name, cedula_profesional, verification_status, verified, last_vpo_date')
            .eq('id', user.id)
            .maybeSingle();

          let finalFullName = profile?.full_name || '';

          // If no profile exists (e.g., new Google login without trigger), create it!
          if (!profile && !profileFetchErr) {
            finalFullName = user.user_metadata?.full_name || '';
            const { data: newProfile, error: insertErr } = await supabase.from('profiles').insert({
              id: user.id,
              full_name: finalFullName,
              plan_type: 'free',
              paid_credits: 0,
              free_vpos_used_today: 0,
              verification_status: 'unverified',
              verified: false
            }).select().single();

            if (!insertErr && newProfile) {
              // We successfully created the profile.
              setValue('paid_credits_live', 0);
              setValue('free_vpos_used_today_live', 0);
              setValue('is_vip_live', false);
              setDoctorProfile({
                full_name: finalFullName,
                cedula_profesional: '',
                verification_status: 'unverified',
                verified: false,
              });
              if (finalFullName && !methods.getValues('elaboro')) {
                setValue('elaboro', finalFullName);
              }
            }
          } else if (profile) {
            // Auto-sync Google name if empty on existing but unnamed profile
            if (!finalFullName && user.user_metadata?.full_name) {
              finalFullName = user.user_metadata.full_name;
              await supabase.from('profiles').update({ full_name: finalFullName }).eq('id', user.id);
            }

            // IMPORTANT: must match the timezone used by consume_vpo_credit() in Supabase
            // ('America/Mexico_City'). Using the local/UTC date here caused a ~6h/day window
            // where the free-VPO counter shown to the doctor didn't match what the backend
            // would actually allow (reported as "free VPOs reset incorrectly").
            const today = getMexicoCityDateString();
            const isNewDay = profile.last_vpo_date && profile.last_vpo_date !== today;
            const freeUsed = isNewDay ? 0 : (profile.free_vpos_used_today || 0);

            setValue('paid_credits_live', profile.paid_credits || 0);
            setValue('free_vpos_used_today_live', freeUsed);
            setValue('is_vip_live', isUnlimited(profile));
            setValue('pro_live', profile.plan_pro === true);
            // Set doctor profile state
            setDoctorProfile({
              full_name: finalFullName,
              cedula_profesional: profile.cedula_profesional || '',
              verification_status: profile.verification_status || 'unverified',
              verified: profile.verified || false,
            });
            // FORCE LOCAL FORM TO USE ACTUAL IDENTITY FROM DB, NOT PREVIOUS CACHED
            setValue('elaboro', finalFullName || '');
            setValue('matricula', profile.cedula_profesional || '');
          } else {
            setValue('paid_credits_live', 0);
            setValue('free_vpos_used_today_live', 0);
            setValue('is_vip_live', false);
          }
        }
      } catch (err) {
        console.error("Error fetching credits:", err);
        setValue('free_vpos_used_today_live', 0);
      }
    };
    fetchCredits();

    // Subscribe to changes in profiles
    const channel = supabase
      .channel('profile_changes')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles' }, fetchCredits)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [setValue]);

  useEffect(() => {
    const savedData = localStorage.getItem('vpo_current_data');
    if (savedData) {
      try {
        const parsed = JSON.parse(savedData);
        // DONT INHERIT IDENTITIES FROM LOCALSTORAGE. THIS PREVENTS VIP/ADMIN BYPASS LEAKS
        delete parsed.is_vip_live;
        delete parsed.pro_live;
        delete parsed.paid_credits_live;
        delete parsed.free_vpos_used_today_live;
        delete parsed.elaboro;
        delete parsed.matricula;
        methods.reset(parsed);
      } catch (e) {
        console.error("Failed to load saved data", e);
      }
    }
  }, [methods]);


  // Autoguardado local. Antes se serializaba todo el formulario (con las imágenes de
  // RX y EKG en base64) en cada tecla; ahora se guarda 400 ms después de la última
  // edición y al cerrar o esconder la pestaña.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let pending: unknown = null;
    const flush = () => {
      if (timer) { clearTimeout(timer); timer = null; }
      if (pending !== null) {
        try { localStorage.setItem('vpo_current_data', JSON.stringify(pending)); } catch (e) { console.error('Autoguardado falló', e); }
        pending = null;
      }
    };
    const subscription = methods.watch((value) => {
      pending = value;
      if (timer) clearTimeout(timer);
      timer = setTimeout(flush, 400);
    });
    window.addEventListener('pagehide', flush);
    return () => {
      flush();
      subscription.unsubscribe();
      window.removeEventListener('pagehide', flush);
    };
  }, [methods]);

  // Cleanup legacy defaults that might be stuck in localStorage
  useEffect(() => {
    const currentData = methods.getValues();
    let needsReset = false;
    const cleanValues = { ...currentData };

    if (currentData.unidadMedica === 'IMSS' || currentData.unidadMedica === 'CMN SIGLO XXI') {
      cleanValues.unidadMedica = '';
      needsReset = true;
    }
    if (currentData.servicioSolicitante === 'CIRUGÍA GENERAL' || currentData.servicioSolicitante === 'MEDICINA INTERNA') {
      cleanValues.servicioSolicitante = '';
      needsReset = true;
    }

    if (needsReset) {
      methods.reset(cleanValues);
    }
  }, [methods]);


  const handleUnlockVPO = async () => {
    if (isUnlocked) return;
    setIsCheckingCredits(true);
    try {
      if (!supabase) throw new Error("Supabase is not initialized.");

      // Validamos mediante nuestra RPC en base de datos para priorizar seguridad
      const { data: allowed, error } = await supabase.rpc('consume_vpo_credit');

      if (error) {
        throw error;
      }

      if (allowed) {
        // Obtenemos los últimos valores reales refrendados
        const { data: authData } = await supabase.auth.getUser();
        if (authData?.user) {
          const { data: p } = await supabase.from('profiles').select('paid_credits, free_vpos_used_today').eq('id', authData.user.id).single();
          if (p) {
             methods.setValue('paid_credits_live', p.paid_credits || 0);
             methods.setValue('free_vpos_used_today_live', p.free_vpos_used_today || 0);
          }
        }
        setIsUnlocked(true);
      } else {
        // Sin créditos disponibles, bloquear y mostrar Paywall (Regla 5)
        setPaywallMode('paywall');
        setShowPaywall(true);
      }
    } catch (err) {
      console.error("Unlock Error:", err);
      // Evitamos by-pass en caso de error para priorizar la veracidad transaccional
      setPaywallMode('paywall');
      setShowPaywall(true);
    } finally {
      setIsCheckingCredits(false);
    }
  };

  const handlePrintPDF = async () => {
    if (!isUnlocked) {
      await handleUnlockVPO();
      return;
    }

    try {
      const doc = await generateVpoPdf();
      void autoSaveToDrive();
      const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
      if (isMobile) {
        const dateStr = new Date().toISOString().split('T')[0];
        const rawName = methods.getValues().nombre || 'Paciente';
        const safeName = rawName.replace(/[^a-zA-Z0-9]/g, '_');
        doc.save(`VPO_${safeName}_${dateStr}.pdf`);
      } else {
        doc.autoPrint();
        const blobUrl = doc.output('bloburl');
        const printWindow = window.open(blobUrl, '_blank');
        if (!printWindow || printWindow.closed) {
          notify("El navegador bloqueó la ventana; se descargó el PDF.");
          const dateStr = new Date().toISOString().split('T')[0];
          const safeName = (methods.getValues().nombre || 'Paciente').replace(/[^a-zA-Z0-9]/g, '_');
          doc.save(`VPO_${safeName}_${dateStr}.pdf`);
        }
      }
    } catch (e) {
      console.error(e);
      notify("No se pudo generar el PDF. Intenta de nuevo.");
    } finally {
      setIsCheckingCredits(false);
    }
  };

  // Token de Drive: el que vino con el inicio de sesión de Google, o uno nuevo
  // pidiendo permiso (sólo si `interactive`, porque abre una ventana de Google).
  const getDriveToken = (interactive: boolean): Promise<string | null> => {
    const cached = driveToken.current;
    if (cached && cached.expiresAt > Date.now() + 60_000) return Promise.resolve(cached.token);
    if (!interactive) return Promise.resolve(null);
    if (!window.google?.accounts) {
      notify('Google aún está cargando. Intenta de nuevo en unos segundos.');
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      try {
        const clientId = localStorage.getItem('vpo_google_client_id_v2') || DEFAULT_GOOGLE_CLIENT_ID;
        const client = window.google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: 'https://www.googleapis.com/auth/drive.file',
          callback: (tokenResponse: any) => {
            if (tokenResponse?.error || !tokenResponse?.access_token) {
              notify('Google no dio permiso para guardar en Drive.');
              resolve(null);
              return;
            }
            driveToken.current = {
              token: tokenResponse.access_token,
              expiresAt: Date.now() + (Number(tokenResponse.expires_in) || 3600) * 1000,
            };
            resolve(tokenResponse.access_token);
          },
        });
        client.requestAccessToken();
      } catch (e) {
        console.error('Drive client error:', e);
        notify('No se pudo abrir el permiso de Google.');
        resolve(null);
      }
    });
  };

  // Datos del formulario que se guardan junto al PDF (plan Pro) para reabrir la valoración.
  // Nunca se guardan los campos de cuenta (*_live) ni la identidad del médico.
  const valoracionParaGuardar = () => {
    const data: Record<string, unknown> = { ...methods.getValues() };
    for (const k of Object.keys(data)) if (k.endsWith('_live')) delete data[k];
    delete data.elaboro;
    delete data.matricula;
    delete data.driveLink;
    return { app: 'VPO Digital', version: 2, guardado: new Date().toISOString(), datos: data };
  };

  // Sube el PDF (y RX/EKG si existen) a la carpeta de Drive del médico.
  // Con el plan Pro también guarda los datos para el historial.
  const uploadToDrive = async (accessToken: string, silent = false) => {
    const folderId = await getOrCreateFolder(accessToken);
    const doc = await generateVpoPdf();
    const dateStr = new Date().toISOString().split('T')[0];
    const paciente = methods.getValues().nombre || 'Paciente';
    const safeName = paciente.replace(/[^a-zA-Z0-9]/g, '_');

    const uploaded = await uploadFileToDrive(accessToken, doc.output('blob'), `${dateStr}_${safeName}_VPO.pdf`, folderId);
    if (uploaded?.webViewLink) methods.setValue('driveLink', uploaded.webViewLink);

    const rxData = methods.getValues('rx_imagen');
    if (rxData) await uploadFileToDrive(accessToken, base64ToBlob(rxData), `${dateStr}_${safeName}_RX.png`, folderId);
    const ekgData = methods.getValues('ekg_imagen');
    if (ekgData) await uploadFileToDrive(accessToken, base64ToBlob(ekgData), `${dateStr}_${safeName}_EKG.png`, folderId);

    if (methods.getValues('pro_live')) {
      const json = new Blob([JSON.stringify(valoracionParaGuardar())], { type: 'application/json' });
      await uploadFileToDrive(accessToken, json, `${dateStr}_${safeName}_VPO.json`, folderId, {
        vpo_tipo: 'valoracion',
        ...(uploaded?.id ? { vpo_pdf: String(uploaded.id) } : {}),
        vpo_paciente: paciente.slice(0, 60),
      });
    }

    setDriveFolderUrl(`https://drive.google.com/drive/folders/${folderId}`);
    notify(silent ? 'Se guardó solo en tu Drive' : 'Guardado en Drive');
  };

  const handleDriveUpload = async () => {
    if (!isUnlocked) {
      await handleUnlockVPO();
      return;
    }
    const token = await getDriveToken(true);
    if (!token) return;
    setIsUploading(true);
    try {
      await uploadToDrive(token);
    } catch (err) {
      console.error('Drive Upload Error:', err);
      driveToken.current = null;
      notify('No se pudo guardar en Drive. Intenta de nuevo.');
    } finally {
      setIsUploading(false);
    }
  };

  // Plan Pro: al descargar el PDF también se guarda solo en Drive, si ya hay permiso.
  const autoSaveToDrive = async () => {
    if (!methods.getValues('pro_live')) return;
    const token = await getDriveToken(false);
    if (!token) {
      notify('Toca "Drive" una vez para conectar tu Drive y guardar solo.');
      return;
    }
    setIsUploading(true);
    try {
      await uploadToDrive(token, true);
    } catch (err) {
      console.error('Auto Drive Upload Error:', err);
      driveToken.current = null;
      notify('No se pudo guardar en Drive. Toca "Drive" para reintentar.');
    } finally {
      setIsUploading(false);
    }
  };

  // Reabrir una valoración del historial (plan Pro).
  const openFromHistory = (saved: any) => {
    const datos = saved?.datos;
    if (!datos || typeof datos !== 'object') {
      notify('Ese archivo no es una valoración de VPO Digital.');
      return;
    }
    const current = methods.getValues();
    const limpio: Record<string, unknown> = { ...datos };
    for (const k of Object.keys(limpio)) if (k.endsWith('_live')) delete limpio[k];
    delete limpio.elaboro;
    delete limpio.matricula;
    methods.reset({
      ...current,
      ...limpio,
      // la cuenta y la identidad siempre son las de la sesión actual
      elaboro: current.elaboro,
      matricula: current.matricula,
      paid_credits_live: current.paid_credits_live,
      free_vpos_used_today_live: current.free_vpos_used_today_live,
      is_vip_live: current.is_vip_live,
      pro_live: current.pro_live,
    } as VPOData);
    setIsUnlocked(false);
    setActiveStep(0);
    setShowHistory(false);
    notify('Valoración reabierta');
  };

  const handleWhatsApp = async () => {
    if (!isUnlocked) {
      await handleUnlockVPO();
      return;
    }

    const data = methods.getValues();
    const summary = `VALORACIÓN VPO\nPaciente: ${data.nombre}\nASA: ${data.asa}\nLee: ${data.lee}\nGoldman: ${data.goldman}\nLink: ${data.driveLink || '(Sube a Drive primero)'}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(summary)}`, '_blank');
  };

  const handleCopyNote = () => {
    if (!isUnlocked) {
      handleUnlockVPO();
      return;
    }
    const note = generateClinicalNote(methods.getValues());
    navigator.clipboard.writeText(note).then(() => {
      notify('Nota copiada');
    });
  };

  const [showCompleteProfile, setShowCompleteProfile] = useState(false);
  const [sessionData, setSessionData] = useState<any>(null);

  return (
    <AuthGuard>
      <FormProvider {...methods}>
        <div className="min-h-screen bg-slate-50 text-slate-800 font-sans pb-20 pb-bottom-nav lg:pb-0 lg:flex items-start">
          <Sidebar activeStep={activeStep} setStep={setActiveStep} isAdmin={isAdmin} />
          <div className="flex-1 min-w-0 flex flex-col min-h-screen">
            <StickyHeader
              onOpenAccount={openAccountModal}
              onOpenProfile={() => setShowProfileModal(true)}
              doctorProfile={doctorProfile}
            />
            <main className="pt-5 md:pt-8 pb-8 px-4 w-full max-w-md md:max-w-3xl lg:max-w-6xl mx-auto flex-1">
              <StepHeader activeStep={activeStep} />
              <div className={activeStep === 0 ? 'block' : 'hidden'}>
                <PatientInfo isLocked={isUnlocked} onNewPatient={() => {
                  const pCredits = methods.getValues('paid_credits_live') ?? 0;
                  const fUsedUsed = methods.getValues('free_vpos_used_today_live') ?? 0;
                  const fRem = Math.max(0, 2 - fUsedUsed);
                  
                  let msg = `⚠️ ¿Borrar todos los datos e iniciar nuevo paciente?\n\n`;
                  msg += `Créditos restantes:\n`;
                  msg += `• Gratis Hoy: ${fRem} VPO${fRem !== 1 ? 's' : ''}\n`;
                  msg += `• De Pago: ${pCredits} VPO${pCredits !== 1 ? 's' : ''}\n\n`;
                  msg += `Nota: Se mantendrá tu nombre, matrícula y unidad médica.`;

                  if (window.confirm(msg)) {
                    localStorage.removeItem('vpo_current_data');
                    
                    // Save sticky fields temporarily
                    localStorage.setItem('vpo_doctor_name', methods.getValues('elaboro') || '');
                    localStorage.setItem('vpo_doctor_cedula', methods.getValues('matricula') || '');
                    localStorage.setItem('vpo_unidad_medica', methods.getValues('unidadMedica') || '');
                    localStorage.setItem('vpo_servicio', methods.getValues('servicioSolicitante') || '');
                    
                    // Force a hard page reload to completely wipe React state and memory
                    window.location.reload();
                  }
                }} />
              </div>
              <div className={activeStep === 1 ? 'block' : 'hidden'}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6"><RiskFactors /><LabsAndVitals /></div>
              </div>
              <div className={activeStep === 2 ? 'block' : 'hidden'}><Gabinete /></div>
              <div className={activeStep === 3 ? 'block' : 'hidden'}><MedicationReconciliation /></div>
              <div className={activeStep === 4 ? 'block' : 'hidden'}>
                <RiskScales />
              </div>
              <div className={activeStep === 5 ? 'block' : 'hidden'}>
                {/* Pantalla final única: el plan se muestra una vez; la nota y el PDF salen de él */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 min-w-0">
                    <Recommendations isUnlocked={isUnlocked} onRequestUnlock={handleUnlockVPO} />
                  </div>
                  <div className="space-y-6 order-first lg:order-none lg:sticky lg:top-24 self-start no-print">
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                      <div className="flex flex-col gap-4">
                        {/* Unified Account Status + Unlock Panel */}
                        {isUnlocked ? (
                          /* ----- UNLOCKED STATE ----- */
                          <div className="w-full bg-gradient-to-r from-green-500 to-emerald-600 text-white p-4 rounded-2xl shadow-lg border border-green-400 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 bg-white/20 rounded-full flex items-center justify-center text-lg">✅</div>
                              <div>
                                <p className="font-semibold text-sm leading-none">VPO DESBLOQUEADO</p>
                                <p className="text-xs opacity-80 font-bold mt-0.5">
                                  {methods.watch('is_vip_live') ? 'Acceso VIP • Ilimitado' : `${methods.watch('paid_credits_live') ?? 0} crédito${(methods.watch('paid_credits_live') ?? 0) !== 1 ? 's' : ''} restante${(methods.watch('paid_credits_live') ?? 0) !== 1 ? 's' : ''}`}
                                </p>
                              </div>
                            </div>
                            <button onClick={openAccountModal} className="text-xs font-semibold bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-lg transition-colors">
                              Mi Cuenta
                            </button>
                          </div>
                        ) : (
                          /* ----- LOCKED STATE ----- */
                          <>
                            {/* Compact credits info row */}
                            <button
                              onClick={openAccountModal}
                              className="w-full flex items-center justify-between px-4 py-2.5 bg-slate-50 hover:bg-blue-50 rounded-xl border border-slate-200 hover:border-clinical-navy transition-all group text-left"
                            >
                              <span className="text-xs font-semibold text-slate-500 group-hover:text-clinical-navy transition-colors">
                                {methods.watch('is_vip_live') ? (
                                  <span className="flex items-center gap-1.5"><span className="bg-clinical-navy text-white text-xs px-1.5 py-0.5 rounded-full">VIP</span> Acceso Ilimitado</span>
                                ) : (
                                  <>💳 {methods.watch('paid_credits_live') ?? 0} VPOs pagados · {(methods.watch('free_vpos_used_today_live') ?? 0) < 2 ? `${2 - (methods.watch('free_vpos_used_today_live') ?? 0)} FREE` : 'sin cortesía'}</>
                                )}
                              </span>
                              <span className="text-xs text-clinical-navy font-semibold opacity-0 group-hover:opacity-100 transition-opacity">Ver cuenta →</span>
                            </button>

                            {/* Main unlock button */}
                            <button
                              onClick={handleUnlockVPO}
                              disabled={isCheckingCredits}
                              className={`w-full bg-clinical-navy text-white py-5 rounded-2xl font-semibold text-lg flex flex-col items-center justify-center gap-1 transition-all shadow-xl shadow-clinical-navy/20 ${isCheckingCredits ? 'opacity-70 cursor-wait' : 'hover:scale-[1.02] hover:brightness-110 active:scale-[0.98]'}`}>
                              <div className="flex items-center gap-2">
                                <ClipboardCheck size={24} />
                                <span>DESBLOQUEAR VPO</span>
                              </div>
                              <span className="text-xs opacity-70 font-bold">
                                {(methods.watch('free_vpos_used_today_live') ?? 0) < 2 ? 'Usar cortesía gratuita del día' : `Usar 1 crédito (${methods.watch('paid_credits_live') ?? 0} disponibles)`}
                              </span>
                            </button>
                          </>
                        )}

                        <button
                          onClick={handlePrintPDF}
                          disabled={isCheckingCredits}
                          className={`w-full ${isUnlocked ? 'bg-clinical-navy' : 'bg-slate-300'} text-white py-4 rounded-2xl font-semibold text-lg flex flex-col items-center justify-center gap-1 transition-all ${isUnlocked ? 'hover:scale-[1.02] hover:brightness-110' : 'cursor-not-allowed'} ${isCheckingCredits ? 'opacity-70 cursor-wait' : ''}`}>
                          <div className="flex items-center gap-2">
                            <Printer size={20} />
                            <span>DESCARGAR PDF</span>
                          </div>
                        </button>

                        <button
                          onClick={handleCopyNote}
                          className={`w-full py-3 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 border-2 transition-all ${isUnlocked ? 'border-green-600 text-green-700 hover:bg-green-50' : 'border-slate-200 text-slate-400 cursor-not-allowed'}`}>
                          <Copy size={18} />
                          <span>COPIAR NOTA MÉDICA</span>
                        </button>

                        <div className="grid grid-cols-2 gap-4">
                          <button
                            onClick={handleDriveUpload}
                            disabled={isUploading || isCheckingCredits}
                            className={`flex flex-col items-center justify-center gap-2 p-4 rounded-xl border-2 transition-all group ${isUnlocked ? 'border-slate-100 hover:border-clinical-navy hover:bg-slate-50' : 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'} ${isUploading ? 'cursor-wait' : ''}`}
                          >
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${isUnlocked ? 'bg-slate-100 group-hover:bg-clinical-navy group-hover:text-white text-slate-600' : 'bg-slate-200 text-slate-400'}`}>
                              {isUploading ? <Loader2 size={20} className="animate-spin" /> : <Save size={20} />}
                            </div>
                            <span className={`text-xs font-semibold ${isUnlocked ? 'text-slate-600 group-hover:text-clinical-navy' : 'text-slate-400'}`}>Drive</span>
                          </button>

                          <button
                            onClick={handleWhatsApp}
                            className={`flex flex-col items-center justify-center gap-2 p-4 rounded-xl border-2 transition-all group ${isUnlocked ? 'border-slate-100 hover:border-[#25D366] hover:bg-green-50' : 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'}`}
                          >
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${isUnlocked ? 'bg-slate-100 group-hover:bg-[#25D366] group-hover:text-white text-slate-600' : 'bg-slate-200 text-slate-400'}`}>
                              <MessageCircle size={20} />
                            </div>
                            <span className={`text-xs font-semibold ${isUnlocked ? 'text-slate-600 group-hover:text-[#25D366]' : 'text-slate-400'}`}>WhatsApp</span>
                          </button>
                        </div>
                        {methods.watch('pro_live') && (
                          <button
                            onClick={() => setShowHistory(true)}
                            className="w-full py-3 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 border-2 border-slate-200 text-clinical-navy hover:bg-slate-50 transition-all">
                            <span>HISTORIAL DE VALORACIONES</span>
                          </button>
                        )}
                        {driveFolderUrl && (
                          <a href={driveFolderUrl} target="_blank" rel="noopener noreferrer" className="text-center text-xs font-bold text-clinical-navy hover:underline">
                            Abrir carpeta en Drive
                          </a>
                        )}
                      </div>
                    </div>
                    <LogoUploader />
                  </div>
                </div>
                <details className="mt-6 bg-slate-50 rounded-2xl border border-slate-200 no-print">
                  <summary className="cursor-pointer px-5 py-4 text-sm font-semibold text-clinical-navy">Ver vista previa del PDF</summary>
                  <div className="px-3 pb-3">
                  {/* Preview Section: blurred until unlocked */}
                  <div className="relative bg-white p-4 rounded-xl border w-full h-[600px] sm:h-[850px] overflow-auto scrollbar-thin scrollbar-thumb-slate-200 group">
                    {/* Lock overlay - only shown when NOT unlocked */}
                    {!isUnlocked && (
                      <>
                        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center pointer-events-none">
                          <div className="bg-white/90 backdrop-blur-sm px-8 py-5 rounded-2xl border border-slate-100 shadow-2xl flex flex-col items-center gap-2">
                            <ClipboardCheck size={32} className="text-clinical-navy" />
                            <span className="text-clinical-navy font-semibold text-lg">DESBLOQUEA PARA PREVISUALIZAR</span>
                            <span className="text-xs text-slate-500 font-bold text-center">Presiona "Desbloquear VPO" para ver<br />y exportar el reporte</span>
                          </div>
                        </div>
                        {/* Watermark Pattern Layer */}
                        <div className="absolute inset-0 z-0 pointer-events-none opacity-[0.03] select-none flex flex-wrap gap-20 justify-center items-center overflow-hidden rotate-[-25deg]">
                          {Array(15).fill(0).map((_, i) => (
                            <span key={i} className="text-5xl font-semibold text-clinical-navy whitespace-nowrap">VPO DIGITAL • VISTA PRELIMINAR • </span>
                          ))}
                        </div>
                      </>
                    )}

                    <div className={`transform scale-[0.4] sm:scale-[0.6] lg:scale-[0.85] xl:scale-[0.95] origin-top transition-all duration-700 ${!isUnlocked ? 'blur-[5px] select-none pointer-events-none' : 'blur-0'}`} style={{ minHeight: '100%' }}>
                      <PrintView />
                    </div>
                  </div>

                  </div>
                </details>
              </div>
              <StepFooter activeStep={activeStep} setStep={setActiveStep} />
              {isAdmin && (
                <div className={activeStep === 8 ? 'block h-full' : 'hidden'}><Suspense fallback={null}><AdminPanel /></Suspense></div>
              )}
            </main>
          </div>
        </div>
        {toast && <div role="status" className="fixed bottom-24 mb-[env(safe-area-inset-bottom)] left-1/2 -translate-x-1/2 max-w-[90vw] text-center bg-gray-900 text-white px-6 py-3 rounded-full z-50 text-sm font-bold shadow-lg">{toast}</div>}
        <BottomNav activeStep={activeStep} setStep={setActiveStep} isAdmin={isAdmin} />

        {/* Hidden Container for high-res PDF generation - THIS IS THE ONLY ONE WITH IDs print-page-1/2 */}
        <div id="print-content" style={{
          position: 'fixed',
          left: '-10000px',
          top: '0',
          width: '794px',
          zIndex: -1000
        }}>
          <PrintView isPrintMode={true} />
        </div>

        {showHistory && (
          <Suspense fallback={null}>
            <HistoryModal getToken={getDriveToken} onOpen={openFromHistory} onClose={() => setShowHistory(false)} />
          </Suspense>
        )}

        {showPaywall && (
          <Suspense fallback={null}>
            <PaywallModal isOpen={showPaywall} onClose={() => setShowPaywall(false)} mode={paywallMode} />
          </Suspense>
        )}

        {showProfileModal && (
          <Suspense fallback={null}>
          <DoctorProfileModal
            profile={doctorProfile}
            onClose={() => setShowProfileModal(false)}
            onVerificationSubmitted={() => {
              // Refresh profile after submission
              setDoctorProfile(prev => prev ? { ...prev, verification_status: 'pending' } : prev);
            }}
          />
          </Suspense>
        )}

        {showCompleteProfile && sessionData?.user && (
          <CompleteProfileModal
            session={sessionData}
            defaultName={doctorProfile?.full_name || sessionData.user.user_metadata?.full_name}
            onComplete={(newName, newCedula) => {
              setDoctorProfile(prev => prev ? { ...prev, full_name: newName, cedula_profesional: newCedula } : {
                full_name: newName,
                cedula_profesional: newCedula,
                verification_status: 'unverified',
                verified: false
              });
              setValue('elaboro', newName);
              setValue('matricula', newCedula);
              setShowCompleteProfile(false);
            }}
          />
        )}
      </FormProvider>
    </AuthGuard>
  );
};

export default App;