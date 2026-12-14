import React, { useState, useEffect, useMemo } from 'react';
import { useClinic } from '../../context/ClinicContext';
import { ExpenseTransaction } from '../../types';
import {
  TrendingDown, TrendingUp, Plus, Search, Filter, Calendar, DollarSign,
  X, Pencil, Trash2, AlertTriangle, ChevronLeft, ChevronRight,
  Download, FileSpreadsheet, ExternalLink, Building, Layers, Lock
} from 'lucide-react';
import { NanoMasterLogo, PrintReportIcon } from '../common/PrintIcons';
import { printElementById, openElementInNewTab } from '../../utils/universalPrintHelper';
import { downloadElementAsPdf } from '../../utils/pdfHelper';
import { downloadCsv, CsvCell } from '../../utils/csvHelper';
import { canViewRevenueAndProfit } from '../../utils/permissionUtils';

interface MonthlyExpenseSummaryItem {
  periodMonth: string; // YYYY-MM
  monthLabel: string;
  completedProceduresCount: number;
  monthlyRevenue: number;
  packageRevenue: number;
  addonRevenue: number;
  deferredDpAmount: number;
  operatingExpense: number;
  expenseCount: number;
  doctorFeeExpenseAmount: number;
  doctorFeeExpenseCount: number;
  doctorFees: number;
  employeeFeesAndSalaries: number;
  addonHpp: number;
  revenueAfterOperatingExpense: number;
  totalAllBeban: number;
  netProfit: number;
  categoryBreakdown: Array<{
    categoryName: string;
    count: number;
    amount: number;
  }>;
}

interface MonthlyExpenseReportResponse {
  branchCode: string;
  year: string;
  availableYears: string[];
  months: MonthlyExpenseSummaryItem[];
  totals: {
    completedProceduresCount: number;
    monthlyRevenue: number;
    deferredDpAmount: number;
    operatingExpense: number;
    expenseCount: number;
    doctorFees: number;
    employeeFeesAndSalaries: number;
    addonHpp: number;
    revenueAfterOperatingExpense: number;
    totalAllBeban: number;
    netProfit: number;
  };
}

const INDO_MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const formatMonthLabel = (ym: string) => {
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return ym || '-';
  const [y, m] = ym.split('-');
  const idx = parseInt(m, 10) - 1;
  return idx >= 0 && idx <= 11 ? `${INDO_MONTHS[idx]} ${y}` : ym;
};

