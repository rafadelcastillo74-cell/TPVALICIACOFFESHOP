import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRightLeft,
  Banknote,
  CreditCard,
  Minus,
  Plus,
  Printer,
  Receipt,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  addOrIncrementOrderItem,
  calculateTotals,
  chargeAndCloseOrder,
  closeOrderWithoutCharge,
  markItemsSent,
  moveOrderToTable,
  round2,
  syncOrderAndTableTotals,
  updateOrderItemNotes,
  updateOrderItemQuantity,
} from '../lib/tpvService';
import {
  formatMoney,
  type BarTable,
  type Category,
  type Order,
  type OrderItem,
  type PaymentMethod,
  type PrintJob,
  type Product,
  type ProductExtra,
  type ProductVariant,
  type VenueConfig,
} from '../types/tpv';

interface PosOrderViewProps {
  table: BarTable;
  order: Order;
  items: OrderItem[];
  tables: BarTable[];
  categories: Category[];
  products: Product[];
  venue: VenueConfig;
  onBackToTables: () => void;
  onSwitchTable: (table: BarTable) => void;
  onPrintJob: (job: PrintJob) => void;
  onNotify: (msg: string) => void;
}

export function PosOrderView({
  table,
  order,
  items,
  tables,
  categories,
  products,
  venue,
  onBackToTables,
  onSwitchTable,
  onPrintJob,
  onNotify,
}: PosOrderViewProps) {
  const activeCategories = useMemo(
    () => categories.filter((c) => c.active).sort((a, b) => a.order - b.order),
    [categories]
  );

  const [selectedCatId, setSelectedCatId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobilePane, setMobilePane] = useState<'catalog' | 'ticket'>('catalog');

  // Product options modal (variants, extras, note)
  const [configProduct, setConfigProduct] = useState<Product | null>(null);
  const [chosenVariant, setChosenVariant] = useState<ProductVariant | null>(null);
  const [chosenExtras, setChosenExtras] = useState<ProductExtra[]>([]);
  const [itemNote, setItemNote] = useState('');

  // Checkout modal
  const [showCheckout, setShowCheckout] = useState(false);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('efectivo');
  const [cashReceivedInput, setCashReceivedInput] = useState('');
  const [mixedCashInput, setMixedCashInput] = useState('');
  const [discountInput, setDiscountInput] = useState(String(order.discountPercent || 0));
  const [charging, setCharging] = useState(false);

  // Move table modal
  const [showMoveModal, setShowMoveModal] = useState(false);

  // Editing item note
  const [editingNoteItem, setEditingNoteItem] = useState<OrderItem | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products
      .filter((p) => p.active)
      .filter((p) => (selectedCatId === 'all' ? true : p.categoryId === selectedCatId))
      .filter((p) =>
        q ? p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q) : true
      )
      .sort((a, b) => a.order - b.order);
  }, [products, selectedCatId, searchQuery]);

  const discountPct = Number(discountInput) || 0;
  const totals = useMemo(
    () => calculateTotals(items, discountPct, venue.defaultTaxRate),
    [items, discountPct, venue.defaultTaxRate]
  );

  const unsentCount = items.filter((it) => !it.sent).length;

  const handleProductTap = async (product: Product) => {
    if ((product.variants && product.variants.length > 0) || (product.extras && product.extras.length > 0)) {
      setConfigProduct(product);
      setChosenVariant(product.variants?.[0] || null);
      setChosenExtras([]);
      setItemNote('');
      return;
    }
    await addOrIncrementOrderItem({
      orderId: order.id,
      tableId: table.id,
      existingItems: items,
      product,
      variantLabel: '',
      extrasLabel: '',
      unitPrice: product.price,
      notes: '',
      discountPercent: order.discountPercent || 0,
      defaultTaxRate: venue.defaultTaxRate,
    });
  };

  const confirmConfiguredProduct = async () => {
    if (!configProduct) return;
    const basePrice = chosenVariant ? chosenVariant.price : configProduct.price;
    const extrasSum = chosenExtras.reduce((acc, ex) => acc + ex.price, 0);
    const extrasLabel = chosenExtras.map((e) => e.label).join(', ');
    await addOrIncrementOrderItem({
      orderId: order.id,
      tableId: table.id,
      existingItems: items,
      product: configProduct,
      variantLabel: chosenVariant?.label || '',
      extrasLabel,
      unitPrice: round2(basePrice + extrasSum),
      notes: itemNote,
      discountPercent: order.discountPercent || 0,
      defaultTaxRate: venue.defaultTaxRate,
    });
    setConfigProduct(null);
  };

  const toggleExtra = (extra: ProductExtra) => {
    setChosenExtras((prev) =>
      prev.some((e) => e.label === extra.label)
        ? prev.filter((e) => e.label !== extra.label)
        : [...prev, extra]
    );
  };

  const handleSendToStation = async () => {
    const unsent = items.filter((it) => !it.sent);
    if (unsent.length === 0) {
      onNotify('Todo el pedido ya está enviado.');
      return;
    }
    onPrintJob({
      mode: 'kitchen',
      title: `Comanda Mesa ${table.label}`,
      tableLabel: table.label,
      waiterName: order.waiterName,
      dateStr: new Date().toLocaleString('es-ES', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
      stationFilter: 'all',
      items: unsent.map((it) => ({
        name: it.name,
        variantLabel: it.variantLabel,
        extrasLabel: it.extrasLabel,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        taxRate: it.taxRate,
        notes: it.notes,
        station: it.station,
      })),
    });
    await markItemsSent(order.id, items);
    onNotify(`Comanda (${unsent.length} líneas) marcada como enviada.`);
  };

  const handleRequestBill = async () => {
    await syncOrderAndTableTotals(
      order.id,
      table.id,
      items,
      order.discountPercent || 0,
      venue.defaultTaxRate,
      'bill_requested'
    );
    onPrintJob({
      mode: 'receipt',
      title: `Pre-cuenta Mesa ${table.label}`,
      tableLabel: table.label,
      waiterName: order.waiterName,
      dateStr: new Date().toLocaleString('es-ES'),
      items: items.map((it) => ({
        name: it.name,
        variantLabel: it.variantLabel,
        extrasLabel: it.extrasLabel,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        taxRate: it.taxRate,
        notes: it.notes,
      })),
      subtotal: totals.subtotal,
      discountAmount: totals.discountAmount,
      taxAmount: totals.taxAmount,
      total: totals.total,
    });
    onNotify(`Cuenta solicitada para la mesa ${table.label}.`);
  };

  const handleCancelEmptyOrder = async () => {
    if (items.length > 0) {
      onNotify('Solo puedes liberar directamente una mesa sin productos o después de cobrar.');
      return;
    }
    await closeOrderWithoutCharge(order.id, table.id);
    onNotify(`Mesa ${table.label} liberada.`);
    onBackToTables();
  };

  const handleMoveTable = async (target: BarTable) => {
    await moveOrderToTable(order, table, target);
    setShowMoveModal(false);
    onNotify(`Comanda movida de ${table.label} a ${target.label}.`);
    onSwitchTable({ ...target, status: 'occupied', currentOrderId: order.id });
  };

  const handleCompletePayment = async (printAfter: boolean) => {
    if (items.length === 0) return;
    setCharging(true);
    try {
      const cashAmt =
        payMethod === 'efectivo'
          ? totals.total
          : payMethod === 'tarjeta'
          ? 0
          : Math.min(totals.total, Math.max(0, Number(mixedCashInput.replace(',', '.')) || 0));
      const cardAmt = payMethod === 'tarjeta' ? totals.total : round2(totals.total - cashAmt);
      const cashRec =
        payMethod === 'efectivo'
          ? Number(cashReceivedInput.replace(',', '.')) || totals.total
          : payMethod === 'mixto'
          ? cashAmt
          : 0;
      const changeDue =
        payMethod === 'efectivo' ? round2(Math.max(0, cashRec - totals.total)) : 0;

      const ticket = await chargeAndCloseOrder({
        order,
        table,
        items,
        paymentMethod: payMethod,
        cashAmount: cashAmt,
        cardAmount: cardAmt,
        cashReceived: cashRec,
        changeDue,
        discountPercent: discountPct,
        defaultTaxRate: venue.defaultTaxRate,
      });

      setShowCheckout(false);
      if (printAfter) {
        onPrintJob({
          mode: 'receipt',
          title: `Ticket #${ticket.ticketNumber}`,
          ticketNumber: ticket.ticketNumber,
          tableLabel: ticket.tableLabel,
          waiterName: ticket.waiterName,
          dateStr: new Date().toLocaleString('es-ES'),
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
      }
      onNotify(`Ticket #${ticket.ticketNumber} cobrado (${formatMoney(ticket.total, venue.currency)}).`);
      onBackToTables();
    } finally {
      setCharging(false);
    }
  };

  const freeTables = tables.filter((t) => t.status === 'free' && t.id !== table.id);
  const cashRecVal = Number(cashReceivedInput.replace(',', '.')) || 0;
  const liveChange = Math.max(0, round2(cashRecVal - totals.total));

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Top context strip */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5E0D8]">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToTables}
            className="min-h-[40px] px-3 text-xs font-medium bg-white border border-[#E5E0D8] hover:bg-[#F3F0EA] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Mesas
          </button>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-[#1C1917] leading-tight truncate">
              Mesa {table.label}
            </h2>
            <p className="text-[11px] text-[#78716C] truncate">
              {order.waiterName} · {totals.itemCount} artículos
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowMoveModal(true)}
            className="min-h-[40px] px-2.5 text-xs font-medium bg-white border border-[#E5E0D8] hover:bg-[#F3F0EA] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            title="Mover a otra mesa"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Mover</span>
          </button>
          {items.length === 0 && (
            <button
              type="button"
              onClick={handleCancelEmptyOrder}
              className="min-h-[40px] px-2.5 text-xs font-medium bg-white border border-[#E5E0D8] hover:bg-[#9F2B2B]/5 text-[#9F2B2B] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Liberar</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Pane Switcher */}
      <div className="lg:hidden flex items-center gap-1 p-1 bg-[#F3F0EA] rounded-lg my-2.5">
        <button
          type="button"
          onClick={() => setMobilePane('catalog')}
          className={`flex-1 min-h-[40px] text-xs font-medium rounded-md cursor-pointer ${
            mobilePane === 'catalog' ? 'bg-white text-[#1C1917]' : 'text-[#57534E]'
          }`}
        >
          Carta ({filteredProducts.length})
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('ticket')}
          className={`flex-1 min-h-[40px] text-xs font-medium rounded-md cursor-pointer ${
            mobilePane === 'ticket' ? 'bg-white text-[#1C1917]' : 'text-[#57534E]'
          }`}
        >
          Comanda · {formatMoney(totals.total, venue.currency)}
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0 pt-2">
        {/* Left: Categories & Product Grid */}
        <div
          className={`lg:col-span-8 flex flex-col min-h-0 ${
            mobilePane === 'ticket' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Search + Category Pills */}
          <div className="relative mb-2.5">
            <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar café, Coca-Cola, tosta, burger..."
              className="w-full h-11 pl-9 pr-8 bg-white border border-[#E5E0D8] rounded-lg text-sm focus:outline-none focus:border-[#1C1917]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#1C1917] p-1 cursor-pointer"
                aria-label="Limpiar búsqueda"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSelectedCatId('all')}
              className={`min-h-[38px] px-3.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                selectedCatId === 'all'
                  ? 'bg-[#1C1917] text-white border-[#1C1917]'
                  : 'bg-white text-[#57534E] border-[#E5E0D8] hover:text-[#1C1917]'
              }`}
            >
              Todo
            </button>
            {activeCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCatId(cat.id)}
                className={`min-h-[38px] px-3.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  selectedCatId === cat.id
                    ? 'bg-[#1C1917] text-white border-[#1C1917]'
                    : 'bg-white text-[#57534E] border-[#E5E0D8] hover:text-[#1C1917]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* Product Grid */}
          <div className="flex-1 overflow-y-auto pos-scroll pr-1 pb-24 lg:pb-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5">
              {filteredProducts.map((product) => (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => handleProductTap(product)}
                  className="group bg-white border border-[#E5E0D8] hover:border-[#1C1917] rounded-xl overflow-hidden text-left flex flex-col transition-all active:scale-[0.98] cursor-pointer"
                >
                  <div className="aspect-[4/3] w-full bg-[#F3F0EA] overflow-hidden relative">
                    {product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-[#78716C] px-2 text-center">
                        {product.name}
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/45 to-transparent" />
                    <span className="absolute bottom-1.5 right-2 font-mono-tabular text-xs font-semibold text-white">
                      {product.variants?.length
                        ? `Desde ${formatMoney(
                            Math.min(...product.variants.map((v) => v.price)),
                            venue.currency
                          )}`
                        : formatMoney(product.price, venue.currency)}
                    </span>
                  </div>
                  <div className="p-2.5 flex-1 flex flex-col justify-between">
                    <div className="text-[13px] font-medium text-[#1C1917] leading-snug line-clamp-2">
                      {product.name}
                    </div>
                    {product.variants?.length > 0 && (
                      <div className="text-[11px] text-[#78716C] mt-1 truncate">
                        {product.variants.map((v) => v.label).join(' / ')}
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Live Ticket Panel */}
        <div
          className={`lg:col-span-4 bg-white border border-[#E5E0D8] rounded-xl flex flex-col min-h-0 overflow-hidden ${
            mobilePane === 'catalog' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="px-4 py-3 border-b border-[#E5E0D8] flex items-center justify-between">
            <span className="text-sm font-semibold text-[#1C1917]">Comanda actual</span>
            <span className="text-xs text-[#78716C] font-mono-tabular">
              {totals.itemCount} ud.
            </span>
          </div>

          <div className="flex-1 overflow-y-auto pos-scroll divide-y divide-[#F3F0EA] px-4">
            {items.length === 0 ? (
              <div className="py-12 text-center text-sm text-[#78716C]">
                Pulsa en cualquier producto de la carta para añadirlo a la mesa {table.label}.
              </div>
            ) : (
              items.map((item) => (
                <div key={item.id} className="py-3 flex flex-col gap-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-[#1C1917] leading-snug">
                        {item.name}
                      </div>
                      {(item.variantLabel || item.extrasLabel) && (
                        <div className="text-[11px] text-[#78716C]">
                          {[item.variantLabel, item.extrasLabel].filter(Boolean).join(' · ')}
                        </div>
                      )}
                      {item.notes && (
                        <div className="text-[11px] text-[#9F2B2B] mt-0.5">Nota: {item.notes}</div>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteItem(item);
                          setEditingNoteText(item.notes || '');
                        }}
                        className="text-[11px] text-[#78716C] hover:text-[#1C1917] underline mt-0.5 cursor-pointer"
                      >
                        {item.notes ? 'Editar nota' : 'Añadir nota'}
                      </button>
                    </div>
                    <div className="font-mono-tabular text-sm font-semibold text-[#1C1917] shrink-0">
                      {formatMoney(item.unitPrice * item.quantity, venue.currency)}
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[#78716C]">
                      {item.sent ? 'Enviado' : 'Sin enviar'} · {item.station === 'cocina' ? 'Cocina' : 'Barra'}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateOrderItemQuantity({
                            orderId: order.id,
                            tableId: table.id,
                            item,
                            delta: -1,
                            existingItems: items,
                            discountPercent: order.discountPercent || 0,
                            defaultTaxRate: venue.defaultTaxRate,
                          })
                        }
                        className="w-8 h-8 rounded-lg border border-[#E5E0D8] flex items-center justify-center hover:bg-[#F3F0EA] cursor-pointer"
                        aria-label="Quitar uno"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-7 text-center font-mono-tabular text-sm font-semibold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateOrderItemQuantity({
                            orderId: order.id,
                            tableId: table.id,
                            item,
                            delta: 1,
                            existingItems: items,
                            discountPercent: order.discountPercent || 0,
                            defaultTaxRate: venue.defaultTaxRate,
                          })
                        }
                        className="w-8 h-8 rounded-lg border border-[#E5E0D8] flex items-center justify-center hover:bg-[#F3F0EA] cursor-pointer"
                        aria-label="Añadir uno"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Totals & Primary Action Buttons */}
          <div className="p-4 border-t border-[#E5E0D8] bg-[#FAF9F6] space-y-3">
            <div className="space-y-1 text-xs text-[#57534E]">
              <div className="flex justify-between">
                <span>Subtotal (IVA inc.)</span>
                <span className="font-mono-tabular">{formatMoney(totals.subtotal, venue.currency)}</span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#1C1917] pt-1">
                <span>Total</span>
                <span className="font-mono-tabular">{formatMoney(totals.total, venue.currency)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleSendToStation}
                disabled={unsentCount === 0}
                className="min-h-[44px] px-3 text-xs font-medium bg-white border border-[#E5E0D8] hover:bg-[#F3F0EA] disabled:opacity-45 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Marchar ({unsentCount})
              </button>
              <button
                type="button"
                onClick={handleRequestBill}
                disabled={items.length === 0}
                className="min-h-[44px] px-3 text-xs font-medium bg-white border border-[#E5E0D8] hover:bg-[#F3F0EA] disabled:opacity-45 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Receipt className="w-3.5 h-3.5" />
                Pre-cuenta
              </button>
            </div>

            <button
              type="button"
              disabled={items.length === 0}
              onClick={() => {
                setPayMethod('efectivo');
                setCashReceivedInput(String(totals.total.toFixed(2)));
                setMixedCashInput('0');
                setDiscountInput(String(order.discountPercent || 0));
                setShowCheckout(true);
              }}
              className="w-full min-h-[48px] px-4 bg-[#9F2B2B] hover:bg-[#832222] disabled:opacity-45 text-white text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              Cobrar {formatMoney(totals.total, venue.currency)}
            </button>
          </div>
        </div>
      </div>

      {/* Product Variant / Extras Modal */}
      {configProduct && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 border border-[#E5E0D8] max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="font-display text-xl font-semibold text-[#1C1917]">
                  {configProduct.name}
                </h3>
                {configProduct.description && (
                  <p className="text-xs text-[#78716C] mt-0.5">{configProduct.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setConfigProduct(null)}
                className="p-1.5 text-[#78716C] hover:text-[#1C1917] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {configProduct.variants?.length > 0 && (
              <div className="mb-4">
                <div className="text-xs font-medium text-[#57534E] mb-2">Elige opción</div>
                <div className="grid grid-cols-2 gap-2">
                  {configProduct.variants.map((v) => {
                    const active = chosenVariant?.label === v.label;
                    return (
                      <button
                        key={v.label}
                        type="button"
                        onClick={() => setChosenVariant(v)}
                        className={`min-h-[44px] px-3 py-2 rounded-lg border text-sm flex items-center justify-between cursor-pointer ${
                          active
                            ? 'bg-[#1C1917] text-white border-[#1C1917]'
                            : 'bg-white text-[#1C1917] border-[#E5E0D8]'
                        }`}
                      >
                        <span className="truncate">{v.label}</span>
                        <span className="font-mono-tabular text-xs ml-2">
                          {formatMoney(v.price, venue.currency)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {configProduct.extras?.length > 0 && (
              <div className="mb-4">
                <div className="text-xs font-medium text-[#57534E] mb-2">Suplementos</div>
                <div className="grid grid-cols-2 gap-2">
                  {configProduct.extras.map((ex) => {
                    const active = chosenExtras.some((c) => c.label === ex.label);
                    return (
                      <button
                        key={ex.label}
                        type="button"
                        onClick={() => toggleExtra(ex)}
                        className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs flex items-center justify-between cursor-pointer ${
                          active
                            ? 'bg-[#9F2B2B]/10 text-[#9F2B2B] border-[#9F2B2B]'
                            : 'bg-white text-[#1C1917] border-[#E5E0D8]'
                        }`}
                      >
                        <span className="truncate">{ex.label}</span>
                        <span className="font-mono-tabular ml-1">
                          +{formatMoney(ex.price, venue.currency)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mb-5">
              <label className="block text-xs font-medium text-[#57534E] mb-1">
                Nota para cocina o barra
              </label>
              <input
                type="text"
                maxLength={200}
                value={itemNote}
                onChange={(e) => setItemNote(e.target.value)}
                placeholder="Ej. Muy hecho, sin cebolla, templado..."
                className="w-full h-11 px-3 border border-[#E5E0D8] rounded-lg text-sm"
              />
            </div>

            <button
              type="button"
              onClick={confirmConfiguredProduct}
              className="w-full min-h-[48px] bg-[#1C1917] hover:bg-[#2E2925] text-white text-sm font-medium rounded-lg cursor-pointer"
            >
              Añadir ·{' '}
              {formatMoney(
                (chosenVariant ? chosenVariant.price : configProduct.price) +
                  chosenExtras.reduce((s, x) => s + x.price, 0),
                venue.currency
              )}
            </button>
          </div>
        </div>
      )}

      {/* Item Note Modal */}
      {editingNoteItem && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-2xl p-5 border border-[#E5E0D8]">
            <h3 className="font-display text-lg font-semibold mb-3">
              Nota para {editingNoteItem.name}
            </h3>
            <input
              type="text"
              maxLength={200}
              value={editingNoteText}
              onChange={(e) => setEditingNoteText(e.target.value)}
              placeholder="Ej. Sin hielo, bien tostado..."
              className="w-full h-11 px-3 border border-[#E5E0D8] rounded-lg text-sm mb-4"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditingNoteItem(null)}
                className="flex-1 min-h-[42px] border border-[#E5E0D8] rounded-lg text-sm cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  await updateOrderItemNotes(order.id, editingNoteItem.id, editingNoteText);
                  setEditingNoteItem(null);
                }}
                className="flex-1 min-h-[42px] bg-[#1C1917] text-white rounded-lg text-sm cursor-pointer"
              >
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Move Table Modal */}
      {showMoveModal && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl p-5 border border-[#E5E0D8]">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-xl font-semibold">
                Mover mesa {table.label}
              </h3>
              <button
                type="button"
                onClick={() => setShowMoveModal(false)}
                className="p-1 text-[#78716C] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {freeTables.length === 0 ? (
              <p className="text-sm text-[#78716C] py-4">No hay mesas libres en este momento.</p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-64 overflow-y-auto">
                {freeTables.map((ft) => (
                  <button
                    key={ft.id}
                    type="button"
                    onClick={() => handleMoveTable(ft)}
                    className="min-h-[48px] rounded-lg border border-[#E5E0D8] hover:border-[#1C1917] hover:bg-[#F3F0EA] text-sm font-semibold cursor-pointer"
                  >
                    {ft.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Checkout / Cobrar Modal */}
      {showCheckout && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 border border-[#E5E0D8] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold">
                Cobrar Mesa {table.label}
              </h3>
              <button
                type="button"
                onClick={() => setShowCheckout(false)}
                className="p-1 text-[#78716C] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-end justify-between border-y border-[#E5E0D8] py-3">
              <div>
                <div className="text-xs text-[#78716C]">Total a cobrar</div>
                <div className="font-mono-tabular text-3xl font-semibold text-[#1C1917]">
                  {formatMoney(totals.total, venue.currency)}
                </div>
              </div>
              <div className="w-28">
                <label className="block text-[11px] text-[#78716C] mb-1">Descuento %</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  className="w-full h-9 px-2 border border-[#E5E0D8] rounded-lg text-sm font-mono-tabular text-right"
                />
              </div>
            </div>

            {/* Method selector */}
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['efectivo', 'Efectivo', Banknote],
                  ['tarjeta', 'Tarjeta', CreditCard],
                  ['mixto', 'Mixto', Receipt],
                ] as const
              ).map(([m, label, Icon]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPayMethod(m)}
                  className={`min-h-[48px] px-2 rounded-lg border text-xs font-medium flex flex-col items-center justify-center gap-1 cursor-pointer ${
                    payMethod === m
                      ? 'bg-[#1C1917] text-white border-[#1C1917]'
                      : 'bg-white text-[#57534E] border-[#E5E0D8]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </button>
              ))}
            </div>

            {payMethod === 'efectivo' && (
              <div className="space-y-2.5">
                <div className="flex gap-1.5 flex-wrap">
                  {[5, 10, 20, 50].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setCashReceivedInput(String(amt))}
                      className="px-3 py-1.5 text-xs font-mono-tabular font-medium bg-[#F3F0EA] hover:bg-[#E5E0D8] rounded-lg cursor-pointer"
                    >
                      {amt} €
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setCashReceivedInput(totals.total.toFixed(2))}
                    className="px-3 py-1.5 text-xs font-medium bg-[#F3F0EA] hover:bg-[#E5E0D8] rounded-lg cursor-pointer"
                  >
                    Exacto
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#57534E] mb-1">Entregado</label>
                    <input
                      type="number"
                      step="0.01"
                      value={cashReceivedInput}
                      onChange={(e) => setCashReceivedInput(e.target.value)}
                      className="w-full h-11 px-3 border border-[#E5E0D8] rounded-lg font-mono-tabular text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#57534E] mb-1">Cambio</label>
                    <div className="w-full h-11 px-3 bg-[#F3F0EA] rounded-lg font-mono-tabular text-base font-semibold flex items-center text-[#2F6F4E]">
                      {formatMoney(liveChange, venue.currency)}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {payMethod === 'mixto' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#57534E] mb-1">Parte en efectivo</label>
                  <input
                    type="number"
                    step="0.01"
                    value={mixedCashInput}
                    onChange={(e) => setMixedCashInput(e.target.value)}
                    className="w-full h-11 px-3 border border-[#E5E0D8] rounded-lg font-mono-tabular text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#57534E] mb-1">Parte en tarjeta</label>
                  <div className="w-full h-11 px-3 bg-[#F3F0EA] rounded-lg font-mono-tabular text-sm font-semibold flex items-center">
                    {formatMoney(
                      Math.max(0, round2(totals.total - (Number(mixedCashInput) || 0))),
                      venue.currency
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                disabled={charging}
                onClick={() => handleCompletePayment(false)}
                className="min-h-[48px] px-3 bg-white border border-[#E5E0D8] hover:bg-[#F3F0EA] text-[#1C1917] text-sm font-medium rounded-lg cursor-pointer"
              >
                Cobrar sin ticket
              </button>
              <button
                type="button"
                disabled={charging}
                onClick={() => handleCompletePayment(true)}
                className="min-h-[48px] px-3 bg-[#9F2B2B] hover:bg-[#832222] text-white text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                {charging ? 'Cobrando...' : 'Cobrar e imprimir'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
