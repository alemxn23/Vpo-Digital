import React, { useEffect } from 'react';
import { useFormContext } from 'react-hook-form';
import { VPOData } from '../types';
import { useVpoValues } from '../hooks/useVpoValues';
import {
    AlertCircle, Cigarette, Heart, Activity, Brain, ShieldAlert,
    ChevronDown, ChevronUp, Wind, Droplets, FlaskConical, Stethoscope
} from 'lucide-react';

// --- ACCORDION CARD COMPONENT ---
interface RiskAccordionProps {
    label: string;
    name: keyof VPOData;
    icon?: React.ElementType;
    children?: React.ReactNode;
    warningIf?: boolean;
}

const RiskAccordion = ({
    label,
    name,
    icon: Icon,
    children,
    warningIf
}: RiskAccordionProps) => {
    const { register } = useFormContext<VPOData>();
    const { watch } = useVpoValues();
    const isOpen = watch(name) as boolean;

    return (
        <div className={`rounded-xl transition-all duration-200 overflow-hidden ${isOpen ? 'col-span-full border border-clinical-navy bg-white shadow-sm' : ''}`}>
            <label className={`flex items-center gap-2 min-h-[48px] px-3 cursor-pointer select-none rounded-xl ${isOpen ? 'bg-clinical-navy text-white rounded-b-none' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>
                <input type="checkbox" {...register(name)} className="sr-only" />
                {Icon && <Icon size={16} className={isOpen ? 'text-white' : 'text-slate-400'} />}
                <span className="text-sm font-medium leading-tight flex-1">{label}</span>
                {isOpen && warningIf && <AlertCircle size={16} className="text-amber-300" />}
                {isOpen ? <ChevronUp size={16} /> : <span className="text-lg leading-none text-slate-400">+</span>}
            </label>

            {/* Detalle: solo aparece cuando el antecedente está marcado */}
            {isOpen && (
                <div className="p-4 bg-white space-y-3">
                    {children}
                </div>
            )}
        </div>
    );
};

// Pregunta rápida de capacidad funcional. Usa los mismos valores de la escala de METs:
// subir un piso de escaleras = 4 METs; no poder = menos de 4 (2). "No sé" deja el cálculo automático.
const MetsQuestion = () => {
    const { setValue } = useFormContext<VPOData>();
    const { watch } = useVpoValues();
    const method = watch('mets_method');
    const mets = watch('mets_estimated');
    const answer = method === 'manual' ? (mets >= 4 ? 'si' : 'no') : 'auto';
    const opts = [
        { k: 'si', t: 'Sí', on: () => { if (!(method === 'manual' && mets >= 4)) { setValue('mets_estimated', 4, { shouldDirty: true }); } setValue('mets_method', 'manual', { shouldDirty: true }); } },
        { k: 'no', t: 'No', on: () => { setValue('mets_estimated', 2, { shouldDirty: true }); setValue('mets_method', 'manual', { shouldDirty: true }); } },
        { k: 'auto', t: 'No sé', on: () => setValue('mets_method', 'auto', { shouldDirty: true }) },
    ];
    return (
        <div className="col-span-full mt-2 bg-white p-4 border border-slate-200 rounded-xl">
            <p className="text-base font-medium text-slate-800">¿Sube un piso de escaleras sin detenerse?</p>
            <p className="text-sm text-slate-500 mt-0.5">Sí equivale a 4 METs o más.</p>
            <div className="mt-3 grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
                {opts.map(o => (
                    <button key={o.k} type="button" onClick={o.on}
                        className={`h-11 rounded-lg text-base font-medium transition-colors ${answer === o.k ? 'bg-white shadow-sm text-clinical-navy' : 'text-slate-500'}`}>{o.t}</button>
                ))}
            </div>
        </div>
    );
};

const RiskFactors: React.FC = () => {
    const { register, setValue } = useFormContext<VPOData>();
    const { watch } = useVpoValues();

    // Logic dependencies for Smoking Index
    const cigarros = watch('cigarrosDia');
    const anios = watch('aniosFumando');
    const tabaquismo = watch('tabaquismo');

    // Smoking Index Calculation
    useEffect(() => {
        if (tabaquismo && cigarros > 0 && anios > 0) {
            const it = parseFloat(((cigarros * anios) / 20).toFixed(1));
            // FIXED: Handle NaN and check before setting
            const currentIT = watch('indiceTabaquico');
            if (currentIT !== it && !(isNaN(currentIT) && isNaN(it))) {
                setValue('indiceTabaquico', it);
            }
            let riesgo = "Leve";
            if (it >= 10 && it < 20) riesgo = "Moderado";
            if (it >= 20) riesgo = "Intenso (Alto Riesgo EPOC)";
            if (watch('riesgoEPOC') !== riesgo) {
                setValue('riesgoEPOC', riesgo);
            }
        } else {
            if (watch('indiceTabaquico') !== 0) setValue('indiceTabaquico', 0);
            if (watch('riesgoEPOC') !== "") setValue('riesgoEPOC', "");
        }
    }, [tabaquismo, cigarros, anios, setValue, watch]);

    return (
        <div className="space-y-4">
            <p className="text-sm text-slate-500 px-1">Toca solo lo que tenga. Lo demás se da por negado.</p>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">

                {/* 1. TABAQUISMO */}
                <RiskAccordion label="Tabaquismo" name="tabaquismo" icon={Cigarette} warningIf={(watch('indiceTabaquico') || 0) >= 20}>
                    <div className="bg-gray-50 p-3 rounded-lg border border-gray-100">
                        <h4 className="text-xs font-bold text-gray-500 mb-2">Calculadora Índice Tabáquico</h4>
                        <div className="flex gap-3">
                            <div className="flex-1">
                                <label className="text-xs text-gray-400">Cigarros/día</label>
                                <input type="number" inputMode="numeric" {...register('cigarrosDia', { valueAsNumber: true })} className="w-full p-2 border rounded text-center font-bold" />
                            </div>
                            <div className="flex-1">
                                <label className="text-xs text-gray-400">Años fumando</label>
                                <input type="number" inputMode="numeric" {...register('aniosFumando', { valueAsNumber: true })} className="w-full p-2 border rounded text-center font-bold" />
                            </div>
                        </div>
                        <div className="mt-2 flex justify-between items-center">
                            <span className="text-xs font-bold text-slate-600">IT: {watch('indiceTabaquico')}</span>
                            <span className={`text-xs font-bold ${watch('indiceTabaquico') >= 20 ? 'text-red-600' : 'text-green-600'}`}>
                                {watch('riesgoEPOC')}
                            </span>
                        </div>
                    </div>
                </RiskAccordion>

                {/* 2. ALERGIAS */}
                <RiskAccordion label="Alergias" name="alergicos" icon={AlertCircle} warningIf={watch('alergicos')}>
                    <div>
                        <label className="text-xs font-bold text-gray-500">Detalle de Alergias</label>
                        <textarea
                            {...register('alergicosDetalle')}
                            rows={2}
                            placeholder="Medicamentos, alimentos, látex..."
                            className="w-full mt-1 p-2 border rounded-lg text-sm focus:ring-2 focus:ring-clinical-navy outline-none bg-gray-50"
                        />
                        {watch('alergicos') && !watch('alergicosDetalle') && (
                            <p className="text-xs text-amber-600 font-bold mt-1">⚠️ Especifique las alergias detectadas.</p>
                        )}
                    </div>
                </RiskAccordion>

                {/* 3. HIPERTENSIÓN (HTA) */}
                <RiskAccordion label="Hipertensión" name="hta" icon={Activity} warningIf={watch('hta_control') === 'descontrolada'}>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="text-xs font-bold text-gray-500">Estado Actual</label>
                            <select {...register('hta_control')} className="w-full mt-1 p-2 border rounded-lg text-sm bg-white">
                                <option value="controlada">Controlada</option>
                                <option value="descontrolada">Descontrolada {'>'} 140/90 (ASA III)</option>
                            </select>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-500">Tiempo Dx (Años)</label>
                            <input {...register('hta_tiempo')} className="w-full mt-1 p-2 border rounded-lg text-sm" placeholder="#" />
                        </div>
                    </div>
                </RiskAccordion>

                {/* 4. DIABETES */}
                <RiskAccordion label="Diabetes" name="diabetes" icon={Droplets}>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="text-xs font-bold text-gray-500">Tipo</label>
                            <select {...register('diabetesTipo')} className="w-full mt-1 p-2 border rounded-lg text-sm bg-white">
                                <option value="2">Tipo 2</option>
                                <option value="1">Tipo 1</option>
                            </select>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-500">Tiempo Dx (Años)</label>
                            <input {...register('diabetesTiempo')} className="w-full mt-1 p-2 border rounded-lg text-sm" placeholder="#" />
                        </div>
                    </div>
                    <label className="flex items-center gap-2 mt-2 p-2 border rounded bg-orange-50 border-orange-100 cursor-pointer">
                        <input type="checkbox" {...register('usaInsulina')} className="w-4 h-4 text-orange-600 rounded" />
                        <span className="text-sm font-bold text-orange-800">¿Requiere Insulina?</span>
                    </label>
                </RiskAccordion>

                {/* 5. CARDIOPATÍA ISQUÉMICA */}
                <RiskAccordion
                    label="Cardiopatía isquémica"
                    name="cardiopatiaIsquemica"
                    icon={Heart}
                    warningIf={watch('cardio_tipo_evento') === 'iam' || watch('cardio_tipo_evento') === 'angina_inestable'}
                >
                    <div className="space-y-3">
                        <div>
                            <label className="text-xs font-bold text-gray-500">Evento más reciente</label>
                            <select {...register('cardio_tipo_evento')} className="w-full mt-1 p-2 border rounded-lg text-sm bg-white">
                                <option value="angina_estable">Angina Estable (CCS I-II)</option>
                                <option value="angina_inestable">Angina Inestable (CCS III-IV) [+10 Detsky]</option>
                                <option value="iam">Infarto Agudo de Miocardio (IAM)</option>
                            </select>
                        </div>

                        <div>
                            <label className="text-xs font-bold text-gray-500 flex items-center gap-1">
                                Fecha del Último Evento <span className="text-red-500">*Crítico</span>
                            </label>
                            <input type="date" {...register('cardio_fecha_evento')} className="w-full mt-1 p-2 border rounded-lg text-sm" />
                            <p className="text-xs text-gray-400 mt-1">Si es IAM {'<'} 6 meses = Alto Riesgo (Goldman/Detsky)</p>
                        </div>

                        {/* STENT INPUTS */}
                        <label className="flex items-center gap-2 mt-2 p-2 border rounded bg-indigo-50 border-indigo-100 cursor-pointer">
                            <input type="checkbox" {...register('cardio_stent')} className="w-4 h-4 text-indigo-600 rounded" />
                            <span className="text-sm font-bold text-indigo-900">Portador de Stent Coronario</span>
                        </label>
                        {watch('cardio_stent') && (
                            <div className="pl-4 mt-2 grid grid-cols-2 gap-2 p-2 bg-indigo-50/50 rounded-lg">
                                <div>
                                    <label className="text-xs font-bold text-gray-500">Fecha Colocación</label>
                                    <input type="date" {...register('stent_fecha_colocacion')} className="w-full mt-1 p-2 border rounded-lg text-sm" />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-500">Tipo de Stent</label>
                                    <select {...register('stent_tipo')} className="w-full mt-1 p-2 border rounded-lg text-sm bg-white">
                                        <option value="DES">Farmacoactivo (DES)</option>
                                        <option value="BMS">Metálico (BMS)</option>
                                    </select>
                                </div>
                                <div className="col-span-2">
                                    <label className="text-xs font-bold text-gray-500">Indicación del Stent</label>
                                    <select {...register('stent_indicacion')} className="w-full mt-1 p-2 border rounded-lg text-sm bg-white">
                                        <option value="">No registrada (se asume SCA)</option>
                                        <option value="sca">Síndrome coronario agudo (≥ 12 meses para cirugía electiva)</option>
                                        <option value="cronica">Enfermedad coronaria crónica (≥ 6 meses)</option>
                                    </select>
                                </div>
                            </div>
                        )}
                    </div>
                </RiskAccordion>

                {/* 6. INSUFICIENCIA CARDIACA */}
                <RiskAccordion label="Insuficiencia cardiaca" name="icc" icon={Heart}>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="text-xs font-bold text-gray-500">Clase (NYHA)</label>
                            <select {...register('icc_nyha')} className="w-full mt-1 p-2 border rounded-lg text-sm bg-white">
                                <option value="I">I (Sin disnea)</option>
                                <option value="II">II (Esfuerzos moderados)</option>
                                <option value="III">III (Esfuerzos leves)</option>
                                <option value="IV">IV (Reposo)</option>
                            </select>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-500">Evolución</label>
                            <select {...register('icc_evolucion')} className="w-full mt-1 p-2 border rounded-lg text-sm bg-white">
                                <option value="cronica_comp">Crónica Compensada</option>
                                <option value="cronica_descomp">Crónica Descompensada</option>
                                <option value="aguda">Aguda / Debut</option>
                            </select>
                        </div>
                    </div>
                    <div className="mt-2 border-t pt-2">
                        <label className="flex items-center gap-2 mb-2">
                            <input type="checkbox" {...register('icc_historia_eap')} className="w-4 h-4 text-clinical-navy rounded" />
                            <span className="text-xs font-bold text-slate-700">Antecedente Edema Agudo Pulmón (EAP)</span>
                        </label>
                        {watch('icc_historia_eap') && (
                            <div className="pl-6">
                                <label className="text-xs font-bold text-gray-500">Fecha Último EAP</label>
                                <input type="date" {...register('icc_fecha_eap')} className="w-full mt-1 p-2 border rounded-lg text-sm" />
                                <span className="text-xs text-red-500">Si es {'<'} 1 semana = +10 Pts Detsky</span>
                            </div>
                        )}
                    </div>
                </RiskAccordion>

                {/* 7. ARRITMIAS */}
                <RiskAccordion label="Arritmia" name="arritmias" icon={Activity}>
                    <div className="space-y-3">
                        <div>
                            <label className="text-xs font-bold text-gray-500">Tipo</label>
                            <select {...register('arritmia_tipo')} className="w-full mt-1 p-2 border rounded-lg text-sm bg-white">
                                <option value="fa">Fibrilación Auricular (FA)</option>
                                <option value="flutter">Flutter Auricular</option>
                                <option value="bloqueo">Bloqueo AV (II/III)</option>
                                <option value="tsv">Taquicardia Supraventricular</option>
                                <option value="extrasistoles">Extrasístoles Ventriculares</option>
                                <option value="otra">Otra</option>
                            </select>
                        </div>
                        <label className="flex items-center gap-2 p-2 bg-blue-50 border border-blue-100 rounded">
                            <input type="checkbox" {...register('marcapasos')} className="w-4 h-4 text-clinical-navy rounded" />
                            <span className="text-xs font-bold text-slate-700">Portador de Marcapasos / DAI</span>
                        </label>
                    </div>
                </RiskAccordion>

                {/* 8. VALVULOPATÍAS */}
                <RiskAccordion
                    label="Valvulopatía"
                    name="valvulopatia"
                    icon={Heart}
                    warningIf={watch('valvula_afectada') === 'aortica' && watch('valvula_patologia') === 'estenosis' && watch('valvula_severidad') === 'severa'}
                >
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="text-xs font-bold text-gray-500">Válvula</label>
                            <select {...register('valvula_afectada')} className="w-full mt-1 p-2 border rounded-lg text-sm bg-white">
                                <option value="aortica">Aórtica</option>
                                <option value="mitral">Mitral</option>
                                <option value="tricuspide">Tricúspide</option>
                                <option value="pulmonar">Pulmonar</option>
                            </select>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-500">Patología</label>
                            <select {...register('valvula_patologia')} className="w-full mt-1 p-2 border rounded-lg text-sm bg-white">
                                <option value="estenosis">Estenosis</option>
                                <option value="insuficiencia">Insuficiencia</option>
                                <option value="doble">Doble Lesión</option>
                            </select>
                        </div>
                        <div className="col-span-2">
                            <label className="text-xs font-bold text-gray-500">Severidad</label>
                            <select {...register('valvula_severidad')} className="w-full mt-1 p-2 border rounded-lg text-sm bg-white font-bold text-slate-700">
                                <option value="leve">Leve</option>
                                <option value="moderada">Moderada</option>
                                <option value="severa">Severa / Crítica</option>
                            </select>
                            {watch('valvula_severidad') === 'severa' && watch('valvula_afectada') === 'aortica' && (
                                <span className="text-xs text-red-600 block mt-1 font-bold">ALERTA: Estenosis Aórtica Severa = Alto Riesgo (Goldman/Detsky)</span>
                            )}
                        </div>
                        {/* PROSTHESIS CHECKBOX */}
                        <div className="col-span-2">
                            <label className="flex items-center gap-2 mt-2 p-2 bg-slate-50 border border-slate-200 rounded cursor-pointer">
                                <input type="checkbox" {...register('valvula_protesis')} className="w-4 h-4 text-clinical-navy rounded" />
                                <span className="text-xs font-bold text-slate-700">Portador de Prótesis Valvular</span>
                            </label>
                        </div>
                    </div>
                </RiskAccordion>

                {/* --- DATOS ECOCARDIOGRÁFICOS (CONDITIONAL) --- */}
                {(watch('icc') || watch('valvulopatia') || ['vascular', 'aortic', 'amputation', 'cardiac'].includes(watch('gupta_surgical_site'))) && (
                    <div className="bg-blue-50 border border-blue-200 rounded-xl mt-2 overflow-hidden shadow-sm">
                        <div className="bg-blue-100/50 p-3 border-b border-blue-200 flex items-center gap-2">
                            <Activity className="text-blue-700" size={18} />
                            <h3 className="text-sm font-bold text-blue-900">Módulo Ecocardiográfico</h3>
                        </div>
                        <div className="p-3 space-y-3">
                            {/* FEVI */}
                            <div>
                                <label className="text-xs font-bold text-gray-500">FEVI (%)</label>
                                <div className="flex items-center gap-3">
                                    <input
                                        type="number"
                                        inputMode="numeric"
                                        {...register('eco_fevi', { valueAsNumber: true })}
                                        className="w-20 p-2 border border-blue-200 rounded text-center font-bold text-blue-900 focus:ring-2 focus:ring-blue-400 outline-none"
                                        placeholder="60"
                                    />
                                    <span className="text-xs text-gray-500 font-medium italic">Fracción de Eyección Ventrículo Izquierdo</span>
                                </div>
                                {(watch('eco_fevi') || 60) < 35 && (
                                    <p className="text-xs text-red-600 font-bold mt-1">
                                        ⚠️ FEVI MUY BAJA: Riesgo Choque Cardiogénico.
                                    </p>
                                )}
                            </div>

                            {/* CHECKBOXES */}
                            <div className="grid grid-cols-2 gap-2">
                                <label className="flex items-center gap-2 p-2 bg-white border border-blue-100 rounded cursor-pointer hover:bg-blue-50 transition-colors">
                                    <input type="checkbox" {...register('eco_disfuncion_diastolica')} className="w-4 h-4 text-blue-600 rounded" />
                                    <span className="text-xs font-bold text-slate-700">Disfunción Diastólica</span>
                                </label>
                                <label className="flex items-center gap-2 p-2 bg-white border border-blue-100 rounded cursor-pointer hover:bg-blue-50 transition-colors">
                                    <input type="checkbox" {...register('eco_psap_elevada')} className="w-4 h-4 text-blue-600 rounded" />
                                    <span className="text-xs font-bold text-slate-700">PSAP {'>'} 45mmHg</span>
                                </label>
                            </div>

                            {/* VALVULOPATIA */}
                            <div>
                                <label className="text-xs font-bold text-gray-500">Valvulopatía Significativa (Eco)</label>
                                <select {...register('eco_valvulopatia')} className="w-full mt-1 p-2 border border-blue-200 rounded text-xs bg-white focus:ring-2 focus:ring-blue-400 outline-none font-bold">
                                    <option value="ninguna">Ninguna / No Significativa</option>
                                    <option value="estenosis_aortica_severa">Estenosis Aórtica Severa</option>
                                    <option value="insuficiencia_mitral_severa">Insuficiencia Mitral Severa</option>
                                </select>
                            </div>
                        </div>
                    </div>
                )}

                {/* 9. NEUROLOGÍA (EVC) */}
                <RiskAccordion label="EVC" name="evc" icon={Brain}>
                    <div className="space-y-3">
                        <div>
                            <label className="text-xs font-bold text-gray-500">Fecha del Evento</label>
                            <input type="date" {...register('evc_fecha')} className="w-full mt-1 p-2 border rounded-lg text-sm" />
                            <p className="text-xs text-gray-400 mt-1">
                                Si {'<'} 3 meses = ASA IV (Diferir Electiva). Si {'<'} 1 mes = Caprini +5.
                            </p>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-xs font-bold text-gray-500">Tipo</label>
                                <select {...register('evc_tipo')} className="w-full mt-1 p-2 border rounded-lg text-sm bg-white">
                                    <option value="isquemico">Isquémico</option>
                                    <option value="hemorragico">Hemorrágico</option>
                                    <option value="ait">AIT (Transitorio)</option>
                                </select>
                            </div>
                        </div>
                        <label className="flex items-center gap-2">
                            <input type="checkbox" {...register('evc_secuelas')} className="w-4 h-4 text-clinical-navy rounded" />
                            <span className="text-xs font-bold text-slate-700">Secuelas Neurológicas / Motoras</span>
                        </label>
                    </div>
                </RiskAccordion>

                {/* 10. NEUMOPATÍA */}
                <RiskAccordion label="EPOC, asma u otra neumopatía" name="neumopatia" icon={Wind}>
                    <div className="space-y-3">
                        <div>
                            <label className="text-xs font-bold text-gray-500">Patología</label>
                            <select {...register('neumo_tipo')} className="w-full mt-1 p-2 border rounded-lg text-sm bg-white">
                                <option value="epoc">EPOC (Enfisema/Bronquitis)</option>
                                <option value="asma">ASMA</option>
                                <option value="saohs">SAOHS (Apnea del Sueño)</option>
                                <option value="fibrosis">Fibrosis Pulmonar / Intersticial</option>
                                <option value="otra">Otra</option>
                            </select>
                            {watch('neumo_tipo') === 'saohs' && (
                                <div className="mt-1 p-2 bg-amber-50 text-amber-800 text-xs rounded border border-amber-200">
                                    ⚠️ Alerta: Riesgo Vía Aérea Difícil + Hipoxia post-extubación.
                                </div>
                            )}
                        </div>
                        <label className="flex items-center gap-2 p-2 border rounded">
                            <input type="checkbox" {...register('neumo_o2')} className="w-4 h-4 text-clinical-navy rounded" />
                            <span className="text-xs font-bold text-slate-700">Uso de Oxígeno Domiciliario</span>
                        </label>
                    </div>
                </RiskAccordion>

                {/* 10.1 Vía Aérea y Sueño (STOP-BANG) - Conditional */}
                {((parseFloat(watch('imc') as any) || 0) > 30 || watch('diagnosed_osa') || watch('neumo_tipo') === 'saohs') && (
                    <div className="border border-blue-200 rounded-xl bg-blue-50/50 overflow-hidden">
                        <label className="flex items-center gap-2 p-4 text-blue-900 font-bold text-sm">
                            <Wind size={20} /> Vía Aérea y Sueño (STOP-BANG)
                        </label>
                        <div className="px-4 pb-4 space-y-3">
                            <div className="bg-white p-3 rounded-lg border border-blue-100 text-xs shadow-sm">
                                <p className="font-bold text-gray-500 mb-2">Puntos Automáticos (Detectados):</p>
                                <div className="grid grid-cols-2 gap-2 text-slate-700">
                                    <div className={(parseFloat(watch('imc') as any) || 0) > 35 ? 'font-bold text-red-600' : ''}>• IMC &gt; 35</div>
                                    <div className={(parseFloat(watch('edad') as any) || 0) > 50 ? 'font-bold text-red-600' : ''}>• Edad &gt; 50</div>
                                    <div className={watch('hta') ? 'font-bold text-red-600' : ''}>• Hipertensión</div>
                                    <div className={watch('genero') === 'Masc' ? 'font-bold text-red-600' : ''}>• Género Masc.</div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <label className={`flex items-center gap-2 p-3 bg-white border rounded-lg cursor-pointer transition-colors ${watch('stopBang_snoring') ? 'border-blue-400 bg-blue-50' : 'border-gray-200 hover:border-blue-300'}`}>
                                    <input type="checkbox" {...register('stopBang_snoring')} className="w-4 h-4 text-clinical-navy rounded" />
                                    <div>
                                        <span className="text-xs font-bold block text-slate-800">Ronquido (Snoring)</span>
                                        <span className="text-xs text-gray-500">¿Ronca fuerte?</span>
                                    </div>
                                </label>

                                <label className={`flex items-center gap-2 p-3 bg-white border rounded-lg cursor-pointer transition-colors ${watch('stopBang_tired') ? 'border-blue-400 bg-blue-50' : 'border-gray-200 hover:border-blue-300'}`}>
                                    <input type="checkbox" {...register('stopBang_tired')} className="w-4 h-4 text-clinical-navy rounded" />
                                    <div>
                                        <span className="text-xs font-bold block text-slate-800">Cansancio (Tired)</span>
                                        <span className="text-xs text-gray-500">¿Cansado o con sueño durante el día?</span>
                                    </div>
                                </label>

                                <label className={`flex items-center gap-2 p-3 bg-white border rounded-lg cursor-pointer transition-colors ${watch('stopBang_observed') ? 'border-blue-400 bg-blue-50' : 'border-gray-200 hover:border-blue-300'}`}>
                                    <input type="checkbox" {...register('stopBang_observed')} className="w-4 h-4 text-clinical-navy rounded" />
                                    <div>
                                        <span className="text-xs font-bold block text-slate-800">Observado (Observed)</span>
                                        <span className="text-xs text-gray-500">¿Alguien le ha visto dejar de respirar?</span>
                                    </div>
                                </label>

                                <label className={`flex items-center gap-2 p-3 bg-white border rounded-lg cursor-pointer transition-colors ${watch('stopBang_neck') ? 'border-blue-400 bg-blue-50' : 'border-gray-200 hover:border-blue-300'}`}>
                                    <input type="checkbox" {...register('stopBang_neck')} className="w-4 h-4 text-clinical-navy rounded" />
                                    <div>
                                        <span className="text-xs font-bold block text-slate-800">Cuello (Neck)</span>
                                        <span className="text-xs text-gray-500">¿&gt; 40cm (o talla camisa &gt; 16)?</span>
                                    </div>
                                </label>
                            </div>
                        </div>
                    </div>
                )}

                {/* 10.2 Geriatría (Fragilidad) - Conditional */}
                {watch('edad') >= 65 && (
                    <div className="border border-orange-200 rounded-xl bg-orange-50/50 overflow-hidden">
                        <label className="flex items-center gap-2 p-4 text-orange-900 font-bold text-sm">
                            <Activity size={20} /> Geriatría y Fragilidad
                        </label>
                        <div className="px-4 pb-4">
                            <label className="text-xs font-bold text-gray-500 block mb-2">Escala Clínica de Fragilidad (CFS)</label>
                            <select
                                {...register('fragilidad_score', { valueAsNumber: true })}
                                className="w-full p-2 border border-orange-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-orange-300 outline-none"
                            >
                                <option value="1">1. Muy en forma (Robusto)</option>
                                <option value="2">2. En forma (Activo)</option>
                                <option value="3">3. Bien controlado (Comorbilidades estables)</option>
                                <option value="4">4. Vulnerable (Síntomas limitantes)</option>
                                <option value="5">5. Levemente Frágil (Ayuda para IAVD)</option>
                                <option value="6">6. Moderadamente Frágil (Ayuda act. exterior)</option>
                                <option value="7">7. Severamente Frágil (Dependencia total personal)</option>
                                <option value="8">8. Muy Severamente Frágil (Fin de vida inminente)</option>
                                <option value="9">9. Terminal (Expectativa &lt; 6m)</option>
                            </select>
                            <div className="mt-2 text-xs text-gray-500 italic bg-white p-2 rounded border border-orange-100">
                                <b>Interpretación:</b> 1-3 Robusto | 4-6 Vulnerable | 7-9 Frágil. <br />
                                Impacta en riesgo de Delirium y estancia hospitalaria.
                            </div>
                        </div>
                    </div>
                )}

                {/* 11. RENAL (ERC) */}
                <RiskAccordion label="Enfermedad renal" name="enfRenalCronica" icon={FlaskConical}>
                    <div className="space-y-3">
                        <div>
                            <label className="text-xs font-bold text-gray-500">Estadio (KDIGO)</label>
                            <select {...register('erc_estadio')} className="w-full mt-1 p-2 border rounded-lg text-sm bg-white">
                                <option value="G3a">G3a (TFG 45-59)</option>
                                <option value="G3b">G3b (TFG 30-44)</option>
                                <option value="G4">G4 (TFG 15-29)</option>
                                <option value="G5">G5 (TFG {'<'} 15)</option>
                            </select>
                        </div>
                        <label className="flex items-center gap-2 p-2 bg-red-50 border border-red-100 rounded">
                            <input type="checkbox" {...register('erc_dialisis')} className="w-4 h-4 text-red-600 rounded" />
                            <span className="text-xs font-bold text-red-800">En Terapia de Reemplazo (Diálisis/HD)</span>
                        </label>
                        {watch('erc_dialisis') && (
                            <p className="text-xs text-gray-500 ml-1">Nota: ASA III/IV Automático. Meta K {'<'} 5.0</p>
                        )}
                    </div>
                </RiskAccordion>

                {/* 12. HEPATOPATÍA */}
                <RiskAccordion label="Hepatopatía" name="hepatopatia" icon={Activity} warningIf={watch('hepato_child') === 'C'}>
                    <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-xs font-bold text-gray-500">Tipo</label>
                                <select {...register('hepato_tipo')} className="w-full mt-1 p-2 border rounded-lg text-sm bg-white">
                                    <option value="cirrosis">Cirrosis Hepática</option>
                                    <option value="hepatitis">Hepatitis Activa/Viral</option>
                                    <option value="higado_graso">Hígado Graso / NASH</option>
                                </select>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-gray-500">Child-Pugh</label>
                                <select {...register('hepato_child')} className="w-full mt-1 p-2 border rounded-lg text-sm bg-white">
                                    <option value="A">A (5-6 pts)</option>
                                    <option value="B">B (7-9 pts)</option>
                                    <option value="C">C (10-15 pts)</option>
                                </select>
                            </div>
                        </div>
                        {watch('hepato_child') === 'C' && (
                            <div className="p-2 bg-red-100 text-red-800 text-xs font-bold rounded text-center border border-red-200">
                                CONTRAINDICACIÓN RELATIVA: Mortalidad {'>'} 50%.
                            </div>
                        )}
                        <label className="flex items-center gap-2">
                            <input type="checkbox" {...register('hepato_coagulopatia')} className="w-4 h-4 text-clinical-navy rounded" />
                            <span className="text-xs font-bold text-slate-700">Coagulopatía (INR Prolongado)</span>
                        </label>
                    </div>
                </RiskAccordion>

                {/* 13. HEMATOLOGÍA */}
                <RiskAccordion label="Coagulopatía" name="coagulopatia" icon={Droplets}>
                    <div>
                        <label className="text-xs font-bold text-gray-500">Tipo</label>
                        <input {...register('coag_tipo')} className="w-full mt-1 p-2 border rounded-lg text-sm" placeholder="Trombocitopenia, Hemofilia, V.Willebrand..." />
                    </div>
                </RiskAccordion>

                {/* 14. CÁNCER Y HEMATOLOGÍA (KHORANA) */}
                <RiskAccordion label="Cáncer o hematológica" name="cancer_activo" icon={AlertCircle} warningIf={watch('cancer_activo')}>
                    <div className="space-y-4">
                        <div className="bg-amber-50 p-3 rounded-lg border border-amber-100 text-xs text-amber-900">
                            <p>La Escala de Khorana estima el riesgo de ETV en pacientes con cáncer ambulatorios que recibirán quimioterapia.</p>
                        </div>

                        <div>
                            <label className="text-xs font-bold text-gray-500 block mb-1">Sitio Primario del Cáncer</label>
                            <select
                                {...register('cancer_tipo_sitio')}
                                className="w-full p-2 border rounded-lg text-sm bg-white focus:ring-2 focus:ring-clinical-navy outline-none"
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setValue('cancer_tipo_sitio', val as any);
                                    // Sincronizar con Caprini
                                    if (val !== "") {
                                        setValue('capB_cancer', true);
                                    }
                                }}
                            >
                                <option value="">-- Seleccione el Sitio --</option>
                                <option value="estomago">Estómago (Muy Alto Riesgo)</option>
                                <option value="pancreas">Páncreas (Muy Alto Riesgo)</option>
                                <option value="snc">SNC / Cerebral (Muy Alto Riesgo)</option>
                                <option value="pulmon">Pulmón (Alto Riesgo)</option>
                                <option value="linfoma">Linfoma (Alto Riesgo)</option>
                                <option value="ginecologico">Ginecológico (Alto Riesgo)</option>
                                <option value="vejiga">Vejiga (Alto Riesgo)</option>
                                <option value="testicular">Testicular (Alto Riesgo)</option>
                                <option value="rinon">Riñón (Alto Riesgo)</option>
                                <option value="esofago">Esófago (Alto Riesgo)</option>
                                <option value="colorectal">Colorectal (Alto Riesgo)</option>
                                <option value="sarcoma">Sarcoma (Alto Riesgo)</option>
                                <option value="cabeza_cuello">Cabeza y Cuello (Alto Riesgo)</option>
                                <option value="mieloma">Mieloma (Excluido Khorana/Cats)</option>
                                <option value="otro">Otro Sitio (Riesgo Bajo)</option>
                            </select>
                            {watch('cancer_tipo_sitio') === 'mieloma' || watch('cancer_tipo_sitio') === 'snc' ? (
                                <p className="text-xs text-blue-600 font-bold mt-1 italic">
                                    ℹ️ La escala de Khorana no se aplica en este tipo de neoplasia.
                                </p>
                            ) : null}
                        </div>

                        <label className="flex items-center gap-2 p-2 bg-blue-50 border border-blue-100 rounded cursor-pointer">
                            <input
                                type="checkbox"
                                {...register('capB_cancer')}
                                className="w-4 h-4 text-clinical-navy rounded"
                            />
                            <div className="flex flex-col">
                                <span className="text-xs font-bold text-slate-700">Incluir en Criterio Caprini</span>
                                <span className="text-xs text-gray-500">Cáncer activo (o en tratamiento últimos 6 meses)</span>
                            </div>
                        </label>
                    </div>
                </RiskAccordion>

                {/* ANTECEDENTES QX, OTRAS ENFERMEDADES Y TRATAMIENTO: plegados */}
                <details className="col-span-full mt-2 rounded-xl border border-slate-200 bg-white">
                <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-clinical-navy">+ Cirugías previas, otras enfermedades y tratamiento</summary>
                <div className="px-3 pb-3 space-y-3">
                <div className="bg-white p-1">
                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2 mb-2">
                        <Stethoscope size={16} /> Antecedentes Quirúrgicos
                    </label>
                    <textarea
                        {...register('cirugiasPrevias')}
                        rows={3}
                        className="w-full p-3 rounded-lg border border-gray-200 text-sm focus:ring-2 focus:ring-clinical-navy outline-none bg-gray-50"
                        placeholder="Cirugías previas, complicaciones anestésicas..."
                    />
                </div>

                {/* OTRAS ENFERMEDADES */}
                <div className="bg-white p-1">
                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2 mb-2">
                        <AlertCircle size={16} /> Otras Enfermedades / Comorbilidades
                    </label>
                    <textarea
                        {...register('otrasEnfermedades')}
                        rows={2}
                        className="w-full p-3 rounded-lg border border-gray-200 text-sm focus:ring-2 focus:ring-clinical-navy outline-none bg-gray-50"
                        placeholder="Otras enfermedades no listadas arriba..."
                    />
                </div>

                {/* TRATAMIENTO ACTUAL */}
                <div className="bg-white p-1">
                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2 mb-2">
                        <Stethoscope size={16} /> Tratamiento Actual (Crónico)
                    </label>
                    <textarea
                        {...register('tratamientoActual')}
                        rows={2}
                        className="w-full p-3 rounded-lg border border-gray-200 text-sm focus:ring-2 focus:ring-clinical-navy outline-none bg-gray-50"
                        placeholder="Fármacos crónicos, dosis, última toma..."
                    />
                </div>

                </div>
                </details>

                {/* CAPACIDAD FUNCIONAL Y SITIO QUIRÚRGICO: siempre visibles */}
                <MetsQuestion />
                <div className="col-span-full bg-white p-4 border border-slate-200 rounded-xl">
                    <h3 className="text-xs font-bold text-clinical-navy mb-2 flex items-center gap-1">
                        <ShieldAlert size={12} /> Estado Funcional (Gupta)
                    </h3>
                    <select {...register('functional_status')} className="w-full mt-1 p-2 border rounded-lg text-sm bg-gray-50">
                        <option value="independent">Independiente (Sin ayuda)</option>
                        <option value="partial">Parcialmente Dependiente</option>
                        <option value="total">Totalmente Dependiente</option>
                    </select>

                    <div className="mt-3">
                        <label className="text-xs font-bold text-gray-500">Sitio Quirúrgico (Gupta)</label>
                        <select {...register('gupta_surgical_site')} className="w-full mt-1 p-2 border rounded-lg text-xs bg-gray-50">
                            <option value="other">Otro / General</option>
                            <option value="amputation">Amputación</option>
                            <option value="anorectal">Anorrectal</option>
                            <option value="aortic">Aórtico</option>
                            <option value="bariatric">Bariátrico</option>
                            <option value="biliary">Biliar</option>
                            <option value="cardiac">Cardiaco</option>
                            <option value="ent">ORL / Tiroides</option>
                            <option value="intestinal">Intestinal</option>
                            <option value="intracranial">Intracraneal</option>
                            <option value="orthopedic">Ortopédico</option>
                            <option value="spinal">Columna</option>
                            <option value="thoracic">Torácico</option>
                            <option value="vascular">Vascular Periférico</option>
                            <option value="urologic">Urológico</option>
                            <option value="obstetric">Obstétrico</option>
                        </select>
                    </div>

                    {/* VRC SPECIFIC FACTORS (Visible for Vascular/Aortic/Amputation) */}
                    {(watch('gupta_surgical_site') === 'vascular' || watch('gupta_surgical_site') === 'aortic' || watch('gupta_surgical_site') === 'amputation') && (
                        <div className="mt-3 pt-3 border-t border-gray-200 bg-blue-50/50 p-2 rounded">
                            <label className="text-xs font-bold text-clinical-navy mb-1 block">
                                Criterios Específicos VRC (Vascular)
                            </label>
                            <div className="grid grid-cols-1 gap-2">
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input type="checkbox" {...register('vrc_epoc')} className="w-4 h-4 text-clinical-navy rounded" />
                                    <div className="flex flex-col">
                                        <span className="text-xs font-bold text-slate-700">EPOC (Diagnóstico Formal)</span>
                                        <span className="text-xs text-gray-500">Puntaje VRC independiente de Neumopatía</span>
                                    </div>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input type="checkbox" {...register('vrc_beta_blocker')} className="w-4 h-4 text-clinical-navy rounded" />
                                    <div className="flex flex-col">
                                        <span className="text-xs font-bold text-slate-700">Uso de Beta-Bloqueador</span>
                                        <span className="text-xs text-gray-500">Tratamiento previo crónico</span>
                                    </div>
                                </label>
                            </div>
                        </div>
                    )}
                </div>

            </div>

            {/* --- DATOS ECOCARDIOGRÁFICOS (MOVED TO SECTION 8) --- */}

        </div>
    );
};

export default RiskFactors;