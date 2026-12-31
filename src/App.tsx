import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  BookOpen,
  ChefHat,
  LayoutGrid,
  LogOut,
  PencilRuler,
  Settings,
  Users,
} from 'lucide-react';
import { AliciaLogo } from './components/AliciaLogo';
import { CatalogManager } from './components/CatalogManager';
import { CocinaView, type ActiveComandaGroup } from './components/CocinaView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FloorplanEditor } from './components/FloorplanEditor';
import { FloorplanView } from './components/FloorplanView';
import { LoginView } from './components/LoginView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PosOrderView } from './components/PosOrderView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SettingsView } from './components/SettingsView';
import { StaffManager } from './components/StaffManager';
import {
  DEFAULT_FLOORPLAN_CONFIG,
  DEFAULT_PRINTER_CONFIG,
  DEFAULT_VENUE_CONFIG,
  LEGACY_COMBINED_IMAGES,
} from './data/aliciaSeed';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  OWNER_EMAIL,
  signOutFirebase,
  testConnection,
} from './lib/firebase';
import {
  fetchAuthorizedEmails,
  openOrderForTable,
  syncCatalogImagesToFirestore,
} from './lib/tpvService';
import type {
  AppTab,
  AuthorizedEmailRecord,
  BarTable,
  Category,
  FloorplanConfig,
  Order,
  OrderItem,
  PrinterConfig,
  Product,
  StaffMemberPublic,
  VenueConfig,
} from './types/tpv';

function TpvWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState('');
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [loadingVenue, setLoadingVenue] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);

  // Authenticated Google operator
  const [operator, setOperator] = useState<StaffMemberPublic | null>(null);

  // Cloud state
  const [venue, setVenue] = useState<VenueConfig>(DEFAULT_VENUE_CONFIG);
  const [printer, setPrinter] = useState<PrinterConfig>(DEFAULT_PRINTER_CONFIG);
  const [floorplan, setFloorplan] = useState<FloorplanConfig>(DEFAULT_FLOORPLAN_CONFIG);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [tables, setTables] = useState<BarTable[]>([]);
  const [authorizedEmails, setAuthorizedEmails] = useState<AuthorizedEmailRecord[]>([]);

  // Active navigation & selected table/order
  const [activeTab, setActiveTab] = useState<AppTab>('mesas');
  const [selectedTableId, setSelectedTableId] = useState<string>('');
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [activeOrderItems, setActiveOrderItems] = useState<OrderItem[]>([]);
  const [openOrders, setOpenOrders] = useState<Order[]>([]);
  const [openItemsByOrder, setOpenItemsByOrder] = useState<Record<string, OrderItem[]>>({});
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  // Toast state
  const [toast, setToast] = useState('');
  const imagesMigratedRef = useRef(false);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  const reportSnapshotError = useCallback((err: unknown, op: OperationType, path: string) => {
    try {
      handleFirestoreError(err, op, path);
    } catch (wrapped) {
      const msg = wrapped instanceof Error ? wrapped.message : String(err);
      setAuthError((prev) => prev || `Error de permisos o conexión en ${path}.`);
      setToast('No se pudieron cargar algunos datos de Firebase. Revisa los permisos.');
      console.error(msg);
    }
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Test Firestore connectivity once on boot
  useEffect(() => {
    testConnection();
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError('');
      setOperator(null);
      setSelectedTableId('');
      setActiveOrder(null);
      setActiveOrderItems([]);

      if (!user) {
        setIsAuthorized(false);
        setIsFirebaseAdmin(false);
        setIsInitialized(false);
        setAuthReady(true);
        return;
      }

      if (!user.emailVerified) {
        setIsAuthorized(false);
        setIsFirebaseAdmin(false);
        setAuthError('Tu correo de Google no está verificado.');
        setAuthReady(true);
        return;
      }

      setLoadingVenue(true);
      try {
        const lowerEmail = (user.email || '').toLowerCase();
        const isOwner = lowerEmail === OWNER_EMAIL;
        let authEmailData: AuthorizedEmailRecord | null = null;
        let adminDocExists = false;

        if (!isOwner && lowerEmail) {
          const [authEmailSnap, adminSnap] = await Promise.all([
            getDoc(doc(db, 'authorizedEmails', lowerEmail)),
            getDoc(doc(db, 'admins', user.uid)),
          ]);
          if (authEmailSnap.exists()) {
            authEmailData = authEmailSnap.data() as AuthorizedEmailRecord;
          }
          adminDocExists = adminSnap.exists();
        }

        const adminFlag = isOwner || adminDocExists || authEmailData?.role === 'admin';
        const allowed = adminFlag || Boolean(authEmailData);
        setIsFirebaseAdmin(adminFlag);
        setIsAuthorized(allowed);

        if (allowed) {
          const venueSnap = await getDoc(doc(db, 'config', 'venue'));
          const initialized = venueSnap.exists();
          setIsInitialized(initialized);

          const safeName = (
            authEmailData?.label ||
            user.displayName ||
            (isOwner ? 'Propietario' : lowerEmail.split('@')[0]) ||
            'Usuario'
          )
            .trim()
            .slice(0, 60);

          setOperator({
            id: `g_${user.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24)}`,
            displayName: safeName,
            username: lowerEmail.slice(0, 40),
            role: adminFlag ? 'admin' : 'camarero',
            active: true,
            avatarColor: adminFlag ? '#9F2B2B' : '#2F6F4E',
          });

          if (adminFlag && initialized) {
            const emails = await fetchAuthorizedEmails();
            setAuthorizedEmails(emails);
          }
        }
      } catch (err) {
        setAuthError(
          err instanceof Error ? err.message : 'Error comprobando acceso en Firebase.'
        );
      } finally {
        setLoadingVenue(false);
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  const refreshAdminLists = useCallback(async () => {
    if (!isFirebaseAdmin) return;
    const emails = await fetchAuthorizedEmails();
    setAuthorizedEmails(emails);
  }, [isFirebaseAdmin]);

  // Live role sync for non-owner users so promotion/demotion/removal takes effect immediately
  useEffect(() => {
    const email = (firebaseUser?.email || '').toLowerCase();
    if (!authReady || !firebaseUser || !email || email === OWNER_EMAIL) return;

    const unsub = onSnapshot(
      doc(db, 'authorizedEmails', email),
      async (snap) => {
        if (!snap.exists()) {
          setIsAuthorized(false);
          setIsFirebaseAdmin(false);
          setOperator(null);
          return;
        }
        const rec = snap.data() as AuthorizedEmailRecord;
        const nextIsAdmin = rec.role === 'admin';
        setIsAuthorized(true);
        setIsFirebaseAdmin(nextIsAdmin);
        setOperator({
          id: `g_${firebaseUser.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24)}`,
          displayName: (rec.label || firebaseUser.displayName || email.split('@')[0] || 'Usuario')
            .trim()
            .slice(0, 60),
          username: email.slice(0, 40),
          role: nextIsAdmin ? 'admin' : 'camarero',
          active: true,
          avatarColor: nextIsAdmin ? '#9F2B2B' : '#2F6F4E',
        });
        if (nextIsAdmin) {
          fetchAuthorizedEmails()
            .then(setAuthorizedEmails)
            .catch(() => {});
        }
      },
      () => {
        // Ignore transient permission error during sign-out
      }
    );

    return () => unsub();
  }, [authReady, firebaseUser]);

  // Live Firestore subscriptions when authorized and initialized
  useEffect(() => {
    if (!authReady || !isAuthorized || !isInitialized) return;

    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'config', 'venue'),
        (snap) => {
          if (snap.exists()) setVenue(snap.data() as VenueConfig);
        },
        (err) => reportSnapshotError(err, OperationType.GET, 'config/venue')
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'config', 'printer'),
        (snap) => {
          if (snap.exists()) setPrinter(snap.data() as PrinterConfig);
        },
        (err) => reportSnapshotError(err, OperationType.GET, 'config/printer')
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'config', 'floorplan'),
        (snap) => {
          if (snap.exists()) setFloorplan(snap.data() as FloorplanConfig);
        },
        (err) => reportSnapshotError(err, OperationType.GET, 'config/floorplan')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'categories'), limit(100)),
        (snap) => setCategories(snap.docs.map((d) => d.data() as Category)),
        (err) => reportSnapshotError(err, OperationType.LIST, 'categories')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'products'), limit(400)),
        (snap) => setProducts(snap.docs.map((d) => d.data() as Product)),
        (err) => reportSnapshotError(err, OperationType.LIST, 'products')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'tables'), limit(150)),
        (snap) => setTables(snap.docs.map((d) => d.data() as BarTable)),
        (err) => reportSnapshotError(err, OperationType.LIST, 'tables')
      )
    );

    return () => {
      for (const fn of unsubs) fn();
    };
  }, [authReady, isAuthorized, isInitialized, reportSnapshotError]);

  // One-time auto-migration of legacy combined photos / root-relative paths for admins
  useEffect(() => {
    if (
      imagesMigratedRef.current ||
      !authReady ||
      !isFirebaseAdmin ||
      !isInitialized ||
      categories.length === 0 ||
      products.length === 0
    ) {
      return;
    }

    const needsMigration = [...categories, ...products].some((item) => {
      const url = item.imageUrl || '';
      return (
        LEGACY_COMBINED_IMAGES.some((legacy) => url.includes(legacy)) ||
        url.startsWith('/src/assets/images/')
      );
    });

    if (needsMigration) {
      imagesMigratedRef.current = true;
      syncCatalogImagesToFirestore(categories, products, true)
        .then((count) => {
          if (count > 0) {
            notify(`Fotos de la carta actualizadas (${count}).`);
          }
        })
        .catch(() => {
          imagesMigratedRef.current = false;
        });
    }
  }, [authReady, isFirebaseAdmin, isInitialized, categories, products, notify]);

  // Live subscription to the selected table's active order and line items
  const selectedTable = tables.find((t) => t.id === selectedTableId) || null;
  const activeOrderId = selectedTable?.currentOrderId || '';

  useEffect(() => {
    if (!authReady || !isAuthorized || !activeOrderId) {
      setActiveOrder(null);
      setActiveOrderItems([]);
      return;
    }

    const unsubOrder = onSnapshot(
      doc(db, 'orders', activeOrderId),
      (snap) => {
        if (snap.exists()) setActiveOrder(snap.data() as Order);
        else setActiveOrder(null);
      },
      (err) => reportSnapshotError(err, OperationType.GET, `orders/${activeOrderId}`)
    );

    const unsubItems = onSnapshot(
      query(collection(db, 'orders', activeOrderId, 'items'), limit(200)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as OrderItem);
        setActiveOrderItems(list);
      },
      (err) => reportSnapshotError(err, OperationType.LIST, `orders/${activeOrderId}/items`)
    );

    return () => {
      unsubOrder();
      unsubItems();
    };
  }, [authReady, isAuthorized, activeOrderId, reportSnapshotError]);

  // Live subscription to ALL active open orders (for Cocina / Barra display across devices)
  useEffect(() => {
    if (!authReady || !isAuthorized || !isInitialized) {
      setOpenOrders([]);
      setOpenItemsByOrder({});
      return;
    }

    const q = query(
      collection(db, 'orders'),
      where('status', 'in', ['open', 'bill_requested']),
      limit(80)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setOpenOrders(snap.docs.map((d) => d.data() as Order));
      },
      (err) => reportSnapshotError(err, OperationType.LIST, 'orders')
    );

    return () => unsub();
  }, [authReady, isAuthorized, isInitialized, reportSnapshotError]);

  // Dynamically subscribe to line items for every active open order
  const openOrderIdsKey = openOrders
    .map((o) => o.id)
    .sort()
    .join(',');

  useEffect(() => {
    if (!authReady || !isAuthorized || !isInitialized || !openOrderIdsKey) {
      setOpenItemsByOrder({});
      return;
    }

    const ids = openOrderIdsKey.split(',').filter(Boolean);
    const unsubs: Array<() => void> = [];

    // Drop stale entries for closed orders
    setOpenItemsByOrder((prev) => {
      const next: Record<string, OrderItem[]> = {};
      for (const id of ids) {
        if (prev[id]) next[id] = prev[id];
      }
      return next;
    });

    for (const orderId of ids) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'orders', orderId, 'items'), limit(150)),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as OrderItem);
            setOpenItemsByOrder((prev) => ({ ...prev, [orderId]: list }));
          },
          (err) => reportSnapshotError(err, OperationType.LIST, `orders/${orderId}/items`)
        )
      );
    }

    return () => {
      for (const fn of unsubs) fn();
    };
  }, [authReady, isAuthorized, isInitialized, openOrderIdsKey, reportSnapshotError]);

  const activeComandas = useMemo<ActiveComandaGroup[]>(() => {
    const tableById = new Map(tables.map((t) => [t.id, t]));
    return openOrders.map((order) => ({
      order,
      table: tableById.get(order.tableId),
      items: openItemsByOrder[order.id] || [],
    }));
  }, [openOrders, openItemsByOrder, tables]);

  const pendingComandaTablesCount = useMemo(() => {
    return activeComandas.filter((g) => g.items.some((it) => it.sent && !it.ready)).length;
  }, [activeComandas]);

  const handleSelectTable = async (table: BarTable) => {
    if (!operator) return;
    if (!table.currentOrderId) {
      await openOrderForTable(table, operator, table.seats);
    }
    setSelectedTableId(table.id);
    setActiveTab('tpv');
  };

  const handleInitialized = async (admin: StaffMemberPublic) => {
    setIsInitialized(true);
    setOperator(admin);
    await refreshAdminLists();
    notify('Comandero inicializado con la carta de Alicia Coffeeshop y el plano del local.');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#E5E0D8] border-t-[#1C1917] rounded-full animate-spin" />
      </div>
    );
  }

  if (!firebaseUser || !isAuthorized || !isInitialized || !operator) {
    return (
      <LoginView
        firebaseUser={firebaseUser}
        authError={authError}
        isAuthorized={isAuthorized}
        isFirebaseAdmin={isFirebaseAdmin}
        isInitialized={isInitialized}
        loadingVenue={loadingVenue}
        onInitialized={handleInitialized}
      />
    );
  }

  const isAdmin = operator.role === 'admin' && isFirebaseAdmin;

  const navItems: Array<{ id: AppTab; label: string; icon: typeof LayoutGrid; adminOnly?: boolean }> = [
    { id: 'mesas', label: 'Comandar', icon: LayoutGrid },
    {
      id: 'cocina',
      label: pendingComandaTablesCount > 0 ? `Cocina (${pendingComandaTablesCount})` : 'Cocina',
      icon: ChefHat,
    },
    { id: 'plano', label: 'Plano', icon: PencilRuler, adminOnly: true },
    { id: 'carta', label: 'Carta', icon: BookOpen, adminOnly: true },
    { id: 'equipo', label: 'Equipo', icon: Users, adminOnly: true },
    { id: 'ajustes', label: 'Ajustes', icon: Settings, adminOnly: true },
  ];

  const visibleNav = navItems.filter((item) => !item.adminOnly || isAdmin);
  const mobilePrimary = isAdmin
    ? visibleNav.filter((item) => ['mesas', 'cocina', 'carta'].includes(item.id))
    : visibleNav;
  const mobileExtra = isAdmin
    ? visibleNav.filter((item) => !['mesas', 'cocina', 'carta'].includes(item.id))
    : [];

  return (
    <div className="min-h-screen h-dvh flex flex-col bg-[#FAF9F6] overflow-hidden">
      {/* Top Bar — Slim on mobile to maximize workspace */}
      <header className="h-11 lg:h-14 shrink-0 bg-white border-b border-[#E5E0D8] px-3 lg:px-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('mesas')}
          className="cursor-pointer whitespace-nowrap shrink-0"
        >
          <AliciaLogo compact />
        </button>

        <nav className="hidden lg:flex items-center gap-5 overflow-x-auto no-scrollbar">
          {visibleNav.map((item) => {
            const active =
              activeTab === item.id || (activeTab === 'tpv' && item.id === 'mesas');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer border-b-2 ${
                  active
                    ? 'text-[#1C1917] border-[#9F2B2B]'
                    : 'text-[#57534E] border-transparent hover:text-[#1C1917]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 shrink-0">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => {
              setSelectedTableId('');
              void signOutFirebase();
            }}
            title={`Cerrar sesión (${firebaseUser.email || operator.displayName})`}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#1C1917] bg-[#F3F0EA] hover:bg-[#E5E0D8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span
              className="w-5 h-5 rounded-full text-white text-[10px] font-semibold flex items-center justify-center"
              style={{ backgroundColor: operator.avatarColor || '#1C1917' }}
            >
              {operator.displayName.slice(0, 1).toUpperCase()}
            </span>
            <span className="max-w-[90px] truncate">{operator.displayName}</span>
            <LogOut className="w-3.5 h-3.5 text-[#57534E]" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-h-0 px-2 lg:px-5 pt-1.5 pb-[52px] lg:pt-2 lg:pb-3 overflow-hidden flex flex-col">
        {activeTab === 'mesas' && (
          <FloorplanView
            tables={tables}
            floorplan={floorplan}
            isAdmin={isAdmin}
            onSelectTable={handleSelectTable}
            onOpenEditor={() => setActiveTab('plano')}
          />
        )}

        {activeTab === 'tpv' && selectedTable && activeOrder && (
          <PosOrderView
            table={selectedTable}
            order={activeOrder}
            items={activeOrderItems}
            tables={tables}
            categories={categories}
            products={products}
            venue={venue}
            onBackToTables={() => {
              setSelectedTableId('');
              setActiveTab('mesas');
            }}
            onSwitchTable={handleSelectTable}
            onNotify={notify}
          />
        )}

        {activeTab === 'tpv' && (!selectedTable || !activeOrder) && (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-6">
            <p className="text-sm text-[#57534E] mb-4">
              Abriendo la mesa... o selecciona una mesa del plano.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('mesas')}
              className="px-4 py-2 bg-[#1C1917] text-white text-sm rounded-lg cursor-pointer"
            >
              Volver a Comandar
            </button>
          </div>
        )}

        {activeTab === 'cocina' && (
          <CocinaView comandas={activeComandas} onNotify={notify} />
        )}

        {activeTab === 'plano' && isAdmin && (
          <FloorplanEditor tables={tables} floorplan={floorplan} onNotify={notify} />
        )}

        {activeTab === 'carta' && isAdmin && (
          <CatalogManager
            categories={categories}
            products={products}
            currency={venue.currency}
            onNotify={notify}
          />
        )}

        {activeTab === 'equipo' && isAdmin && (
          <StaffManager
            authorizedEmails={authorizedEmails}
            currentOwnerUid={firebaseUser.uid}
            currentUserEmail={firebaseUser.email || ''}
            ownerEmail={OWNER_EMAIL}
            onRefresh={refreshAdminLists}
            onNotify={notify}
          />
        )}

        {activeTab === 'ajustes' && isAdmin && (
          <SettingsView
            venue={venue}
            printer={printer}
            floorplan={floorplan}
            categories={categories}
            products={products}
            tables={tables}
            onNotify={notify}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className={`lg:hidden fixed bottom-0 left-0 right-0 z-30 h-12 bg-white border-t border-[#E5E0D8] grid items-center px-2 ${
          mobileExtra.length > 0 ? 'grid-cols-4' : 'grid-cols-2'
        }`}
      >
        {mobilePrimary.map((item) => {
          const Icon = item.icon;
          const active =
            activeTab === item.id || (activeTab === 'tpv' && item.id === 'mesas');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                setActiveTab(item.id);
              }}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                active ? 'text-[#9F2B2B]' : 'text-[#57534E]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
        {mobileExtra.length > 0 && (
          <button
            type="button"
            onClick={() => setMobileMoreOpen((v) => !v)}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
              mobileMoreOpen || mobileExtra.some((e) => e.id === activeTab)
                ? 'text-[#9F2B2B]'
                : 'text-[#57534E]'
            }`}
          >
            <Settings className="w-5 h-5" />
            <span>Más</span>
          </button>
        )}
      </nav>

      {/* Mobile More Admin Menu Sheet */}
      {mobileMoreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/35 flex items-end"
          onClick={() => setMobileMoreOpen(false)}
        >
          <div
            className="w-full bg-white rounded-t-2xl border-t border-[#E5E0D8] p-4 pb-8 space-y-1"
            onClick={(e) => e.stopPropagation()}
          >
            {mobileExtra.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMoreOpen(false);
                  }}
                  className="w-full min-h-[48px] px-4 rounded-xl hover:bg-[#F3F0EA] flex items-center gap-3 text-sm font-medium text-[#1C1917] cursor-pointer"
                >
                  <Icon className="w-4 h-4 text-[#57534E]" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-16 lg:bottom-5 left-1/2 -translate-x-1/2 z-50 bg-[#1C1917] text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg max-w-[90vw] text-center">
          <span>{toast}</span>
        </div>
      )}

      {/* Offline Status Pill */}
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <TpvWorkspace />
    </ErrorBoundary>
  );
}
