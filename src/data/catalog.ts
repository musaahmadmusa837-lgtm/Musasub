export type NetworkId = 'MTN' | 'AIRTEL' | 'GLO' | '9MOBILE';
export type DataCategory = 'SME' | 'Corporate Gifting' | 'Direct';

export interface DataPlan {
  id: string;
  network: NetworkId;
  category: DataCategory;
  name: string;
  size: string;
  validity: string;
  price: number;
  resellerPrice: number;
}

export interface CableBouquet {
  id: string;
  provider: 'DSTV' | 'GOTV' | 'STARTIMES';
  name: string;
  price: number;
  validity: string;
}

export interface DiscoProvider {
  id: string;
  code: string;
  name: string;
  shortName: string;
  minAmount: number;
}

export interface ExamProduct {
  id: 'WAEC' | 'NECO' | 'NABTEB';
  name: string;
  fullName: string;
  price: number;
}

export const NETWORKS: {
  id: NetworkId;
  name: string;
  airtimeDiscountPct: number;
  cashConversionRatePct: number;
  accentHex: string;
  badgeText: string;
}[] = [
  {
    id: 'MTN',
    name: 'MTN Nigeria',
    airtimeDiscountPct: 2,
    cashConversionRatePct: 80,
    accentHex: '#F59E0B',
    badgeText: 'MTN',
  },
  {
    id: 'AIRTEL',
    name: 'Airtel Nigeria',
    airtimeDiscountPct: 2.5,
    cashConversionRatePct: 78,
    accentHex: '#EF4444',
    badgeText: 'AIRTEL',
  },
  {
    id: 'GLO',
    name: 'Globacom (Glo)',
    airtimeDiscountPct: 3,
    cashConversionRatePct: 75,
    accentHex: '#10B981',
    badgeText: 'GLO',
  },
  {
    id: '9MOBILE',
    name: '9mobile',
    airtimeDiscountPct: 3.5,
    cashConversionRatePct: 72,
    accentHex: '#65A30D',
    badgeText: '9MOB',
  },
];

const PREFIX_MAP: { prefix: string; network: NetworkId }[] = [
  // MTN
  { prefix: '07025', network: 'MTN' },
  { prefix: '07026', network: 'MTN' },
  { prefix: '0803', network: 'MTN' },
  { prefix: '0806', network: 'MTN' },
  { prefix: '0703', network: 'MTN' },
  { prefix: '0706', network: 'MTN' },
  { prefix: '0704', network: 'MTN' },
  { prefix: '0813', network: 'MTN' },
  { prefix: '0816', network: 'MTN' },
  { prefix: '0810', network: 'MTN' },
  { prefix: '0814', network: 'MTN' },
  { prefix: '0903', network: 'MTN' },
  { prefix: '0906', network: 'MTN' },
  { prefix: '0913', network: 'MTN' },
  { prefix: '0916', network: 'MTN' },
  // Airtel
  { prefix: '0802', network: 'AIRTEL' },
  { prefix: '0808', network: 'AIRTEL' },
  { prefix: '0708', network: 'AIRTEL' },
  { prefix: '0701', network: 'AIRTEL' },
  { prefix: '0812', network: 'AIRTEL' },
  { prefix: '0901', network: 'AIRTEL' },
  { prefix: '0902', network: 'AIRTEL' },
  { prefix: '0904', network: 'AIRTEL' },
  { prefix: '0907', network: 'AIRTEL' },
  { prefix: '0911', network: 'AIRTEL' },
  { prefix: '0912', network: 'AIRTEL' },
  // Glo
  { prefix: '0805', network: 'GLO' },
  { prefix: '0807', network: 'GLO' },
  { prefix: '0705', network: 'GLO' },
  { prefix: '0815', network: 'GLO' },
  { prefix: '0811', network: 'GLO' },
  { prefix: '0905', network: 'GLO' },
  { prefix: '0915', network: 'GLO' },
  // 9mobile
  { prefix: '0809', network: '9MOBILE' },
  { prefix: '0818', network: '9MOBILE' },
  { prefix: '0817', network: '9MOBILE' },
  { prefix: '0909', network: '9MOBILE' },
  { prefix: '0908', network: '9MOBILE' },
];

