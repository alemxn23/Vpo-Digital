import type { jsPDF } from 'jspdf';

/**
 * Captura las páginas del reporte (#print-page-1 y #print-page-2) y arma el PDF
 * tamaño carta, partiendo el contenido largo en varias hojas.
 */
export const generateVpoPdf = async (): Promise<jsPDF> => {
  // jsPDF y html2canvas pesan ~600 KB: se descargan sólo cuando alguien genera el PDF.
  const [{ jsPDF }, { default: html2canvas }] = await Promise.all([import('jspdf'), import('html2canvas')]);

  const page1 = document.getElementById('print-page-1');
  if (!page1) throw new Error("Página del reporte no encontrada. Intente recargar la página.");
  const page2 = document.getElementById('print-page-2'); // opcional

  const pdf = new jsPDF('p', 'mm', 'letter');
  const pdfWidth = pdf.internal.pageSize.getWidth();
  const pdfHeight = pdf.internal.pageSize.getHeight();

  // Renders the element to a canvas at full content height (no cropping here).
  const captureCanvas = async (element: HTMLElement): Promise<HTMLCanvasElement> => {
    await new Promise(resolve => setTimeout(resolve, 500));
    return html2canvas(element, {
      scale: 3,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
      width: 794,
      windowWidth: 794,
      scrollX: 0,
      scrollY: 0,
      onclone: (clonedDoc) => {
        const clonedEl = clonedDoc.getElementById(element.id);
        const body = clonedDoc.body;
        if (clonedEl) {
          while (body.firstChild) body.removeChild(body.firstChild);
          body.appendChild(clonedEl);
          clonedEl.style.width = '794px';
          clonedEl.style.margin = '0 auto';
          clonedEl.style.padding = '0';
          clonedEl.style.position = 'static';
          clonedEl.style.transform = 'none';
        }
        body.style.width = '794px';
        body.style.margin = '0';
        body.style.padding = '0';
        body.style.backgroundColor = '#ffffff';
      }
    });
  };

  // Slices a (possibly very tall) canvas across as many physical PDF pages as needed,
  // so long content (many medicamentos/alertas) is never cut off at the end of the report.
  // Previously the full-height canvas was squeezed onto a single PDF page, silently
  // clipping anything past the physical page height (e.g. the final plan and signatures).
  let isFirstPdfPage = true;
  const addCanvasPaginated = (canvas: HTMLCanvasElement) => {
    const mmPerPx = pdfWidth / canvas.width;
    const pageHeightPx = Math.floor(pdfHeight / mmPerPx);

    for (let offsetY = 0; offsetY < canvas.height; offsetY += pageHeightPx) {
      const sliceHeightPx = Math.min(pageHeightPx, canvas.height - offsetY);

      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = canvas.width;
      sliceCanvas.height = sliceHeightPx;
      const ctx = sliceCanvas.getContext('2d');
      if (!ctx) continue;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, sliceHeightPx);
      ctx.drawImage(canvas, 0, offsetY, canvas.width, sliceHeightPx, 0, 0, canvas.width, sliceHeightPx);

      if (!isFirstPdfPage) pdf.addPage();
      isFirstPdfPage = false;

      const sliceDataUrl = sliceCanvas.toDataURL('image/png', 1.0);
      pdf.addImage(sliceDataUrl, 'PNG', 0, 0, pdfWidth, sliceHeightPx * mmPerPx);
    }
  };

  const canvas1 = await captureCanvas(page1);
  addCanvasPaginated(canvas1);

  // Página 2 es opcional — si existe, la agrega (paginada dinámicamente también)
  if (page2) {
    const canvas2 = await captureCanvas(page2);
    addCanvasPaginated(canvas2);
  }

  return pdf;
};
