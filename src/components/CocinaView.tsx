import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { markOrderItemsReady, toggleOrderItemReady } from '../lib/tpvService';
import {
  ZONE_LABELS,
  type BarTable,
  type Order,
  type OrderItem,
  type ProductStation,
} from '../types/tpv';

export interface ActiveComandaGroup {
  order: Order;
  table?: BarTable;
  items: OrderItem[];
}

interface CocinaViewProps {
  comandas: ActiveComandaGroup[];
  onNotify: (msg: string) => void;
}

type StationFilter = 'all' | ProductStation;
type QueueMode = 'pending' | 'done';

const STORAGE_STATION_KEY = 'alicia_cocina_station';
const STORAGE_SOUND_KEY = 'alicia_cocina_sound';

function playNewOrderChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    };

    playTone(660, now, 0.22);
    playTone(880, now + 0.16, 0.28);
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Ignore audio errors on restricted devices
  }
}

function getOrderTimestampMs(order: Order, items: OrderItem[], table?: BarTable): number {
  const candidates: unknown[] = [order.createdAt, items[0]?.createdAt];
  for (const c of candidates) {
    if (c && typeof c === 'object' && 'toMillis' in c && typeof (c as { toMillis: () => number }).toMillis === 'function') {
      return (c as { toMillis: () => number }).toMillis();
    }
    if (c instanceof Date) return c.getTime();
    if (typeof c === 'string') {
      const parsed = Date.parse(c);
      if (!Number.isNaN(parsed)) return parsed;
    }
  }
  if (table?.openedAt) {
    const parsed = Date.parse(table.openedAt);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return Date.now();
}

function formatElapsedLabel(minutes: number): { text: string; urgency: 'normal' | 'warn' | 'urgent' } {
  if (minutes < 1) return { text: 'Ahora mismo', urgency: 'normal' };
  const text =
    minutes < 60
      ? `Hace ${minutes} min`
      : `Hace ${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  if (minutes >= 15) return { text: `${text} · Urgente`, urgency: 'urgent' };
  if (minutes >= 8) return { text: `${text} · Espera`, urgency: 'warn' };
  return { text, urgency: 'normal' };
}

export function CocinaView({ comandas, onNotify }: CocinaViewProps) {
  const [station, setStation] = useState<StationFilter>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_STATION_KEY);
      if (saved === 'cocina' || saved === 'barra' || saved === 'all') return saved;
    } catch {
      // Ignore storage access errors
    }
    return 'all';
  });
  const [queueMode, setQueueMode] = useState<QueueMode>('pending');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_SOUND_KEY) !== 'off';
    } catch {
      return true;
    }
  });
  const [nowMs, setNowMs] = useState(() => Date.now());
  const seenPendingIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_STATION_KEY, station);
    } catch {
      // Ignore
    }
  }, [station]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SOUND_KEY, soundEnabled ? 'on' : 'off');
    } catch {
      // Ignore
    }
  }, [soundEnabled]);

  // Filter strictly to sent items for the selected station
  const cards = useMemo(() => {
    const mapped = comandas
      .map((group) => {
        const stationSent = group.items.filter(
          (it) => it.sent && (station === 'all' ? true : it.station === station)
        );
        if (stationSent.length === 0) return null;

        const pendingItems = stationSent.filter((it) => !it.ready);
        const doneItems = stationSent.filter((it) => Boolean(it.ready));
        const allReady = pendingItems.length === 0;
        const createdMs = getOrderTimestampMs(group.order, stationSent, group.table);

        return {
          order: group.order,
          table: group.table,
          stationSent,
          pendingItems,
          doneItems,
          allReady,
          createdMs,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    // Sort oldest pending first so the most urgent table is always top-left
    mapped.sort((a, b) => a.createdMs - b.createdMs);
    return mapped;
  }, [comandas, station]);

  const pendingCards = useMemo(() => cards.filter((c) => !c.allReady), [cards]);
  const doneCards = useMemo(() => cards.filter((c) => c.allReady), [cards]);
  const visibleCards = queueMode === 'pending' ? pendingCards : doneCards;

  const totalPendingItems = useMemo(
    () =>
      pendingCards.reduce(
        (sum, card) => sum + card.pendingItems.reduce((s, it) => s + it.quantity, 0),
        0
      ),
    [pendingCards]
  );

  // Subtle chime when a new pending sent item appears after initial load
  useEffect(() => {
    const currentIds = new Set<string>();
    for (const c of pendingCards) {
      for (const it of c.pendingItems) currentIds.add(`${c.order.id}:${it.id}`);
    }

    if (seenPendingIdsRef.current === null) {
      seenPendingIdsRef.current = currentIds;
      return;
    }

    let hasNew = false;
    for (const id of currentIds) {
      if (!seenPendingIdsRef.current.has(id)) {
        hasNew = true;
        break;
      }
    }
    seenPendingIdsRef.current = currentIds;

    if (hasNew && soundEnabled) {
      playNewOrderChime();
    }
  }, [pendingCards, soundEnabled]);

  const handleToggleItem = async (orderId: string, item: OrderItem) => {
    const nextReady = !item.ready;
    try {
      await toggleOrderItemReady(orderId, item.id, nextReady);
    } catch {
      onNotify('No se pudo actualizar el estado. Inténtalo de nuevo.');
    }
  };

  const handleMarkCardAll = async (
    orderId: string,
    tableLabel: string,
    items: OrderItem[],
    ready: boolean
  ) => {
    try {
      await markOrderItemsReady(orderId, items, ready);
      onNotify(
        ready
          ? `Mesa ${tableLabel} marcada como lista.`
          : `Mesa ${tableLabel} devuelta a pendientes.`
      );
    } catch {
      onNotify('No se pudo actualizar la comanda.');
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 gap-2">
      {/* Single-row compact dropdown bar */}
      <div className="flex items-center justify-between gap-1.5 pb-1.5 border-b border-[#E5E0D8] shrink-0">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          {/* Station dropdown */}
          <div className="relative min-w-0">
            <select
              aria-label="Filtrar estación"
              value={station}
              onChange={(e) => setStation(e.target.value as StationFilter)}
              className="h-9 pl-2.5 pr-7 text-xs font-bold text-[#1C1917] bg-white border border-[#D6CFC4] rounded-lg appearance-none cursor-pointer focus:outline-none focus:border-[#1C1917]"
            >
              <option value="all">Todo</option>
              <option value="cocina">Cocina</option>
              <option value="barra">Barra</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#57534E] pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
          </div>

          {/* Queue mode dropdown */}
          <div className="relative min-w-0 flex-1 sm:flex-none">
            <select
              aria-label="Elegir vista de comandas"
              value={queueMode}
              onChange={(e) => setQueueMode(e.target.value as QueueMode)}
              className="w-full sm:w-auto h-9 pl-2.5 pr-7 text-xs font-bold text-[#1C1917] bg-white border border-[#D6CFC4] rounded-lg appearance-none cursor-pointer focus:outline-none focus:border-[#1C1917]"
            >
              <option value="pending">Pendientes ({pendingCards.length})</option>
              <option value="done">Listas ({doneCards.length})</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#57534E] pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="text-xs text-[#57534E] font-medium whitespace-nowrap pr-0.5">
            <span className="font-mono-tabular font-bold text-[#1C1917]">
              {totalPendingItems}
            </span>{' '}
            ud.
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              if (next) playNewOrderChime();
            }}
            aria-label={soundEnabled ? 'Desactivar sonido' : 'Activar sonido'}
            title={soundEnabled ? 'Sonido activado' : 'Silencio'}
            className={`h-9 px-2.5 text-xs font-medium rounded-lg border inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              soundEnabled
                ? 'bg-white border-[#1C1917] text-[#1C1917]'
                : 'bg-white border-[#D6CFC4] text-[#78716C]'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span className="hidden sm:inline">{soundEnabled ? 'Sonido' : 'Silencio'}</span>
          </button>
        </div>
      </div>

      {/* Live Large-Type Comanda Cards */}
      <div className="flex-1 overflow-y-auto pos-scroll pb-4">
        {visibleCards.length === 0 ? (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-6">
            <h2 className="font-display text-3xl font-semibold text-[#1C1917]">
              {queueMode === 'pending' ? 'Todo al día' : 'Aún no hay comandas listas'}
            </h2>
            <p className="text-base text-[#57534E] mt-2 max-w-md leading-relaxed">
              {queueMode === 'pending'
                ? 'Cuando un camarero envíe una comanda desde su móvil aparecerá aquí en grande al instante.'
                : 'Las mesas que marques como listas se mostrarán aquí por si necesitas revisarlas.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
            {visibleCards.map((card) => {
              const minutes = Math.max(0, Math.floor((nowMs - card.createdMs) / 60000));
              const elapsed = formatElapsedLabel(minutes);
              const sortedItems = [...card.stationSent].sort(
                (a, b) => Number(Boolean(a.ready)) - Number(Boolean(b.ready))
              );
              const headerBorder =
                queueMode === 'done'
                  ? 'border-[#B8D4C2]'
                  : elapsed.urgency === 'urgent'
                  ? 'border-[#9F2B2B]'
                  : elapsed.urgency === 'warn'
                  ? 'border-[#D97706]'
                  : 'border-[#D6CFC4]';
              const elapsedColor =
                queueMode === 'done'
                  ? 'text-[#2F6F4E]'
                  : elapsed.urgency === 'urgent'
                  ? 'text-[#9F2B2B]'
                  : elapsed.urgency === 'warn'
                  ? 'text-[#B45309]'
                  : 'text-[#57534E]';

              return (
                <article
                  key={card.order.id}
                  className={`bg-white border-2 ${headerBorder} rounded-2xl overflow-hidden flex flex-col`}
                >
                  {/* Compact Big Header */}
                  <div className="px-4 py-2.5 bg-[#FAF9F6] border-b border-[#E5E0D8] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917] leading-none">
                        Mesa {card.order.tableLabel}
                      </h2>
                      <p className="text-xs font-medium text-[#57534E] mt-1">
                        {ZONE_LABELS[card.order.zone]} · {card.order.waiterName}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className={`text-xs font-bold ${elapsedColor}`}>{elapsed.text}</div>
                      <div className="text-[11px] text-[#78716C] mt-0.5 font-mono-tabular">
                        {card.pendingItems.length > 0
                          ? `${card.pendingItems.reduce((s, i) => s + i.quantity, 0)} por hacer`
                          : 'Completada'}
                      </div>
                    </div>
                  </div>

                  {/* Large Tappable Item List */}
                  <div className="divide-y divide-[#ECE8E1]">
                    {sortedItems.map((item) => {
                      const isReady = Boolean(item.ready);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleToggleItem(card.order.id, item)}
                          className={`w-full text-left px-4 py-3 min-h-[58px] flex items-start gap-3 transition-colors cursor-pointer active:bg-[#F3F0EA] ${
                            isReady ? 'bg-[#F2F7F4]/70' : 'bg-white hover:bg-[#FAF9F6]'
                          }`}
                        >
                          {/* Big Quantity */}
                          <span
                            className={`font-mono-tabular text-2xl sm:text-3xl font-bold leading-none shrink-0 min-w-[40px] pt-0.5 ${
                              isReady ? 'text-[#2F6F4E] line-through opacity-70' : 'text-[#1C1917]'
                            }`}
                          >
                            {item.quantity}×
                          </span>

                          {/* Item Details */}
                          <div className="flex-1 min-w-0">
                            <div
                              className={`text-lg sm:text-xl font-bold leading-snug break-words ${
                                isReady ? 'text-[#57534E] line-through' : 'text-[#1C1917]'
                              }`}
                            >
                              {item.name}
                            </div>

                            {(item.variantLabel || item.extrasLabel) && (
                              <div
                                className={`text-sm font-medium mt-0.5 leading-snug ${
                                  isReady ? 'text-[#78716C]' : 'text-[#57534E]'
                                }`}
                              >
                                {[item.variantLabel, item.extrasLabel].filter(Boolean).join(' · ')}
                              </div>
                            )}

                            {item.notes && (
                              <div
                                className={`text-sm font-bold mt-0.5 leading-snug ${
                                  isReady ? 'text-[#78716C]' : 'text-[#9F2B2B]'
                                }`}
                              >
                                Nota: {item.notes}
                              </div>
                            )}

                            {station === 'all' && (
                              <div className="text-[11px] font-medium text-[#78716C] mt-0.5">
                                {item.station === 'cocina' ? 'Cocina' : 'Barra'}
                              </div>
                            )}
                          </div>

                          {/* Big Check Box */}
                          <div
                            className={`w-10 h-10 rounded-xl border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                              isReady
                                ? 'bg-[#2F6F4E] border-[#2F6F4E] text-white'
                                : 'bg-white border-[#C9C2B6] text-transparent'
                            }`}
                          >
                            <Check className="w-5 h-5 stroke-[3]" />
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Compact Action Footer */}
                  <div className="p-2.5 bg-[#FAF9F6] border-t border-[#E5E0D8]">
                    {queueMode === 'pending' ? (
                      <button
                        type="button"
                        onClick={() =>
                          handleMarkCardAll(card.order.id, card.order.tableLabel, card.stationSent, true)
                        }
                        className="w-full min-h-[46px] px-4 bg-[#2F6F4E] hover:bg-[#245A3E] active:scale-[0.99] text-white text-base font-bold rounded-xl inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <Check className="w-5 h-5 stroke-[3]" />
                        Todo listo
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          handleMarkCardAll(card.order.id, card.order.tableLabel, card.stationSent, false)
                        }
                        className="w-full min-h-[44px] px-4 bg-white border border-[#D6CFC4] hover:bg-[#F3F0EA] text-[#1C1917] text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        Devolver a pendientes
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