export function normalizeNigerianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('234') && digits.length >= 13) {
    return '0' + digits.slice(3, 13);
  }
  return digits.slice(0, 11);
}

export function detectNetworkFromPhone(phone: string): NetworkId | null {
  const normalized = normalizeNigerianPhone(phone);
  if (normalized.length < 4) return null;
  for (const item of PREFIX_MAP) {
    if (normalized.startsWith(item.prefix)) {
      return item.network;
    }
  }
  return null;
}

export const DATA_PLANS: DataPlan[] = [
  // MTN SME
  { id: 'mtn-sme-500mb', network: 'MTN', category: 'SME', name: 'MTN 500MB SME', size: '500MB', validity: '30 Days', price: 145, resellerPrice: 140 },
  { id: 'mtn-sme-1gb', network: 'MTN', category: 'SME', name: 'MTN 1GB SME', size: '1GB', validity: '30 Days', price: 270, resellerPrice: 260 },
  { id: 'mtn-sme-2gb', network: 'MTN', category: 'SME', name: 'MTN 2GB SME', size: '2GB', validity: '30 Days', price: 540, resellerPrice: 520 },
  { id: 'mtn-sme-3gb', network: 'MTN', category: 'SME', name: 'MTN 3GB SME', size: '3GB', validity: '30 Days', price: 810, resellerPrice: 780 },
  { id: 'mtn-sme-5gb', network: 'MTN', category: 'SME', name: 'MTN 5GB SME', size: '5GB', validity: '30 Days', price: 1350, resellerPrice: 1300 },
  { id: 'mtn-sme-10gb', network: 'MTN', category: 'SME', name: 'MTN 10GB SME', size: '10GB', validity: '30 Days', price: 2700, resellerPrice: 2600 },
  // MTN Corporate Gifting
  { id: 'mtn-cg-1gb', network: 'MTN', category: 'Corporate Gifting', name: 'MTN 1GB Corporate', size: '1GB', validity: '30 Days', price: 285, resellerPrice: 275 },
  { id: 'mtn-cg-2gb', network: 'MTN', category: 'Corporate Gifting', name: 'MTN 2GB Corporate', size: '2GB', validity: '30 Days', price: 570, resellerPrice: 550 },
  { id: 'mtn-cg-5gb', network: 'MTN', category: 'Corporate Gifting', name: 'MTN 5GB Corporate', size: '5GB', validity: '30 Days', price: 1425, resellerPrice: 1380 },
  // MTN Direct
  { id: 'mtn-dir-1.5gb', network: 'MTN', category: 'Direct', name: 'MTN 1.5GB Direct Monthly', size: '1.5GB', validity: '30 Days', price: 1180, resellerPrice: 1150 },
  { id: 'mtn-dir-4.5gb', network: 'MTN', category: 'Direct', name: 'MTN 4.5GB Direct Monthly', size: '4.5GB', validity: '30 Days', price: 2450, resellerPrice: 2400 },

  // Airtel SME & Corporate Gifting
  { id: 'airtel-cg-500mb', network: 'AIRTEL', category: 'Corporate Gifting', name: 'Airtel 500MB Corporate', size: '500MB', validity: '30 Days', price: 145, resellerPrice: 140 },
  { id: 'airtel-cg-1gb', network: 'AIRTEL', category: 'Corporate Gifting', name: 'Airtel 1GB Corporate', size: '1GB', validity: '30 Days', price: 280, resellerPrice: 270 },
  { id: 'airtel-cg-2gb', network: 'AIRTEL', category: 'Corporate Gifting', name: 'Airtel 2GB Corporate', size: '2GB', validity: '30 Days', price: 560, resellerPrice: 540 },
  { id: 'airtel-cg-5gb', network: 'AIRTEL', category: 'Corporate Gifting', name: 'Airtel 5GB Corporate', size: '5GB', validity: '30 Days', price: 1400, resellerPrice: 1350 },
  { id: 'airtel-cg-10gb', network: 'AIRTEL', category: 'Corporate Gifting', name: 'Airtel 10GB Corporate', size: '10GB', validity: '30 Days', price: 2800, resellerPrice: 2720 },
  { id: 'airtel-sme-1gb', network: 'AIRTEL', category: 'SME', name: 'Airtel 1GB SME', size: '1GB', validity: '7 Days', price: 320, resellerPrice: 305 },
  { id: 'airtel-dir-3gb', network: 'AIRTEL', category: 'Direct', name: 'Airtel 3GB Direct', size: '3GB', validity: '30 Days', price: 1580, resellerPrice: 1530 },

  // Glo
  { id: 'glo-cg-500mb', network: 'GLO', category: 'Corporate Gifting', name: 'Glo 500MB Corporate', size: '500MB', validity: '30 Days', price: 140, resellerPrice: 135 },
  { id: 'glo-cg-1gb', network: 'GLO', category: 'Corporate Gifting', name: 'Glo 1GB Corporate', size: '1GB', validity: '30 Days', price: 265, resellerPrice: 255 },
  { id: 'glo-cg-2gb', network: 'GLO', category: 'Corporate Gifting', name: 'Glo 2GB Corporate', size: '2GB', validity: '30 Days', price: 530, resellerPrice: 510 },
  { id: 'glo-cg-5gb', network: 'GLO', category: 'Corporate Gifting', name: 'Glo 5GB Corporate', size: '5GB', validity: '30 Days', price: 1325, resellerPrice: 1280 },
  { id: 'glo-dir-3.9gb', network: 'GLO', category: 'Direct', name: 'Glo 3.9GB Direct', size: '3.9GB', validity: '30 Days', price: 980, resellerPrice: 950 },
  { id: 'glo-dir-7.5gb', network: 'GLO', category: 'Direct', name: 'Glo 7.5GB Direct', size: '7.5GB', validity: '30 Days', price: 1950, resellerPrice: 1900 },

  // 9mobile
  { id: '9mob-cg-500mb', network: '9MOBILE', category: 'Corporate Gifting', name: '9mobile 500MB Corporate', size: '500MB', validity: '30 Days', price: 130, resellerPrice: 125 },
  { id: '9mob-cg-1gb', network: '9MOBILE', category: 'Corporate Gifting', name: '9mobile 1GB Corporate', size: '1GB', validity: '30 Days', price: 220, resellerPrice: 210 },
  { id: '9mob-cg-2gb', network: '9MOBILE', category: 'Corporate Gifting', name: '9mobile 2GB Corporate', size: '2GB', validity: '30 Days', price: 440, resellerPrice: 420 },
  { id: '9mob-cg-5gb', network: '9MOBILE', category: 'Corporate Gifting', name: '9mobile 5GB Corporate', size: '5GB', validity: '30 Days', price: 1100, resellerPrice: 1050 },
  { id: '9mob-dir-4.5gb', network: '9MOBILE', category: 'Direct', name: '9mobile 4.5GB Direct', size: '4.5GB', validity: '30 Days', price: 1920, resellerPrice: 1870 },
];

