import { useState, type FormEvent } from 'react';
import { Download, Save } from 'lucide-react';
import { firebaseProjectInfo } from '../lib/firebase';
import { exportBackupJson, saveVenueConfig } from '../lib/tpvService';
import type { BarTable, Category, FloorplanConfig, PrinterConfig, Product, VenueConfig } from '../types/tpv';

interface SettingsViewProps {
  venue: VenueConfig;
  printer: PrinterConfig;
  floorplan: FloorplanConfig;
  categories: Category[];
  products: Product[];
  tables: BarTable[];
  onNotify: (msg: string) => void;
}

export function SettingsView({
  venue,
  printer,
  floorplan,
  categories,
  products,
  tables,
  onNotify,
}: SettingsViewProps) {
  const [draft, setDraft] = useState<VenueConfig>(venue);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveVenueConfig(draft);
      onNotify('Datos del local guardados en Firebase.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportBackup = () => {
    exportBackupJson({
      exportedAt: new Date().toISOString(),
      venue: draft,
      printer,
      floorplan,
      categories,
      products,
      tables,
    });
    onNotify('Copia de seguridad descargada en JSON.');
  };

  return (
    <div className="max-w-3xl space-y-6 overflow-y-auto pos-scroll pb-16 h-full">
      <div className="pb-3 border-b border-[#E5E0D8]">
        <h2 className="font-display text-xl font-semibold text-[#1C1917]">
          Ajustes del Local y Nube
        </h2>
        <p className="text-xs text-[#78716C]">
          Información que aparece en tus tickets, configuración de IVA y copias de seguridad.
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4 text-xs">
        <h3 className="text-sm font-semibold text-[#1C1917]">Datos fiscales y contacto</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[#57534E] mb-1">Nombre del local</label>
            <input
              type="text"
              required
              maxLength={80}
              value={draft.businessName}
              onChange={(e) => setDraft((d) => ({ ...d, businessName: e.target.value }))}
              className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-[#57534E] mb-1">Subtítulo</label>
            <input
              type="text"
              maxLength={80}
              value={draft.subtitle}
              onChange={(e) => setDraft((d) => ({ ...d, subtitle: e.target.value }))}
              className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[#57534E] mb-1">Dirección</label>
            <input
              type="text"
              maxLength={160}
              value={draft.address}
              onChange={(e) => setDraft((d) => ({ ...d, address: e.target.value }))}
              className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-[#57534E] mb-1">CIF / NIF</label>
            <input
              type="text"
              maxLength={30}
              value={draft.cif}
              onChange={(e) => setDraft((d) => ({ ...d, cif: e.target.value }))}
              placeholder="Ej. B12345678"
              className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-[#57534E] mb-1">Teléfono</label>
            <input
              type="text"
              maxLength={40}
              value={draft.phone}
              onChange={(e) => setDraft((d) => ({ ...d, phone: e.target.value }))}
              placeholder="Ej. 952 000 000"
              className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-[#57534E] mb-1">Nombre WiFi clientes</label>
            <input
              type="text"
              maxLength={60}
              value={draft.wifiName}
              onChange={(e) => setDraft((d) => ({ ...d, wifiName: e.target.value }))}
              className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-[#57534E] mb-1">Contraseña WiFi</label>
            <input
              type="text"
              maxLength={60}
              value={draft.wifiPass}
              onChange={(e) => setDraft((d) => ({ ...d, wifiPass: e.target.value }))}
              className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-[#57534E] mb-1">IVA incluido por defecto (%)</label>
            <input
              type="number"
              min={0}
              max={50}
              value={draft.defaultTaxRate}
              onChange={(e) =>
                setDraft((d) => ({ ...d, defaultTaxRate: Number(e.target.value) || 10 }))
              }
              className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg text-sm font-mono-tabular"
            />
          </div>
          <div>
            <label className="block text-[#57534E] mb-1">Símbolo de moneda</label>
            <input
              type="text"
              maxLength={6}
              value={draft.currency}
              onChange={(e) => setDraft((d) => ({ ...d, currency: e.target.value || '€' }))}
              className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="min-h-[42px] px-5 bg-[#9F2B2B] hover:bg-[#832222] text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? 'Guardando...' : 'Guardar datos del local'}
        </button>
      </form>

      {/* Firebase & Backup */}
      <section className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-3 text-xs">
        <h3 className="text-sm font-semibold text-[#1C1917]">Base de datos Firebase y copia</h3>
        <div className="space-y-1 text-[#57534E] font-mono">
          <div>Proyecto: {firebaseProjectInfo.projectId}</div>
          <div>Base de datos: {firebaseProjectInfo.firestoreDatabaseId}</div>
        </div>
        <p className="text-[#78716C] leading-relaxed">
          Para subir este TPV a GitHub, puedes sincronizar el repositorio directamente desde AI Studio. Tu carta, mesas, ventas e impresora seguirán siempre conectados a esta misma base de datos Firebase en la nube.
        </p>
        <div className="pt-1">
          <button
            type="button"
            onClick={handleExportBackup}
            className="min-h-[40px] px-4 bg-white border border-[#E5E0D8] hover:bg-[#F3F0EA] text-[#1C1917] text-xs font-medium rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Descargar copia de seguridad JSON
          </button>
        </div>
      </section>
    </div>
  );
}
