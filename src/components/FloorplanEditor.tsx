import { useRef, useState, type PointerEvent } from 'react';
import {
  Copy,
  Grid,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { ZoomableCanvas } from './ZoomableCanvas';
import {
  deleteTableDoc,
  makeSafeId,
  resetFloorplanToDefault,
  saveFloorplanConfig,
  saveTable,
} from '../lib/tpvService';
import {
  ZONE_LABELS,
  type BarTable,
  type FloorplanConfig,
  type FloorplanElement,
  type TableShape,
  type TableZone,
} from '../types/tpv';

interface FloorplanEditorProps {
  tables: BarTable[];
  floorplan: FloorplanConfig;
  onNotify: (msg: string) => void;
}

type DragTarget =
  | { kind: 'table'; id: string; startX: number; startY: number; origX: number; origY: number }
  | { kind: 'element'; id: string; startX: number; startY: number; origX: number; origY: number };

export function FloorplanEditor({ tables, floorplan, onNotify }: FloorplanEditorProps) {
  const [draftTables, setDraftTables] = useState<BarTable[]>(tables);
  const [draftFp, setDraftFp] = useState<FloorplanConfig>(floorplan);
  const [selectedKind, setSelectedKind] = useState<'table' | 'element' | null>(null);
  const [selectedId, setSelectedId] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [dirtyIds, setDirtyIds] = useState<Set<string>>(new Set());
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const dragRef = useRef<DragTarget | null>(null);
  const zoomRef = useRef(1);

  const snap = (val: number) =>
    draftFp.showGrid ? Math.round(val / draftFp.gridSize) * draftFp.gridSize : Math.round(val);

  const selectedTable =
    selectedKind === 'table' ? draftTables.find((t) => t.id === selectedId) : undefined;
  const selectedElement =
    selectedKind === 'element' ? draftFp.elements.find((e) => e.id === selectedId) : undefined;

  const markTableDirty = (id: string) => {
    setDirtyIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const handlePointerDown = (
    e: PointerEvent<HTMLElement>,
    kind: 'table' | 'element',
    id: string,
    origX: number,
    origY: number
  ) => {
    if (!e.isPrimary) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setSelectedKind(kind);
    setSelectedId(id);
    dragRef.current = { kind, id, startX: e.clientX, startY: e.clientY, origX, origY };
  };

  const handlePointerMove = (e: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || !e.isPrimary) return;
    const z = zoomRef.current || 1;
    const dx = (e.clientX - drag.startX) / z;
    const dy = (e.clientY - drag.startY) / z;
    const nx = Math.max(0, Math.min(draftFp.canvasWidth - 40, snap(drag.origX + dx)));
    const ny = Math.max(0, Math.min(draftFp.canvasHeight - 40, snap(drag.origY + dy)));

    if (drag.kind === 'table') {
      setDraftTables((prev) =>
        prev.map((t) => (t.id === drag.id ? { ...t, x: nx, y: ny } : t))
      );
      markTableDirty(drag.id);
    } else {
      setDraftFp((prev) => ({
        ...prev,
        elements: prev.elements.map((el) =>
          el.id === drag.id ? { ...el, x: nx, y: ny } : el
        ),
      }));
    }
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const addTable = (shape: TableShape, zone: TableZone = 'principal') => {
    const nextNum = draftTables.length + 1;
    const prefix = zone === 'esquina' ? 'R' : zone === 'terraza' ? 'T' : zone === 'barra' ? 'B' : 'M';
    const w = shape === 'rect' ? 108 : shape === 'round' ? 66 : shape === 'bar_stool' ? 56 : 78;
    const h = shape === 'rect' ? 76 : shape === 'round' ? 66 : shape === 'bar_stool' ? 46 : 72;
    const nt: BarTable = {
      id: makeSafeId('mesa'),
      label: `${prefix}${nextNum}`,
      zone,
      shape,
      seats: shape === 'rect' ? 4 : shape === 'bar_stool' ? 1 : 2,
      x: snap(120 + (nextNum % 5) * 30),
      y: snap(120 + (nextNum % 4) * 30),
      width: w,
      height: h,
      rotation: 0,
      status: 'free',
      currentOrderId: '',
      currentTotal: 0,
      currentItemCount: 0,
      currentGuests: 0,
      waiterName: '',
      openedAt: '',
    };
    setDraftTables((prev) => [...prev, nt]);
    markTableDirty(nt.id);
    setSelectedKind('table');
    setSelectedId(nt.id);
  };

  const addElement = (type: FloorplanElement['type']) => {
    if (draftFp.elements.length >= 40) {
      onNotify('Has alcanzado el máximo de 40 elementos decorativos.');
      return;
    }
    const defaults: Record<FloorplanElement['type'], { label: string; w: number; h: number }> = {
      wall: { label: '', w: 180, h: 14 },
      bar: { label: 'BARRA', w: 240, h: 58 },
      door: { label: 'Puerta', w: 110, h: 36 },
      street: { label: 'CALLE / ESQUINA', w: 220, h: 140 },
      zone_label: { label: 'ZONA NUEVA', w: 240, h: 150 },
      plant: { label: '', w: 32, h: 32 },
    };
    const d = defaults[type];
    const el: FloorplanElement = {
      id: makeSafeId('el'),
      type,
      label: d.label,
      x: 100,
      y: 100,
      width: d.w,
      height: d.h,
      rotation: 0,
    };
    setDraftFp((prev) => ({ ...prev, elements: [...prev.elements, el] }));
    setSelectedKind('element');
    setSelectedId(el.id);
  };

  const updateSelectedTable = (patch: Partial<BarTable>) => {
    if (!selectedTable) return;
    setDraftTables((prev) =>
      prev.map((t) => (t.id === selectedTable.id ? { ...t, ...patch } : t))
    );
    markTableDirty(selectedTable.id);
  };

  const updateSelectedElement = (patch: Partial<FloorplanElement>) => {
    if (!selectedElement) return;
    setDraftFp((prev) => ({
      ...prev,
      elements: prev.elements.map((el) =>
        el.id === selectedElement.id ? { ...el, ...patch } : el
      ),
    }));
  };

  const duplicateSelected = () => {
    if (selectedTable) {
      const nt: BarTable = {
        ...selectedTable,
        id: makeSafeId('mesa'),
        label: `${selectedTable.label}b`,
        x: Math.min(draftFp.canvasWidth - selectedTable.width, selectedTable.x + 28),
        y: Math.min(draftFp.canvasHeight - selectedTable.height, selectedTable.y + 28),
        status: 'free',
        currentOrderId: '',
        currentTotal: 0,
        currentItemCount: 0,
        currentGuests: 0,
        waiterName: '',
        openedAt: '',
      };
      setDraftTables((prev) => [...prev, nt]);
      markTableDirty(nt.id);
      setSelectedId(nt.id);
    } else if (selectedElement && draftFp.elements.length < 40) {
      const ne: FloorplanElement = {
        ...selectedElement,
        id: makeSafeId('el'),
        x: Math.min(draftFp.canvasWidth - selectedElement.width, selectedElement.x + 24),
        y: Math.min(draftFp.canvasHeight - selectedElement.height, selectedElement.y + 24),
      };
      setDraftFp((prev) => ({ ...prev, elements: [...prev.elements, ne] }));
      setSelectedId(ne.id);
    }
  };

  const removeSelected = () => {
    if (selectedTable) {
      if (selectedTable.status !== 'free') {
        onNotify('Cobra o cierra la mesa antes de eliminarla.');
        return;
      }
      setDraftTables((prev) => prev.filter((t) => t.id !== selectedTable.id));
      setDeletedIds((prev) => [...prev, selectedTable.id]);
      setDirtyIds((prev) => {
        const next = new Set(prev);
        next.delete(selectedTable.id);
        return next;
      });
      setSelectedKind(null);
      setSelectedId('');
    } else if (selectedElement) {
      setDraftFp((prev) => ({
        ...prev,
        elements: prev.elements.filter((e) => e.id !== selectedElement.id),
      }));
      setSelectedKind(null);
      setSelectedId('');
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveFloorplanConfig(draftFp);
      for (const id of deletedIds) {
        await deleteTableDoc(id);
      }
      for (const t of draftTables) {
        if (dirtyIds.has(t.id)) {
          await saveTable(t);
        }
      }
      setDirtyIds(new Set());
      setDeletedIds([]);
      onNotify('Plano y mesas guardados en Firebase.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    try {
      await resetFloorplanToDefault(tables);
      onNotify('Plano restaurado al diseño inicial de Alicia Coffeeshop.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E0D8]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => addTable('round', 'esquina')}
            className="px-3 py-2 text-xs font-medium bg-white border border-[#E5E0D8] hover:bg-[#F3F0EA] rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Mesa redonda
          </button>
          <button
            type="button"
            onClick={() => addTable('rect', 'terraza')}
            className="px-3 py-2 text-xs font-medium bg-white border border-[#E5E0D8] hover:bg-[#F3F0EA] rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Mesa de 4
          </button>
          <button
            type="button"
            onClick={() => addTable('square', 'principal')}
            className="px-3 py-2 text-xs font-medium bg-white border border-[#E5E0D8] hover:bg-[#F3F0EA] rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Cuadrada
          </button>
          <button
            type="button"
            onClick={() => addTable('bar_stool', 'barra')}
            className="px-3 py-2 text-xs font-medium bg-white border border-[#E5E0D8] hover:bg-[#F3F0EA] rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Taburete barra
          </button>

          <span className="text-[#D6CFC4] mx-1">|</span>

          <button
            type="button"
            onClick={() => addElement('bar')}
            className="px-2.5 py-2 text-xs font-medium bg-white border border-[#E5E0D8] hover:bg-[#F3F0EA] rounded-lg cursor-pointer whitespace-nowrap"
          >
            + Barra
          </button>
          <button
            type="button"
            onClick={() => addElement('wall')}
            className="px-2.5 py-2 text-xs font-medium bg-white border border-[#E5E0D8] hover:bg-[#F3F0EA] rounded-lg cursor-pointer whitespace-nowrap"
          >
            + Pared
          </button>
          <button
            type="button"
            onClick={() => addElement('door')}
            className="px-2.5 py-2 text-xs font-medium bg-white border border-[#E5E0D8] hover:bg-[#F3F0EA] rounded-lg cursor-pointer whitespace-nowrap"
          >
            + Puerta
          </button>
          <button
            type="button"
            onClick={() => addElement('street')}
            className="px-2.5 py-2 text-xs font-medium bg-white border border-[#E5E0D8] hover:bg-[#F3F0EA] rounded-lg cursor-pointer whitespace-nowrap"
          >
            + Calle
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDraftFp((p) => ({ ...p, showGrid: !p.showGrid }))}
            className={`px-3 py-2 text-xs font-medium border rounded-lg inline-flex items-center gap-1.5 cursor-pointer ${
              draftFp.showGrid
                ? 'bg-[#1C1917] text-white border-[#1C1917]'
                : 'bg-white text-[#57534E] border-[#E5E0D8]'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            Cuadrícula
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={saving}
            className="px-3 py-2 text-xs font-medium bg-white border border-[#E5E0D8] hover:bg-[#F3F0EA] text-[#57534E] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 text-xs font-medium bg-[#9F2B2B] hover:bg-[#832222] disabled:opacity-60 text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Guardando...' : 'Guardar plano'}
          </button>
        </div>
      </div>

      {/* Canvas + Inspector */}
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-4 min-h-0 overflow-y-auto xl:overflow-hidden">
        <ZoomableCanvas
          contentWidth={draftFp.canvasWidth}
          contentHeight={draftFp.canvasHeight}
          className="xl:col-span-9 min-h-[360px] xl:min-h-0"
          onBackgroundClick={() => {
            setSelectedKind(null);
            setSelectedId('');
          }}
        >
          {({ zoom }) => {
            zoomRef.current = zoom;
            return (
              <div
                data-canvas-bg="true"
                className="relative bg-[#FAF9F6] border border-[#D6CFC4] rounded-lg select-none touch-none"
                style={{
                  width: draftFp.canvasWidth,
                  height: draftFp.canvasHeight,
                  backgroundImage: draftFp.showGrid
                    ? 'radial-gradient(#C9C2B6 1px, transparent 1px)'
                    : undefined,
                  backgroundSize: draftFp.showGrid
                    ? `${draftFp.gridSize}px ${draftFp.gridSize}px`
                    : undefined,
                }}
              >
            {draftFp.elements.map((el) => {
              const isSelected = selectedKind === 'element' && selectedId === el.id;
              return (
                <div
                  key={el.id}
                  onPointerDown={(e) => handlePointerDown(e, 'element', el.id, el.x, el.y)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    left: el.x,
                    top: el.y,
                    width: el.width,
                    height: el.height,
                    transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                  }}
                  className={`absolute cursor-grab active:cursor-grabbing flex items-center justify-center text-center ${
                    el.type === 'wall'
                      ? 'bg-[#1C1917] rounded-sm'
                      : el.type === 'bar'
                      ? 'bg-[#2E2925] text-white text-xs font-medium tracking-[0.12em] uppercase rounded-md'
                      : el.type === 'door'
                      ? 'bg-[#FAF9F6] border-2 border-dashed border-[#A8A29E] text-[10px] text-[#57534E] rounded'
                      : el.type === 'street'
                      ? 'bg-[#ECE8E1]/70 border border-dashed border-[#B8AEA0] text-[11px] text-[#78716C] uppercase rounded-lg items-end pb-2'
                      : el.type === 'plant'
                      ? 'bg-[#DCE6DD] border border-[#8BA892] rounded-full'
                      : 'bg-white/40 border border-[#D6CFC4] text-[10px] text-[#78716C] uppercase rounded-lg items-start justify-end p-2'
                  } ${isSelected ? 'ring-2 ring-[#9F2B2B] ring-offset-1' : ''}`}
                >
                  {el.label}
                </div>
              );
            })}

            {draftTables.map((table) => {
              const isSelected = selectedKind === 'table' && selectedId === table.id;
              const radius =
                table.shape === 'round'
                  ? 'rounded-full'
                  : table.shape === 'bar_stool'
                  ? 'rounded-lg'
                  : 'rounded-xl';
              return (
                <div
                  key={table.id}
                  onPointerDown={(e) => handlePointerDown(e, 'table', table.id, table.x, table.y)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    left: table.x,
                    top: table.y,
                    width: table.width,
                    height: table.height,
                    transform: table.rotation ? `rotate(${table.rotation}deg)` : undefined,
                  }}
                  className={`absolute ${radius} border-2 cursor-grab active:cursor-grabbing flex flex-col items-center justify-center p-1 shadow-sm ${
                    isSelected
                      ? 'bg-[#9F2B2B]/10 border-[#9F2B2B] text-[#1C1917] z-20'
                      : table.status !== 'free'
                      ? 'bg-[#FEF3C7] border-[#D97706] text-[#1C1917]'
                      : 'bg-white border-[#57534E] text-[#1C1917]'
                  }`}
                >
                  <span className="text-xs font-semibold leading-none">{table.label}</span>
                  <span className="text-[10px] text-[#78716C] mt-0.5 leading-none">
                    {table.seats}p
                  </span>
                </div>
              );
            })}
              </div>
            );
          }}
        </ZoomableCanvas>

        {/* Properties panel */}
        <div className="xl:col-span-3 bg-white border border-[#E5E0D8] rounded-xl p-4 h-fit">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-[#E5E0D8]">
            <h3 className="text-sm font-semibold text-[#1C1917]">
              {selectedTable
                ? `Mesa ${selectedTable.label}`
                : selectedElement
                ? 'Elemento del local'
                : 'Propiedades'}
            </h3>
            {(selectedTable || selectedElement) && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={duplicateSelected}
                  className="p-1.5 text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3F0EA] rounded-md cursor-pointer"
                  title="Duplicar"
                >
                  <Copy className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={removeSelected}
                  className="p-1.5 text-[#9F2B2B] hover:bg-[#9F2B2B]/10 rounded-md cursor-pointer"
                  title="Eliminar"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {!selectedTable && !selectedElement ? (
            <p className="text-xs text-[#78716C] leading-relaxed">
              Arrastra cualquier mesa, barra, pared o puerta para diseñarla como tu local real. Pulsa en un elemento para cambiar su nombre, tamaño, zona o rotación, y recuerda pulsar <strong>Guardar plano</strong>.
            </p>
          ) : selectedTable ? (
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#57534E] mb-1">Nombre / Número</label>
                <input
                  type="text"
                  maxLength={24}
                  value={selectedTable.label}
                  onChange={(e) => updateSelectedTable({ label: e.target.value })}
                  className="w-full h-9 px-2.5 border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1C1917]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[#57534E] mb-1">Zona</label>
                  <select
                    value={selectedTable.zone}
                    onChange={(e) =>
                      updateSelectedTable({ zone: e.target.value as TableZone })
                    }
                    className="w-full h-9 px-2 border border-[#E5E0D8] rounded-lg bg-white"
                  >
                    {(Object.keys(ZONE_LABELS) as TableZone[]).map((z) => (
                      <option key={z} value={z}>
                        {ZONE_LABELS[z]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[#57534E] mb-1">Forma</label>
                  <select
                    value={selectedTable.shape}
                    onChange={(e) =>
                      updateSelectedTable({ shape: e.target.value as TableShape })
                    }
                    className="w-full h-9 px-2 border border-[#E5E0D8] rounded-lg bg-white"
                  >
                    <option value="round">Redonda</option>
                    <option value="square">Cuadrada</option>
                    <option value="rect">Rectangular</option>
                    <option value="bar_stool">Taburete</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[#57534E] mb-1">Comensales</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={selectedTable.seats}
                    onChange={(e) =>
                      updateSelectedTable({ seats: Math.max(1, Number(e.target.value) || 1) })
                    }
                    className="w-full h-9 px-2.5 border border-[#E5E0D8] rounded-lg font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[#57534E] mb-1">Rotación (°)</label>
                  <input
                    type="number"
                    min={-180}
                    max={180}
                    step={15}
                    value={selectedTable.rotation}
                    onChange={(e) =>
                      updateSelectedTable({ rotation: Number(e.target.value) || 0 })
                    }
                    className="w-full h-9 px-2.5 border border-[#E5E0D8] rounded-lg font-mono-tabular"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[#57534E] mb-1">Ancho (px)</label>
                  <input
                    type="number"
                    min={36}
                    max={300}
                    value={selectedTable.width}
                    onChange={(e) =>
                      updateSelectedTable({ width: Math.max(36, Number(e.target.value) || 60) })
                    }
                    className="w-full h-9 px-2.5 border border-[#E5E0D8] rounded-lg font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[#57534E] mb-1">Alto (px)</label>
                  <input
                    type="number"
                    min={36}
                    max={300}
                    value={selectedTable.height}
                    onChange={(e) =>
                      updateSelectedTable({ height: Math.max(36, Number(e.target.value) || 60) })
                    }
                    className="w-full h-9 px-2.5 border border-[#E5E0D8] rounded-lg font-mono-tabular"
                  />
                </div>
              </div>
            </div>
          ) : selectedElement ? (
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#57534E] mb-1">Texto / Etiqueta</label>
                <input
                  type="text"
                  maxLength={50}
                  value={selectedElement.label}
                  onChange={(e) => updateSelectedElement({ label: e.target.value })}
                  className="w-full h-9 px-2.5 border border-[#E5E0D8] rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[#57534E] mb-1">Ancho (px)</label>
                  <input
                    type="number"
                    min={12}
                    max={1000}
                    value={selectedElement.width}
                    onChange={(e) =>
                      updateSelectedElement({ width: Math.max(12, Number(e.target.value) || 40) })
                    }
                    className="w-full h-9 px-2.5 border border-[#E5E0D8] rounded-lg font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[#57534E] mb-1">Alto (px)</label>
                  <input
                    type="number"
                    min={10}
                    max={900}
                    value={selectedElement.height}
                    onChange={(e) =>
                      updateSelectedElement({ height: Math.max(10, Number(e.target.value) || 40) })
                    }
                    className="w-full h-9 px-2.5 border border-[#E5E0D8] rounded-lg font-mono-tabular"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[#57534E] mb-1">Rotación (°)</label>
                <input
                  type="number"
                  min={-180}
                  max={180}
                  step={15}
                  value={selectedElement.rotation}
                  onChange={(e) =>
                    updateSelectedElement({ rotation: Number(e.target.value) || 0 })
                  }
                  className="w-full h-9 px-2.5 border border-[#E5E0D8] rounded-lg font-mono-tabular"
                />
              </div>
            </div>
          ) : null}

          <div className="mt-5 pt-3 border-t border-[#E5E0D8] text-[11px] text-[#78716C]">
            {draftTables.length} mesas en plano
            {(dirtyIds.size > 0 || deletedIds.length > 0) && (
              <span className="text-[#9F2B2B] font-medium block mt-1">
                Tienes cambios sin guardar.
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
