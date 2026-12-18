import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  GraduationCap,
  Loader2,
  MessageSquare,
  PhoneCall,
  ShieldCheck,
  Tv,
  Wifi,
  Zap,
} from 'lucide-react';
import {
  CABLE_BOUQUETS,
  DATA_PLANS,
  detectNetworkFromPhone,
  DISCOS,
  EXAM_PRODUCTS,
  formatNaira,
  NETWORKS,
  normalizeNigerianPhone,
} from '../data/catalog';
import type { DataCategory, NetworkId } from '../data/catalog';
import { recordAirtimeToCashCredit, recordWalletPurchase } from '../lib/firestoreService';
import type { TransactionRecord, TransactionType, UserPrivateProfile, WalletSummary } from '../types';
import { NetworkBadge } from './NetworkBadge';
import { PinModal } from './PinModal';

export type ServiceTab = 'data' | 'airtime' | 'cable' | 'electricity' | 'exam' | 'airtime_to_cash' | 'bulk_sms';

interface ServicesViewProps {
  activeService: ServiceTab;
  onSelectService: (service: ServiceTab) => void;
  uid: string;
  profile: UserPrivateProfile;
  wallet: WalletSummary;
  onOpenFundWallet: () => void;
  onPurchaseSuccess: (tx: TransactionRecord) => void;
}

interface PendingOrder {
  type: TransactionType;
  category: string;
  provider: string;
  planId?: string;
  planName: string;
  recipient: string;
  customerName?: string;
  amount: number;
  discount: number;
  netAmount: number;
  meterType?: 'prepaid' | 'postpaid';
  isCredit?: boolean;
}

const SERVICE_TABS: { id: ServiceTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'data', label: 'Buy Data', icon: Wifi },
  { id: 'airtime', label: 'Airtime', icon: PhoneCall },
  { id: 'cable', label: 'Cable TV', icon: Tv },
  { id: 'electricity', label: 'Electricity', icon: Zap },
  { id: 'exam', label: 'Exam Pins', icon: GraduationCap },
  { id: 'airtime_to_cash', label: 'Airtime2Cash', icon: ArrowLeftRight },
  { id: 'bulk_sms', label: 'Bulk SMS', icon: MessageSquare },
];

