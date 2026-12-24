import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { STUDIO_IMAGE_OPTIONS } from '../data/aliciaSeed';
import {
  deleteCategoryDoc,
  deleteProductDoc,
  makeSafeId,
  saveCategory,
  saveProduct,
  syncCatalogImagesToFirestore,
} from '../lib/tpvService';
import {
  formatMoney,
  type Category,
  type Product,
  type ProductExtra,
  type ProductStation,
  type ProductVariant,
} from '../types/tpv';

interface CatalogManagerProps {
  categories: Category[];
  products: Product[];
  currency: string;
  onNotify: (msg: string) => void;
}

export function CatalogManager({
  categories,
  products,
  currency,
  onNotify,
}: CatalogManagerProps) {
  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.order - b.order),
    [categories]
  );

  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [syncingPhotos, setSyncingPhotos] = useState(false);

  // Product modal
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [pName, setPName] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pPrice, setPPrice] = useState('0');
  const [pCatId, setPCatId] = useState('');
  const [pStation, setPStation] = useState<ProductStation>('barra');
  const [pTax, setPTax] = useState('10');
  const [pImg, setPImg] = useState(STUDIO_IMAGE_OPTIONS[0].url);
  const [pActive, setPActive] = useState(true);
  const [pVariants, setPVariants] = useState<ProductVariant[]>([]);
  const [pExtras, setPExtras] = useState<ProductExtra[]>([]);

  // Category modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [cName, setCName] = useState('');
  const [cImg, setCImg] = useState(STUDIO_IMAGE_OPTIONS[0].url);
  const [cColor, setCColor] = useState('#6B4423');
  const [cOrder, setCOrder] = useState('1');

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => (selectedCat === 'all' ? true : p.categoryId === selectedCat))
      .filter((p) =>
        q ? p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q) : true
      )
      .sort((a, b) => a.order - b.order);
  }, [products, selectedCat, search]);

  const openNewProduct = () => {
    setEditingProduct(null);
    setPName('');
    setPDesc('');
    setPPrice('2.00');
    setPCatId(selectedCat !== 'all' ? selectedCat : sortedCategories[0]?.id || '');
    setPStation('barra');
    setPTax('10');
    setPImg(
      sortedCategories.find((c) => c.id === selectedCat)?.imageUrl || STUDIO_IMAGE_OPTIONS[0].url
    );
    setPActive(true);
    setPVariants([]);
    setPExtras([]);
    setProdModalOpen(true);
  };

  const openEditProduct = (prod: Product) => {
    setEditingProduct(prod);
    setPName(prod.name);
    setPDesc(prod.description || '');
    setPPrice(String(prod.price));
    setPCatId(prod.categoryId);
    setPStation(prod.station);
    setPTax(String(prod.taxRate || 10));
    setPImg(prod.imageUrl || STUDIO_IMAGE_OPTIONS[0].url);
    setPActive(prod.active);
    setPVariants(prod.variants || []);
    setPExtras(prod.extras || []);
    setProdModalOpen(true);
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!pName.trim() || !pCatId) return;
    setSaving(true);
    try {
      await saveProduct({
        id: editingProduct ? editingProduct.id : makeSafeId('prod'),
        categoryId: pCatId,
        name: pName.trim(),
        description: pDesc.trim(),
        price: Number(pPrice.replace(',', '.')) || 0,
        variants: pVariants.filter((v) => v.label.trim()),
        extras: pExtras.filter((ex) => ex.label.trim()),
        imageUrl: pImg.trim(),
        station: pStation,
        active: pActive,
        taxRate: Number(pTax) || 10,
        order: editingProduct ? editingProduct.order : products.length + 1,
      });
      setProdModalOpen(false);
      onNotify(editingProduct ? 'Producto actualizado.' : 'Producto añadido a la carta.');
    } finally {
      setSaving(false);
    }
  };

  const openNewCategory = () => {
    setEditingCat(null);
    setCName('');
    setCImg(STUDIO_IMAGE_OPTIONS[0].url);
    setCColor('#6B4423');
    setCOrder(String(sortedCategories.length + 1));
    setCatModalOpen(true);
  };

  const openEditCategory = (cat: Category) => {
    setEditingCat(cat);
    setCName(cat.name);
    setCImg(cat.imageUrl || STUDIO_IMAGE_OPTIONS[0].url);
    setCColor(cat.color || '#6B4423');
    setCOrder(String(cat.order));
    setCatModalOpen(true);
  };

  const handleSaveCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) return;
    setSaving(true);
    try {
      await saveCategory({
        id: editingCat ? editingCat.id : makeSafeId('cat'),
        name: cName.trim(),
        order: Number(cOrder) || sortedCategories.length + 1,
        color: cColor,
        imageUrl: cImg.trim(),
        active: true,
      });
      setCatModalOpen(false);
      onNotify(editingCat ? 'Categoría actualizada.' : 'Categoría creada.');
    } finally {
      setSaving(false);
    }
  };

  const handleSyncPhotos = async () => {
    setSyncingPhotos(true);
    try {
      const updatedCount = await syncCatalogImagesToFirestore(categories, products, false);
      onNotify(
        updatedCount > 0
          ? `Fotos actualizadas (${updatedCount} elementos).`
          : 'Todas las fotos ya estaban actualizadas.'
      );
    } finally {
      setSyncingPhotos(false);
    }
  };

  const getCategoryName = (id: string) =>
    sortedCategories.find((c) => c.id === id)?.name || 'Sin categoría';

  return (
    <div className="flex flex-col h-full gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E0D8]">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#1C1917]">
            Carta y Productos
          </h2>
          <p className="text-xs text-[#78716C]">
            {sortedCategories.length} categorías · {products.length} productos sincronizados en Firebase
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncingPhotos}
            onClick={handleSyncPhotos}
            className="min-h-[40px] px-3.5 text-xs font-medium bg-white border border-[#E5E0D8] hover:bg-[#F3F0EA] disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingPhotos ? 'animate-spin' : ''}`} />
            {syncingPhotos ? 'Actualizando...' : 'Actualizar fotos'}
          </button>
          <button
            type="button"
            onClick={openNewCategory}
            className="min-h-[40px] px-3.5 text-xs font-medium bg-white border border-[#E5E0D8] hover:bg-[#F3F0EA] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Nueva categoría
          </button>
          <button
            type="button"
            onClick={openNewProduct}
            className="min-h-[40px] px-4 text-xs font-medium bg-[#9F2B2B] hover:bg-[#832222] text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Nuevo producto
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar producto..."
            className="w-full h-10 pl-9 pr-3 bg-white border border-[#E5E0D8] rounded-lg text-sm focus:outline-none focus:border-[#1C1917]"
          />
        </div>
        <select
          value={selectedCat}
          onChange={(e) => setSelectedCat(e.target.value)}
          className="h-10 px-3 bg-white border border-[#E5E0D8] rounded-lg text-sm min-w-[200px]"
        >
          <option value="all">Todas las categorías ({products.length})</option>
          {sortedCategories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({products.filter((p) => p.categoryId === c.id).length})
            </option>
          ))}
        </select>
      </div>

      {/* Categories horizontal strip with quick edit */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {sortedCategories.map((cat) => (
          <div
            key={cat.id}
            className="inline-flex items-center bg-white border border-[#E5E0D8] rounded-lg overflow-hidden shrink-0"
          >
            <button
              type="button"
              onClick={() => setSelectedCat(selectedCat === cat.id ? 'all' : cat.id)}
              className={`px-3 py-1.5 text-xs font-medium cursor-pointer ${
                selectedCat === cat.id ? 'bg-[#1C1917] text-white' : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {cat.name}
            </button>
            <button
              type="button"
              onClick={() => openEditCategory(cat)}
              className="px-2 py-1.5 text-[#78716C] hover:text-[#1C1917] border-l border-[#E5E0D8] cursor-pointer"
              title={`Editar ${cat.name}`}
            >
              <Pencil className="w-3 h-3" />
            </button>
          </div>
        ))}
      </div>

      {/* Product Table */}
      <div className="flex-1 overflow-auto pos-scroll bg-white border border-[#E5E0D8] rounded-xl">
        <table className="w-full text-left text-sm border-collapse min-w-[680px]">
          <thead>
            <tr className="border-b border-[#E5E0D8] bg-[#FAF9F6] text-xs font-medium text-[#57534E]">
              <th className="py-2.5 px-4">Producto</th>
              <th className="py-2.5 px-3">Categoría</th>
              <th className="py-2.5 px-3">Estación</th>
              <th className="py-2.5 px-3 text-right">Precio</th>
              <th className="py-2.5 px-3 text-center">Estado</th>
              <th className="py-2.5 px-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F0EA]">
            {filteredProducts.map((prod) => (
              <tr key={prod.id} className="hover:bg-[#FAF9F6]/70">
                <td className="py-2.5 px-4">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-9 rounded-md overflow-hidden bg-[#F3F0EA] shrink-0">
                      {prod.imageUrl && (
                        <img
                          src={prod.imageUrl}
                          alt={prod.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-medium text-[#1C1917] truncate">{prod.name}</div>
                      {prod.description && (
                        <div className="text-[11px] text-[#78716C] truncate max-w-[260px]">
                          {prod.description}
                        </div>
                      )}
                    </div>
                  </div>
                </td>
                <td className="py-2.5 px-3 text-xs text-[#57534E]">
                  {getCategoryName(prod.categoryId)}
                </td>
                <td className="py-2.5 px-3 text-xs text-[#57534E] capitalize">
                  {prod.station}
                </td>
                <td className="py-2.5 px-3 text-right font-mono-tabular font-medium text-[#1C1917]">
                  {formatMoney(prod.price, currency)}
                </td>
                <td className="py-2.5 px-3 text-center text-xs">
                  <span className={prod.active ? 'text-[#2F6F4E]' : 'text-[#9F2B2B]'}>
                    {prod.active ? 'Visible' : 'Oculto'}
                  </span>
                </td>
                <td className="py-2.5 px-4 text-right">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditProduct(prod)}
                      className="p-2 text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3F0EA] rounded-lg cursor-pointer"
                      aria-label={`Editar ${prod.name}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteProductDoc(prod.id);
                        onNotify(`"${prod.name}" eliminado.`);
                      }}
                      className="p-2 text-[#9F2B2B] hover:bg-[#9F2B2B]/10 rounded-lg cursor-pointer"
                      aria-label={`Eliminar ${prod.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Product Modal */}
      {prodModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProduct}
            className="bg-white w-full max-w-lg rounded-2xl border border-[#E5E0D8] p-6 max-h-[90vh] overflow-y-auto space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold">
                {editingProduct ? 'Editar producto' : 'Nuevo producto'}
              </h3>
              <button
                type="button"
                onClick={() => setProdModalOpen(false)}
                className="p-1 text-[#78716C] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block text-[#57534E] mb-1">Nombre del producto</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[#57534E] mb-1">Descripción / ingredientes</label>
                <input
                  type="text"
                  maxLength={300}
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-[#57534E] mb-1">Categoría</label>
                <select
                  value={pCatId}
                  onChange={(e) => setPCatId(e.target.value)}
                  className="w-full h-10 px-2.5 border border-[#E5E0D8] rounded-lg bg-white text-sm"
                >
                  {sortedCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[#57534E] mb-1">Precio base ({currency})</label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  required
                  value={pPrice}
                  onChange={(e) => setPPrice(e.target.value)}
                  className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg font-mono-tabular text-sm"
                />
              </div>
              <div>
                <label className="block text-[#57534E] mb-1">Estación</label>
                <select
                  value={pStation}
                  onChange={(e) => setPStation(e.target.value as ProductStation)}
                  className="w-full h-10 px-2.5 border border-[#E5E0D8] rounded-lg bg-white text-sm"
                >
                  <option value="barra">Barra</option>
                  <option value="cocina">Cocina</option>
                </select>
              </div>
              <div>
                <label className="block text-[#57534E] mb-1">IVA %</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={pTax}
                  onChange={(e) => setPTax(e.target.value)}
                  className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg font-mono-tabular text-sm"
                />
              </div>
            </div>

            {/* Studio photo picker */}
            <div className="text-xs">
              <label className="block text-[#57534E] mb-1.5">Foto del producto</label>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 mb-2 max-h-52 overflow-y-auto pr-1">
                {STUDIO_IMAGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPImg(opt.url)}
                    className={`rounded-lg overflow-hidden border-2 cursor-pointer text-left bg-[#FAF9F6] ${
                      pImg === opt.url ? 'border-[#9F2B2B]' : 'border-[#E5E0D8]/60 hover:border-[#78716C]'
                    }`}
                    title={opt.label}
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden">
                      <img src={opt.url} alt={opt.label} className="w-full h-full object-cover" />
                    </div>
                    <div className="px-1 py-0.5 text-[9px] leading-tight text-[#57534E] truncate">
                      {opt.label}
                    </div>
                  </button>
                ))}
              </div>
              <input
                type="text"
                maxLength={600}
                value={pImg}
                onChange={(e) => setPImg(e.target.value)}
                placeholder="O pega una URL de imagen (https://...)"
                className="w-full h-9 px-3 border border-[#E5E0D8] rounded-lg text-xs"
              />
            </div>

            {/* Variants */}
            <div className="text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[#57534E] font-medium">Variantes (opcional, ej. Pitufo/Mollete)</span>
                <button
                  type="button"
                  onClick={() =>
                    setPVariants((prev) => [...prev, { label: '', price: Number(pPrice) || 0 }])
                  }
                  className="text-[#9F2B2B] font-medium cursor-pointer"
                >
                  + Añadir variante
                </button>
              </div>
              {pVariants.map((v, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Nombre"
                    value={v.label}
                    onChange={(e) =>
                      setPVariants((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x))
                      )
                    }
                    className="flex-1 h-9 px-2.5 border border-[#E5E0D8] rounded-lg"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={v.price}
                    onChange={(e) =>
                      setPVariants((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, price: Number(e.target.value) || 0 } : x
                        )
                      )
                    }
                    className="w-24 h-9 px-2 border border-[#E5E0D8] rounded-lg font-mono-tabular"
                  />
                  <button
                    type="button"
                    onClick={() => setPVariants((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 text-[#9F2B2B] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {/* Extras */}
            <div className="text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[#57534E] font-medium">Suplementos (opcional)</span>
                <button
                  type="button"
                  onClick={() => setPExtras((prev) => [...prev, { label: '', price: 0.4 }])}
                  className="text-[#9F2B2B] font-medium cursor-pointer"
                >
                  + Añadir extra
                </button>
              </div>
              {pExtras.map((ex, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Ej. Leche de avena"
                    value={ex.label}
                    onChange={(e) =>
                      setPExtras((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x))
                      )
                    }
                    className="flex-1 h-9 px-2.5 border border-[#E5E0D8] rounded-lg"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={ex.price}
                    onChange={(e) =>
                      setPExtras((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, price: Number(e.target.value) || 0 } : x
                        )
                      )
                    }
                    className="w-24 h-9 px-2 border border-[#E5E0D8] rounded-lg font-mono-tabular"
                  />
                  <button
                    type="button"
                    onClick={() => setPExtras((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 text-[#9F2B2B] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <label className="flex items-center gap-2 text-xs text-[#1C1917] cursor-pointer">
              <input
                type="checkbox"
                checked={pActive}
                onChange={(e) => setPActive(e.target.checked)}
              />
              Visible en el TPV para los camareros
            </label>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setProdModalOpen(false)}
                className="flex-1 min-h-[44px] border border-[#E5E0D8] rounded-lg text-sm cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 min-h-[44px] bg-[#1C1917] text-white rounded-lg text-sm font-medium cursor-pointer"
              >
                {saving ? 'Guardando...' : 'Guardar producto'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Category Modal */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveCategory}
            className="bg-white w-full max-w-md rounded-2xl border border-[#E5E0D8] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold">
                {editingCat ? 'Editar categoría' : 'Nueva categoría'}
              </h3>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="p-1 text-[#78716C] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#57534E] mb-1">Nombre</label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#57534E] mb-1">Orden</label>
                  <input
                    type="number"
                    min={1}
                    value={cOrder}
                    onChange={(e) => setCOrder(e.target.value)}
                    className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg font-mono-tabular text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[#57534E] mb-1">Color</label>
                  <input
                    type="color"
                    value={cColor}
                    onChange={(e) => setCColor(e.target.value)}
                    className="w-full h-10 p-1 border border-[#E5E0D8] rounded-lg bg-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[#57534E] mb-1.5">Imagen por defecto</label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 max-h-48 overflow-y-auto pr-1">
                  {STUDIO_IMAGE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCImg(opt.url)}
                      className={`rounded-lg overflow-hidden border-2 cursor-pointer text-left bg-[#FAF9F6] ${
                        cImg === opt.url ? 'border-[#9F2B2B]' : 'border-[#E5E0D8]/60 hover:border-[#78716C]'
                      }`}
                      title={opt.label}
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden">
                        <img src={opt.url} alt={opt.label} className="w-full h-full object-cover" />
                      </div>
                      <div className="px-1 py-0.5 text-[9px] leading-tight text-[#57534E] truncate">
                        {opt.label}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              {editingCat && products.filter((p) => p.categoryId === editingCat.id).length === 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    await deleteCategoryDoc(editingCat.id);
                    setCatModalOpen(false);
                    onNotify('Categoría eliminada.');
                  }}
                  className="px-3 min-h-[42px] border border-[#9F2B2B]/30 text-[#9F2B2B] rounded-lg text-xs cursor-pointer"
                >
                  Eliminar
                </button>
              )}
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="flex-1 min-h-[42px] border border-[#E5E0D8] rounded-lg text-sm cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 min-h-[42px] bg-[#1C1917] text-white rounded-lg text-sm font-medium cursor-pointer"
              >
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
