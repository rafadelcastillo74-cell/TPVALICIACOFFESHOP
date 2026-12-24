import type { PrinterConfig, PrintJob, VenueConfig } from '../types/tpv';

// Minimal TypeScript declarations for WebUSB / Web Serial in browsers supporting them
interface UsbDeviceLike {
  opened: boolean;
  configuration: {
    interfaces: Array<{
      interfaceNumber: number;
      alternates: Array<{
        endpoints: Array<{ direction: string; endpointNumber: number }>;
      }>;
    }>;
  } | null;
  open(): Promise<void>;
  selectConfiguration(configurationValue: number): Promise<void>;
  claimInterface(interfaceNumber: number): Promise<void>;
  transferOut(endpointNumber: number, data: BufferSource): Promise<unknown>;
  close(): Promise<void>;
}

interface SerialPortLike {
  readable: unknown;
  writable: WritableStream<Uint8Array> | null;
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
}

type NavigatorWithHardware = Navigator & {
  usb?: {
    requestDevice(options: { filters: Array<Record<string, unknown>> }): Promise<UsbDeviceLike>;
  };
  serial?: {
    requestPort(): Promise<SerialPortLike>;
  };
};

let activeUsbDevice: UsbDeviceLike | null = null;
let activeSerialPort: SerialPortLike | null = null;

function sanitizeAsciiSpanish(input: string): number[] {
  const map: Record<string, string> = {
    á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u',
    Á: 'A', É: 'E', Í: 'I', Ó: 'O', Ú: 'U',
    ñ: 'n', Ñ: 'N', ü: 'u', Ü: 'U',
    '€': 'EUR', '¡': '!', '¿': '?', '·': '-',
  };
  const out: number[] = [];
  for (const ch of input) {
    const code = ch.charCodeAt(0);
    if (code >= 32 && code <= 126) {
      out.push(code);
    } else if (map[ch]) {
      for (const rc of map[ch]) {
        out.push(rc.charCodeAt(0));
      }
    } else if (ch === '\n' || ch === '\r') {
      out.push(0x0a);
    } else {
      out.push(0x20);
    }
  }
  return out;
}

function lineWidth(paperWidth: '58mm' | '80mm'): number {
  return paperWidth === '58mm' ? 32 : 48;
}

function padRightLeft(left: string, right: string, width: number): string {
  const safeLeft = left.trim();
  const safeRight = right.trim();
  const space = width - safeLeft.length - safeRight.length;
  if (space >= 1) return safeLeft + ' '.repeat(space) + safeRight;
  const maxLeft = Math.max(4, width - safeRight.length - 1);
  return safeLeft.slice(0, maxLeft) + ' ' + safeRight;
}

function centerText(text: string, width: number): string {
  const trimmed = text.trim();
  if (trimmed.length >= width) return trimmed.slice(0, width);
  const pad = Math.floor((width - trimmed.length) / 2);
  return ' '.repeat(pad) + trimmed;
}

function rule(width: number, char = '-'): string {
  return char.repeat(width);
}

