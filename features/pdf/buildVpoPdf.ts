import type { jsPDF } from 'jspdf';
import { VPOData } from '../../types';
import { buildPdfContent, pdfSafe, PdfContent, Lab } from './pdfContent';

/**
 * PDF de la VPO escrito como texto (no como foto de la pantalla).
 * Tamaño carta, márgenes de 14 mm, Helvetica. Ninguna línea se corta entre hojas:
 * antes de cada bloque se revisa si cabe y, si no, se pasa a la hoja siguiente.
 */

const NAVY: [number, number, number] = [30, 58, 138];
const RED: [number, number, number] = [185, 28, 28];
const INK: [number, number, number] = [30, 41, 59];
const MUTED: [number, number, number] = [100, 116, 139];
const RULE: [number, number, number] = [203, 213, 225];
const FILL: [number, number, number] = [241, 245, 249];

const M = 14; // margen
const LH = 4.1; // alto de línea a 9 pt

export const buildVpoPdf = async (data: VPOData, logos: string[] = []): Promise<jsPDF> => {
  const { jsPDF } = await import('jspdf');
  const c = buildPdfContent(data);
  const doc = new jsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const CW = W - 2 * M;
  const BOTTOM = H - 16;
  let y = M;

  const setFont = (size: number, style: 'normal' | 'bold' | 'italic' = 'normal', color: [number, number, number] = INK) => {
    doc.setFont('helvetica', style);
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };
  const wrap = (t: string, width: number) => doc.splitTextToSize(pdfSafe(t), width) as string[];

  const header = (first: boolean) => {
    y = M;
    let x = M;
    // Logos del médico, chicos (máx. 16 mm de alto).
    for (const src of logos.slice(0, 2)) {
      try {
        const p = doc.getImageProperties(src);
        const ratio = p.width / p.height;
        let h = 14;
        let w = ratio * h;
        if (w > 32) {
          w = 32;
          h = w / ratio;
        }
        doc.addImage(src, 'PNG', x, y, w, h);
        x += w + 4;
      } catch {
        /* logo inválido: se omite */
      }
    }
    const textX = x;
    setFont(11, 'bold', INK);
    if (c.unidad) doc.text(pdfSafe(c.unidad), textX, y + 4.5, { maxWidth: W - M - textX - 70 });
    setFont(9, 'normal', MUTED);
    if (c.servicio) doc.text(pdfSafe(c.servicio), textX, y + 9.5, { maxWidth: W - M - textX - 70 });
    setFont(12, 'bold', NAVY);
    doc.text(pdfSafe(c.titulo), W - M, y + 4.5, { align: 'right' });
    setFont(8.5, 'normal', MUTED);
    doc.text(pdfSafe([c.fecha, c.hora].filter(Boolean).join(' · ')), W - M, y + 9.5, { align: 'right' });
    if (!first) {
      const nombre = c.paciente.find(([l]) => l === 'Nombre')?.[1] || '';
      const ficha = c.paciente.find(([l]) => l === 'Ficha / NSS')?.[1] || '';
      doc.text(pdfSafe([nombre, ficha && `Ficha/NSS ${ficha}`].filter(Boolean).join(' · ')), W - M, y + 13.5, { align: 'right' });
    }
    y += 17;
    doc.setDrawColor(...NAVY);
    doc.setLineWidth(0.6);
    doc.line(M, y, W - M, y);
    y += 5;
  };

  const newPage = () => {
    doc.addPage();
    header(false);
  };
  const ensure = (h: number) => {
    if (y + h > BOTTOM) newPage();
  };

  const sectionTitle = (t: string) => {
    // Título y al menos dos líneas de su contenido en la misma hoja.
    ensure(20);
    y += 2;
    setFont(9.5, 'bold', NAVY);
    doc.text(pdfSafe(t.toUpperCase()), M, y);
    y += 1.5;
    doc.setDrawColor(...RULE);
    doc.setLineWidth(0.3);
    doc.line(M, y, W - M, y);
    y += 4;
  };

  const paragraph = (t: string, opts: { indent?: number; bullet?: boolean; size?: number; style?: 'normal' | 'bold' | 'italic'; color?: [number, number, number] } = {}) => {
    const indent = opts.indent ?? 0;
    const size = opts.size ?? 9;
    const lh = (LH * size) / 9;
    const bx = M + indent;
    const tx = bx + (opts.bullet ? 3.5 : 0);
    setFont(size, opts.style ?? 'normal', opts.color ?? INK);
    const lines = wrap(t, W - M - tx);
    lines.forEach((ln, i) => {
      ensure(lh);
      if (i === 0 && opts.bullet) doc.text('-', bx, y);
      doc.text(ln, tx, y);
      y += lh;
    });
  };

  const bulletList = (items: string[]) => {
    items.forEach((t) => {
      paragraph(t, { bullet: true });
      y += 0.8;
    });
  };

  // Rejilla de pares etiqueta: valor en N columnas.
  const pairGrid = (pairs: [string, string][], cols: number) => {
    const colW = CW / cols;
    for (let i = 0; i < pairs.length; i += cols) {
      const row = pairs.slice(i, i + cols);
      const heights = row.map(([l, v]) => {
        setFont(9);
        return wrap(`${l}: ${v}`, colW - 3).length;
      });
      const h = Math.max(...heights) * LH + 1;
      ensure(h);
      row.forEach(([l, v], j) => {
        const x = M + j * colW;
        setFont(8, 'normal', MUTED);
        const label = `${pdfSafe(l)}: `;
        doc.text(label, x, y);
        const lw = doc.getTextWidth(label);
        setFont(9, 'bold', INK);
        const lines = wrap(v, colW - 3 - lw);
        lines.forEach((ln, k) => doc.text(ln, k === 0 ? x + lw : x, y + k * LH));
      });
      y += h;
    }
  };

  // Valores en línea (signos, laboratorios): "Hb 9.8 g/dL · K 5.9 mEq/L", los altos en rojo y negritas.
  const inlineValues = (title: string, vals: Lab[]) => {
    if (!vals.length) return;
    ensure(LH * 2);
    setFont(8, 'normal', MUTED);
    doc.text(pdfSafe(title), M, y);
    y += LH;
    let x = M;
    vals.forEach((v, i) => {
      const label = `${pdfSafe(v.label)} `;
      const value = pdfSafe(v.value) + (i < vals.length - 1 ? '   ·   ' : '');
      setFont(9, 'normal', MUTED);
      const lw = doc.getTextWidth(label);
      setFont(9, 'bold', v.alto ? RED : INK);
      const vw = doc.getTextWidth(value);
      if (x + lw + vw > W - M) {
        x = M;
        y += LH;
        ensure(LH);
      }
      setFont(9, 'normal', MUTED);
      doc.text(label, x, y);
      setFont(9, 'bold', v.alto ? RED : INK);
      doc.text(value, x + lw, y);
      x += lw + vw;
    });
    y += LH + 1.5;
  };

  // ---------------- Página 1 ----------------
  header(true);

  if (c.urgencia) {
    ensure(9);
    doc.setFillColor(...RED);
    doc.roundedRect(M, y - 4, CW, 7, 1.2, 1.2, 'F');
    setFont(9, 'bold', [255, 255, 255]);
    doc.text('CIRUGÍA DE URGENCIA: ayuno no garantizado; ASA con sufijo E.', M + 3, y + 0.6);
    y += 7;
  }

  // Ficha del paciente en un recuadro gris.
  {
    const startY = y;
    y += 4;
    pairGrid(c.paciente, 3);
    const h = y - startY;
    doc.setDrawColor(...RULE);
    doc.setLineWidth(0.3);
    doc.roundedRect(M - 2, startY, CW + 4, h + 1, 1.5, 1.5, 'S');
    y += 3;
  }

  // Riesgo
  sectionTitle('Estratificación de riesgo');
  {
    const colW = [52, 40, CW - 92];
    const rowH = 5.4;
    ensure(rowH * 2);
    setFont(8, 'bold', MUTED);
    doc.text('Escala', M, y);
    doc.text('Resultado', M + colW[0], y);
    doc.text('Lectura', M + colW[0] + colW[1], y);
    y += 2;
    doc.setDrawColor(...RULE);
    doc.line(M, y, W - M, y);
    y += 3.5;
    c.escalas.forEach((s) => {
      const lect = wrap(s.lectura, colW[2] - 2);
      const h = Math.max(1, lect.length) * LH + 1.3;
      ensure(h);
      setFont(9, 'normal', INK);
      doc.text(pdfSafe(s.label), M, y);
      setFont(9, 'bold', s.alto ? RED : INK);
      doc.text(pdfSafe(s.value), M + colW[0], y);
      setFont(9, 'normal', s.alto ? RED : INK);
      lect.forEach((ln, i) => doc.text(ln, M + colW[0] + colW[1], y + i * LH));
      y += h;
    });
    if (c.otrasEscalas) {
      y += 1;
      paragraph(`Otras escalas: ${c.otrasEscalas}`, { size: 8, color: MUTED });
    }
    if (c.avisosRiesgo.length) {
      y += 1.5;
      c.avisosRiesgo.forEach((t) => paragraph(t, { bullet: true, color: RED, size: 8.8 }));
    }
  }

  if (c.bloqueEspecialidad) {
    sectionTitle(c.bloqueEspecialidad.titulo);
    bulletList(c.bloqueEspecialidad.lineas);
  }

  sectionTitle('Antecedentes');
  if (c.positivos.length) bulletList(c.positivos);
  if (c.negados) paragraph(c.negados, { color: MUTED, size: 8.5 });
  if (c.otros.length) {
    y += 1;
    c.otros.forEach(([l, v]) => paragraph(`${l}: ${v}`, { size: 8.8 }));
  }

  if (c.signos.length || c.labs.length || c.gabinete.length) {
    sectionTitle('Signos vitales, laboratorios y gabinete');
    inlineValues('Signos vitales', c.signos);
    inlineValues('Laboratorios', c.labs);
    if (c.gabinete.length) bulletList(c.gabinete);
  }

  // ---------------- Plan ----------------
  sectionTitle('Plan pre-quirúrgico');
  bulletList(c.pre.length ? c.pre : ['Sin indicaciones adicionales.']);

  if (c.meds.length) {
    sectionTitle('Medicamentos');
    const nameW = 46;
    const actW = 22;
    const textX = M + nameW + actW;
    c.meds.forEach((m) => {
      setFont(9);
      const lines = wrap(m.text || '', W - M - textX);
      const nameLines = wrap(m.name, nameW - 2);
      const h = Math.max(lines.length, nameLines.length, 1) * LH + 1.6;
      ensure(h);
      setFont(9, 'bold', INK);
      nameLines.forEach((ln, i) => doc.text(ln, M, y + i * LH));
      const color: [number, number, number] = m.action === 'stop' ? RED : m.action === 'adjust' ? [161, 98, 7] : [21, 128, 61];
      setFont(8.5, 'bold', color);
      doc.text(pdfSafe(m.label.toUpperCase()), M + nameW, y);
      setFont(9, 'normal', INK);
      lines.forEach((ln, i) => doc.text(ln, textX, y + i * LH));
      y += h;
      doc.setDrawColor(...FILL);
      doc.line(M, y - 2.6, W - M, y - 2.6);
    });
  }

  if (c.trans.length) {
    sectionTitle('Para el equipo quirúrgico-anestésico');
    bulletList(c.trans);
  }
  if (c.post.length) {
    sectionTitle('Plan post-quirúrgico');
    bulletList(c.post);
  }

  if (c.ajustesManuales) {
    y += 2;
    paragraph('Nota: algunas escalas incluyen ajustes manuales del médico tratante.', { size: 8, style: 'italic', color: MUTED });
  }

  // ---------------- Firmas ----------------
  {
    ensure(34);
    y += 18;
    const n = c.firmas.length;
    const w = n === 1 ? 80 : (CW - 20) / 2;
    c.firmas.forEach((f, i) => {
      const x = n === 1 ? W - M - w : M + i * (w + 20);
      doc.setDrawColor(...INK);
      doc.setLineWidth(0.3);
      doc.line(x, y, x + w, y);
      setFont(9, 'bold', INK);
      doc.text(pdfSafe(f.nombre || ' '), x + w / 2, y + 4.5, { align: 'center', maxWidth: w });
      setFont(8, 'normal', MUTED);
      doc.text(pdfSafe(f.rol), x + w / 2, y + 8.5, { align: 'center' });
      if (f.matricula) doc.text(pdfSafe(`Cédula / matrícula: ${f.matricula}`), x + w / 2, y + 12, { align: 'center' });
    });
    y += 14;
  }

  // ---------------- Pie en todas las hojas ----------------
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...RULE);
    doc.setLineWidth(0.3);
    doc.line(M, H - 11, W - M, H - 11);
    setFont(7.5, 'normal', MUTED);
    if (c.marca) doc.text('Generado con VPO Digital · vpo.mx', M, H - 7);
    doc.text(`Hoja ${p} de ${pages}`, W - M, H - 7, { align: 'right' });
  }

  return doc;
};

export type { PdfContent };
