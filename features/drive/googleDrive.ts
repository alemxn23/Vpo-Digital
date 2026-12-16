// Subida del PDF y las imágenes de gabinete a Google Drive del médico (alcance drive.file).

const FOLDER_NAME = 'VPO_Expedientes_MedicinaInterna';

export const DEFAULT_GOOGLE_CLIENT_ID = '147428616428-bafn28uqehgsdhivcs766t6f49o6gpl6.apps.googleusercontent.com';

export const base64ToBlob = (base64: string): Blob => {
  const parts = base64.split(';base64,');
  const contentType = parts[0].split(':')[1];
  const raw = window.atob(parts[1]);
  const uInt8Array = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; ++i) uInt8Array[i] = raw.charCodeAt(i);
  return new Blob([uInt8Array], { type: contentType });
};

export const getOrCreateFolder = async (accessToken: string): Promise<string> => {
  const q = `mimeType='application/vnd.google-apps.folder' and name='${FOLDER_NAME}' and trashed=false`;
  const res = await fetch(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });

  if (!res.ok) {
    const errorData = await res.json();
    throw new Error(`Error al buscar carpeta: ${errorData.error?.message || res.statusText}`);
  }

  const data = await res.json();
  if (data.files && data.files.length > 0) return data.files[0].id;

  // Si no existe, crearla
  const create = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' })
  });

  if (!create.ok) {
    const errorData = await create.json();
    throw new Error(`Error al crear carpeta: ${errorData.error?.message || create.statusText}`);
  }

  const folder = await create.json();
  return folder.id;
};

export const uploadFileToDrive = async (
  token: string, blob: Blob, name: string, folderId: string,
  appProperties?: Record<string, string>,
) => {
  const metadata = { name, parents: [folderId], ...(appProperties ? { appProperties } : {}) };
  const boundary = 'vpo_digital_upload_boundary';
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;

  const metadataPart = `Content-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}`;
  const mediaPart = `\r\nContent-Type: ${blob.type}\r\n\r\n`;

  const multipartBody = new Blob([
    delimiter,
    metadataPart,
    delimiter,
    mediaPart,
    blob,
    closeDelimiter
  ], { type: `multipart/related; boundary=${boundary}` });

  const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`
    },
    body: multipartBody
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(`Error al subir ${name}: ${errorData.error?.message || res.statusText}`);
  }

  const data = await res.json();
  return data;
};

// ─── Historial (plan Pro) ──────────────────────────────────────────────────
// Cada valoración se guarda como PDF y, al lado, un JSON con los datos del
// formulario para poder reabrirla. Todo vive en el Drive del médico; VPO
// Digital no guarda datos de pacientes en sus servidores.

export interface HistoryItem {
  id: string;          // id del JSON
  name: string;
  createdTime: string;
  pdfId?: string;
  paciente?: string;
}

export const listHistory = async (token: string, folderId: string): Promise<HistoryItem[]> => {
  const q = `'${folderId}' in parents and trashed=false and appProperties has { key='vpo_tipo' and value='valoracion' }`;
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}`
    + '&orderBy=createdTime desc&pageSize=100&fields=files(id,name,createdTime,appProperties)';
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(`Error al leer el historial: ${err.error?.message || res.statusText}`);
  }
  const data = await res.json();
  return (data.files || []).map((f: any) => ({
    id: f.id,
    name: f.name,
    createdTime: f.createdTime,
    pdfId: f.appProperties?.vpo_pdf || undefined,
    paciente: f.appProperties?.vpo_paciente || undefined,
  }));
};

export const downloadJson = async (token: string, fileId: string): Promise<any> => {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`No se pudo abrir la valoración (${res.status})`);
  return res.json();
};
