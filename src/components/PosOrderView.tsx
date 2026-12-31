import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRightLeft,
  Check,
  ChevronDown,
  Minus,
  MoreVertical,
  Plus,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  addOrIncrementOrderItem,
  closeOrderWithoutCharge,
  markItemsSent,
  moveOrderToTable,
  round2,
  updateOrderItemNotes,
  updateOrderItemQuantity,
} from '../lib/tpvService';
import type {
  BarTable,
  Category,
  Order,
  OrderItem,
  Product,
  ProductExtra,
  ProductVariant,
  VenueConfig,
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
  onNotify: (msg: string) => void;
}

const QUICK_NOTES = [
  'Sin hielo',
  'Templado',
  'Muy caliente',
  'Muy hecho',
  'Poco hecho',
  'Sin cebolla',
  'Sin gluten',
  'Para llevar',
];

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
  onNotify,
}: PosOrderViewProps) {
  const activeCategories = useMemo(
    () => categories.filter((c) => c.active).sort((a, b) => a.order - b.order),
    [categories]
  );

  const [selectedCatId, setSelectedCatId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [showTableMenu, setShowTableMenu] = useState(false);
  const [mobilePane, setMobilePane] = useState<'catalog' | 'comanda'>('catalog');
  const [sending, setSending] = useState(false);

  // Product options modal (variants, extras, note)
  const [configProduct, setConfigProduct] = useState<Product | null>(null);
  const [chosenVariant, setChosenVariant] = useState<ProductVariant | null>(null);
  const [chosenExtras, setChosenExtras] = useState<ProductExtra[]>([]);
  const [itemNote, setItemNote] = useState('');

  // Move & clear table modals
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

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

  const totalUnits = useMemo(
    () => items.reduce((sum, it) => sum + it.quantity, 0),
    [items]
  );
  const unsentItems = useMemo(() => items.filter((it) => !it.sent), [items]);
  const unsentUnits = useMemo(
    () => unsentItems.reduce((sum, it) => sum + it.quantity, 0),
    [unsentItems]
  );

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
      discountPercent: 0,
      defaultTaxRate: venue.defaultTaxRate,
    });
    onNotify(`+1 ${product.name}`);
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
      discountPercent: 0,
      defaultTaxRate: venue.defaultTaxRate,
    });
    onNotify(`+1 ${configProduct.name}`);
    setConfigProduct(null);
  };

  const toggleExtra = (extra: ProductExtra) => {
    setChosenExtras((prev) =>
      prev.some((e) => e.label === extra.label)
        ? prev.filter((e) => e.label !== extra.label)
        : [...prev, extra]
    );
  };

  const handleSendToKitchenBar = async () => {
    if (unsentItems.length === 0) {
      onNotify('Todo lo de esta mesa ya está enviado.');
      return;
    }
    setSending(true);
    try {
      await markItemsSent(order.id, items);
      onNotify(`Comanda enviada (${unsentUnits} ud.) a cocina y barra.`);
    } finally {
      setSending(false);
    }
  };

  const handleClearTable = async () => {
    await closeOrderWithoutCharge(order.id, table.id);
    setConfirmClear(false);
    onNotify(`Mesa ${table.label} liberada.`);
    onBackToTables();
  };

  const handleMoveTable = async (target: BarTable) => {
    await moveOrderToTable(order, table, target);
    setShowMoveModal(false);
    onNotify(`Comanda movida de ${table.label} a ${target.label}.`);
    onSwitchTable({ ...target, status: 'occupied', currentOrderId: order.id });
  };

  const appendQuickNote = (current: string, phrase: string) => {
    const clean = current.trim();
    if (!clean) return phrase;
    if (clean.toLowerCase().includes(phrase.toLowerCase())) return clean;
    return `${clean}, ${phrase}`.slice(0, 200);
  };

  const freeTables = tables.filter((t) => t.status === 'free' && t.id !== table.id);

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Compact single-line context strip */}
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#E5E0D8] shrink-0 relative">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToTables}
            className="h-9 px-2.5 text-xs font-semibold bg-white border border-[#D6CFC4] hover:bg-[#F3F0EA] rounded-lg inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Mesas
          </button>
          <div className="flex items-baseline gap-2 min-w-0">
            <h2 className="font-display text-lg font-bold text-[#1C1917] leading-none truncate">
              Mesa {table.label}
            </h2>
            <span className="text-xs text-[#78716C] truncate hidden sm:inline">
              {order.waiterName} · {totalUnits} ud.
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Desktop action buttons */}
          <button
            type="button"
            onClick={() => setShowMoveModal(true)}
            className="hidden sm:inline-flex h-9 px-2.5 text-xs font-medium bg-white border border-[#D6CFC4] hover:bg-[#F3F0EA] rounded-lg items-center gap-1 cursor-pointer"
            title="Mover a otra mesa"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            Mover
          </button>
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="hidden sm:inline-flex h-9 px-2.5 text-xs font-medium bg-white border border-[#D6CFC4] hover:bg-[#9F2B2B]/5 text-[#9F2B2B] rounded-lg items-center gap-1 cursor-pointer"
            title="Liberar mesa"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Liberar
          </button>

          {/* Mobile dropdown menu for table actions */}
          <div className="relative sm:hidden">
            <button
              type="button"
              onClick={() => setShowTableMenu((v) => !v)}
              aria-label="Opciones de mesa"
              className="h-9 w-9 bg-white border border-[#D6CFC4] rounded-lg inline-flex items-center justify-center cursor-pointer"
            >
              <MoreVertical className="w-4 h-4 text-[#1C1917]" />
            </button>
            {showTableMenu && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setShowTableMenu(false)}
                />
                <div className="absolute right-0 top-10 z-40 w-44 bg-white border border-[#D6CFC4] rounded-xl shadow-lg py-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowTableMenu(false);
                      setShowMoveModal(true);
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-sm font-medium text-[#1C1917] hover:bg-[#F3F0EA] flex items-center gap-2 cursor-pointer"
                  >
                    <ArrowRightLeft className="w-4 h-4 text-[#57534E]" />
                    Mover mesa
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowTableMenu(false);
                      setConfirmClear(true);
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-sm font-medium text-[#9F2B2B] hover:bg-[#9F2B2B]/5 flex items-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    Liberar mesa
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Compact Mobile Pane Switcher */}
      <div className="lg:hidden flex items-center gap-1 p-0.5 bg-[#F3F0EA] rounded-lg my-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setMobilePane('catalog')}
          className={`flex-1 h-9 text-xs font-bold rounded-md cursor-pointer ${
            mobilePane === 'catalog' ? 'bg-white text-[#1C1917]' : 'text-[#57534E]'
          }`}
        >
          Carta
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('comanda')}
          className={`flex-1 h-9 text-xs font-bold rounded-md cursor-pointer ${
            mobilePane === 'comanda' ? 'bg-[#1C1917] text-white' : 'text-[#57534E]'
          }`}
        >
          Comanda ({totalUnits}){unsentUnits > 0 ? ` · ${unsentUnits}!` : ''}
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-0 pt-0.5">
        {/* Left: Category Dropdown + Search & Product Grid */}
        <div
          className={`lg:col-span-7 xl:col-span-8 flex flex-col min-h-0 ${
            mobilePane === 'comanda' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Single compact row: Category dropdown + search toggle */}
          <div className="flex items-center gap-1.5 pb-1.5 shrink-0">
            {showSearch ? (
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#78716C] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar producto..."
                  className="w-full h-9 pl-8 pr-8 bg-white border border-[#1C1917] rounded-lg text-sm focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setShowSearch(false);
                  }}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[#57534E] hover:text-[#1C1917] p-1 cursor-pointer"
                  aria-label="Cerrar búsqueda"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <>
                <div className="relative flex-1 min-w-0">
                  <select
                    aria-label="Elegir categoría"
                    value={selectedCatId}
                    onChange={(e) => setSelectedCatId(e.target.value)}
                    className="w-full h-9 pl-3 pr-8 text-sm font-semibold text-[#1C1917] bg-white border border-[#D6CFC4] rounded-lg appearance-none cursor-pointer focus:outline-none focus:border-[#1C1917] truncate"
                  >
                    <option value="all">
                      Todas las categorías ({products.filter((p) => p.active).length})
                    </option>
                    {activeCategories.map((cat) => {
                      const count = products.filter(
                        (p) => p.active && p.categoryId === cat.id
                      ).length;
                      return (
                        <option key={cat.id} value={cat.id}>
                          {cat.name} ({count})
                        </option>
                      );
                    })}
                  </select>
                  <ChevronDown className="w-4 h-4 text-[#57534E] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                </div>
                <button
                  type="button"
                  onClick={() => setShowSearch(true)}
                  aria-label="Buscar producto"
                  className="h-9 px-3 bg-white border border-[#D6CFC4] hover:bg-[#F3F0EA] text-[#1C1917] rounded-lg inline-flex items-center gap-1.5 text-xs font-medium shrink-0 cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  <span className="hidden sm:inline">Buscar</span>
                </button>
              </>
            )}
          </div>

          {/* Product Grid (No prices — clean big tap cards, taller viewport) */}
          <div className="flex-1 overflow-y-auto pos-scroll pr-0.5 pb-16 lg:pb-3">
            {filteredProducts.length === 0 ? (
              <div className="py-12 text-center text-sm text-[#78716C]">
                No hay productos que coincidan con la búsqueda.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2">
                {filteredProducts.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => handleProductTap(product)}
                    className="group bg-white border border-[#E5E0D8] hover:border-[#1C1917] rounded-xl overflow-hidden text-left flex flex-col transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <div className="h-20 sm:aspect-[4/3] sm:h-auto w-full bg-[#F3F0EA] overflow-hidden relative shrink-0">
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs font-medium text-[#78716C] px-2 text-center">
                          {product.name}
                        </div>
                      )}
                    </div>
                    <div className="p-2 flex-1 flex flex-col justify-between gap-0.5">
                      <div className="text-sm font-semibold text-[#1C1917] leading-tight line-clamp-2">
                        {product.name}
                      </div>
                      <div className="text-[11px] text-[#78716C] truncate">
                        {product.station === 'cocina' ? 'Cocina' : 'Barra'}
                        {product.variants?.length
                          ? ` · ${product.variants.map((v) => v.label).join(' / ')}`
                          : ''}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Live Comanda Panel (No billing/prices/tickets) */}
        <div
          className={`lg:col-span-5 xl:col-span-4 bg-white border border-[#E5E0D8] rounded-2xl flex flex-col min-h-0 overflow-hidden ${
            mobilePane === 'catalog' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="px-3.5 py-2 border-b border-[#E5E0D8] flex items-center justify-between shrink-0">
            <span className="text-sm font-bold text-[#1C1917]">Comanda Mesa {table.label}</span>
            <span className="text-xs font-mono-tabular font-semibold text-[#57534E]">
              {totalUnits} ud.
            </span>
          </div>

          <div className="flex-1 overflow-y-auto pos-scroll divide-y divide-[#F3F0EA] px-4">
            {items.length === 0 ? (
              <div className="py-14 text-center text-sm text-[#78716C] leading-relaxed">
                Pulsa en los productos para añadirlos a la mesa {table.label} y después envíalos a cocina y barra.
              </div>
            ) : (
              items.map((item) => {
                const isReady = Boolean(item.ready);
                const statusText = isReady
                  ? 'Listo'
                  : item.sent
                  ? 'Enviado'
                  : 'Sin enviar';
                const statusColor = isReady
                  ? 'text-[#2F6F4E] font-bold'
                  : item.sent
                  ? 'text-[#57534E]'
                  : 'text-[#B45309] font-semibold';

                return (
                  <div key={item.id} className="py-3 flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-base font-semibold text-[#1C1917] leading-snug">
                          {item.name}
                        </div>
                        {(item.variantLabel || item.extrasLabel) && (
                          <div className="text-xs text-[#57534E] mt-0.5">
                            {[item.variantLabel, item.extrasLabel].filter(Boolean).join(' · ')}
                          </div>
                        )}
                        {item.notes && (
                          <div className="text-xs font-semibold text-[#9F2B2B] mt-0.5">
                            Nota: {item.notes}
                          </div>
                        )}
                        <div className="flex items-center gap-3 mt-1 text-xs">
                          <span className={`inline-flex items-center gap-1 ${statusColor}`}>
                            {isReady && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            {statusText}
                          </span>
                          <span className="text-[#D6CFC4]" aria-hidden="true">·</span>
                          <span className="text-[#78716C]">
                            {item.station === 'cocina' ? 'Cocina' : 'Barra'}
                          </span>
                          <span className="text-[#D6CFC4]" aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteItem(item);
                              setEditingNoteText(item.notes || '');
                            }}
                            className="text-[#57534E] hover:text-[#1C1917] underline cursor-pointer"
                          >
                            {item.notes ? 'Editar nota' : 'Nota'}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            updateOrderItemQuantity({
                              orderId: order.id,
                              tableId: table.id,
                              item,
                              delta: -1,
                              existingItems: items,
                              discountPercent: 0,
                              defaultTaxRate: venue.defaultTaxRate,
                            })
                          }
                          className="w-11 h-11 rounded-xl border border-[#E5E0D8] flex items-center justify-center hover:bg-[#F3F0EA] cursor-pointer"
                          aria-label="Quitar uno"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-8 text-center font-mono-tabular text-lg font-bold">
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
                              discountPercent: 0,
                              defaultTaxRate: venue.defaultTaxRate,
                            })
                          }
                          className="w-11 h-11 rounded-xl border border-[#E5E0D8] flex items-center justify-center hover:bg-[#F3F0EA] cursor-pointer"
                          aria-label="Añadir uno"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Primary Send Button — no extra redundant bottom padding on mobile */}
          <div className="p-2.5 border-t border-[#E5E0D8] bg-[#FAF9F6] shrink-0">
            <button
              type="button"
              disabled={unsentItems.length === 0 || sending}
              onClick={handleSendToKitchenBar}
              className="w-full min-h-[48px] px-4 bg-[#9F2B2B] hover:bg-[#832222] disabled:opacity-45 text-white text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Send className="w-4 h-4" />
              {sending
                ? 'Enviando...'
                : unsentUnits > 0
                ? `Enviar a cocina / barra (${unsentUnits})`
                : 'Todo enviado'}
            </button>
          </div>
        </div>
      </div>

      {/* Floating Mobile Send Shortcut when viewing Carta with unsent items */}
      {mobilePane === 'catalog' && unsentUnits > 0 && (
        <div className="lg:hidden fixed bottom-[52px] left-2 right-2 z-20">
          <button
            type="button"
            onClick={() => setMobilePane('comanda')}
            className="w-full min-h-[46px] px-4 bg-[#9F2B2B] text-white text-sm font-bold rounded-xl shadow-lg flex items-center justify-between cursor-pointer active:scale-[0.99] transition-transform"
          >
            <span>Ver comanda ({unsentUnits} sin enviar)</span>
            <Send className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Product Variant / Extras Modal (No prices) */}
      {configProduct && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 border border-[#E5E0D8] max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl font-semibold text-[#1C1917]">
                  {configProduct.name}
                </h3>
                {configProduct.description && (
                  <p className="text-xs text-[#78716C] mt-0.5">{configProduct.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setConfigProduct(null)}
                className="p-2 text-[#78716C] hover:text-[#1C1917] cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {configProduct.variants?.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-[#57534E] mb-2">Elige opción</div>
                <div className="grid grid-cols-2 gap-2">
                  {configProduct.variants.map((v) => {
                    const active = chosenVariant?.label === v.label;
                    return (
                      <button
                        key={v.label}
                        type="button"
                        onClick={() => setChosenVariant(v)}
                        className={`min-h-[48px] px-3 py-2 rounded-xl border text-sm font-semibold flex items-center justify-center text-center cursor-pointer ${
                          active
                            ? 'bg-[#1C1917] text-white border-[#1C1917]'
                            : 'bg-white text-[#1C1917] border-[#E5E0D8]'
                        }`}
                      >
                        {v.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {configProduct.extras?.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-[#57534E] mb-2">Extras / modificaciones</div>
                <div className="grid grid-cols-2 gap-2">
                  {configProduct.extras.map((ex) => {
                    const active = chosenExtras.some((c) => c.label === ex.label);
                    return (
                      <button
                        key={ex.label}
                        type="button"
                        onClick={() => toggleExtra(ex)}
                        className={`min-h-[46px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center text-center cursor-pointer ${
                          active
                            ? 'bg-[#9F2B2B]/10 text-[#9F2B2B] border-[#9F2B2B]'
                            : 'bg-white text-[#1C1917] border-[#E5E0D8]'
                        }`}
                      >
                        {ex.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#57534E]">
                Nota para cocina o barra
              </label>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_NOTES.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setItemNote((prev) => appendQuickNote(prev, n))}
                    className="px-2.5 py-1.5 text-xs font-medium bg-[#F3F0EA] hover:bg-[#E5E0D8] text-[#1C1917] rounded-lg cursor-pointer"
                  >
                    + {n}
                  </button>
                ))}
              </div>
              <input
                type="text"
                maxLength={200}
                value={itemNote}
                onChange={(e) => setItemNote(e.target.value)}
                placeholder="Otra indicación..."
                className="w-full h-11 px-3 border border-[#E5E0D8] rounded-xl text-sm"
              />
            </div>

            <button
              type="button"
              onClick={confirmConfiguredProduct}
              className="w-full min-h-[52px] bg-[#1C1917] hover:bg-[#2E2925] text-white text-base font-bold rounded-xl cursor-pointer"
            >
              Añadir a comanda
            </button>
          </div>
        </div>
      )}

      {/* Item Note Modal */}
      {editingNoteItem && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-5 border border-[#E5E0D8] space-y-3">
            <h3 className="font-display text-xl font-semibold">
              Nota · {editingNoteItem.name}
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_NOTES.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setEditingNoteText((prev) => appendQuickNote(prev, n))}
                  className="px-2.5 py-1.5 text-xs font-medium bg-[#F3F0EA] hover:bg-[#E5E0D8] text-[#1C1917] rounded-lg cursor-pointer"
                >
                  + {n}
                </button>
              ))}
            </div>
            <input
              type="text"
              maxLength={200}
              value={editingNoteText}
              onChange={(e) => setEditingNoteText(e.target.value)}
              placeholder="Ej. Sin hielo, bien tostado..."
              className="w-full h-11 px-3 border border-[#E5E0D8] rounded-xl text-sm"
            />
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingNoteItem(null)}
                className="flex-1 min-h-[46px] border border-[#E5E0D8] rounded-xl text-sm font-medium cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  await updateOrderItemNotes(order.id, editingNoteItem.id, editingNoteText);
                  setEditingNoteItem(null);
                }}
                className="flex-1 min-h-[46px] bg-[#1C1917] text-white rounded-xl text-sm font-semibold cursor-pointer"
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
                className="p-1.5 text-[#78716C] cursor-pointer"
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
                    className="min-h-[48px] rounded-xl border border-[#E5E0D8] hover:border-[#1C1917] hover:bg-[#F3F0EA] text-base font-bold cursor-pointer"
                  >
                    {ft.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirm Clear Table Modal */}
      {confirmClear && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-2xl p-5 border border-[#E5E0D8] space-y-4">
            <div>
              <h3 className="font-display text-xl font-semibold text-[#1C1917]">
                Liberar mesa {table.label}
              </h3>
              <p className="text-sm text-[#57534E] mt-1 leading-relaxed">
                {items.length > 0
                  ? 'La mesa quedará libre y su comanda desaparecerá de la pantalla de cocina y barra.'
                  : 'La mesa volverá a aparecer como libre en el plano.'}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="flex-1 min-h-[46px] border border-[#E5E0D8] rounded-xl text-sm font-medium cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleClearTable}
                className="flex-1 min-h-[46px] bg-[#9F2B2B] hover:bg-[#832222] text-white rounded-xl text-sm font-semibold cursor-pointer"
              >
                Sí, liberar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
