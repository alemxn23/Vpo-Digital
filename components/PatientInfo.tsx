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



  return (
    <div className="space-y-4">
      {isLocked && (
        <div className="flex items-center gap-3 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-sm">
          <Lock size={16} className="shrink-0 text-amber-500" />
          <span>Esta valoración ya está desbloqueada y no se edita. Usa <b>Nueva VPO</b> arriba para empezar otra.</span>
        </div>
      )}

      <div className={`bg-white p-4 rounded-xl shadow-sm border border-gray-200 grid grid-cols-1 md:grid-cols-2 gap-6 items-start relative ${isLocked ? 'opacity-60 pointer-events-none select-none' : ''}`}>

        {/* --- LEFT COLUMN --- */}
        <div className="space-y-4">
          {/* --- NOMBRE --- */}
          <div>
            <label className="text-xs font-bold text-gray-500">Nombre Completo</label>
            <input {...register('nombre')} className="w-full mt-1 p-3 border border-gray-200 rounded-lg bg-gray-50 text-sm focus:ring-2 focus:ring-clinical-navy outline-none" placeholder="Apellido Nombre" />
          </div>

          {/* --- EDAD & NACIMIENTO --- */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-gray-500 flex items-center gap-1">
                <Calendar size={12} /> F. Nacimiento
              </label>
              <input
                type="date"
                {...register('fechaNacimiento')}
                className="w-full mt-1 p-3 border border-gray-200 rounded-lg bg-gray-50 text-sm"
              />
            </div>
            <div className="relative">
              <label className="text-xs font-bold text-gray-500">Edad (Auto)</label>
              <input
                type="number"
                readOnly
                {...register('edad')}
                className="w-full mt-1 p-3 border border-gray-200 rounded-lg bg-gray-100 text-sm text-center font-bold text-slate-700"
              />
            </div>
          </div>

          {/* --- GÉNERO & NSS --- */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-gray-500">Género</label>
              <select {...register('genero')} className="w-full mt-1 p-3 border border-gray-200 rounded-lg bg-gray-50 text-sm">
                <option value={Gender.FEMALE}>Femenino</option>
                <option value={Gender.MALE}>Masculino</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-gray-500">No. de ficha / NSS / trabajo social</label>
              <input {...register('nss')} className="w-full mt-1 p-2 border border-gray-200 rounded-lg bg-gray-50 text-sm" placeholder="El que use tu hospital" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-gray-500">Cama</label>
              <input {...register('cama')} className="w-full mt-1 p-2 border border-gray-200 rounded-lg bg-gray-50 text-sm" placeholder="123-A" />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-500">Servicio</label>
              <input {...register('servicioSolicitante')} className="w-full mt-1 p-2 border border-gray-200 rounded-lg bg-gray-50 text-sm" placeholder="Ej. Medicina Interna" />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-500">Unidad Médica (Hospital)</label>
            <input {...register('unidadMedica')} className="w-full mt-1 p-2 border border-gray-200 rounded-lg bg-gray-50 text-sm" placeholder="Ej. Hospital General" />
          </div>
        </div>

        {/* --- RIGHT COLUMN --- */}
        <div className="space-y-4">
          {/* --- CIRUGÍA & URGENCIA --- */}
          <div className="border border-gray-100 p-3 rounded-lg bg-gray-50/50">
            <div className="flex justify-between items-center mb-2">
              <label className="text-xs font-bold text-gray-500">Fecha de Cirugía</label>

              {/* URGENCY TOGGLE */}
              <label className={`flex items-center gap-2 px-3 py-1 rounded-full cursor-pointer transition-colors ${isUrgencia ? 'bg-red-600 text-white shadow-md' : 'bg-gray-100 text-gray-500'}`}>
                <input type="checkbox" {...register('esUrgencia')} className="sr-only" />
                <Siren size={14} />
                <span className="text-xs font-bold">URGENCIA</span>
              </label>
            </div>

            <div className="flex gap-2 mb-2">
              <input
                type="date"
                {...register('fechaQx')}
                disabled={isPendingDate}
                className={`flex-1 p-3 border rounded-lg text-sm ${isPendingDate ? 'bg-gray-100 text-gray-400' : 'bg-white border-gray-300'}`}
              />
            </div>

            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" {...register('fechaCirugiaPendiente')} className="w-4 h-4 text-clinical-navy rounded" />
              <span className="text-xs font-bold text-slate-600">Pendiente / Por programar</span>
            </label>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-500">Diagnóstico Qx</label>
            <input {...register('diagnosticoQuirurgico')} className="w-full mt-1 p-3 border border-gray-200 rounded-lg bg-gray-50 text-sm" />
            <label className="text-xs font-bold text-gray-500 mt-2 block">Cirugía Programada</label>
            <input {...register('cirugiaProgramada')} className="w-full mt-1 p-3 border border-gray-200 rounded-lg bg-gray-50 text-sm" />
          </div>

          {/* --- ANTROPOMETRÍA --- */}
          <div className="bg-blue-50 p-4 rounded-xl border border-blue-100">
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-sm font-bold text-blue-900">Antropometría</h3>
              <span className="text-xs text-blue-600">IMC Auto-calculado</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs text-blue-600 font-bold">Peso (kg)</label>
                <input type="number" inputMode="decimal" step="0.1" {...register('peso', { valueAsNumber: true })} className="w-full mt-1 p-2 border border-blue-200 rounded bg-white text-center font-bold" />
              </div>
              <div>
                <label className="text-xs text-blue-600 font-bold">Talla (m)</label>
                <input type="number" inputMode="decimal" step="0.01" {...register('talla', { valueAsNumber: true })} className="w-full mt-1 p-2 border border-blue-200 rounded bg-white text-center font-bold" />
              </div>
              <div>
                <label className="text-xs text-blue-600 font-bold">IMC</label>
                <div className="w-full mt-1 p-2 bg-blue-800 text-white rounded text-center font-bold">
                  {watch('imc') || '-'}
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default PatientInfo;