import { VPOData, Gender } from '../../types';
import { getSpecialty, APFEL_RISK } from '../../config/specialties';
import { countApfel } from '../vpo/generateClinicalNote';
import { cardioPathway, cardioPathwayText, CONDUCTA_LABEL, RIESGO_CX_LABEL } from '../vpo/cardioPathway';
import { anticoagulacionPorVA } from '../../scoring/cha2ds2va';
import { planPre, planMedRows, MedRow } from '../vpo/planText';

/**
 * Contenido del PDF, separado del dibujo (buildVpoPdf.ts) para poder probarlo.
 * Reglas del rediseño (20 dic 2026):
 *  - Solo lo positivo con su detalle; lo negado va en una línea.
 *  - Solo los signos y laboratorios capturados; los fuera de rango se marcan.
 *  - Cada cosa una vez: el plan sale de planText (mismo texto que la nota).
 *  - Sin textos de relleno (unidad, servicio o médico de ejemplo).
 */

export type Pair = [label: string, value: string];
export type Score = { label: string; value: string; lectura: string; alto?: boolean };
export type Lab = { label: string; value: string; alto?: boolean };

export interface PdfContent {
  unidad: string;
  servicio: string;
  titulo: string;
  fecha: string;
  hora: string;
  urgencia: boolean;
  paciente: Pair[];
  escalas: Score[];
  otrasEscalas: string;
  avisosRiesgo: string[];
  positivos: string[];
  negados: string;
  otros: Pair[];
  signos: Lab[];
  labs: Lab[];
  gabinete: string[];
  bloqueEspecialidad: { titulo: string; lineas: string[] } | null;
  pre: string[];
  meds: MedRow[];
  trans: string[];
  post: string[];
  firmas: { nombre: string; rol: string; matricula: string }[];
  ajustesManuales: boolean;
  marca: boolean;
}

const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const has = (v: unknown) => num(v) > 0;
const fmt = (v: unknown) => {
  const n = num(v);
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10);
};
const bullets = (t: string | undefined) =>
  (t || '')
    .split('\n')
    .map((l) => l.replace(/^\s*[-•]\s*/, '').trim())
    .filter((l) => l && !/^Sin recomendaciones específicas/i.test(l));

const fechaLarga = (iso: string) => {
  if (!iso) return '';
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
};

const sexo = (g: unknown) => (g === Gender.FEMALE || g === 'Fem' ? 'Femenino' : g === Gender.MALE || g === 'Masc' ? 'Masculino' : String(g || ''));

