export type Fulfillment = "MADE_TO_ORDER" | "READY_TO_SHIP";
export type OutOfStockBehavior = "CONVERT_TO_MTO" | "SHOW_SOLD_OUT" | "HIDE";
export type ProductStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";
export type OptionType = "COLOR" | "SIZE";
export type AmountType = "FIXED" | "PERCENT";
export type DiscountScope = "STORE" | "CATEGORY" | "SUBSECTION" | "PRODUCT";
export type DiscountSource = "NONE" | "AUTO" | "COUPON";
export type PaymentChannel = "INSTAPAY" | "WALLET";
export type PaymentPlan = "DEPOSIT_COD" | "FULL";
export type OrderSource =
  | "WEBSITE"
  | "WHATSAPP"
  | "INSTAGRAM"
  | "FACEBOOK"
  | "PHONE"
  | "OTHER";

export type OrderStatus =
  | "PENDING_DEPOSIT_REVIEW"
  | "DEPOSIT_REJECTED"
  | "CONFIRMED"
  | "IN_PRODUCTION"
  | "READY_TO_SHIP"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED"
  | "REFUSED_DELIVERY"
  | "RETURNED";

export type LoyaltyType =
  | "EARN"
  | "REDEEM"
  | "REDEEM_REFUND"
  | "EARN_REVERSAL"
  | "ADJUSTMENT";

export type ReviewStatus = "PENDING" | "APPROVED" | "REJECTED";
export type PageKind = "STATIC" | "POLICY";
export type RegistrationStatus =
  | "PENDING_DEPOSIT_REVIEW"
  | "CONFIRMED"
  | "REJECTED"
  | "CANCELLED"
  | "ATTENDED";

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imagePath: string;
  sortOrder: number;
  isActive: boolean;
}

export interface SubSection {
  id: string;
  categoryId: string;
  name: string;
  slug: string;
  sortOrder: number;
}

export interface OptionPreset {
  id: string;
  type: OptionType;
  label: string;
  hexColor?: string;
  sortOrder: number;
}

export interface ProductOption {
  id: string;
  type: OptionType;
  label: string;
  hexColor?: string;
  priceDelta: number; // piasters
  isAvailable: boolean;
}

export interface ProductVariant {
  id: string;
  colorOptionId?: string;
  sizeOptionId?: string;
  stock: number;
  sku?: string;
}

export interface Product {
  id: string;
  code: string;
  name: string;
  slug: string;
  shortDescription: string;
  details: string;
  categoryId: string;
  subSectionId?: string;
  price: number; // piasters (1 EGP = 100)
  compareAtPrice?: number; // piasters
  fulfillment: Fulfillment;
  outOfStockBehavior: OutOfStockBehavior;
  leadTimeMinDays?: number;
  leadTimeMaxDays?: number;
  materialsCostType?: AmountType;
  materialsCostValue?: number; // piasters if FIXED, percent (0-100) if PERCENT
  allowCustomName: boolean;
  customNameMaxLen: number;
  allowNotes: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  status: ProductStatus;
  images: string[];
  options: ProductOption[];
  variants: ProductVariant[];
  ratingAvg: number;
  ratingCount: number;
  createdAt: string;
}

export interface CartItemInput {
  key: string;
  productId: string;
  colorOptionId?: string;
  sizeOptionId?: string;
  quantity: number;
  customName?: string;
  notes?: string;
}

export interface Discount {
  id: string;
  name: string;
  scope: DiscountScope;
  categoryId?: string;
  subSectionId?: string;
  productId?: string;
  type: AmountType;
  value: number; // piasters if FIXED, percent if PERCENT
  isActive: boolean;
  startsAt?: string;
  endsAt?: string;
}

export interface Coupon {
  id: string;
  code: string;
  type: AmountType;
  value: number;
  maxDiscount?: number;
  minSubtotal?: number;
  scope: DiscountScope;
  categoryId?: string;
  subSectionId?: string;
  productId?: string;
  usageLimit?: number;
  perCustomerLimit?: number;
  usedCount: number;
  isActive: boolean;
  startsAt?: string;
  endsAt?: string;
}

export interface ShippingZone {
  id: string;
  governorate: string;
  area?: string;
  fee: number; // piasters
  etaMinDays: number;
  etaMaxDays: number;
  isCovered: boolean;
  codAvailable: boolean;
  sortOrder: number;
}

export interface Address {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  governorate: string;
  area?: string;
  line: string;
  isDefault: boolean;
}

