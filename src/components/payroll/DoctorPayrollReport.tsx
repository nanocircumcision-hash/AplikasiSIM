import React, { useState, useMemo } from 'react';
import { useClinic } from '../../context/ClinicContext';
import { 
  Stethoscope, Calendar, CheckCircle2, Clock, AlertCircle, 
  DollarSign, Printer, ChevronDown, ChevronUp, ArrowRight, 
  CreditCard, Check, ShieldCheck, Sparkles, Filter, FileText,
  User, Building, X, ExternalLink, RefreshCw, Award, Download,
  Trash2, Edit3
} from 'lucide-react';
import { DoctorFeeTransaction } from '../../types';
import { NanoMasterLogo, PrintDocumentIcon } from '../common/PrintIcons';
import { printElementById, openElementInNewTab } from '../../utils/universalPrintHelper';
import { downloadElementAsPdf } from '../../utils/pdfHelper';
import { MonthPeriodPicker } from '../common/MonthPeriodPicker';

interface DoctorPayrollReportProps {
  selectedPeriod: string;
  onPeriodChange: (period: string) => void;
}

export const DoctorPayrollReport: React.FC<DoctorPayrollReportProps> = ({
  selectedPeriod,
  onPeriodChange,
}) => {
  const { 
    doctorFees, 
    doctors, 
    circumcisionMethods,
    doctorMethodFees,
    updateDoctorFee,
    updateDoctorFeeStatus, 
    payDoctorFeesBatch,
    syncDoctorFeesWithMaster,
    createDoctorFee,
    deleteDoctorFee,
    currentUser, 
    settings,
    showToast 
  } = useClinic();

  // Selected doctor filter
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('ALL');
  // Selected patient category filter (ALL, VIP, REGULER)
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<'ALL' | 'VIP' | 'REGULER'>('ALL');
  // Expanded doctors accordion state
  const [expandedDoctors, setExpandedDoctors] = useState<Record<number, boolean>>({});
  // Sync state
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  // Manual Fee Modal State
  const [isManualModalOpen, setIsManualModalOpen] = useState<boolean>(false);
  const [selectedDoctorForManual, setSelectedDoctorForManual] = useState<any>(null);
  const [manualForm, setManualForm] = useState({
    feeAmount: 150000,
    feeDate: new Date().toISOString().slice(0, 10),
    title: 'Fee Tindakan Khusus / Kasus Penyulit',
    notes: '',
    status: 'APPROVED' as 'PENDING' | 'APPROVED',
  });
  const [isSubmittingManual, setIsSubmittingManual] = useState<boolean>(false);

  // Strict Owner / Super Admin authority for editing/deleting approved doctor fees
  const isOwnerOrSuperAdmin = useMemo(() => {
    const role = (currentUser?.role || '').trim().toLowerCase();
    return role === 'owner' || role === 'super_admin' || role === 'superadmin' || role === 'super admin' || role === 'master';
  }, [currentUser]);

  // Edit Fee Modal State (Owner / Super Admin only)
  const [editingFee, setEditingFee] = useState<DoctorFeeTransaction | null>(null);
  const [editFeeForm, setEditFeeForm] = useState({
    doctorId: 0,
    feeAmount: 0,
    feeDate: '',
    title: '',
    methodName: '',
    patientCondition: 'STANDAR',
    serviceType: 'REGULER' as 'REGULER' | 'VIP',
    status: 'APPROVED' as 'PENDING' | 'APPROVED',
    notes: '',
  });
  const [isSavingEditFee, setIsSavingEditFee] = useState<boolean>(false);

  // Delete Confirmation Modal State (Owner / Super Admin only)
  const [deletingFee, setDeletingFee] = useState<DoctorFeeTransaction | null>(null);
  const [isDeletingFee, setIsDeletingFee] = useState<boolean>(false);

  // Payment Modal state for paying doctor fees
  const [payingDoctor, setPayingDoctor] = useState<{
    doctor: any;
    fees: DoctorFeeTransaction[];
  } | null>(null);
  const [payMethod, setPayMethod] = useState<'TRANSFER' | 'CASH' | 'QRIS'>('TRANSFER');
  const [payDate, setPayDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [payNotes, setPayNotes] = useState<string>('');
  const [isSubmittingPay, setIsSubmittingPay] = useState<boolean>(false);

  // Print Slip Modal state
  const [slipDoctor, setSlipDoctor] = useState<{
    doctor: any;
    fees: DoctorFeeTransaction[];
    regulerCount: number;
    regulerTotal: number;
    regulerRate: number;
    regulerTiers: Array<{ rate: number; count: number; total: number }>;
    vipCount: number;
    vipTotal: number;
    vipRate: number;
    vipTiers: Array<{ rate: number; count: number; total: number }>;
    detailedItems: Array<{
      key: string;
      methodLabel: string;
      conditionLabel: string;
      isVip: boolean;
      count: number;
      rate: number;
      total: number;
    }>;
    manualCount?: number;
    manualTotal?: number;
    manualFees?: DoctorFeeTransaction[];
  } | null>(null);
  const [isSlipModalOpen, setIsSlipModalOpen] = useState<boolean>(false);
  const [showZeroSlipCategories, setShowZeroSlipCategories] = useState<boolean>(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState<boolean>(false);

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val || 0);
  };

  const toggleDoctorExpand = (doctorId: number) => {
    setExpandedDoctors(prev => ({
      ...prev,
      [doctorId]: !prev[doctorId]
    }));
  };

  // Helper to determine if fee is VIP
  const isFeeVip = (f: DoctorFeeTransaction) => {
    const svc = (f.serviceType || '').trim().toUpperCase();
    if (svc === 'VIP') return true;
    if (svc === 'REGULER' || svc === 'REG') return false;
    const code = (f.categoryCode || '').toUpperCase();
    const name = (f.categoryName || '').toUpperCase();
    const pkg = (f.packageName || '').toUpperCase();
    return code.includes('VIP') || name.includes('VIP') || pkg.includes('VIP');
  };

  // Helper to normalize method name for clear slip labels
  const normalizeMethodLabel = (rawMethodName?: string | null, fallbackPkgName?: string | null) => {
    const rawSource = (rawMethodName || fallbackPkgName || 'Tindakan Khitan').trim();
    const lowerSource = `${rawMethodName || ''} ${fallbackPkgName || ''}`.toLowerCase();
    if (lowerSource.includes('bipolar') || lowerSource.includes('glans') || lowerSource.includes('pensealer')) {
      return 'Bipolar (Glanspro)';
    }
    if (lowerSource.includes('nano') || lowerSource.includes('klemp') || lowerSource.includes('klem')) {
      return 'Nano Klemp';
    }
    if (lowerSource.includes('super ring') || lowerSource.includes('ring')) {
      return rawSource.replace(/^metode\s+(tindakan\s+)?/i, '').trim() || 'Ring';
    }
    return rawSource.replace(/^metode\s+(tindakan\s+)?/i, '').trim() || 'Tindakan Khitan';
  };

  // Helper to normalize clinical patient condition label
  const normalizeConditionLabel = (rawCondition?: string | null, lowerContext = '') => {
    const rawCond = (rawCondition || '').toUpperCase().trim();
    if (rawCond === 'GEMUK') return 'Gemuk';
    if (rawCond === 'ABK') return 'ABK';
    if (rawCond === 'REMAJA') return 'Remaja';
    if (rawCond === 'DEWASA') return lowerContext.includes('remaja') ? 'Remaja' : 'Dewasa';
    if (rawCond === 'STANDAR' || rawCond === 'NORMAL') return 'Normal';
    if (lowerContext.includes('gemuk') || lowerContext.includes('obesitas')) return 'Gemuk';
    if (lowerContext.includes('abk')) return 'ABK';
    if (lowerContext.includes('remaja')) return 'Remaja';
    if (lowerContext.includes('dewasa')) return 'Dewasa';
    return 'Normal';
  };

  const CONDITION_SORT_ORDER: Record<string, number> = {
    Normal: 0,
    Gemuk: 1,
    Remaja: 2,
    Dewasa: 3,
    ABK: 4,
  };

  const getConditionBadgeClasses = (conditionLabel: string) => {
    if (conditionLabel === 'Gemuk') return 'bg-amber-50 text-amber-800 border-amber-200';
    if (conditionLabel === 'ABK') return 'bg-purple-50 text-purple-800 border-purple-200';
    if (conditionLabel === 'Dewasa') return 'bg-rose-50 text-rose-800 border-rose-200';
    if (conditionLabel === 'Remaja') return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  };

  const formatCategoryRowTitle = (item: { methodLabel: string; conditionLabel: string; isVip: boolean }) => {
    return `Pasien ${item.isVip ? 'VIP' : 'Reguler'} ${item.methodLabel} — ${item.conditionLabel}`;
  };

  // Helper to extract clean method and patient condition label for detailed slip rows
  const getProcedureMethodAndCondition = (f: DoctorFeeTransaction) => {
    const lowerSource = `${f.methodName || ''} ${f.packageName || ''}`.toLowerCase();
    const methodLabel = normalizeMethodLabel(f.methodName, f.packageName);

    // 1. Use explicit non-STANDAR patientCondition from DB first
    let effectiveCond = (f.patientCondition || '').toUpperCase().trim();

    // 2. Recover structured condition from auto-generated bracket note if missing or STANDAR
    if ((!effectiveCond || effectiveCond === 'STANDAR' || effectiveCond === 'NORMAL') && f.notes) {
      const match = f.notes.match(/\[[^\]]*-\s*(STANDAR|NORMAL|GEMUK|ABK|DEWASA|REMAJA)\s+(VIP|REGULER)\]/i);
      if (match) {
        const noteCond = match[1].toUpperCase();
        if (!effectiveCond || (noteCond !== 'STANDAR' && noteCond !== 'NORMAL')) {
          effectiveCond = noteCond;
        }
      }
    }

    let conditionLabel = normalizeConditionLabel(effectiveCond, lowerSource);

    // 3. If condition resolved to Normal/STANDAR, check if the exact feeAmount uniquely matches
    //    a non-STANDAR active rule in Pengaturan Tarif per Metode (and differs from the STANDAR rule rate).
    //    This fixes legacy live records where patient_condition was lost before saving was patched.
    if (conditionLabel === 'Normal' && doctorMethodFees && doctorMethodFees.length > 0) {
      const isVip = isFeeVip(f);
      const feeAmt = Number(f.feeAmount) || 0;
      const docIdNum = Number(f.doctorId);
      const feeBranch = (f.branchCode || '').trim().toUpperCase();
      const normRuleBranch = (b?: string | null) => {
        const s = (b || '').trim().toUpperCase();
        return !s || s === 'ALL' || s === 'GLOBAL' || s === 'SEMUA' ? null : s;
      };

      const effectiveByCond = new Map<string, { rate: number; priority: number }>();
      doctorMethodFees.forEach(r => {
        if (r.isActive === false) return;
        const isGlobal = r.doctorId === null || r.doctorId === 0 || r.doctorId === undefined;
        const isThisDoc = Number(r.doctorId) === docIdNum;
        if (!isGlobal && !isThisDoc) return;
        const rBranch = normRuleBranch(r.branchCode);
        const isExactBranch = Boolean(feeBranch && rBranch && rBranch === feeBranch);
        if (rBranch && !isExactBranch) return;
        if (normalizeMethodLabel(r.methodName) !== methodLabel) return;
        const priority = (isThisDoc ? 2 : 0) + (isExactBranch ? 1 : 0);
        const condKey = normalizeConditionLabel(r.patientCondition, (r.methodName || '').toLowerCase());
        const rate = Number(isVip ? r.vipFee : r.regulerFee) || 0;
        const prev = effectiveByCond.get(condKey);
        if (!prev || priority > prev.priority) {
          effectiveByCond.set(condKey, { rate, priority });
        }
      });

      const stdEntry = effectiveByCond.get('Normal');
      const matchesStandard = stdEntry !== undefined && stdEntry.rate === feeAmt;
      if (!matchesStandard && feeAmt > 0) {
        const matchingSpecialConds: string[] = [];
        effectiveByCond.forEach((entry, condKey) => {
          if (condKey !== 'Normal' && entry.rate === feeAmt) {
            matchingSpecialConds.push(condKey);
          }
        });
        if (matchingSpecialConds.length === 1) {
          conditionLabel = matchingSpecialConds[0];
        }
      }
    }

    return { methodLabel, conditionLabel };
  };

  // Download PDF handler
  const handleDownloadDoctorPdf = async () => {
    if (!slipDoctor) return;
    try {
      setIsDownloadingPdf(true);
      showToast('Menyiapkan berkas PDF Slip Honorarium Dokter...', 'info');
      const cleanDocName = slipDoctor.doctor.name.replace(/[^a-zA-Z0-9]/g, '_');
      const filename = `Slip_Honorarium_${cleanDocName}_${selectedPeriod || 'Semua'}.pdf`;
      const res = await downloadElementAsPdf('doctor-fee-slip-print', {
        filename,
        margin: [8, 8, 8, 8],
        format: 'a4',
        orientation: 'portrait',
      });
      if (res.success) {
        showToast('Slip honorarium dokter berhasil diunduh dalam format PDF!', 'success');
      } else {
        showToast('Gagal mengunduh PDF: ' + (res.error || 'Terjadi kesalahan sistem'), 'error');
      }
    } catch (err: any) {
      showToast('Gagal mengunduh PDF: ' + (err.message || String(err)), 'error');
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // Filter fees by period, non-cancelled status, selected doctor, and category filter
  const periodFees = useMemo(() => {
    return doctorFees.filter((f) => {
      const inPeriod = !selectedPeriod || f.feeDate.startsWith(selectedPeriod);
      const notCancelled = f.status !== 'CANCELLED';
      const matchDoc = selectedDoctorId === 'ALL' || String(f.doctorId) === selectedDoctorId;
      const isVip = isFeeVip(f);
      const matchCategory = 
        selectedCategoryFilter === 'ALL' ||
        (selectedCategoryFilter === 'VIP' && isVip) ||
        (selectedCategoryFilter === 'REGULER' && !isVip);

      return inPeriod && notCancelled && matchDoc && matchCategory;
    });
  }, [doctorFees, selectedPeriod, selectedDoctorId, selectedCategoryFilter]);

  // Overall Aggregates for Period
  const totalPeriodFee = periodFees.reduce((sum, f) => sum + f.feeAmount, 0);
  const totalPatients = periodFees.length;
  const totalPaid = periodFees.filter(f => f.status === 'PAID').reduce((sum, f) => sum + f.feeAmount, 0);
  const totalUnpaid = periodFees.filter(f => f.status !== 'PAID').reduce((sum, f) => sum + f.feeAmount, 0);
  const totalPending = periodFees.filter(f => f.status === 'PENDING').reduce((sum, f) => sum + f.feeAmount, 0);
  const totalApproved = periodFees.filter(f => f.status === 'APPROVED').reduce((sum, f) => sum + f.feeAmount, 0);

  // VIP & Reguler Period Aggregates
  const vipPeriodFees = periodFees.filter(isFeeVip);
  const regulerPeriodFees = periodFees.filter(f => !isFeeVip(f));
  const totalVipPatients = vipPeriodFees.length;
  const totalVipFee = vipPeriodFees.reduce((sum, f) => sum + f.feeAmount, 0);
  const totalRegulerPatients = regulerPeriodFees.length;
  const totalRegulerFee = regulerPeriodFees.reduce((sum, f) => sum + f.feeAmount, 0);

  // Group by doctor with VIP and Reguler breakdown (termasuk dokter lintas cabang yang memiliki fee di periode ini)
  const doctorSummaries = useMemo(() => {
    const doctorById = new Map<number, any>();
    doctors.forEach(d => doctorById.set(d.id, d));
    periodFees.forEach(f => {
      if (!doctorById.has(f.doctorId)) {
        doctorById.set(f.doctorId, {
          id: f.doctorId,
          name: f.doctorName || `Dokter #${f.doctorId}`,
          specialty: 'Dokter Operator Khitan',
          vipFee: 350000,
          regulerFee: 250000,
        });
      }
    });
    const allDocs = Array.from(doctorById.values());
    const docs = selectedDoctorId === 'ALL'
      ? allDocs
      : allDocs.filter(d => String(d.id) === selectedDoctorId);

    return docs.map(doc => {
      const docFees = periodFees.filter(f => f.doctorId === doc.id);
      
      // Separate procedure fees vs manual additional fees
      const procedureFees = docFees.filter(f => f.feeType !== 'MANUAL_ADDITIONAL');
      const manualFees = docFees.filter(f => f.feeType === 'MANUAL_ADDITIONAL');

      const patientCount = procedureFees.length;

      // VIP vs Reguler breakdown (hanya tindakan medis)
      const docVipFees = procedureFees.filter(isFeeVip);
      const docRegulerFees = procedureFees.filter(f => !isFeeVip(f));

      const groupByExactRate = (list: DoctorFeeTransaction[]) => {
        const map = new Map<number, { rate: number; count: number; total: number }>();
        list.forEach(f => {
          const rate = Number(f.feeAmount) || 0;
          const prev = map.get(rate);
          if (prev) {
            prev.count += 1;
            prev.total += rate;
          } else {
            map.set(rate, { rate, count: 1, total: rate });
          }
        });
        return Array.from(map.values()).sort((a, b) => a.rate - b.rate);
      };

      const vipTiers = groupByExactRate(docVipFees);
      const vipCount = docVipFees.length;
      const vipTotal = docVipFees.reduce((sum, f) => sum + f.feeAmount, 0);
      const vipFeePerPatient = vipTiers.length === 1
        ? vipTiers[0].rate
        : (vipCount === 0 ? (doc.vipFee ?? 350000) : vipTiers[0].rate);

      const regulerTiers = groupByExactRate(docRegulerFees);
      const regulerCount = docRegulerFees.length;
      const regulerTotal = docRegulerFees.reduce((sum, f) => sum + f.feeAmount, 0);
      const regulerFeePerPatient = regulerTiers.length === 1
        ? regulerTiers[0].rate
        : (regulerCount === 0 ? (doc.regulerFee ?? 250000) : regulerTiers[0].rate);

      // Fee Tambahan Manual breakdown
      const manualCount = manualFees.length;
      const manualTotal = manualFees.reduce((sum, f) => sum + f.feeAmount, 0);

      // Total komisi bulanan dokter = Tindakan Reguler + Tindakan VIP + Fee Tambahan Manual
      const feeTotal = regulerTotal + vipTotal + manualTotal;
      const avgFeePerPatient = patientCount > 0 ? Math.round((regulerTotal + vipTotal) / patientCount) : 0;

      const pendingFees = docFees.filter(f => f.status === 'PENDING');
      const approvedFees = docFees.filter(f => f.status === 'APPROVED');
      const paidFees = docFees.filter(f => f.status === 'PAID');

      // Group fees by package name
      const packageBreakdown: Record<string, { count: number; feePerPatient: number; total: number }> = {};
      procedureFees.forEach(f => {
        const pkgName = f.packageName || 'Tindakan Khitan';
        if (!packageBreakdown[pkgName]) {
          packageBreakdown[pkgName] = { count: 0, feePerPatient: f.feeAmount, total: 0 };
        }
        packageBreakdown[pkgName].count += 1;
        packageBreakdown[pkgName].total += f.feeAmount;
      });

      // Rincian detail per Metode + Kondisi (Normal/Gemuk/Remaja/Dewasa/ABK) + Kategori (VIP/Reguler) + Tarif Aktual
      const detailedMap = new Map<string, {
        key: string;
        methodLabel: string;
        conditionLabel: string;
        isVip: boolean;
        count: number;
        rate: number;
        total: number;
      }>();
      procedureFees.forEach(f => {
        const isVip = isFeeVip(f);
        const { methodLabel, conditionLabel } = getProcedureMethodAndCondition(f);
        const rate = Number(f.feeAmount) || 0;
        const key = `${methodLabel}__${conditionLabel}__${isVip ? 'VIP' : 'REGULER'}__${rate}`;
        const existing = detailedMap.get(key);
        if (existing) {
          existing.count += 1;
          existing.total += rate;
        } else {
          detailedMap.set(key, {
            key,
            methodLabel,
            conditionLabel,
            isVip,
            count: 1,
            rate,
            total: rate,
          });
        }
      });
      const detailedItems = Array.from(detailedMap.values()).sort((a, b) => {
        const mCmp = a.methodLabel.localeCompare(b.methodLabel, 'id');
        if (mCmp !== 0) return mCmp;
        if (a.isVip !== b.isVip) return a.isVip ? -1 : 1;
        const cDiff = (CONDITION_SORT_ORDER[a.conditionLabel] ?? 99) - (CONDITION_SORT_ORDER[b.conditionLabel] ?? 99);
        if (cDiff !== 0) return cDiff;
        return a.rate - b.rate;
      });

      return {
        doctor: doc,
        fees: docFees,
        procedureFees,
        manualFees,
        patientCount,
        feeTotal,
        avgFeePerPatient,
        regulerCount,
        regulerTotal,
        regulerFeePerPatient,
        regulerTiers,
        vipCount,
        vipTotal,
        vipFeePerPatient,
        vipTiers,
        detailedItems,
        manualCount,
        manualTotal,
        pendingCount: pendingFees.length,
        pendingAmount: pendingFees.reduce((sum, f) => sum + f.feeAmount, 0),
        approvedCount: approvedFees.length,
        approvedAmount: approvedFees.reduce((sum, f) => sum + f.feeAmount, 0),
        paidCount: paidFees.length,
        paidAmount: paidFees.reduce((sum, f) => sum + f.feeAmount, 0),
        packageBreakdown,
      };
    }).filter(summary => summary.fees.length > 0 || selectedDoctorId !== 'ALL');
  }, [doctors, periodFees, selectedDoctorId, doctorMethodFees]);

  // Handle single fee status update
  const handleSingleFeeStatus = async (feeId: number, status: 'APPROVED' | 'PAID' | 'CANCELLED') => {
    const role = (currentUser?.role || '').toLowerCase();
    const canManage = !currentUser || role === 'admin' || role === 'owner' || role.includes('admin') || role.includes('owner') || role.includes('master');
    if (!canManage) {
      showToast('Hanya Administrator atau Pemilik (Owner / Super Admin) yang berwenang memproses fee dokter.', 'error');
      return;
    }
    await updateDoctorFeeStatus(feeId, status, { paymentMethod: 'TRANSFER' });
  };

  // Open Manual Fee Modal for Doctor
  const handleOpenManualFeeModal = (doc: any) => {
    setSelectedDoctorForManual(doc);
    const defaultDate = selectedPeriod && selectedPeriod.length === 7
      ? `${selectedPeriod}-01`
      : new Date().toISOString().slice(0, 10);
    setManualForm({
      feeAmount: 150000,
      feeDate: defaultDate,
      title: 'Fee Tindakan Khusus / Kasus Penyulit',
      notes: `Fee tambahan periode ${selectedPeriod || 'berjalan'}`,
      status: 'APPROVED',
    });
    setIsManualModalOpen(true);
  };

  const handleSaveManualFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoctorForManual) return;
    if (!manualForm.feeAmount || Number(manualForm.feeAmount) <= 0) {
      showToast('Nominal fee tambahan harus lebih dari 0', 'error');
      return;
    }
    try {
      setIsSubmittingManual(true);
      const res = await createDoctorFee({
        doctorId: selectedDoctorForManual.id,
        feeAmount: Number(manualForm.feeAmount),
        feeDate: manualForm.feeDate,
        title: manualForm.title.trim() || 'Fee Tambahan Dokter',
        notes: manualForm.notes.trim() || undefined,
        status: manualForm.status,
      });
      if (res.success) {
        setIsManualModalOpen(false);
      }
    } finally {
      setIsSubmittingManual(false);
    }
  };

  const handleOpenEditFeeModal = (fee: DoctorFeeTransaction) => {
    if (!isOwnerOrSuperAdmin) {
      showToast('Akses Ditolak: Hanya Owner atau Super Admin yang dapat mengedit fee dokter.', 'error');
      return;
    }
    if (fee.status === 'PAID') {
      showToast('Fee yang sudah berstatus LUNAS (PAID) tidak dapat diubah.', 'error');
      return;
    }
    setEditingFee(fee);
    setEditFeeForm({
      doctorId: fee.doctorId,
      feeAmount: fee.feeAmount,
      feeDate: fee.feeDate || new Date().toISOString().slice(0, 10),
      title: fee.title || '',
      methodName: fee.methodName || fee.packageName || '',
      patientCondition: (fee.patientCondition || 'STANDAR').toUpperCase(),
      serviceType: isFeeVip(fee) ? 'VIP' : 'REGULER',
      status: fee.status === 'PENDING' ? 'PENDING' : 'APPROVED',
      notes: fee.notes || '',
    });
  };

  const handleSaveEditFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFee || !isOwnerOrSuperAdmin) return;
    if (isNaN(Number(editFeeForm.feeAmount)) || Number(editFeeForm.feeAmount) < 0) {
      showToast('Nominal fee dokter tidak valid', 'error');
      return;
    }
    try {
      setIsSavingEditFee(true);
      const isManual = editingFee.feeType === 'MANUAL_ADDITIONAL';
      const payload: any = {
        doctorId: Number(editFeeForm.doctorId),
        feeAmount: Math.round(Number(editFeeForm.feeAmount)),
        feeDate: editFeeForm.feeDate,
        status: editFeeForm.status,
        notes: editFeeForm.notes.trim(),
      };
      if (isManual) {
        payload.title = editFeeForm.title.trim() || 'Fee Tambahan Dokter';
      } else {
        payload.methodName = editFeeForm.methodName.trim();
        payload.patientCondition = editFeeForm.patientCondition;
        payload.serviceType = editFeeForm.serviceType;
      }
      const res = await updateDoctorFee(editingFee.id, payload);
      if (res.success) {
        setEditingFee(null);
      }
    } finally {
      setIsSavingEditFee(false);
    }
  };

  const handleOpenDeleteFeeModal = (fee: DoctorFeeTransaction) => {
    if (!isOwnerOrSuperAdmin) {
      showToast('Akses Ditolak: Hanya Owner atau Super Admin yang dapat menghapus fee dokter.', 'error');
      return;
    }
    if (fee.status === 'PAID') {
      showToast('Fee yang sudah berstatus LUNAS (PAID) tidak dapat dihapus.', 'error');
      return;
    }
    setDeletingFee(fee);
  };

  const handleConfirmDeleteFee = async () => {
    if (!deletingFee || !isOwnerOrSuperAdmin) return;
    try {
      setIsDeletingFee(true);
      const res = await deleteDoctorFee(deletingFee.id);
      if (res.success) {
        setDeletingFee(null);
      }
    } finally {
      setIsDeletingFee(false);
    }
  };

  // Synchronize doctor fees with latest master doctor data
  const handleSyncMaster = async () => {
    try {
      setIsSyncing(true);
      await syncDoctorFeesWithMaster(selectedDoctorId === 'ALL' ? undefined : Number(selectedDoctorId));
    } finally {
      setIsSyncing(false);
    }
  };

  // Open Batch Pay Modal
  const handleOpenPayModal = (docSummary: any) => {
    const role = (currentUser?.role || '').toLowerCase();
    const canManage = !currentUser || role === 'admin' || role === 'owner' || role.includes('admin') || role.includes('owner') || role.includes('master');
    if (!canManage) {
      showToast('Hanya Administrator atau Pemilik (Owner / Super Admin) yang berwenang mencairkan fee dokter.', 'error');
      return;
    }
    const unpaidFees = docSummary.fees.filter((f: DoctorFeeTransaction) => f.status !== 'PAID');
    if (unpaidFees.length === 0) {
      showToast('Semua fee dokter ini sudah dibayarkan / lunas.', 'info');
      return;
    }
    setPayingDoctor({
      doctor: docSummary.doctor,
      fees: unpaidFees,
    });
    setPayMethod('TRANSFER');
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayNotes(`Pencairan fee dokter periode ${selectedPeriod}`);
  };

  // Submit Batch Pay
  const handleConfirmBatchPay = async () => {
    if (!payingDoctor) return;
    try {
      setIsSubmittingPay(true);
      const feeIds = payingDoctor.fees.map(f => f.id);
      const res = await payDoctorFeesBatch({
        doctorId: payingDoctor.doctor.id,
        feeIds,
        paymentMethod: payMethod,
        paymentDate: payDate,
        notes: payNotes,
      });
      if (res && res.success) {
        setPayingDoctor(null);
      }
    } catch (err: any) {
      showToast('Gagal memproses pembayaran: ' + (err.message || String(err)), 'error');
    } finally {
      setIsSubmittingPay(false);
    }
  };

  // Open Slip Print Modal
  const handleOpenSlipModal = (docSummary: any) => {
    setSlipDoctor({
      doctor: docSummary.doctor,
      fees: docSummary.fees,
      regulerCount: docSummary.regulerCount,
      regulerTotal: docSummary.regulerTotal,
      regulerRate: docSummary.regulerFeePerPatient,
      regulerTiers: docSummary.regulerTiers || [],
      vipCount: docSummary.vipCount,
      vipTotal: docSummary.vipTotal,
      vipRate: docSummary.vipFeePerPatient,
      vipTiers: docSummary.vipTiers || [],
      detailedItems: docSummary.detailedItems || [],
      manualCount: docSummary.manualCount || 0,
      manualTotal: docSummary.manualTotal || 0,
      manualFees: docSummary.manualFees || [],
    });
    setIsSlipModalOpen(true);
  };

  // Number to Words (Terbilang Bahasa Indonesia)
  const terbilang = (angka: number): string => {
    const bilangan = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];
    angka = Math.floor(Math.abs(angka));
    if (angka < 12) return bilangan[angka];
    if (angka < 20) return terbilang(angka - 10) + ' Belas';
    if (angka < 100) return terbilang(Math.floor(angka / 10)) + ' Puluh ' + terbilang(angka % 10);
    if (angka < 200) return 'Seratus ' + terbilang(angka - 100);
    if (angka < 1000) return terbilang(Math.floor(angka / 100)) + ' Ratus ' + terbilang(angka % 100);
    if (angka < 2000) return 'Seribu ' + terbilang(angka - 1000);
    if (angka < 1000000) return terbilang(Math.floor(angka / 1000)) + ' Ribu ' + terbilang(angka % 1000);
    if (angka < 1000000000) return terbilang(Math.floor(angka / 1000000)) + ' Juta ' + terbilang(angka % 1000000);
    return terbilang(Math.floor(angka / 1000000000)) + ' Milyar ' + terbilang(angka % 1000000000);
  };

  return (
    <div className="space-y-6">
      {/* Header & Filter Controls */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-2.5 bg-gradient-to-tr from-sky-600 to-indigo-600 text-white rounded-xl shadow-xs shrink-0">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900 tracking-tight uppercase">
                Laporan Fee &amp; Payroll Dokter Khitan
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                Rekapitulasi honorarium dokter berdasarkan jumlah pasien VIP, Reguler, dan fee tambahan yang terintegrasi penuh dengan master data klinik.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* Sync With Master Button */}
            <button
              onClick={handleSyncMaster}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
              title="Sinkronkan transaksi fee pending dengan konfigurasi tarif master data dokter"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Sinkronisasi...' : 'Sinkron Data Master'}</span>
            </button>

            {/* Tombol Input Fee Tambahan Manual di Header */}
            <button
              onClick={() => handleOpenManualFeeModal(doctors[0])}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
              title="Input fee tambahan manual untuk dokter (otomatis masuk ke rekap komisi bulanan)"
            >
              <Sparkles className="w-3.5 h-3.5 text-purple-600" />
              <span>+ Input Fee Tambahan</span>
            </button>

            {/* Master Print Button */}
            <button
              onClick={() => {
                if (doctorSummaries.length === 0) {
                  showToast('Tidak ada data rekap fee dokter untuk dicetak pada periode ini', 'info');
                  return;
                }
                printElementById('master-doctor-payroll-print', { title: 'Rekap_Fee_Dokter_Periode_' + selectedPeriod });
              }}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Rekap Bulanan</span>
            </button>
          </div>
        </div>

        {/* Dedicated Filter Toolbar Row */}
        <div className="pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Period Picker (Cross-browser) */}
            <MonthPeriodPicker
              label="Periode:"
              value={selectedPeriod}
              onChange={onPeriodChange}
            />

            {/* Filter Doctor */}
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
              <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={selectedDoctorId}
                onChange={(e) => setSelectedDoctorId(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
              >
                <option value="ALL">Semua Dokter Operator</option>
                {doctors.map(d => (
                  <option key={d.id} value={String(d.id)}>{d.name}</option>
                ))}
              </select>
            </div>

            {/* Filter Kategori Pasien (VIP / Reguler) */}
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
              <Award className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <select
                value={selectedCategoryFilter}
                onChange={(e: any) => setSelectedCategoryFilter(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
              >
                <option value="ALL">Semua Jenis Pasien (VIP &amp; Reguler)</option>
                <option value="VIP">Hanya Pasien VIP</option>
                <option value="REGULER">Hanya Pasien Reguler</option>
              </select>
            </div>
          </div>

          <div className="text-xs font-semibold text-slate-500 tabular-nums">
            Menampilkan <span className="font-bold text-slate-900">{doctorSummaries.length} Dokter</span> · <span className="font-bold text-slate-900">{totalPatients} Transaksi</span>
          </div>
        </div>
      </div>

      {/* Financial Affiliation Notification Badge */}
      <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-sky-50 border border-emerald-200/80 px-5 py-3.5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-start sm:items-center gap-2.5 text-emerald-900">
          <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 font-bold">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <span className="font-black text-emerald-950">Terintegrasi Master &amp; Laporan Akuntansi:</span>{' '}
            Perhitungan fee otomatis mengambil tarif master dokter berdasarkan jenis pasien (<span className="font-bold text-amber-700">VIP</span> vs <span className="font-bold text-sky-700">Reguler</span>). Saat fee dicairkan (<span className="font-bold text-emerald-700">Lunas/PAID</span>), otomatis tercatat ke <span className="font-bold underline">Beban Pengeluaran Operasional</span> pada <span className="font-bold underline">Laporan Laba Rugi</span>.
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg text-[10px] font-black uppercase tracking-wider whitespace-nowrap">
            100% Master Integrated
          </span>
        </div>
      </div>

      {/* Summary KPI Cards: Total, Reguler, VIP, Paid, Unpaid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {/* Total Fee Card */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Fee Dokter</span>
            <div className="w-7 h-7 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center font-bold">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-black text-slate-900 font-mono tabular-nums mt-2">{formatRupiah(totalPeriodFee)}</div>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">{totalPatients} Pasien Khitan Ditangani</p>
        </div>

        {/* Pasien Reguler Breakdown Card */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-sky-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-sky-700 uppercase tracking-wider">Pasien Reguler</span>
            <div className="w-7 h-7 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center font-bold">
              <User className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-black text-sky-900 font-mono tabular-nums mt-2">{formatRupiah(totalRegulerFee)}</div>
          <p className="text-xs text-sky-700 mt-1 tabular-nums">{totalRegulerPatients} Pasien Reguler</p>
        </div>

        {/* Pasien VIP Breakdown Card */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-amber-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">Pasien VIP</span>
            <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-black text-amber-900 font-mono tabular-nums mt-2">{formatRupiah(totalVipFee)}</div>
          <p className="text-xs text-amber-700 mt-1 tabular-nums">{totalVipPatients} Pasien VIP</p>
        </div>

        {/* Telah Dibayar (PAID) */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Telah Dibayar (PAID)</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-black text-emerald-700 font-mono tabular-nums mt-2">{formatRupiah(totalPaid)}</div>
          <p className="text-xs text-emerald-600 mt-1">Sudah masuk beban operasional</p>
        </div>

        {/* Belum Selesai (PENDING / APPROVED) */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">Belum Cair</span>
            <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-black text-amber-700 font-mono tabular-nums mt-2">{formatRupiah(totalUnpaid)}</div>
          <p className="text-xs text-amber-700 mt-1 tabular-nums">{totalPending > 0 ? `${formatRupiah(totalPending)} Pending` : 'Siap dicairkan'}</p>
        </div>
      </div>

      {/* Doctor Payroll Breakdown List */}
      <div className="space-y-5">
        {doctorSummaries.length === 0 ? (
          <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 shadow-xs">
            <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-3 text-slate-400">
              <Stethoscope className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-700">Belum Ada Catatan Fee Dokter Pada Periode Ini</h3>
            <p className="text-xs text-slate-400 mt-1">
              Fee dokter akan terhitung otomatis ketika tindakan khitan selesai ditangani oleh dokter operator sesuai tarif master data.
            </p>
          </div>
        ) : (
          doctorSummaries.map((summary) => {
            const isExpanded = !!expandedDoctors[summary.doctor.id];
            const hasUnpaid = summary.pendingCount > 0 || summary.approvedCount > 0;

            return (
              <div 
                key={summary.doctor.id} 
                className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden transition-all hover:border-slate-300"
              >
                {/* Doctor Card Content */}
                <div className="p-5 sm:p-6 space-y-5">
                  {/* Zone 1: Doctor Identity Header & Action Buttons */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-sky-600 to-indigo-600 text-white flex items-center justify-center text-lg font-black shrink-0 shadow-xs">
                        {summary.doctor.name.replace(/^(dr\.|drg\.|dr\s+|drg\s+)/i, '').charAt(0) || 'D'}
                      </div>
                      <div>
                        <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                          {summary.doctor.name}
                        </h3>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-medium mt-0.5">
                          <span className="text-sky-700 font-semibold">
                            {summary.doctor.specialty || summary.doctor.specialization || 'Dokter Operator Khitan'}
                          </span>
                          {summary.doctor.sipNumber && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>SIP: {summary.doctor.sipNumber}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="font-bold text-slate-700 tabular-nums">{summary.patientCount} Pasien Ditangani</span>
                        </div>
                      </div>
                    </div>

                    {/* Action Toolbar */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleOpenManualFeeModal(summary.doctor)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
                        title="Input fee tambahan manual / insentif khusus dokter ini"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                        <span>+ Fee Tambahan</span>
                      </button>

                      {hasUnpaid && (
                        <button
                          onClick={() => handleOpenPayModal(summary)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
                          title="Cairkan fee dokter ini dan catat otomatis ke Beban Pengeluaran"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>Cairkan Fee Dokter</span>
                        </button>
                      )}

                      <button
                        onClick={() => handleOpenSlipModal(summary)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0"
                        title="Cetak Slip Rekapitulasi Honorarium Dokter"
                      >
                        <Printer className="w-3.5 h-3.5 text-slate-500" />
                        <span>Cetak Slip</span>
                      </button>

                      <button
                        onClick={() => toggleDoctorExpand(summary.doctor.id)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                          isExpanded
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                        title={isExpanded ? 'Sembunyikan rincian pasien' : 'Lihat rincian pasien'}
                      >
                        <span>{isExpanded ? 'Tutup Rincian' : `Rincian (${summary.fees.length})`}</span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {/* Zone 2: Full-Width Calculation Breakdown (Spacious 3 Columns) */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Perhitungan Fee Pasien (Berdasarkan Jumlah Pasien &amp; Kategori)
                      </span>
                      {Object.keys(summary.packageBreakdown).length > 1 && (
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          {Object.entries(summary.packageBreakdown).map(([pkg, data]: [string, any]) => (
                            <span key={pkg} className="tabular-nums">
                              {pkg}: <strong className="text-slate-700">{data.count}×</strong> ({formatRupiah(data.total)})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* Pasien Reguler Card */}
                      <div className="p-4 bg-sky-50/70 border border-sky-200/80 rounded-xl flex flex-col justify-between gap-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-black uppercase tracking-wider text-sky-800">
                            Pasien Reguler
                          </span>
                          <span className="text-xs font-bold text-sky-700 tabular-nums whitespace-nowrap">
                            {summary.regulerCount} Pasien
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between gap-3 pt-1 border-t border-sky-200/60">
                          {summary.regulerTiers && summary.regulerTiers.length > 1 ? (
                            <div className="flex flex-col gap-0.5 text-[11px] font-semibold text-sky-900/80 tabular-nums">
                              {summary.regulerTiers.map(tier => (
                                <span key={tier.rate} className="whitespace-nowrap">
                                  {tier.count} × {formatRupiah(tier.rate)}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs font-semibold text-sky-900/80 tabular-nums whitespace-nowrap">
                              {summary.regulerCount} × {formatRupiah(summary.regulerFeePerPatient)}
                            </span>
                          )}
                          <span className="text-base font-black text-sky-950 font-mono tabular-nums whitespace-nowrap">
                            {formatRupiah(summary.regulerTotal)}
                          </span>
                        </div>
                      </div>

                      {/* Pasien VIP Card */}
                      <div className="p-4 bg-amber-50/70 border border-amber-200/80 rounded-xl flex flex-col justify-between gap-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-black uppercase tracking-wider text-amber-800">
                            Pasien VIP
                          </span>
                          <span className="text-xs font-bold text-amber-700 tabular-nums whitespace-nowrap">
                            {summary.vipCount} Pasien
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between gap-3 pt-1 border-t border-amber-200/60">
                          {summary.vipTiers && summary.vipTiers.length > 1 ? (
                            <div className="flex flex-col gap-0.5 text-[11px] font-semibold text-amber-900/80 tabular-nums">
                              {summary.vipTiers.map(tier => (
                                <span key={tier.rate} className="whitespace-nowrap">
                                  {tier.count} × {formatRupiah(tier.rate)}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs font-semibold text-amber-900/80 tabular-nums whitespace-nowrap">
                              {summary.vipCount} × {formatRupiah(summary.vipFeePerPatient)}
                            </span>
                          )}
                          <span className="text-base font-black text-amber-950 font-mono tabular-nums whitespace-nowrap">
                            {formatRupiah(summary.vipTotal)}
                          </span>
                        </div>
                      </div>

                      {/* Fee Tambahan Manual Card */}
                      <div className="p-4 bg-purple-50/70 border border-purple-200/80 rounded-xl flex flex-col justify-between gap-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-black uppercase tracking-wider text-purple-800">
                            Fee Tambahan Manual
                          </span>
                          <span className="text-xs font-bold text-purple-700 tabular-nums whitespace-nowrap">
                            {summary.manualCount} Item
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between gap-3 pt-1 border-t border-purple-200/60">
                          <span className="text-xs font-semibold text-purple-900/80 whitespace-nowrap">
                            Insentif / Khusus
                          </span>
                          <span className="text-base font-black text-purple-950 font-mono tabular-nums whitespace-nowrap">
                            {formatRupiah(summary.manualTotal)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Rincian per Metode, Kondisi & Kategori */}
                    {summary.detailedItems && summary.detailedItems.length > 0 && (
                      <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/70 overflow-hidden">
                        <div className="px-3.5 py-2 border-b border-slate-200/70 flex items-center justify-between">
                          <span className="text-[10px] font-black uppercase tracking-wider text-slate-600">
                            Rincian per Metode, Kondisi &amp; Kategori Pasien
                          </span>
                          <span className="text-[10px] font-semibold text-slate-400">
                            {summary.detailedItems.length} kategori tindakan
                          </span>
                        </div>
                        <div className="divide-y divide-slate-200/60 bg-white/80">
                          {summary.detailedItems.map(item => (
                            <div
                              key={item.key}
                              className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex items-center gap-2 flex-wrap min-w-0">
                                <span className="font-bold text-slate-800">
                                  {formatCategoryRowTitle(item)}
                                </span>
                                <span className={`px-1.5 py-0.5 text-[10px] font-bold border rounded uppercase ${getConditionBadgeClasses(item.conditionLabel)}`}>
                                  {item.conditionLabel}
                                </span>
                                <span className={`px-1.5 py-0.5 text-[10px] font-black rounded border uppercase ${
                                  item.isVip
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : 'bg-sky-50 text-sky-800 border-sky-200'
                                }`}>
                                  {item.isVip ? 'VIP' : 'REGULER'}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 font-mono tabular-nums whitespace-nowrap">
                                <span className="text-slate-600 text-[11px] font-semibold">
                                  {item.count} × {formatRupiah(item.rate)}
                                </span>
                                <span className="font-black text-slate-900 min-w-[96px] text-right">
                                  {formatRupiah(item.total)}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Zone 3: Status Breakdown & Total Commission Summary Bar */}
                  <div className="pt-3.5 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    {/* Payment Status Summary */}
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="text-slate-500 font-semibold">Status Pencairan:</span>
                      {summary.paidCount > 0 && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg font-bold tabular-nums whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          Lunas: {summary.paidCount} ({formatRupiah(summary.paidAmount)})
                        </span>
                      )}
                      {summary.approvedCount > 0 && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-sky-50 text-sky-800 border border-sky-200 rounded-lg font-bold tabular-nums whitespace-nowrap">
                          <Check className="w-3.5 h-3.5 text-sky-600" />
                          Disetujui: {summary.approvedCount} ({formatRupiah(summary.approvedAmount)})
                        </span>
                      )}
                      {summary.pendingCount > 0 && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded-lg font-bold tabular-nums whitespace-nowrap">
                          <Clock className="w-3.5 h-3.5 text-amber-600" />
                          Pending: {summary.pendingCount} ({formatRupiah(summary.pendingAmount)})
                        </span>
                      )}
                    </div>

                    {/* Total Commission Readout */}
                    <div className="flex items-center justify-between md:justify-end gap-3 bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-200/80">
                      <span className="text-xs font-bold text-slate-600">
                        Total Komisi ({summary.regulerCount} Reguler + {summary.vipCount} VIP{summary.manualCount > 0 ? ` + ${summary.manualCount} Manual` : ''})
                      </span>
                      <span className="text-lg font-black text-slate-900 font-mono tabular-nums whitespace-nowrap">
                        {formatRupiah(summary.feeTotal)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Collapsible Patient Details Table with VIP / Reguler Tag */}
                {isExpanded && (
                  <div className="border-t border-slate-200 bg-slate-50/70 p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                          Rincian Pasien Ditangani {summary.doctor.name} ({summary.patientCount} Tindakan)
                        </h4>
                        <span className="text-xs font-medium text-slate-500 tabular-nums">
                          {summary.regulerCount} Reguler · {summary.vipCount} VIP
                        </span>
                      </div>
                      <span className="text-xs font-medium text-slate-500">
                        Periode: {selectedPeriod || 'Semua Periode'}
                      </span>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[11px] tracking-wider border-b border-slate-200">
                          <tr>
                            <th className="py-3 px-4">No</th>
                            <th className="py-3 px-4">No Fee / Tanggal</th>
                            <th className="py-3 px-4">Pasien &amp; No RM</th>
                            <th className="py-3 px-4">Jenis Pasien</th>
                            <th className="py-3 px-4">Paket Tindakan</th>
                            <th className="py-3 px-4 text-right">Fee Dokter</th>
                            <th className="py-3 px-4 text-center">Status</th>
                            <th className="py-3 px-4 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-medium">
                          {summary.fees.map((fee, idx) => {
                            const isManual = fee.feeType === 'MANUAL_ADDITIONAL';
                            const isVip = isFeeVip(fee);

                            return (
                              <tr key={fee.id} className="hover:bg-slate-50/60 transition-colors">
                                <td className="py-3 px-4 text-slate-400 tabular-nums">{idx + 1}</td>
                                <td className="py-3 px-4 whitespace-nowrap">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-mono font-bold text-slate-800">{fee.feeNumber}</span>
                                    {isManual && (
                                      <span className="px-1.5 py-0.5 bg-purple-100 text-purple-700 text-[9px] font-black rounded uppercase">
                                        MANUAL
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-slate-400 tabular-nums">{fee.feeDate}</div>
                                </td>
                                <td className="py-3 px-4">
                                  {isManual ? (
                                    <div>
                                      <div className="font-black text-purple-900 flex items-center gap-1">
                                        <Sparkles className="w-3 h-3 text-purple-500 inline shrink-0" />
                                        <span>{fee.title || 'Fee Tambahan Dokter'}</span>
                                      </div>
                                      {fee.patientName && (
                                        <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                                          Pasien: {fee.patientName}
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <div>
                                      <div className="font-bold text-slate-900">{fee.patientName}</div>
                                      <div className="text-[11px] text-slate-400 font-mono">RM: {fee.rmNumber || '-'}</div>
                                    </div>
                                  )}
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap">
                                  {isManual ? (
                                    <span className="text-xs font-bold text-purple-800">
                                      Fee Tambahan
                                    </span>
                                  ) : (() => {
                                    const { conditionLabel } = getProcedureMethodAndCondition(fee);
                                    return (
                                      <div className="flex items-center gap-1.5">
                                        <span className={`px-1.5 py-0.5 text-[10px] font-black rounded border uppercase ${
                                          isVip ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-sky-50 text-sky-800 border-sky-200'
                                        }`}>
                                          {isVip ? 'VIP' : 'Reguler'}
                                        </span>
                                        <span className={`px-1.5 py-0.5 text-[10px] font-bold rounded border uppercase ${getConditionBadgeClasses(conditionLabel)}`}>
                                          {conditionLabel}
                                        </span>
                                      </div>
                                    );
                                  })()}
                                </td>
                                <td className="py-3 px-4">
                                  <div className="font-medium text-slate-700">
                                    {isManual ? (fee.notes || 'Input manual') : getProcedureMethodAndCondition(fee).methodLabel}
                                  </div>
                                  {!isManual && fee.notes && (
                                    <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-1" title={fee.notes}>
                                      {fee.notes}
                                    </div>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-right font-bold text-slate-900 font-mono tabular-nums whitespace-nowrap">
                                  {formatRupiah(fee.feeAmount)}
                                </td>
                                <td className="py-3 px-4 text-center whitespace-nowrap">
                                  {fee.status === 'PAID' ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md text-[11px] font-bold">
                                      <Check className="w-3 h-3" /> Lunas
                                    </span>
                                  ) : fee.status === 'APPROVED' ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-sky-50 text-sky-700 border border-sky-200 rounded-md text-[11px] font-bold">
                                      <Sparkles className="w-3 h-3" /> Disetujui
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-md text-[11px] font-bold">
                                      <Clock className="w-3 h-3" /> Pending
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-right whitespace-nowrap">
                                  <div className="flex items-center justify-end gap-1.5">
                                    {fee.status === 'PENDING' && (
                                      <button
                                        onClick={() => handleSingleFeeStatus(fee.id, 'APPROVED')}
                                        className="px-2.5 py-1 bg-sky-100 hover:bg-sky-200 text-sky-800 rounded-md text-[11px] font-bold cursor-pointer whitespace-nowrap"
                                        title="Setujui fee ini"
                                      >
                                        Approve
                                      </button>
                                    )}
                                    {fee.status !== 'PAID' && (
                                      <button
                                        onClick={() => handleSingleFeeStatus(fee.id, 'PAID')}
                                        className="px-2.5 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 rounded-md text-[11px] font-bold cursor-pointer whitespace-nowrap"
                                        title="Bayar & masukkan ke pengeluaran"
                                      >
                                        Bayar
                                      </button>
                                    )}
                                    {fee.status !== 'PAID' && isOwnerOrSuperAdmin && (
                                      <>
                                        <button
                                          onClick={() => handleOpenEditFeeModal(fee)}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                                          title="Edit data fee dokter (Khusus Owner / Super Admin)"
                                        >
                                          <Edit3 className="w-3 h-3" />
                                          <span>Edit</span>
                                        </button>
                                        <button
                                          onClick={() => handleOpenDeleteFeeModal(fee)}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                                          title="Hapus fee dokter (Khusus Owner / Super Admin)"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                          <span>Hapus</span>
                                        </button>
                                      </>
                                    )}
                                    {fee.status === 'PAID' && (
                                      <span className="text-[11px] text-emerald-600 font-medium">
                                        Tercatat di Beban
                                      </span>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot className="bg-slate-50 font-black border-t border-slate-200 text-xs">
                          <tr>
                            <td colSpan={5} className="py-3 px-4 text-right text-slate-600">
                              Total Fee {summary.doctor.name}:
                            </td>
                            <td className="py-3 px-4 text-right text-sky-800 text-sm font-mono tabular-nums whitespace-nowrap">
                              {formatRupiah(summary.feeTotal)}
                            </td>
                            <td colSpan={2} className="py-3 px-4 text-slate-500 text-xs font-normal tabular-nums">
                              ({summary.regulerCount} Reguler + {summary.vipCount} VIP = {summary.patientCount} Pasien)
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* MODAL: Pencairan / Bayar Fee Dokter Batch & Auto-Expense */}
      {payingDoctor && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-100 text-emerald-700 rounded-xl">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-base">Cairkan Fee Dokter</h3>
                  <p className="text-xs text-slate-500">{payingDoctor.doctor.name}</p>
                </div>
              </div>
              <button 
                onClick={() => setPayingDoctor(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Summary Information */}
            <div className="bg-emerald-50/70 border border-emerald-200/70 p-3.5 rounded-2xl space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="text-emerald-800 font-medium">Jumlah Pasien Ditangani:</span>
                <span className="font-black text-emerald-950">{payingDoctor.fees.length} Pasien</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-emerald-800 font-medium">Rincian Pasien:</span>
                <span className="font-bold text-emerald-900">
                  {payingDoctor.fees.filter(isFeeVip).length} VIP • {payingDoctor.fees.filter(f => !isFeeVip(f)).length} Reguler
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-emerald-800 font-medium">Total Nominal Fee:</span>
                <span className="font-black text-emerald-950 text-base font-mono">
                  {formatRupiah(payingDoctor.fees.reduce((sum, f) => sum + f.feeAmount, 0))}
                </span>
              </div>
              <div className="pt-2 border-t border-emerald-200/50 text-[11px] text-emerald-700 leading-tight">
                * Otomatis dicatat ke <strong>Beban Pengeluaran Operasional</strong> (Kategori: <em>Fee Dokter Khitan</em>) dan masuk ke Laporan Keuangan &amp; Laba Rugi klinik.
              </div>
            </div>

            {/* Payment Fields */}
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Metode Pembayaran</label>
                <select
                  value={payMethod}
                  onChange={(e: any) => setPayMethod(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
                >
                  <option value="TRANSFER">Transfer Bank / Rekening Dokter</option>
                  <option value="CASH">Kas Tunai Klinik</option>
                  <option value="QRIS">QRIS / Dompet Digital</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Tanggal Pembayaran</label>
                <input
                  type="date"
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Catatan / Keterangan</label>
                <input
                  type="text"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="Misal: Fee dokter periode September 2026 via BCA"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                />
              </div>
            </div>

            {/* Buttons */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={() => setPayingDoctor(null)}
                disabled={isSubmittingPay}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleConfirmBatchPay}
                disabled={isSubmittingPay}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs shadow-xs cursor-pointer"
              >
                {isSubmittingPay ? 'Memproses...' : 'Konfirmasi & Masukkan Beban'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Cetak Slip Rekapitulasi Honorarium / Payroll Dokter */}
      {isSlipModalOpen && slipDoctor && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-7 shadow-2xl border border-slate-100 space-y-4 my-8 max-h-[92vh] overflow-y-auto">
            {/* Header & Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 no-print">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-sky-100 text-sky-800 rounded-xl">
                  <Stethoscope className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-base">Slip Honorarium Dokter Khitan</h3>
                  <p className="text-xs text-slate-500">Penjabaran per metode, kondisi pasien (Normal, Gemuk, Remaja, Dewasa, ABK), &amp; kategori VIP / Reguler</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isDownloadingPdf}
                  onClick={handleDownloadDoctorPdf}
                  className="px-3 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs transition-all disabled:opacity-50"
                  title="Unduh langsung sebagai berkas file PDF"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isDownloadingPdf ? 'Mengunduh PDF...' : 'Download PDF'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => openElementInNewTab('doctor-fee-slip-print', { title: 'Slip_Honorarium_' + slipDoctor.doctor.name.replace(/\s+/g, '_') })}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  title="Buka pratinjau di tab baru"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Tab Baru</span>
                </button>

                <button
                  type="button"
                  onClick={() => printElementById('doctor-fee-slip-print', { title: 'Slip_Honorarium_' + slipDoctor.doctor.name.replace(/\s+/g, '_') })}
                  className="px-3 py-1.5 bg-sky-700 hover:bg-sky-800 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak Slip</span>
                </button>

                <button 
                  onClick={() => setIsSlipModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Slip Container (Simple tapi Profesional, Tanpa Daftar Pasien Perorangan) */}
            <div 
              id="doctor-fee-slip-print" 
              className="p-6 sm:p-7 bg-white border border-slate-200 rounded-2xl space-y-5 text-slate-800 text-xs font-sans print:border-none print:p-0"
            >
              {/* Slip Header / Kop Klinik Resmi */}
              <div className="flex items-center justify-between pb-4 border-b-2 border-slate-900">
                <div className="flex items-center gap-3.5">
                  <NanoMasterLogo 
                    src={settings?.logoUrl} 
                    height={48} 
                    width={60} 
                    className="max-h-[48px] max-w-[60px] object-contain shrink-0 print-kop-logo" 
                  />
                  <div>
                    <h2 className="font-black text-base text-slate-950 uppercase tracking-tight">
                      {settings?.clinicName || 'KLINIK KHITAN NANO MASTER MEDIKA'}
                    </h2>
                    <p className="text-[10px] text-slate-500 max-w-md leading-relaxed">
                      {settings?.address || 'Jl. Raya Utama No. 123'} • Telp: {settings?.phone || '0812-3456-7890'}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="inline-block px-2.5 py-1 bg-sky-800 text-white font-black text-[10px] tracking-wider uppercase rounded">
                    SLIP HONORARIUM DOKTER
                  </span>
                  <div className="text-[10px] text-slate-600 mt-1 font-mono font-bold">
                    NO: SLIP-DOC-{selectedPeriod.replace('-', '')}-{String(slipDoctor.doctor.id).padStart(3, '0')}
                  </div>
                </div>
              </div>

              {/* Doctor & Period Details */}
              <div className="grid grid-cols-2 gap-3.5 bg-slate-50/90 p-4 rounded-xl border border-slate-200">
                <div className="space-y-1">
                  <div className="text-[10px] text-slate-400 uppercase font-black tracking-wider">
                    Dokter Operator Penerima:
                  </div>
                  <div className="font-black text-sm text-slate-950">{slipDoctor.doctor.name}</div>
                  <div className="text-[11px] text-slate-600 font-medium">
                    SIP: <span className="font-mono">{slipDoctor.doctor.sipNumber || '-'}</span>
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Spesialisasi: {slipDoctor.doctor.specialty || slipDoctor.doctor.specialization || 'Dokter Operator Khitan'}
                  </div>
                </div>

                <div className="text-right space-y-1">
                  <div className="text-[10px] text-slate-400 uppercase font-black tracking-wider">
                    Periode Penggajian:
                  </div>
                  <div className="font-black text-sm text-sky-900 font-mono">
                    {selectedPeriod || 'Semua Periode'}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Tanggal Cetak: <span className="font-medium">{new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                  </div>
                  <div className="text-[11px] text-emerald-700 font-bold">
                    Status: {slipDoctor.fees.every(f => f.status === 'PAID') ? 'LUNAS (DIBAYARKAN)' : 'TERVERIFIKASI'}
                  </div>
                </div>
              </div>

              {/* Rincian Komponen Honorarium per Metode, Kondisi & Kategori */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs pb-1 border-b border-slate-200">
                  <span className="font-black uppercase tracking-wider text-slate-700">
                    Rincian Honorarium Berdasarkan Metode &amp; Kategori Pasien
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="no-print inline-flex items-center gap-1.5 text-[10px] font-bold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-1 rounded-lg cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={showZeroSlipCategories}
                        onChange={(e) => setShowZeroSlipCategories(e.target.checked)}
                        className="rounded border-slate-300 text-sky-700 focus:ring-sky-500"
                      />
                      <span>Tampilkan kategori 0 pasien</span>
                    </label>
                    <span className="text-[11px] font-bold text-slate-500 font-mono">
                      Total: {slipDoctor.regulerCount + slipDoctor.vipCount} Pasien{(slipDoctor.manualCount || 0) > 0 ? ` + ${slipDoctor.manualCount} Bonus` : ''}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-100 text-slate-800 font-bold uppercase text-[10px] border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3.5 w-10 text-center">No</th>
                        <th className="py-2.5 px-3.5">Kategori Pasien (Metode &amp; Kondisi)</th>
                        <th className="py-2.5 px-3.5 text-center">Jumlah Pasien</th>
                        <th className="py-2.5 px-3.5 text-right">Tarif Fee / Pasien</th>
                        <th className="py-2.5 px-3.5 text-right">Subtotal Honorarium</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {(() => {
                        let rowNo = 0;
                        const actualItems = slipDoctor.detailedItems || [];
                        const mergedItems = [...actualItems];

                        if (showZeroSlipCategories) {
                          const existingKeys = new Set(
                            actualItems.map(i => `${i.methodLabel}__${i.conditionLabel}__${i.isVip ? 'VIP' : 'REGULER'}`)
                          );
                          const activeRules = doctorMethodFees.filter(r => r.isActive !== false);
                          const doctorIdNum = Number(slipDoctor.doctor.id);
                          const resolvedMap = new Map<string, {
                            methodLabel: string;
                            conditionLabel: string;
                            isVip: boolean;
                            rate: number;
                            isDoctorSpecific: boolean;
                          }>();

                          activeRules.forEach(r => {
                            const isGlobal = r.doctorId === null || r.doctorId === 0 || r.doctorId === undefined;
                            const isThisDoc = r.doctorId === doctorIdNum;
                            if (!isGlobal && !isThisDoc) return;
                            const methodLabel = normalizeMethodLabel(r.methodName);
                            const conditionLabel = normalizeConditionLabel(r.patientCondition, (r.methodName || '').toLowerCase());
                            (['VIP', 'REGULER'] as const).forEach(tier => {
                              const isVip = tier === 'VIP';
                              const mapKey = `${methodLabel}__${conditionLabel}__${tier}`;
                              if (existingKeys.has(mapKey)) return;
                              const prev = resolvedMap.get(mapKey);
                              const rate = Number(isVip ? r.vipFee : r.regulerFee) || 0;
                              if (!prev || (isThisDoc && !prev.isDoctorSpecific)) {
                                resolvedMap.set(mapKey, {
                                  methodLabel,
                                  conditionLabel,
                                  isVip,
                                  rate,
                                  isDoctorSpecific: isThisDoc,
                                });
                              }
                            });
                          });

                          resolvedMap.forEach((v, k) => {
                            mergedItems.push({
                              key: `zero__${k}`,
                              methodLabel: v.methodLabel,
                              conditionLabel: v.conditionLabel,
                              isVip: v.isVip,
                              count: 0,
                              rate: v.rate,
                              total: 0,
                            });
                          });
                        }

                        // Group by methodLabel so Bipolar / Nano Klemp / etc. are clearly separated
                        const methodGroups = new Map<string, typeof mergedItems>();
                        mergedItems.forEach(item => {
                          const list = methodGroups.get(item.methodLabel) || [];
                          list.push(item);
                          methodGroups.set(item.methodLabel, list);
                        });

                        const sortedGroups = Array.from(methodGroups.entries())
                          .sort(([a], [b]) => a.localeCompare(b, 'id'))
                          .map(([methodLabel, list]) => ({
                            methodLabel,
                            items: [...list].sort((a, b) => {
                              if (a.isVip !== b.isVip) return a.isVip ? -1 : 1;
                              const cDiff = (CONDITION_SORT_ORDER[a.conditionLabel] ?? 99) - (CONDITION_SORT_ORDER[b.conditionLabel] ?? 99);
                              if (cDiff !== 0) return cDiff;
                              return a.rate - b.rate;
                            }),
                            groupCount: list.reduce((sum, i) => sum + i.count, 0),
                            groupTotal: list.reduce((sum, i) => sum + i.total, 0),
                          }));

                        return (
                          <>
                            {sortedGroups.length > 0 ? (
                              sortedGroups.map(group => (
                                <React.Fragment key={group.methodLabel}>
                                  <tr className="bg-slate-50/90 border-t border-slate-200">
                                    <td colSpan={2} className="py-2 px-3.5 text-[10px] font-black uppercase tracking-wider text-slate-700">
                                      Metode: {group.methodLabel}
                                    </td>
                                    <td className="py-2 px-3.5 text-center text-[10px] font-bold text-slate-600 font-mono">
                                      {group.groupCount} Pasien
                                    </td>
                                    <td className="py-2 px-3.5 text-right text-[10px] font-bold text-slate-400 uppercase">
                                      Subtotal
                                    </td>
                                    <td className="py-2 px-3.5 text-right text-[11px] font-black text-slate-800 font-mono">
                                      {formatRupiah(group.groupTotal)}
                                    </td>
                                  </tr>
                                  {group.items.map(item => {
                                    rowNo += 1;
                                    const isZero = item.count === 0;
                                    return (
                                      <tr key={item.key} className={isZero ? 'opacity-60' : ''}>
                                        <td className="py-2.5 px-3.5 text-center text-slate-400 font-bold">{rowNo}</td>
                                        <td className="py-2.5 px-3.5">
                                          <div className={`font-bold flex items-center gap-1.5 flex-wrap ${item.isVip ? 'text-amber-950' : 'text-slate-900'}`}>
                                            <span>
                                              {item.isVip ? '👑 ' : ''}{formatCategoryRowTitle(item)}
                                            </span>
                                            <span className={`text-[9px] px-1.5 py-0.5 rounded font-black border uppercase ${getConditionBadgeClasses(item.conditionLabel)}`}>
                                              {item.conditionLabel}
                                            </span>
                                            <span className={`text-[9px] px-1.5 py-0.5 rounded font-black border uppercase ${
                                              item.isVip
                                                ? 'bg-amber-100 text-amber-900 border-amber-200'
                                                : 'bg-sky-50 text-sky-800 border-sky-200'
                                            }`}>
                                              {item.isVip ? 'VIP' : 'REGULER'}
                                            </span>
                                          </div>
                                          <div className="text-[10px] text-slate-500 mt-0.5">
                                            {item.count} pasien × {formatRupiah(item.rate)} = {formatRupiah(item.total)}
                                          </div>
                                        </td>
                                        <td className="py-2.5 px-3.5 text-center">
                                          <span className={`inline-block px-2.5 py-1 border rounded-md font-bold font-mono text-xs ${
                                            item.isVip
                                              ? 'bg-amber-50 text-amber-900 border-amber-200'
                                              : 'bg-sky-50 text-sky-800 border-sky-200'
                                          }`}>
                                            {item.count} Pasien
                                          </span>
                                        </td>
                                        <td className="py-2.5 px-3.5 text-right font-mono font-medium text-slate-700">
                                          {formatRupiah(item.rate)}
                                        </td>
                                        <td className={`py-2.5 px-3.5 text-right font-mono font-bold ${item.isVip ? 'text-amber-950' : 'text-slate-900'}`}>
                                          {formatRupiah(item.total)}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </React.Fragment>
                              ))
                            ) : (
                              <tr>
                                <td colSpan={5} className="py-4 px-3.5 text-center text-slate-400">
                                  Belum ada tindakan pasien pada periode ini.
                                </td>
                              </tr>
                            )}

                            {/* Fee Tambahan Manual jika ada */}
                            {(slipDoctor.manualTotal || 0) > 0 && (() => {
                              rowNo += 1;
                              return (
                                <tr>
                                  <td className="py-2.5 px-3.5 text-center text-slate-400 font-bold">{rowNo}</td>
                                  <td className="py-2.5 px-3.5">
                                    <div className="font-bold text-purple-950 flex items-center gap-1.5">
                                      <span>✨ Fee Tambahan / Insentif Manual</span>
                                      <span className="text-[9px] px-1.5 py-0.5 bg-purple-100 text-purple-900 rounded font-black border border-purple-200 uppercase">
                                        BONUS
                                      </span>
                                    </div>
                                    <div className="text-[10px] text-slate-500 mt-0.5">
                                      {slipDoctor.manualFees?.map(f => f.title || 'Fee Tambahan').join(', ') || 'Insentif / bonus tindakan'}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3.5 text-center">
                                    <span className="inline-block px-2.5 py-1 bg-purple-50 text-purple-900 border border-purple-200 rounded-md font-bold font-mono text-xs">
                                      {slipDoctor.manualCount || 1} Item
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3.5 text-right font-mono font-medium text-slate-400 text-[11px]">
                                    -
                                  </td>
                                  <td className="py-2.5 px-3.5 text-right font-mono font-bold text-purple-950">
                                    {formatRupiah(slipDoctor.manualTotal || 0)}
                                  </td>
                                </tr>
                              );
                            })()}
                          </>
                        );
                      })()}
                    </tbody>
                    <tfoot className="bg-slate-50 font-black border-t-2 border-slate-300 text-xs">
                      <tr>
                        <td colSpan={2} className="py-2.5 px-3.5 uppercase text-slate-700">
                          Total Komisi / Honorarium Bulan Ini:
                        </td>
                        <td className="py-2.5 px-3.5 text-center font-mono text-slate-900 font-bold">
                          {slipDoctor.regulerCount + slipDoctor.vipCount} Pasien {(slipDoctor.manualCount || 0) > 0 ? `+ ${slipDoctor.manualCount} Bonus` : ''}
                        </td>
                        <td className="py-2.5 px-3.5 text-right text-[11px] text-slate-500 font-normal">
                          ({slipDoctor.regulerCount} Reg + {slipDoctor.vipCount} VIP {(slipDoctor.manualTotal || 0) > 0 ? `+ Fee Tambahan` : ''})
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-mono text-sm text-sky-900">
                          {formatRupiah(slipDoctor.fees.reduce((sum, f) => sum + f.feeAmount, 0))}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Total Box */}
              <div className="p-4 bg-gradient-to-r from-slate-900 via-sky-950 to-slate-900 text-white rounded-xl flex items-center justify-between border border-sky-800/40">
                <div>
                  <span className="text-[10px] uppercase font-bold text-sky-300 tracking-wider block">
                    TOTAL HONORARIUM BERSIH DITERIMA
                  </span>
                  <span className="text-xl sm:text-2xl font-black text-amber-400 font-mono">
                    {formatRupiah(slipDoctor.fees.reduce((sum, f) => sum + f.feeAmount, 0))}
                  </span>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-slate-400">Metode Pembayaran:</div>
                  <div className="text-xs font-bold text-white uppercase font-mono">Transfer Bank / Kas</div>
                </div>
              </div>

              {/* Terbilang */}
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                <span className="font-bold text-slate-600">Terbilang: </span>
                <span className="italic font-serif font-bold text-slate-800">
                  {terbilang(slipDoctor.fees.reduce((sum, f) => sum + f.feeAmount, 0))} Rupiah
                </span>
              </div>

              {/* Signatures */}
              <div className="grid grid-cols-2 pt-6 gap-8 text-center text-xs">
                <div>
                  <div className="text-slate-500 text-[10px] uppercase font-bold">Diserahkan Oleh (Keuangan):</div>
                  <div className="h-14"></div>
                  <div className="font-black text-slate-900 border-t border-slate-300 pt-1 inline-block min-w-[170px]">
                    ( {currentUser?.name || 'Bagian Keuangan'} )
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 text-[10px] uppercase font-bold">Diterima Oleh (Dokter Operator):</div>
                  <div className="h-14"></div>
                  <div className="font-black text-slate-900 border-t border-slate-300 pt-1 inline-block min-w-[170px]">
                    ( {slipDoctor.doctor.name} )
                  </div>
                </div>
              </div>

              {/* Footer Note */}
              <div className="text-[10px] text-center text-slate-400 pt-3 border-t border-slate-100">
                Dokumen resmi slip honorarium dokter ini diterbitkan secara elektronik oleh Sistem Informasi Klinik Nano Circumcision.
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 no-print">
              <span className="text-[11px] text-slate-400">
                * Dokumen siap cetak ke printer atau simpan sebagai berkas PDF
              </span>
              <button
                type="button"
                onClick={() => setIsSlipModalOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs cursor-pointer"
              >
                Tutup Pratinjau
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Input Fee Tambahan Manual Khusus Dokter */}
      {isManualModalOpen && selectedDoctorForManual && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 bg-gradient-to-r from-purple-700 to-indigo-800 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-white/10 rounded-lg">
                  <Sparkles className="w-5 h-5 text-purple-200" />
                </div>
                <div>
                  <h3 className="font-black text-sm uppercase tracking-wide">
                    Input Fee Tambahan Dokter
                  </h3>
                  <p className="text-[11px] text-purple-200">
                    {selectedDoctorForManual.name} • Periode {selectedPeriod || 'Berjalan'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsManualModalOpen(false)}
                className="text-white/70 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveManualFee} className="p-5 space-y-4 text-xs">
              {/* Doctor Selector */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Pilih Dokter Penerima Fee <span className="text-rose-500">*</span>
                </label>
                <select
                  value={selectedDoctorForManual.id}
                  onChange={(e) => {
                    const found = doctors.find(d => d.id === Number(e.target.value));
                    if (found) setSelectedDoctorForManual(found);
                  }}
                  className="w-full py-2 px-3 bg-white border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
                >
                  {doctors.map(d => (
                    <option key={d.id} value={d.id}>{d.name} ({d.specialization || 'Dokter Khitan'})</option>
                  ))}
                </select>
              </div>

              <div className="p-3 bg-purple-50 rounded-xl border border-purple-200 text-purple-900 leading-relaxed text-[11px]">
                💡 <strong>Catatan Komisi:</strong> Fee tambahan ini akan otomatis menyatu ke dalam total komisi dan slip honorarium dokter {selectedDoctorForManual.name} saat rekap bulanan ({selectedPeriod}).
              </div>

              {/* Nominal */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Nominal Fee Tambahan (Rp) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-400">Rp</span>
                  <input
                    type="number"
                    min="10000"
                    step="5000"
                    required
                    value={manualForm.feeAmount}
                    onChange={(e) => setManualForm({ ...manualForm, feeAmount: Number(e.target.value) })}
                    className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-xl font-black text-emerald-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    placeholder="150000"
                  />
                </div>
                <div className="flex gap-1.5 mt-1.5 flex-wrap">
                  {[50000, 100000, 150000, 200000, 300000, 500000].map(amt => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setManualForm({ ...manualForm, feeAmount: amt })}
                      className="px-2 py-0.5 bg-slate-100 hover:bg-purple-100 text-slate-700 hover:text-purple-800 rounded text-[10px] font-bold cursor-pointer"
                    >
                      +Rp {amt.toLocaleString('id-ID')}
                    </button>
                  ))}
                </div>
              </div>

              {/* Judul Fee */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Judul / Jenis Fee Tambahan <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={manualForm.title}
                  onChange={(e) => setManualForm({ ...manualForm, title: e.target.value })}
                  className="w-full py-2 px-3 bg-white border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  placeholder="Contoh: Fee Tindakan Khusus Kasus Penyulit"
                />
              </div>

              {/* Tanggal & Status */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Tanggal Fee
                  </label>
                  <input
                    type="date"
                    required
                    value={manualForm.feeDate}
                    onChange={(e) => setManualForm({ ...manualForm, feeDate: e.target.value })}
                    className="w-full py-2 px-3 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={manualForm.status}
                    onChange={(e) => setManualForm({ ...manualForm, status: e.target.value as any })}
                    className="w-full py-2 px-3 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="APPROVED">APPROVED (Siap Cair)</option>
                    <option value="PENDING">PENDING (Menunggu)</option>
                  </select>
                </div>
              </div>

              {/* Keterangan */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Keterangan / Alasan Tambahan
                </label>
                <textarea
                  rows={2}
                  value={manualForm.notes}
                  onChange={(e) => setManualForm({ ...manualForm, notes: e.target.value })}
                  className="w-full py-2 px-3 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  placeholder="Catatan tambahan alasan penambahan fee..."
                />
              </div>

              {/* Buttons */}
              <div className="pt-2 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsManualModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingManual}
                  className="px-5 py-2 bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-white rounded-xl font-black shadow-md cursor-pointer transition-all flex items-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4 text-purple-200" />
                  <span>{isSubmittingManual ? 'Menyimpan...' : 'Simpan Fee Dokter'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Fee Dokter (Khusus Owner / Super Admin) */}
      {editingFee && isOwnerOrSuperAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 bg-gradient-to-r from-amber-600 to-orange-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-white/15 rounded-xl">
                  <Edit3 className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="font-black text-sm uppercase tracking-wide">
                    Edit Fee Dokter
                  </h3>
                  <p className="text-[11px] text-amber-100">
                    {editingFee.feeNumber} · Akses Khusus Owner / Super Admin
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingFee(null)}
                className="text-white/80 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditFee} className="p-5 space-y-4 text-xs max-h-[82vh] overflow-y-auto">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-950 flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold">
                    {editingFee.feeType === 'MANUAL_ADDITIONAL'
                      ? (editingFee.title || 'Fee Tambahan Dokter')
                      : (editingFee.patientName || 'Pasien Khitan')}
                  </div>
                  <div className="text-[11px] text-amber-800">
                    {editingFee.feeType === 'MANUAL_ADDITIONAL'
                      ? 'Fee Tambahan Manual'
                      : `No RM: ${editingFee.rmNumber || '-'} · ${editingFee.packageName || 'Tindakan Khitan'}`}
                  </div>
                </div>
                <span className="px-2 py-0.5 bg-amber-200/70 text-amber-950 rounded-md text-[10px] font-black uppercase whitespace-nowrap">
                  {editingFee.status}
                </span>
              </div>

              {/* Dokter Penerima Fee */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Dokter Operator Penerima Fee <span className="text-rose-500">*</span>
                </label>
                <select
                  value={editFeeForm.doctorId}
                  onChange={(e) => setEditFeeForm({ ...editFeeForm, doctorId: Number(e.target.value) })}
                  className="w-full py-2 px-3 bg-white border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  {doctors.map(d => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>

              {/* Nominal & Tanggal */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Nominal Fee Dokter (Rp) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-400">Rp</span>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      required
                      value={editFeeForm.feeAmount}
                      onChange={(e) => setEditFeeForm({ ...editFeeForm, feeAmount: Number(e.target.value) })}
                      className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-xl font-black text-slate-900 font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Tanggal Fee <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={editFeeForm.feeDate}
                    onChange={(e) => setEditFeeForm({ ...editFeeForm, feeDate: e.target.value })}
                    className="w-full py-2 px-3 bg-white border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              {/* Status & Kategori / Judul */}
              {editingFee.feeType === 'MANUAL_ADDITIONAL' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Judul / Jenis Fee Tambahan <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={editFeeForm.title}
                      onChange={(e) => setEditFeeForm({ ...editFeeForm, title: e.target.value })}
                      className="w-full py-2 px-3 bg-white border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Status Fee
                    </label>
                    <select
                      value={editFeeForm.status}
                      onChange={(e) => setEditFeeForm({ ...editFeeForm, status: e.target.value as 'PENDING' | 'APPROVED' })}
                      className="w-full py-2 px-3 bg-white border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    >
                      <option value="APPROVED">APPROVED (Disetujui / Siap Cair)</option>
                      <option value="PENDING">PENDING (Menunggu Approval)</option>
                    </select>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Kategori Pasien
                      </label>
                      <select
                        value={editFeeForm.serviceType}
                        onChange={(e) => setEditFeeForm({ ...editFeeForm, serviceType: e.target.value as 'REGULER' | 'VIP' })}
                        className="w-full py-2 px-3 bg-white border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      >
                        <option value="REGULER">Pasien Reguler</option>
                        <option value="VIP">Pasien VIP</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Status Fee
                      </label>
                      <select
                        value={editFeeForm.status}
                        onChange={(e) => setEditFeeForm({ ...editFeeForm, status: e.target.value as 'PENDING' | 'APPROVED' })}
                        className="w-full py-2 px-3 bg-white border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      >
                        <option value="APPROVED">APPROVED (Disetujui / Siap Cair)</option>
                        <option value="PENDING">PENDING (Menunggu Approval)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Metode Khitan
                      </label>
                      <input
                        type="text"
                        list="edit-doctor-fee-methods"
                        value={editFeeForm.methodName}
                        onChange={(e) => setEditFeeForm({ ...editFeeForm, methodName: e.target.value })}
                        className="w-full py-2 px-3 bg-white border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        placeholder="Nama metode tindakan..."
                      />
                      <datalist id="edit-doctor-fee-methods">
                        {circumcisionMethods.map(m => (
                          <option key={m.id} value={m.name} />
                        ))}
                      </datalist>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Kondisi Pasien
                      </label>
                      <select
                        value={editFeeForm.patientCondition}
                        onChange={(e) => setEditFeeForm({ ...editFeeForm, patientCondition: e.target.value })}
                        className="w-full py-2 px-3 bg-white border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      >
                        <option value="STANDAR">STANDAR (Normal)</option>
                        <option value="GEMUK">GEMUK</option>
                        <option value="REMAJA">REMAJA</option>
                        <option value="DEWASA">DEWASA</option>
                        <option value="ABK">ABK</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              {/* Catatan */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Catatan / Keterangan Penyesuaian
                </label>
                <textarea
                  rows={2}
                  value={editFeeForm.notes}
                  onChange={(e) => setEditFeeForm({ ...editFeeForm, notes: e.target.value })}
                  className="w-full py-2 px-3 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  placeholder="Alasan penyesuaian atau catatan tambahan..."
                />
              </div>

              <div className="pt-2 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingFee(null)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingEditFee}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-xl font-black shadow-xs cursor-pointer transition-all flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>{isSavingEditFee ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Fee Dokter (Khusus Owner / Super Admin) */}
      {deletingFee && isOwnerOrSuperAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 bg-rose-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-white/15 rounded-xl">
                  <Trash2 className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="font-black text-sm uppercase tracking-wide">
                    Konfirmasi Hapus Fee Dokter
                  </h3>
                  <p className="text-[11px] text-rose-100">
                    {deletingFee.feeNumber} · Khusus Owner / Super Admin
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeletingFee(null)}
                className="text-white/80 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-950 space-y-1">
                <div className="font-bold">
                  Apakah Anda yakin ingin menghapus data fee dokter ini?
                </div>
                <div className="text-rose-800">
                  {deletingFee.feeType === 'MANUAL_ADDITIONAL'
                    ? (deletingFee.title || 'Fee Tambahan Dokter')
                    : `Pasien: ${deletingFee.patientName || '-'} (${deletingFee.packageName || 'Tindakan Khitan'})`}
                </div>
                <div className="font-mono font-black text-sm text-rose-900 pt-1">
                  {formatRupiah(deletingFee.feeAmount)} ({deletingFee.status})
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setDeletingFee(null)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isDeletingFee}
                  onClick={handleConfirmDeleteFee}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl font-black shadow-xs cursor-pointer transition-all flex items-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{isDeletingFee ? 'Menghapus...' : 'Ya, Hapus Fee'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Hidden Master Print Document for Full Monthly Report */}
      <div id="master-doctor-payroll-print" className="hidden print:block p-6 text-xs font-sans text-slate-900">
        <div className="text-center pb-4 border-b-2 border-slate-900 mb-4">
          <h1 className="text-base font-black uppercase tracking-tight">
            {settings?.clinicName || 'KLINIK KHITAN NANO MASTER MEDIKA'}
          </h1>
          <p className="text-[10px] text-slate-500">
            {settings?.address || 'Jl. Raya Utama No. 123'} • Telp: {settings?.phone || '0812-3456-7890'}
          </p>
          <h2 className="text-sm font-bold uppercase mt-2 text-slate-800">
            REKAPITULASI LAPORAN FEE &amp; PAYROLL DOKTER OPERATOR KHITAN
          </h2>
          <p className="text-[10px] text-slate-600 font-mono">Periode: {selectedPeriod || 'Semua Periode'}</p>
        </div>

        <table className="w-full text-left text-xs border-collapse border border-slate-300">
          <thead className="bg-slate-100 uppercase text-[10px]">
            <tr>
              <th className="border border-slate-300 p-2 text-center">No</th>
              <th className="border border-slate-300 p-2">Nama Dokter Operator</th>
              <th className="border border-slate-300 p-2 text-center">Pasien Reguler</th>
              <th className="border border-slate-300 p-2 text-center">Pasien VIP</th>
              <th className="border border-slate-300 p-2 text-center">Total Pasien</th>
              <th className="border border-slate-300 p-2 text-right">Total Fee Dokter</th>
              <th className="border border-slate-300 p-2 text-center">Status Afiliasi Beban</th>
            </tr>
          </thead>
          <tbody>
            {doctorSummaries.map((s, i) => (
              <tr key={s.doctor.id}>
                <td className="border border-slate-300 p-2 text-center">{i + 1}</td>
                <td className="border border-slate-300 p-2 font-bold">{s.doctor.name}</td>
                <td className="border border-slate-300 p-2 text-center">
                  {s.regulerCount} ps ({formatRupiah(s.regulerTotal)})
                </td>
                <td className="border border-slate-300 p-2 text-center font-bold text-amber-900">
                  {s.vipCount} ps ({formatRupiah(s.vipTotal)})
                </td>
                <td className="border border-slate-300 p-2 text-center font-bold">{s.patientCount} Pasien</td>
                <td className="border border-slate-300 p-2 text-right font-bold font-mono">
                  {formatRupiah(s.feeTotal)}
                </td>
                <td className="border border-slate-300 p-2 text-center text-[10px]">
                  {s.paidCount === s.patientCount ? 'Lunas (Beban Pengeluaran)' : `${s.paidCount} Lunas, ${s.patientCount - s.paidCount} Belum Cair`}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-slate-50 font-black">
            <tr>
              <td colSpan={2} className="border border-slate-300 p-2 text-right uppercase">Total Seluruh Dokter:</td>
              <td className="border border-slate-300 p-2 text-center">{totalRegulerPatients} ps ({formatRupiah(totalRegulerFee)})</td>
              <td className="border border-slate-300 p-2 text-center text-amber-900">{totalVipPatients} ps ({formatRupiah(totalVipFee)})</td>
              <td className="border border-slate-300 p-2 text-center">{totalPatients} Pasien</td>
              <td className="border border-slate-300 p-2 text-right font-mono text-sm">{formatRupiah(totalPeriodFee)}</td>
              <td className="border border-slate-300 p-2"></td>
            </tr>
          </tfoot>
        </table>

        <div className="grid grid-cols-2 pt-8 text-center text-xs">
          <div>
            <div className="text-[10px] uppercase font-bold text-slate-500">Mengetahui (Pimpinan / Owner):</div>
            <div className="h-16"></div>
            <div className="font-bold border-t border-slate-400 inline-block min-w-[160px] pt-1">
              ( Ahmadur Ridho )
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-slate-500">Dibuat Oleh (Finance):</div>
            <div className="h-16"></div>
            <div className="font-bold border-t border-slate-400 inline-block min-w-[160px] pt-1">
              ( {currentUser?.fullName || currentUser?.name || currentUser?.username || 'Bendahara Klinik'} )
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
