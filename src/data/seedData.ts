import type {
  Banner,
  Category,
  Coupon,
  Product,
  Review,
  SiteSettings,
} from '../types/store.ts';

const NOW = '2026-12-01T10:00:00.000Z';

export const DEFAULT_CATEGORIES: Category[] = [
  {
    slug: 'mens-athletic',
    nameBn: 'মেন্স অ্যাথলেটিক',
    nameEn: "Men's Athletic",
    image: '/images/product_tech_jersey_1796726595985.jpg',
    order: 1,
    active: true,
    updatedAt: NOW,
  },
  {
    slug: 'womens-activewear',
    nameBn: 'উইমেন্স অ্যাক্টিভওয়্যার',
    nameEn: "Women's Activewear",
    image: '/images/product_womens_activewear_1796726598168.jpg',
    order: 2,
    active: true,
    updatedAt: NOW,
  },
  {
    slug: 'streetwear-hoodies',
    nameBn: 'হুডি ও স্ট্রিটওয়্যার',
    nameEn: 'Hoodies & Streetwear',
    image: '/images/product_oversized_hoodie_1796726596424.jpg',
    order: 3,
    active: true,
    updatedAt: NOW,
  },
  {
    slug: 'footwear-gear',
    nameBn: 'স্নিকার্স ও গিয়ার',
    nameEn: 'Footwear & Gear',
    image: '/images/product_sports_sneakers_duffel_1796726596985.jpg',
    order: 4,
    active: true,
    updatedAt: NOW,
  },
];

export const DEFAULT_BANNERS: Banner[] = [
  {
    id: 'banner-dhaka-athletic',
    titleBn: 'অ্যাথলেটিক মিনিমালিজম — ঢাকা কালেকশন',
    titleEn: 'Athletic Minimalism — Dhaka Edition',
    subtitleBn:
      'শ্বাস-প্রশ্বাসযোগ্য টেকনিক্যাল ফেব্রিক, শার্প কাটিং ও দৈনন্দিন পারফরম্যান্সের জন্য ডিজাইনকৃত।',
    subtitleEn:
      'Breathable technical fabrics, tailored silhouettes, and precision performance wear built for daily motion.',
    ctaBn: 'কালেকশন দেখুন',
    ctaEn: 'Shop Collection',
    ctaLink: 'shop',
    image: '/images/hero_athletic_editorial_1796726595281.jpg',
    order: 1,
    active: true,
    updatedAt: NOW,
  },
  {
    id: 'banner-urban-fleece',
    titleBn: '৪২০ জিএসএম হেভিওয়েট ফ্লিস সিরিজ',
    titleEn: '420 GSM Heavyweight Fleece Series',
    subtitleBn:
      'প্রিমিয়াম কটন ড্রপ-শোল্ডার হুডি ও কার্গো ট্র্যাকপ্যান্ট — এখন সারাদেশে হোম ডেলিভারি।',
    subtitleEn:
      'Heavyweight cotton drop-shoulder hoodies and cargo joggers with nationwide doorstep delivery.',
    ctaBn: 'নতুন অ্যারাইভালস',
    ctaEn: 'Explore Arrivals',
    ctaLink: 'new_arrivals',
    image: '/images/hero_urban_streetwear_1796726595929.jpg',
    order: 2,
    active: true,
    updatedAt: NOW,
  },
];

