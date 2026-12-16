import React, { useEffect } from 'react';
import { useFormContext } from 'react-hook-form';
import { VPOData, Gender } from '../types';
import { Calendar, Siren, Lock } from 'lucide-react';
import { useVpoValues } from '../hooks/useVpoValues';

interface PatientInfoProps {
  isLocked?: boolean;

}

const PatientInfo: React.FC<PatientInfoProps> = ({ isLocked = false }) => {
  const { register, setValue, reset } = useFormContext<VPOData>();
  const { watch } = useVpoValues();

  const peso = watch('peso');
  const talla = watch('talla');
  const fechaNacimiento = watch('fechaNacimiento');
  const isPendingDate = watch('fechaCirugiaPendiente');
  const isUrgencia = watch('esUrgencia');

  // Auto-calculate BMI
  useEffect(() => {
    if (peso && talla) {
      const bmi = peso / (talla * talla);
      setValue('imc', parseFloat(bmi.toFixed(2)));
    }
  }, [peso, talla, setValue]);

  // Auto-calculate Age
  useEffect(() => {
    if (fechaNacimiento) {
      const today = new Date();
      const birthDate = new Date(fechaNacimiento);
      let age = today.getFullYear() - birthDate.getFullYear();
      const m = today.getMonth() - birthDate.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
        age--;
      }
      setValue('edad', age);
    }
  }, [fechaNacimiento, setValue]);

  // Handle Urgency Logic (Visual & Data)
  useEffect(() => {
    if (isUrgencia) {
      setValue('tipoCirugia', 'Urgencia');
    } else {
      setValue('tipoCirugia', 'Electiva');
    }
  }, [isUrgencia, setValue]);



  const inp = 'w-full mt-1 h-12 px-3 border border-slate-300 rounded-xl bg-white text-base text-slate-900 focus:ring-2 focus:ring-clinical-navy/30 focus:border-clinical-navy outline-none';
  const lbl = 'text-sm font-medium text-slate-600';
  const genero = watch('genero');
  const imc = watch('imc');

  return (
    <div className="space-y-4">
      {isLocked && (
        <div className="flex items-center gap-3 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-sm">
          <Lock size={16} className="shrink-0 text-amber-500" />
          <span>Esta valoración ya está desbloqueada y no se edita. Usa <b>Nueva VPO</b> arriba para empezar otra.</span>
        </div>
      )}

      <div className={`space-y-4 ${isLocked ? 'opacity-60 pointer-events-none select-none' : ''}`}>
        <div>
          <label className={lbl}>Nombre del paciente</label>
          <input {...register('nombre')} className={inp} placeholder="Apellidos y nombre" autoComplete="off" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={lbl}>No. de ficha / NSS / trabajo social</label>
            <input {...register('nss')} className={inp} placeholder="El de tu hospital" autoComplete="off" />
          </div>
          <div>
            <label className={lbl}>Cama (si aplica)</label>
            <input {...register('cama')} className={inp} placeholder="Ej. 312-A" autoComplete="off" />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={lbl}>Edad</label>
            <input type="number" inputMode="numeric" readOnly={!!fechaNacimiento} {...register('edad', { setValueAs: (v) => (v === '' || v === null ? 0 : Number(v)) })} className={`${inp} text-center ${fechaNacimiento ? 'bg-slate-50' : ''}`} />
          </div>
          <div>
            <label className={lbl}>Peso kg</label>
            <input type="number" inputMode="decimal" step="0.1" {...register('peso', { valueAsNumber: true })} className={`${inp} text-center`} />
          </div>
          <div>
            <label className={lbl}>Talla m</label>
            <input type="number" inputMode="decimal" step="0.01" {...register('talla', { valueAsNumber: true })} className={`${inp} text-center`} placeholder="1.70" />
          </div>
        </div>
        {imc > 0 && <p className="text-sm text-slate-500 -mt-2">IMC {imc}</p>}

        <div>
          <label className={lbl}>Sexo</label>
          <div className="mt-1 grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
            {[{ v: Gender.FEMALE, t: 'Femenino' }, { v: Gender.MALE, t: 'Masculino' }].map(o => (
              <button key={o.v} type="button" onClick={() => setValue('genero', o.v, { shouldDirty: true })}
                className={`h-11 rounded-lg text-base font-medium transition-colors ${genero === o.v ? 'bg-white shadow-sm text-clinical-navy' : 'text-slate-500'}`}>{o.t}</button>
            ))}
          </div>
        </div>

        <div>
          <label className={lbl}>Cirugía programada</label>
          <input {...register('cirugiaProgramada')} className={inp} placeholder="Ej. Colecistectomía laparoscópica" />
        </div>

        <div>
          <label className={lbl}>Tipo</label>
          <div className="mt-1 grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
            <button type="button" onClick={() => setValue('esUrgencia', false, { shouldDirty: true })}
              className={`h-11 rounded-lg text-base font-medium transition-colors ${!isUrgencia ? 'bg-white shadow-sm text-clinical-navy' : 'text-slate-500'}`}>Electiva</button>
            <button type="button" onClick={() => setValue('esUrgencia', true, { shouldDirty: true })}
              className={`h-11 rounded-lg text-base font-medium transition-colors flex items-center justify-center gap-1.5 ${isUrgencia ? 'bg-red-600 text-white shadow-sm' : 'text-slate-500'}`}><Siren size={16} /> Urgente</button>
          </div>
        </div>

        <details className="rounded-xl border border-slate-200 bg-white">
          <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-clinical-navy">+ Más datos: diagnóstico, fecha, servicio, hospital</summary>
          <div className="px-4 pb-4 space-y-3">
            <div>
              <label className={lbl}>Diagnóstico quirúrgico</label>
              <input {...register('diagnosticoQuirurgico')} className={inp} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={`${lbl} flex items-center gap-1`}><Calendar size={12} /> Fecha de nacimiento</label>
                <input type="date" {...register('fechaNacimiento')} className={inp} />
              </div>
              <div>
                <label className={lbl}>Fecha de cirugía</label>
                <input type="date" {...register('fechaQx')} disabled={isPendingDate} className={`${inp} ${isPendingDate ? 'bg-slate-100 text-slate-400' : ''}`} />
                <label className="mt-1 flex items-center gap-2 text-sm text-slate-600">
                  <input type="checkbox" {...register('fechaCirugiaPendiente')} className="w-4 h-4 rounded text-clinical-navy" /> Por programar
                </label>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={lbl}>Servicio</label>
                <input {...register('servicioSolicitante')} className={inp} placeholder="Ej. Cirugía general" />
              </div>
              <div>
                <label className={lbl}>Hospital</label>
                <input {...register('unidadMedica')} className={inp} placeholder="Ej. Hospital General" />
              </div>
            </div>
          </div>
        </details>
      </div>
    </div>
  );
};

export default PatientInfo;