export const buildPdfContent = (d: VPOData): PdfContent => {
  const specialty = getSpecialty(d.especialidad_live);
  const ruta = cardioPathway(d);
  const apfel = countApfel(d);

  const paciente: Pair[] = [
    ['Nombre', d.nombre || ''],
    ['Ficha / NSS', d.nss || ''],
    ['Cama', d.cama || ''],
    ['Edad', d.edad ? `${d.edad} años` : ''],
    ['Sexo', sexo(d.genero)],
    ['Peso / talla', [has(d.peso) && `${fmt(d.peso)} kg`, has(d.talla) && `${fmt(d.talla)} m`].filter(Boolean).join(' · ')],
    ['IMC', has(d.imc) ? fmt(d.imc) : ''],
    ['Cirugía', d.cirugiaProgramada || ''],
    ['Diagnóstico', d.diagnosticoQuirurgico || ''],
    ['Tipo', d.esUrgencia ? 'Urgencia' : 'Electiva'],
    ['Fecha de cirugía', d.fechaQx ? fechaLarga(d.fechaQx) : ''],
  ].filter(([, v]) => v) as Pair[];

  // Escalas: primero las de la especialidad, con su lectura.
  const all: Record<string, Score | null> = {
    asa: d.asa ? { label: 'ASA', value: `${d.asa}${d.esUrgencia ? '-E' : ''}`, lectura: '', alto: ['III', 'IV', 'V'].includes(d.asa) } : null,
    lee: d.lee ? { label: 'Lee (RCRI)', value: d.lee, lectura: '', alto: ['III', 'IV'].includes(d.lee) } : null,
    gupta: { label: 'Gupta (IAM/paro)', value: `${fmt(d.gupta || 0)}%`, lectura: num(d.gupta) >= 1 ? 'Riesgo elevado' : 'Riesgo bajo', alto: num(d.gupta) >= 1 },
    mets: { label: 'Capacidad funcional', value: `${fmt(d.mets_estimated || 4)} METs`, lectura: num(d.mets_estimated || 4) < 4 ? 'Pobre (menos de 4)' : 'Adecuada', alto: num(d.mets_estimated || 4) < 4 },
    ariscat: { label: 'ARISCAT', value: `${fmt(d.ariscat_total || 0)} pts`, lectura: d.ariscat_categoria || '', alto: num(d.ariscat_total) >= 45 },
    caprini: { label: 'Caprini', value: `${fmt(d.caprini || 0)} pts`, lectura: num(d.caprini) >= 5 ? 'Riesgo alto de TEV' : num(d.caprini) >= 3 ? 'Riesgo moderado de TEV' : 'Riesgo bajo de TEV', alto: num(d.caprini) >= 5 },
    stopbang: { label: 'STOP-Bang', value: `${fmt(d.stopbang_total || 0)} pts`, lectura: d.stopbang_risk ? `Riesgo ${String(d.stopbang_risk).toLowerCase()} de SAOS` : '', alto: num(d.stopbang_total) >= 5 },
    mallampati: d.mallampati ? { label: 'Mallampati', value: d.mallampati, lectura: ['III', 'IV'].includes(d.mallampati) ? 'Posible vía aérea difícil' : '', alto: ['III', 'IV'].includes(d.mallampati) } : null,
    apfel: { label: 'Apfel', value: `${apfel}/4`, lectura: `Riesgo de NVPO ${APFEL_RISK[apfel]}%`, alto: apfel >= 3 },
    cha2ds2vasc: (d.arritmia_tipo === 'fa' || d.valvula_protesis) ? { label: 'CHA2DS2-VA', value: String(d.cha2ds2va ?? '-'), lectura: anticoagulacionPorVA(d.cha2ds2va), alto: num(d.cha2ds2va) >= 2 } : null,
    esc_cx: { label: 'Riesgo quirúrgico ESC', value: RIESGO_CX_LABEL[ruta.riesgoCx], lectura: '', alto: ruta.riesgoCx === 'alto' },
    np: ruta.npElevado === null ? null : { label: 'Péptido natriurético', value: ruta.npElevado ? 'Elevado' : 'Normal', lectura: '', alto: !!ruta.npElevado },
    conducta: { label: 'Conducta', value: CONDUCTA_LABEL[ruta.conducta], lectura: '', alto: ruta.conducta === 'diferir' },
  };
  const order = [...specialty.headerScales, 'asa', 'lee', 'caprini', 'cha2ds2vasc'].filter((k, i, a) => a.indexOf(k) === i);
  const escalas = (order.map((k) => all[k]).filter(Boolean) as Score[])
    .map((s) => ({ ...s, lectura: s.lectura ? s.lectura.charAt(0).toUpperCase() + s.lectura.slice(1) : '' }));

  const otras: string[] = [];
  if (d.goldman) otras.push(`Goldman ${d.goldman}`);
  if (d.detsky) otras.push(`Detsky ${d.detsky}`);
  if (has(d.nsqip_total)) otras.push(`NSQIP ${fmt(d.nsqip_total)}%`);
  if (has(d.hasbled) && (d.arritmia_tipo === 'fa' || d.valvula_protesis)) otras.push(`HAS-BLED ${fmt(d.hasbled)}`);
  if (has(d.fragilidad_score) && num(d.fragilidad_score) > 1) otras.push(`Fragilidad (CFS) ${fmt(d.fragilidad_score)}`);
  if (d.cancer_activo) otras.push(`Khorana ${fmt(d.khorana_total || 0)}`);

  const avisosRiesgo: string[] = [];
  if (num(d.nsqip_total) >= 10) avisosRiesgo.push(`NSQIP ${fmt(d.nsqip_total)}%: riesgo alto de complicación mayor a 30 días; en cirugía electiva, valorar diferir hasta optimizar.`);
  if (num(d.stopbang_total) >= 5) avisosRiesgo.push(`STOP-Bang ${fmt(d.stopbang_total)}: probable SAOS moderado a grave; vigilar oximetría en el posoperatorio y usar CPAP si ya lo tiene.`);
  if (num(d.fragilidad_score) >= 5) avisosRiesgo.push(`Fragilidad (CFS ${fmt(d.fragilidad_score)}): riesgo alto de delirium; medidas de prevención y movilización temprana.`);

  // Antecedentes: solo lo positivo con detalle.
  const positivos: string[] = [];
  const negados: string[] = [];
  const add = (on: boolean, label: string, detalle: string) => (on ? positivos.push(detalle ? `${label}: ${detalle}` : label) : negados.push(label === 'EVC' ? label : label.toLowerCase()));
  add(!!d.hta, 'Hipertensión', [d.hta_control && `${d.hta_control}`, d.hta_tiempo && `${d.hta_tiempo} años`].filter(Boolean).join(', '));
  add(!!d.diabetes, 'Diabetes', [d.diabetesTipo && `tipo ${d.diabetesTipo}`, d.diabetesTiempo && `${d.diabetesTiempo} años`, d.usaInsulina && 'con insulina'].filter(Boolean).join(', '));
  add(!!d.cardiopatiaIsquemica, 'Cardiopatía isquémica', [d.cardio_tipo_evento === 'iam' ? `IAM${d.cardio_fecha_evento ? ` (${d.cardio_fecha_evento})` : ''}` : d.cardio_tipo_evento === 'angina_inestable' ? 'angina inestable' : d.cardiopatiaIsquemica ? 'angina estable' : '', d.cardio_stent && `stent ${d.stent_tipo || ''}${d.stent_fecha_colocacion ? ` (${String(d.stent_fecha_colocacion).slice(0, 10)})` : ''}`].filter(Boolean).join(', '));
  add(!!d.icc, 'Insuficiencia cardiaca', [d.icc_nyha && `NYHA ${d.icc_nyha}`, d.icc_evolucion && (d.icc_evolucion === 'aguda' ? 'aguda' : 'crónica'), d.icc_historia_eap && 'antecedente de EAP'].filter(Boolean).join(', '));
  add(!!d.arritmias, 'Arritmia', [d.arritmia_tipo === 'fa' ? 'fibrilación auricular' : d.arritmia_tipo, d.marcapasos && 'marcapasos'].filter(Boolean).join(', '));
  add(!!d.valvulopatia, 'Valvulopatía', [d.valvula_afectada, d.valvula_patologia, d.valvula_severidad].filter(Boolean).join(' '));
  add(!!d.enfRenalCronica, 'Enfermedad renal crónica', [d.erc_estadio && `G${d.erc_estadio}`, d.erc_dialisis ? 'en diálisis' : ''].filter(Boolean).join(', '));
  add(!!d.neumopatia, 'Neumopatía', [d.neumo_tipo && String(d.neumo_tipo).toUpperCase(), d.neumo_o2 && 'con oxígeno'].filter(Boolean).join(', '));
  add(!!d.evc, 'EVC', [d.evc_tipo, d.evc_fecha].filter(Boolean).join(', '));
  add(!!d.hepatopatia, 'Hepatopatía', [d.hepato_tipo, d.hepato_child && `Child ${d.hepato_child}`, d.hepato_coagulopatia && 'coagulopatía'].filter(Boolean).join(', '));
  add(!!d.coagulopatia, 'Coagulopatía', d.coag_tipo || '');
  add(!!d.tabaquismo, 'Tabaquismo', has(d.indiceTabaquico) ? `índice tabáquico ${fmt(d.indiceTabaquico)}` : '');
  add(!!d.alergicos, 'Alergias', d.alergicosDetalle || '');
  add(!!d.cancer_activo, 'Cáncer activo', '');

  const otros: Pair[] = [
    ['Cirugías previas', d.cirugiasPrevias || ''],
    ['Otros diagnósticos', d.otrasEnfermedades || ''],
    ['Tratamiento actual', d.tratamientoActual || ''],
  ].filter(([, v]) => v && String(v).trim() && String(v).trim() !== '-') as Pair[];

  // Exploración positiva se suma a los antecedentes.
  const ef: string[] = [];
  if (d.exploracion_ingurgitacion) ef.push('ingurgitación yugular');
  if (d.exploracion_s3) ef.push('tercer ruido');
  if (d.exploracion_estertores) ef.push('estertores');
  if (d.exploracion_edema) ef.push('edema de miembros inferiores');
  if (d.exploracion_estenosis_aortica) ef.push('soplo de estenosis aórtica');
  if (d.exploracion_soplo_carotideo) ef.push('soplo carotídeo o déficit focal');
  if (ef.length) positivos.push(`Exploración física: ${ef.join(', ')}`);

  const signos: Lab[] = [];
  if (has(d.taSistolica)) signos.push({ label: 'TA', value: `${fmt(d.taSistolica)}/${fmt(d.taDiastolica)} mmHg`, alto: num(d.taSistolica) >= 180 || num(d.taDiastolica) >= 110 });
  if (has(d.fc)) signos.push({ label: 'FC', value: `${fmt(d.fc)} lpm`, alto: num(d.fc) > 100 });
  if (has(d.fr)) signos.push({ label: 'FR', value: `${fmt(d.fr)} rpm` });
  if (has(d.temp)) signos.push({ label: 'Temp', value: `${fmt(d.temp)} °C`, alto: num(d.temp) >= 38 });
  if (has(d.sato2)) signos.push({ label: 'SatO2', value: `${fmt(d.sato2)}%`, alto: num(d.sato2) < 90 });
  if (has(d.glucosaCapilar)) signos.push({ label: 'Glucosa capilar', value: `${fmt(d.glucosaCapilar)} mg/dL`, alto: num(d.glucosaCapilar) > 180 });

  const plaq = num(d.plaquetas) > 1000 ? num(d.plaquetas) / 1000 : num(d.plaquetas);
  const labs: Lab[] = [];
  const lab = (on: boolean, label: string, value: string, alto = false) => on && labs.push({ label, value, alto });
  lab(has(d.hb), 'Hb', `${fmt(d.hb)} g/dL`, num(d.hb) < 10);
  lab(has(d.leucocitos), 'Leucocitos', fmt(d.leucocitos));
  lab(plaq > 0, 'Plaquetas', `${fmt(plaq)} mil`, plaq < 100);
  lab(has(d.glucosaCentral), 'Glucosa', `${fmt(d.glucosaCentral)} mg/dL`, num(d.glucosaCentral) > 180);
  lab(has(d.creatinina), 'Creatinina', `${fmt(d.creatinina)} mg/dL`, num(d.creatinina) > 1.5);
  lab(has(d.tfg), 'TFG (CKD-EPI)', `${fmt(d.tfg)} ml/min`, num(d.tfg) < 60);
  lab(has(d.urea), 'Urea', fmt(d.urea));
  lab(has(d.na), 'Na', `${fmt(d.na)} mEq/L`, num(d.na) < 130 || num(d.na) > 150);
  lab(has(d.k), 'K', `${fmt(d.k)} mEq/L`, num(d.k) < 3.5 || num(d.k) > 5.5);
  lab(has(d.cl), 'Cl', `${fmt(d.cl)} mEq/L`);
  lab(has(d.inr), 'INR', fmt(d.inr), num(d.inr) >= 1.5);
  lab(has(d.tp), 'TP', `${fmt(d.tp)} s`);
  lab(has(d.ttp), 'TTP', `${fmt(d.ttp)} s`);
  lab(has(d.ntprobnp), 'NT-proBNP', `${fmt(d.ntprobnp)} pg/mL`, num(d.ntprobnp) >= 300);
  lab(has(d.bnp), 'BNP', `${fmt(d.bnp)} pg/mL`, num(d.bnp) >= 92);
  lab(has(d.troponina), 'Troponina hs', `${fmt(d.troponina)} ng/L`);
  lab(has(d.ddimer), 'Dímero D', `${fmt(d.ddimer)} ng/mL`, num(d.ddimer) > 500);

  const gabinete: string[] = [];
  const ecgCapturado = d.ecg_ritmo_especifico || has(d.ecg_frecuencia) || d.ecg_isquemia || d.ecg_hvi || (d.ecg_bloqueo && d.ecg_bloqueo !== 'Ninguno');
  if (ecgCapturado) {
    const partes = [d.ecg_ritmo_especifico && `ritmo ${d.ecg_ritmo_especifico}`, has(d.ecg_frecuencia) && `${fmt(d.ecg_frecuencia)} lpm`,
      d.ecg_bloqueo && d.ecg_bloqueo !== 'Ninguno' && `bloqueo ${String(d.ecg_bloqueo).replace(/_/g, ' ')}`,
      d.ecg_isquemia && 'datos de isquemia', d.ecg_hvi && 'HVI', d.ecg_brihh_completo && 'BRIHH completo', d.ecg_extrasistoles && 'extrasístoles ventriculares'].filter(Boolean);
    gabinete.push(`ECG: ${partes.join(', ')}.`);
  }
  if (d.rx_descripcion) gabinete.push(`Radiografía de tórax: ${d.rx_descripcion}`);

  let bloqueEspecialidad: PdfContent['bloqueEspecialidad'] = null;
  if (specialty.id === 'cardiologia') {
    bloqueEspecialidad = { titulo: 'Ruta cardiovascular (ESC 2022 / ACC-AHA 2024)', lineas: bullets(cardioPathwayText(d)) };
  }

  const firmas = [
    { nombre: d.elaboro || '', rol: 'Médico que realizó', matricula: d.matricula || '' },
    ...(d.residente || d.residente_matricula ? [{ nombre: d.residente || '', rol: 'Médico residente', matricula: d.residente_matricula || '' }] : []),
  ];

  return {
    unidad: (d.unidadMedica || '').trim(),
    servicio: (d.servicioSolicitante || '').trim(),
    titulo: specialty.noteTitle,
    fecha: fechaLarga(d.fecha),
    hora: d.hora || '',
    urgencia: !!d.esUrgencia,
    paciente,
    escalas,
    otrasEscalas: otras.join(' · '),
    avisosRiesgo,
    positivos,
    negados: negados.length ? `Niega ${negados.join(', ')}.` : '',
    otros,
    signos,
    labs,
    gabinete,
    bloqueEspecialidad,
    pre: bullets(planPre(d)),
    meds: planMedRows(d),
    trans: bullets(d.plan_trans),
    post: bullets(d.plan_post),
    firmas,
    ajustesManuales: Object.keys(d.risk_overrides || {}).length > 0,
    marca: d.pro_live !== true,
  };
};

/** Fuentes estándar de jsPDF: solo Latin-1 (WinAnsi). Cambia lo que no se vería. */
export const pdfSafe = (t: string): string =>
  (t || '')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 0x2080))
    .replace(/[⁰-⁹]/g, (c) => String('⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)))
    .replace(/→/g, '->')
    .replace(/[←↑↓]/g, '')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/•/g, '-')
    .replace(/…/g, '...')
    .replace(/µ/g, 'u')
    // Todo lo demás fuera de Latin-1 (emojis, símbolos) se quita.
    .replace(/[^\x00-\xFF]/g, '');
