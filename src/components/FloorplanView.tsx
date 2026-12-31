import { useMemo, useState } from 'react';
import { ChevronDown, Clock, LayoutGrid, Map as MapIcon, PencilRuler, Users } from 'lucide-react';
import { ZoomableCanvas, type FocusRect } from './ZoomableCanvas';
import {
  ZONE_LABELS,
  type BarTable,
  type FloorplanConfig,
  type TableZone,
} from '../types/tpv';

interface FloorplanViewProps {
  tables: BarTable[];
  floorplan: FloorplanConfig;
  isAdmin: boolean;
  onSelectTable: (table: BarTable) => void;
  onOpenEditor: () => void;
}

function getElapsedMinutes(iso?: string): string {
  if (!iso) return '';
  const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diff < 60) return `${diff} min`;
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return `${h}h ${m}m`;
}

export function FloorplanView({
  tables,
  floorplan,
  isAdmin,
  onSelectTable,
  onOpenEditor,
}: FloorplanViewProps) {
  const [zoneFilter, setZoneFilter] = useState<'all' | TableZone>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'free' | 'busy'>('all');
  const [viewMode, setViewMode] = useState<'map' | 'grid'>('map');

  const stats = useMemo(() => {
    const free = tables.filter((t) => t.status === 'free').length;
    const occupied = tables.filter((t) => t.status !== 'free').length;
    return { free, occupied };
  }, [tables]);

  const filteredTables = useMemo(() => {
    return tables
      .filter((t) => (zoneFilter === 'all' ? true : t.zone === zoneFilter))
      .filter((t) =>
        statusFilter === 'all'
          ? true
          : statusFilter === 'free'
          ? t.status === 'free'
          : t.status !== 'free'
      )
      .sort((a, b) => a.label.localeCompare(b.label, 'es', { numeric: true }));
  }, [tables, zoneFilter, statusFilter]);

  const zoneFocusRect = useMemo<FocusRect | null>(() => {
    if (zoneFilter === 'all') return null;

    // Focus tightly on the actual visible tables of the selected zone first
    let boxes: FocusRect[] = filteredTables.map((t) => ({
      x: t.x,
      y: t.y,
      width: t.width,
      height: t.height,
    }));

    // Fallback to matching zone label/fixture only when no tables are visible in this filter
    if (boxes.length === 0) {
      const elementMatchIds: Record<TableZone, string[]> = {
        principal: ['el_zone_main'],
        esquina: ['el_street_right'],
        terraza: ['el_terrace_zone'],
        barra: ['el_bar_counter'],
      };

      for (const el of floorplan.elements) {
        const labelUpper = (el.label || '').toUpperCase();
        const matched =
          elementMatchIds[zoneFilter].includes(el.id) ||
          (zoneFilter === 'principal' && (labelUpper.includes('SALÓN') || labelUpper.includes('SALON'))) ||
          (zoneFilter === 'esquina' && (labelUpper.includes('ESQUINA') || labelUpper.includes('CALLE'))) ||
          (zoneFilter === 'terraza' && labelUpper.includes('TERRAZA')) ||
          (zoneFilter === 'barra' && el.type === 'bar');
        if (matched) {
          boxes.push({ x: el.x, y: el.y, width: el.width, height: el.height });
        }
      }
    }

    if (boxes.length === 0) return null;

    const minX = Math.min(...boxes.map((b) => b.x));
    const minY = Math.min(...boxes.map((b) => b.y));
    const maxX = Math.max(...boxes.map((b) => b.x + b.width));
    const maxY = Math.max(...boxes.map((b) => b.y + b.height));

    const pad = 16;
    const x = Math.max(0, minX - pad);
    const y = Math.max(0, minY - pad);
    const width = Math.min(floorplan.canvasWidth - x, maxX - minX + pad * 2);
    const height = Math.min(floorplan.canvasHeight - y, maxY - minY + pad * 2);

    return { x, y, width, height };
  }, [zoneFilter, filteredTables, floorplan.elements, floorplan.canvasWidth, floorplan.canvasHeight]);

  const getTableClasses = (table: BarTable) => {
    if (table.status !== 'free') {
      return 'bg-[#FEF3C7] border-[#D97706] text-[#1C1917] hover:bg-[#FDE68A]';
    }
    return 'bg-white border-[#C9C2B6] text-[#1C1917] hover:border-[#2F6F4E] hover:bg-[#F2F7F4]';
  };

  const getStatusLabel = (status: BarTable['status']) => {
    if (status !== 'free') return 'Ocupada';
    return 'Libre';
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Single-row compact toolbar with dropdown filters */}
      <div className="flex items-center justify-between gap-1.5 pb-1.5 border-b border-[#E5E0D8] shrink-0">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          {/* Zone dropdown */}
          <div className="relative min-w-0 flex-1 sm:flex-none">
            <select
              aria-label="Filtrar por zona"
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value as 'all' | TableZone)}
              className="w-full sm:w-auto h-9 pl-2.5 pr-7 text-xs font-semibold text-[#1C1917] bg-white border border-[#D6CFC4] rounded-lg appearance-none cursor-pointer focus:outline-none focus:border-[#1C1917] truncate"
            >
              <option value="all">Todas zonas</option>
              <option value="principal">Salón principal</option>
              <option value="esquina">Esquina</option>
              <option value="terraza">Terraza</option>
              <option value="barra">Barra</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#57534E] pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
          </div>

          {/* Status dropdown */}
          <div className="relative shrink-0">
            <select
              aria-label="Filtrar por estado"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'free' | 'busy')}
              className="h-9 pl-2.5 pr-7 text-xs font-semibold text-[#1C1917] bg-white border border-[#D6CFC4] rounded-lg appearance-none cursor-pointer focus:outline-none focus:border-[#1C1917]"
            >
              <option value="all">Todas ({tables.length})</option>
              <option value="busy">Ocup. ({stats.occupied})</option>
              <option value="free">Libres ({stats.free})</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#57534E] pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
          </div>

          {/* Inline compact counters on wider screens */}
          <div className="hidden md:flex items-center gap-2 text-xs pl-1 whitespace-nowrap">
            <span>
              <span className="text-[#57534E]">Libres </span>
              <span className="font-mono-tabular font-semibold text-[#2F6F4E]">{stats.free}</span>
            </span>
            <span className="text-[#D6CFC4]" aria-hidden="true">·</span>
            <span>
              <span className="text-[#57534E]">Ocupadas </span>
              <span className="font-mono-tabular font-semibold text-[#B45309]">{stats.occupied}</span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {/* Single view toggle button on mobile, segmented on desktop */}
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === 'map' ? 'grid' : 'map'))}
            aria-label={viewMode === 'map' ? 'Cambiar a lista' : 'Cambiar a plano'}
            title={viewMode === 'map' ? 'Ver lista' : 'Ver plano'}
            className="sm:hidden h-9 px-2.5 text-xs font-semibold border border-[#D6CFC4] bg-white hover:bg-[#F3F0EA] text-[#1C1917] rounded-lg inline-flex items-center gap-1 cursor-pointer"
          >
            {viewMode === 'map' ? (
              <>
                <LayoutGrid className="w-3.5 h-3.5" />
                Lista
              </>
            ) : (
              <>
                <MapIcon className="w-3.5 h-3.5" />
                Plano
              </>
            )}
          </button>

          <div className="hidden sm:flex items-center p-0.5 bg-[#F3F0EA] rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`h-8 px-2.5 text-xs font-medium rounded-md flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'map'
                  ? 'bg-white text-[#1C1917]'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              Plano
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`h-8 px-2.5 text-xs font-medium rounded-md flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white text-[#1C1917]'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Lista
            </button>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenEditor}
              aria-label="Editar plano"
              title="Editar plano"
              className="h-9 px-2.5 text-xs font-medium border border-[#D6CFC4] bg-white hover:bg-[#F3F0EA] text-[#1C1917] rounded-lg inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PencilRuler className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Editar plano</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive Floorplan View */}
      {viewMode === 'map' ? (
        <ZoomableCanvas
          contentWidth={floorplan.canvasWidth}
          contentHeight={floorplan.canvasHeight}
          focusRect={zoneFocusRect}
          focusKey={`${zoneFilter}_${statusFilter}`}
          className="flex-1 min-h-0 mt-1.5"
        >
          {() => (
            <div
              data-canvas-bg="true"
              className="relative bg-[#FAF9F6] border border-[#D6CFC4] rounded-lg shadow-sm"
              style={{
                width: floorplan.canvasWidth,
                height: floorplan.canvasHeight,
                backgroundImage: floorplan.showGrid
                  ? `radial-gradient(#D6CFC4 1px, transparent 1px)`
                  : undefined,
                backgroundSize: floorplan.showGrid
                  ? `${floorplan.gridSize}px ${floorplan.gridSize}px`
                  : undefined,
              }}
            >
            {/* Architectural fixtures */}
            {floorplan.elements.map((el) => {
              const style = {
                left: el.x,
                top: el.y,
                width: el.width,
                height: el.height,
                transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
              };
              if (el.type === 'wall') {
                return (
                  <div
                    key={el.id}
                    style={style}
                    className="absolute bg-[#1C1917] rounded-sm pointer-events-none"
                  />
                );
              }
              if (el.type === 'bar') {
                return (
                  <div
                    key={el.id}
                    style={style}
                    className="absolute bg-[#2E2925] text-white rounded-md flex items-center justify-center text-xs font-medium tracking-[0.14em] uppercase pointer-events-none border border-[#1C1917]"
                  >
                    {el.label}
                  </div>
                );
              }
              if (el.type === 'door') {
                return (
                  <div
                    key={el.id}
                    style={style}
                    className="absolute bg-[#FAF9F6] border-2 border-dashed border-[#A8A29E] rounded flex items-center justify-center text-[10px] font-medium text-[#57534E] text-center px-1 pointer-events-none"
                  >
                    {el.label}
                  </div>
                );
              }
              if (el.type === 'street') {
                return (
                  <div
                    key={el.id}
                    style={style}
                    className="absolute bg-[#ECE8E1]/70 border border-dashed border-[#B8AEA0] rounded-lg flex items-end justify-center pb-2 text-[11px] font-medium tracking-[0.12em] text-[#78716C] uppercase pointer-events-none"
                  >
                    {el.label}
                  </div>
                );
              }
              if (el.type === 'plant') {
                return (
                  <div
                    key={el.id}
                    style={style}
                    className="absolute rounded-full bg-[#DCE6DD] border border-[#8BA892] pointer-events-none flex items-center justify-center"
                  >
                    <div className="w-3 h-3 rounded-full bg-[#2F6F4E]/60" />
                  </div>
                );
              }
              return (
                <div
                  key={el.id}
                  style={style}
                  className="absolute rounded-lg border border-[#E5E0D8]/80 bg-white/35 pointer-events-none flex items-start justify-end p-2"
                >
                  <span className="text-[10px] font-medium tracking-[0.1em] text-[#A8A29E] uppercase">
                    {el.label}
                  </span>
                </div>
              );
            })}

            {/* Sellable Tables */}
            {filteredTables.map((table) => {
              const isRound = table.shape === 'round';
              const isStool = table.shape === 'bar_stool';
              const radiusClass = isRound ? 'rounded-full' : isStool ? 'rounded-lg' : 'rounded-xl';
              return (
                <button
                  key={table.id}
                  type="button"
                  onClick={() => onSelectTable(table)}
                  style={{
                    left: table.x,
                    top: table.y,
                    width: table.width,
                    height: table.height,
                    transform: table.rotation ? `rotate(${table.rotation}deg)` : undefined,
                  }}
                  className={`absolute border-2 ${radiusClass} ${getTableClasses(
                    table
                  )} flex flex-col items-center justify-center p-1 transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98] cursor-pointer shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1917] focus-visible:ring-offset-2`}
                >
                  <span className={`font-semibold leading-none ${isStool ? 'text-xs' : 'text-sm'}`}>
                    {table.label}
                  </span>
                  {table.status !== 'free' ? (
                    <>
                      <span className="font-mono-tabular text-[11px] font-semibold mt-1 leading-none">
                        {table.currentItemCount > 0 ? `${table.currentItemCount} ud.` : 'Abierta'}
                      </span>
                      {!isRound && !isStool && (
                        <span className="text-[10px] opacity-80 mt-0.5 leading-none">
                          {getElapsedMinutes(table.openedAt)}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-[10px] text-[#78716C] mt-1 leading-none">
                      {table.seats}p
                    </span>
                  )}
                </button>
              );
            })}
            </div>
          )}
        </ZoomableCanvas>
      ) : (
        /* Touch-friendly Grid / Mobile View */
        <div className="flex-1 overflow-y-auto pt-1.5 pb-3">
          {filteredTables.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#78716C]">
              No hay mesas que coincidan con este filtro.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-2">
              {filteredTables.map((table) => (
                <button
                  key={table.id}
                  type="button"
                  onClick={() => onSelectTable(table)}
                  className={`min-h-[112px] p-4 rounded-xl border-2 text-left flex flex-col justify-between transition-colors cursor-pointer ${getTableClasses(
                    table
                  )}`}
                >
                  <div className="flex items-start justify-between gap-2 w-full">
                    <span className="font-display text-xl font-semibold leading-none">
                      {table.label}
                    </span>
                    <span
                      className={`text-[11px] font-medium ${
                        table.status !== 'free' ? 'text-[#92400E]' : 'text-[#2F6F4E]'
                      }`}
                    >
                      {getStatusLabel(table.status)}
                    </span>
                  </div>

                  <div className="mt-3">
                    {table.status !== 'free' ? (
                      <>
                        <div className="font-mono-tabular text-base font-semibold">
                          {table.currentItemCount > 0 ? `${table.currentItemCount} ud.` : 'Abierta'}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] mt-1 text-[#57534E]">
                          <span className="inline-flex items-center gap-0.5">
                            <Clock className="w-3 h-3" />
                            {getElapsedMinutes(table.openedAt)}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center justify-between text-xs text-[#78716C]">
                        <span>{ZONE_LABELS[table.zone]}</span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          {table.seats}
                        </span>
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