export interface CustomerUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar?: string;
  pointsBalance: number;
  addresses: Address[];
}

export interface LoyaltyTransaction {
  id: string;
  userId: string;
  orderNumber?: string;
  type: LoyaltyType;
  points: number;
  balanceAfter: number;
  note: string;
  createdAt: string;
}

export interface OrderItem {
  id: string;
  productId: string;
  variantId?: string;
  productName: string;
  productCode: string;
  image: string;
  colorLabel?: string;
  sizeLabel?: string;
  unitBasePrice: number;
  optionsDelta: number;
  unitPrice: number;
  unitDiscount: number;
  quantity: number;
  lineTotal: number;
  fulfillment: Fulfillment;
  materialsCostPerUnit: number;
  customName?: string;
  notes?: string;
}

export interface OrderStatusHistoryEntry {
  id: string;
  fromStatus?: OrderStatus;
  toStatus: OrderStatus;
  note?: string;
  actor: string;
  createdAt: string;
}

export interface Order {
  id: string;
  orderNumber: string; // e.g. KORO-1001
  userId?: string;
  source: OrderSource;
  customerName: string;
  phone: string;
  governorate: string;
  area?: string;
  addressLine: string;
  customerNotes?: string;
  items: OrderItem[];
  subtotal: number;
  discountTotal: number;
  discountSource: DiscountSource;
  discountLabel?: string;
  couponCode?: string;
  pointsRedeemed: number;
  pointsValue: number;
  shippingZoneFee: number;
  shippingCharged: number;
  total: number;
  depositAmount: number;
  amountDueNow: number;
  remainderCOD: number;
  paymentChannel: PaymentChannel;
  paymentPlan: PaymentPlan;
  receiptDataUrl?: string;
  transactionRef?: string;
  status: OrderStatus;
  depositForfeited: boolean;
  pointsEarnRate: number;
  pointsEarned: number;
  pointsAwarded: boolean;
  stockReleased: boolean;
  termsAcceptedAt: string;
  termsVersion: number;
  courierName?: string;
  trackingNumber?: string;
  adminNotes?: string;
  history: OrderStatusHistoryEntry[];
  createdAt: string;
}

export interface Review {
  id: string;
  productId?: string;
  authorName: string;
  rating: number;
  comment: string;
  images: string[];
  status: ReviewStatus;
  isVerifiedBuyer: boolean;
  isFeatured: boolean;
  createdAt: string;
}

export interface HeroSlide {
  id: string;
  imagePath: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  sortOrder: number;
  isActive: boolean;
}

export interface CmsPage {
  slug: string;
  kind: PageKind;
  title: string;
  content: string;
  version: number;
  updatedAt: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  sortOrder: number;
  isActive: boolean;
}

export interface CourseInfo {
  title: string;
  subtitle: string;
  badge: string;
  shortDescription: string;
  learnPoints: string[];
  featureChips: string[];
  audience: string;
  mode: string;
  location: string;
  sessionsInfo: string;
  startDates: string[];
  seatsTotal: number;
  seatsBooked: number;
  price: number; // piasters
  depositAmount: number; // piasters
  bookDetails: string;
  coverPath: string;
  isOpen: boolean;
}

export interface CourseRegistration {
  id: string;
  registrationNumber: string; // e.g. CLS-1001
  name: string;
  phone: string;
  preferredStart: string;
  notes?: string;
  paymentChannel: PaymentChannel;
  receiptDataUrl?: string;
  transactionRef?: string;
  priceSnapshot: number;
  depositSnapshot: number;
  status: RegistrationStatus;
  createdAt: string;
}

export interface StoreSettings {
  instapayHandle: string;
  instapayAccountName: string;
  walletNumber: string;
  walletType: string;
  walletAccountName: string;
  whatsappNumber: string;
  phone: string;
  email: string;
  facebookUrl: string;
  instagramUrl: string;
  tiktokUrl: string;
  workshopAddress: string;
  responseHours: string;
  courierName: string;
  freeShippingThreshold: number | null; // piasters
  defaultMaterialsCostType: AmountType;
  defaultMaterialsCostValue: number; // piasters if FIXED, percent if PERCENT
  loyaltyEarnPercent: number; // default 10
  pointValuePiasters: number; // default 100 (1 point = 1 EGP)
  maxRedeemPercent: number; // default 100
  classesPageVisible: boolean;
  classesBannerVisible: boolean;
  storePaused: boolean;
  pauseMessage: string;
  pendingOrderAutoCancelHours: number | null;
  ga4Id: string;
  metaPixelId: string;
}