export const CABLE_BOUQUETS: CableBouquet[] = [
  { id: 'dstv-padi', provider: 'DSTV', name: 'DStv Padi', price: 3600, validity: '1 Month' },
  { id: 'dstv-yanga', provider: 'DSTV', name: 'DStv Yanga', price: 5100, validity: '1 Month' },
  { id: 'dstv-confam', provider: 'DSTV', name: 'DStv Confam', price: 9300, validity: '1 Month' },
  { id: 'dstv-compact', provider: 'DSTV', name: 'DStv Compact', price: 15700, validity: '1 Month' },
  { id: 'dstv-compact-plus', provider: 'DSTV', name: 'DStv Compact Plus', price: 25000, validity: '1 Month' },
  { id: 'dstv-premium', provider: 'DSTV', name: 'DStv Premium', price: 37000, validity: '1 Month' },

  { id: 'gotv-smallie', provider: 'GOTV', name: 'GOtv Smallie', price: 1575, validity: '1 Month' },
  { id: 'gotv-jinja', provider: 'GOTV', name: 'GOtv Jinja', price: 3300, validity: '1 Month' },
  { id: 'gotv-jolli', provider: 'GOTV', name: 'GOtv Jolli', price: 4850, validity: '1 Month' },
  { id: 'gotv-max', provider: 'GOTV', name: 'GOtv Max', price: 7200, validity: '1 Month' },
  { id: 'gotv-supa', provider: 'GOTV', name: 'GOtv Supa', price: 9600, validity: '1 Month' },
  { id: 'gotv-supa-plus', provider: 'GOTV', name: 'GOtv Supa Plus', price: 15700, validity: '1 Month' },

  { id: 'startimes-nova', provider: 'STARTIMES', name: 'StarTimes Nova', price: 1700, validity: '1 Month' },
  { id: 'startimes-basic', provider: 'STARTIMES', name: 'StarTimes Basic', price: 3300, validity: '1 Month' },
  { id: 'startimes-smart', provider: 'STARTIMES', name: 'StarTimes Smart', price: 4200, validity: '1 Month' },
  { id: 'startimes-classic', provider: 'STARTIMES', name: 'StarTimes Classic', price: 5500, validity: '1 Month' },
  { id: 'startimes-super', provider: 'STARTIMES', name: 'StarTimes Super', price: 8200, validity: '1 Month' },
];

