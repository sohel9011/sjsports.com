export type Language = 'bn' | 'en';

export type SectionKey =
  | 'mens'
  | 'womens'
  | 'new_arrivals'
  | 'best_sellers'
  | 'special'
  | 'featured'
  | 'trending'
  | 'discount_deals'
  | 'you_may_like';

export type SectionVisibilityKey =
  | 'hero'
  | 'categories'
  | 'mens'
  | 'womens'
  | 'new_arrivals'
  | 'best_sellers'
  | 'special'
  | 'featured'
  | 'trending'
  | 'discount_deals'
  | 'you_may_like'
  | 'reviews'
  | 'social_posts'
  | 'newsletter';

export interface ProductImage {
  url: string;
  colorName: string;
  colorHex?: string;
}

export interface Product {
  id: string;
  nameBn: string;
  nameEn: string;
  descriptionBn: string;
  descriptionEn: string;
  categorySlug: string;
  regularPrice: number;
  salePrice: number;
  wholesalePrice: number;
  costPrice?: number;
  discountPercent: number;
  stock: number;
  sizes: string[];
  colors: string[];
  images: ProductImage[];
  youtubeUrl: string;
  sections: SectionKey[];
  sku: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  slug: string;
  nameBn: string;
  nameEn: string;
  image: string;
  order: number;
  active: boolean;
  updatedAt: string;
}

export interface Banner {
  id: string;
  titleBn: string;
  titleEn: string;
  subtitleBn: string;
  subtitleEn: string;
  ctaBn: string;
  ctaEn: string;
  ctaLink: string;
  image: string;
  order: number;
  active: boolean;
  updatedAt: string;
}

export interface PaymentMethodConfig {
  enabled: boolean;
  accountNumber?: string;
  accountName?: string;
  instructionsBn: string;
  instructionsEn: string;
}

export interface PaymentConfig {
  cod: PaymentMethodConfig;
  bkash: PaymentMethodConfig;
  nagad: PaymentMethodConfig;
  rocket: PaymentMethodConfig;
  bank: PaymentMethodConfig;
}

export interface SocialConfig {
  whatsapp: string;
  facebook: string;
  tiktok: string;
  instagram: string;
  youtube: string;
}

export interface SocialPost {
  id: string;
  platform: 'instagram' | 'facebook' | 'tiktok' | 'youtube';
  titleBn: string;
  titleEn: string;
  image: string;
  link: string;
}

export interface SiteSettings {
  id: string;
  brandName: string;
  logoUrl: string;
  faviconUrl: string;
  primaryColor: string;
  accentColor: string;
  defaultLang: Language;
  announcementBn: string;
  announcementEn: string;
  minOrderAmount: number;
  freeDeliveryThreshold: number;
  dhakaDeliveryCharge: number;
  outsideDhakaCharge: number;
  districtCharges: Record<string, number>;
  lowStockThreshold: number;
  autoDispatchSteadfast: boolean;
  cloudflareWorkerUrl: string;
  sections: Record<SectionVisibilityKey, boolean>;
  paymentConfig: PaymentConfig;
  socialConfig: SocialConfig;
  socialPosts: SocialPost[];
  updatedAt: string;
}

export interface CartItem {
  id: string;
  productId: string;
  nameBn: string;
  nameEn: string;
  image: string;
  colorName: string;
  size: string;
  qty: number;
  unitPrice: number;
  regularPrice: number;
  sku: string;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'cod' | 'bkash' | 'nagad' | 'rocket' | 'bank';

export interface Order {
  orderId: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  phone: string;
  district: string;
  address: string;
  note: string;
  items: CartItem[];
  subtotal: number;
  deliveryCharge: number;
  discount: number;
  total: number;
  couponCode: string;
  paymentMethod: PaymentMethod;
  trxId: string;
  paymentVerified: boolean;
  status: OrderStatus;
  consignmentId: string;
  trackingCode: string;
  courierStatus: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderTracking {
  orderId: string;
  status: OrderStatus;
  district: string;
  courier: string;
  trackingCode: string;
  consignmentId: string;
  courierStatus: string;
  itemCount: number;
  total: number;
  updatedAt: string;
}

export interface Coupon {
  code: string;
  type: 'percent' | 'fixed' | 'free_delivery';
  value: number;
  minOrder: number;
  active: boolean;
  updatedAt: string;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  approved: boolean;
  createdAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  createdAt: string;
}

export interface NewsletterBroadcast {
  id: string;
  subject: string;
  body: string;
  recipientCount: number;
  createdAt: string;
}

export interface InventoryLog {
  id: string;
  productId: string;
  productName: string;
  delta: number;
  newStock: number;
  reason: string;
  actorEmail?: string;
  createdAt: string;
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone: string;
  district: string;
  address: string;
  updatedAt: string;
}

export interface CatalogPayload {
  version: number;
  products: Product[];
  categories: Category[];
  banners: Banner[];
  settings: SiteSettings;
  reviews: Review[];
  coupons: Coupon[];
}