export function ServicesView({
  activeService,
  onSelectService,
  uid,
  profile,
  wallet,
  onOpenFundWallet,
  onPurchaseSuccess,
}: ServicesViewProps) {
  // Data & Airtime state
  const [network, setNetwork] = useState<NetworkId>('MTN');
  const [autoDetected, setAutoDetected] = useState<NetworkId | null>(null);
  const [phone, setPhone] = useState('');
  const [dataCategory, setDataCategory] = useState<DataCategory>('SME');
  const [selectedPlanId, setSelectedPlanId] = useState<string>('mtn-sme-1gb');
  const [airtimeAmount, setAirtimeAmount] = useState('500');

  // Cable TV state
  const [cableProvider, setCableProvider] = useState<'DSTV' | 'GOTV' | 'STARTIMES'>('DSTV');
  const [iucNumber, setIucNumber] = useState('');
  const [selectedBouquetId, setSelectedBouquetId] = useState('dstv-yanga');
  const [cableCustomerName, setCableCustomerName] = useState('');

  // Electricity state
  const [discoId, setDiscoId] = useState(DISCOS[0].id);
  const [meterType, setMeterType] = useState<'prepaid' | 'postpaid'>('prepaid');
  const [meterNumber, setMeterNumber] = useState('');
  const [elecAmount, setElecAmount] = useState('5000');
  const [elecCustomerName, setElecCustomerName] = useState('');

  // Exam state
  const [examBoard, setExamBoard] = useState<'WAEC' | 'NECO' | 'NABTEB'>('WAEC');
  const [examQty, setExamQty] = useState(1);

  // Airtime to Cash & Bulk SMS
  const [a2cAmount, setA2cAmount] = useState('2000');
  const [smsSenderId, setSmsSenderId] = useState('Musasub');
  const [smsRecipients, setSmsRecipients] = useState('');
  const [smsMessage, setSmsMessage] = useState('');

  // Shared UI state
  const [verifying, setVerifying] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [pendingOrder, setPendingOrder] = useState<PendingOrder | null>(null);

  const filteredDataPlans = useMemo(() => {
    const matches = DATA_PLANS.filter((p) => p.network === network && p.category === dataCategory);
    return matches.length > 0 ? matches : DATA_PLANS.filter((p) => p.network === network);
  }, [network, dataCategory]);

  const activeDataPlan = useMemo(
    () => filteredDataPlans.find((p) => p.id === selectedPlanId) || filteredDataPlans[0],
    [filteredDataPlans, selectedPlanId]
  );

  const filteredBouquets = useMemo(
    () => CABLE_BOUQUETS.filter((b) => b.provider === cableProvider),
    [cableProvider]
  );

  const activeBouquet = useMemo(
    () => filteredBouquets.find((b) => b.id === selectedBouquetId) || filteredBouquets[0],
    [filteredBouquets, selectedBouquetId]
  );

  const handlePhoneChange = (value: string) => {
    setPhone(value);
    const detected = detectNetworkFromPhone(value);
    setAutoDetected(detected);
    if (detected && detected !== network) {
      setNetwork(detected);
      const firstPlan = DATA_PLANS.find((p) => p.network === detected && p.category === dataCategory)
        || DATA_PLANS.find((p) => p.network === detected);
      if (firstPlan) setSelectedPlanId(firstPlan.id);
    }
  };

  const handleVerifyCustomer = async (kind: 'cable' | 'electricity') => {
    setError('');
    setVerifying(true);
    try {
      const billNumber = kind === 'cable' ? iucNumber : meterNumber;
      const providerCode = kind === 'cable' ? cableProvider : DISCOS.find((d) => d.id === discoId)?.code || discoId;
      const res = await fetch('/api/vtu/verify-customer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceCategory: kind,
          providerCode,
          billNumber,
          meterType: kind === 'electricity' ? meterType : undefined,
        }),
      });
      const json = (await res.json()) as { customerName?: string; error?: string };
      if (!res.ok || !json.customerName) {
        throw new Error(json.error || 'Verification failed.');
      }
      if (kind === 'cable') {
        setCableCustomerName(json.customerName);
      } else {
        setElecCustomerName(json.customerName);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify customer.');
    } finally {
      setVerifying(false);
    }
  };

  const initiateOrder = (order: PendingOrder) => {
    setError('');
    if (!order.isCredit && wallet.balance < order.netAmount) {
      setError(
        `Insufficient wallet balance (${formatNaira(wallet.balance)} available, ${formatNaira(order.netAmount)} required).`
      );
      return;
    }
    setPendingOrder(order);
  };

  const handleAuthorizedExecution = async () => {
    if (!pendingOrder) return;
    const order = pendingOrder;
    setPendingOrder(null);
    setSubmitting(true);
    setError('');

    try {
      const resp = await fetch('/api/vtu/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: order.type,
          provider: order.provider,
          planId: order.planId,
          recipient: order.recipient,
          amount: order.amount,
          customerName: order.customerName,
          meterType: order.meterType,
        }),
      });
      const json = (await resp.json()) as {
        error?: string;
        reference?: string;
        planName?: string;
        amount?: number;
        discount?: number;
        netAmount?: number;
        tokenOrPin?: string;
      };
      if (!resp.ok) {
        throw new Error(json.error || 'VTU request failed.');
      }

      let savedTx: TransactionRecord;
      if (order.isCredit) {
        savedTx = await recordAirtimeToCashCredit({
          uid,
          provider: order.provider,
          senderPhone: order.recipient,
          airtimeAmount: order.amount,
          payoutAmount: json.netAmount ?? order.netAmount,
          reference: json.reference || `A2C-${Date.now()}`,
        });
      } else {
        savedTx = await recordWalletPurchase({
          uid,
          type: order.type,
          category: order.category,
          provider: order.provider,
          planName: json.planName || order.planName,
          recipient: order.recipient,
          customerName: order.customerName,
          amount: json.amount ?? order.amount,
          discount: json.discount ?? order.discount,
          netAmount: json.netAmount ?? order.netAmount,
          reference: json.reference || `MSB-${Date.now()}`,
          tokenOrPin: json.tokenOrPin || '',
        });
      }
      onPurchaseSuccess(savedTx);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transaction failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const netConfig = NETWORKS.find((n) => n.id === network) || NETWORKS[0];
  const numericAirtime = Number(airtimeAmount) || 0;
  const airtimeDiscount = Math.round((numericAirtime * netConfig.airtimeDiscountPct) / 100);
  const netAirtimePay = Math.max(0, numericAirtime - airtimeDiscount);

  const selectedExam = EXAM_PRODUCTS.find((e) => e.id === examBoard) || EXAM_PRODUCTS[0];
  const selectedDisco = DISCOS.find((d) => d.id === discoId) || DISCOS[0];

  const smsRecipientList = smsRecipients
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 10);
  const smsPages = Math.max(1, Math.ceil(smsMessage.length / 160));
  const smsTotalCost = Math.max(1, smsRecipientList.length) * smsPages * 4;

  return (
    <div className="space-y-6">
      {/* Service Selector Ribbon */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {SERVICE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeService === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                onSelectService(tab.id);
                setError('');
              }}
              className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          {error.toLowerCase().includes('insufficient') && (
            <button
              type="button"
              onClick={onOpenFundWallet}
              className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
            >
              Fund Wallet
            </button>
          )}
        </div>
      )}

      {/* BUY DATA */}
      {activeService === 'data' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Buy Cheap Data Bundle</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Auto-detects MTN, Airtel, Glo, or 9mobile from Nigerian phone numbers
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Recipient Phone Number
                </label>
                {autoDetected && (
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    Detected: {autoDetected}
                  </span>
                )}
              </div>
              <input
                type="tel"
                value={phone}
                onChange={(e) => handlePhoneChange(e.target.value)}
                placeholder="0803 123 4567"
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-base font-semibold font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                Select Network
              </label>
              <div className="grid grid-cols-4 gap-2.5">
                {NETWORKS.map((net) => (
                  <button
                    key={net.id}
                    type="button"
                    onClick={() => {
                      setNetwork(net.id);
                      const first = DATA_PLANS.find((p) => p.network === net.id && p.category === dataCategory)
                        || DATA_PLANS.find((p) => p.network === net.id);
                      if (first) setSelectedPlanId(first.id);
                    }}
                    className={`min-h-[64px] p-2 rounded-xl border flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      network === net.id
                        ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <NetworkBadge provider={net.id} size="sm" />
                    <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">{net.id}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                Plan Type
              </label>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {(['SME', 'Corporate Gifting', 'Direct'] as DataCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setDataCategory(cat);
                      const first = DATA_PLANS.find((p) => p.network === network && p.category === cat);
                      if (first) setSelectedPlanId(first.id);
                    }}
                    className={`flex-1 min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      dataCategory === cat
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                Choose Data Bundle
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {filteredDataPlans.map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedPlanId(plan.id)}
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      activeDataPlan?.id === plan.id
                        ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="text-base font-extrabold text-slate-900 dark:text-white">{plan.size}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {plan.category} · {plan.validity}
                    </div>
                    <div className="mt-2 text-sm font-bold font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {formatNaira(plan.price)}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col justify-between space-y-5 h-fit">
            <div className="space-y-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Order Summary</h3>
              <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                <div className="py-2.5 flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Network</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">{network}</dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Bundle</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">{activeDataPlan?.name}</dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Recipient</dt>
                  <dd className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                    {normalizeNigerianPhone(phone) || 'Not entered'}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Total Payable</dt>
                  <dd className="font-mono text-lg font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {activeDataPlan ? formatNaira(activeDataPlan.price) : '₦0.00'}
                  </dd>
                </div>
              </dl>
            </div>
            <button
              type="button"
              disabled={submitting || !activeDataPlan}
              onClick={() => {
                const clean = normalizeNigerianPhone(phone);
                if (!/^0\d{10}$/.test(clean)) {
                  setError('Enter a valid 11-digit Nigerian phone number (e.g. 08031234567).');
                  return;
                }
                if (!activeDataPlan) return;
                initiateOrder({
                  type: 'data',
                  category: 'Data Bundle',
                  provider: network,
                  planId: activeDataPlan.id,
                  planName: activeDataPlan.name,
                  recipient: clean,
                  amount: activeDataPlan.price,
                  discount: 0,
                  netAmount: activeDataPlan.price,
                });
              }}
              className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              {submitting ? 'Delivering Data...' : 'Buy Data Now'}
            </button>
          </div>
        </div>
      )}

      {/* BUY AIRTIME */}
      {activeService === 'airtime' && (
        <div className="max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Instant Airtime VTU</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Save up to 3.5% discount on every airtime recharge across Nigeria
            </p>
          </div>

          <div className="grid grid-cols-4 gap-2.5">
            {NETWORKS.map((net) => (
              <button
                key={net.id}
                type="button"
                onClick={() => setNetwork(net.id)}
                className={`min-h-[64px] p-2 rounded-xl border flex flex-col items-center justify-center gap-1 cursor-pointer ${
                  network === net.id
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <NetworkBadge provider={net.id} size="sm" />
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  {net.airtimeDiscountPct}% off
                </span>
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Phone Number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => handlePhoneChange(e.target.value)}
              placeholder="0803 123 4567"
              className="w-full min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-base font-semibold font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Amount (NGN)
            </label>
            <div className="flex flex-wrap gap-2 mb-3">
              {[100, 200, 500, 1000, 2000, 5000].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAirtimeAmount(String(val))}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold font-mono tabular-nums cursor-pointer ${
                    Number(airtimeAmount) === val
                      ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  ₦{val.toLocaleString('en-NG')}
                </button>
              ))}
            </div>
            <input
              type="number"
              min={50}
              max={50000}
              value={airtimeAmount}
              onChange={(e) => setAirtimeAmount(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Instant Cashback ({netConfig.airtimeDiscountPct}%)</span>
              <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                -{formatNaira(airtimeDiscount)} (Pay {formatNaira(netAirtimePay)})
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              const clean = normalizeNigerianPhone(phone);
              if (!/^0\d{10}$/.test(clean)) {
                setError('Enter a valid 11-digit Nigerian phone number.');
                return;
              }
              if (numericAirtime < 50 || numericAirtime > 50000) {
                setError('Airtime amount must be between ₦50 and ₦50,000.');
                return;
              }
              initiateOrder({
                type: 'airtime',
                category: 'Airtime VTU',
                provider: network,
                planName: `${network} ₦${numericAirtime} Airtime`,
                recipient: clean,
                amount: numericAirtime,
                discount: airtimeDiscount,
                netAmount: netAirtimePay,
              });
            }}
            className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <PhoneCall className="w-4 h-4" />}
            Buy Airtime ({formatNaira(netAirtimePay)})
          </button>
        </div>
      )}

      {/* CABLE TV */}
      {activeService === 'cable' && (
        <div className="max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Cable TV Subscription</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Verify your DStv, GOtv, or StarTimes Smartcard / IUC before payment
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {(['DSTV', 'GOTV', 'STARTIMES'] as const).map((prov) => (
              <button
                key={prov}
                type="button"
                onClick={() => {
                  setCableProvider(prov);
                  setCableCustomerName('');
                  const first = CABLE_BOUQUETS.find((b) => b.provider === prov);
                  if (first) setSelectedBouquetId(first.id);
                }}
                className={`min-h-[48px] rounded-xl border text-xs font-bold cursor-pointer ${
                  cableProvider === prov
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {prov}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Smartcard / IUC Number
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={iucNumber}
                onChange={(e) => {
                  setIucNumber(e.target.value.replace(/\D/g, ''));
                  setCableCustomerName('');
                }}
                placeholder="e.g. 7031984210"
                className="flex-1 min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="button"
                disabled={verifying}
                onClick={() => handleVerifyCustomer('cable')}
                className="min-h-[48px] px-4 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                {verifying ? 'Verifying...' : 'Verify IUC'}
              </button>
            </div>
            {cableCustomerName && (
              <div className="mt-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Verified Owner: <strong>{cableCustomerName}</strong>
                </span>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Select Bouquet
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filteredBouquets.map((bq) => (
                <button
                  key={bq.id}
                  type="button"
                  onClick={() => setSelectedBouquetId(bq.id)}
                  className={`p-3.5 rounded-xl border text-left flex items-center justify-between cursor-pointer ${
                    activeBouquet?.id === bq.id
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">{bq.name}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{bq.validity}</div>
                  </div>
                  <div className="text-sm font-bold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatNaira(bq.price)}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={submitting || !activeBouquet}
            onClick={() => {
              if (!cableCustomerName) {
                setError('Please verify your Smartcard / IUC number first.');
                return;
              }
              if (!activeBouquet) return;
              initiateOrder({
                type: 'cable',
                category: 'Cable TV',
                provider: cableProvider,
                planId: activeBouquet.id,
                planName: activeBouquet.name,
                recipient: iucNumber,
                customerName: cableCustomerName,
                amount: activeBouquet.price,
                discount: 0,
                netAmount: activeBouquet.price,
              });
            }}
            className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Tv className="w-4 h-4" />}
            Renew {activeBouquet?.name} ({activeBouquet ? formatNaira(activeBouquet.price) : ''})
          </button>
        </div>
      )}

      {/* ELECTRICITY */}
      {activeService === 'electricity' && (
        <div className="max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Electricity Bill &amp; Token</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Instant prepaid token generation &amp; postpaid bill settlement across all Nigerian DisCos
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Distribution Company (DisCo)
              </label>
              <select
                value={discoId}
                onChange={(e) => {
                  setDiscoId(e.target.value);
                  setElecCustomerName('');
                }}
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {DISCOS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Meter Type
              </label>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {(['prepaid', 'postpaid'] as const).map((mType) => (
                  <button
                    key={mType}
                    type="button"
                    onClick={() => setMeterType(mType)}
                    className={`flex-1 min-h-[40px] rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                      meterType === mType
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {mType}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Meter Number
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={meterNumber}
                onChange={(e) => {
                  setMeterNumber(e.target.value.replace(/\D/g, ''));
                  setElecCustomerName('');
                }}
                placeholder="e.g. 45029184721"
                className="flex-1 min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="button"
                disabled={verifying}
                onClick={() => handleVerifyCustomer('electricity')}
                className="min-h-[48px] px-4 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                {verifying ? 'Checking...' : 'Verify Meter'}
              </button>
            </div>
            {elecCustomerName && (
              <div className="mt-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Meter Owner: <strong>{elecCustomerName}</strong>
                </span>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Amount (Minimum {formatNaira(selectedDisco.minAmount)})
            </label>
            <input
              type="number"
              min={selectedDisco.minAmount}
              value={elecAmount}
              onChange={(e) => setElecAmount(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              if (!elecCustomerName) {
                setError('Please verify your meter number before paying.');
                return;
              }
              const amt = Number(elecAmount) || 0;
              if (amt < selectedDisco.minAmount) {
                setError(`Minimum amount for ${selectedDisco.shortName} is ${formatNaira(selectedDisco.minAmount)}.`);
                return;
              }
              initiateOrder({
                type: 'electricity',
                category: 'Electricity',
                provider: selectedDisco.id,
                planName: `${selectedDisco.shortName} ${meterType === 'prepaid' ? 'Prepaid' : 'Postpaid'}`,
                recipient: meterNumber,
                customerName: elecCustomerName,
                amount: amt,
                discount: 0,
                netAmount: amt,
                meterType,
              });
            }}
            className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
            Generate Token ({formatNaira(Number(elecAmount) || 0)})
          </button>
        </div>
      )}

      {/* EXAM PINS */}
      {activeService === 'exam' && (
        <div className="max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Exam Result Checker PINs</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Instant WAEC, NECO, and NABTEB e-PINs delivered straight to your receipt
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {EXAM_PRODUCTS.map((exam) => (
              <button
                key={exam.id}
                type="button"
                onClick={() => setExamBoard(exam.id)}
                className={`p-4 rounded-xl border text-left cursor-pointer ${
                  examBoard === exam.id
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="text-sm font-extrabold text-slate-900 dark:text-white">{exam.id}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{exam.name}</div>
                <div className="mt-2 text-sm font-bold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatNaira(exam.price)}
                </div>
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Quantity (1–10 PINs)
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={examQty}
              onChange={(e) => setExamQty(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
              className="w-full min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              const total = selectedExam.price * examQty;
              initiateOrder({
                type: 'exam',
                category: 'Exam PIN',
                provider: selectedExam.id,
                planName: `${selectedExam.name} × ${examQty}`,
                recipient: profile.phone || profile.email || 'Account Holder',
                amount: total,
                discount: 0,
                netAmount: total,
              });
            }}
            className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <GraduationCap className="w-4 h-4" />}
            Buy {selectedExam.id} PIN ({formatNaira(selectedExam.price * examQty)})
          </button>
        </div>
      )}

      {/* AIRTIME TO CASH */}
      {activeService === 'airtime_to_cash' && (
        <div className="max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Airtime to Cash Converter</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Convert excess airtime into withdrawable Naira wallet balance at competitive Nigerian rates
            </p>
          </div>
          <div className="grid grid-cols-4 gap-2.5">
            {NETWORKS.map((net) => (
              <button
                key={net.id}
                type="button"
                onClick={() => setNetwork(net.id)}
                className={`min-h-[60px] p-2 rounded-xl border flex flex-col items-center justify-center gap-1 cursor-pointer ${
                  network === net.id
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <span className="text-xs font-bold text-slate-900 dark:text-white">{net.id}</span>
                <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                  {net.cashConversionRatePct}% rate
                </span>
              </button>
            ))}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Sender Phone Number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => handlePhoneChange(e.target.value)}
              placeholder="0803 123 4567"
              className="w-full min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Airtime Value (NGN)
            </label>
            <input
              type="number"
              min={500}
              value={a2cAmount}
              onChange={(e) => setA2cAmount(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white"
            />
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Wallet credit ({netConfig.cashConversionRatePct}%):{' '}
              <strong className="text-emerald-600 dark:text-emerald-400 font-mono">
                {formatNaira(Math.round(((Number(a2cAmount) || 0) * netConfig.cashConversionRatePct) / 100))}
              </strong>
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              const clean = normalizeNigerianPhone(phone);
              const amt = Number(a2cAmount) || 0;
              if (!/^0\d{10}$/.test(clean)) {
                setError('Enter the 11-digit Nigerian number sending the airtime.');
                return;
              }
              if (amt < 500) {
                setError('Minimum airtime conversion is ₦500.');
                return;
              }
              const payout = Math.round((amt * netConfig.cashConversionRatePct) / 100);
              initiateOrder({
                type: 'airtime_to_cash',
                category: 'Airtime to Cash',
                provider: network,
                planName: `${network} Airtime to Cash`,
                recipient: clean,
                amount: amt,
                discount: amt - payout,
                netAmount: payout,
                isCredit: true,
              });
            }}
            className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" />
            Convert Airtime to Wallet Cash
          </button>
        </div>
      )}

      {/* BULK SMS */}
      {activeService === 'bulk_sms' && (
        <div className="max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Bulk SMS Broadcast</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              DND-routed Nigerian SMS delivery at ₦4.00 per recipient page
            </p>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Sender ID (Max 11 chars)
            </label>
            <input
              type="text"
              maxLength={11}
              value={smsSenderId}
              onChange={(e) => setSmsSenderId(e.target.value)}
              className="w-full min-h-[46px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Recipient Numbers (comma or space separated)
            </label>
            <textarea
              rows={2}
              value={smsRecipients}
              onChange={(e) => setSmsRecipients(e.target.value)}
              placeholder="08031234567, 08021234567"
              className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm font-mono text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Message ({smsMessage.length} chars · {smsPages} page{smsPages > 1 ? 's' : ''})
            </label>
            <textarea
              rows={3}
              value={smsMessage}
              onChange={(e) => setSmsMessage(e.target.value)}
              placeholder="Write your SMS message..."
              className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              if (smsRecipientList.length === 0 || smsMessage.trim().length < 2) {
                setError('Enter at least one phone number and a message.');
                return;
              }
              initiateOrder({
                type: 'bulk_sms',
                category: 'Bulk SMS',
                provider: smsSenderId || 'Musasub',
                planName: `Bulk SMS (${smsRecipientList.length} recipients)`,
                recipient: `${smsRecipientList.length} numbers`,
                amount: smsTotalCost,
                discount: 0,
                netAmount: smsTotalCost,
              });
            }}
            className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
            Send Bulk SMS ({formatNaira(smsTotalCost)})
          </button>
        </div>
      )}

      <PinModal
        open={Boolean(pendingOrder)}
        uid={uid}
        displayName={profile.fullName}
        pinSet={profile.pinSet}
        storedPinHash={profile.pinHash}
        biometricEnabled={profile.biometricEnabled}
        actionSummary={pendingOrder ? `${pendingOrder.planName} -> ${pendingOrder.recipient}` : ''}
        amountLabel={pendingOrder ? formatNaira(pendingOrder.netAmount) : undefined}
        onClose={() => setPendingOrder(null)}
        onAuthorized={handleAuthorizedExecution}
      />
    </div>
  );
}
