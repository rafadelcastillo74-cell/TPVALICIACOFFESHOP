import { useEffect, useMemo, useState } from 'react';
import { Download, Printer, RotateCcw, Search } from 'lucide-react';
import {
  exportSalesToCsv,
  fetchOrderItemsOnce,
  fetchTicketsByDate,
  getTodayDateKey,
  refundTicket,
  round2,
} from '../lib/tpvService';
import {
  formatMoney,
  type PrintJob,
  type TicketRecord,
  type VenueConfig,
} from '../types/tpv';

interface SalesReportViewProps {
  venue: VenueConfig;
  isAdmin: boolean;
  onPrintJob: (job: PrintJob) => void;
  onNotify: (msg: string) => void;
}

export function SalesReportView({
  venue,
  isAdmin,
  onPrintJob,
  onNotify,
}: SalesReportViewProps) {
  const [dateFilter, setDateFilter] = useState(getTodayDateKey());
  const [showAll, setShowAll] = useState(false);
  const [search, setSearch] = useState('');
  const [tickets, setTickets] = useState<TicketRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const list = await fetchTicketsByDate(showAll ? undefined : dateFilter);
      setTickets(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [dateFilter, showAll]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tickets;
    return tickets.filter(
      (t) =>
        String(t.ticketNumber).includes(q) ||
        t.tableLabel.toLowerCase().includes(q) ||
        t.waiterName.toLowerCase().includes(q)
    );
  }, [tickets, search]);

  const summary = useMemo(() => {
    const paid = filtered.filter((t) => t.status === 'paid');
    const refunded = filtered.filter((t) => t.status === 'refunded');
    const totalSales = round2(paid.reduce((s, t) => s + t.total, 0));
    const cashTotal = round2(paid.reduce((s, t) => s + t.cashAmount, 0));
    const cardTotal = round2(paid.reduce((s, t) => s + t.cardAmount, 0));
    const taxTotal = round2(paid.reduce((s, t) => s + t.taxAmount, 0));
    const mixedTotal = round2(
      paid.filter((t) => t.paymentMethod === 'mixto').reduce((s, t) => s + t.total, 0)
    );
    const averageTicket = paid.length ? round2(totalSales / paid.length) : 0;
    return {
      ticketCount: paid.length,
      refundedCount: refunded.length,
      totalSales,
      cashTotal,
      cardTotal,
      mixedTotal,
      taxTotal,
      averageTicket,
    };
  }, [filtered]);

  const handleReprint = async (ticket: TicketRecord) => {
    const items = await fetchOrderItemsOnce(ticket.orderId);
    onPrintJob({
      mode: 'receipt',
      title: `Copia Ticket #${ticket.ticketNumber}`,
      ticketNumber: ticket.ticketNumber,
      tableLabel: ticket.tableLabel,
      waiterName: ticket.waiterName,
      dateStr: ticket.closedDateKey,
      items: items.map((it) => ({
        name: it.name,
        variantLabel: it.variantLabel,
        extrasLabel: it.extrasLabel,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        taxRate: it.taxRate,
        notes: it.notes,
      })),
      subtotal: ticket.subtotal,
      discountAmount: ticket.discountAmount,
      taxAmount: ticket.taxAmount,
      total: ticket.total,
      paymentMethod: ticket.paymentMethod,
      cashAmount: ticket.cashAmount,
      cardAmount: ticket.cardAmount,
      cashReceived: ticket.cashReceived,
      changeDue: ticket.changeDue,
    });
  };

  const handlePrintZReport = () => {
    onPrintJob({
      mode: 'zreport',
      title: 'Cierre de Caja Z',
      dateStr: new Date().toLocaleString('es-ES'),
      zReport: {
        dateKey: showAll ? 'Histórico' : dateFilter,
        ...summary,
      },
    });
  };

  const handleRefund = async (ticket: TicketRecord) => {
    await refundTicket(ticket.id);
    setTickets((prev) =>
      prev.map((t) => (t.id === ticket.id ? { ...t, status: 'refunded' } : t))
    );
    onNotify(`Ticket #${ticket.ticketNumber} marcado como devuelto.`);
  };

  return (
    <div className="flex flex-col h-full gap-4 overflow-y-auto pos-scroll pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E0D8]">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#1C1917]">
            Caja y Tickets
          </h2>
          <p className="text-xs text-[#78716C]">
            Resumen diario, reimpresión de tickets y cierre de caja Z.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportSalesToCsv(filtered)}
            className="min-h-[40px] px-3 text-xs font-medium bg-white border border-[#E5E0D8] hover:bg-[#F3F0EA] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar CSV
          </button>
          <button
            type="button"
            onClick={handlePrintZReport}
            className="min-h-[40px] px-4 text-xs font-medium bg-[#1C1917] hover:bg-[#2E2925] text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Imprimir Cierre Z
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          ['Total cobrado', formatMoney(summary.totalSales, venue.currency), 'text-[#1C1917]'],
          ['Efectivo', formatMoney(summary.cashTotal, venue.currency), 'text-[#2F6F4E]'],
          ['Tarjeta', formatMoney(summary.cardTotal, venue.currency), 'text-[#1E6B7B]'],
          ['Tickets', String(summary.ticketCount), 'text-[#1C1917]'],
          ['Ticket medio', formatMoney(summary.averageTicket, venue.currency), 'text-[#57534E]'],
        ].map(([label, val, color]) => (
          <div key={label} className="bg-white border border-[#E5E0D8] rounded-xl p-4">
            <div className="text-xs text-[#78716C]">{label}</div>
            <div className={`font-mono-tabular text-xl font-semibold mt-1 ${color}`}>
              {val}
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nº ticket, mesa o camarero..."
            className="w-full h-10 pl-9 pr-3 bg-white border border-[#E5E0D8] rounded-lg text-sm"
          />
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            disabled={showAll}
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="h-10 px-3 bg-white border border-[#E5E0D8] rounded-lg text-sm disabled:opacity-50"
          />
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className={`h-10 px-3 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
              showAll
                ? 'bg-[#1C1917] text-white border-[#1C1917]'
                : 'bg-white text-[#57534E] border-[#E5E0D8]'
            }`}
          >
            {showAll ? 'Viendo todo' : 'Ver todo'}
          </button>
        </div>
      </div>

      {/* Tickets Table */}
      <div className="bg-white border border-[#E5E0D8] rounded-xl overflow-x-auto flex-1 min-h-[260px]">
        {loading ? (
          <div className="py-12 text-center text-sm text-[#78716C]">Cargando tickets...</div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-[#78716C]">
            No hay tickets registrados para esta fecha.
          </div>
        ) : (
          <table className="w-full text-left text-sm border-collapse min-w-[660px]">
            <thead>
              <tr className="border-b border-[#E5E0D8] bg-[#FAF9F6] text-xs font-medium text-[#57534E]">
                <th className="py-2.5 px-4">Ticket</th>
                <th className="py-2.5 px-3">Fecha</th>
                <th className="py-2.5 px-3">Mesa</th>
                <th className="py-2.5 px-3">Camarero</th>
                <th className="py-2.5 px-3">Pago</th>
                <th className="py-2.5 px-3 text-right">Total</th>
                <th className="py-2.5 px-3 text-center">Estado</th>
                <th className="py-2.5 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F0EA]">
              {filtered.map((t) => (
                <tr key={t.id} className="hover:bg-[#FAF9F6]/60">
                  <td className="py-2.5 px-4 font-mono-tabular font-medium">
                    #{t.ticketNumber}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-[#57534E] font-mono-tabular">
                    {t.closedDateKey}
                  </td>
                  <td className="py-2.5 px-3 font-medium">{t.tableLabel}</td>
                  <td className="py-2.5 px-3 text-xs text-[#57534E]">{t.waiterName}</td>
                  <td className="py-2.5 px-3 text-xs text-[#57534E] capitalize">
                    {t.paymentMethod}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-tabular font-semibold">
                    {formatMoney(t.total, venue.currency)}
                  </td>
                  <td className="py-2.5 px-3 text-center text-xs">
                    <span className={t.status === 'paid' ? 'text-[#2F6F4E]' : 'text-[#9F2B2B]'}>
                      {t.status === 'paid' ? 'Cobrado' : 'Devuelto'}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleReprint(t)}
                        className="p-2 text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3F0EA] rounded-lg cursor-pointer"
                        title="Reimprimir ticket"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                      {isAdmin && t.status === 'paid' && (
                        <button
                          type="button"
                          onClick={() => handleRefund(t)}
                          className="p-2 text-[#9F2B2B] hover:bg-[#9F2B2B]/10 rounded-lg cursor-pointer"
                          title="Marcar devolución"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
