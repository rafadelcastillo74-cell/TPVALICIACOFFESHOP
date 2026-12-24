import { useState } from 'react';
import { Download, Printer, Save, Usb } from 'lucide-react';
import {
  buildEscPosBytes,
  connectSerialPrinter,
  connectUsbPrinter,
  downloadPlainTextTicket,
  formatPlainTextTicket,
  isWebSerialSupported,
  isWebUsbSupported,
  sendBytesViaSerial,
  sendBytesViaWebUsb,
} from '../lib/thermalPrinter';
import { savePrinterConfig } from '../lib/tpvService';
import type {
  PrinterConfig,
  PrinterConnectionMode,
  PrintJob,
  VenueConfig,
} from '../types/tpv';
import { ThermalReceipt } from './ThermalReceipt';

interface TicketPrinterViewProps {
  venue: VenueConfig;
  printer: PrinterConfig;
  onPrintJob: (job: PrintJob) => void;
  onNotify: (msg: string) => void;
}

const SAMPLE_JOB: PrintJob = {
  mode: 'test',
  title: 'Ticket de prueba',
  ticketNumber: 1001,
  tableLabel: 'T2',
  waiterName: 'Alejandro',
  dateStr: new Date().toLocaleString('es-ES'),
  items: [
    { name: 'Café con Leche', variantLabel: '', extrasLabel: 'Leche avena', quantity: 2, unitPrice: 2.3, taxRate: 10 },
    { name: 'Serranito', variantLabel: 'Mollete', extrasLabel: '', quantity: 1, unitPrice: 4.8, taxRate: 10 },
    { name: 'Coca-Cola', variantLabel: 'Normal (20 cl)', extrasLabel: '', quantity: 1, unitPrice: 1.9, taxRate: 10 },
  ],
  subtotal: 11.3,
  discountAmount: 0,
  taxAmount: 1.03,
  total: 11.3,
  paymentMethod: 'efectivo',
  cashAmount: 11.3,
  cardAmount: 0,
  cashReceived: 20,
  changeDue: 8.7,
};

