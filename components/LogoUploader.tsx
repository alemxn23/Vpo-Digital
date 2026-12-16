import React, { useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { MAX_LOGOS, fileToLogo, setUserLogos, useUserLogos } from '../features/branding/userLogos';

const LogoUploader: React.FC = () => {
  const logos = useUserLogos();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      const logo = await fileToLogo(file);
      setUserLogos([...logos, logo]);
    } catch (err: any) {
      setError(err.message || 'No se pudo cargar el logo.');
    }
  };

  return (
    <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100">
      <h4 className="text-sm font-black text-clinical-navy">Tus logos en el PDF</h4>
      <p className="text-[11px] text-slate-500 mt-1 mb-3">Hasta {MAX_LOGOS}: tu hospital o tu consultorio. Se guardan en este dispositivo.</p>
      <div className="flex items-center gap-3 flex-wrap">
        {logos.map((src, i) => (
          <div key={i} className="relative h-16 w-24 border border-slate-200 rounded-lg flex items-center justify-center bg-slate-50">
            <img src={src} alt={`Logo ${i + 1}`} className="max-h-14 max-w-[88px] object-contain" />
            <button
              type="button"
              aria-label="Quitar logo"
              onClick={() => setUserLogos(logos.filter((_, j) => j !== i))}
              className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-white border border-slate-200 text-slate-500 hover:text-red-500 flex items-center justify-center"
            >
              <X size={12} />
            </button>
          </div>
        ))}
        {logos.length < MAX_LOGOS && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="h-16 w-24 border-2 border-dashed border-slate-200 rounded-lg flex flex-col items-center justify-center text-slate-400 hover:border-clinical-navy hover:text-clinical-navy transition-colors"
          >
            <ImagePlus size={18} />
            <span className="text-[10px] font-bold mt-1">Subir logo</span>
          </button>
        )}
      </div>
      {error && <p className="text-[11px] text-red-600 mt-2">{error}</p>}
      <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={onPick} />
    </div>
  );
};

export default LogoUploader;