export function formatPlainTextTicket(
  job: PrintJob,
  venue: VenueConfig,
  printer: PrinterConfig
): string {
  const w = lineWidth(printer.paperWidth);
  const lines: string[] = [];

  if (job.mode === 'kitchen') {
    lines.push(centerText(printer.kitchenHeader || 'COMANDA', w));
    if (job.stationFilter && job.stationFilter !== 'all') {
      lines.push(centerText(`ESTACION: ${job.stationFilter.toUpperCase()}`, w));
    }
    lines.push(rule(w, '='));
    if (job.tableLabel) lines.push(`MESA: ${job.tableLabel}`);
    if (job.waiterName) lines.push(`CAMARERO: ${job.waiterName}`);
    lines.push(`HORA: ${job.dateStr}`);
    lines.push(rule(w, '-'));
    for (const item of job.items || []) {
      const label = item.variantLabel ? `${item.name} (${item.variantLabel})` : item.name;
      lines.push(`${item.quantity}x ${label}`);
      if (item.extrasLabel) lines.push(`   + ${item.extrasLabel}`);
      if (item.notes) lines.push(`   * ${item.notes}`);
    }
    lines.push(rule(w, '='));
    return lines.join('\n') + '\n\n\n';
  }

  if (printer.showLogo) {
    lines.push(centerText(printer.logoText || venue.businessName.toUpperCase(), w));
  }
  for (const h of printer.headerLines) {
    if (h.trim()) lines.push(centerText(h, w));
  }
  if (printer.showCif && venue.cif) {
    lines.push(centerText(`CIF: ${venue.cif}`, w));
  }
  if (venue.phone) {
    lines.push(centerText(`Tel: ${venue.phone}`, w));
  }
  lines.push(rule(w, '='));

  if (job.mode === 'zreport' && job.zReport) {
    const z = job.zReport;
    lines.push(centerText(`CIERRE DE CAJA Z`, w));
    lines.push(centerText(`Fecha: ${z.dateKey}`, w));
    lines.push(rule(w, '-'));
    lines.push(padRightLeft('Tickets cobrados:', String(z.ticketCount), w));
    lines.push(padRightLeft('Devoluciones:', String(z.refundedCount), w));
    lines.push(padRightLeft('Efectivo:', `${z.cashTotal.toFixed(2)} EUR`, w));
    lines.push(padRightLeft('Tarjeta:', `${z.cardTotal.toFixed(2)} EUR`, w));
    lines.push(padRightLeft('IVA incluido:', `${z.taxTotal.toFixed(2)} EUR`, w));
    lines.push(padRightLeft('Ticket medio:', `${z.averageTicket.toFixed(2)} EUR`, w));
    lines.push(rule(w, '='));
    lines.push(padRightLeft('TOTAL CAJA:', `${z.totalSales.toFixed(2)} EUR`, w));
    lines.push(rule(w, '='));
    lines.push(centerText(job.dateStr, w));
    return lines.join('\n') + '\n\n\n';
  }

  if (printer.showTicketNumber && job.ticketNumber) {
    lines.push(`Ticket: #${job.ticketNumber}`);
  }
  if (printer.showDate) {
    lines.push(`Fecha: ${job.dateStr}`);
  }
  if (printer.showTable && job.tableLabel) {
    lines.push(`Mesa: ${job.tableLabel}`);
  }
  if (printer.showWaiter && job.waiterName) {
    lines.push(`Atendido por: ${job.waiterName}`);
  }
  lines.push(rule(w, '-'));
  lines.push(padRightLeft('ARTICULO', 'IMPORTE', w));
  lines.push(rule(w, '-'));

  for (const item of job.items || []) {
    const amount = `${(item.unitPrice * item.quantity).toFixed(2)} EUR`;
    const baseName = `${item.quantity}x ${item.name}`;
    lines.push(padRightLeft(baseName, amount, w));
    if (item.variantLabel) lines.push(`   ${item.variantLabel}`);
    if (item.extrasLabel) lines.push(`   + ${item.extrasLabel}`);
    if (item.notes) lines.push(`   Nota: ${item.notes}`);
  }

  lines.push(rule(w, '-'));
  if ((job.discountAmount || 0) > 0) {
    lines.push(padRightLeft('Subtotal:', `${(job.subtotal || 0).toFixed(2)} EUR`, w));
    lines.push(padRightLeft('Descuento:', `-${(job.discountAmount || 0).toFixed(2)} EUR`, w));
  }
  const total = job.total || 0;
  lines.push(rule(w, '='));
  lines.push(padRightLeft('TOTAL:', `${total.toFixed(2)} EUR`, w));
  lines.push(rule(w, '='));

  if (printer.showTaxBreakdown) {
    const taxRate = venue.defaultTaxRate || 10;
    const base = total / (1 + taxRate / 100);
    const tax = total - base;
    lines.push(padRightLeft(`Base (${taxRate}% IVA):`, `${base.toFixed(2)} EUR`, w));
    lines.push(padRightLeft(`Cuota IVA:`, `${tax.toFixed(2)} EUR`, w));
    lines.push(rule(w, '-'));
  }

  if (job.paymentMethod) {
    lines.push(padRightLeft('Pago:', job.paymentMethod.toUpperCase(), w));
    if (job.paymentMethod === 'mixto') {
      lines.push(padRightLeft('  Efectivo:', `${(job.cashAmount || 0).toFixed(2)} EUR`, w));
      lines.push(padRightLeft('  Tarjeta:', `${(job.cardAmount || 0).toFixed(2)} EUR`, w));
    }
    if ((job.cashReceived || 0) > 0) {
      lines.push(padRightLeft('Entregado:', `${(job.cashReceived || 0).toFixed(2)} EUR`, w));
      lines.push(padRightLeft('Cambio:', `${(job.changeDue || 0).toFixed(2)} EUR`, w));
    }
  }

  if (printer.customNote.trim()) {
    lines.push('');
    lines.push(centerText(printer.customNote.trim(), w));
  }

  if (printer.showWifi && venue.wifiName) {
    lines.push('');
    lines.push(centerText(`WiFi: ${venue.wifiName}`, w));
    if (venue.wifiPass) lines.push(centerText(`Clave: ${venue.wifiPass}`, w));
  }

  lines.push('');
  for (const f of printer.footerLines) {
    if (f.trim()) lines.push(centerText(f, w));
  }

  if (job.mode === 'test') {
    lines.push('');
    lines.push(centerText('*** PRUEBA DE IMPRESORA OK ***', w));
  }

  return lines.join('\n') + '\n\n\n\n';
}

