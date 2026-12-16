import React from 'react';
import { useFormContext } from 'react-hook-form';
import { VPOData } from '../types';
import { useVpoValues } from '../hooks/useVpoValues';
import { APFEL_RISK } from '../config/specialties';
import { countApfel } from '../features/vpo/generateClinicalNote';

// Sólo para el perfil de Anestesiología: vía aérea y náusea/vómito posoperatorio.
// Apfel (1999): mujer, no fumador, NVPO previa o cinetosis, opioides posoperatorios.
// "Mujer" y "no fumador" salen solos de la ficha y los antecedentes.

const MALLAMPATI = ['I', 'II', 'III', 'IV'] as const;

const AnesthesiaCard: React.FC = () => {
  const { register, setValue } = useFormContext<VPOData>();
  const { watch } = useVpoValues();
  const data = watch() as VPOData;
  const apfel = countApfel(data);
  const mallampati = watch('mallampati');

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-4 mb-4">
      <h3 className="font-semibold text-slate-900">Anestesia</h3>

      <p className="mt-3 text-sm font-medium text-slate-700">Mallampati</p>
      <div className="mt-2 grid grid-cols-4 gap-2">
        {MALLAMPATI.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setValue('mallampati', mallampati === c ? '' : c, { shouldDirty: true })}
            className={`h-11 rounded-xl border text-sm font-semibold ${mallampati === c ? 'bg-clinical-navy text-white border-clinical-navy' : 'border-slate-200 text-slate-700'}`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="mt-4 flex items-baseline justify-between">
        <p className="text-sm font-medium text-slate-700">Náusea y vómito posoperatorio (Apfel)</p>
        <p className="text-sm font-semibold text-slate-900">{apfel}/4 · {APFEL_RISK[apfel]}%</p>
      </div>
      <ul className="mt-2 space-y-1 text-sm text-slate-600">
        <li>{data.genero === 'Fem' ? '✓' : '·'} Mujer (de la ficha)</li>
        <li>{!data.tabaquismo ? '✓' : '·'} No fumador (de antecedentes)</li>
      </ul>
      <label className="mt-2 flex items-center gap-3 h-11">
        <input type="checkbox" {...register('apfel_nvpo_previa')} className="w-5 h-5" />
        <span className="text-sm text-slate-700">NVPO previa o cinetosis</span>
      </label>
      <label className="flex items-center gap-3 h-11">
        <input type="checkbox" {...register('apfel_opioides')} className="w-5 h-5" />
        <span className="text-sm text-slate-700">Opioides posoperatorios previstos</span>
      </label>
    </section>
  );
};

export default AnesthesiaCard;
