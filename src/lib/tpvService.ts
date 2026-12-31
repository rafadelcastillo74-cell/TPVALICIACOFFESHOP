import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  limit,
} from 'firebase/firestore';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_FLOORPLAN_CONFIG,
  DEFAULT_PRINTER_CONFIG,
  DEFAULT_PRODUCTS,
  DEFAULT_TABLES,
  DEFAULT_VENUE_CONFIG,
  LEGACY_COMBINED_IMAGES,
} from '../data/aliciaSeed';
import { sanitizeImageUrlForFirestore } from './imageUpload';
import type {
  AuthorizedEmailRecord,
  BarTable,
  Category,
  FloorplanConfig,
  Order,
  OrderItem,
  PaymentMethod,
  PrinterConfig,
  Product,
  StaffMemberPrivate,
  StaffMemberPublic,
  StaffRole,
  TicketRecord,
  VenueConfig,
} from '../types/tpv';
import { db, handleFirestoreError, OperationType } from './firebase';

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function clampStr(val: string, maxLen: number): string {
  return String(val || '').trim().slice(0, maxLen);
}

export function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

export async function initializeVenueAndAdmin(params: {
  adminName: string;
  adminUsername: string;
  adminPasscode: string;
  ownerUid: string;
  ownerEmail: string;
}): Promise<StaffMemberPublic> {
  const adminId = 'staff_alejandro';
  const safeName = clampStr(params.adminName || 'Alejandro', 60);
  const safeUser = clampStr(params.adminUsername || 'Alejandro', 40);
  const safePass = clampStr(params.adminPasscode, 40);

  if (!safePass) {
    throw new Error('Debes indicar una contraseña para el usuario principal.');
  }

  try {
    // Batch 1: Configs, Admin marker, Staff, Tables
    const batch1 = writeBatch(db);
    batch1.set(doc(db, 'admins', params.ownerUid), {
      uid: params.ownerUid,
      email: clampStr(params.ownerEmail.toLowerCase(), 120),
      createdAt: serverTimestamp(),
    });
    batch1.set(doc(db, 'config', 'venue'), {
      ...DEFAULT_VENUE_CONFIG,
      email: clampStr(params.ownerEmail.toLowerCase(), 120),
      initialized: true,
      updatedAt: serverTimestamp(),
    });
    batch1.set(doc(db, 'config', 'printer'), {
      ...DEFAULT_PRINTER_CONFIG,
      updatedAt: serverTimestamp(),
    });
    batch1.set(doc(db, 'config', 'floorplan'), {
      ...DEFAULT_FLOORPLAN_CONFIG,
      updatedAt: serverTimestamp(),
    });
    batch1.set(doc(db, 'config', 'counters'), {
      nextTicketNumber: 1001,
      updatedAt: serverTimestamp(),
    });
    batch1.set(doc(db, 'staff', adminId), {
      id: adminId,
      displayName: safeName,
      username: safeUser,
      role: 'admin',
      passcode: safePass,
      active: true,
      avatarColor: '#9F2B2B',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch1.set(doc(db, 'staffPublic', adminId), {
      id: adminId,
      displayName: safeName,
      username: safeUser,
      role: 'admin',
      active: true,
      avatarColor: '#9F2B2B',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    for (const table of DEFAULT_TABLES) {
      batch1.set(doc(db, 'tables', table.id), {
        ...table,
        updatedAt: serverTimestamp(),
      });
    }
    for (const cat of DEFAULT_CATEGORIES) {
      batch1.set(doc(db, 'categories', cat.id), {
        ...cat,
        updatedAt: serverTimestamp(),
      });
    }
    await batch1.commit();

    // Batch 2: Full Alicia Coffeeshop product catalog (~100 items split into safe 50-op batches)
    const chunkSize = 45;
    for (let i = 0; i < DEFAULT_PRODUCTS.length; i += chunkSize) {
      const batch = writeBatch(db);
      const chunk = DEFAULT_PRODUCTS.slice(i, i + chunkSize);
      for (const prod of chunk) {
        batch.set(doc(db, 'products', prod.id), {
          ...prod,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    return {
      id: adminId,
      displayName: safeName,
      username: safeUser,
      role: 'admin',
      active: true,
      avatarColor: '#9F2B2B',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'initializeVenueAndAdmin');
  }
}

export async function resetFloorplanToDefault(existingTables: BarTable[]): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'config', 'floorplan'), {
      ...DEFAULT_FLOORPLAN_CONFIG,
      updatedAt: serverTimestamp(),
    });
    const busyIds = new Set(existingTables.filter((t) => t.status !== 'free').map((t) => t.id));
    for (const t of DEFAULT_TABLES) {
      if (!busyIds.has(t.id)) {
        batch.set(doc(db, 'tables', t.id), {
          ...t,
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'floorplan/reset');
  }
}

export async function saveFloorplanConfig(config: FloorplanConfig): Promise<void> {
  try {
    await setDoc(doc(db, 'config', 'floorplan'), {
      canvasWidth: config.canvasWidth,
      canvasHeight: config.canvasHeight,
      showGrid: config.showGrid,
      gridSize: config.gridSize,
      elements: config.elements.slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'config/floorplan');
  }
}

export async function saveTable(table: BarTable): Promise<void> {
  try {
    await setDoc(doc(db, 'tables', table.id), {
      id: table.id,
      label: clampStr(table.label, 24),
      zone: table.zone,
      shape: table.shape,
      seats: Math.max(1, Math.min(30, Math.round(table.seats))),
      x: Math.max(0, Math.min(3000, Math.round(table.x))),
      y: Math.max(0, Math.min(3000, Math.round(table.y))),
      width: Math.max(30, Math.min(600, Math.round(table.width))),
      height: Math.max(30, Math.min(600, Math.round(table.height))),
      rotation: Math.max(-360, Math.min(360, Math.round(table.rotation))),
      status: table.status,
      currentOrderId: clampStr(table.currentOrderId, 128),
      currentTotal: round2(Math.max(0, table.currentTotal)),
      currentItemCount: Math.max(0, Math.round(table.currentItemCount)),
      currentGuests: Math.max(0, Math.round(table.currentGuests)),
      waiterName: clampStr(table.waiterName, 60),
      openedAt: clampStr(table.openedAt, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tables/${table.id}`);
  }
}

export async function deleteTableDoc(tableId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'tables', tableId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `tables/${tableId}`);
  }
}

export async function saveCategory(cat: Category): Promise<void> {
  try {
    await setDoc(doc(db, 'categories', cat.id), {
      id: cat.id,
      name: clampStr(cat.name, 60),
      order: Math.max(0, Math.min(1000, cat.order)),
      color: clampStr(cat.color || '#6B4423', 20),
      imageUrl: sanitizeImageUrlForFirestore(cat.imageUrl),
      active: Boolean(cat.active),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `categories/${cat.id}`);
  }
}

export async function deleteCategoryDoc(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${categoryId}`);
  }
}

export async function saveProduct(prod: Product): Promise<void> {
  try {
    await setDoc(doc(db, 'products', prod.id), {
      id: prod.id,
      categoryId: clampStr(prod.categoryId, 128),
      name: clampStr(prod.name, 100),
      description: clampStr(prod.description, 300),
      price: round2(Math.max(0, Math.min(5000, prod.price))),
      variants: (prod.variants || []).slice(0, 10).map((v) => ({
        label: clampStr(v.label, 40),
        price: round2(Math.max(0, v.price)),
      })),
      extras: (prod.extras || []).slice(0, 10).map((e) => ({
        label: clampStr(e.label, 40),
        price: round2(Math.max(0, e.price)),
      })),
      imageUrl: sanitizeImageUrlForFirestore(prod.imageUrl),
      station: prod.station,
      active: Boolean(prod.active),
      taxRate: Math.max(0, Math.min(50, prod.taxRate)),
      order: Math.max(0, Math.min(5000, prod.order)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${prod.id}`);
  }
}

export async function deleteProductDoc(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

export async function syncCatalogImagesToFirestore(
  existingCategories: Category[],
  existingProducts: Product[],
  onlyLegacy = false
): Promise<number> {
  const defaultCatImgs = new Map(DEFAULT_CATEGORIES.map((c) => [c.id, c.imageUrl]));
  const defaultProdImgs = new Map(DEFAULT_PRODUCTS.map((p) => [p.id, p.imageUrl]));

  const needsUpdate = (currentUrl: string | undefined, targetUrl: string | undefined): boolean => {
    if (!targetUrl) return false;
    const cur = currentUrl || '';
    if (cur === targetUrl) return false;
    if (!onlyLegacy) return true;
    return (
      LEGACY_COMBINED_IMAGES.some((legacy) => cur.includes(legacy)) ||
      cur.startsWith('/src/assets/images/')
    );
  };

  const ops: Array<{ collectionName: 'categories' | 'products'; id: string; imageUrl: string }> = [];

  for (const cat of existingCategories) {
    const targetUrl = defaultCatImgs.get(cat.id);
    if (targetUrl && needsUpdate(cat.imageUrl, targetUrl)) {
      ops.push({ collectionName: 'categories', id: cat.id, imageUrl: targetUrl });
    }
  }

  for (const prod of existingProducts) {
    const targetUrl = defaultProdImgs.get(prod.id);
    if (targetUrl && needsUpdate(prod.imageUrl, targetUrl)) {
      ops.push({ collectionName: 'products', id: prod.id, imageUrl: targetUrl });
    }
  }

  if (ops.length === 0) return 0;

  try {
    const chunkSize = 45;
    for (let i = 0; i < ops.length; i += chunkSize) {
      const batch = writeBatch(db);
      const chunk = ops.slice(i, i + chunkSize);
      for (const op of chunk) {
        batch.update(doc(db, op.collectionName, op.id), {
          imageUrl: op.imageUrl,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
    return ops.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'catalog/images');
  }
}

export async function saveStaffMember(params: {
  id?: string;
  displayName: string;
  username: string;
  role: StaffRole;
  passcode: string;
  active: boolean;
  avatarColor: string;
  isNew: boolean;
}): Promise<void> {
  const staffId = params.id || makeSafeId('staff');
  try {
    const batch = writeBatch(db);
    const base = {
      id: staffId,
      displayName: clampStr(params.displayName, 60),
      username: clampStr(params.username, 40),
      role: params.role,
      active: Boolean(params.active),
      avatarColor: clampStr(params.avatarColor || '#57534E', 20),
      updatedAt: serverTimestamp(),
    };
    if (params.isNew) {
      batch.set(doc(db, 'staff', staffId), {
        ...base,
        passcode: clampStr(params.passcode, 40),
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'staffPublic', staffId), {
        ...base,
        createdAt: serverTimestamp(),
      });
    } else {
      batch.update(doc(db, 'staff', staffId), {
        ...base,
        passcode: clampStr(params.passcode, 40),
      });
      batch.update(doc(db, 'staffPublic', staffId), base);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `staff/${staffId}`);
  }
}

export async function deleteStaffMember(staffId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'staff', staffId));
    batch.delete(doc(db, 'staffPublic', staffId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `staff/${staffId}`);
  }
}

export async function addAuthorizedEmail(
  email: string,
  label: string,
  addedByUid: string,
  role: 'admin' | 'staff' = 'staff'
): Promise<void> {
  const cleanEmail = clampStr(email.toLowerCase(), 120);
  try {
    await setDoc(doc(db, 'authorizedEmails', cleanEmail), {
      email: cleanEmail,
      label: clampStr(label || cleanEmail.split('@')[0] || cleanEmail, 80),
      role,
      addedBy: addedByUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `authorizedEmails/${cleanEmail}`);
  }
}

export async function updateAuthorizedEmail(
  email: string,
  patch: { label: string; role: 'admin' | 'staff' },
  addedByUid: string
): Promise<void> {
  const cleanEmail = clampStr(email.toLowerCase(), 120);
  try {
    await updateDoc(doc(db, 'authorizedEmails', cleanEmail), {
      label: clampStr(patch.label || cleanEmail.split('@')[0] || cleanEmail, 80),
      role: patch.role,
      addedBy: addedByUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `authorizedEmails/${cleanEmail}`);
  }
}

export async function removeAuthorizedEmail(email: string): Promise<void> {
  const cleanEmail = clampStr(email.toLowerCase(), 120);
  try {
    await deleteDoc(doc(db, 'authorizedEmails', cleanEmail));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `authorizedEmails/${cleanEmail}`);
  }
}

export async function saveVenueConfig(config: VenueConfig): Promise<void> {
  try {
    await setDoc(doc(db, 'config', 'venue'), {
      businessName: clampStr(config.businessName, 80),
      subtitle: clampStr(config.subtitle, 80),
      address: clampStr(config.address, 160),
      phone: clampStr(config.phone, 40),
      cif: clampStr(config.cif, 30),
      email: clampStr(config.email, 120),
      wifiName: clampStr(config.wifiName, 60),
      wifiPass: clampStr(config.wifiPass, 60),
      defaultTaxRate: Math.max(0, Math.min(50, config.defaultTaxRate)),
      currency: clampStr(config.currency || '€', 6),
      initialized: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'config/venue');
  }
}

export async function savePrinterConfig(config: PrinterConfig): Promise<void> {
  try {
    await setDoc(doc(db, 'config', 'printer'), {
      connectionMode: config.connectionMode,
      paperWidth: config.paperWidth,
      fontSize: config.fontSize,
      lineSpacing: Math.max(1, Math.min(2.5, config.lineSpacing)),
      showLogo: Boolean(config.showLogo),
      logoText: clampStr(config.logoText, 40),
      headerLines: (config.headerLines || []).slice(0, 8).map((l) => clampStr(l, 80)),
      footerLines: (config.footerLines || []).slice(0, 8).map((l) => clampStr(l, 80)),
      showTable: Boolean(config.showTable),
      showWaiter: Boolean(config.showWaiter),
      showDate: Boolean(config.showDate),
      showTicketNumber: Boolean(config.showTicketNumber),
      showTaxBreakdown: Boolean(config.showTaxBreakdown),
      showCif: Boolean(config.showCif),
      showWifi: Boolean(config.showWifi),
      showQr: Boolean(config.showQr),
      qrUrl: clampStr(config.qrUrl, 200),
      qrLabel: clampStr(config.qrLabel, 60),
      autoCut: Boolean(config.autoCut),
      openCashDrawer: Boolean(config.openCashDrawer),
      copies: Math.max(1, Math.min(5, Math.round(config.copies))),
      kitchenHeader: clampStr(config.kitchenHeader || 'COMANDA', 60),
      customNote: clampStr(config.customNote, 200),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'config/printer');
  }
}

export async function openOrderForTable(
  table: BarTable,
  waiter: StaffMemberPublic,
  guests = 2
): Promise<string> {
  const orderId = makeSafeId('ord');
  const nowIso = new Date().toISOString();
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderId), {
      id: orderId,
      ticketNumber: 0,
      tableId: table.id,
      tableLabel: table.label,
      zone: table.zone,
      status: 'open',
      waiterId: waiter.id,
      waiterName: waiter.displayName,
      guests: Math.max(1, Math.min(50, guests)),
      subtotal: 0,
      discountPercent: 0,
      discountAmount: 0,
      taxAmount: 0,
      total: 0,
      itemCount: 0,
      paymentMethod: '',
      cashAmount: 0,
      cardAmount: 0,
      cashReceived: 0,
      changeDue: 0,
      notes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'tables', table.id), {
      status: 'occupied',
      currentOrderId: orderId,
      currentTotal: 0,
      currentItemCount: 0,
      currentGuests: Math.max(1, Math.min(50, guests)),
      waiterName: waiter.displayName,
      openedAt: nowIso,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return orderId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }
}

export function calculateTotals(
  items: OrderItem[],
  discountPercent = 0,
  defaultTaxRate = 10
) {
  let subtotal = 0;
  let itemCount = 0;
  let taxAmount = 0;
  for (const item of items) {
    const line = item.unitPrice * item.quantity;
    subtotal += line;
    itemCount += item.quantity;
  }
  const safePct = Math.max(0, Math.min(100, discountPercent));
  const discountAmount = round2(subtotal * (safePct / 100));
  const total = round2(Math.max(0, subtotal - discountAmount));
  // Tax is included in Spanish hospitality prices (IVA incluido)
  const effectiveTax = defaultTaxRate || 10;
  taxAmount = round2(total - total / (1 + effectiveTax / 100));
  return {
    subtotal: round2(subtotal),
    discountPercent: safePct,
    discountAmount,
    taxAmount,
    total,
    itemCount,
  };
}

export async function syncOrderAndTableTotals(
  orderId: string,
  tableId: string,
  items: OrderItem[],
  discountPercent: number,
  defaultTaxRate: number,
  status?: Order['status']
): Promise<void> {
  const totals = calculateTotals(items, discountPercent, defaultTaxRate);
  try {
    const batch = writeBatch(db);
    const orderUpdate: Record<string, unknown> = {
      subtotal: totals.subtotal,
      discountPercent: totals.discountPercent,
      discountAmount: totals.discountAmount,
      taxAmount: totals.taxAmount,
      total: totals.total,
      itemCount: totals.itemCount,
      updatedAt: serverTimestamp(),
    };
    if (status) orderUpdate.status = status;
    batch.update(doc(db, 'orders', orderId), orderUpdate);

    const tableUpdate: Record<string, unknown> = {
      currentTotal: totals.total,
      currentItemCount: totals.itemCount,
      updatedAt: serverTimestamp(),
    };
    if (status === 'bill_requested') tableUpdate.status = 'bill_requested';
    if (status === 'open') tableUpdate.status = 'occupied';
    batch.update(doc(db, 'tables', tableId), tableUpdate);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function addOrIncrementOrderItem(params: {
  orderId: string;
  tableId: string;
  existingItems: OrderItem[];
  product: Product;
  variantLabel: string;
  extrasLabel: string;
  unitPrice: number;
  notes: string;
  discountPercent: number;
  defaultTaxRate: number;
}): Promise<void> {
  const cleanVariant = clampStr(params.variantLabel, 60);
  const cleanExtras = clampStr(params.extrasLabel, 160);
  const cleanNotes = clampStr(params.notes, 200);

  const match = params.existingItems.find(
    (it) =>
      it.productId === params.product.id &&
      it.variantLabel === cleanVariant &&
      it.extrasLabel === cleanExtras &&
      it.notes === cleanNotes &&
      !it.sent
  );

  try {
    if (match) {
      const nextQty = Math.min(200, match.quantity + 1);
      await updateDoc(doc(db, 'orders', params.orderId, 'items', match.id), {
        quantity: nextQty,
        updatedAt: serverTimestamp(),
      });
      const updated = params.existingItems.map((it) =>
        it.id === match.id ? { ...it, quantity: nextQty } : it
      );
      await syncOrderAndTableTotals(
        params.orderId,
        params.tableId,
        updated,
        params.discountPercent,
        params.defaultTaxRate
      );
    } else {
      const itemId = makeSafeId('it');
      const newItem: OrderItem = {
        id: itemId,
        productId: params.product.id,
        name: clampStr(params.product.name, 120),
        variantLabel: cleanVariant,
        extrasLabel: cleanExtras,
        unitPrice: round2(params.unitPrice),
        quantity: 1,
        taxRate: params.product.taxRate || params.defaultTaxRate,
        station: params.product.station,
        notes: cleanNotes,
        sent: false,
        ready: false,
      };
      await setDoc(doc(db, 'orders', params.orderId, 'items', itemId), {
        ...newItem,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await syncOrderAndTableTotals(
        params.orderId,
        params.tableId,
        [...params.existingItems, newItem],
        params.discountPercent,
        params.defaultTaxRate
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${params.orderId}/items`);
  }
}

export async function updateOrderItemQuantity(params: {
  orderId: string;
  tableId: string;
  item: OrderItem;
  delta: number;
  existingItems: OrderItem[];
  discountPercent: number;
  defaultTaxRate: number;
}): Promise<void> {
  const nextQty = params.item.quantity + params.delta;
  try {
    if (nextQty <= 0) {
      await deleteDoc(doc(db, 'orders', params.orderId, 'items', params.item.id));
      const updated = params.existingItems.filter((it) => it.id !== params.item.id);
      await syncOrderAndTableTotals(
        params.orderId,
        params.tableId,
        updated,
        params.discountPercent,
        params.defaultTaxRate
      );
    } else {
      await updateDoc(doc(db, 'orders', params.orderId, 'items', params.item.id), {
        quantity: Math.min(200, nextQty),
        updatedAt: serverTimestamp(),
      });
      const updated = params.existingItems.map((it) =>
        it.id === params.item.id ? { ...it, quantity: Math.min(200, nextQty) } : it
      );
      await syncOrderAndTableTotals(
        params.orderId,
        params.tableId,
        updated,
        params.discountPercent,
        params.defaultTaxRate
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${params.orderId}/items/${params.item.id}`);
  }
}

export async function updateOrderItemNotes(
  orderId: string,
  itemId: string,
  notes: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId, 'items', itemId), {
      notes: clampStr(notes, 200),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}/items/${itemId}`);
  }
}

export async function markItemsSent(orderId: string, items: OrderItem[]): Promise<void> {
  const unsent = items.filter((it) => !it.sent);
  if (unsent.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const it of unsent) {
      batch.update(doc(db, 'orders', orderId, 'items', it.id), {
        sent: true,
        ready: false,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}/items`);
  }
}

export async function toggleOrderItemReady(
  orderId: string,
  itemId: string,
  ready: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId, 'items', itemId), {
      ready,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}/items/${itemId}`);
  }
}

export async function markOrderItemsReady(
  orderId: string,
  items: OrderItem[],
  ready: boolean
): Promise<void> {
  const targets = items.filter((it) => it.sent && Boolean(it.ready) !== ready);
  if (targets.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const it of targets) {
      batch.update(doc(db, 'orders', orderId, 'items', it.id), {
        ready,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}/items`);
  }
}

export async function moveOrderToTable(
  order: Order,
  sourceTable: BarTable,
  targetTable: BarTable
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      tableId: targetTable.id,
      tableLabel: targetTable.label,
      zone: targetTable.zone,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'tables', targetTable.id), {
      status: order.status === 'bill_requested' ? 'bill_requested' : 'occupied',
      currentOrderId: order.id,
      currentTotal: order.total,
      currentItemCount: order.itemCount,
      currentGuests: order.guests,
      waiterName: order.waiterName,
      openedAt: sourceTable.openedAt || new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'tables', sourceTable.id), {
      status: 'free',
      currentOrderId: '',
      currentTotal: 0,
      currentItemCount: 0,
      currentGuests: 0,
      waiterName: '',
      openedAt: '',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${order.id}/move`);
  }
}

export async function closeOrderWithoutCharge(orderId: string, tableId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', orderId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'tables', tableId), {
      status: 'free',
      currentOrderId: '',
      currentTotal: 0,
      currentItemCount: 0,
      currentGuests: 0,
      waiterName: '',
      openedAt: '',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}/cancel`);
  }
}

export async function chargeAndCloseOrder(params: {
  order: Order;
  table: BarTable;
  items: OrderItem[];
  paymentMethod: PaymentMethod;
  cashAmount: number;
  cardAmount: number;
  cashReceived: number;
  changeDue: number;
  discountPercent: number;
  defaultTaxRate: number;
}): Promise<TicketRecord> {
  const totals = calculateTotals(params.items, params.discountPercent, params.defaultTaxRate);
  const ticketId = makeSafeId('tkt');
  const dateKey = getTodayDateKey();

  try {
    let assignedTicketNumber = 1001;
    await runTransaction(db, async (tx) => {
      const counterRef = doc(db, 'config', 'counters');
      const counterSnap = await tx.get(counterRef);
      const current = counterSnap.exists()
        ? Number(counterSnap.data().nextTicketNumber || 1001)
        : 1001;
      assignedTicketNumber = current;

      tx.update(counterRef, {
        nextTicketNumber: current + 1,
        updatedAt: serverTimestamp(),
      });

      tx.update(doc(db, 'orders', params.order.id), {
        ticketNumber: assignedTicketNumber,
        status: 'paid',
        subtotal: totals.subtotal,
        discountPercent: totals.discountPercent,
        discountAmount: totals.discountAmount,
        taxAmount: totals.taxAmount,
        total: totals.total,
        itemCount: totals.itemCount,
        paymentMethod: params.paymentMethod,
        cashAmount: round2(params.cashAmount),
        cardAmount: round2(params.cardAmount),
        cashReceived: round2(params.cashReceived),
        changeDue: round2(params.changeDue),
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'tickets', ticketId), {
        id: ticketId,
        ticketNumber: assignedTicketNumber,
        orderId: params.order.id,
        tableLabel: params.table.label,
        zone: params.table.zone,
        waiterName: params.order.waiterName,
        paymentMethod: params.paymentMethod,
        cashAmount: round2(params.cashAmount),
        cardAmount: round2(params.cardAmount),
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount,
        taxAmount: totals.taxAmount,
        total: totals.total,
        cashReceived: round2(params.cashReceived),
        changeDue: round2(params.changeDue),
        itemCount: totals.itemCount,
        status: 'paid',
        closedDateKey: dateKey,
        createdAt: serverTimestamp(),
      });

      tx.update(doc(db, 'tables', params.table.id), {
        status: 'free',
        currentOrderId: '',
        currentTotal: 0,
        currentItemCount: 0,
        currentGuests: 0,
        waiterName: '',
        openedAt: '',
        updatedAt: serverTimestamp(),
      });
    });

    return {
      id: ticketId,
      ticketNumber: assignedTicketNumber,
      orderId: params.order.id,
      tableLabel: params.table.label,
      zone: params.table.zone,
      waiterName: params.order.waiterName,
      paymentMethod: params.paymentMethod,
      cashAmount: round2(params.cashAmount),
      cardAmount: round2(params.cardAmount),
      subtotal: totals.subtotal,
      discountAmount: totals.discountAmount,
      taxAmount: totals.taxAmount,
      total: totals.total,
      cashReceived: round2(params.cashReceived),
      changeDue: round2(params.changeDue),
      itemCount: totals.itemCount,
      status: 'paid',
      closedDateKey: dateKey,
      createdAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${params.order.id}/charge`);
  }
}

export async function fetchOrderItemsOnce(orderId: string): Promise<OrderItem[]> {
  try {
    const q = query(collection(db, 'orders', orderId, 'items'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as OrderItem);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `orders/${orderId}/items`);
  }
}

export async function refundTicket(ticketId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'tickets', ticketId), {
      status: 'refunded',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tickets/${ticketId}`);
  }
}

export async function fetchTicketsByDate(dateKey?: string): Promise<TicketRecord[]> {
  try {
    const q = dateKey
      ? query(collection(db, 'tickets'), where('closedDateKey', '==', dateKey), limit(250))
      : query(collection(db, 'tickets'), limit(250));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as TicketRecord)
      .sort((a, b) => b.ticketNumber - a.ticketNumber);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'tickets');
  }
}

export async function fetchAuthorizedEmails(): Promise<AuthorizedEmailRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'authorizedEmails'), limit(50)));
    return snap.docs.map((d) => d.data() as AuthorizedEmailRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'authorizedEmails');
  }
}

export async function fetchAdminStaffList(): Promise<StaffMemberPrivate[]> {
  try {
    const snap = await getDocs(query(collection(db, 'staff'), limit(100)));
    return snap.docs.map((d) => d.data() as StaffMemberPrivate);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'staff');
  }
}

export function exportSalesToCsv(tickets: TicketRecord[]): void {
  const header = [
    'Ticket',
    'Fecha',
    'Mesa',
    'Zona',
    'Camarero',
    'Pago',
    'Efectivo',
    'Tarjeta',
    'Descuento',
    'IVA',
    'Total',
    'Estado',
  ];
  const rows = tickets.map((t) => [
    t.ticketNumber,
    t.closedDateKey,
    t.tableLabel,
    t.zone,
    `"${t.waiterName.replace(/"/g, '""')}"`,
    t.paymentMethod,
    t.cashAmount.toFixed(2),
    t.cardAmount.toFixed(2),
    t.discountAmount.toFixed(2),
    t.taxAmount.toFixed(2),
    t.total.toFixed(2),
    t.status,
  ]);
  const csv = [header.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `caja-alicia-${getTodayDateKey()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportBackupJson(data: Record<string, unknown>): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `backup-alicia-tpv-${getTodayDateKey()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
