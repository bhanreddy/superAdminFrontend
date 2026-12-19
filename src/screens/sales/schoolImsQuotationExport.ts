import { Platform } from 'react-native';
import { quotationFilename, quotationMarkup, quotationStyles, quotationWidth, type SchoolImsQuotation } from './schoolImsQuotation';

export async function downloadSchoolImsQuotation(quotation: SchoolImsQuotation) {
  const filename = quotationFilename(quotation.school).replace('Quotation.pdf', quotation.official
    ? 'Quotation-' + quotation.official.number.replace(/[^A-Z0-9-]/gi, '') + '-v' + quotation.official.version + '.pdf'
    : 'Estimate.pdf');
  const markup = quotationMarkup(quotation);

  if (Platform.OS === 'web') {
    const [{ jsPDF }, { default: html2canvas }] = await Promise.all([import('jspdf'), import('html2canvas')]);
    const container = document.createElement('div');
    container.setAttribute('aria-hidden', 'true');
    Object.assign(container.style, { position: 'fixed', left: '-10000px', top: '0', width: `${quotationWidth}px` });
    container.innerHTML = `<style>${quotationStyles}</style>${markup}`;
    document.body.appendChild(container);
    try {
      // Render with browser fonts so names keep their script and shaping.
      const canvas = await html2canvas(container.lastElementChild as HTMLElement, {
        scale: 2, backgroundColor: '#ffffff', logging: false, windowWidth: quotationWidth,
      });
      const pdf = new jsPDF({ format: 'a4', unit: 'mm', compress: true });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const scale = Math.min(pageWidth / canvas.width, pageHeight / canvas.height);
      pdf.setProperties({ title: quotation.official ? 'SchoolIMS Software Quotation' : 'SchoolIMS Pricing Estimate', subject: quotation.school });
      pdf.addImage(canvas, 'PNG', (pageWidth - canvas.width * scale) / 2, 0, canvas.width * scale, canvas.height * scale, undefined, 'FAST');
      pdf.save(filename);
    } finally {
      container.remove();
    }
    return;
  }

  const [FileSystem, Sharing, Print] = await Promise.all([
    import('expo-file-system/legacy'), import('expo-sharing'), import('expo-print'),
  ]);
  if (!FileSystem.cacheDirectory || !(await Sharing.isAvailableAsync())) {
    throw new Error('File sharing is unavailable on this device.');
  }
  const directory = `${FileSystem.cacheDirectory}schoolims-quotation-${Date.now()}-${Math.random().toString(36).slice(2)}/`;
  let generated: string | undefined;
  try {
    await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>
      @page { size: A4; margin: 0; }
      html, body { margin: 0; padding: 0; }
      ${quotationStyles}
      .schoolims-quote { max-width: 100%; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .schoolims-quote footer { break-inside: avoid; }
    </style></head><body>${markup}</body></html>`;
    ({ uri: generated } = await Print.printToFileAsync({ html, width: 595, height: 842 }));
    const target = directory + filename;
    await FileSystem.moveAsync({ from: generated, to: target });
    await Sharing.shareAsync(target, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Save or share SchoolIMS quotation' });
  } finally {
    if (generated) await FileSystem.deleteAsync(generated, { idempotent: true }).catch(() => {});
    await FileSystem.deleteAsync(directory, { idempotent: true }).catch(() => {});
  }
}
