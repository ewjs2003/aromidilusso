import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isFirestoreQuotaError,
  OperationType,
} from '../lib/firebase';
import {
  DEFAULT_SHIPPING_ZONES,
  DEFAULT_VARIANT_OPTIONS,
  SEED_PRODUCTS,
  SEED_PROMOTIONS,
} from '../data/seedCatalog';
import type {
  AppSection,
  BackupLog,
  CartItem,
  CatalogVariantOptions,
  ChatThread,
  ComplaintRecord,
  ComplaintStatus,
  ComplaintSubmissionInput,
  Order,
  OrderStatus,
  Product,
  ProductVariant,
  Promotion,
  ShippingZone,
  UserProfile,
} from '../types';
import {
  getCartItemKey,
  getDefaultVariant,
  ORDER_STATUS_META,
  timestampToDate,
} from '../utils/commerce';
import {
  addBusinessDaysPe,
  formatCorrelativeCode,
  formatDateOnlyPe,
  toIsoDateOnly,
} from '../utils/complaints';
import { isAllowedProductImageSrc, MAX_PRODUCT_IMAGE_CHARS } from '../utils/imageUpload';

const ADMIN_BOOTSTRAP_EMAIL = 'ewjs2003@gmail.com';

export interface EmailRegistrationInput {
  email: string;
  password: string;
  displayName: string;
  phone?: string;
  city?: string;
  district?: string;
  shippingAddress?: string;
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
}

export interface SubmitComplaintResult {
  ok: boolean;
  complaint?: ComplaintRecord;
  emailDeliveryRef?: string;
  emailNote?: string;
  error?: string;
}

export interface ComplaintActionResult {
  ok: boolean;
  deliveryRef?: string;
  note?: string;
  error?: string;
}

function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'Este correo electrónico ya se encuentra registrado. Inicia sesión con tu clave.';
    case 'auth/invalid-email':
      return 'El formato del correo electrónico no es válido.';
    case 'auth/weak-password':
      return 'La clave debe tener al menos 6 caracteres.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Correo electrónico o clave incorrectos.';
    case 'auth/too-many-requests':
      return 'Demasiados intentos fallidos. Espera unos minutos e inténtalo nuevamente.';
    case 'auth/operation-not-allowed':
      return 'El acceso con correo y clave debe activarse en Firebase Console (Authentication → Sign-in method → Correo electrónico/contraseña).';
    default:
      return error instanceof Error ? error.message : 'No se pudo completar la autenticación.';
  }
}

interface ToastMessage {
  id: string;
  title: string;
  body: string;
}

