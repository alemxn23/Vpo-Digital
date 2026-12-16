import { useEffect, useState } from 'react';

// Logos propios del médico para el encabezado del PDF.
// Se guardan sólo en este dispositivo (localStorage), ya reducidos, para no tocar Supabase.
const KEY = 'vpo_user_logos';
const EVENT = 'vpo-logos-changed';
export const MAX_LOGOS = 2;

export const getUserLogos = (): string[] => {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((s) => typeof s === 'string' && s.startsWith('data:image/')).slice(0, MAX_LOGOS) : [];
  } catch {
    return [];
  }
};

export const setUserLogos = (logos: string[]) => {
  localStorage.setItem(KEY, JSON.stringify(logos.slice(0, MAX_LOGOS)));
  window.dispatchEvent(new Event(EVENT));
};

/** Reduce la imagen a máx. 400 px por lado y la devuelve como PNG en data URL. */
export const fileToLogo = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('El archivo no es una imagen.'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 400 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('No se pudo leer la imagen.'));
    };
    img.src = url;
  });

export const useUserLogos = () => {
  const [logos, setLogos] = useState<string[]>(getUserLogos);
  useEffect(() => {
    const sync = () => setLogos(getUserLogos());
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  return logos;
};
