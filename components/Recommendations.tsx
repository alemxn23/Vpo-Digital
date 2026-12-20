import React, { useEffect } from 'react';
import { useFormContext } from 'react-hook-form';
import { VPOData } from '../types';
import { ClipboardList, Stethoscope, HeartPulse, BedDouble, Pill, Lock, PenLine } from 'lucide-react';
import { generateRecommendations } from '../utils/RecommendationEngine';
import { planMedRows } from '../features/vpo/planText';
import { useVpoValues } from '../hooks/useVpoValues';

interface RecommendationsProps {
    isUnlocked?: boolean;
    onRequestUnlock?: () => void;
}

const ACTION_TONE: Record<string, string> = {
    stop: 'bg-red-50 text-red-700 border-red-200',
    adjust: 'bg-amber-50 text-amber-700 border-amber-200',
    continue: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

/**
 * Plan: se genera solo con los datos capturados (antes hacía falta marcar
 * "Aplicar metas institucionales" y, sin esa casilla, no había plan).
 * Cada fármaco aparece una vez, en Medicamentos. El texto es el mismo de la nota y el PDF.
 */
const Recommendations: React.FC<RecommendationsProps> = ({ isUnlocked = false, onRequestUnlock }) => {
    const { register, setValue } = useFormContext<VPOData>();
    const { watch } = useVpoValues();
    const data = watch();

    // Llave estable con solo los datos clínicos (no el plan), para no entrar en bucle.
    const clinicalKey = JSON.stringify({
        diabetes: data.diabetes, icc: data.icc, cardiopatiaIsquemica: data.cardiopatiaIsquemica,
        enfRenalCronica: data.enfRenalCronica, hepatopatia: data.hepatopatia, hta_control: data.hta_control,
        caprini: data.caprini, gupta_surgical_site: data.gupta_surgical_site, capB_cxMayor: data.capB_cxMayor,
        cardio_stent: data.cardio_stent, stent_tipo: data.stent_tipo, stent_indicacion: data.stent_indicacion,
        stent_fecha_colocacion: data.stent_fecha_colocacion, evc: data.evc, valvulopatia: data.valvulopatia,
        lee: data.lee, tfg: data.tfg, edad: data.edad, arritmias: data.arritmias, usaInsulina: data.usaInsulina,
        alergicos: data.alergicos, alergicosDetalle: data.alergicosDetalle, esUrgencia: data.esUrgencia,
        ta: [data.taSistolica, data.taDiastolica, data.fc, data.sato2],
        labs: [data.k, data.na, data.hb, data.plaquetas, data.inr, data.glucosaCentral, data.glucosaCapilar, data.ntprobnp, data.bnp],
        ecg: [data.ecg_bloqueo, data.ecg_isquemia],
        meds: (data.selectedMeds || []).map(m => `${m.name}:${m.action}:${m.isChronic ? 1 : 0}`).join(','),
    });

    useEffect(() => {
        const { plan_pre, plan_trans, plan_post } = generateRecommendations(data);
        if (data.plan_pre !== plan_pre) setValue('plan_pre', plan_pre, { shouldDirty: false });
        if (data.plan_trans !== plan_trans) setValue('plan_trans', plan_trans, { shouldDirty: false });
        if (data.plan_post !== plan_post) setValue('plan_post', plan_post, { shouldDirty: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [clinicalKey]);

    const meds = planMedRows(data);

    // Función (no componente) para que el textarea no se vuelva a montar en cada tecla.
    const section = (icon: React.ReactNode, title: string, field: 'plan_pre' | 'plan_trans' | 'plan_post', tone: string) => (
        <section key={field} className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <h3 className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold ${tone}`}>{icon}{title}</h3>
            <textarea
                {...register(field)}
                readOnly={!isUnlocked}
                rows={Math.min(14, Math.max(3, String(data[field] || '').split('\n').length + 1))}
                className="w-full border-0 resize-y text-[13px] leading-relaxed focus:ring-0 px-4 py-3 text-slate-700"
            />
        </section>
    );

    return (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                <ClipboardList className="text-clinical-navy" size={22} />
                <div>
                    <h2 className="text-lg font-semibold text-slate-800">Plan</h2>
                    <p className="text-xs text-slate-500">Sale igual en la nota y en el PDF. {isUnlocked ? 'Puedes editarlo.' : ''}</p>
                </div>
            </div>

            <div className="relative p-4 flex flex-col gap-3">
                {!isUnlocked && (
                    <button
                        type="button"
                        onClick={onRequestUnlock}
                        className="absolute inset-0 z-10 bg-white/70 backdrop-blur-[3px] flex flex-col items-center justify-center gap-2"
                    >
                        <Lock size={22} className="text-clinical-navy" />
                        <span className="text-sm font-semibold text-clinical-navy">Desbloquear para ver y editar el plan</span>
                    </button>
                )}

                {section(<Stethoscope size={16} />, "Pre-quirúrgico", "plan_pre", "bg-blue-50 text-blue-900")}

                {meds.length > 0 && (
                    <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                        <h3 className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-slate-50 text-slate-800"><Pill size={16} />Medicamentos</h3>
                        <ul className="divide-y divide-slate-100">
                            {meds.map((m, i) => (
                                <li key={i} className="px-4 py-2.5 text-[13px] text-slate-700">
                                    <div className="flex items-center gap-2">
                                        <span className="font-semibold text-slate-900">{m.name}</span>
                                        <span className={`ml-auto shrink-0 text-xs font-semibold px-2 py-0.5 rounded-full border ${ACTION_TONE[m.action] || ''}`}>{m.label}</span>
                                    </div>
                                    {m.text && <p className="mt-1 leading-relaxed">{m.text}</p>}
                                </li>
                            ))}
                        </ul>
                        <p className="px-4 pb-2 text-[11px] text-slate-400">Se cambian en el paso Medicamentos.</p>
                    </section>
                )}

                {section(<HeartPulse size={16} />, "Para el equipo quirúrgico-anestésico", "plan_trans", "bg-amber-50 text-amber-900")}
                {section(<BedDouble size={16} />, "Post-quirúrgico", "plan_post", "bg-emerald-50 text-emerald-900")}
            </div>

            <details className="border-t border-slate-100">
                <summary className="cursor-pointer px-5 py-3 text-sm font-medium text-slate-700 flex items-center gap-2"><PenLine size={16} /> Firmas del PDF</summary>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 px-5 pb-4">
                    <label className="text-xs text-slate-500">Médico que realizó
                        <input {...register('elaboro')} className="mt-1 w-full border border-slate-200 rounded-lg text-sm p-2" placeholder="Nombre completo" />
                    </label>
                    <label className="text-xs text-slate-500">Cédula o matrícula
                        <input {...register('matricula')} className="mt-1 w-full border border-slate-200 rounded-lg text-sm p-2" />
                    </label>
                    <label className="text-xs text-slate-500">Médico residente (opcional)
                        <input {...register('residente')} className="mt-1 w-full border border-slate-200 rounded-lg text-sm p-2" placeholder="Nombre completo" />
                    </label>
                    <label className="text-xs text-slate-500">Matrícula del residente
                        <input {...register('residente_matricula')} className="mt-1 w-full border border-slate-200 rounded-lg text-sm p-2" />
                    </label>
                </div>
            </details>
        </div>
    );
};

export default Recommendations;
