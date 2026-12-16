import React from 'react';
import { useFormContext } from 'react-hook-form';
import { VPOData } from '../types';
import { useVpoValues } from '../hooks/useVpoValues';
import { cardioPathway, CONDUCTA_LABEL, RIESGO_CX_LABEL } from '../features/vpo/cardioPathway';

// Sólo para el perfil de Cardiología: ruta ESC 2022 / ACC/AHA 2024.
// Cuatro preguntas rápidas y la lista de estudios que pide la guía, con lo que ya está hecho.

const RIESGOS = [['', 'Automático'], ['bajo', 'Bajo'], ['intermedio', 'Intermedio'], ['alto', 'Alto']] as const;
const CIED = [['', 'Ninguno'], ['marcapasos', 'Marcapasos'], ['dai', 'DAI'], ['trc_p', 'TRC-P'], ['trc_d', 'TRC-D']] as const;

const CardioCard: React.FC = () => {
  const { register, setValue } = useFormContext<VPOData>();
  const { watch } = useVpoValues();
  const data = watch() as VPOData;
  const ruta = cardioPathway(data);
  const riesgo = data.esc_riesgo_cx || '';
  const cied = data.cied_tipo || (data.marcapasos ? 'marcapasos' : '');
  const tone = ruta.conducta === 'diferir' ? 'bg-red-50 border-red-200 text-red-800' : ruta.conducta === 'completar' ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800';

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-4 mb-4">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-semibold text-slate-900">Ruta cardiovascular</h3>
        <span className="text-xs text-slate-500">ESC 2022 · ACC/AHA 2024</span>
      </div>

      <div className={`mt-3 rounded-xl border px-3 py-2 text-sm ${tone}`}>
        <span className="font-semibold">{CONDUCTA_LABEL[ruta.conducta]}.</span> {ruta.conductaTexto}
      </div>

      <p className="mt-4 text-sm font-medium text-slate-700">Riesgo quirúrgico <span className="font-normal text-slate-500">· {RIESGO_CX_LABEL[ruta.riesgoCx]}{ruta.riesgoCxAuto ? ', por sitio quirúrgico' : ''}</span></p>
      <div className="mt-2 grid grid-cols-4 gap-2">
        {RIESGOS.map(([v, t]) => (
          <button key={v || 'auto'} type="button" onClick={() => setValue('esc_riesgo_cx', v, { shouldDirty: true })}
            className={`h-10 rounded-xl border text-xs font-semibold ${riesgo === v ? 'bg-clinical-navy text-white border-clinical-navy' : 'border-slate-200 text-slate-700'}`}>{t}</button>
        ))}
      </div>

      <div className="mt-3 space-y-0.5">
        <label className="flex items-center gap-3 min-h-11"><input type="checkbox" {...register('sintomas_cv_nuevos')} className="w-5 h-5" /><span className="text-sm text-slate-700">Síntomas cardiovasculares nuevos o que empeoran</span></label>
        <label className="flex items-center gap-3 min-h-11"><input type="checkbox" {...register('soplo_nuevo')} className="w-5 h-5" /><span className="text-sm text-slate-700">Soplo no estudiado</span></label>
        <label className="flex items-center gap-3 min-h-11"><input type="checkbox" {...register('eco_previo_12m')} className="w-5 h-5" /><span className="text-sm text-slate-700">Ecocardiograma en los últimos 12 meses</span></label>
      </div>

      <p className="mt-3 text-sm font-medium text-slate-700">Dispositivo cardiaco</p>
      <div className="mt-2 grid grid-cols-5 gap-1.5">
        {CIED.map(([v, t]) => (
          <button key={v || 'no'} type="button" onClick={() => setValue('cied_tipo', v, { shouldDirty: true })}
            className={`h-10 rounded-xl border text-xs font-semibold ${cied === v ? 'bg-clinical-navy text-white border-clinical-navy' : 'border-slate-200 text-slate-700'}`}>{t}</button>
        ))}
      </div>

      {ruta.estudios.length > 0 && (
        <>
          <p className="mt-4 text-sm font-medium text-slate-700">Lo que pide la guía</p>
          <ul className="mt-2 space-y-1.5">
            {ruta.estudios.map((e) => (
              <li key={e.id} className="flex items-start gap-2 text-sm">
                <span className={`mt-0.5 shrink-0 ${e.hecho ? 'text-emerald-600' : 'text-slate-300'}`}>{e.hecho ? '✓' : '○'}</span>
                <span className="flex-1 text-slate-700">{e.texto} <span className="text-xs text-slate-400">{e.fuente}</span></span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
};

export default CardioCard;
