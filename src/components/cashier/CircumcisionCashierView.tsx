import React, { useState, useEffect } from 'react';
import { useClinic } from '../../context/ClinicContext';
import { 
  Receipt, DollarSign, Search, Filter, CreditCard, 
  CheckCircle2, AlertCircle, Clock, X, ShieldAlert, ArrowDownRight, Sparkles, ExternalLink, Printer, Lock, Edit3,
  Calendar, ChevronDown, ChevronRight, Layers, List, ShoppingBag
} from 'lucide-react';
import { Invoice, TransactionItem } from '../../types';
import { NanoMasterLogo, PrintReceiptIcon, PrintInvoiceIcon } from '../common/PrintIcons';
import { printElementById, openElementInNewTab } from '../../utils/universalPrintHelper';
import { hasMenuPermission } from '../../utils/permissionUtils';
import { getLocalTodayDate, getDayDiff } from '../../utils/dateTimeHelper';
import { DpReceiptPrintModal, DpReceiptData } from './DpReceiptPrintModal';
import { StandaloneProductSaleModal } from '../products/StandaloneProductSaleModal';

interface CircumcisionCashierViewProps {
  initialInvoiceId?: number | null;
  autoOpenPayment?: boolean;
  onClearInitial?: () => void;
}

export const CircumcisionCashierView: React.FC<CircumcisionCashierViewProps> = ({
  initialInvoiceId,
  autoOpenPayment = false,
  onClearInitial,
}) => {
  const { invoices, bookings, procedures, payInvoice, updateInvoicePaymentMethod, cancelInvoice, voidInvoice, getTransactionItems, currentUser, settings, branches, activeBranchCode, showToast } = useClinic();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateSort, setDateSort] = useState<'TODAY_FIRST' | 'DATE_DESC' | 'DATE_ASC'>('TODAY_FIRST');
  const [dateFilterMode, setDateFilterMode] = useState<'ALL' | 'TODAY' | 'LAST_7' | 'MONTH' | 'SINGLE'>('ALL');
  const [customDate, setCustomDate] = useState<string>(() => getLocalTodayDate());
  const [viewMode, setViewMode] = useState<'GROUPED' | 'FLAT'>('GROUPED');
  const [expandedDates, setExpandedDates] = useState<Record<string, boolean>>({});
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [invoiceItems, setInvoiceItems] = useState<TransactionItem[]>([]);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printFormat, setPrintFormat] = useState<'A4' | 'POS'>('A4');
  const [dpReceiptData, setDpReceiptData] = useState<DpReceiptData | null>(null);

  // Payment Form State
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<'TRANSFER' | 'QRIS' | 'CASH'>('TRANSFER');
  const [refNumber, setRefNumber] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);

  // Edit Payment Method State (without creating new payment)
  const [editingPaymentMethodInvoice, setEditingPaymentMethodInvoice] = useState<Invoice | null>(null);
  const [editTargetPaymentId, setEditTargetPaymentId] = useState<'ALL' | number>('ALL');
  const [editPaymentMethodValue, setEditPaymentMethodValue] = useState<'TRANSFER' | 'QRIS' | 'CASH'>('TRANSFER');
  const [isUpdatingPaymentMethod, setIsUpdatingPaymentMethod] = useState(false);
  const [isRetailSaleModalOpen, setIsRetailSaleModalOpen] = useState(false);

  // Auto-focus and open invoice if navigated from procedure room
  useEffect(() => {
    if (initialInvoiceId && invoices.length > 0) {
      const inv = invoices.find(
        (i) => i.id === initialInvoiceId || i.bookingId === initialInvoiceId
      );
      if (inv) {
        setSelectedInvoice(inv);
        setPaymentAmount(inv.remainingAmount);
        setSearchTerm(inv.patientName || inv.invoiceNumber);
        if (autoOpenPayment && inv.remainingAmount > 0) {
          setIsPaymentModalOpen(true);
        }
      }
    }
  }, [initialInvoiceId, invoices, autoOpenPayment]);

  const isAuthorized = hasMenuPermission(currentUser, 'cashier');
  if (!isAuthorized) {
    return (
      <div className="p-8 max-w-2xl mx-auto my-12 text-center bg-white rounded-2xl border border-red-200 shadow-sm space-y-4">
        <div className="w-16 h-16 mx-auto bg-red-50 text-red-600 rounded-full flex items-center justify-center">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black text-slate-900 uppercase">Akses Terbatas: Menu Kasir &amp; Pembayaran</h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          Menu Kasir dan fungsi penerimaan pembayaran khusus diperuntukkan bagi petugas <strong>Kasir</strong> atau pengguna dengan otoritas berwenang (seperti <strong>Owner / Admin</strong>).
        </p>
        <p className="text-xs text-slate-500">
          Anda saat ini masuk sebagai <strong>{currentUser?.fullName || currentUser?.name || currentUser?.email} ({currentUser?.role})</strong>. Jika Anda memerlukan akses kasir, silakan hubungi Administrator untuk mengaktifkan izin &quot;Kasir &amp; Invoice Pembayaran&quot; pada menu Manajemen Pengguna.
        </p>
      </div>
    );
  }

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);
  };

  const formatDateIndonesian = (dateStr?: string) => {
    if (!dateStr) return '............................';
    try {
      const [y, m, d] = dateStr.split('-').map(Number);
      if (!y || !m || !d) return dateStr;
      const months = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
      ];
      return `${d} ${months[m - 1]} ${y}`;
    } catch {
      return dateStr;
    }
  };

  const todayStr = getLocalTodayDate();
  const sevenDaysAgoStr = getLocalTodayDate(-6);
  const currentMonthPrefix = todayStr.slice(0, 7);

  const getInvoiceDateKey = (inv: Invoice): string => {
    const raw = String(inv.invoiceDate || '').trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
    const created = String(inv.createdAt || '').trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(created)) return created.slice(0, 10);
    return '';
  };

  const formatDayGroupLabel = (dateKey: string): string => {
    if (!dateKey || dateKey === 'TANPA_TANGGAL') return 'Tanpa Tanggal';
    try {
      const [y, m, d] = dateKey.split('-').map(Number);
      if (!y || !m || !d) return dateKey;
      const dt = new Date(y, m - 1, d);
      const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
      const months = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
      ];
      return `${dayNames[dt.getDay()]}, ${d} ${months[m - 1]} ${y}`;
    } catch {
      return dateKey;
    }
  };

  const getRelativeDayBadge = (dateKey: string): { label: string; className: string } | null => {
    if (!dateKey || dateKey === 'TANPA_TANGGAL') return null;
    const diff = getDayDiff(dateKey, todayStr);
    if (diff === 0) return { label: 'Hari Ini', className: 'bg-emerald-100 text-emerald-800 border-emerald-300' };
    if (diff === -1) return { label: 'Kemarin', className: 'bg-slate-200/80 text-slate-700 border-slate-300' };
    if (diff === 1) return { label: 'Besok', className: 'bg-sky-100 text-sky-800 border-sky-300' };
    if (diff > 1) return { label: `${diff} Hari Lagi`, className: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
    if (diff < -1 && diff >= -7) return { label: `${Math.abs(diff)} Hari Lalu`, className: 'bg-slate-100 text-slate-600 border-slate-200' };
    return null;
  };

  const isExcludedFromTotals = (inv: Invoice) => {
    const st = String(inv.status || '').toUpperCase();
    return st === 'CANCELLED' || st === 'VOID';
  };

  const todayInvoiceCount = invoices.filter((inv) => getInvoiceDateKey(inv) === todayStr).length;

  const filteredInvoices = invoices
    .filter((inv) => {
      const q = searchTerm.trim().toLowerCase();
      const matchesSearch =
        !q ||
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.patientName.toLowerCase().includes(q) ||
        inv.rmNumber.toLowerCase().includes(q) ||
        inv.bookingNumber.toLowerCase().includes(q);

      const matchesStatus = statusFilter === 'ALL' || inv.status === statusFilter;

      const dateKey = getInvoiceDateKey(inv);
      let matchesDate = true;
      if (dateFilterMode === 'TODAY') {
        matchesDate = dateKey === todayStr;
      } else if (dateFilterMode === 'LAST_7') {
        matchesDate = Boolean(dateKey) && dateKey >= sevenDaysAgoStr && dateKey <= todayStr;
      } else if (dateFilterMode === 'MONTH') {
        matchesDate = dateKey.startsWith(currentMonthPrefix);
      } else if (dateFilterMode === 'SINGLE') {
        matchesDate = Boolean(customDate) ? dateKey === customDate : true;
      }

      return matchesSearch && matchesStatus && matchesDate;
    })
    .sort((a, b) => {
      const dateA = getInvoiceDateKey(a);
      const dateB = getInvoiceDateKey(b);

      if (dateSort === 'DATE_DESC') {
        if (dateA !== dateB) return dateB.localeCompare(dateA);
        return b.id - a.id;
      }

      if (dateSort === 'DATE_ASC') {
        if (!dateA && dateB) return 1;
        if (dateA && !dateB) return -1;
        if (dateA !== dateB) return dateA.localeCompare(dateB);
        return a.id - b.id;
      }

      // TODAY_FIRST: Prioritaskan tanggal hari ini di paling atas,
      // lalu tanggal sebelumnya (terbaru dulu), lalu tanggal mendatang (terdekat dulu)
      const getTier = (d: string) => {
        if (!d) return 3;
        if (d === todayStr) return 0;
        if (d < todayStr) return 1;
        return 2;
      };
      const tierA = getTier(dateA);
      const tierB = getTier(dateB);
      if (tierA !== tierB) return tierA - tierB;

      if (tierA === 1 && dateA !== dateB) return dateB.localeCompare(dateA);
      if (tierA === 2 && dateA !== dateB) return dateA.localeCompare(dateB);
      return b.id - a.id;
    });

  // Aggregate payment totals helper (excludes CANCELLED/VOID)
  const accumulateTotals = (items: Invoice[]) => {
    let totalAmount = 0;
    let totalPaid = 0;
    let totalRemaining = 0;
    let unpaidCount = 0;
    let activeCount = 0;
    let cashTotal = 0;
    let transferTotal = 0;
    let qrisTotal = 0;

    items.forEach((inv) => {
      if (isExcludedFromTotals(inv)) return;
      activeCount += 1;
      totalAmount += Number(inv.totalAmount || 0);
      totalPaid += Number(inv.paidAmount || 0);
      totalRemaining += Number(inv.remainingAmount || 0);
      if (Number(inv.remainingAmount || 0) > 0) unpaidCount += 1;

      const activePays = (inv.payments || []).filter((p) => p.recognitionStatus !== 'REFUNDED');
      activePays.forEach((p) => {
        const method = String(p.paymentMethod || '').toUpperCase();
        const amt = Number(p.amount || 0);
        if (method === 'CASH') cashTotal += amt;
        else if (method === 'QRIS') qrisTotal += amt;
        else transferTotal += amt;
      });
    });

    return {
      totalAmount,
      totalPaid,
      totalRemaining,
      unpaidCount,
      activeCount,
      cashTotal,
      transferTotal,
      qrisTotal,
    };
  };

  // Group filteredInvoices strictly preserving current sort order
  const invoiceDateGroups = (() => {
    const groups: Array<{
      dateKey: string;
      items: Invoice[];
      totals: ReturnType<typeof accumulateTotals>;
    }> = [];
    const indexMap = new Map<string, number>();

    filteredInvoices.forEach((inv) => {
      const key = getInvoiceDateKey(inv) || 'TANPA_TANGGAL';
      const existingIdx = indexMap.get(key);
      if (existingIdx !== undefined) {
        groups[existingIdx].items.push(inv);
      } else {
        indexMap.set(key, groups.length);
        groups.push({
          dateKey: key,
          items: [inv],
          totals: {
            totalAmount: 0,
            totalPaid: 0,
            totalRemaining: 0,
            unpaidCount: 0,
            activeCount: 0,
            cashTotal: 0,
            transferTotal: 0,
            qrisTotal: 0,
          },
        });
      }
    });

    groups.forEach((g) => {
      g.totals = accumulateTotals(g.items);
    });
    return groups;
  })();

  const overallSummary = accumulateTotals(filteredInvoices);

  const isDateGroupExpanded = (dateKey: string, groupIdx: number): boolean => {
    // Auto-expand when user searches or filters down to 1-2 groups
    if (searchTerm.trim().length > 0 || dateFilterMode === 'TODAY' || dateFilterMode === 'SINGLE') {
      return true;
    }
    if (Object.prototype.hasOwnProperty.call(expandedDates, dateKey)) {
      return expandedDates[dateKey];
    }
    // Default: open Today + first 2 most relevant groups so page stays clean & scannable
    return dateKey === todayStr || groupIdx < 3;
  };

  const toggleDateGroup = (dateKey: string, currentExpanded: boolean) => {
    setExpandedDates((prev) => ({
      ...prev,
      [dateKey]: !currentExpanded,
    }));
  };

  const allGroupsExpanded =
    invoiceDateGroups.length > 0 &&
    invoiceDateGroups.every((g, idx) => isDateGroupExpanded(g.dateKey, idx));

  const handleToggleAllGroups = () => {
    const nextState = !allGroupsExpanded;
    const map: Record<string, boolean> = {};
    invoiceDateGroups.forEach((g) => {
      map[g.dateKey] = nextState;
    });
    setExpandedDates(map);
  };

  const PAYMENT_METHOD_OPTIONS: Array<{
    value: 'TRANSFER' | 'QRIS' | 'CASH';
    label: string;
    shortLabel: string;
    badgeClass: string;
  }> = [
    {
      value: 'TRANSFER',
      label: 'Transfer Bank BCA/Mandiri',
      shortLabel: 'TRANSFER',
      badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    },
    {
      value: 'QRIS',
      label: 'QRIS Dinamis (Gopay/OVO/BCA)',
      shortLabel: 'QRIS',
      badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
    },
    {
      value: 'CASH',
      label: 'Tunai / Kasir Front Office',
      shortLabel: 'TUNAI (CASH)',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
  ];

  const getPaymentMethodMeta = (method?: string) => {
    const normalized = String(method || '').trim().toUpperCase();
    const matched = PAYMENT_METHOD_OPTIONS.find((opt) => opt.value === normalized);
    if (matched) return matched;
    return {
      value: 'TRANSFER' as const,
      label: normalized || 'Belum tercatat',
      shortLabel: normalized || 'LAINNYA',
      badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    };
  };

  const handleOpenPayment = (inv: Invoice) => {
    setSelectedInvoice(inv);
    setPaymentAmount(inv.remainingAmount);
    setIsPaymentModalOpen(true);
  };

  const handleOpenEditPaymentMethod = (inv: Invoice, specificPaymentId?: number) => {
    const activePayments = (inv.payments || []).filter(
      (p) => p.recognitionStatus !== 'REFUNDED'
    );
    const targetMode: 'ALL' | number =
      typeof specificPaymentId === 'number'
        ? specificPaymentId
        : activePayments.length === 1
        ? activePayments[0].id
        : 'ALL';

    const refPayment =
      typeof targetMode === 'number'
        ? activePayments.find((p) => p.id === targetMode) || activePayments[0]
        : activePayments[0];
    const currentMethodUpper = String(refPayment?.paymentMethod || 'TRANSFER').toUpperCase();
    const normalizedMethod: 'TRANSFER' | 'QRIS' | 'CASH' =
      currentMethodUpper === 'QRIS'
        ? 'QRIS'
        : currentMethodUpper === 'CASH'
        ? 'CASH'
        : 'TRANSFER';

    setEditingPaymentMethodInvoice(inv);
    setEditTargetPaymentId(targetMode);
    setEditPaymentMethodValue(normalizedMethod);
  };

  const handleSubmitEditPaymentMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPaymentMethodInvoice) return;
    setIsUpdatingPaymentMethod(true);
    try {
      const targetId = editTargetPaymentId === 'ALL' ? null : editTargetPaymentId;
      const res = await updateInvoicePaymentMethod(
        editingPaymentMethodInvoice.id,
        editPaymentMethodValue,
        targetId
      );
      if (res.success) {
        if (
          selectedInvoice &&
          selectedInvoice.id === editingPaymentMethodInvoice.id &&
          Array.isArray(res.payments)
        ) {
          setSelectedInvoice({
            ...selectedInvoice,
            payments: res.payments,
          });
        }
        setEditingPaymentMethodInvoice(null);
      }
    } finally {
      setIsUpdatingPaymentMethod(false);
    }
  };

  const activeCashierName =
    currentUser?.fullName ||
    currentUser?.name ||
    currentUser?.username ||
    currentUser?.email ||
    'Kasir / Admin';

  const handleOpenDpReceipt = (inv: Invoice) => {
    const latestDpPayment = inv.payments && inv.payments.length > 0
      ? inv.payments[inv.payments.length - 1]
      : undefined;
    const linkedBooking = bookings.find((b) => b.id === inv.bookingId);
    const resolvedMethod =
      linkedBooking?.methodType || inv.packageName || linkedBooking?.packageName || 'Paket Khitan';

    setDpReceiptData({
      receiptNumber: inv.invoiceNumber,
      patientName: inv.patientName,
      guardianName: inv.guardianName || linkedBooking?.guardianName || undefined,
      rmNumber: inv.rmNumber,
      date: inv.invoiceDate,
      packageName: inv.packageName || resolvedMethod,
      methodName: resolvedMethod,
      packageCategory: inv.categoryCode,
      scheduledDate: linkedBooking?.bookingDate || undefined,
      scheduledTime: linkedBooking?.bookingTime || undefined,
      subtotal: inv.subtotal,
      discount: inv.discount,
      totalAmount: inv.totalAmount,
      dpAmount: inv.paidAmount,
      remainingAmount: inv.remainingAmount,
      paymentMethod: latestDpPayment?.paymentMethod || 'TRANSFER',
      notes: inv.notes || undefined,
      branchCode: inv.branchCode || activeBranchCode || 'PUSAT',
      cashierName: activeCashierName,
      patientPhone: inv.guardianPhone || linkedBooking?.guardianPhone || undefined,
    });
  };

  const handleOpenPrint = async (inv: Invoice, format: 'A4' | 'POS' = 'A4') => {
    setSelectedInvoice(inv);
    setPrintFormat(format);
    setIsPrintModalOpen(true);
    try {
      const items = await getTransactionItems(inv.bookingId);
      setInvoiceItems(items);
    } catch (err) {
      console.error(err);
      setInvoiceItems([]);
    }
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;
    if (paymentAmount <= 0) {
      showToast('Nominal pembayaran harus lebih dari 0', 'error');
      return;
    }

    setIsSubmittingPayment(true);
    try {
      const res = await payInvoice(selectedInvoice.id, {
        amount: paymentAmount,
        paymentMethod,
        referenceNumber: refNumber,
        notes: paymentNotes,
      });

      if (res.success) {
        // Immediate local state update for seamless UX without page refresh
        const newPaid = (selectedInvoice.paidAmount || 0) + paymentAmount;
        const newRemaining = Math.max(0, (selectedInvoice.totalAmount || 0) - newPaid);
        setSelectedInvoice({
          ...selectedInvoice,
          paidAmount: newPaid,
          remainingAmount: newRemaining,
          status: newRemaining === 0 ? 'PAID' : 'PARTIAL',
        });
        setIsPaymentModalOpen(false);
        setRefNumber('');
        setPaymentNotes('');
        if (onClearInitial) {
          onClearInitial();
        }
      }
    } finally {
      setIsSubmittingPayment(false);
    }
  };

  const isInvoiceLocked = (inv: Invoice) => {
    const statusStr = String(inv.status || '');
    const isPaid = statusStr === 'PAID' || (inv.totalAmount > 0 && inv.remainingAmount === 0);
    if (!isPaid || statusStr === 'CANCELLED' || statusStr === 'VOID') return false;
    const linkedBooking = bookings.find((b) => b.id === inv.bookingId);
    const linkedProc = procedures.find(
      (p) => p.bookingId === inv.bookingId || p.patientId === inv.patientId
    );
    const isProcDone = linkedBooking?.status === 'COMPLETED' || linkedProc?.status === 'COMPLETED';
    return isPaid && isProcDone;
  };

  const handleCancelInvoice = async (inv: Invoice) => {
    if (isInvoiceLocked(inv)) {
      showToast('Data terkunci: Tindakan selesai & pembayaran lunas tidak dapat dibatalkan.', 'error');
      return;
    }
    if (currentUser?.role === 'staff') {
      showToast('Hanya Administrator yang memiliki hak akses membatalkan invoice.', 'error');
      return;
    }
    const reason = window.prompt ? window.prompt('Masukkan alasan pembatalan invoice:') : 'Dibatalkan oleh admin';
    if (reason) {
      await cancelInvoice(inv.id, reason);
    }
  };

  const handleVoidInvoice = async (inv: Invoice) => {
    if (isInvoiceLocked(inv)) {
      showToast('Data terkunci: Tindakan selesai & pembayaran lunas tidak dapat di-VOID.', 'error');
      return;
    }
    if (currentUser?.role !== 'admin' && currentUser?.role !== 'owner') {
      showToast('Hanya Super Admin / Owner yang berwenang melakukan VOID pembatalan invoice.', 'error');
      return;
    }
    const reason = window.prompt ? window.prompt(`Masukkan alasan wajib VOID pembatalan invoice ${inv.invoiceNumber}:`) : 'VOID oleh super admin';
    if (!reason || !reason.trim()) {
      showToast('Alasan pembatalan VOID wajib diisi.', 'error');
      return;
    }
    await voidInvoice(inv.id, reason.trim());
  };

  return (
    <div className={`space-y-6 ${isPrintModalOpen ? 'print:hidden' : ''}`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight uppercase">
              Invoice &amp; Kasir Khitan
            </h1>
            <span className="hidden sm:inline-flex text-[10px] font-black uppercase text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
              Billing
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
            Pengelolaan invoice otomatis, pelunasan sisa biaya tindakan, dan pencatatan kas riil klinik.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsRetailSaleModalOpen(true)}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-xs transition-all cursor-pointer flex items-center gap-2 shrink-0 self-start sm:self-auto"
          title="Penjualan obat, spray, celana sunat, atau alkes di luar tindakan"
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Beli Obat / Alkes</span>
        </button>
      </div>

      {/* Direct Arrival from Procedure Room Banner */}
      {initialInvoiceId && selectedInvoice && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded border border-emerald-200">
                  Pasien dari Ruang Tindakan Selesai
                </span>
                <span className="text-xs font-mono font-bold text-slate-600">
                  {selectedInvoice.invoiceNumber}
                </span>
              </div>
              <h4 className="text-sm font-black text-slate-900 mt-0.5">
                {selectedInvoice.patientName} (No. RM: {selectedInvoice.rmNumber})
              </h4>
              <p className="text-xs font-medium text-slate-600 mt-0.5">
                Total Biaya: <span className="font-bold text-slate-900">{formatRupiah(selectedInvoice.totalAmount)}</span> • Sudah Dibayar: <span className="font-bold text-emerald-700">{formatRupiah(selectedInvoice.paidAmount)}</span> • Sisa: <span className="font-bold text-rose-600">{formatRupiah(selectedInvoice.remainingAmount)}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
            {selectedInvoice.remainingAmount > 0 ? (
              <button
                type="button"
                onClick={() => handleOpenPayment(selectedInvoice)}
                className="w-full sm:w-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <CreditCard className="w-4 h-4" />
                <span>Bayar / Lunasi Sekarang</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleOpenPrint(selectedInvoice, 'A4')}
                className="w-full sm:w-auto px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <PrintInvoiceIcon size={16} />
                <span>Cetak Invoice (A4)</span>
              </button>
            )}
            {onClearInitial && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  onClearInitial();
                }}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-white rounded-xl transition-colors cursor-pointer"
                title="Tutup Notifikasi"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari nomor invoice (e.g. INV-20260902-0001), nama pasien, no. RM..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white transition-all"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full lg:w-auto">
            <select
              value={dateSort}
              onChange={(e) => setDateSort(e.target.value as 'TODAY_FIRST' | 'DATE_DESC' | 'DATE_ASC')}
              className="flex-1 sm:flex-initial py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500 transition-all cursor-pointer"
            >
              <option value="TODAY_FIRST">Urutan: Hari Ini Dulu</option>
              <option value="DATE_DESC">Urutan: Tanggal Terbaru</option>
              <option value="DATE_ASC">Urutan: Tanggal Terlama</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="flex-1 sm:flex-initial py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500 transition-all cursor-pointer"
            >
              <option value="ALL">Semua Status Invoice</option>
              <option value="PAID">PAID (Lunas)</option>
              <option value="PARTIAL">PARTIAL (Ada Sisa Tagihan)</option>
              <option value="UNPAID">UNPAID (Belum Bayar)</option>
              <option value="CANCELLED">CANCELLED (Dibatalkan)</option>
            </select>
          </div>
        </div>

        {/* Period Filter & View Mode Row */}
        <div className="pt-2.5 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 mr-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              Periode:
            </span>
            {[
              { id: 'ALL' as const, label: 'Semua Tanggal' },
              { id: 'TODAY' as const, label: `Hari Ini (${todayInvoiceCount})` },
              { id: 'LAST_7' as const, label: '7 Hari' },
              { id: 'MONTH' as const, label: 'Bulan Ini' },
              { id: 'SINGLE' as const, label: 'Pilih Tanggal' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDateFilterMode(tab.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                  dateFilterMode === tab.id
                    ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}

            {dateFilterMode === 'SINGLE' && (
              <input
                type="date"
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                className="py-1 px-2.5 bg-white border border-sky-300 rounded-lg text-[11px] font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            )}
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto">
            {viewMode === 'GROUPED' && invoiceDateGroups.length > 1 && searchTerm.trim().length === 0 && (
              <button
                type="button"
                onClick={handleToggleAllGroups}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 transition-colors cursor-pointer"
              >
                {allGroupsExpanded ? 'Tutup Semua' : 'Buka Semua'}
              </button>
            )}
            <div className="inline-flex bg-slate-100 p-0.5 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setViewMode('GROUPED')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-all ${
                  viewMode === 'GROUPED'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
                title="Kelompokkan invoice per hari/tanggal"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Per Hari</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('FLAT')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-all ${
                  viewMode === 'FLAT'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
                title="Tampilkan sebagai satu tabel datar"
              >
                <List className="w-3.5 h-3.5" />
                <span>Daftar</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Compact Summary Strip (follows active filter) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs">
          <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
            Invoice Aktif
          </div>
          <div className="text-lg font-black text-slate-900 mt-0.5 font-mono">
            {overallSummary.activeCount}
          </div>
          <div className="text-[11px] font-medium text-slate-500 mt-0.5">
            Tersebar di {invoiceDateGroups.length} hari/tanggal
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-200/80 p-3.5 shadow-2xs">
          <div className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
            Kas Masuk (Terbayar)
          </div>
          <div className="text-lg font-black text-emerald-700 mt-0.5 font-mono">
            {formatRupiah(overallSummary.totalPaid)}
          </div>
          <div className="text-[10.5px] font-medium text-slate-500 mt-0.5 truncate" title={`Tunai: ${formatRupiah(overallSummary.cashTotal)} • Transfer: ${formatRupiah(overallSummary.transferTotal)} • QRIS: ${formatRupiah(overallSummary.qrisTotal)}`}>
            Tunai {formatRupiah(overallSummary.cashTotal)} • Trf {formatRupiah(overallSummary.transferTotal)} • QRIS {formatRupiah(overallSummary.qrisTotal)}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-rose-200/80 p-3.5 shadow-2xs">
          <div className="text-[10px] font-black uppercase tracking-wider text-rose-600">
            Sisa Tagihan (Piutang)
          </div>
          <div className="text-lg font-black text-rose-600 mt-0.5 font-mono">
            {formatRupiah(overallSummary.totalRemaining)}
          </div>
          <div className="text-[11px] font-medium text-slate-500 mt-0.5">
            Dari total {formatRupiah(overallSummary.totalAmount)}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-amber-200/80 p-3.5 shadow-2xs">
          <div className="text-[10px] font-black uppercase tracking-wider text-amber-700">
            Menunggu Pelunasan
          </div>
          <div className="text-lg font-black text-amber-700 mt-0.5 font-mono">
            {overallSummary.unpaidCount}
          </div>
          <div className="text-[11px] font-medium text-slate-500 mt-0.5">
            {overallSummary.unpaidCount === 0 ? 'Semua invoice lunas' : 'Invoice PARTIAL / UNPAID'}
          </div>
        </div>
      </div>

      {/* Color Coding Legend for Cashier Clarity */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-3.5 py-2 bg-white rounded-xl border border-slate-200 text-[11px] font-semibold text-slate-600">
        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Penanda Warna:</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded bg-amber-200 border-l-4 border-l-rose-500 border border-amber-300 inline-block" />
          <span className="text-amber-950 font-bold">UNPAID (Belum Bayar)</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded bg-yellow-100 border-l-4 border-l-amber-500 border border-yellow-300 inline-block" />
          <span className="text-yellow-950 font-bold">PARTIAL (Baru DP / Belum Lunas)</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded bg-white border-l-4 border-l-emerald-500 border border-slate-200 inline-block" />
          <span className="text-emerald-800 font-bold">PAID (Lunas / Terkunci)</span>
        </span>
        <span className="text-[10.5px] text-amber-800 font-semibold sm:ml-auto">
          ⚠ Pastikan klik <strong>Pelunasan</strong> pada baris kuning sebelum mencetak Invoice A4.
        </span>
      </div>

      {/* Invoice List: Grouped by Day/Date or Flat Table */}
      {(() => {
        const renderInvoiceRow = (inv: Invoice, idx: number, showDateSub: boolean) => {
          const isTodayInvoice = getInvoiceDateKey(inv) === todayStr;
          const isCancelledOrVoid = isExcludedFromTotals(inv);
          const isUnpaid = !isCancelledOrVoid && inv.status === 'UNPAID';
          const isPartial = !isCancelledOrVoid && inv.status === 'PARTIAL';
          const isPaid = !isCancelledOrVoid && inv.status === 'PAID';
          return (
            <tr
              key={`cashier-inv-${inv.id}-${idx}`}
              className={`transition-colors border-l-4 ${
                isCancelledOrVoid
                  ? 'border-l-slate-300 bg-slate-50/70 opacity-65 hover:opacity-100'
                  : isUnpaid
                  ? 'border-l-rose-500 bg-amber-100/90 hover:bg-amber-200/75'
                  : isPartial
                  ? 'border-l-amber-500 bg-yellow-50 hover:bg-yellow-100/90'
                  : isPaid
                  ? 'border-l-emerald-500 bg-white hover:bg-emerald-50/40'
                  : 'border-l-transparent hover:bg-slate-50/80'
              }`}
            >
              <td className="py-3.5 px-4">
                <div className="font-mono font-bold text-slate-900 text-xs">{inv.invoiceNumber}</div>
                {showDateSub && (
                  <div className={`text-[11px] font-medium mt-0.5 flex items-center gap-1.5 flex-wrap ${isTodayInvoice ? 'text-sky-700 font-bold' : 'text-slate-400'}`}>
                    <span>{inv.invoiceDate}</span>
                    {isTodayInvoice && (
                      <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                        Hari Ini
                      </span>
                    )}
                  </div>
                )}
                <span className="inline-block mt-1 text-[9px] font-black px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 uppercase tracking-wider">
                  {inv.branchCode || 'PUSAT'}
                </span>
              </td>
              <td className="py-3.5 px-4">
                <div className="font-extrabold text-slate-900 text-xs">{inv.patientName}</div>
                <div className="font-mono text-[11px] text-sky-700 font-bold">{inv.rmNumber}</div>
                <div className="text-[10px] text-slate-400 font-medium">Wali: {inv.guardianName}</div>
              </td>
              <td className="py-3.5 px-4">
                <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                  inv.categoryCode === 'VIP' ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-slate-100 text-slate-700'
                }`}>
                  {inv.categoryCode}
                </span>
                <div className="text-xs font-semibold text-slate-800 mt-0.5">{inv.packageName}</div>
              </td>
              <td className="py-3.5 px-4 font-extrabold text-slate-900 text-xs">
                {formatRupiah(inv.totalAmount)}
              </td>
              <td className="py-3.5 px-4 font-bold text-emerald-600 text-xs">
                <div>{formatRupiah(inv.paidAmount)}</div>
                {(() => {
                  const activePays = (inv.payments || []).filter(
                    (p) => p.recognitionStatus !== 'REFUNDED'
                  );
                  if (activePays.length > 0) {
                    return (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {activePays.map((p, pIdx) => {
                          const meta = getPaymentMethodMeta(p.paymentMethod);
                          return (
                            <span
                              key={`tbl-pay-${p.id}-${pIdx}`}
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-black uppercase border ${meta.badgeClass}`}
                              title={`${p.paymentType}: ${meta.label} (${formatRupiah(p.amount)})`}
                            >
                              {activePays.length > 1 ? `${p.paymentType === 'DP' ? 'DP' : 'LNS'}: ` : ''}
                              {meta.shortLabel}
                            </span>
                          );
                        })}
                      </div>
                    );
                  }
                  if (inv.paidAmount > 0) {
                    return (
                      <span className="inline-block mt-1 text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 uppercase">
                        Metode belum tercatat
                      </span>
                    );
                  }
                  return null;
                })()}
              </td>
              <td className="py-3.5 px-4 font-extrabold text-xs">
                {inv.remainingAmount > 0 ? (
                  <span className="text-rose-600">{formatRupiah(inv.remainingAmount)}</span>
                ) : (
                  <span className="text-slate-400">Rp 0 (Lunas)</span>
                )}
              </td>
              <td className="py-3.5 px-4">
                <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                  inv.status === 'PAID' ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' :
                  inv.status === 'PARTIAL' ? 'bg-amber-200 text-amber-950 border border-amber-400' :
                  inv.status === 'UNPAID' ? 'bg-rose-600 text-white border border-rose-700' :
                  'bg-slate-100 text-slate-700'
                }`}>
                  {inv.status}
                </span>
                {(isUnpaid || isPartial) && (
                  <div className="text-[9.5px] font-black text-amber-900 uppercase tracking-tight mt-1">
                    Perlu Pelunasan
                  </div>
                )}
              </td>
              <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                {inv.status !== 'PAID' && !isCancelledOrVoid && (
                  <>
                    <button
                      onClick={() => handleOpenPayment(inv)}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer inline-flex items-center gap-1 active:scale-95 whitespace-nowrap shrink-0"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Pelunasan</span>
                    </button>
                    <button
                      onClick={() => handleOpenDpReceipt(inv)}
                      className="px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
                      title="Cetak Kwitansi DP / Nota Sementara (sebelum pelunasan)"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Nota DP</span>
                    </button>
                  </>
                )}
                <button
                  onClick={() => handleOpenPrint(inv, 'A4')}
                  className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer border border-slate-200 shadow-2xs active:scale-95 whitespace-nowrap shrink-0"
                  title="Cetak Invoice Resmi (1 Lembar A4)"
                >
                  <PrintInvoiceIcon size={14} />
                  <span>Invoice A4</span>
                </button>
                {isInvoiceLocked(inv) ? (
                  <span
                    className="px-2.5 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    title="Tindakan Selesai & Invoice Lunas — Pembayaran Terkunci Permanen"
                  >
                    <Lock className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Terkunci</span>
                  </span>
                ) : (
                  (currentUser?.role === 'admin' || currentUser?.role === 'owner') && !isCancelledOrVoid && (
                    <button
                      onClick={() => handleVoidInvoice(inv)}
                      className="px-2.5 py-1.5 text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0"
                      title="Batalkan Invoice (VOID) & Kembalikan Stok"
                    >
                      VOID
                    </button>
                  )
                )}
              </td>
            </tr>
          );
        };

        const tableHeader = (showDateLabel: boolean) => (
          <thead className="bg-slate-50/90 text-slate-500 uppercase text-[10.5px] font-black tracking-wider border-b border-slate-200">
            <tr>
              <th className="py-3 px-4">{showDateLabel ? 'No. Invoice & Tanggal' : 'No. Invoice'}</th>
              <th className="py-3 px-4">Pasien &amp; Booking</th>
              <th className="py-3 px-4">Paket Khitan</th>
              <th className="py-3 px-4">Total Biaya</th>
              <th className="py-3 px-4">Telah Dibayar</th>
              <th className="py-3 px-4">Sisa Tagihan</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Aksi Kasir</th>
            </tr>
          </thead>
        );

        if (filteredInvoices.length === 0) {
          return (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-10 text-center space-y-2">
              <div className="w-11 h-11 mx-auto rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
                <Receipt className="w-5 h-5" />
              </div>
              <div className="text-sm font-bold text-slate-700">
                Tidak ada data invoice pada filter tanggal ini.
              </div>
              {dateFilterMode !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setDateFilterMode('ALL')}
                  className="mt-1 px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Tampilkan Semua Tanggal
                </button>
              )}
            </div>
          );
        }

        if (viewMode === 'FLAT') {
          return (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  {tableHeader(true)}
                  <tbody className="divide-y divide-slate-100">
                    {filteredInvoices.map((inv, idx) => renderInvoiceRow(inv, idx, true))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        return (
          <div className="space-y-3.5">
            {invoiceDateGroups.map((group, groupIdx) => {
              const isTodayGroup = group.dateKey === todayStr;
              const relBadge = getRelativeDayBadge(group.dateKey);
              const expanded = isDateGroupExpanded(group.dateKey, groupIdx);

              return (
                <div
                  key={`inv-group-${group.dateKey}`}
                  className={`bg-white rounded-2xl border overflow-hidden shadow-xs transition-all ${
                    isTodayGroup ? 'border-emerald-300 ring-1 ring-emerald-100' : 'border-slate-200'
                  }`}
                >
                  {/* Day Group Header */}
                  <button
                    type="button"
                    onClick={() => toggleDateGroup(group.dateKey, expanded)}
                    className={`w-full px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
                      isTodayGroup
                        ? 'bg-emerald-50/70 hover:bg-emerald-50'
                        : 'bg-slate-50/80 hover:bg-slate-100/80'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${
                        isTodayGroup
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-500 border-slate-200'
                      }`}>
                        {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-black text-slate-900">
                            {formatDayGroupLabel(group.dateKey)}
                          </span>
                          {relBadge && (
                            <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border ${relBadge.className}`}>
                              {relBadge.label}
                            </span>
                          )}
                          <span className="text-[11px] font-bold text-slate-500 bg-white px-2 py-0.5 rounded-full border border-slate-200">
                            {group.items.length} Invoice
                          </span>
                        </div>
                        <div className="hidden sm:flex items-center gap-2 text-[10.5px] font-medium text-slate-500 mt-0.5">
                          <span>Tunai: <strong className="text-slate-700">{formatRupiah(group.totals.cashTotal)}</strong></span>
                          <span>•</span>
                          <span>Transfer: <strong className="text-slate-700">{formatRupiah(group.totals.transferTotal)}</strong></span>
                          <span>•</span>
                          <span>QRIS: <strong className="text-slate-700">{formatRupiah(group.totals.qrisTotal)}</strong></span>
                        </div>
                      </div>
                    </div>

                    {/* Daily Totals Strip */}
                    <div className="flex flex-wrap items-center gap-3 sm:gap-4 pl-9 md:pl-0 shrink-0">
                      <div className="text-left md:text-right">
                        <div className="text-[9.5px] font-bold uppercase text-slate-400">Kas Masuk</div>
                        <div className="text-xs font-black text-emerald-700 font-mono">
                          {formatRupiah(group.totals.totalPaid)}
                        </div>
                      </div>
                      <div className="text-left md:text-right">
                        <div className="text-[9.5px] font-bold uppercase text-slate-400">Sisa Tagihan</div>
                        <div className={`text-xs font-black font-mono ${group.totals.totalRemaining > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                          {group.totals.totalRemaining > 0 ? formatRupiah(group.totals.totalRemaining) : 'Lunas'}
                        </div>
                      </div>
                      <div className="text-left md:text-right">
                        <div className="text-[9.5px] font-bold uppercase text-slate-400">Total Tagihan</div>
                        <div className="text-xs font-black text-slate-900 font-mono">
                          {formatRupiah(group.totals.totalAmount)}
                        </div>
                      </div>
                    </div>
                  </button>

                  {/* Collapsible Day Table */}
                  {expanded && (
                    <div className="overflow-x-auto border-t border-slate-200/80">
                      <table className="w-full text-left text-sm">
                        {tableHeader(false)}
                        <tbody className="divide-y divide-slate-100">
                          {group.items.map((inv, idx) => renderInvoiceRow(inv, idx, false))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        );
      })()}

      {/* Modal Input Pembayaran / Pelunasan */}
      {isPaymentModalOpen && selectedInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-hidden">
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[94vh] shadow-2xl border border-slate-200 flex flex-col overflow-hidden my-auto">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100 shrink-0 bg-white">
              <div>
                <h3 className="text-base font-black text-slate-900 uppercase tracking-tight">
                  Proses Pembayaran Kasir
                </h3>
                <p className="text-xs text-slate-500 font-mono">Invoice: {selectedInvoice.invoiceNumber}</p>
              </div>
              <button onClick={() => setIsPaymentModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitPayment} className="flex-1 flex flex-col min-h-0 overflow-hidden">
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Nama Pasien:</span>
                    <span className="font-bold text-slate-900">{selectedInvoice.patientName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Total Tagihan:</span>
                    <span className="font-bold text-slate-900">{formatRupiah(selectedInvoice.totalAmount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Sudah Dibayar:</span>
                    <span className="font-bold text-emerald-600">{formatRupiah(selectedInvoice.paidAmount)}</span>
                  </div>
                  <div className="flex justify-between font-black text-sm pt-1 border-t border-slate-200">
                    <span className="text-slate-900">Sisa Tagihan:</span>
                    <span className="text-amber-700">{formatRupiah(selectedInvoice.remainingAmount)}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-600 uppercase mb-1">
                    Nominal Pembayaran (Rp):
                  </label>
                  <input
                    type="number"
                    required
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(Number(e.target.value))}
                    className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-black text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-600 uppercase mb-1">
                    Metode Pembayaran:
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e: any) => setPaymentMethod(e.target.value)}
                    className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
                  >
                    <option value="TRANSFER">Transfer Bank BCA/Mandiri</option>
                    <option value="QRIS">QRIS Dinamis (Gopay/OVO/BCA)</option>
                    <option value="CASH">Tunai / Kasir Front Office</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-600 uppercase mb-1">
                    Nomor Referensi Transaksi (Opsional):
                  </label>
                  <input
                    type="text"
                    value={refNumber}
                    onChange={(e) => setRefNumber(e.target.value)}
                    placeholder="e.g. TRX-BCA-98124 / Struk EDC"
                    className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-600 uppercase mb-1">
                    Catatan:
                  </label>
                  <input
                    type="text"
                    value={paymentNotes}
                    onChange={(e) => setPaymentNotes(e.target.value)}
                    placeholder="Pelunasan di hari tindakan khitan"
                    className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-t border-slate-100 bg-slate-50 shrink-0">
                <button
                  type="button"
                  onClick={() => handleOpenDpReceipt(selectedInvoice)}
                  className="px-3 py-2 bg-white hover:bg-sky-50 text-sky-700 border border-sky-200 rounded-xl text-xs font-bold uppercase flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  title="Cetak Kwitansi Pembayaran DP / Nota Sementara"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak Nota DP</span>
                </button>
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    disabled={isSubmittingPayment}
                    onClick={() => setIsPaymentModalOpen(false)}
                    className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold uppercase cursor-pointer disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingPayment}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-sm cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
                  >
                    {isSubmittingPayment ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Menyimpan...</span>
                      </>
                    ) : (
                      'Catat Pembayaran'
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Cetak Struk / Invoice Resmi (1 Lembar A4 & POS) */}
      {isPrintModalOpen && selectedInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto print-modal-overlay">
          <div className={`bg-white rounded-2xl w-full ${printFormat === 'A4' ? 'max-w-4xl' : 'max-w-md'} max-h-[96vh] shadow-2xl border border-slate-200 flex flex-col overflow-hidden my-auto print-modal-card`}>
            {/* Modal Header (No Print) */}
            <div className="flex flex-wrap items-center justify-between px-5 py-3 border-b border-slate-200 shrink-0 bg-slate-50 gap-3 no-print">
              <div className="flex items-center gap-3">
                <span className="text-xs font-black uppercase text-slate-900 tracking-wider">
                  Cetak Bukti Pembayaran Khitan
                </span>
                {/* Format Selector Tabs */}
                <div className="flex items-center bg-slate-200/80 p-1 rounded-xl border border-slate-300 text-xs">
                  <button
                    type="button"
                    onClick={() => setPrintFormat('A4')}
                    className={`px-3 py-1 rounded-lg font-black transition-all cursor-pointer ${
                      printFormat === 'A4'
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    📄 Invoice Resmi (1 Lembar A4)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintFormat('POS')}
                    className={`px-3 py-1 rounded-lg font-black transition-all cursor-pointer ${
                      printFormat === 'POS'
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    🧾 Struk Kasir (POS)
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPrintModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg cursor-pointer transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Document Content Area */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100/70 print:p-0 print:bg-transparent">
              {/* ========================================================================= */}
              {/* OPSI 1: INVOICE RESMI 1 LEMBAR A4 (PAS TANPA LEBIH KE HALAMAN 2) */}
              {/* ========================================================================= */}
              {(() => {
                const currentInvoiceBranch = branches?.find(b => b.code.toUpperCase() === (selectedInvoice?.branchCode || activeBranchCode || 'PUSAT').toUpperCase());
                const printClinicName = currentInvoiceBranch?.name || settings.clinicName || 'NANO CIRCUMCISION CLINIC';
                const printAddress = currentInvoiceBranch?.address || settings.address || 'Ruko Khayangan Nomor RB-16 Bangkalan';
                const printPhone = currentInvoiceBranch?.phone || settings.phone || '085236069788';
                const printCity = currentInvoiceBranch?.name?.includes('(')
                  ? currentInvoiceBranch.name.split('(')[1]?.replace(')', '').trim()
                  : (currentInvoiceBranch?.address?.toLowerCase().includes('surabaya') ? 'Surabaya'
                    : currentInvoiceBranch?.address?.toLowerCase().includes('sidoarjo') ? 'Sidoarjo'
                    : currentInvoiceBranch?.address?.toLowerCase().includes('malang') ? 'Malang'
                    : 'Bangkalan');

                return printFormat === 'A4' ? (
                <div id="invoice-print-document" className="invoice-a4-page mx-auto bg-white p-6 sm:p-8 rounded-xl shadow-lg border border-slate-300 text-slate-950 font-sans text-[11px] leading-tight select-text print:shadow-none print:border-none print:rounded-none">
                  {/* Kop Surat Klinik Resmi */}
                  <div className="flex items-center justify-between pb-3 border-b-2 border-slate-950 gap-4">
                    <div className="flex items-center gap-3.5">
                      <div className="shrink-0 flex items-center justify-center">
                        <NanoMasterLogo
                          src={settings.logoUrl}
                          height={50}
                          width={65}
                          className="max-h-[50px] max-w-[65px] object-contain print-kop-logo"
                        />
                      </div>
                      <div>
                        <h2 className="text-base sm:text-lg font-black text-slate-950 uppercase tracking-tight leading-none">
                          {printClinicName}
                        </h2>
                        <p className="text-[11px] font-bold text-sky-800 mt-0.5">
                          {(settings.tagline && settings.tagline !== 'Pusat Khitan Modern, Aman & Nyaman Tanpa Jahit' && settings.tagline !== 'Pusat Sunat Canggih & Modern Tanpa Jahit') ? settings.tagline : 'Sunat Canggih & Modern'}
                        </p>
                        <p className="text-[10px] text-slate-600 font-mono mt-0.5">
                          {printAddress} • Telp/WA: {printPhone}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-[10px] font-black uppercase tracking-widest text-slate-950 border-2 border-slate-950 rounded px-2.5 py-1 bg-slate-50 block">
                        INVOICE RESMI
                      </span>
                      <span className="text-[9px] font-mono text-slate-500 mt-1 block">
                        BUKTI PEMBAYARAN SAH
                      </span>
                    </div>
                  </div>

                  {/* Header Metadata Grid (2 Kolom Bersih) */}
                  <div className="grid grid-cols-2 gap-4 my-3 text-[10.5px]">
                    {/* Kolom Kiri: Tagihan Kepada */}
                    <div className="border border-slate-300 rounded-lg p-2.5 bg-slate-50/50 space-y-1">
                      <div className="text-[10px] font-black uppercase tracking-wider text-slate-700 border-b border-slate-200 pb-1">
                        TAGIHAN KEPADA:
                      </div>
                      <div className="grid grid-cols-12 gap-1 items-baseline pt-0.5">
                        <span className="col-span-4 text-slate-500">Nama Pasien</span>
                        <span className="col-span-8 font-bold text-slate-950">: An. {selectedInvoice.patientName}</span>
                      </div>
                      <div className="grid grid-cols-12 gap-1 items-baseline">
                        <span className="col-span-4 text-slate-500">No. Rekam Medis</span>
                        <span className="col-span-8 font-mono font-bold text-slate-900">: {selectedInvoice.rmNumber || '-'}</span>
                      </div>
                      <div className="grid grid-cols-12 gap-1 items-baseline">
                        <span className="col-span-4 text-slate-500">Orang Tua / Wali</span>
                        <span className="col-span-8 text-slate-900">: Tn./Ny. {selectedInvoice.guardianName || '-'}</span>
                      </div>
                      <div className="grid grid-cols-12 gap-1 items-baseline">
                        <span className="col-span-4 text-slate-500">Dokter Operator</span>
                        <span className="col-span-8 text-slate-900">: {selectedInvoice.doctorName || '-'}</span>
                      </div>
                    </div>

                    {/* Kolom Kanan: Rincian Transaksi */}
                    <div className="border border-slate-300 rounded-lg p-2.5 bg-slate-50/50 space-y-1">
                      <div className="text-[10px] font-black uppercase tracking-wider text-slate-700 border-b border-slate-200 pb-1">
                        RINCIAN TRANSAKSI:
                      </div>
                      <div className="grid grid-cols-12 gap-1 items-baseline pt-0.5">
                        <span className="col-span-5 text-slate-500">No. Invoice</span>
                        <span className="col-span-7 font-mono font-black text-slate-950">: {selectedInvoice.invoiceNumber}</span>
                      </div>
                      <div className="grid grid-cols-12 gap-1 items-baseline">
                        <span className="col-span-5 text-slate-500">Tanggal Tagihan</span>
                        <span className="col-span-7 font-mono text-slate-900">: {formatDateIndonesian(selectedInvoice.invoiceDate)}</span>
                      </div>
                      <div className="grid grid-cols-12 gap-1 items-baseline">
                        <span className="col-span-5 text-slate-500">Kategori Paket</span>
                        <span className="col-span-7 font-semibold text-slate-900">: {selectedInvoice.categoryCode}</span>
                      </div>
                      <div className="grid grid-cols-12 gap-1 items-baseline">
                        <span className="col-span-5 text-slate-500">Status Bayar</span>
                        <span className="col-span-7">
                          : <span className={`inline-block px-2 py-0.2 rounded text-[9.5px] font-black uppercase tracking-wider border ${
                              selectedInvoice.status === 'PAID'
                                ? 'bg-emerald-100 text-emerald-900 border-emerald-400'
                                : 'bg-amber-100 text-amber-900 border-amber-400'
                            }`}>
                              {selectedInvoice.status === 'PAID' ? 'LUNAS' : 'BELUM LUNAS'}
                            </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Tabel Rincian Biaya & Item Layanan */}
                  <div className="border border-slate-900 rounded-xs overflow-hidden my-2">
                    <table className="w-full border-collapse text-[10.5px]">
                      <thead>
                        <tr className="bg-slate-900 text-white font-bold">
                          <th className="py-1.5 px-2 text-center w-8 border-r border-slate-800">No</th>
                          <th className="py-1.5 px-3 text-left">Deskripsi Layanan &amp; Produk Khitan</th>
                          <th className="py-1.5 px-2 text-left w-32 border-l border-slate-800">Kategori</th>
                          <th className="py-1.5 px-2 text-center w-16 border-l border-slate-800">Qty</th>
                          <th className="py-1.5 px-2.5 text-right w-28 border-l border-slate-800">Tarif Satuan</th>
                          <th className="py-1.5 px-2.5 text-right w-28 border-l border-slate-800">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {/* Baris Paket Khitan */}
                        <tr className="bg-slate-50/60">
                          <td className="py-2 px-2 text-center font-mono border-r border-slate-200">1</td>
                          <td className="py-2 px-3">
                            <div className="font-bold text-slate-950">
                              Tindakan Medis: {selectedInvoice.packageName}
                            </div>
                            <div className="text-[9.5px] text-slate-500 mt-0.5">
                              Paket Layanan Khitan Modern Nano Circumcision Clinic
                            </div>
                          </td>
                          <td className="py-2 px-2 border-l border-slate-200 text-slate-600">
                            Paket Utama
                          </td>
                          <td className="py-2 px-2 text-center border-l border-slate-200 font-mono">
                            1 Paket
                          </td>
                          <td className="py-2 px-2.5 text-right border-l border-slate-200 font-mono">
                            {formatRupiah(selectedInvoice.subtotal)}
                          </td>
                          <td className="py-2 px-2.5 text-right border-l border-slate-200 font-mono font-bold text-slate-950">
                            {formatRupiah(selectedInvoice.subtotal)}
                          </td>
                        </tr>

                        {/* Baris Perlengkapan & Obat Tambahan */}
                        {invoiceItems && invoiceItems.length > 0 && invoiceItems.map((item, idx) => (
                          <tr key={`inv-row-item-${item.id || item.productId}-${idx}`} className="text-slate-800">
                            <td className="py-1.5 px-2 text-center font-mono border-r border-slate-200">{idx + 2}</td>
                            <td className="py-1.5 px-3">
                              <span className="font-medium">{item.productName}</span>
                            </td>
                            <td className="py-1.5 px-2 border-l border-slate-200">
                              {item.itemType === 'INCLUDED' ? (
                                <span className="text-[9px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1 py-0.2 rounded">
                                  Termasuk Paket
                                </span>
                              ) : (
                                <span className="text-[9px] font-bold text-sky-800 bg-sky-50 border border-sky-200 px-1 py-0.2 rounded">
                                  Tambahan (Add-on)
                                </span>
                              )}
                            </td>
                            <td className="py-1.5 px-2 text-center border-l border-slate-200 font-mono">
                              {item.quantity} {item.unit}
                            </td>
                            <td className="py-1.5 px-2.5 text-right border-l border-slate-200 font-mono text-slate-600">
                              {item.itemType === 'INCLUDED' ? 'Rp 0' : formatRupiah(item.unitPrice)}
                            </td>
                            <td className="py-1.5 px-2.5 text-right border-l border-slate-200 font-mono font-semibold">
                              {item.itemType === 'INCLUDED' ? 'Rp 0' : formatRupiah(item.totalAmount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Rekap Finansial & Pengesahan Kasir (2 Kolom Bawah) */}
                  <div className="grid grid-cols-12 gap-4 mt-2 pt-1">
                    {/* Kolom Kiri: Riwayat Transaksi & Catatan Legal */}
                    <div className="col-span-7 flex flex-col justify-between">
                      <div>
                        {selectedInvoice.payments && selectedInvoice.payments.length > 0 ? (
                          <div className="border border-slate-200 rounded-lg p-2 bg-slate-50/70 mb-2">
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-700">
                                Catatan Riwayat Pembayaran:
                              </span>
                              {selectedInvoice.status !== 'CANCELLED' && selectedInvoice.status !== 'VOID' && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditPaymentMethod(selectedInvoice)}
                                  className="no-print inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[9px] font-bold uppercase cursor-pointer"
                                  title="Ubah tipe pembayaran (Transfer / QRIS / Tunai)"
                                >
                                  <Edit3 className="w-2.5 h-2.5" />
                                  <span>Edit Tipe Bayar</span>
                                </button>
                              )}
                            </div>
                            <div className="space-y-0.5 text-[10px]">
                              {selectedInvoice.payments.map((p, idx) => (
                                <div key={`inv-pay-${p.id}-${idx}`} className="flex justify-between text-slate-600">
                                  <span>• {p.paymentType} via {p.paymentMethod} ({p.paymentDate})</span>
                                  <span className="font-mono font-bold text-slate-800">{formatRupiah(p.amount)}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : selectedInvoice.paidAmount > 0 && selectedInvoice.status !== 'CANCELLED' && selectedInvoice.status !== 'VOID' ? (
                          <div className="no-print border border-amber-200 rounded-lg p-2 bg-amber-50/70 mb-2 flex items-center justify-between gap-2">
                            <span className="text-[9.5px] font-bold text-amber-800">
                              Metode pembayaran belum tercatat di riwayat.
                            </span>
                            <button
                              type="button"
                              onClick={() => handleOpenEditPaymentMethod(selectedInvoice)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-[9px] font-bold uppercase cursor-pointer"
                            >
                              <Edit3 className="w-2.5 h-2.5" />
                              <span>Edit Tipe Bayar</span>
                            </button>
                          </div>
                        ) : null}
                        <div className="text-[9.5px] text-slate-500 italic leading-snug">
                          {settings.invoiceFooter || 'Terima kasih atas kepercayaan Bapak/Ibu mempercayakan tindakan khitan putra tercinta di Nano Circumcision Clinic. Kwitansi ini sah sebagai bukti pembayaran resmi.'}
                        </div>
                      </div>

                      <div className="text-[9px] text-slate-400 font-mono mt-2">
                        Dicetak otomatis oleh Sistem Manajemen Klinik Nano Circumcision • ID Transaksi: #{selectedInvoice.id}
                      </div>
                    </div>

                    {/* Kolom Kanan: Rincian Angka & Tanda Tangan */}
                    <div className="col-span-5 space-y-2 text-[10.5px]">
                      <div className="border border-slate-300 rounded-lg p-2.5 bg-slate-50 space-y-1">
                        <div className="flex justify-between text-slate-700">
                          <span>Subtotal Biaya:</span>
                          <span className="font-mono font-bold">{formatRupiah(selectedInvoice.subtotal)}</span>
                        </div>
                        {selectedInvoice.discount > 0 && (
                          <div className="flex justify-between text-emerald-700 font-semibold">
                            <span>Diskon Khusus:</span>
                            <span className="font-mono">- {formatRupiah(selectedInvoice.discount)}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-xs font-black text-slate-950 pt-1 border-t border-slate-300">
                          <span>TOTAL TAGIHAN:</span>
                          <span className="font-mono">{formatRupiah(selectedInvoice.totalAmount)}</span>
                        </div>
                        <div className="flex justify-between font-bold text-emerald-800">
                          <span>Jumlah Dibayar:</span>
                          <span className="font-mono">{formatRupiah(selectedInvoice.paidAmount)}</span>
                        </div>
                        <div className="flex justify-between text-[11px] font-black pt-1 border-t border-slate-300">
                          <span>SISA TAGIHAN:</span>
                          <span className={selectedInvoice.remainingAmount > 0 ? 'text-amber-800 font-mono' : 'text-emerald-800 font-mono'}>
                            {selectedInvoice.remainingAmount > 0 ? formatRupiah(selectedInvoice.remainingAmount) : 'LUNAS (Rp 0)'}
                          </span>
                        </div>
                      </div>

                      {/* Kolom Tanda Tangan Kasir */}
                      <div className="text-center pt-1 text-[10px]">
                        <div className="text-slate-600">{printCity}, {formatDateIndonesian(selectedInvoice.invoiceDate)}</div>
                        <div className="font-bold text-slate-900 mt-0.5">Petugas Kasir / Administrasi</div>
                        <div className="h-10" /> {/* Area TTD / Cap Stempel */}
                        <div className="font-bold text-slate-950 border-t border-dotted border-slate-400 pt-0.5 inline-block px-4">
                          ( {activeCashierName} )
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* ========================================================================= */
                /* OPSI 2: STRUK THERMAL POS (UNTUK PRINTER KASIR GULUNGAN 58/80MM) */
                /* ========================================================================= */
                <div id="invoice-pos-document" className="max-w-[80mm] mx-auto p-4 bg-white text-slate-950 font-mono text-[11px] leading-tight select-text rounded-xl shadow-lg border border-slate-300 print:shadow-none print:border-none print:rounded-none print:p-0">
                  <div className="text-center pb-3 border-b border-dashed border-slate-400">
                    <div className="font-black text-sm uppercase tracking-tight">
                      {printClinicName}
                    </div>
                    <div className="text-[10px] text-slate-600 mt-0.5">
                      {printAddress}
                    </div>
                    <div className="text-[10px] text-slate-600">
                      WA/Telp: {printPhone}
                    </div>
                    <div className="mt-2 text-[10px] font-bold border border-slate-900 py-0.5 px-2 inline-block">
                      STRUK BUKTI PEMBAYARAN
                    </div>
                  </div>

                  <div className="py-2.5 border-b border-dashed border-slate-400 space-y-1 text-[10.5px]">
                    <div className="flex justify-between">
                      <span>No. Inv</span>
                      <span className="font-bold">{selectedInvoice.invoiceNumber}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Tanggal</span>
                      <span>{selectedInvoice.invoiceDate}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Pasien</span>
                      <span className="font-bold truncate max-w-[140px]">{selectedInvoice.patientName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>No. RM</span>
                      <span>{selectedInvoice.rmNumber || '-'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Dokter</span>
                      <span className="truncate max-w-[140px]">{selectedInvoice.doctorName || '-'}</span>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="py-2.5 border-b border-dashed border-slate-400 space-y-1 text-[10.5px]">
                    <div className="flex justify-between font-bold">
                      <span className="truncate max-w-[150px]">{selectedInvoice.packageName}</span>
                      <span>{formatRupiah(selectedInvoice.subtotal)}</span>
                    </div>
                    {invoiceItems && invoiceItems.length > 0 && invoiceItems.map((item, idx) => (
                      <div key={`thermal-item-${item.id || item.productId}-${idx}`} className="flex justify-between text-[10px] text-slate-700">
                        <span className="truncate max-w-[150px]">
                          + {item.productName} ({item.quantity} {item.unit})
                        </span>
                        <span>{item.itemType === 'INCLUDED' ? 'Rp 0' : formatRupiah(item.totalAmount)}</span>
                      </div>
                    ))}
                  </div>

                  {/* Totals */}
                  <div className="py-2.5 border-b border-dashed border-slate-400 space-y-1 text-[11px]">
                    {selectedInvoice.discount > 0 && (
                      <div className="flex justify-between text-slate-700">
                        <span>Diskon:</span>
                        <span>- {formatRupiah(selectedInvoice.discount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-black text-xs pt-1">
                      <span>TOTAL:</span>
                      <span>{formatRupiah(selectedInvoice.totalAmount)}</span>
                    </div>
                    <div className="flex justify-between font-bold">
                      <span>DIBAYAR:</span>
                      <span>{formatRupiah(selectedInvoice.paidAmount)}</span>
                    </div>
                    <div className="flex justify-between font-black">
                      <span>SISA:</span>
                      <span>{selectedInvoice.remainingAmount > 0 ? formatRupiah(selectedInvoice.remainingAmount) : 'LUNAS (Rp 0)'}</span>
                    </div>
                  </div>

                  {/* Riwayat Transaksi POS */}
                  {selectedInvoice.payments && selectedInvoice.payments.length > 0 ? (
                    <div className="py-2 border-b border-dashed border-slate-400 text-[10px] space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold block">Riwayat Transaksi:</span>
                        {selectedInvoice.status !== 'CANCELLED' && selectedInvoice.status !== 'VOID' && (
                          <button
                            type="button"
                            onClick={() => handleOpenEditPaymentMethod(selectedInvoice)}
                            className="no-print inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[8.5px] font-sans font-bold uppercase cursor-pointer"
                            title="Ubah tipe pembayaran (Transfer / QRIS / Tunai)"
                          >
                            <Edit3 className="w-2.5 h-2.5" />
                            <span>Edit Tipe Bayar</span>
                          </button>
                        )}
                      </div>
                      {selectedInvoice.payments.map((p, idx) => (
                        <div key={`thermal-pay-${p.id}-${idx}`} className="flex justify-between text-slate-600">
                          <span>• {p.paymentType} ({p.paymentMethod})</span>
                          <span>{formatRupiah(p.amount)}</span>
                        </div>
                      ))}
                    </div>
                  ) : selectedInvoice.paidAmount > 0 && selectedInvoice.status !== 'CANCELLED' && selectedInvoice.status !== 'VOID' ? (
                    <div className="no-print py-2 border-b border-dashed border-slate-400 text-[10px] flex items-center justify-between gap-2">
                      <span className="text-amber-800 font-sans font-bold text-[9px]">Metode belum tercatat</span>
                      <button
                        type="button"
                        onClick={() => handleOpenEditPaymentMethod(selectedInvoice)}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-[8.5px] font-sans font-bold uppercase cursor-pointer"
                      >
                        <Edit3 className="w-2.5 h-2.5" />
                        <span>Edit Tipe Bayar</span>
                      </button>
                    </div>
                  ) : null}

                  <div className="text-center pt-3 text-[9.5px] text-slate-600 space-y-1">
                    <p className="font-bold">*** TERIMA KASIH ***</p>
                    <p className="italic">{settings.invoiceFooter || 'Semoga Ananda lekas pulih dan sehat selalu.'}</p>
                    <p className="text-[8.5px] text-slate-400">Kasir: {activeCashierName}</p>
                  </div>
                </div>
              );
              })()}
            </div>

            {/* Action Footer (No Print) */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-3 border-t border-slate-200 bg-slate-50 shrink-0 no-print">
              <div className="text-xs font-medium">
                {printFormat === 'A4' ? (
                  <span className="text-emerald-700 font-bold flex items-center gap-1">
                    ✓ Format A4 Dioptimalkan: 1 Lembar Pas
                  </span>
                ) : (
                  <span className="text-sky-700 font-bold flex items-center gap-1">
                    ✓ Format Struk Kasir Thermal (POS 58/80mm)
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!selectedInvoice) return;
                    const elemId = printFormat === 'A4' ? 'invoice-print-document' : 'invoice-pos-document';
                    openElementInNewTab(elemId, {
                      title: printFormat === 'A4' 
                        ? `Invoice #${selectedInvoice.invoiceNumber} - ${selectedInvoice.patientName}`
                        : `Struk POS #${selectedInvoice.invoiceNumber} - ${selectedInvoice.patientName}`,
                      paperSize: printFormat === 'A4' ? 'A4' : 'POS-80',
                      clinicName: settings?.clinicName || 'Nano Circumcision Clinic'
                    });
                  }}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-sky-700 border border-slate-300 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors"
                  title="Buka pratinjau di tab baru untuk cetak mandiri atau simpan PDF"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Tab Baru / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!selectedInvoice) return;
                    setPrintFormat('A4');
                    setTimeout(() => {
                      printElementById('invoice-print-document', {
                        title: `Invoice #${selectedInvoice.invoiceNumber} - ${selectedInvoice.patientName}`,
                        paperSize: 'A4',
                        clinicName: settings?.clinicName || 'Nano Circumcision Clinic'
                      });
                    }, 50);
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors ${
                    printFormat === 'A4'
                      ? 'bg-slate-900 hover:bg-slate-800 text-white ring-2 ring-slate-900 ring-offset-1'
                      : 'bg-white hover:bg-slate-100 text-slate-800 border border-slate-300'
                  }`}
                >
                  <PrintInvoiceIcon size={16} />
                  Cetak Invoice (1 Lembar A4)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!selectedInvoice) return;
                    setPrintFormat('POS');
                    setTimeout(() => {
                      printElementById('invoice-pos-document', {
                        title: `Struk POS #${selectedInvoice.invoiceNumber} - ${selectedInvoice.patientName}`,
                        paperSize: 'POS-80',
                        clinicName: settings?.clinicName || 'Nano Circumcision Clinic'
                      });
                    }, 50);
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors ${
                    printFormat === 'POS'
                      ? 'bg-sky-600 hover:bg-sky-500 text-white ring-2 ring-sky-600 ring-offset-1'
                      : 'bg-white hover:bg-slate-100 text-slate-800 border border-slate-300'
                  }`}
                >
                  <PrintReceiptIcon size={16} />
                  Cetak Struk POS
                </button>
                <button
                  type="button"
                  onClick={() => setIsPrintModalOpen(false)}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <DpReceiptPrintModal
        isOpen={Boolean(dpReceiptData)}
        onClose={() => setDpReceiptData(null)}
        data={dpReceiptData}
      />

      {/* Modal: Edit Tipe Pembayaran (Transfer / QRIS / Tunai) Terintegrasi Penuh */}
      {editingPaymentMethodInvoice && (
        <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-hidden no-print">
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[92vh] shadow-2xl border border-slate-200 flex flex-col overflow-hidden my-auto">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 shrink-0 bg-amber-50/50">
              <div>
                <h3 className="text-base font-black text-slate-900 uppercase tracking-tight flex items-center gap-2">
                  <Edit3 className="w-4 h-4 text-amber-600" />
                  <span>Edit Tipe Pembayaran</span>
                </h3>
                <p className="text-xs text-slate-500 font-mono mt-0.5">
                  {editingPaymentMethodInvoice.invoiceNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingPaymentMethodInvoice(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitEditPaymentMethod} className="flex-1 flex flex-col min-h-0 overflow-hidden">
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Nama Pasien:</span>
                    <span className="font-bold text-slate-900">{editingPaymentMethodInvoice.patientName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">No. Rekam Medis:</span>
                    <span className="font-mono font-bold text-sky-700">{editingPaymentMethodInvoice.rmNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Total Sudah Dibayar:</span>
                    <span className="font-bold text-emerald-700">
                      {formatRupiah(editingPaymentMethodInvoice.paidAmount)}
                    </span>
                  </div>
                </div>

                {(() => {
                  const activePayments = (editingPaymentMethodInvoice.payments || []).filter(
                    (p) => p.recognitionStatus !== 'REFUNDED'
                  );
                  if (activePayments.length <= 1) return null;
                  return (
                    <div>
                      <label className="block text-[11px] font-black text-slate-600 uppercase mb-1.5">
                        Transaksi Pembayaran yang Diubah:
                      </label>
                      <select
                        value={editTargetPaymentId === 'ALL' ? 'ALL' : String(editTargetPaymentId)}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === 'ALL') {
                            setEditTargetPaymentId('ALL');
                          } else {
                            const pid = Number(val);
                            setEditTargetPaymentId(pid);
                            const found = activePayments.find((p) => p.id === pid);
                            if (found) {
                              const upper = String(found.paymentMethod || '').toUpperCase();
                              setEditPaymentMethodValue(
                                upper === 'QRIS' ? 'QRIS' : upper === 'CASH' ? 'CASH' : 'TRANSFER'
                              );
                            }
                          }
                        }}
                        className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
                      >
                        <option value="ALL">
                          Semua Riwayat Pembayaran ({activePayments.length} transaksi)
                        </option>
                        {activePayments.map((p) => (
                          <option key={`target-pay-${p.id}`} value={String(p.id)}>
                            {p.paymentType} • {formatRupiah(p.amount)} ({p.paymentMethod}) — {p.paymentDate}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })()}

                <div>
                  <label className="block text-[11px] font-black text-slate-600 uppercase mb-2">
                    Pilih Tipe Pembayaran (Terintegrasi Pendaftaran &amp; Kasir):
                  </label>
                  <div className="space-y-2">
                    {PAYMENT_METHOD_OPTIONS.map((opt) => {
                      const isSelected = editPaymentMethodValue === opt.value;
                      return (
                        <label
                          key={opt.value}
                          className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-sky-50 border-sky-400 ring-2 ring-sky-200'
                              : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="radio"
                              name="editPaymentMethodValue"
                              value={opt.value}
                              checked={isSelected}
                              onChange={() => setEditPaymentMethodValue(opt.value)}
                              className="w-4 h-4 text-sky-600 cursor-pointer"
                            />
                            <div>
                              <div className="text-xs font-black text-slate-900">{opt.label}</div>
                              <div className="text-[10px] font-medium text-slate-500">
                                Kode sistem: {opt.shortLabel}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-black uppercase border ${opt.badgeClass}`}
                          >
                            {opt.shortLabel}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 font-medium leading-relaxed">
                  Perubahan ini hanya mengganti tipe pembayaran pada transaksi yang sudah ada (tanpa menambah nominal atau membuat pembayaran baru) dan otomatis tersinkron ke Invoice, Data Pasien, dan Laporan Keuangan.
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-slate-100 bg-slate-50 shrink-0">
                <button
                  type="button"
                  disabled={isUpdatingPaymentMethod}
                  onClick={() => setEditingPaymentMethodInvoice(null)}
                  className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold uppercase cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingPaymentMethod}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-sm cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
                >
                  {isUpdatingPaymentMethod ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    'Simpan Tipe Bayar'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <StandaloneProductSaleModal
        isOpen={isRetailSaleModalOpen}
        onClose={() => setIsRetailSaleModalOpen(false)}
      />
    </div>
  );
};
