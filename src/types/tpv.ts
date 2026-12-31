export type StaffRole = 'admin' | 'camarero' | 'barra';
export type TableZone = 'principal' | 'esquina' | 'terraza' | 'barra';
export type TableShape = 'round' | 'rect' | 'square' | 'bar_stool';
export type TableStatus = 'free' | 'occupied' | 'bill_requested';
export type OrderStatus = 'open' | 'bill_requested' | 'paid' | 'cancelled';
export type PaymentMethod = 'efectivo' | 'tarjeta' | 'mixto';
export type ProductStation = 'barra' | 'cocina';
export type PrinterConnectionMode = 'browser' | 'webusb' | 'serial' | 'rawbt';

export type AppTab =
  | 'mesas'
  | 'tpv'
  | 'cocina'
  | 'plano'
  | 'carta'
  | 'equipo'
  | 'ajustes';

export interface StaffMemberPublic {
  id: string;
  displayName: string;
  username: string;
  role: StaffRole;
  active: boolean;
  avatarColor: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffMemberPrivate extends StaffMemberPublic {
  passcode: string;
}

export interface AuthorizedEmailRecord {
  email: string;
  label: string;
  role: 'admin' | 'staff';
  addedBy: string;
  createdAt?: unknown;
}

export interface ProductVariant {
  label: string;
  price: number;
}

export interface ProductExtra {
  label: string;
  price: number;
}

export interface Category {
  id: string;
  name: string;
  order: number;
  color: string;
  imageUrl: string;
  active: boolean;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  variants: ProductVariant[];
  extras: ProductExtra[];
  imageUrl: string;
  station: ProductStation;
  active: boolean;
  taxRate: number;
  order: number;
  updatedAt?: unknown;
}

export interface BarTable {
  id: string;
  label: string;
  zone: TableZone;
  shape: TableShape;
  seats: number;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  status: TableStatus;
  currentOrderId: string;
  currentTotal: number;
  currentItemCount: number;
  currentGuests: number;
  waiterName: string;
  openedAt: string;
  updatedAt?: unknown;
}

export interface FloorplanElement {
  id: string;
  type: 'wall' | 'bar' | 'door' | 'street' | 'zone_label' | 'plant';
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  color?: string;
}

export interface FloorplanConfig {
  canvasWidth: number;
  canvasHeight: number;
  showGrid: boolean;
  gridSize: number;
  elements: FloorplanElement[];
  updatedAt?: unknown;
}

export interface Order {
  id: string;
  ticketNumber: number;
  tableId: string;
  tableLabel: string;
  zone: TableZone;
  status: OrderStatus;
  waiterId: string;
  waiterName: string;
  guests: number;
  subtotal: number;
  discountPercent: number;
  discountAmount: number;
  taxAmount: number;
  total: number;
  itemCount: number;
  paymentMethod: '' | PaymentMethod;
  cashAmount: number;
  cardAmount: number;
  cashReceived: number;
  changeDue: number;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderItem {
  id: string;
  productId: string;
  name: string;
  variantLabel: string;
  extrasLabel: string;
  unitPrice: number;
  quantity: number;
  taxRate: number;
  station: ProductStation;
  notes: string;
  sent: boolean;
  ready?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TicketRecord {
  id: string;
  ticketNumber: number;
  orderId: string;
  tableLabel: string;
  zone: TableZone;
  waiterName: string;
  paymentMethod: PaymentMethod;
  cashAmount: number;
  cardAmount: number;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  total: number;
  cashReceived: number;
  changeDue: number;
  itemCount: number;
  status: 'paid' | 'refunded';
  closedDateKey: string;
  createdAt?: unknown;
}

export interface VenueConfig {
  businessName: string;
  subtitle: string;
  address: string;
  phone: string;
  cif: string;
  email: string;
  wifiName: string;
  wifiPass: string;
  defaultTaxRate: number;
  currency: string;
  initialized: boolean;
  updatedAt?: unknown;
}

export interface PrinterConfig {
  connectionMode: PrinterConnectionMode;
  paperWidth: '58mm' | '80mm';
  fontSize: 'sm' | 'md' | 'lg';
  lineSpacing: number;
  showLogo: boolean;
  logoText: string;
  headerLines: string[];
  footerLines: string[];
  showTable: boolean;
  showWaiter: boolean;
  showDate: boolean;
  showTicketNumber: boolean;
  showTaxBreakdown: boolean;
  showCif: boolean;
  showWifi: boolean;
  showQr: boolean;
  qrUrl: string;
  qrLabel: string;
  autoCut: boolean;
  openCashDrawer: boolean;
  copies: number;
  kitchenHeader: string;
  customNote: string;
  updatedAt?: unknown;
}

export interface PrintJob {
  mode: 'receipt' | 'kitchen' | 'zreport' | 'test';
  title: string;
  tableLabel?: string;
  waiterName?: string;
  ticketNumber?: number;
  dateStr: string;
  items?: Array<{
    name: string;
    variantLabel?: string;
    extrasLabel?: string;
    quantity: number;
    unitPrice: number;
    taxRate: number;
    notes?: string;
    station?: ProductStation;
  }>;
  subtotal?: number;
  discountAmount?: number;
  taxAmount?: number;
  total?: number;
  paymentMethod?: string;
  cashAmount?: number;
  cardAmount?: number;
  cashReceived?: number;
  changeDue?: number;
  zReport?: {
    dateKey: string;
    ticketCount: number;
    refundedCount: number;
    totalSales: number;
    cashTotal: number;
    cardTotal: number;
    mixedTotal: number;
    taxTotal: number;
    averageTicket: number;
  };
  stationFilter?: ProductStation | 'all';
}

export const ZONE_LABELS: Record<TableZone, string> = {
  principal: 'Salón principal',
  esquina: 'Esquina a calle',
  terraza: 'Terraza derecha',
  barra: 'Barra',
};

export const ROLE_LABELS: Record<StaffRole, string> = {
  admin: 'Administrador',
  camarero: 'Camarero',
  barra: 'Barra',
};

export function formatMoney(amount: number, currency = '€'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${safe.toFixed(2).replace('.', ',')} ${currency}`;
}