export const ExpenseListView: React.FC = () => {
  const {
    expenses,
    expenseCategories,
    addExpense,
    updateExpense,
    deleteExpense,
    showToast,
    settings,
    currentUser,
    branches,
    activeBranchCode,
    getHeaders,
  } = useClinic();

  const now = new Date();
  const currentYm = now.toISOString().slice(0, 7);
  const currentYearNum = now.getFullYear();
  const currentMonthNum = now.getMonth() + 1;

  // View & Filter State
  const [viewMode, setViewMode] = useState<'MONTH' | 'ALL_MONTHS'>('MONTH');
  const [selectedMonth, setSelectedMonth] = useState<number>(currentMonthNum);
  const [selectedYear, setSelectedYear] = useState<number>(currentYearNum);
  const [allMonthsYearFilter, setAllMonthsYearFilter] = useState<string>('ALL');
  const [selectedBranch, setSelectedBranch] = useState<string>(activeBranchCode || 'ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [hideDoctorFeeRows, setHideDoctorFeeRows] = useState(true);

  // Backend Monthly Summary & Branch-scoped Expenses
  const [monthlyReport, setMonthlyReport] = useState<MonthlyExpenseReportResponse | null>(null);
  const [scopedExpenses, setScopedExpenses] = useState<ExpenseTransaction[]>(expenses);
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  // Modal Create/Edit/Delete State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseTransaction | null>(null);
  const [deletingExpense, setDeletingExpense] = useState<ExpenseTransaction | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const [expenseCategoryId, setExpenseCategoryId] = useState<number>(expenseCategories[0]?.id || 1);
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [accountingPeriod, setAccountingPeriod] = useState(() => currentYm);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'TRANSFER'>('TRANSFER');
  const [vendor, setVendor] = useState('');
  const [notes, setNotes] = useState('');
  const [formBranchCode, setFormBranchCode] = useState<string>('PUSAT');

  const canSeeFinancials = canViewRevenueAndProfit(currentUser);
  const selectedPeriodYm = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;

  useEffect(() => {
    setSelectedBranch(activeBranchCode || 'ALL');
  }, [activeBranchCode]);

  const fetchMonthlyClassification = async () => {
    try {
      setIsLoadingReport(true);
      const effectiveBranch = selectedBranch || activeBranchCode || 'ALL';
      const headers = getHeaders ? getHeaders(effectiveBranch) : {
        'Content-Type': 'application/json',
        'x-branch-code': effectiveBranch,
      };

      const params = new URLSearchParams();
      params.append('branchCode', effectiveBranch);
      if (viewMode === 'ALL_MONTHS' && allMonthsYearFilter !== 'ALL') {
        params.append('year', allMonthsYearFilter);
      }

      const [repRes, expRes] = await Promise.all([
        fetch(`/api/reports/expenses-monthly?${params.toString()}`, { headers }),
        fetch(`/api/expenses?branchCode=${encodeURIComponent(effectiveBranch)}`, { headers }),
      ]);

      if (repRes.ok) {
        const repData = await repRes.json();
        setMonthlyReport(repData);
      }
      if (expRes.ok) {
        const expData = await expRes.json();
        if (Array.isArray(expData)) {
          setScopedExpenses(expData);
        }
      }
    } catch (err) {
      console.error('Failed to fetch monthly expense classification:', err);
    } finally {
      setIsLoadingReport(false);
    }
  };

  useEffect(() => {
    fetchMonthlyClassification();
  }, [expenses, selectedBranch, activeBranchCode, viewMode, allMonthsYearFilter]);

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val || 0);
  };

  const formatFinancialRupiah = (val: number) => {
    if (!canSeeFinancials) return 'Rp •••••••• (Terkunci)';
    return formatRupiah(val);
  };

  const handlePrevMonth = () => {
    if (selectedMonth === 1) {
      setSelectedMonth(12);
      setSelectedYear((y) => y - 1);
    } else {
      setSelectedMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 12) {
      setSelectedMonth(1);
      setSelectedYear((y) => y + 1);
    } else {
      setSelectedMonth((m) => m + 1);
    }
  };

  const getExpensePeriod = (exp: ExpenseTransaction) => {
    return (exp.accountingPeriod && /^\d{4}-\d{2}$/.test(exp.accountingPeriod))
      ? exp.accountingPeriod
      : (exp.expenseDate || '').slice(0, 7);
  };

  const isDoctorFeeCategorySelected = useMemo(() => {
    if (categoryFilter === 'ALL') return false;
    const cat = expenseCategories.find((c) => String(c.id) === categoryFilter);
    return cat?.name === 'Fee Dokter Khitan';
  }, [categoryFilter, expenseCategories]);

  // Base filtered expenses (search, category, doctor-fee toggle)
  const baseFilteredExpenses = useMemo(() => {
    const sourceList = scopedExpenses.length > 0 || selectedBranch !== (activeBranchCode || 'ALL')
      ? scopedExpenses
      : expenses;

    return sourceList.filter((e) => {
      if (hideDoctorFeeRows && !isDoctorFeeCategorySelected && e.categoryName === 'Fee Dokter Khitan') {
        return false;
      }

      const titleText = e.title || e.description || '';
      const transText = e.transactionNumber || '';
      const vendorText = e.vendor || '';

      const matchesSearch =
        titleText.toLowerCase().includes(searchTerm.toLowerCase()) ||
        transText.toLowerCase().includes(searchTerm.toLowerCase()) ||
        vendorText.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (e.categoryName || '').toLowerCase().includes(searchTerm.toLowerCase());

      const catId = e.expenseCategoryId || (e as any).categoryId;
      const matchesCat = categoryFilter === 'ALL' || String(catId) === categoryFilter;

      const periodYm = getExpensePeriod(e);
      if (viewMode === 'MONTH') {
        return matchesSearch && matchesCat && periodYm === selectedPeriodYm;
      }
      if (allMonthsYearFilter !== 'ALL') {
        return matchesSearch && matchesCat && periodYm.startsWith(allMonthsYearFilter);
      }
      return matchesSearch && matchesCat;
    });
  }, [
    scopedExpenses,
    expenses,
    selectedBranch,
    activeBranchCode,
    hideDoctorFeeRows,
    isDoctorFeeCategorySelected,
    searchTerm,
    categoryFilter,
    viewMode,
    selectedPeriodYm,
    allMonthsYearFilter,
  ]);

  // Group filtered expenses per YYYY-MM for ALL_MONTHS mode
  const groupedExpensesByMonth = useMemo(() => {
    const groups: Record<string, ExpenseTransaction[]> = {};
    for (const exp of baseFilteredExpenses) {
      const ym = getExpensePeriod(exp) || 'TANPA-PERIODE';
      if (!groups[ym]) groups[ym] = [];
      groups[ym].push(exp);
    }
    return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a));
  }, [baseFilteredExpenses]);

  const totalFilteredNominal = useMemo(
    () => baseFilteredExpenses.reduce((acc, curr) => acc + (curr.amount || 0), 0),
    [baseFilteredExpenses]
  );

  // Selected Month Financial Summary (from /api/reports/expenses-monthly)
  const selectedMonthSummary: MonthlyExpenseSummaryItem = useMemo(() => {
    const found = monthlyReport?.months?.find((m) => m.periodMonth === selectedPeriodYm);
    if (found) return found;

    // Fallback empty month object if not returned yet
    return {
      periodMonth: selectedPeriodYm,
      monthLabel: formatMonthLabel(selectedPeriodYm),
      completedProceduresCount: 0,
      monthlyRevenue: 0,
      packageRevenue: 0,
      addonRevenue: 0,
      deferredDpAmount: 0,
      operatingExpense: viewMode === 'MONTH' ? totalFilteredNominal : 0,
      expenseCount: viewMode === 'MONTH' ? baseFilteredExpenses.length : 0,
      doctorFeeExpenseAmount: 0,
      doctorFeeExpenseCount: 0,
      doctorFees: 0,
      employeeFeesAndSalaries: 0,
      addonHpp: 0,
      revenueAfterOperatingExpense: -(viewMode === 'MONTH' ? totalFilteredNominal : 0),
      totalAllBeban: viewMode === 'MONTH' ? totalFilteredNominal : 0,
      netProfit: -(viewMode === 'MONTH' ? totalFilteredNominal : 0),
      categoryBreakdown: [],
    };
  }, [monthlyReport, selectedPeriodYm, viewMode, totalFilteredNominal, baseFilteredExpenses.length]);

  const monthlyMapByYm = useMemo(() => {
    const m = new Map<string, MonthlyExpenseSummaryItem>();
    for (const item of monthlyReport?.months || []) {
      m.set(item.periodMonth, item);
    }
    return m;
  }, [monthlyReport]);

  const availableYears = useMemo(() => {
    const set = new Set<number>([2025, 2026, 2027, currentYearNum]);
    for (const y of monthlyReport?.availableYears || []) {
      const num = parseInt(y, 10);
      if (!isNaN(num)) set.add(num);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [monthlyReport, currentYearNum]);

  const activeSummaryCards = viewMode === 'MONTH'
    ? {
        label: selectedMonthSummary.monthLabel,
        completedProceduresCount: selectedMonthSummary.completedProceduresCount,
        monthlyRevenue: selectedMonthSummary.monthlyRevenue,
        operatingExpense: selectedMonthSummary.operatingExpense,
        expenseCount: selectedMonthSummary.expenseCount,
        revenueAfterOperatingExpense: selectedMonthSummary.revenueAfterOperatingExpense,
        doctorAndSdmFees: selectedMonthSummary.doctorFees + selectedMonthSummary.employeeFeesAndSalaries + selectedMonthSummary.addonHpp,
        netProfit: selectedMonthSummary.netProfit,
      }
    : {
        label: allMonthsYearFilter === 'ALL' ? 'Semua Bulan' : `Tahun ${allMonthsYearFilter}`,
        completedProceduresCount: monthlyReport?.totals?.completedProceduresCount ?? 0,
        monthlyRevenue: monthlyReport?.totals?.monthlyRevenue ?? 0,
        operatingExpense: monthlyReport?.totals?.operatingExpense ?? 0,
        expenseCount: monthlyReport?.totals?.expenseCount ?? 0,
        revenueAfterOperatingExpense: monthlyReport?.totals?.revenueAfterOperatingExpense ?? 0,
        doctorAndSdmFees:
          (monthlyReport?.totals?.doctorFees ?? 0) +
          (monthlyReport?.totals?.employeeFeesAndSalaries ?? 0) +
          (monthlyReport?.totals?.addonHpp ?? 0),
        netProfit: monthlyReport?.totals?.netProfit ?? 0,
      };

  const getSelectedBranchLabel = () => {
    if (!selectedBranch || selectedBranch === 'ALL') return 'Semua Cabang (Konsolidasi)';
    const found = branches.find((b) => b.code.toUpperCase() === selectedBranch.toUpperCase());
    return found ? `${found.name} (${found.code})` : selectedBranch;
  };

  const getReportPeriodTitle = () => {
    if (viewMode === 'MONTH') return `Bulan ${formatMonthLabel(selectedPeriodYm)}`;
    if (allMonthsYearFilter !== 'ALL') return `Rekap Per Bulan Tahun ${allMonthsYearFilter}`;
    return 'Rekap Klasifikasi Per Bulan (Semua Periode)';
  };

  const handleOpenCreate = () => {
    const defaultDate =
      viewMode === 'MONTH' && selectedPeriodYm !== currentYm
        ? `${selectedPeriodYm}-01`
        : new Date().toISOString().split('T')[0];
    const defaultCat = expenseCategories.find((c) => c.name !== 'Fee Dokter Khitan') || expenseCategories[0];

    setEditingExpense(null);
    setExpenseCategoryId(defaultCat?.id || 1);
    setExpenseDate(defaultDate);
    setAccountingPeriod(viewMode === 'MONTH' ? selectedPeriodYm : defaultDate.slice(0, 7));
    setTitle('');
    setAmount(0);
    setPaymentMethod('TRANSFER');
    setVendor('');
    setNotes('');
    setFormBranchCode(selectedBranch && selectedBranch !== 'ALL' ? selectedBranch : (branches[0]?.code || 'PUSAT'));
    setIsModalOpen(true);
  };

  const handleOpenEdit = (exp: ExpenseTransaction) => {
    const expDate = exp.expenseDate || new Date().toISOString().split('T')[0];
    setEditingExpense(exp);
    const catId = exp.expenseCategoryId || (exp as any).categoryId || expenseCategories[0]?.id || 1;
    setExpenseCategoryId(Number(catId));
    setExpenseDate(expDate);
    setAccountingPeriod(exp.accountingPeriod || expDate.slice(0, 7));
    setTitle(exp.title || exp.description || '');
    setAmount(Number(exp.amount) || 0);
    setPaymentMethod(exp.paymentMethod === 'CASH' ? 'CASH' : 'TRANSFER');
    setVendor(exp.vendor || '');
    setNotes(exp.notes || '');
    setFormBranchCode(exp.branchCode || 'PUSAT');
    setIsModalOpen(true);
  };

  const handleOpenDelete = (exp: ExpenseTransaction) => {
    setDeletingExpense(exp);
    setDeleteReason('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || amount <= 0) {
      showToast('Judul/rincian pengeluaran dan nominal (lebih besar dari 0) wajib diisi', 'error');
      return;
    }

    const cat = expenseCategories.find((c) => c.id === Number(expenseCategoryId));
    const resolvedPeriod = accountingPeriod || expenseDate.slice(0, 7);
    setIsSubmitting(true);
    try {
      if (editingExpense) {
        const res = await updateExpense(editingExpense.id, {
          expenseCategoryId: Number(expenseCategoryId),
          categoryId: Number(expenseCategoryId),
          categoryName: cat?.name || 'Operasional',
          expenseDate,
          accountingPeriod: resolvedPeriod,
          title: title.trim(),
          description: title.trim(),
          amount: Number(amount),
          paymentMethod,
          vendor: vendor.trim(),
          notes: notes.trim(),
          branchCode: formBranchCode,
        });
        if (res.success) {
          setIsModalOpen(false);
          setEditingExpense(null);
          await fetchMonthlyClassification();
        }
      } else {
        const res = await addExpense({
          expenseCategoryId: Number(expenseCategoryId),
          categoryId: Number(expenseCategoryId),
          categoryName: cat?.name || 'Operasional',
          expenseDate,
          accountingPeriod: resolvedPeriod,
          title: title.trim(),
          description: title.trim(),
          amount: Number(amount),
          paymentMethod,
          vendor: vendor.trim(),
          notes: notes.trim(),
          branchCode: formBranchCode,
        });
        if (res.success) {
          setIsModalOpen(false);
          setTitle('');
          setAmount(0);
          setVendor('');
          setNotes('');
          await fetchMonthlyClassification();
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingExpense) return;
    setIsSubmitting(true);
    try {
      const res = await deleteExpense(deletingExpense.id, deleteReason.trim() || 'Dihapus dari menu beban operasional');
      if (res.success) {
        setDeletingExpense(null);
        await fetchMonthlyClassification();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrintReport = () => {
    printElementById('expense-monthly-report-print-document', {
      title: `Laporan Beban Operasional Per Bulan - ${getReportPeriodTitle()}`,
      paperSize: 'A4',
      clinicName: settings?.clinicName || 'Nano Circumcision Clinic',
    });
  };

  const handleOpenNewTab = () => {
    openElementInNewTab('expense-monthly-report-print-document', {
      title: `Laporan Beban Operasional Per Bulan - ${getReportPeriodTitle()}`,
      paperSize: 'A4',
      clinicName: settings?.clinicName || 'Nano Circumcision Clinic',
    });
  };

  const handleDownloadPdf = async () => {
    try {
      setIsDownloadingPdf(true);
      showToast('Menyiapkan PDF Laporan Beban Operasional Per Bulan...', 'info');
      const slug = getReportPeriodTitle().replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
      const res = await downloadElementAsPdf('expense-monthly-report-print-document', {
        filename: `Laporan_Beban_Operasional_${selectedBranch || 'ALL'}_${slug}.pdf`,
        margin: [8, 8, 8, 8],
        format: 'a4',
        orientation: 'portrait',
        scale: 2,
      });
      if (res.success) {
        showToast('PDF Laporan Beban Operasional berhasil diunduh!', 'success');
      } else {
        showToast('Gagal mengunduh PDF: ' + (res.error || 'Terjadi kesalahan'), 'error');
      }
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handleExportCsv = () => {
    const clinicName = settings?.clinicName || 'NANO CIRCUMCISION CLINIC';
    const userName = currentUser?.fullName || currentUser?.name || currentUser?.email || 'Admin';
    const maskVal = (v: number): CsvCell => (canSeeFinancials ? v : 'Terkunci (Khusus Owner)');
    const periodSlug = getReportPeriodTitle().replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');

    const rows: CsvCell[][] = [
      ['KLINIK', clinicName],
      ['CABANG', getSelectedBranchLabel()],
      ['PERIODE LAPORAN', getReportPeriodTitle()],
      ['DICETAK OLEH', userName],
      ['WAKTU EKSPOR', new Date().toLocaleString('id-ID')],
      [],
      ['REKAP KLASIFIKASI BEBAN OPERASIONAL & PENGURANGAN PENDAPATAN PER BULAN'],
      [
        'Periode Bulan',
        'Tindakan Selesai',
        'Pendapatan Bulanan (Rp)',
        'Beban Operasional Bulan (Rp)',
        'Pendapatan Setelah Beban Ops (Rp)',
        'Fee Dokter & Gaji SDM (Rp)',
        'Laba Bersih Bulan (Rp)',
        'Jumlah Transaksi Ops',
      ],
    ];

    const monthsForCsv =
      viewMode === 'MONTH'
        ? [selectedMonthSummary]
        : (monthlyReport?.months || []);

    for (const m of monthsForCsv) {
      rows.push([
        m.monthLabel,
        m.completedProceduresCount,
        maskVal(m.monthlyRevenue),
        m.operatingExpense,
        maskVal(m.revenueAfterOperatingExpense),
        maskVal(m.doctorFees + m.employeeFeesAndSalaries + m.addonHpp),
        maskVal(m.netProfit),
        m.expenseCount,
      ]);
    }

    rows.push([]);
    rows.push(['RINCIAN TRANSAKSI BEBAN OPERASIONAL', getReportPeriodTitle()]);
    rows.push([
      'No',
      'Periode Bulan',
      'Tanggal',
      'No. Transaksi',
      'Cabang',
      'Kategori',
      'Keterangan / Item',
      'Metode Bayar',
      'Nominal (Rp)',
    ]);

    baseFilteredExpenses.forEach((exp, idx) => {
      rows.push([
        idx + 1,
        formatMonthLabel(getExpensePeriod(exp)),
        exp.expenseDate || '-',
        exp.transactionNumber || '-',
        exp.branchCode || 'PUSAT',
        exp.categoryName || 'Operasional',
        exp.title || exp.description || '-',
        exp.paymentMethod || 'TRANSFER',
        exp.amount || 0,
      ]);
    });

    const res = downloadCsv(`Laporan_Beban_Operasional_${selectedBranch || 'ALL'}_${periodSlug}.csv`, rows);
    if (res.success) {
      showToast(`Laporan CSV berhasil diunduh (${res.filename})!`, 'success');
    } else {
      showToast('Gagal mengekspor CSV: ' + (res.error || 'Terjadi kesalahan'), 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
            <span className="text-xs font-mono font-bold text-slate-500 uppercase tracking-widest">
              Klasifikasi Pengeluaran Klinik Per Bulan
            </span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight uppercase mt-0.5">
            Laporan Beban Operasional Per Bulan
          </h1>
          <p className="text-slate-500 text-sm font-medium">
            Beban operasional diklasifikasikan per bulan untuk langsung mengurangi pendapatan bulanan pada periode masing-masing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isDownloadingPdf}
            onClick={handleDownloadPdf}
            className="px-3.5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-xs transition-all disabled:opacity-50"
            title="Unduh Laporan Beban Operasional Per Bulan (PDF)"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isDownloadingPdf ? 'Mengunduh...' : 'Download PDF'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2.5 bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-xs transition-all"
            title="Ekspor ke CSV (Excel / Google Sheets)"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>

          <button
            type="button"
            onClick={handleOpenNewTab}
            className="px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors"
            title="Buka pratinjau cetak di tab baru"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Tab Baru</span>
          </button>

          <button
            type="button"
            onClick={handlePrintReport}
            className="px-3.5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
          >
            <PrintReportIcon size={16} />
            <span>Cetak Laporan</span>
          </button>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="px-4 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-sm transition-all cursor-pointer flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Catat Pengeluaran</span>
          </button>
        </div>
      </div>

      {/* Restriction Notice for Non-Owner */}
      {!canSeeFinancials && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 flex items-start gap-3 shadow-xs no-print">
          <div className="w-9 h-9 rounded-xl bg-amber-200 text-amber-800 flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5 text-amber-900" />
          </div>
          <div>
            <h3 className="text-xs font-black text-amber-950 uppercase tracking-wider">
              Nominal Pendapatan &amp; Laba Bersih Disembunyikan
            </h3>
            <p className="text-xs text-amber-900/90 font-medium mt-0.5">
              Anda tetap dapat mengelola dan melihat klasifikasi beban operasional bulanan. Angka Pendapatan Bulanan &amp; Laba Bersih hanya ditampilkan untuk Owner atau akun berizin khusus.
            </p>
          </div>
        </div>
      )}

      {/* Monthly Period & Classification Toolbar */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-rose-600" />
              Klasifikasi Periode Bulan:
            </span>

            {/* Mode Switch */}
            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setViewMode('MONTH')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                  viewMode === 'MONTH'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Per Bulan (Detail)
              </button>
              <button
                type="button"
                onClick={() => setViewMode('ALL_MONTHS')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                  viewMode === 'ALL_MONTHS'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua Bulan (Dikelompokkan)
              </button>
            </div>
          </div>

          {/* Branch Selector */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
            <Building className="w-3.5 h-3.5 text-emerald-600" />
            <span className="text-[11px] font-black text-slate-500 uppercase">Cabang:</span>
            <select
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
            >
              <option value="ALL">Semua Cabang (Konsolidasi)</option>
              {branches.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Month / Year Picker + Search + Category Filter */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          {viewMode === 'MONTH' ? (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors cursor-pointer"
                title="Bulan Sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="py-2 px-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-black text-rose-900 focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
              >
                {INDO_MONTHS.map((label, idx) => (
                  <option key={label} value={idx + 1}>
                    {label}
                  </option>
                ))}
              </select>

              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="py-2 px-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-black text-rose-900 focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleNextMonth}
                className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors cursor-pointer"
                title="Bulan Berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-bold text-slate-600">Tahun:</span>
              <select
                value={allMonthsYearFilter}
                onChange={(e) => setAllMonthsYearFilter(e.target.value)}
                className="py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
              >
                <option value="ALL">Semua Tahun</option>
                {availableYears.map((y) => (
                  <option key={y} value={String(y)}>
                    Tahun {y}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari pengeluaran, kategori, vendor, no. transaksi..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          {/* Category Filter */}
          <div className="flex items-center gap-2 shrink-0">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
            >
              <option value="ALL">Semua Kategori Beban</option>
              {expenseCategories.map((c, idx) => (
                <option key={`exp-cat-opt-${c.id}-${idx}`} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Reconciliation Info Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
          <span>
            Periode Aktif: <strong className="text-slate-900">{getReportPeriodTitle()}</strong> • Cabang:{' '}
            <strong className="text-slate-900">{getSelectedBranchLabel()}</strong>
          </span>
          <label className="flex items-center gap-1.5 cursor-pointer select-none font-semibold text-slate-600">
            <input
              type="checkbox"
              checked={hideDoctorFeeRows}
              onChange={(e) => setHideDoctorFeeRows(e.target.checked)}
              className="rounded border-slate-300 text-rose-600"
            />
            <span>Pisahkan entri Auto-Sync Fee Dokter (sudah dihitung di pos Fee Dokter Laba Rugi)</span>
          </label>
        </div>
      </div>

      {/* PRINTABLE REPORT DOCUMENT CONTAINER (A4 Portrait) */}
      <div id="expense-monthly-report-print-document" className="space-y-6">
        {/* Printable Official Kop Surat */}
        <div data-pdf-show="flex" className="hidden print:flex print-kop items-center justify-between pb-4 mb-2 border-b-2 border-slate-900">
          <div className="flex items-center gap-4">
            <NanoMasterLogo
              src={settings.logoUrl}
              height={50}
              width={65}
              className="max-h-[50px] max-w-[65px] object-contain print-kop-logo"
            />
            <div>
              <h1 className="text-xl font-black text-slate-950 uppercase tracking-tight leading-tight">
                {settings.clinicName || 'NANO CIRCUMCISION'}
              </h1>
              <p className="text-xs font-bold text-slate-700">
                {(settings.tagline && settings.tagline !== 'Pusat Khitan Modern, Aman & Nyaman Tanpa Jahit' && settings.tagline !== 'Pusat Sunat Canggih & Modern Tanpa Jahit')
                  ? settings.tagline
                  : 'Sunat Canggih & Modern'}
              </p>
              <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                {settings.address} • Telp: {settings.phone}
              </p>
            </div>
          </div>
          <div className="text-right">
            <span className="inline-block px-3 py-1 bg-slate-900 text-white text-[10px] font-black uppercase tracking-wider rounded-md">
              LAPORAN BEBAN OPERASIONAL PER BULAN
            </span>
            <div className="text-xs font-bold text-slate-700 mt-1">
              {getReportPeriodTitle()} • {getSelectedBranchLabel()}
            </div>
          </div>
        </div>

        {/* 4 Summary Cards: Monthly Revenue -> (-) Operational Expense -> Remaining Revenue -> Net Profit */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase text-slate-500">
                Pendapatan ({activeSummaryCards.label})
              </span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center no-print">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div className="text-xl font-black font-mono text-emerald-600 mt-2">
              {formatFinancialRupiah(activeSummaryCards.monthlyRevenue)}
            </div>
            <p className="text-[11px] text-slate-400 font-medium mt-1">
              {activeSummaryCards.completedProceduresCount} tindakan selesai • DP ditahan tidak masuk
            </p>
          </div>

          <div className="bg-white p-5 rounded-2xl border-2 border-rose-200 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase text-rose-700">
                (-) Beban Operasional ({activeSummaryCards.label})
              </span>
              <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center no-print">
                <TrendingDown className="w-4 h-4" />
              </div>
            </div>
            <div className="text-xl font-black font-mono text-rose-600 mt-2">
              - {formatRupiah(activeSummaryCards.operatingExpense)}
            </div>
            <p className="text-[11px] text-slate-500 font-medium mt-1">
              {activeSummaryCards.expenseCount} item beban operasional bulan ini
            </p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase text-slate-500">
                Pendapatan Stlh Beban Ops
              </span>
              <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center no-print">
                <Layers className="w-4 h-4" />
              </div>
            </div>
            <div className={`text-xl font-black font-mono mt-2 ${
              activeSummaryCards.revenueAfterOperatingExpense >= 0 ? 'text-sky-700' : 'text-rose-600'
            }`}>
              {formatFinancialRupiah(activeSummaryCards.revenueAfterOperatingExpense)}
            </div>
            <p className="text-[11px] text-slate-400 font-medium mt-1">
              Pendapatan bulanan dikurangi beban operasional
            </p>
          </div>

          <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase text-slate-300">
                Laba Bersih ({activeSummaryCards.label})
              </span>
              <div className="w-8 h-8 rounded-lg bg-slate-800 text-emerald-400 flex items-center justify-center no-print">
                <DollarSign className="w-4 h-4" />
              </div>
            </div>
            <div className={`text-xl font-black font-mono mt-2 ${
              activeSummaryCards.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}>
              {formatFinancialRupiah(activeSummaryCards.netProfit)}
            </div>
            <p className="text-[11px] text-slate-400 font-medium mt-1">
              {canSeeFinancials
                ? `Setelah Fee Dokter & Gaji SDM: -${formatRupiah(activeSummaryCards.doctorAndSdmFees)}`
                : 'Laba bersih bulan terpilih'}
            </p>
          </div>
        </div>

        {/* Category Classification Breakdown for Selected Month */}
        {viewMode === 'MONTH' && selectedMonthSummary.categoryBreakdown.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div>
                <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                  Klasifikasi Beban Operasional per Kategori — {selectedMonthSummary.monthLabel}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Proporsi tiap pos biaya operasional terhadap total beban dan pendapatan bulan {selectedMonthSummary.monthLabel}.
                </p>
              </div>
              <span className="text-xs font-mono font-black text-rose-600">
                Total: {formatRupiah(selectedMonthSummary.operatingExpense)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {selectedMonthSummary.categoryBreakdown.map((cat) => {
                const pctOfExp = selectedMonthSummary.operatingExpense > 0
                  ? Math.round((cat.amount / selectedMonthSummary.operatingExpense) * 100)
                  : 0;
                return (
                  <div
                    key={cat.categoryName}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-black text-slate-800">{cat.categoryName}</div>
                      <div className="text-[10.5px] text-slate-500 font-medium">
                        {cat.count} transaksi • {pctOfExp}% dari beban ops
                      </div>
                    </div>
                    <div className="text-right font-mono font-black text-xs text-rose-600">
                      {formatRupiah(cat.amount)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Monthly Classification Table (Shows every month side-by-side & how operational expense reduces monthly revenue) */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs sm:text-sm font-black text-slate-900 uppercase tracking-wider">
                Rekapitulasi Klasifikasi Beban Operasional &amp; Pendapatan Per Bulan
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Setiap beban operasional hanya mengurangi pendapatan pada bulan periode akuntansinya. Klik baris bulan untuk melihat detail transaksi.
              </p>
            </div>
            {isLoadingReport && (
              <span className="text-[11px] font-bold text-slate-400">Memperbarui rekap...</span>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase text-[10.5px] font-black border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Periode Bulan</th>
                  <th className="py-3 px-3 text-center">Tindakan Selesai</th>
                  <th className="py-3 px-4 text-right">Pendapatan Bulanan</th>
                  <th className="py-3 px-4 text-right">(-) Beban Operasional</th>
                  <th className="py-3 px-4 text-right">Pendapatan Stlh Ops</th>
                  <th className="py-3 px-4 text-right">(-) Fee Dokter &amp; SDM</th>
                  <th className="py-3 px-4 text-right">Laba Bersih Bulan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {!monthlyReport || monthlyReport.months.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400 font-medium">
                      Belum ada data rekap bulanan.
                    </td>
                  </tr>
                ) : (
                  monthlyReport.months.map((m) => {
                    const isSelected = viewMode === 'MONTH' && m.periodMonth === selectedPeriodYm;
                    const sdmTotal = m.doctorFees + m.employeeFeesAndSalaries + m.addonHpp;
                    return (
                      <tr
                        key={m.periodMonth}
                        onClick={() => {
                          const [yStr, mStr] = m.periodMonth.split('-');
                          const y = parseInt(yStr, 10);
                          const mo = parseInt(mStr, 10);
                          if (!isNaN(y) && !isNaN(mo)) {
                            setSelectedYear(y);
                            setSelectedMonth(mo);
                            setViewMode('MONTH');
                          }
                        }}
                        className={`transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-rose-50/70 font-semibold'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span className={`font-black ${isSelected ? 'text-rose-700' : 'text-slate-900'}`}>
                              {m.monthLabel}
                            </span>
                            {isSelected && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-black uppercase no-print">
                                Dipilih
                              </span>
                            )}
                          </div>
                          <div className="text-[10.5px] text-slate-400">
                            {m.expenseCount} transaksi beban ops
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-slate-700">
                          {m.completedProceduresCount} anak
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700">
                          {formatFinancialRupiah(m.monthlyRevenue)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-rose-600">
                          - {formatRupiah(m.operatingExpense)}
                        </td>
                        <td className={`py-3 px-4 text-right font-mono font-bold ${
                          m.revenueAfterOperatingExpense >= 0 ? 'text-sky-700' : 'text-rose-600'
                        }`}>
                          {formatFinancialRupiah(m.revenueAfterOperatingExpense)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-medium text-amber-700">
                          - {formatFinancialRupiah(sdmTotal)}
                        </td>
                        <td className={`py-3 px-4 text-right font-mono font-black ${
                          m.netProfit >= 0 ? 'text-slate-900' : 'text-rose-600'
                        }`}>
                          {formatFinancialRupiah(m.netProfit)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {monthlyReport && monthlyReport.months.length > 0 && (
                <tfoot className="bg-slate-900 text-white text-xs font-black">
                  <tr>
                    <td className="py-3 px-4 uppercase">Total Akumulasi ({monthlyReport.months.length} Bulan)</td>
                    <td className="py-3 px-3 text-center">{monthlyReport.totals.completedProceduresCount} anak</td>
                    <td className="py-3 px-4 text-right font-mono text-emerald-400">
                      {formatFinancialRupiah(monthlyReport.totals.monthlyRevenue)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-rose-300">
                      - {formatRupiah(monthlyReport.totals.operatingExpense)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-sky-300">
                      {formatFinancialRupiah(monthlyReport.totals.revenueAfterOperatingExpense)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-amber-300">
                      - {formatFinancialRupiah(
                        monthlyReport.totals.doctorFees +
                        monthlyReport.totals.employeeFeesAndSalaries +
                        monthlyReport.totals.addonHpp
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-emerald-400">
                      {formatFinancialRupiah(monthlyReport.totals.netProfit)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>

        {/* Itemized Operational Expense Table (Filtered by Selected Month OR Grouped Per Month) */}
        {viewMode === 'MONTH' ? (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs sm:text-sm font-black text-slate-900 uppercase tracking-wider">
                  Rincian Beban Operasional — {formatMonthLabel(selectedPeriodYm)}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Menampilkan {baseFilteredExpenses.length} transaksi beban operasional yang mengurangi pendapatan bulan {formatMonthLabel(selectedPeriodYm)}.
                </p>
              </div>
              <span className="px-3 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-mono font-black text-xs">
                Total: {formatRupiah(totalFilteredNominal)}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] font-black border-b border-slate-200">
                  <tr>
                    <th className="py-3.5 px-4">No. Transaksi &amp; Tgl</th>
                    <th className="py-3.5 px-4">Kategori Beban</th>
                    <th className="py-3.5 px-4">Keterangan / Item</th>
                    <th className="py-3.5 px-4">Cabang</th>
                    <th className="py-3.5 px-4">Metode Bayar</th>
                    <th className="py-3.5 px-4 text-right">Nominal Beban</th>
                    <th className="py-3.5 px-4 text-center no-print">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {baseFilteredExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400 font-medium text-xs">
                        Belum ada transaksi beban operasional pada bulan {formatMonthLabel(selectedPeriodYm)}.
                      </td>
                    </tr>
                  ) : (
                    baseFilteredExpenses.map((exp, idx) => (
                      <tr key={`exp-row-${exp.id}-${idx}`} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-mono font-black text-slate-900 text-xs">{exp.transactionNumber}</div>
                          <div className="text-xs text-slate-400 mt-0.5">{exp.expenseDate}</div>
                          <div className="text-[10px] font-bold text-sky-700 mt-0.5">
                            Periode: {formatMonthLabel(getExpensePeriod(exp))}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-50 text-rose-700 border border-rose-100 uppercase">
                            {exp.categoryName}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900 text-xs sm:text-sm">{exp.title || exp.description || 'Pengeluaran'}</div>
                          {exp.notes && (
                            <div className="text-[11px] text-slate-400 italic mt-0.5">{exp.notes}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs font-bold text-slate-600">
                          {exp.branchCode || 'PUSAT'}
                        </td>
                        <td className="py-3 px-4 text-xs font-bold text-slate-600">
                          {exp.paymentMethod}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-black text-rose-600 text-sm">
                          {formatRupiah(exp.amount)}
                        </td>
                        <td className="py-3 px-4 text-center no-print">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(exp)}
                              className="p-1.5 text-slate-500 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition-colors cursor-pointer border border-transparent hover:border-sky-200"
                              title="Edit Pengeluaran"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenDelete(exp)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer border border-transparent hover:border-rose-200"
                              title="Hapus Pengeluaran"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {baseFilteredExpenses.length > 0 && (
                  <tfoot className="bg-rose-50/80 border-t-2 border-rose-200 text-xs font-black">
                    <tr>
                      <td colSpan={5} className="py-3 px-4 text-right uppercase text-rose-900">
                        Subtotal Beban Operasional {formatMonthLabel(selectedPeriodYm)}:
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-sm text-rose-700">
                        {formatRupiah(totalFilteredNominal)}
                      </td>
                      <td className="no-print"></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {groupedExpensesByMonth.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-8 text-center text-slate-400 text-xs font-medium">
                Belum ada transaksi beban operasional yang cocok dengan filter.
              </div>
            ) : (
              groupedExpensesByMonth.map(([ym, items]) => {
                const mStat = monthlyMapByYm.get(ym);
                const groupTotal = items.reduce((acc, it) => acc + (it.amount || 0), 0);
                return (
                  <div key={`group-${ym}`} className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                    <div className="p-4 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-xs sm:text-sm font-black uppercase tracking-wider">
                          {formatMonthLabel(ym)}
                        </div>
                        <div className="text-[11px] text-slate-300 mt-0.5">
                          {items.length} item pengeluaran operasional
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs">
                        {mStat && (
                          <>
                            <div className="text-right">
                              <div className="text-[10px] text-slate-400 uppercase">Pendapatan Bulan</div>
                              <div className="font-mono font-bold text-emerald-400">
                                {formatFinancialRupiah(mStat.monthlyRevenue)}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-[10px] text-slate-400 uppercase">(-) Beban Ops</div>
                              <div className="font-mono font-bold text-rose-300">
                                - {formatRupiah(groupTotal)}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-[10px] text-slate-400 uppercase">Stlh Beban Ops</div>
                              <div className="font-mono font-black text-sky-300">
                                {formatFinancialRupiah(mStat.monthlyRevenue - groupTotal)}
                              </div>
                            </div>
                          </>
                        )}
                        {!mStat && (
                          <div className="text-right">
                            <div className="text-[10px] text-slate-400 uppercase">Total Beban</div>
                            <div className="font-mono font-black text-rose-300">{formatRupiah(groupTotal)}</div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-slate-500 uppercase text-[10.5px] font-black border-b border-slate-200">
                          <tr>
                            <th className="py-3 px-4">No. Transaksi &amp; Tgl</th>
                            <th className="py-3 px-4">Kategori</th>
                            <th className="py-3 px-4">Keterangan / Item</th>
                            <th className="py-3 px-4">Cabang</th>
                            <th className="py-3 px-4">Metode</th>
                            <th className="py-3 px-4 text-right">Nominal</th>
                            <th className="py-3 px-4 text-center no-print">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {items.map((exp, idx) => (
                            <tr key={`grp-${ym}-exp-${exp.id}-${idx}`} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-2.5 px-4">
                                <div className="font-mono font-black text-slate-900 text-xs">{exp.transactionNumber}</div>
                                <div className="text-[11px] text-slate-400">{exp.expenseDate}</div>
                              </td>
                              <td className="py-2.5 px-4">
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-50 text-rose-700 border border-rose-100 uppercase">
                                  {exp.categoryName}
                                </span>
                              </td>
                              <td className="py-2.5 px-4">
                                <div className="font-bold text-slate-900 text-xs">{exp.title || exp.description || 'Pengeluaran'}</div>
                                {exp.notes && <div className="text-[11px] text-slate-400 italic">{exp.notes}</div>}
                              </td>
                              <td className="py-2.5 px-4 text-xs font-bold text-slate-600">{exp.branchCode || 'PUSAT'}</td>
                              <td className="py-2.5 px-4 text-xs font-bold text-slate-600">{exp.paymentMethod}</td>
                              <td className="py-2.5 px-4 text-right font-mono font-black text-rose-600 text-xs sm:text-sm">
                                {formatRupiah(exp.amount)}
                              </td>
                              <td className="py-2.5 px-4 text-center no-print">
                                <div className="flex items-center justify-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEdit(exp)}
                                    className="p-1.5 text-slate-500 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition-colors cursor-pointer"
                                    title="Edit Pengeluaran"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenDelete(exp)}
                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                    title="Hapus Pengeluaran"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Modal Tambah / Edit Pengeluaran */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h3 className="text-base font-black text-slate-900 uppercase">
                  {editingExpense ? 'Edit Pengeluaran Klinik' : 'Catat Pengeluaran Klinik'}
                </h3>
                {editingExpense && (
                  <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                    No: <span className="font-bold text-rose-600">{editingExpense.transactionNumber}</span>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsModalOpen(false);
                  setEditingExpense(null);
                }}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-black text-slate-600 uppercase mb-1">
                    Kategori Pengeluaran:
                  </label>
                  <select
                    value={expenseCategoryId}
                    onChange={(e) => setExpenseCategoryId(Number(e.target.value))}
                    className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  >
                    {expenseCategories.map((c, idx) => (
                      <option key={`modal-cat-opt-${c.id}-${idx}`} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-600 uppercase mb-1">
                    Cabang Klinik:
                  </label>
                  <select
                    value={formBranchCode}
                    onChange={(e) => setFormBranchCode(e.target.value)}
                    className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  >
                    {branches.length > 0 ? (
                      branches.map((b) => (
                        <option key={`modal-br-${b.code}`} value={b.code}>
                          {b.name} ({b.code})
                        </option>
                      ))
                    ) : (
                      <option value="PUSAT">Klinik Pusat (PUSAT)</option>
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-black text-slate-600 uppercase mb-1">
                    Tanggal Pengeluaran:
                  </label>
                  <input
                    type="date"
                    required
                    value={expenseDate}
                    onChange={(e) => {
                      const nextDate = e.target.value;
                      const prevDefault = expenseDate.slice(0, 7);
                      setExpenseDate(nextDate);
                      if (!accountingPeriod || accountingPeriod === prevDefault) {
                        setAccountingPeriod(nextDate.slice(0, 7));
                      }
                    }}
                    className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-black text-slate-600 uppercase mb-1">
                    Periode Bulan (Potong Omzet):
                  </label>
                  <input
                    type="month"
                    required
                    value={accountingPeriod}
                    onChange={(e) => setAccountingPeriod(e.target.value)}
                    className="w-full py-2 px-3 bg-sky-50 border border-sky-200 rounded-xl text-xs font-bold text-sky-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-600 uppercase mb-1">
                  Nama / Rincian Pengeluaran:
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Tagihan Listrik & Air Bulan Desember"
                  className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-600 uppercase mb-1">
                  Nominal Pengeluaran (Rp):
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={amount || ''}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  placeholder="0"
                  className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-black text-rose-600 focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-black text-slate-600 uppercase mb-1">
                    Metode Bayar:
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e: any) => setPaymentMethod(e.target.value)}
                    className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  >
                    <option value="TRANSFER">Transfer Kas Operasional</option>
                    <option value="CASH">Kas Kecil (Petty Cash)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-600 uppercase mb-1">
                    Vendor / Supplier:
                  </label>
                  <input
                    type="text"
                    value={vendor}
                    onChange={(e) => setVendor(e.target.value)}
                    placeholder="e.g. PT Medika Mandiri"
                    className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-600 uppercase mb-1">
                  Catatan Tambahan:
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Keterangan pendukung"
                  className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    setIsModalOpen(false);
                    setEditingExpense(null);
                  }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold uppercase transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-sm transition-all cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Menyimpan...' : (editingExpense ? 'Simpan Perubahan' : 'Simpan Pengeluaran')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Pengeluaran */}
      {deletingExpense && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-start gap-3 mb-4">
              <div className="p-2.5 bg-rose-100 text-rose-600 rounded-xl">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-black text-slate-900 uppercase">
                  Hapus Pengeluaran Operasional?
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tindakan ini akan menghapus catatan beban dari pembukuan bulan {formatMonthLabel(getExpensePeriod(deletingExpense))}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeletingExpense(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 mb-4 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">No. Transaksi:</span>
                <span className="font-mono font-bold text-slate-800">{deletingExpense.transactionNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Periode Bulan:</span>
                <span className="font-bold text-sky-700">{formatMonthLabel(getExpensePeriod(deletingExpense))}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Kategori:</span>
                <span className="font-semibold text-rose-700">{deletingExpense.categoryName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Rincian:</span>
                <span className="font-bold text-slate-900 text-right max-w-[200px] truncate">
                  {deletingExpense.title || deletingExpense.description}
                </span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-slate-200">
                <span className="font-bold text-slate-700">Nominal:</span>
                <span className="font-mono font-black text-rose-600 text-sm">
                  {formatRupiah(deletingExpense.amount)}
                </span>
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-[11px] font-black text-slate-600 uppercase mb-1">
                Alasan Penghapusan (Opsional):
              </label>
              <input
                type="text"
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder="e.g. Salah input nominal / duplikat"
                className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setDeletingExpense(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold uppercase transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleConfirmDelete}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-sm transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {isSubmitting ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