export const DEFAULT_PRODUCTS: Product[] = [
  {
    id: 'sj-aero-tech-jersey-set',
    nameBn: 'এসজে অ্যারো টেকনিক্যাল জার্সি ও শর্টস সেট',
    nameEn: 'SJ Aero Technical Jersey & Shorts Set',
    descriptionBn:
      'হালকা ও দ্রুত-শুকানো মাইক্রো-মেশ ফেব্রিকে তৈরি প্রো-গ্রেড পারফরম্যান্স জার্সি এবং ম্যাচিং রানিং শর্টস। জিম, ফুটবল ও আউটডোর ট্রেনিংয়ের জন্য আদর্শ।',
    descriptionEn:
      'Pro-grade breathable micro-mesh performance jersey and matching running shorts engineered for moisture wicking and unrestricted athletic movement.',
    categorySlug: 'mens-athletic',
    regularPrice: 1850,
    salePrice: 1390,
    wholesalePrice: 1050,
    costPrice: 780,
    discountPercent: 25,
    stock: 48,
    sizes: ['M', 'L', 'XL', 'XXL'],
    colors: ['Obsidian Crimson', 'Charcoal Slate', 'Bone Stone'],
    images: [
      {
        url: '/images/product_tech_jersey_1796726595985.jpg',
        colorName: 'Obsidian Crimson',
        colorHex: '#991B1B',
      },
      {
        url: '/images/product_oversized_hoodie_1796726596424.jpg',
        colorName: 'Charcoal Slate',
        colorHex: '#334155',
      },
      {
        url: '/images/product_sports_sneakers_duffel_1796726596985.jpg',
        colorName: 'Bone Stone',
        colorHex: '#D6D3D1',
      },
    ],
    youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    sections: ['mens', 'new_arrivals', 'best_sellers', 'featured', 'discount_deals'],
    sku: 'SJ-JRS-001',
    active: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'sj-modest-sage-coord',
    nameBn: 'এসজে সেজ লংলাইন অ্যাক্টিভওয়্যার টু-পিস সেট',
    nameEn: 'SJ Sage Longline Activewear Two-Piece Set',
    descriptionBn:
      'নারীদের আরামদায়ক ও মডেস্ট অ্যাক্টিভওয়্যার সেট — স্ট্রেচ ইন্টারলক ফেব্রিক, ফুল-জিপ লংলাইন হুডি ও টেপার্ড ট্র্যাক প্যান্ট।',
    descriptionEn:
      'Tailored modest two-piece activewear crafted from brushed four-way stretch interlock knit featuring a longline zip hoodie and tapered track trousers.',
    categorySlug: 'womens-activewear',
    regularPrice: 2650,
    salePrice: 2150,
    wholesalePrice: 1750,
    costPrice: 1350,
    discountPercent: 19,
    stock: 34,
    sizes: ['S', 'M', 'L', 'XL'],
    colors: ['Sage Olive', 'Charcoal Onyx'],
    images: [
      {
        url: '/images/product_womens_activewear_1796726598168.jpg',
        colorName: 'Sage Olive',
        colorHex: '#78866B',
      },
      {
        url: '/images/hero_athletic_editorial_1796726595281.jpg',
        colorName: 'Charcoal Onyx',
        colorHex: '#1F2937',
      },
    ],
    youtubeUrl: '',
    sections: ['womens', 'new_arrivals', 'featured', 'special'],
    sku: 'SJ-WMN-002',
    active: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'sj-420gsm-drop-hoodie',
    nameBn: 'এসজে ৪২০ জিএসএম ওভারসাইজড ড্রপ-শোল্ডার হুডি',
    nameEn: 'SJ 420GSM Oversized Drop-Shoulder Hoodie',
    descriptionBn:
      '১০০% প্রিমিয়াম কম্বড কটন ফ্লিস দিয়ে তৈরি স্ট্রাকচার্ড ওভারসাইজড হুডি। ডাবল-লাইনড হুড এবং নিখুঁত রিবড কাফ।',
    descriptionEn:
      'Architectural 420GSM heavyweight combed cotton fleece hoodie with double-lined hood, dropped shoulders, and dense ribbed trim.',
    categorySlug: 'streetwear-hoodies',
    regularPrice: 2200,
    salePrice: 1690,
    wholesalePrice: 1350,
    costPrice: 1020,
    discountPercent: 23,
    stock: 60,
    sizes: ['M', 'L', 'XL', 'XXL'],
    colors: ['Deep Charcoal', 'Warm Stone', 'Matte Black'],
    images: [
      {
        url: '/images/product_oversized_hoodie_1796726596424.jpg',
        colorName: 'Deep Charcoal',
        colorHex: '#374151',
      },
      {
        url: '/images/hero_urban_streetwear_1796726595929.jpg',
        colorName: 'Warm Stone',
        colorHex: '#A8A29E',
      },
      {
        url: '/images/product_tech_jersey_1796726595985.jpg',
        colorName: 'Matte Black',
        colorHex: '#111827',
      },
    ],
    youtubeUrl: '',
    sections: ['mens', 'best_sellers', 'trending', 'featured', 'you_may_like'],
    sku: 'SJ-HD-003',
    active: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'sj-velocity-knit-sneaker-pack',
    nameBn: 'এসজে ভেলোসিটি নিট রানিং স্নিকার্স ও ডাফেল প্যাক',
    nameEn: 'SJ Velocity Knit Sneakers & Duffel Combo',
    descriptionBn:
      'আল্ট্রা-লাইট ইভা কুশন সোল ও ব্রিদেবল নিট আপার স্নিকার্সের সাথে ওয়াটার-রেজিস্ট্যান্ট জিম ডাফেল ব্যাগ।',
    descriptionEn:
      'Ultra-lightweight EVA cushioned knit runner paired with our structured water-resistant matte ballistic nylon gym duffel.',
    categorySlug: 'footwear-gear',
    regularPrice: 3800,
    salePrice: 2990,
    wholesalePrice: 2450,
    costPrice: 1950,
    discountPercent: 21,
    stock: 22,
    sizes: ['40', '41', '42', '43', '44'],
    colors: ['Bone Obsidian', 'Stealth Black'],
    images: [
      {
        url: '/images/product_sports_sneakers_duffel_1796726596985.jpg',
        colorName: 'Bone Obsidian',
        colorHex: '#E7E5E4',
      },
      {
        url: '/images/product_oversized_hoodie_1796726596424.jpg',
        colorName: 'Stealth Black',
        colorHex: '#18181B',
      },
    ],
    youtubeUrl: '',
    sections: ['special', 'trending', 'discount_deals', 'you_may_like'],
    sku: 'SJ-FW-004',
    active: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'sj-dhaka-pro-tracksuit',
    nameBn: 'এসজে ঢাকা প্রো টেকনিক্যাল ট্র্যাকস্যুট',
    nameEn: 'SJ Dhaka Pro Technical Tracksuit',
    descriptionBn:
      'সারা বছর পরার উপযোগী উইন্ড-রেজিস্ট্যান্ট ও ৪-ওয়ে স্ট্রেচ টেকনিক্যাল ট্র্যাকস্যুট। সাইড জিপার পকেট এবং স্লিম অ্যাথলেটিক ফিট।',
    descriptionEn:
      'All-season 4-way stretch technical tracksuit featuring concealed zip pockets, articulated knees, and subtle contrast panelling.',
    categorySlug: 'mens-athletic',
    regularPrice: 3200,
    salePrice: 2490,
    wholesalePrice: 1990,
    costPrice: 1540,
    discountPercent: 22,
    stock: 8,
    sizes: ['M', 'L', 'XL'],
    colors: ['Slate Obsidian', 'Crimson Trim'],
    images: [
      {
        url: '/images/hero_athletic_editorial_1796726595281.jpg',
        colorName: 'Slate Obsidian',
        colorHex: '#1E293B',
      },
      {
        url: '/images/product_tech_jersey_1796726595985.jpg',
        colorName: 'Crimson Trim',
        colorHex: '#991B1B',
      },
    ],
    youtubeUrl: '',
    sections: ['mens', 'womens', 'best_sellers', 'special'],
    sku: 'SJ-TS-005',
    active: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'sj-cargo-fleece-joggers',
    nameBn: 'এসজে হেভিওয়েট কার্গো ফ্লিস জগার্স',
    nameEn: 'SJ Heavyweight Cargo Fleece Joggers',
    descriptionBn:
      'রিলাক্সড ফিট কার্গো ট্র্যাক প্যান্ট — ইউটিলিটি সাইড পকেট, ইলাস্টিক অ্যাঙ্কেল কাফ এবং ভারী কটন ফ্লিস ফিনিশ।',
    descriptionEn:
      'Relaxed tapered cargo joggers in brushed cotton fleece with utility bellows pockets and reinforced elastic cuffs.',
    categorySlug: 'streetwear-hoodies',
    regularPrice: 1650,
    salePrice: 1290,
    wholesalePrice: 980,
    costPrice: 740,
    discountPercent: 22,
    stock: 42,
    sizes: ['M', 'L', 'XL', 'XXL'],
    colors: ['Graphite', 'Stone Beige'],
    images: [
      {
        url: '/images/hero_urban_streetwear_1796726595929.jpg',
        colorName: 'Graphite',
        colorHex: '#27272A',
      },
      {
        url: '/images/product_womens_activewear_1796726598168.jpg',
        colorName: 'Stone Beige',
        colorHex: '#A3A380',
      },
    ],
    youtubeUrl: '',
    sections: ['mens', 'womens', 'new_arrivals', 'you_may_like', 'trending'],
    sku: 'SJ-JG-006',
    active: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
];

export const DEFAULT_COUPONS: Coupon[] = [
  {
    code: 'SJ10',
    type: 'percent',
    value: 10,
    minOrder: 1000,
    active: true,
    updatedAt: NOW,
  },
  {
    code: 'FREESHIP',
    type: 'free_delivery',
    value: 0,
    minOrder: 1500,
    active: true,
    updatedAt: NOW,
  },
];

export const DEFAULT_REVIEWS: Review[] = [
  {
    id: 'rev-tanvir-1',
    productId: 'sj-aero-tech-jersey-set',
    userId: 'seed_user_1',
    authorName: 'Tanvir Ahmed · Dhaka',
    rating: 5,
    comment:
      'ফেব্রিকের মান অসাধারণ। দুই কালার একসাথে অর্ডার করেছিলাম, পরদিনই ডেলিভারি পেয়েছি।',
    approved: true,
    createdAt: NOW,
  },
  {
    id: 'rev-nusrat-2',
    productId: 'sj-modest-sage-coord',
    userId: 'seed_user_2',
    authorName: 'Nusrat Jahan · Chattogram',
    rating: 5,
    comment:
      'The sage modest activewear set fits effortlessly and breathes very well during morning runs.',
    approved: true,
    createdAt: NOW,
  },
  {
    id: 'rev-rakib-3',
    productId: 'sj-420gsm-drop-hoodie',
    userId: 'seed_user_3',
    authorName: 'Rakibul Islam · Sylhet',
    rating: 5,
    comment:
      '420 GSM ফ্লিস আসলেই অনেক ভারী ও আরামদায়ক। স্টিচিং একদম এক্সপোর্ট কোয়ালিটির।',
    approved: true,
    createdAt: NOW,
  },
];

export const DEFAULT_SETTINGS: SiteSettings = {
  id: 'main',
  brandName: '𝑺𝑱 𝑺𝒑𝒐𝒓𝒕𝒔',
  logoUrl: 'https://i.imgur.com/ZV2ww0p.png',
  faviconUrl: 'https://i.imgur.com/ZV2ww0p.png',
  primaryColor: '#111827',
  accentColor: '#B91C1C',
  defaultLang: 'bn',
  announcementBn:
    '২,৫০০ টাকার বেশি অর্ডারে সারাদেশে ফ্রি ডেলিভারি · কোড: SJ10 ব্যবহারে ১০% ছাড়',
  announcementEn:
    'Free nationwide delivery on orders over ৳2,500 · Use code SJ10 for 10% off',
  minOrderAmount: 400,
  freeDeliveryThreshold: 2500,
  dhakaDeliveryCharge: 70,
  outsideDhakaCharge: 130,
  districtCharges: { gazipur: 90, narayanganj: 90, savar: 90 },
  lowStockThreshold: 10,
  autoDispatchSteadfast: false,
  cloudflareWorkerUrl: '',
  sections: {
    hero: true,
    categories: true,
    mens: true,
    womens: true,
    new_arrivals: true,
    best_sellers: true,
    special: true,
    featured: true,
    trending: true,
    discount_deals: true,
    you_may_like: true,
    reviews: true,
    social_posts: true,
    newsletter: true,
  },
  paymentConfig: {
    cod: {
      enabled: true,
      instructionsBn: 'পণ্য হাতে পেয়ে ডেলিভারিম্যানের কাছে ক্যাশ পরিশোধ করুন।',
      instructionsEn:
        'Pay in cash directly to the delivery rider upon receiving your parcel.',
    },
    bkash: {
      enabled: true,
      accountNumber: '01789637029',
      accountName: 'SJ Sports bKash',
      instructionsBn: 'বিকাশ Send Money বা Payment করে নিচে Transaction ID দিন।',
      instructionsEn:
        'Send Money or Pay via bKash and enter the Transaction ID below.',
    },
    nagad: {
      enabled: true,
      accountNumber: '01604703820',
      accountName: 'SJ Sports Nagad',
      instructionsBn: 'নগদ নম্বরে পেমেন্ট করে Transaction ID দিন।',
      instructionsEn:
        'Complete payment to our Nagad number and provide your Transaction ID.',
    },
    rocket: {
      enabled: true,
      accountNumber: '01900-000000-5',
      accountName: 'SJ Sports Rocket',
      instructionsBn: 'রকেট অ্যাকাউন্টে পেমেন্ট করে Transaction ID দিন।',
      instructionsEn:
        'Pay to our Rocket account and provide the Transaction ID.',
    },
    bank: {
      enabled: true,
      accountNumber: 'AC: 1234-567890-01 · City Bank (Banani Branch)',
      accountName: 'SJ Sports Bangladesh',
      instructionsBn: 'ব্যাংক ট্রান্সফার / BEFTN রেফারেন্স নম্বর নিচে লিখুন।',
      instructionsEn:
        'Enter your bank transfer reference / slip number below.',
    },
  },
  socialConfig: {
    whatsapp: '8801604703820',
    facebook: 'https://www.facebook.com/profile.php?id=61582416454164',
    tiktok: 'https://www.tiktok.com/@msafashion20?_r=1&_t=ZS-9C3VcqcfDwy',
    instagram: 'https://instagram.com',
    youtube: 'https://youtube.com/@msfashion20?si=FQeeDNKdNXFfzoZb',
  },
  socialPosts: [
    {
      id: 'soc-1',
      platform: 'youtube',
      titleBn: 'ঢাকা রুফটপ ক্যাম্পেইন লুকবুক',
      titleEn: 'Dhaka Rooftop Campaign Lookbook',
      image: '/images/hero_athletic_editorial_1796726595281.jpg',
      link: 'https://youtube.com/@msfashion20?si=FQeeDNKdNXFfzoZb',
    },
    {
      id: 'soc-2',
      platform: 'tiktok',
      titleBn: '৪২০ জিএসএম ফ্লিস আনবক্সিং',
      titleEn: '420GSM Fleece Heavyweight Unboxing',
      image: '/images/product_oversized_hoodie_1796726596424.jpg',
      link: 'https://www.tiktok.com/@msafashion20?_r=1&_t=ZS-9C3VcqcfDwy',
    },
    {
      id: 'soc-3',
      platform: 'facebook',
      titleBn: 'নতুন উইমেন্স সেজ কালেকশন',
      titleEn: 'New Women Sage Activewear Drop',
      image: '/images/product_womens_activewear_1796726598168.jpg',
      link: 'https://www.facebook.com/profile.php?id=61582416454164',
    },
  ],
  updatedAt: NOW,
};