export function buildEscPosBytes(
  job: PrintJob,
  venue: VenueConfig,
  printer: PrinterConfig,
  options?: { drawerOnly?: boolean }
): Uint8Array {
  const bytes: number[] = [];
  // Initialize printer: ESC @
  bytes.push(0x1b, 0x40);

  if (options?.drawerOnly) {
    // Open cash drawer pulse: ESC p m t1 t2
    bytes.push(0x1b, 0x70, 0x00, 0x19, 0xfa);
    return new Uint8Array(bytes);
  }

  const text = formatPlainTextTicket(job, venue, printer);
  const copies = Math.max(1, Math.min(3, printer.copies || 1));

  for (let c = 0; c < copies; c++) {
    bytes.push(...sanitizeAsciiSpanish(text));
    // Feed 3 lines
    bytes.push(0x1b, 0x64, 0x03);
    if (printer.autoCut) {
      // Partial cut: GS V 66 0
      bytes.push(0x1d, 0x56, 0x42, 0x00);
    }
  }

  if (printer.openCashDrawer && job.mode === 'receipt') {
    bytes.push(0x1b, 0x70, 0x00, 0x19, 0xfa);
  }

  return new Uint8Array(bytes);
}

export function isWebUsbSupported(): boolean {
  return typeof navigator !== 'undefined' && Boolean((navigator as NavigatorWithHardware).usb);
}

export function isWebSerialSupported(): boolean {
  return typeof navigator !== 'undefined' && Boolean((navigator as NavigatorWithHardware).serial);
}

export async function connectUsbPrinter(): Promise<string> {
  const nav = navigator as NavigatorWithHardware;
  if (!nav.usb) {
    throw new Error('Este navegador no soporta WebUSB. Usa Google Chrome o Microsoft Edge en PC.');
  }
  const device = await nav.usb.requestDevice({ filters: [] });
  await device.open();
  if (device.configuration === null) {
    await device.selectConfiguration(1);
  }
  const iface = device.configuration?.interfaces[0];
  if (!iface) {
    throw new Error('No se encontró una interfaz USB compatible en la impresora.');
  }
  await device.claimInterface(iface.interfaceNumber);
  activeUsbDevice = device;
  return 'Impresora USB conectada y lista para imprimir ESC/POS.';
}

export async function sendBytesViaWebUsb(data: Uint8Array): Promise<void> {
  if (!activeUsbDevice || !activeUsbDevice.opened) {
    await connectUsbPrinter();
  }
  const device = activeUsbDevice;
  if (!device || !device.configuration) {
    throw new Error('No hay impresora WebUSB conectada.');
  }
  const endpoints = device.configuration.interfaces[0].alternates[0].endpoints;
  const outEndpoint = endpoints.find((ep) => ep.direction === 'out');
  if (!outEndpoint) {
    throw new Error('No se encontró el canal de salida en la impresora USB.');
  }
  await device.transferOut(outEndpoint.endpointNumber, data as unknown as BufferSource);
}

export async function connectSerialPrinter(baudRate = 9600): Promise<string> {
  const nav = navigator as NavigatorWithHardware;
  if (!nav.serial) {
    throw new Error('Este navegador no soporta Web Serial. Usa Google Chrome o Microsoft Edge.');
  }
  const port = await nav.serial.requestPort();
  if (!port.writable) {
    await port.open({ baudRate });
  }
  activeSerialPort = port;
  return 'Impresora serie/COM conectada correctamente.';
}

export async function sendBytesViaSerial(data: Uint8Array): Promise<void> {
  if (!activeSerialPort || !activeSerialPort.writable) {
    await connectSerialPrinter();
  }
  const writer = activeSerialPort?.writable?.getWriter();
  if (!writer) {
    throw new Error('No se pudo abrir el puerto serie de la impresora.');
  }
  try {
    await writer.write(data);
  } finally {
    writer.releaseLock();
  }
}

export function buildRawBtUrl(text: string): string {
  const base64 = btoa(unescape(encodeURIComponent(text)));
  return `rawbt:base64,${base64}`;
}

export function downloadPlainTextTicket(text: string, filename = 'ticket-alicia.txt'): void {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function triggerBrowserPrint(paperWidth: '58mm' | '80mm'): void {
  document.documentElement.style.setProperty('--ticket-print-width', paperWidth);
  setTimeout(() => {
    window.print();
  }, 80);
}

export async function executePrintJob(
  job: PrintJob,
  venue: VenueConfig,
  printer: PrinterConfig
): Promise<{ ok: boolean; method: string; message: string; rawbtUrl?: string }> {
  if (printer.connectionMode === 'webusb') {
    const bytes = buildEscPosBytes(job, venue, printer);
    await sendBytesViaWebUsb(bytes);
    return { ok: true, method: 'WebUSB', message: 'Ticket enviado directamente por USB ESC/POS.' };
  }
  if (printer.connectionMode === 'serial') {
    const bytes = buildEscPosBytes(job, venue, printer);
    await sendBytesViaSerial(bytes);
    return { ok: true, method: 'Serie/COM', message: 'Ticket enviado por puerto Serie ESC/POS.' };
  }
  if (printer.connectionMode === 'rawbt') {
    const text = formatPlainTextTicket(job, venue, printer);
    const url = buildRawBtUrl(text);
    return {
      ok: true,
      method: 'RawBT',
      message: 'Enlace RawBT listo para enviar a tu impresora Bluetooth Android.',
      rawbtUrl: url,
    };
  }
  triggerBrowserPrint(printer.paperWidth);
  return {
    ok: true,
    method: 'Impresora del sistema',
    message: `Abriendo impresión térmica (${printer.paperWidth}) para la impresora instalada.`,
  };
}