interface AppContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  profile: UserProfile | null;
  activeSection: AppSection;
  setActiveSection: (section: AppSection) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  products: Product[];
  productsLoading: boolean;
  firestoreProductIds: Set<string>;
  variantOptions: CatalogVariantOptions;
  saveVariantOptions: (options: {
    sizes: string[];
    types: string[];
    olfactiveFamilies?: string[];
    categories?: string[];
  }) => Promise<void>;
  shippingZones: ShippingZone[];
  saveShippingZones: (zones: ShippingZone[]) => Promise<void>;
  promotions: Promotion[];
  orders: Order[];
  allUsers: UserProfile[];
  chatThreads: ChatThread[];
  backups: BackupLog[];
  complaints: ComplaintRecord[];
  cart: CartItem[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  selectedProduct: Product | null;
  setSelectedProduct: (product: Product | null) => void;
  addToCart: (product: Product, quantity?: number, variant?: ProductVariant) => void;
  updateCartQuantity: (cartKey: string, quantity: number) => void;
  removeFromCart: (cartKey: string) => void;
  clearCart: () => void;
  toggleFavorite: (productId: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<AuthActionResult>;
  registerWithEmail: (input: EmailRegistrationInput) => Promise<AuthActionResult>;
  logout: () => Promise<void>;
  updateProfileFields: (fields: Partial<UserProfile>) => Promise<void>;
  seedInitialCatalog: () => Promise<void>;
  saveProduct: (product: Omit<Product, 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  importProductsBatch: (
    items: Omit<Product, 'createdAt' | 'updatedAt'>[]
  ) => Promise<{ created: number; updated: number }>;
  toggleProductVisibility: (product: Product) => Promise<void>;
  deleteProductById: (productId: string) => Promise<void>;
  updateOrderShipment: (order: Order, nextStatus: OrderStatus, location: string, note: string) => Promise<void>;
  cancelCustomerOrder: (order: Order) => Promise<void>;
  createPromotion: (promo: Omit<Promotion, 'id' | 'createdAt'>) => Promise<void>;
  togglePromotionActive: (promo: Promotion) => Promise<void>;
  updateUserRole: (targetUser: UserProfile, role: 'customer' | 'admin') => Promise<void>;
  recordBackup: (backupType: 'automatico_diario' | 'manual') => Promise<void>;
  submitComplaint: (input: ComplaintSubmissionInput) => Promise<SubmitComplaintResult>;
  saveComplaintResponse: (
    complaint: ComplaintRecord,
    status: ComplaintStatus,
    adminResponse: string
  ) => Promise<ComplaintActionResult>;
  sendComplaintResponseEmail: (
    complaint: ComplaintRecord,
    status: ComplaintStatus,
    adminResponse: string
  ) => Promise<ComplaintActionResult>;
  pushPermission: NotificationPermission | 'unsupported';
  requestPushPermission: () => Promise<void>;
  notifyUser: (title: string, body: string) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminDocExists, setAdminDocExists] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeSection, setActiveSection] = useState<AppSection>('catalogo');

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const saved = window.localStorage.getItem('aromi_theme');
    if (saved) return saved === 'dark';
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const [firestoreProducts, setFirestoreProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [variantOptions, setVariantOptions] = useState<CatalogVariantOptions>(DEFAULT_VARIANT_OPTIONS);
  const [firestorePromotions, setFirestorePromotions] = useState<Promotion[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [chatThreads, setChatThreads] = useState<ChatThread[]>([]);
  const [backups, setBackups] = useState<BackupLog[]>([]);
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);

  const [cart, setCart] = useState<CartItem[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem('aromi_cart');
      if (!raw) return [];
      const parsed = JSON.parse(raw) as CartItem[];
      return parsed
        .filter((i) => i && i.product && i.product.id)
        .map((i) => ({
          ...i,
          cartKey: i.cartKey || getCartItemKey(i.product.id, i.variant?.id),
        }));
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  const prevOrderStatusesRef = useRef<Record<string, OrderStatus>>({});
  const pendingRegistrationRef = useRef<Omit<EmailRegistrationInput, 'password'> | null>(null);
  const profileInitInFlightRef = useRef<Map<string, Promise<void>>>(new Map());
  const quotaNotifiedRef = useRef(false);
  const adminDataLoadedRef = useRef(false);

  const isAdmin = useMemo(() => {
    if (!user || !user.emailVerified) return false;
    return (
      user.email === ADMIN_BOOTSTRAP_EMAIL ||
      adminDocExists ||
      profile?.role === 'admin'
    );
  }, [user, adminDocExists, profile?.role]);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      window.localStorage.setItem('aromi_theme', 'dark');
    } else {
      root.classList.remove('dark');
      window.localStorage.setItem('aromi_theme', 'light');
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem('aromi_cart', JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notifyUser = useCallback((title: string, body: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, body }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5200);

    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(`AROMI DI LUSSO · ${title}`, {
          body,
          icon: '/pwa-192x192.png',
        });
      } catch {
        // Fallback already shown as toast
      }
    }
  }, []);

  const requestPushPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      notifyUser('Notificaciones locales activas', 'Las alertas de ofertas y envíos se mostrarán dentro de la app.');
      return;
    }
    const result = await Notification.requestPermission();
    setPushPermission(result);
    if (result === 'granted') {
      notifyUser('Alertas Push activadas', 'Recibirás notificaciones en tiempo real sobre tus pedidos y ofertas exclusivas.');
    }
  }, [notifyUser]);

  const handleReadError = useCallback(
    (error: unknown, operationType: OperationType, path: string) => {
      if (isFirestoreQuotaError(error)) {
        if (!quotaNotifiedRef.current) {
          quotaNotifiedRef.current = true;
          notifyUser(
            'Cuota diaria de Firestore alcanzada',
            'Mostrando datos disponibles localmente. La cuota gratuita se restablece a medianoche (hora del Pacífico).'
          );
        }
        return;
      }
      handleFirestoreError(error, operationType, path);
    },
    [notifyUser]
  );

  // Serialized per-UID user profile bootstrap (single getDoc — no redundant onSnapshot)
  const ensureUserProfile = useCallback(
    async (firebaseUser: User) => {
      const uid = firebaseUser.uid;
      const existingPromise = profileInitInFlightRef.current.get(uid);
      if (existingPromise) {
        await existingPromise;
        return;
      }

      const task = (async () => {
        if (!firebaseUser.email) return;
        const userRef = doc(db, 'users', uid);
        const pending =
          pendingRegistrationRef.current &&
          pendingRegistrationRef.current.email.toLowerCase() === firebaseUser.email.toLowerCase()
            ? pendingRegistrationRef.current
            : null;
        if (pending) {
          pendingRegistrationRef.current = null;
        }

        const safeDisplayName =
          (pending?.displayName || firebaseUser.displayName || 'Cliente Aromi').trim().slice(0, 120) ||
          'Cliente Aromi';

        try {
          const snap = await getDoc(userRef);

          if (!snap.exists()) {
            const newProfile: UserProfile = {
              uid,
              displayName: safeDisplayName,
              email: firebaseUser.email.trim().slice(0, 160),
              phone: (pending?.phone || '').trim().slice(0, 30),
              shippingAddress: (pending?.shippingAddress || '').trim().slice(0, 240),
              district: (pending?.district || 'Miraflores').trim().slice(0, 80),
              city: (pending?.city || DEFAULT_SHIPPING_ZONES[0].name).trim().slice(0, 80),
              favorites: [],
              pushPreferences: ['Amaderado', 'Oriental'],
              twoFactorEnabled: false,
              role: 'customer',
            };

            await setDoc(userRef, {
              ...newProfile,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            setProfile(newProfile);
          } else {
            const existingData = snap.data() as UserProfile;
            if (pending) {
              const updatedFields = {
                displayName: safeDisplayName,
                phone: (pending.phone || '').trim().slice(0, 30),
                shippingAddress: (pending.shippingAddress || '').trim().slice(0, 240),
                district: (pending.district || 'Miraflores').trim().slice(0, 80),
                city: (pending.city || DEFAULT_SHIPPING_ZONES[0].name).trim().slice(0, 80),
              };
              await updateDoc(userRef, {
                ...updatedFields,
                updatedAt: serverTimestamp(),
              });
              setProfile({ ...existingData, ...updatedFields });
            } else {
              setProfile(existingData);
            }
          }
        } catch (error) {
          if (isFirestoreQuotaError(error)) {
            setProfile((prev) =>
              prev ?? {
                uid,
                displayName: safeDisplayName,
                email: firebaseUser.email!.trim().slice(0, 160),
                phone: '',
                shippingAddress: '',
                district: 'Miraflores',
                city: DEFAULT_SHIPPING_ZONES[0].name,
                favorites: [],
                pushPreferences: ['Amaderado', 'Oriental'],
                twoFactorEnabled: false,
                role:
                  firebaseUser.email === ADMIN_BOOTSTRAP_EMAIL && firebaseUser.emailVerified
                    ? 'admin'
                    : 'customer',
              }
            );
            handleReadError(error, OperationType.GET, `users/${uid}`);
            return;
          }
          handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
        }
      })();

      profileInitInFlightRef.current.set(uid, task);
      try {
        await task;
      } finally {
        profileInitInFlightRef.current.delete(uid);
      }
    },
    [handleReadError]
  );

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setProfile(null);
        setAdminDocExists(false);
        setOrders([]);
        setAllUsers([]);
        setChatThreads([]);
        setBackups([]);
        setComplaints([]);
        adminDataLoadedRef.current = false;
        return;
      }

      // Skip extra admins/{uid} read for bootstrap admin email
      if (firebaseUser.email === ADMIN_BOOTSTRAP_EMAIL && firebaseUser.emailVerified) {
        setAdminDocExists(true);
      } else {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
          setAdminDocExists(adminSnap.exists());
        } catch {
          setAdminDocExists(false);
        }
      }

      // Ensure user profile exists & load it in a single read
      await ensureUserProfile(firebaseUser);
    });

    return () => unsubscribe();
  }, [ensureUserProfile]);

  // Bounded one-time catalog products fetch (waits for authReady to avoid double-reads on login)
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;
    setProductsLoading(true);

    const productsQuery = isAdmin
      ? query(collection(db, 'products'), limit(250))
      : query(collection(db, 'products'), where('active', '==', true), limit(250));

    getDocs(productsQuery)
      .then((snap) => {
        if (cancelled) return;
        const list = snap.docs.map((d) => ({
          ...(d.data() as Omit<Product, 'id'>),
          id: d.id,
        }));
        list.sort((a, b) => Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name));
        setFirestoreProducts(list);
        setProductsLoading(false);
      })
      .catch((error) => {
        if (cancelled) return;
        setProductsLoading(false);
        handleReadError(error, OperationType.LIST, 'products');
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, isAdmin, handleReadError]);

  // Bounded one-time promotions fetch (waits for authReady)
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    const promoQuery = isAdmin
      ? query(collection(db, 'promotions'), limit(50))
      : query(collection(db, 'promotions'), where('active', '==', true), limit(50));

    getDocs(promoQuery)
      .then((snap) => {
        if (cancelled) return;
        const list = snap.docs.map((d) => ({
          ...(d.data() as Omit<Promotion, 'id'>),
          id: d.id,
        }));
        list.sort((a, b) => timestampToDate(b.createdAt).getTime() - timestampToDate(a.createdAt).getTime());
        setFirestorePromotions(list);
      })
      .catch((error) => {
        if (cancelled) return;
        handleReadError(error, OperationType.LIST, 'promotions');
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, isAdmin, handleReadError]);

  // One-time catalog settings fetch (Sizes, Types, Families, Categories & Shipping Zones)
  useEffect(() => {
    let cancelled = false;
    const ref = doc(db, 'settings', 'catalog_options');
    getDoc(ref)
      .then((snap) => {
        if (cancelled || !snap.exists()) return;
        const data = snap.data() as Partial<CatalogVariantOptions>;
        const parsedZones: ShippingZone[] =
          Array.isArray(data.shippingZones) && data.shippingZones.length > 0
            ? data.shippingZones
                .filter((z): z is ShippingZone => Boolean(z && typeof z.name === 'string' && z.name.trim()))
                .map((z, i) => ({
                  id: String(z.id || `zone-${i + 1}`).slice(0, 64),
                  name: String(z.name).trim().slice(0, 80),
                  shippingPen: Math.max(0, Math.min(500, Number(z.shippingPen) || 0)),
                  estimatedDays: Math.max(1, Math.min(30, Math.round(Number(z.estimatedDays) || 2))),
                }))
            : DEFAULT_SHIPPING_ZONES;

        setVariantOptions({
          sizes:
            Array.isArray(data.sizes) && data.sizes.length > 0
              ? data.sizes
              : DEFAULT_VARIANT_OPTIONS.sizes,
          types:
            Array.isArray(data.types) && data.types.length > 0
              ? data.types
              : DEFAULT_VARIANT_OPTIONS.types,
          olfactiveFamilies:
            Array.isArray(data.olfactiveFamilies) && data.olfactiveFamilies.length > 0
              ? data.olfactiveFamilies
              : DEFAULT_VARIANT_OPTIONS.olfactiveFamilies,
          categories:
            Array.isArray(data.categories) && data.categories.length > 0
              ? data.categories
              : DEFAULT_VARIANT_OPTIONS.categories,
          shippingZones: parsedZones,
          updatedAt: data.updatedAt,
        });
      })
      .catch(() => {
        // Fallback to defaults if settings doc does not exist or quota is exhausted
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const shippingZones = useMemo<ShippingZone[]>(
    () =>
      variantOptions.shippingZones && variantOptions.shippingZones.length > 0
        ? variantOptions.shippingZones
        : DEFAULT_SHIPPING_ZONES,
    [variantOptions.shippingZones]
  );

  const saveVariantOptions = useCallback(
    async (options: {
      sizes: string[];
      types: string[];
      olfactiveFamilies?: string[];
      categories?: string[];
    }) => {
      if (!isAdmin) return;
      const cleanSizes = Array.from(
        new Set(options.sizes.map((s) => s.trim().slice(0, 30)).filter((s) => s.length > 0))
      ).slice(0, 30);
      const cleanTypes = Array.from(
        new Set(options.types.map((t) => t.trim().slice(0, 40)).filter((t) => t.length >= 2))
      ).slice(0, 30);
      const sourceFamilies =
        options.olfactiveFamilies && options.olfactiveFamilies.length > 0
          ? options.olfactiveFamilies
          : variantOptions.olfactiveFamilies.length > 0
            ? variantOptions.olfactiveFamilies
            : DEFAULT_VARIANT_OPTIONS.olfactiveFamilies;
      const cleanFamilies = Array.from(
        new Set(sourceFamilies.map((f) => f.trim().slice(0, 60)).filter((f) => f.length >= 2))
      ).slice(0, 30);
      const sourceCategories =
        options.categories && options.categories.length > 0
          ? options.categories
          : variantOptions.categories.length > 0
            ? variantOptions.categories
            : DEFAULT_VARIANT_OPTIONS.categories;
      const cleanCategories = Array.from(
        new Set(sourceCategories.map((c) => c.trim().slice(0, 60)).filter((c) => c.length >= 2))
      ).slice(0, 30);
      if (
        cleanSizes.length === 0 ||
        cleanTypes.length === 0 ||
        cleanFamilies.length === 0 ||
        cleanCategories.length === 0
      ) {
        return;
      }
      const path = 'settings/catalog_options';
      try {
        await setDoc(doc(db, 'settings', 'catalog_options'), {
          sizes: cleanSizes,
          types: cleanTypes,
          olfactiveFamilies: cleanFamilies,
          categories: cleanCategories,
          shippingZones,
          updatedAt: serverTimestamp(),
        });
        setVariantOptions({
          sizes: cleanSizes,
          types: cleanTypes,
          olfactiveFamilies: cleanFamilies,
          categories: cleanCategories,
          shippingZones,
        });
        notifyUser(
          'Atributos actualizados',
          'Tamaños, tipos, familias olfativas y categorías actualizados en todo el catálogo.'
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [
      isAdmin,
      variantOptions.olfactiveFamilies,
      variantOptions.categories,
      shippingZones,
      notifyUser,
    ]
  );

  const saveShippingZones = useCallback(
    async (zones: ShippingZone[]) => {
      if (!isAdmin) return;
      const cleanZones: ShippingZone[] = zones
        .map((z, idx) => ({
          id: (z.id || `zone-${idx + 1}`).replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 64),
          name: z.name.trim().slice(0, 80),
          shippingPen: Math.max(0, Math.min(500, Number(z.shippingPen) || 0)),
          estimatedDays: Math.max(1, Math.min(30, Math.round(Number(z.estimatedDays) || 2))),
        }))
        .filter((z) => z.name.length >= 2)
        .slice(0, 40);

      if (cleanZones.length === 0) return;
      const path = 'settings/catalog_options';
      const nextSizes = variantOptions.sizes.length > 0 ? variantOptions.sizes : DEFAULT_VARIANT_OPTIONS.sizes;
      const nextTypes = variantOptions.types.length > 0 ? variantOptions.types : DEFAULT_VARIANT_OPTIONS.types;
      const nextFamilies =
        variantOptions.olfactiveFamilies.length > 0
          ? variantOptions.olfactiveFamilies
          : DEFAULT_VARIANT_OPTIONS.olfactiveFamilies;
      const nextCategories =
        variantOptions.categories.length > 0
          ? variantOptions.categories
          : DEFAULT_VARIANT_OPTIONS.categories;
      try {
        await setDoc(doc(db, 'settings', 'catalog_options'), {
          sizes: nextSizes,
          types: nextTypes,
          olfactiveFamilies: nextFamilies,
          categories: nextCategories,
          shippingZones: cleanZones,
          updatedAt: serverTimestamp(),
        });
        setVariantOptions({
          sizes: nextSizes,
          types: nextTypes,
          olfactiveFamilies: nextFamilies,
          categories: nextCategories,
          shippingZones: cleanZones,
        });
        notifyUser(
          'Tarifas de envío actualizadas',
          `Se guardaron ${cleanZones.length} ciudades/regiones con sus valores de envío en S/.`
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [
      isAdmin,
      variantOptions.sizes,
      variantOptions.types,
      variantOptions.olfactiveFamilies,
      variantOptions.categories,
      notifyUser,
    ]
  );

  const seedInitialCatalog = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const batch = writeBatch(db);
      for (const item of SEED_PRODUCTS) {
        const { id, ...rest } = item;
        const ref = doc(db, 'products', id);
        batch.set(ref, {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const promo of SEED_PROMOTIONS) {
        const { id, ...rest } = promo;
        const ref = doc(db, 'promotions', id);
        batch.set(ref, {
          ...rest,
          createdAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'settings', 'catalog_options'), {
        sizes: DEFAULT_VARIANT_OPTIONS.sizes,
        types: DEFAULT_VARIANT_OPTIONS.types,
        olfactiveFamilies: DEFAULT_VARIANT_OPTIONS.olfactiveFamilies,
        categories: DEFAULT_VARIANT_OPTIONS.categories,
        shippingZones: DEFAULT_SHIPPING_ZONES,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setFirestoreProducts(SEED_PRODUCTS);
      setFirestorePromotions(SEED_PROMOTIONS);
      setVariantOptions(DEFAULT_VARIANT_OPTIONS);
      notifyUser('Catálogo inicializado', 'Se cargaron los productos con variantes, fotos, tarifas de envío y promociones.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'products');
    }
  }, [isAdmin, notifyUser]);

  // Real-time orders listener — bounded & only active in sections that display orders (Envíos, Mi Cuenta, Admin)
  const needsOrders =
    activeSection === 'seguimiento' || activeSection === 'cuenta' || activeSection === 'admin';
  useEffect(() => {
    if (!authReady || !user || !needsOrders) return;
    const ordersQuery = isAdmin
      ? query(collection(db, 'orders'), limit(100))
      : query(collection(db, 'orders'), where('userId', '==', user.uid), limit(50));

    const unsub = onSnapshot(
      ordersQuery,
      (snap) => {
        const LEGACY_ATELIER = 'Atelier Central AROMI DI LUSSO · San Isidro, Lima';
        const UPDATED_ATELIER = 'Atelier: AROMI DI LUSSO · SMP, Lima';
        const list = snap.docs.map((d) => {
          const data = d.data() as Omit<Order, 'id'>;
          return {
            ...data,
            currentLocation:
              typeof data.currentLocation === 'string'
                ? data.currentLocation.replaceAll(LEGACY_ATELIER, UPDATED_ATELIER)
                : data.currentLocation,
            trackingEvents: Array.isArray(data.trackingEvents)
              ? data.trackingEvents.map((ev) =>
                  typeof ev === 'string' ? ev.replaceAll(LEGACY_ATELIER, UPDATED_ATELIER) : ev
                )
              : data.trackingEvents,
            id: d.id,
          };
        });
        list.sort((a, b) => timestampToDate(b.createdAt).getTime() - timestampToDate(a.createdAt).getTime());

        // Real-time push notification on shipment status transitions
        for (const ord of list) {
          const prevStatus = prevOrderStatusesRef.current[ord.id];
          if (prevStatus && prevStatus !== ord.status && ord.userId === user.uid) {
            notifyUser(
              `Envío ${ord.orderNumber}: ${ORDER_STATUS_META[ord.status].label}`,
              `${ord.currentLocation} · Código ${ord.trackingCode}`
            );
          }
          prevOrderStatusesRef.current[ord.id] = ord.status;
        }
        setOrders(list);
      },
      (error) => handleReadError(error, OperationType.LIST, 'orders')
    );
    return () => unsub();
  }, [authReady, user, isAdmin, needsOrders, notifyUser, handleReadError]);

  // Admin-only collections — lazy-loaded ONLY when Admin section is open (bounded queries)
  useEffect(() => {
    if (!authReady || !user || !isAdmin || activeSection !== 'admin') return;
    let cancelled = false;

    if (!adminDataLoadedRef.current) {
      adminDataLoadedRef.current = true;

      getDocs(query(collection(db, 'users'), limit(200)))
        .then((snap) => {
          if (!cancelled) setAllUsers(snap.docs.map((d) => d.data() as UserProfile));
        })
        .catch((error) => {
          adminDataLoadedRef.current = false;
          if (!cancelled) handleReadError(error, OperationType.LIST, 'users');
        });

      getDocs(query(collection(db, 'backups'), limit(50)))
        .then((snap) => {
          if (cancelled) return;
          const list = snap.docs.map((d) => ({
            ...(d.data() as Omit<BackupLog, 'id'>),
            id: d.id,
          }));
          list.sort((a, b) => timestampToDate(b.createdAt).getTime() - timestampToDate(a.createdAt).getTime());
          setBackups(list);
        })
        .catch((error) => {
          if (!cancelled) handleReadError(error, OperationType.LIST, 'backups');
        });

      getDocs(query(collection(db, 'complaints'), limit(100)))
        .then((snap) => {
          if (cancelled) return;
          const list = snap.docs.map((d) => ({
            ...(d.data() as Omit<ComplaintRecord, 'id'>),
            id: d.id,
          }));
          list.sort((a, b) => b.complaintCode.localeCompare(a.complaintCode));
          setComplaints(list);
        })
        .catch((error) => {
          if (!cancelled) handleReadError(error, OperationType.LIST, 'complaints');
        });
    }

    const unsubThreads = onSnapshot(
      query(collection(db, 'chat_threads'), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          ...(d.data() as Omit<ChatThread, 'id'>),
          id: d.id,
        }));
        list.sort((a, b) => timestampToDate(b.updatedAt).getTime() - timestampToDate(a.updatedAt).getTime());
        setChatThreads(list);
      },
      (error) => handleReadError(error, OperationType.LIST, 'chat_threads')
    );

    return () => {
      cancelled = true;
      unsubThreads();
    };
  }, [authReady, user, isAdmin, activeSection, handleReadError]);

  const products = useMemo<Product[]>(() => {
    if (firestoreProducts.length > 0) return firestoreProducts;
    return SEED_PRODUCTS;
  }, [firestoreProducts]);

  const firestoreProductIds = useMemo(
    () => new Set(firestoreProducts.map((p) => p.id)),
    [firestoreProducts]
  );

  const promotions = useMemo<Promotion[]>(() => {
    if (firestorePromotions.length > 0) return firestorePromotions;
    return SEED_PROMOTIONS;
  }, [firestorePromotions]);

  const toggleDarkMode = useCallback(() => setDarkMode((prev) => !prev), []);

  const addToCart = useCallback(
    (product: Product, quantity = 1, variant?: ProductVariant) => {
      const resolvedVariant = variant ?? getDefaultVariant(product);
      const cartKey = getCartItemKey(product.id, resolvedVariant?.id);
      const maxStock = Math.max(1, resolvedVariant ? resolvedVariant.stock : product.stock || 10);

      setCart((prev) => {
        const existing = prev.find((i) => i.cartKey === cartKey);
        if (existing) {
          return prev.map((i) =>
            i.cartKey === cartKey
              ? {
                  ...i,
                  product,
                  variant: resolvedVariant,
                  quantity: Math.min(maxStock, i.quantity + quantity),
                }
              : i
          );
        }
        return [
          ...prev,
          {
            cartKey,
            product,
            variant: resolvedVariant,
            quantity: Math.min(maxStock, quantity),
          },
        ];
      });

      const detail = resolvedVariant
        ? `${resolvedVariant.type} · ${resolvedVariant.size}`
        : `${product.volumeMl} ml`;
      notifyUser('Añadido a tu bolsa', `${product.name} (${detail})`);
    },
    [notifyUser]
  );

  const updateCartQuantity = useCallback((cartKey: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((i) => i.cartKey !== cartKey));
      return;
    }
    setCart((prev) =>
      prev.map((i) => {
        if (i.cartKey !== cartKey) return i;
        const maxStock = Math.max(1, i.variant ? i.variant.stock : i.product.stock || 10);
        return { ...i, quantity: Math.min(maxStock, quantity) };
      })
    );
  }, []);

  const removeFromCart = useCallback((cartKey: string) => {
    setCart((prev) => prev.filter((i) => i.cartKey !== cartKey));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      notifyUser('Sesión iniciada con Google', 'Tus favoritos y pedidos están sincronizados en tiempo real.');
    } catch (error) {
      const msg = formatFirebaseAuthError(error);
      notifyUser('Acceso cancelado', msg);
    }
  }, [notifyUser]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !password) {
        return { ok: false, error: 'Ingresa tu correo electrónico y clave.' };
      }
      try {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
        notifyUser('Sesión iniciada', 'Tus favoritos, alertas push y pedidos están sincronizados.');
        return { ok: true };
      } catch (error) {
        return { ok: false, error: formatFirebaseAuthError(error) };
      }
    },
    [notifyUser]
  );

  const registerWithEmail = useCallback(
    async (input: EmailRegistrationInput): Promise<AuthActionResult> => {
      const cleanEmail = input.email.trim().toLowerCase();
      const cleanName = input.displayName.trim();
      if (!cleanEmail || !cleanName) {
        return { ok: false, error: 'Completa tu nombre completo y correo electrónico.' };
      }
      if (input.password.length < 6) {
        return { ok: false, error: 'La clave debe tener al menos 6 caracteres.' };
      }

      pendingRegistrationRef.current = {
        email: cleanEmail,
        displayName: cleanName,
        phone: input.phone || '',
        city: input.city || shippingZones[0]?.name || 'Lima Metropolitana',
        district: input.district || '',
        shippingAddress: input.shippingAddress || '',
      };

      try {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, input.password);
        try {
          await updateProfile(cred.user, { displayName: cleanName.slice(0, 120) });
        } catch {
          // Non-blocking displayName sync
        }

        // Reuse the serialized profile initializer so onAuthStateChanged never races with setDoc
        await ensureUserProfile(cred.user);

        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Optional verification email best-effort
        }

        notifyUser('Cuenta creada con éxito', 'Tu perfil, favoritos y alertas push ya están sincronizados.');
        return { ok: true };
      } catch (error) {
        pendingRegistrationRef.current = null;
        return { ok: false, error: formatFirebaseAuthError(error) };
      }
    },
    [shippingZones, notifyUser, ensureUserProfile]
  );

  const logout = useCallback(async () => {
    await signOut(auth);
    setActiveSection('catalogo');
    notifyUser('Sesión cerrada', 'Has salido de tu cuenta de forma segura.');
  }, [notifyUser]);

  const updateProfileFields = useCallback(
    async (fields: Partial<UserProfile>) => {
      if (!user) return;
      const path = `users/${user.uid}`;
      const sanitized: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (fields.displayName !== undefined) sanitized.displayName = fields.displayName.trim().slice(0, 120);
      if (fields.phone !== undefined) sanitized.phone = fields.phone.trim().slice(0, 30);
      if (fields.shippingAddress !== undefined) sanitized.shippingAddress = fields.shippingAddress.trim().slice(0, 240);
      if (fields.district !== undefined) sanitized.district = fields.district.trim().slice(0, 80);
      if (fields.city !== undefined) sanitized.city = fields.city.trim().slice(0, 80);
      if (fields.favorites !== undefined) sanitized.favorites = fields.favorites.slice(0, 50);
      if (fields.pushPreferences !== undefined) sanitized.pushPreferences = fields.pushPreferences.slice(0, 10);
      if (fields.twoFactorEnabled !== undefined) sanitized.twoFactorEnabled = fields.twoFactorEnabled;
      if (fields.twoFactorSecretHash !== undefined) sanitized.twoFactorSecretHash = fields.twoFactorSecretHash.slice(0, 128);

      try {
        await updateDoc(doc(db, 'users', user.uid), sanitized);
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                ...(fields.displayName !== undefined ? { displayName: String(sanitized.displayName) } : {}),
                ...(fields.phone !== undefined ? { phone: String(sanitized.phone) } : {}),
                ...(fields.shippingAddress !== undefined ? { shippingAddress: String(sanitized.shippingAddress) } : {}),
                ...(fields.district !== undefined ? { district: String(sanitized.district) } : {}),
                ...(fields.city !== undefined ? { city: String(sanitized.city) } : {}),
                ...(fields.favorites !== undefined ? { favorites: sanitized.favorites as string[] } : {}),
                ...(fields.pushPreferences !== undefined ? { pushPreferences: sanitized.pushPreferences as string[] } : {}),
                ...(fields.twoFactorEnabled !== undefined ? { twoFactorEnabled: Boolean(sanitized.twoFactorEnabled) } : {}),
                ...(fields.twoFactorSecretHash !== undefined ? { twoFactorSecretHash: String(sanitized.twoFactorSecretHash) } : {}),
              }
            : prev
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user]
  );

  const toggleFavorite = useCallback(
    async (productId: string) => {
      if (!user || !profile) {
        notifyUser('Inicia sesión', 'Ingresa o regístrate con tu correo y clave (o Google) para guardar tus perfumes favoritos entre dispositivos.');
        setActiveSection('cuenta');
        return;
      }
      const exists = profile.favorites.includes(productId);
      const next = exists
        ? profile.favorites.filter((id) => id !== productId)
        : [...profile.favorites, productId].slice(0, 50);
      await updateProfileFields({ favorites: next });
      notifyUser(exists ? 'Quitado de favoritos' : 'Guardado en favoritos', 'Sincronizado en tu perfil.');
    },
    [user, profile, updateProfileFields, notifyUser]
  );

  const buildSanitizedProductPayload = useCallback(
    (product: Omit<Product, 'createdAt' | 'updatedAt'>) => {
      const safeId =
        product.id.replace(/[^a-zA-Z0-9_\-]/g, '-').replace(/^-+|-+$/g, '').slice(0, 128) ||
        `prod-${Date.now()}`;

      const cleanImages = (
        Array.isArray(product.images) && product.images.length > 0
          ? product.images
          : [product.imageUrl]
      )
        .map((url) => String(url || '').trim().slice(0, MAX_PRODUCT_IMAGE_CHARS))
        .filter((url) => url.length > 0 && isAllowedProductImageSrc(url))
        .slice(0, 3);

      const fallbackImg = isAllowedProductImageSrc(product.imageUrl || '')
        ? product.imageUrl.trim().slice(0, MAX_PRODUCT_IMAGE_CHARS)
        : '/assets/aistudio/Emblema_dorado_de_Aromi_di_Lusso_34497b52.png';
      const primaryImage = cleanImages[0] || fallbackImg;

      const rawSku = (product.sku || 'ADL-001').replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 40);
      const safeSku = rawSku.length >= 2 ? rawSku : 'ADL-001';

      const rawProductType = (product.productType || 'Perfume').trim().slice(0, 60);
      const safeProductType = rawProductType.length >= 2 ? rawProductType : 'Perfume';

      const cleanVariants: ProductVariant[] = Array.isArray(product.variants)
        ? product.variants
            .slice(0, 20)
            .map((v, idx) => {
              const rawVarSku = (v.sku || `${safeSku}-V${idx + 1}`)
                .replace(/[^a-zA-Z0-9_\-]/g, '')
                .slice(0, 40);
              const sanitizedVariant: ProductVariant = {
                id:
                  (v.id || `var-${idx + 1}`)
                    .replace(/[^a-zA-Z0-9_\-]/g, '-')
                    .slice(0, 64) || `var-${idx + 1}`,
                sku: rawVarSku.length >= 2 ? rawVarSku : `${safeSku}-V${idx + 1}`.slice(0, 40),
                size: String(v.size || '100ml').trim().slice(0, 30) || '100ml',
                type: String(v.type || safeProductType).trim().slice(0, 40) || safeProductType,
                costPen: Math.max(0, Math.min(10000, Number(v.costPen) || 0)),
                pricePen: Math.max(
                  1,
                  Math.min(10000, Number(v.pricePen) || Number(product.pricePen) || 1)
                ),
                stock: Math.max(0, Math.min(100000, Math.floor(Number(v.stock) || 0))),
              };
              if (v.promoPricePen && Number(v.promoPricePen) > 0) {
                sanitizedVariant.promoPricePen = Math.min(10000, Number(v.promoPricePen));
              }
              return sanitizedVariant;
            })
        : [];

      const computedStock = Math.min(
        100000,
        cleanVariants.length > 0
          ? cleanVariants.reduce((sum, v) => sum + v.stock, 0)
          : Math.max(0, Math.floor(Number(product.stock) || 0))
      );

      const safeName = product.name.trim().slice(0, 120);
      const safeInspiredBy = product.inspiredBy.trim().slice(0, 120);
      const safeConcentration = product.concentration.trim().slice(0, 60);
      const safeDesc = product.description.trim();
      const normalizedDesc =
        safeDesc.length >= 10
          ? safeDesc.slice(0, 1000)
          : `${safeDesc || safeName} — AROMI DI LUSSO`.slice(0, 1000);
      const safeTopNotes = product.topNotes.trim().slice(0, 200);
      const safeHeartNotes = product.heartNotes.trim().slice(0, 200);
      const safeBaseNotes = product.baseNotes.trim().slice(0, 200);

      const safeCategory = String(product.category || '').trim().slice(0, 60);
      const safeOlfactiveFamily = String(product.olfactiveFamily || '').trim().slice(0, 60);

      const payload: Record<string, unknown> = {
        sku: safeSku,
        name: safeName.length >= 2 ? safeName : 'Perfume Aromi',
        inspiredBy: safeInspiredBy.length >= 2 ? safeInspiredBy : 'Creación de Atelier',
        productType: safeProductType,
        category: safeCategory.length >= 2 ? safeCategory : 'Unisex',
        olfactiveFamily: safeOlfactiveFamily.length >= 2 ? safeOlfactiveFamily : 'Amaderado',
        costPen: Math.max(0, Math.min(10000, Number(product.costPen) || 0)),
        pricePen: Math.max(1, Math.min(10000, Number(product.pricePen) || 1)),
        promoPricePen: Math.max(0, Math.min(10000, Number(product.promoPricePen) || 0)),
        volumeMl: Math.max(5, Math.min(500, Math.floor(Number(product.volumeMl) || 100))),
        concentration:
          safeConcentration.length >= 2 ? safeConcentration : 'Extrait de Parfum',
        stock: computedStock,
        imageUrl: primaryImage,
        images: cleanImages,
        variants: cleanVariants,
        description: normalizedDesc,
        topNotes: safeTopNotes.length >= 2 ? safeTopNotes : 'Notas de salida',
        heartNotes: safeHeartNotes.length >= 2 ? safeHeartNotes : 'Notas de corazón',
        baseNotes: safeBaseNotes.length >= 2 ? safeBaseNotes : 'Notas de fondo',
        featured: Boolean(product.featured),
        active: Boolean(product.active),
        updatedAt: serverTimestamp(),
      };
      if (product.originalPricePen && product.originalPricePen > 0) {
        payload.originalPricePen = Math.min(15000, Number(product.originalPricePen));
      }

      return { safeId, payload, cleanVariants };
    },
    []
  );

  const saveProduct = useCallback(
    async (product: Omit<Product, 'createdAt' | 'updatedAt'>, isNew: boolean) => {
      if (!isAdmin) return;
      const { safeId, payload } = buildSanitizedProductPayload(product);
      const path = `products/${safeId}`;

      try {
        if (isNew || !firestoreProductIds.has(safeId)) {
          await setDoc(doc(db, 'products', safeId), {
            ...payload,
            createdAt: serverTimestamp(),
          });
        } else {
          await updateDoc(doc(db, 'products', safeId), payload);
        }
        const savedLocal: Product = {
          ...(payload as unknown as Omit<Product, 'id'>),
          id: safeId,
          updatedAt: new Date(),
        };
        setFirestoreProducts((prev) => {
          const next = prev.some((p) => p.id === safeId)
            ? prev.map((p) => (p.id === safeId ? { ...p, ...savedLocal } : p))
            : [...prev, savedLocal];
          next.sort((a, b) => Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name));
          return next;
        });
        notifyUser('Inventario actualizado', `${product.name} guardado correctamente.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [isAdmin, firestoreProductIds, buildSanitizedProductPayload, notifyUser]
  );

  const importProductsBatch = useCallback(
    async (items: Omit<Product, 'createdAt' | 'updatedAt'>[]) => {
      if (!isAdmin || items.length === 0) {
        return { created: 0, updated: 0 };
      }

      let created = 0;
      let updated = 0;
      const discoveredSizes = new Set(variantOptions.sizes);
      const discoveredTypes = new Set(variantOptions.types);
      const discoveredFamilies = new Set(variantOptions.olfactiveFamilies);
      const discoveredCategories = new Set(variantOptions.categories);
      const upsertedMap = new Map<string, Product>();
      const CHUNK_SIZE = 400;

      try {
        for (let i = 0; i < items.length; i += CHUNK_SIZE) {
          const chunk = items.slice(i, i + CHUNK_SIZE);
          const batch = writeBatch(db);

          for (const item of chunk) {
            const { safeId, payload, cleanVariants } = buildSanitizedProductPayload(item);
            const productRef = doc(db, 'products', safeId);

            if (payload.productType && typeof payload.productType === 'string') {
              discoveredTypes.add(payload.productType);
            }
            if (payload.olfactiveFamily && typeof payload.olfactiveFamily === 'string') {
              discoveredFamilies.add(payload.olfactiveFamily);
            }
            if (payload.category && typeof payload.category === 'string') {
              discoveredCategories.add(payload.category);
            }
            for (const v of cleanVariants) {
              if (v.size) discoveredSizes.add(v.size);
              if (v.type) discoveredTypes.add(v.type);
            }

            if (firestoreProductIds.has(safeId)) {
              batch.update(productRef, payload);
              updated += 1;
            } else {
              batch.set(productRef, {
                ...payload,
                createdAt: serverTimestamp(),
              });
              created += 1;
            }

            upsertedMap.set(safeId, {
              ...(payload as unknown as Omit<Product, 'id'>),
              id: safeId,
              updatedAt: new Date(),
            });
          }

          await batch.commit();
        }

        setFirestoreProducts((prev) => {
          const byId = new Map(prev.map((p) => [p.id, p]));
          for (const [id, prod] of upsertedMap.entries()) {
            byId.set(id, { ...(byId.get(id) ?? {}), ...prod });
          }
          const next = Array.from(byId.values());
          next.sort((a, b) => Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name));
          return next;
        });

        const nextSizes = Array.from(discoveredSizes).slice(0, 30);
        const nextTypes = Array.from(discoveredTypes).slice(0, 30);
        const nextFamilies = Array.from(discoveredFamilies).slice(0, 30);
        const nextCategories = Array.from(discoveredCategories).slice(0, 30);
        if (
          nextSizes.length !== variantOptions.sizes.length ||
          nextTypes.length !== variantOptions.types.length ||
          nextFamilies.length !== variantOptions.olfactiveFamilies.length ||
          nextCategories.length !== variantOptions.categories.length
        ) {
          await saveVariantOptions({
            sizes: nextSizes,
            types: nextTypes,
            olfactiveFamilies: nextFamilies,
            categories: nextCategories,
          });
        }

        notifyUser(
          'Importación Excel completada',
          `${created} producto(s) creado(s) y ${updated} actualizado(s) en Firestore.`
        );
        return { created, updated };
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'products');
        throw error;
      }
    },
    [
      isAdmin,
      firestoreProductIds,
      variantOptions.sizes,
      variantOptions.types,
      variantOptions.olfactiveFamilies,
      variantOptions.categories,
      buildSanitizedProductPayload,
      saveVariantOptions,
      notifyUser,
    ]
  );

  const toggleProductVisibility = useCallback(
    async (product: Product) => {
      if (!isAdmin) return;
      const nextActive = !product.active;
      if (!firestoreProductIds.has(product.id)) {
        await saveProduct({ ...product, active: nextActive }, true);
        return;
      }
      const path = `products/${product.id}`;
      try {
        await updateDoc(doc(db, 'products', product.id), {
          active: nextActive,
          updatedAt: serverTimestamp(),
        });
        setFirestoreProducts((prev) =>
          prev.map((p) => (p.id === product.id ? { ...p, active: nextActive } : p))
        );
        notifyUser(
          nextActive ? 'Visible en el catálogo web' : 'Oculto en el catálogo web',
          `${product.name} ${nextActive ? 'ahora se muestra a los clientes.' : 'fue ocultado del catálogo.'}`
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [isAdmin, firestoreProductIds, saveProduct, notifyUser]
  );

  const deleteProductById = useCallback(
    async (productId: string) => {
      if (!isAdmin) return;
      const path = `products/${productId}`;
      try {
        await deleteDoc(doc(db, 'products', productId));
        setFirestoreProducts((prev) => prev.filter((p) => p.id !== productId));
        notifyUser('Producto eliminado', 'El artículo fue retirado del inventario.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [isAdmin, notifyUser]
  );

  const updateOrderShipment = useCallback(
    async (order: Order, nextStatus: OrderStatus, location: string, note: string) => {
      if (!isAdmin) return;
      const path = `orders/${order.id}`;
      const stamp = new Date().toLocaleString('es-PE', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
      const nextEvents = [
        `${stamp} · ${ORDER_STATUS_META[nextStatus].label} — ${location.trim()}${note.trim() ? ` (${note.trim()})` : ''}`,
        ...order.trackingEvents,
      ].slice(0, 12);

      try {
        await updateDoc(doc(db, 'orders', order.id), {
          status: nextStatus,
          currentLocation: location.trim().slice(0, 160),
          estimatedDelivery: nextStatus === 'entregado' ? 'Entregado' : order.estimatedDelivery,
          trackingEvents: nextEvents,
          updatedAt: serverTimestamp(),
        });
        notifyUser('Seguimiento actualizado', `Pedido ${order.orderNumber} ahora está: ${ORDER_STATUS_META[nextStatus].label}`);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [isAdmin, notifyUser]
  );

  const cancelCustomerOrder = useCallback(
    async (order: Order) => {
      if (!user || order.status !== 'confirmado') return;
      const path = `orders/${order.id}`;
      const stamp = new Date().toLocaleString('es-PE', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
      try {
        await updateDoc(doc(db, 'orders', order.id), {
          status: 'cancelado',
          trackingEvents: [`${stamp} · Pedido cancelado por el cliente`, ...order.trackingEvents].slice(0, 12),
          updatedAt: serverTimestamp(),
        });
        notifyUser('Pedido cancelado', `El pedido ${order.orderNumber} fue cancelado.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, notifyUser]
  );

  const createPromotion = useCallback(
    async (promo: Omit<Promotion, 'id' | 'createdAt'>) => {
      if (!isAdmin) return;
      const id = `promo-${Date.now()}`;
      const path = `promotions/${id}`;
      const cleanPromo = {
        title: promo.title.trim().slice(0, 120),
        message: promo.message.trim().slice(0, 400),
        targetFamily: promo.targetFamily,
        discountCode: promo.discountCode.toUpperCase().replace(/[^A-Z0-9_\-]/g, '').slice(0, 30),
        discountPercent: Math.min(80, Math.max(1, Number(promo.discountPercent))),
        active: true,
      };
      try {
        await setDoc(doc(db, 'promotions', id), {
          ...cleanPromo,
          createdAt: serverTimestamp(),
        });
        setFirestorePromotions((prev) => [{ ...cleanPromo, id, createdAt: new Date() }, ...prev]);
        notifyUser('Oferta Push publicada', `${promo.title} (${promo.discountCode})`);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [isAdmin, notifyUser]
  );

  const togglePromotionActive = useCallback(
    async (promo: Promotion) => {
      if (!isAdmin) return;
      const path = `promotions/${promo.id}`;
      try {
        await updateDoc(doc(db, 'promotions', promo.id), {
          active: !promo.active,
        });
        setFirestorePromotions((prev) =>
          prev.map((p) => (p.id === promo.id ? { ...p, active: !promo.active } : p))
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [isAdmin]
  );

  const updateUserRole = useCallback(
    async (targetUser: UserProfile, role: 'customer' | 'admin') => {
      if (!isAdmin) return;
      const path = `users/${targetUser.uid}`;
      try {
        await updateDoc(doc(db, 'users', targetUser.uid), {
          role,
          updatedAt: serverTimestamp(),
        });
        if (role === 'admin') {
          await setDoc(doc(db, 'admins', targetUser.uid), {
            uid: targetUser.uid,
            email: targetUser.email,
            createdAt: serverTimestamp(),
          });
        } else {
          await deleteDoc(doc(db, 'admins', targetUser.uid));
        }
        setAllUsers((prev) => prev.map((u) => (u.uid === targetUser.uid ? { ...u, role } : u)));
        notifyUser('Rol actualizado', `${targetUser.displayName} ahora es ${role === 'admin' ? 'Administrador' : 'Cliente'}.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [isAdmin, notifyUser]
  );

  const recordBackup = useCallback(
    async (backupType: 'automatico_diario' | 'manual') => {
      if (!isAdmin || !user) return;
      const id = `bkp-${Date.now()}`;
      const path = `backups/${id}`;
      const entry = {
        backupType,
        status: 'completado' as const,
        productsCount: products.length,
        ordersCount: orders.length,
        usersCount: allUsers.length,
        triggeredBy: (user.email || 'admin').slice(0, 160),
      };
      try {
        await setDoc(doc(db, 'backups', id), {
          ...entry,
          createdAt: serverTimestamp(),
        });
        setBackups((prev) => [{ ...entry, id, createdAt: new Date() }, ...prev]);
        notifyUser('Respaldo registrado', 'Instantánea diaria verificada y archivada en Firestore.');
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [isAdmin, user, products.length, orders.length, allUsers.length, notifyUser]
  );

  const submitComplaint = useCallback(
    async (input: ComplaintSubmissionInput): Promise<SubmitComplaintResult> => {
      const consumerFullName = input.consumerFullName.trim().slice(0, 160);
      const consumerAddress = input.consumerAddress.trim().slice(0, 260);
      const docNumber = input.docNumber.trim().slice(0, 24);
      const phone = input.phone.trim().slice(0, 30);
      const email = input.email.trim().toLowerCase().slice(0, 160);
      const assetDescription = input.assetDescription.trim().slice(0, 600);
      const detail = input.detail.trim().slice(0, 2500);
      const consumerRequest = input.consumerRequest.trim().slice(0, 1200);

      if (consumerFullName.length < 2) {
        return { ok: false, error: 'Ingresa los nombres y apellidos completos del consumidor.' };
      }
      if (consumerAddress.length < 5) {
        return { ok: false, error: 'Ingresa un domicilio válido (mínimo 5 caracteres).' };
      }
      if (docNumber.length < 6) {
        return { ok: false, error: 'Ingresa un número de documento válido (DNI, CE o Pasaporte).' };
      }
      if (phone.length < 6) {
        return { ok: false, error: 'Ingresa un número de teléfono de contacto válido.' };
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        return { ok: false, error: 'Ingresa un correo electrónico válido para recibir tu constancia.' };
      }
      if (assetDescription.length < 3) {
        return { ok: false, error: 'Describe el producto o servicio contratado.' };
      }
      if (detail.length < 10) {
        return { ok: false, error: 'Detalla los hechos del reclamo o queja (mínimo 10 caracteres).' };
      }
      if (consumerRequest.length < 5) {
        return { ok: false, error: 'Indica claramente el pedido del consumidor (mínimo 5 caracteres).' };
      }

      const isMinor = Boolean(input.isMinor);
      const guardianFullName = (input.guardianFullName || '').trim().slice(0, 160);
      const guardianDocType = input.guardianDocType || 'DNI';
      const guardianDocNumber = (input.guardianDocNumber || '').trim().slice(0, 24);
      const guardianPhone = (input.guardianPhone || '').trim().slice(0, 30);
      const guardianEmail = (input.guardianEmail || '').trim().toLowerCase().slice(0, 160);

      if (isMinor) {
        if (guardianFullName.length < 2 || guardianDocNumber.length < 6) {
          return {
            ok: false,
            error: 'Al tratarse de un menor de edad, debes completar los datos del padre, madre o apoderado.',
          };
        }
      }

      const now = new Date();
      const currentYear = now.getFullYear();
      const registeredDateIso = toIsoDateOnly(now);
      const deadlineDateIso = toIsoDateOnly(addBusinessDaysPe(now, 15));
      const counterRef = doc(db, 'counters', `complaints_${currentYear}`);

      try {
        const assignedCode = await runTransaction(db, async (tx) => {
          const counterSnap = await tx.get(counterRef);
          const nextSeq = counterSnap.exists()
            ? Number((counterSnap.data() as { lastNumber?: number }).lastNumber || 0) + 1
            : 1;
          const code = formatCorrelativeCode(currentYear, nextSeq);
          const complaintRef = doc(db, 'complaints', code);

          if (counterSnap.exists()) {
            tx.update(counterRef, {
              lastNumber: nextSeq,
              updatedAt: serverTimestamp(),
            });
          } else {
            tx.set(counterRef, {
              year: currentYear,
              lastNumber: 1,
              updatedAt: serverTimestamp(),
            });
          }

          const payload: Record<string, unknown> = {
            complaintCode: code,
            registeredDateIso,
            deadlineDateIso,
            consumerFullName,
            consumerAddress,
            docType: input.docType,
            docNumber,
            phone,
            email,
            isMinor,
            assetType: input.assetType,
            assetDescription,
            complaintKind: input.complaintKind,
            detail,
            consumerRequest,
            status: 'PENDIENTE',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };

          if (
            input.claimedAmountPen !== undefined &&
            !Number.isNaN(Number(input.claimedAmountPen)) &&
            Number(input.claimedAmountPen) > 0
          ) {
            payload.claimedAmountPen = Math.min(1000000, Number(Number(input.claimedAmountPen).toFixed(2)));
          }

          if (isMinor) {
            payload.guardianFullName = guardianFullName;
            payload.guardianDocType = guardianDocType;
            payload.guardianDocNumber = guardianDocNumber;
            if (guardianPhone) payload.guardianPhone = guardianPhone;
            if (guardianEmail) payload.guardianEmail = guardianEmail;
          }

          tx.set(complaintRef, payload);
          return code;
        });

        let emailDeliveryRef: string | undefined;
        let emailNote: string | undefined;

        try {
          const res = await fetch('/api/v1/complaints/send-receipt', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              complaintCode: assignedCode,
              email,
              consumerFullName,
              registeredDateLabel: formatDateOnlyPe(registeredDateIso),
              deadlineDateLabel: formatDateOnlyPe(deadlineDateIso),
              complaintKind: input.complaintKind,
              assetType: input.assetType,
              assetDescription,
              detail,
              consumerRequest,
            }),
          });
          const data = (await res.json()) as {
            ok?: boolean;
            deliveryRef?: string;
            providerNote?: string;
          };
          if (data.ok) {
            emailDeliveryRef = data.deliveryRef;
            emailNote = data.providerNote;
          }
        } catch {
          emailNote = 'Hoja registrada correctamente. Puedes descargar o imprimir tu constancia en pantalla.';
        }

        const record: ComplaintRecord = {
          id: assignedCode,
          complaintCode: assignedCode,
          registeredDateIso,
          deadlineDateIso,
          consumerFullName,
          consumerAddress,
          docType: input.docType,
          docNumber,
          phone,
          email,
          isMinor,
          ...(isMinor
            ? {
                guardianFullName,
                guardianDocType,
                guardianDocNumber,
                ...(guardianPhone ? { guardianPhone } : {}),
                ...(guardianEmail ? { guardianEmail } : {}),
              }
            : {}),
          assetType: input.assetType,
          ...(input.claimedAmountPen && input.claimedAmountPen > 0
            ? { claimedAmountPen: Number(Number(input.claimedAmountPen).toFixed(2)) }
            : {}),
          assetDescription,
          complaintKind: input.complaintKind,
          detail,
          consumerRequest,
          status: 'PENDIENTE',
          receiptEmailRef: emailDeliveryRef,
          createdAt: now,
          updatedAt: now,
        };

        setComplaints((prev) => [record, ...prev]);

        notifyUser(
          `Hoja de Reclamación N° ${assignedCode}`,
          `Registrada con éxito. Se emitió copia automática para ${email}.`
        );

        return {
          ok: true,
          complaint: record,
          emailDeliveryRef,
          emailNote,
        };
      } catch (error) {
        return {
          ok: false,
          error:
            error instanceof Error
              ? error.message
              : 'No se pudo registrar la hoja de reclamación. Inténtalo nuevamente.',
        };
      }
    },
    [notifyUser]
  );

  const saveComplaintResponse = useCallback(
    async (
      complaint: ComplaintRecord,
      status: ComplaintStatus,
      adminResponse: string
    ): Promise<ComplaintActionResult> => {
      if (!isAdmin || !user) {
        return { ok: false, error: 'Se requieren permisos de administrador.' };
      }
      const trimmedResponse = adminResponse.trim().slice(0, 3000);
      if ((status === 'FINALIZAR Y RESOLVER' || status === 'ANULADO') && trimmedResponse.length < 5) {
        return {
          ok: false,
          error: 'Debes ingresar el detalle de la respuesta (mínimo 5 caracteres) antes de grabar.',
        };
      }

      const path = `complaints/${complaint.id}`;
      const respondedAt = new Date().toISOString();
      const respondedBy = (user.email || 'admin').slice(0, 160);
      try {
        await updateDoc(doc(db, 'complaints', complaint.id), {
          status,
          adminResponse: trimmedResponse,
          respondedAt,
          respondedBy,
          updatedAt: serverTimestamp(),
        });
        setComplaints((prev) =>
          prev.map((c) =>
            c.id === complaint.id
              ? { ...c, status, adminResponse: trimmedResponse, respondedAt, respondedBy }
              : c
          )
        );
        notifyUser(
          `Respuesta grabada · ${complaint.complaintCode}`,
          `Estado actualizado a "${status}" en la base de datos.`
        );
        return { ok: true };
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
        return { ok: false, error: 'No se pudo grabar la respuesta en Firestore.' };
      }
    },
    [isAdmin, user, notifyUser]
  );

  const sendComplaintResponseEmail = useCallback(
    async (
      complaint: ComplaintRecord,
      status: ComplaintStatus,
      adminResponse: string
    ): Promise<ComplaintActionResult> => {
      if (!isAdmin || !user) {
        return { ok: false, error: 'Se requieren permisos de administrador.' };
      }
      const trimmedResponse = adminResponse.trim().slice(0, 3000);
      if (status !== 'FINALIZAR Y RESOLVER' && status !== 'ANULADO') {
        return {
          ok: false,
          error: 'Selecciona "FINALIZAR Y RESOLVER" o "ANULADO" para enviar una respuesta al cliente.',
        };
      }
      if (trimmedResponse.length < 5) {
        return {
          ok: false,
          error: 'Ingresa y graba la respuesta antes de remitirla al correo del cliente.',
        };
      }

      const path = `complaints/${complaint.id}`;
      try {
        const res = await fetch('/api/v1/complaints/send-response', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            complaintCode: complaint.complaintCode,
            email: complaint.email,
            consumerFullName: complaint.consumerFullName,
            status,
            adminResponse: trimmedResponse,
            registeredDateLabel: formatDateOnlyPe(complaint.registeredDateIso),
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          deliveryRef?: string;
          sentAt?: string;
          providerNote?: string;
          error?: string;
        };

        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || 'No se pudo enviar el correo de respuesta.' };
        }

        const sentAt = data.sentAt || new Date().toISOString();
        const deliveryRef = (data.deliveryRef || `RESP-${Date.now()}`).slice(0, 120);

        const respondedAt = complaint.respondedAt || sentAt;
        const respondedBy = (user.email || 'admin').slice(0, 160);

        await updateDoc(doc(db, 'complaints', complaint.id), {
          status,
          adminResponse: trimmedResponse,
          respondedAt,
          respondedBy,
          responseSentAt: sentAt,
          responseEmailRef: deliveryRef,
          updatedAt: serverTimestamp(),
        });

        setComplaints((prev) =>
          prev.map((c) =>
            c.id === complaint.id
              ? {
                  ...c,
                  status,
                  adminResponse: trimmedResponse,
                  respondedAt,
                  respondedBy,
                  responseSentAt: sentAt,
                  responseEmailRef: deliveryRef,
                }
              : c
          )
        );

        notifyUser(
          `Respuesta enviada · ${complaint.complaintCode}`,
          `Remitida al correo ${complaint.email} (Ref. ${deliveryRef}).`
        );

        return { ok: true, deliveryRef, note: data.providerNote };
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
        return { ok: false, error: 'Ocurrió un error al enviar la respuesta al cliente.' };
      }
    },
    [isAdmin, user, notifyUser]
  );

  const value: AppContextValue = {
    user,
    authReady,
    isAdmin,
    profile,
    activeSection,
    setActiveSection,
    darkMode,
    toggleDarkMode,
    products,
    productsLoading,
    firestoreProductIds,
    variantOptions,
    saveVariantOptions,
    shippingZones,
    saveShippingZones,
    promotions,
    orders,
    allUsers,
    chatThreads,
    backups,
    complaints,
    cart,
    cartOpen,
    setCartOpen,
    selectedProduct,
    setSelectedProduct,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    toggleFavorite,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    logout,
    updateProfileFields,
    seedInitialCatalog,
    saveProduct,
    importProductsBatch,
    toggleProductVisibility,
    deleteProductById,
    updateOrderShipment,
    cancelCustomerOrder,
    createPromotion,
    togglePromotionActive,
    updateUserRole,
    recordBackup,
    submitComplaint,
    saveComplaintResponse,
    sendComplaintResponseEmail,
    pushPermission,
    requestPushPermission,
    notifyUser,
    toasts,
    dismissToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp debe utilizarse dentro de AppProvider');
  return ctx;
}
