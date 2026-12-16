import React, { useEffect, useState } from 'react';
import { HistoryItem, downloadJson, getOrCreateFolder, listHistory } from '../features/drive/googleDrive';

// Historial del plan Pro: lee las valoraciones guardadas en el Drive del médico.
// Nada de esto pasa por los servidores de VPO Digital.

interface Props {
  getToken: (interactive: boolean) => Promise<string | null>;
  onOpen: (saved: unknown) => void;
  onClose: () => void;
}

const formatDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
  } catch {
    return iso;
  }
};

const normaliza = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

const HistoryModal: React.FC<Props> = ({ getToken, onOpen, onClose }) => {
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [needsPermission, setNeedsPermission] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async (interactive: boolean) => {
    setError(null);
    const token = await getToken(interactive);
    if (!token) {
      setNeedsPermission(true);
      return;
    }
    setNeedsPermission(false);
    try {
      const folderId = await getOrCreateFolder(token);
      setItems(await listHistory(token, folderId));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo leer tu Drive.');
    }
  };

  useEffect(() => {
    void load(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reopen = async (item: HistoryItem) => {
    setBusyId(item.id);
    try {
      const token = await getToken(true);
      if (!token) return;
      onOpen(await downloadJson(token, item.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo abrir la valoración.');
    } finally {
      setBusyId(null);
    }
  };

  const q = normaliza(query);
  const filtered = (items || []).filter((i) => !q || normaliza(i.paciente || i.name).includes(q));

  return (
    <div className="fixed inset-0 z-[60] bg-black/50 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div
        className="bg-white w-full sm:max-w-lg max-h-[85vh] rounded-t-3xl sm:rounded-3xl p-5 overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Historial de valoraciones"
      >
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-lg font-semibold text-clinical-navy">Mis VPOs</h2>
          <button onClick={onClose} className="text-slate-400 text-2xl leading-none px-2" aria-label="Cerrar">×</button>
        </div>
        <p className="text-xs text-slate-500 mb-4">Guardado en tu Google Drive. Sólo tú lo ves.</p>

        {needsPermission && (
          <button
            onClick={() => load(true)}
            className="w-full py-3 rounded-2xl font-semibold text-sm bg-clinical-navy text-white mb-3"
          >
            Conectar mi Drive
          </button>
        )}
        {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
        {!needsPermission && items === null && !error && <p className="text-sm text-slate-500">Cargando…</p>}
        {items && items.length === 0 && (
          <p className="text-sm text-slate-500">Aún no hay valoraciones guardadas. Se guardan solas al descargar el PDF.</p>
        )}

        {items && items.length > 0 && (
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nombre del paciente"
            className="w-full mb-3 px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-clinical-navy"
            aria-label="Buscar por nombre del paciente"
          />
        )}
        {items && items.length > 0 && (
          <p className="text-xs text-slate-500 mb-2">{filtered.length} de {items.length} valoraciones</p>
        )}

        <ul className="space-y-2">
          {filtered.map((item) => (
            <li key={item.id} className="border border-slate-200 rounded-2xl p-3 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm text-clinical-navy truncate">{item.paciente || item.name}</p>
                <p className="text-xs text-slate-500">{formatDate(item.createdTime)}</p>
              </div>
              {item.pdfId && (
                <a
                  href={`https://drive.google.com/file/d/${encodeURIComponent(item.pdfId)}/view`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-clinical-navy underline"
                >
                  Ver PDF
                </a>
              )}
              <button
                onClick={() => reopen(item)}
                disabled={busyId === item.id}
                className="text-xs font-semibold px-3 py-2 rounded-xl bg-slate-100 text-clinical-navy disabled:opacity-50"
              >
                {busyId === item.id ? 'Abriendo…' : 'Reabrir'}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default HistoryModal;
