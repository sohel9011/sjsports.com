import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
  collection,
  getDocs,
  query,
  where,
  limit,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { Order, Product, SiteSettings, UserProfile } from '../types/store';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function checkGoogleRedirectResult(): Promise<User | null> {
  try {
    const res = await getRedirectResult(auth);
    return res?.user || null;
  } catch {
    return null;
  }
}

export async function signInWithGoogle(): Promise<User | null> {
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent || ''
  );
  if (isMobile) {
    await signInWithRedirect(auth, googleProvider);
    return null;
  }
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/popup-blocked' || code === 'auth/cancelled-popup-request') {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function saveUserProfileToFirestore(profile: UserProfile): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== profile.uid) return;
  const path = `users/${profile.uid}/private/info`;
  try {
    await setDoc(doc(db, 'users', profile.uid, 'private', 'info'), {
      uid: profile.uid,
      name: profile.name.slice(0, 120),
      email: profile.email.slice(0, 200),
      phone: profile.phone.slice(0, 30),
      district: profile.district.slice(0, 80),
      address: profile.address.slice(0, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserProfileFromFirestore(uid: string): Promise<UserProfile | null> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return null;
  const path = `users/${uid}/private/info`;
  try {
    const snap = await getDocFromServer(doc(db, 'users', uid, 'private', 'info'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid || uid),
      name: String(data.name || ''),
      email: String(data.email || ''),
      phone: String(data.phone || ''),
      district: String(data.district || 'Dhaka'),
      address: String(data.address || ''),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('Missing or insufficient permissions')) {
      handleFirestoreError(error, OperationType.GET, path);
    }
    return null;
  }
}

export async function syncProductToFirestore(product: Product): Promise<void> {
  if (!auth.currentUser) return;
  const path = `products/${product.id}`;
  try {
    const { costPrice, ...publicFields } = product;
    await setDoc(doc(db, 'products', product.id), {
      ...publicFields,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (typeof costPrice === 'number') {
      await setDoc(doc(db, 'product_private', product.id), {
        productId: product.id,
        costPrice,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncSettingsToFirestore(settings: SiteSettings): Promise<void> {
  if (!auth.currentUser) return;
  const path = 'site_settings/main';
  try {
    await setDoc(doc(db, 'site_settings', 'main'), {
      id: 'main',
      brandName: settings.brandName.slice(0, 100),
      logoUrl: settings.logoUrl.slice(0, 1000),
      faviconUrl: settings.faviconUrl.slice(0, 1000),
      primaryColor: settings.primaryColor.slice(0, 32),
      accentColor: settings.accentColor.slice(0, 32),
      defaultLang: settings.defaultLang,
      announcementBn: settings.announcementBn.slice(0, 300),
      announcementEn: settings.announcementEn.slice(0, 300),
      minOrderAmount: settings.minOrderAmount,
      freeDeliveryThreshold: settings.freeDeliveryThreshold,
      dhakaDeliveryCharge: settings.dhakaDeliveryCharge,
      outsideDhakaCharge: settings.outsideDhakaCharge,
      sections: settings.sections,
      paymentConfig: settings.paymentConfig,
      socialConfig: settings.socialConfig,
      socialPosts: settings.socialPosts.slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncOrderToFirestore(order: Order): Promise<void> {
  if (!auth.currentUser) return;
  const path = `orders/${order.orderId}`;
  try {
    await setDoc(doc(db, 'order_tracking', order.orderId), {
      orderId: order.orderId,
      status: order.status,
      district: order.district,
      courier: order.consignmentId ? 'Steadfast Courier' : 'SJ Express',
      trackingCode: order.trackingCode || '',
      consignmentId: order.consignmentId || '',
      courierStatus: order.courierStatus || '',
      itemCount: order.items.reduce((s, i) => s + i.qty, 0),
      total: order.total,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'orders', order.orderId), {
      ...order,
      userId: auth.currentUser.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserOrdersFromFirestore(uid: string): Promise<Order[]> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return [];
  const path = 'orders';
  try {
    const q = query(collection(db, path), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as Order),
        createdAt: typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function cancelFirestoreOrder(orderId: string): Promise<void> {
  if (!auth.currentUser) return;
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'order_tracking', orderId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