export function TicketPrinterView({
  venue,
  printer,
  onPrintJob,
  onNotify,
}: TicketPrinterViewProps) {
  const [draft, setDraft] = useState<PrinterConfig>(printer);
  const [saving, setSaving] = useState(false);
  const [hardwareStatus, setHardwareStatus] = useState('');

  const handleSave = async () => {
    setSaving(true);
    try {
      await savePrinterConfig(draft);
      onNotify('Configuración de impresora y ticket guardada en la nube.');
    } finally {
      setSaving(false);
    }
  };

  const handleConnectUsb = async () => {
    try {
      const msg = await connectUsbPrinter();
      setHardwareStatus(msg);
      onNotify(msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo conectar USB.';
      setHardwareStatus(msg);
      onNotify(msg);
    }
  };

  const handleConnectSerial = async () => {
    try {
      const msg = await connectSerialPrinter();
      setHardwareStatus(msg);
      onNotify(msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo conectar puerto Serie.';
      setHardwareStatus(msg);
      onNotify(msg);
    }
  };

  const handleTestDrawer = async () => {
    try {
      const pulse = buildEscPosBytes(SAMPLE_JOB, venue, draft, { drawerOnly: true });
      if (draft.connectionMode === 'serial') {
        await sendBytesViaSerial(pulse);
      } else {
        await sendBytesViaWebUsb(pulse);
      }
      onNotify('Pulso enviado al cajón portamonedas.');
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Conecta una impresora compatible ESC/POS por WebUSB o Serie.'
      );
    }
  };

  const handleDownloadTxt = () => {
    const text = formatPlainTextTicket(SAMPLE_JOB, venue, draft);
    downloadPlainTextTicket(text, 'ticket-prueba-alicia.txt');
  };

  return (
    <div className="flex flex-col h-full gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E0D8]">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#1C1917]">
            Tickets e Impresora Térmica
          </h2>
          <p className="text-xs text-[#78716C]">
            Configura tu impresora de 58 mm u 80 mm y personaliza el diseño exacto del ticket.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadTxt}
            className="min-h-[40px] px-3 text-xs font-medium bg-white border border-[#E5E0D8] hover:bg-[#F3F0EA] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Descargar .txt
          </button>
          <button
            type="button"
            onClick={() => onPrintJob(SAMPLE_JOB)}
            className="min-h-[40px] px-3.5 text-xs font-medium bg-white border border-[#E5E0D8] hover:bg-[#F3F0EA] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Imprimir prueba
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="min-h-[40px] px-4 text-xs font-medium bg-[#9F2B2B] hover:bg-[#832222] text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Guardando...' : 'Guardar ticket'}
          </button>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-0 overflow-y-auto pos-scroll pb-16">
        {/* Configuration Panel */}
        <div className="lg:col-span-7 space-y-5">
          {/* Connection Mode */}
          <section className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[#1C1917]">
              Método de conexión de impresora
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(
                [
                  ['browser', 'Impresora instalada en PC', 'Usa el driver Windows/Mac (58mm/80mm)'],
                  ['webusb', 'WebUSB ESC/POS directo', 'Sin diálogos: Epson, Star, Xprinter, POS-80'],
                  ['serial', 'Puerto Serie / COM', 'Impresoras serie o Bluetooth SPP'],
                  ['rawbt', 'RawBT (Android móvil)', 'Imprime desde el móvil por Bluetooth'],
                ] as Array<[PrinterConnectionMode, string, string]>
              ).map(([mode, title, desc]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, connectionMode: mode }))}
                  className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    draft.connectionMode === mode
                      ? 'border-[#1C1917] bg-[#F3F0EA]'
                      : 'border-[#E5E0D8] hover:bg-[#FAF9F6]'
                  }`}
                >
                  <div className="text-xs font-semibold text-[#1C1917]">{title}</div>
                  <div className="text-[11px] text-[#78716C] mt-0.5">{desc}</div>
                </button>
              ))}
            </div>

            {(draft.connectionMode === 'webusb' || draft.connectionMode === 'serial') && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {draft.connectionMode === 'webusb' && (
                  <button
                    type="button"
                    onClick={handleConnectUsb}
                    className="px-3.5 py-2 text-xs font-medium bg-[#1C1917] text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Usb className="w-3.5 h-3.5" />
                    Emparejar impresora USB
                  </button>
                )}
                {draft.connectionMode === 'serial' && (
                  <button
                    type="button"
                    onClick={handleConnectSerial}
                    className="px-3.5 py-2 text-xs font-medium bg-[#1C1917] text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Usb className="w-3.5 h-3.5" />
                    Conectar puerto COM/Serie
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleTestDrawer}
                  className="px-3.5 py-2 text-xs font-medium border border-[#E5E0D8] bg-white hover:bg-[#F3F0EA] rounded-lg cursor-pointer"
                >
                  Probar apertura cajón
                </button>
                {!isWebUsbSupported() && draft.connectionMode === 'webusb' && (
                  <span className="text-[11px] text-[#9F2B2B]">
                    WebUSB requiere Chrome o Edge en escritorio.
                  </span>
                )}
                {!isWebSerialSupported() && draft.connectionMode === 'serial' && (
                  <span className="text-[11px] text-[#9F2B2B]">
                    Web Serial requiere Chrome o Edge en escritorio.
                  </span>
                )}
              </div>
            )}

            {hardwareStatus && (
              <p className="text-xs text-[#57534E]">{hardwareStatus}</p>
            )}
          </section>

          {/* Paper & Typography */}
          <section className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[#1C1917]">Formato de papel</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block text-[#57534E] mb-1">Ancho papel</label>
                <select
                  value={draft.paperWidth}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, paperWidth: e.target.value as '58mm' | '80mm' }))
                  }
                  className="w-full h-10 px-2.5 border border-[#E5E0D8] rounded-lg bg-white"
                >
                  <option value="80mm">80 mm (estándar)</option>
                  <option value="58mm">58 mm (compacta)</option>
                </select>
              </div>
              <div>
                <label className="block text-[#57534E] mb-1">Tamaño letra</label>
                <select
                  value={draft.fontSize}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, fontSize: e.target.value as 'sm' | 'md' | 'lg' }))
                  }
                  className="w-full h-10 px-2.5 border border-[#E5E0D8] rounded-lg bg-white"
                >
                  <option value="sm">Pequeña</option>
                  <option value="md">Media</option>
                  <option value="lg">Grande</option>
                </select>
              </div>
              <div>
                <label className="block text-[#57534E] mb-1">Interlineado</label>
                <input
                  type="number"
                  step="0.05"
                  min={1}
                  max={2}
                  value={draft.lineSpacing}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, lineSpacing: Number(e.target.value) || 1.35 }))
                  }
                  className="w-full h-10 px-2.5 border border-[#E5E0D8] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-[#57534E] mb-1">Copias</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={draft.copies}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, copies: Math.max(1, Number(e.target.value) || 1) }))
                  }
                  className="w-full h-10 px-2.5 border border-[#E5E0D8] rounded-lg font-mono-tabular"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs pt-1">
              {(
                [
                  ['showLogo', 'Mostrar logotipo'],
                  ['showTicketNumber', 'Nº de ticket'],
                  ['showDate', 'Fecha y hora'],
                  ['showTable', 'Nombre de mesa'],
                  ['showWaiter', 'Camarero'],
                  ['showTaxBreakdown', 'Desglose IVA'],
                  ['showCif', 'Mostrar CIF'],
                  ['showWifi', 'Datos WiFi'],
                  ['showQr', 'Bloque QR / enlace'],
                  ['autoCut', 'Corte automático'],
                  ['openCashDrawer', 'Abrir cajón al cobrar'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-[#1C1917] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(draft[key])}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, [key]: e.target.checked }))
                    }
                  />
                  {label}
                </label>
              ))}
            </div>
          </section>

          {/* Editable Text Sections */}
          <section className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4 text-xs">
            <h3 className="text-sm font-semibold text-[#1C1917]">Textos del ticket</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[#57534E] mb-1">Título / Cabecera</label>
                <input
                  type="text"
                  maxLength={40}
                  value={draft.logoText}
                  onChange={(e) => setDraft((d) => ({ ...d, logoText: e.target.value }))}
                  className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[#57534E] mb-1">Cabecera comanda cocina</label>
                <input
                  type="text"
                  maxLength={60}
                  value={draft.kitchenHeader}
                  onChange={(e) => setDraft((d) => ({ ...d, kitchenHeader: e.target.value }))}
                  className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-[#57534E] mb-1">
                Líneas bajo el título (una por línea)
              </label>
              <textarea
                rows={3}
                value={draft.headerLines.join('\n')}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, headerLines: e.target.value.split('\n').slice(0, 8) }))
                }
                className="w-full p-3 border border-[#E5E0D8] rounded-lg font-mono text-xs"
              />
            </div>

            <div>
              <label className="block text-[#57534E] mb-1">
                Nota destacada antes del pie (opcional)
              </label>
              <input
                type="text"
                maxLength={200}
                value={draft.customNote}
                onChange={(e) => setDraft((d) => ({ ...d, customNote: e.target.value }))}
                placeholder="Ej. Happy hour de 17:00 a 19:00"
                className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-[#57534E] mb-1">
                Líneas del pie de ticket (una por línea)
              </label>
              <textarea
                rows={3}
                value={draft.footerLines.join('\n')}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, footerLines: e.target.value.split('\n').slice(0, 8) }))
                }
                className="w-full p-3 border border-[#E5E0D8] rounded-lg font-mono text-xs"
              />
            </div>

            {draft.showQr && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#57534E] mb-1">Enlace QR</label>
                  <input
                    type="text"
                    maxLength={200}
                    value={draft.qrUrl}
                    onChange={(e) => setDraft((d) => ({ ...d, qrUrl: e.target.value }))}
                    className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[#57534E] mb-1">Texto bajo QR</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={draft.qrLabel}
                    onChange={(e) => setDraft((d) => ({ ...d, qrLabel: e.target.value }))}
                    className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg"
                  />
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Live WYSIWYG Preview */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="text-xs font-medium text-[#57534E] mb-3">
            Vista previa en tiempo real ({draft.paperWidth})
          </div>
          <div className="bg-[#ECE8E1] border border-[#D6CFC4] rounded-xl p-6 w-full flex justify-center">
            <div className="shadow-md border border-[#D6CFC4] bg-white">
              <ThermalReceipt job={SAMPLE_JOB} venue={venue} printer={draft} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
