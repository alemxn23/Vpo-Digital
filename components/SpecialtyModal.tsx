import React from 'react';
import { Especialidad, SPECIALTIES } from '../config/specialties';

// Selector de especialidad: aparece la primera vez que el médico entra y
// cuando toca su especialidad en el encabezado.

interface Props {
  current?: Especialidad;
  onSelect: (esp: Especialidad) => void;
  onClose?: () => void;
}

export const SpecialtyModal: React.FC<Props> = ({ current, onSelect, onClose }) => (
  <div className="fixed inset-0 z-[70] bg-black/50 flex items-end sm:items-center justify-center" onClick={onClose}>
    <div
      className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6"
      onClick={(e) => e.stopPropagation()}
      role="dialog"
      aria-label="Elige tu especialidad"
    >
      <h2 className="text-lg font-semibold text-slate-900">¿Cuál es tu especialidad?</h2>
      <p className="mt-1 text-sm text-slate-500">Ajusta las escalas que ves primero y el título de tu nota. La puedes cambiar cuando quieras.</p>
      <div className="mt-5 space-y-2">
        {SPECIALTIES.map((s) => (
          <button
            key={s.id}
            onClick={() => onSelect(s.id)}
            className={`w-full text-left rounded-2xl border p-4 flex gap-3 transition-colors ${current === s.id ? 'border-clinical-navy bg-slate-50' : 'border-slate-200 hover:bg-slate-50'}`}
          >
            <span className="text-2xl" aria-hidden>{s.emoji}</span>
            <span>
              <span className="block font-semibold text-slate-900">{s.label}</span>
              <span className="block text-sm text-slate-600">{s.landing}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  </div>
);