export const DISCOS: DiscoProvider[] = [
  { id: 'ikedc', code: 'ikeja-electric', name: 'Ikeja Electric (IKEDC)', shortName: 'IKEDC', minAmount: 1000 },
  { id: 'ekedc', code: 'eko-electric', name: 'Eko Electric (EKEDC)', shortName: 'EKEDC', minAmount: 1000 },
  { id: 'aedc', code: 'abuja-electric', name: 'Abuja Electricity (AEDC)', shortName: 'AEDC', minAmount: 1000 },
  { id: 'kedco', code: 'kano-electric', name: 'Kano Electricity (KEDCO)', shortName: 'KEDCO', minAmount: 1000 },
  { id: 'jed', code: 'jos-electric', name: 'Jos Electricity (JED)', shortName: 'JED', minAmount: 1000 },
  { id: 'ibedc', code: 'ibadan-electric', name: 'Ibadan Electricity (IBEDC)', shortName: 'IBEDC', minAmount: 1000 },
  { id: 'phed', code: 'portharcourt-electric', name: 'Port Harcourt Electric (PHED)', shortName: 'PHED', minAmount: 1000 },
  { id: 'kaedco', code: 'kaduna-electric', name: 'Kaduna Electric (KAEDCO)', shortName: 'KAEDCO', minAmount: 1000 },
  { id: 'eedc', code: 'enugu-electric', name: 'Enugu Electricity (EEDC)', shortName: 'EEDC', minAmount: 1000 },
  { id: 'bedc', code: 'benin-electric', name: 'Benin Electricity (BEDC)', shortName: 'BEDC', minAmount: 1000 },
];

export const EXAM_PRODUCTS: ExamProduct[] = [
  { id: 'WAEC', name: 'WAEC Result Checker', fullName: 'West African Examinations Council e-PIN', price: 3450 },
  { id: 'NECO', name: 'NECO Result Token', fullName: 'National Examinations Council Result Token', price: 1200 },
  { id: 'NABTEB', name: 'NABTEB Result PIN', fullName: 'National Business & Technical Exams Board PIN', price: 950 },
];

export function formatNaira(amount: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
