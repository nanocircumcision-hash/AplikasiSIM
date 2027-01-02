import React, { useState, useMemo, useEffect } from 'react';
import { useClinic } from '../../context/ClinicContext';
import {
  Plus, Trash2, X, Sparkles, RefreshCw, Search, Save, Sliders, AlertTriangle, Building2
} from 'lucide-react';
import { DoctorMethodFeeRule, PatientConditionType } from '../../types';

const CONDITION_BADGES: Record<string, { label: string; bg: string; text: string; border: string }> = {
  STANDAR: { label: 'Standar / Normal', bg: 'bg-emerald-50', text: 'text-emerald-800', border: 'border-emerald-200' },
  GEMUK: { label: 'Gemuk / Obesitas', bg: 'bg-amber-50', text: 'text-amber-800', border: 'border-amber-200' },
  REMAJA: { label: 'Remaja', bg: 'bg-indigo-50', text: 'text-indigo-800', border: 'border-indigo-200' },
  ABK: { label: 'ABK (Khusus)', bg: 'bg-purple-50', text: 'text-purple-800', border: 'border-purple-200' },
  DEWASA: { label: 'Dewasa', bg: 'bg-rose-50', text: 'text-rose-800', border: 'border-rose-200' },
};

const METHOD_PRESETS = [
  'Metode Glans Pro Bipolar Pensealer',
  'Metode Tindakan Nano Klemp',
];

const formatRupiah = (val: number) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(val) ? val : 0);
};

interface DoctorMethodFeeRulesPanelProps {
  onEditedCountChange?: (count: number) => void;
}

export const DoctorMethodFeeRulesPanel: React.FC<DoctorMethodFeeRulesPanelProps> = ({
  onEditedCountChange,
}) => {
  const {
    doctors,
    branches,
    doctorMethodFees,
    saveDoctorMethodFeesBatch,
    createDoctorMethodFeeRule,
    deleteDoctorMethodFeeRule,
    syncDoctorMethodFeesWithPending,
    showToast,
  } = useClinic();

  // Filters
  const [rateDoctorFilter, setRateDoctorFilter] = useState<string>('GLOBAL'); // 'GLOBAL' | 'ALL' | doctorId
  const [rateBranchFilter, setRateBranchFilter] = useState<string>('ALL'); // 'ALL' | 'GLOBAL' | branchCode
  const [searchMethodQuery, setSearchMethodQuery] = useState<string>('');
  const [conditionFilter, setConditionFilter] = useState<string>('ALL');

  const normalizeBranchCode = (val?: string | null) => {
    const s = (val || '').trim().toUpperCase();
    if (!s || s === 'ALL' || s === 'GLOBAL' || s === 'SEMUA') return null;
    return s;
  };

  const getBranchLabel = (code?: string | null, fallbackName?: string | null) => {
    const norm = normalizeBranchCode(code);
    if (!norm) return 'Semua Cabang';
    const found = branches.find(b => (b.code || '').toUpperCase().trim() === norm);
    return found ? `${found.name} (${norm})` : (fallbackName || norm);
  };

  // Inline edits state
  const [editedRates, setEditedRates] = useState<
    Record<number, { regulerFee: number; vipFee: number; description?: string }>
  >({});
  const [isSavingRates, setIsSavingRates] = useState(false);
  const [isSyncingPending, setIsSyncingPending] = useState(false);

  // Add Rule Modal
  const [isNewRuleModalOpen, setIsNewRuleModalOpen] = useState(false);
  const [isSubmittingNewRule, setIsSubmittingNewRule] = useState(false);
  const [newRuleForm, setNewRuleForm] = useState({
    doctorId: 'GLOBAL',
    branchCode: 'GLOBAL',
    methodName: METHOD_PRESETS[0],
    patientCondition: 'GEMUK',
    regulerFee: 400000,
    vipFee: 500000,
    description: '',
  });

  // Delete Confirmation Modal
  const [deletingRule, setDeletingRule] = useState<{
    id: number;
    methodName: string;
    patientCondition: string;
    doctorName?: string;
    branchName?: string;
  } | null>(null);
  const [isDeletingRule, setIsDeletingRule] = useState(false);

  const editedCount = Object.keys(editedRates).length;

  useEffect(() => {
    if (onEditedCountChange) {
      onEditedCountChange(editedCount);
    }
  }, [editedCount, onEditedCountChange]);

  const filteredMethodRules = useMemo(() => {
    return doctorMethodFees.filter((r) => {
      if (rateDoctorFilter === 'GLOBAL' && r.doctorId !== null) return false;
      if (rateDoctorFilter !== 'GLOBAL' && rateDoctorFilter !== 'ALL') {
        if (r.doctorId !== Number(rateDoctorFilter) && r.doctorId !== null) return false;
      }

      const rBranch = normalizeBranchCode(r.branchCode);
      if (rateBranchFilter === 'GLOBAL' && rBranch !== null) return false;
      if (rateBranchFilter !== 'GLOBAL' && rateBranchFilter !== 'ALL') {
        const targetB = normalizeBranchCode(rateBranchFilter);
        if (rBranch !== targetB && rBranch !== null) return false;
      }

      if (conditionFilter !== 'ALL' && r.patientCondition !== conditionFilter) return false;

      if (searchMethodQuery.trim()) {
        const q = searchMethodQuery.toLowerCase();
        const m = (r.methodName || '').toLowerCase();
        const c = (r.patientCondition || '').toLowerCase();
        const d = (r.description || '').toLowerCase();
        const doc = (r.doctorName || '').toLowerCase();
        const br = getBranchLabel(r.branchCode, r.branchName).toLowerCase();
        if (!m.includes(q) && !c.includes(q) && !d.includes(q) && !doc.includes(q) && !br.includes(q)) return false;
      }

      return true;
    });
  }, [doctorMethodFees, rateDoctorFilter, rateBranchFilter, conditionFilter, searchMethodQuery, branches]);

  const groupedMethodRules = useMemo(() => {
    const groups: Record<string, DoctorMethodFeeRule[]> = {};
    for (const rule of filteredMethodRules) {
      const key = rule.methodName || 'Metode Khitan Modern';
      if (!groups[key]) groups[key] = [];
      groups[key].push(rule);
    }
    const conditionOrder: Record<string, number> = { STANDAR: 1, GEMUK: 2, REMAJA: 3, DEWASA: 4, ABK: 5 };
    Object.keys(groups).forEach((key) => {
      groups[key].sort((a, b) => {
        const ordA = conditionOrder[a.patientCondition] || 99;
        const ordB = conditionOrder[b.patientCondition] || 99;
        if (ordA !== ordB) return ordA - ordB;
        // Put doctor-specific overrides before global rule
        const docA = a.doctorId ? 1 : 0;
        const docB = b.doctorId ? 1 : 0;
        if (docA !== docB) return docB - docA;
        // Put branch-specific overrides before general (all-branch) rule
        const brA = normalizeBranchCode(a.branchCode) ? 1 : 0;
        const brB = normalizeBranchCode(b.branchCode) ? 1 : 0;
        if (brA !== brB) return brB - brA;
        return (a.branchCode || '').localeCompare(b.branchCode || '');
      });
    });
    return groups;
  }, [filteredMethodRules]);

  const getDefaultDoctorScope = () => {
    return rateDoctorFilter === 'GLOBAL' || rateDoctorFilter === 'ALL' ? 'GLOBAL' : rateDoctorFilter;
  };

  const getDefaultBranchScope = () => {
    return rateBranchFilter === 'GLOBAL' || rateBranchFilter === 'ALL' ? 'GLOBAL' : rateBranchFilter;
  };

  const openNewRuleModal = (methodName?: string, condition?: string) => {
    setNewRuleForm({
      doctorId: getDefaultDoctorScope(),
      branchCode: getDefaultBranchScope(),
      methodName: methodName || METHOD_PRESETS[0],
      patientCondition: condition || 'GEMUK',
      regulerFee: 400000,
      vipFee: 500000,
      description: '',
    });
    setIsNewRuleModalOpen(true);
  };

  const handleRateInputChange = (
    ruleId: number,
    field: 'regulerFee' | 'vipFee' | 'description',
    value: string
  ) => {
    setEditedRates((prev) => {
      const source = doctorMethodFees.find((r) => r.id === ruleId);
      const current = prev[ruleId] || {
        regulerFee: source?.regulerFee ?? 0,
        vipFee: source?.vipFee ?? 0,
        description: source?.description || '',
      };
      const parsedNumber = value === '' ? 0 : Math.max(0, Number(value));
      return {
        ...prev,
        [ruleId]: {
          ...current,
          [field]: field === 'description' ? value : Number.isFinite(parsedNumber) ? parsedNumber : 0,
        },
      };
    });
  };

  const handleSaveAllEditedRates = async () => {
    const ruleIds = Object.keys(editedRates).map(Number);
    if (ruleIds.length === 0) {
      showToast('Belum ada perubahan tarif yang dilakukan.', 'info');
      return;
    }

    try {
      setIsSavingRates(true);
      const payload = ruleIds.map((id) => {
        const existing = doctorMethodFees.find((r) => r.id === id);
        return {
          id,
          ...existing,
          ...editedRates[id],
        };
      });

      const res = await saveDoctorMethodFeesBatch(payload, true);
      if (res.success) {
        setEditedRates({});
      }
    } finally {
      setIsSavingRates(false);
    }
  };

  const handleSyncPendingFees = async () => {
    try {
      setIsSyncingPending(true);
      await syncDoctorMethodFeesWithPending(
        rateDoctorFilter === 'GLOBAL' || rateDoctorFilter === 'ALL' ? 'ALL' : rateDoctorFilter
      );
    } finally {
      setIsSyncingPending(false);
    }
  };

  const handleCreateNewRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRuleForm.methodName.trim()) {
      showToast('Nama metode khitan wajib diisi', 'error');
      return;
    }

    const regVal = Number.isFinite(Number(newRuleForm.regulerFee))
      ? Math.max(0, Number(newRuleForm.regulerFee))
      : 0;
    const vipVal = Number.isFinite(Number(newRuleForm.vipFee))
      ? Math.max(0, Number(newRuleForm.vipFee))
      : 0;

    try {
      setIsSubmittingNewRule(true);
      const res = await createDoctorMethodFeeRule({
        doctorId: newRuleForm.doctorId === 'GLOBAL' ? null : Number(newRuleForm.doctorId),
        branchCode: newRuleForm.branchCode === 'GLOBAL' ? null : newRuleForm.branchCode,
        methodName: newRuleForm.methodName.trim(),
        patientCondition: newRuleForm.patientCondition as PatientConditionType,
        regulerFee: regVal,
        vipFee: vipVal,
        description: newRuleForm.description.trim() || undefined,
        isActive: true,
      });

      if (res.success) {
        setIsNewRuleModalOpen(false);
      }
    } finally {
      setIsSubmittingNewRule(false);
    }
  };

  const handleConfirmDeleteRule = async () => {
    if (!deletingRule) return;
    try {
      setIsDeletingRule(true);
      const res = await deleteDoctorMethodFeeRule(deletingRule.id);
      if (res.success) {
        setEditedRates((prev) => {
          if (!(deletingRule.id in prev)) return prev;
          const next = { ...prev };
          delete next[deletingRule.id];
          return next;
        });
        setDeletingRule(null);
      }
    } finally {
      setIsDeletingRule(false);
    }
  };

  const activeSpecificDoctor =
    rateDoctorFilter !== 'GLOBAL' && rateDoctorFilter !== 'ALL'
      ? doctors.find((d) => d.id === Number(rateDoctorFilter))
      : undefined;

  const activeSpecificBranch =
    rateBranchFilter !== 'GLOBAL' && rateBranchFilter !== 'ALL'
      ? branches.find((b) => (b.code || '').toUpperCase().trim() === normalizeBranchCode(rateBranchFilter))
      : undefined;

  return (
    <div className="space-y-4">
      {/* Info Banner */}
      <div className="bg-gradient-to-r from-indigo-50 to-sky-50 p-4 rounded-2xl border border-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 bg-indigo-600 text-white rounded-xl shadow-xs mt-0.5 shrink-0">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-indigo-950 uppercase tracking-wide">
              Aturan &amp; Tarif Komisi Dokter Berdasarkan Metode &amp; Cabang
            </h3>
            <p className="text-xs text-indigo-800/80 font-medium mt-0.5">
              Satu pengaturan terpusat dengan dukungan tarif berbeda per <strong>dokter</strong>, <strong>cabang</strong> (mis. Surabaya vs Sidoarjo), <strong>metode</strong>, dan <strong>kondisi kasus</strong> (Normal, Gemuk, Remaja, Dewasa, ABK) untuk kelas Reguler &amp; VIP.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => openNewRuleModal()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black shadow-xs transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Metode / Aturan</span>
          </button>

          <button
            type="button"
            onClick={handleSaveAllEditedRates}
            disabled={isSavingRates || editedCount === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-black shadow-xs transition-all cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{isSavingRates ? 'Menyimpan...' : `Simpan Tarif (${editedCount})`}</span>
          </button>
        </div>
      </div>

      {/* Controls Bar: Doctor Filter, Condition Filter, Search, Sync */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-500 uppercase">Lingkup Tarif:</span>
            <select
              value={rateDoctorFilter}
              onChange={(e) => setRateDoctorFilter(e.target.value)}
              className="py-1.5 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-800"
            >
              <option value="GLOBAL">Semua Dokter (Tarif Standar Klinik)</option>
              <option value="ALL">Semua Aturan (Termasuk Khusus Dokter)</option>
              {doctors.map((d) => (
                <option key={d.id} value={String(d.id)}>
                  Khusus: {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-500 uppercase">Cabang:</span>
            <select
              value={rateBranchFilter}
              onChange={(e) => setRateBranchFilter(e.target.value)}
              className="py-1.5 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-800"
            >
              <option value="ALL">Semua Aturan Cabang</option>
              <option value="GLOBAL">Default Umum (Semua Cabang)</option>
              {branches.map((b) => (
                <option key={b.id || b.code} value={b.code}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-500 uppercase">Filter Kasus:</span>
            <select
              value={conditionFilter}
              onChange={(e) => setConditionFilter(e.target.value)}
              className="py-1.5 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-800"
            >
              <option value="ALL">Semua Kondisi Kasus</option>
              <option value="STANDAR">Standar (Normal)</option>
              <option value="GEMUK">Kasus Gemuk / Obesitas</option>
              <option value="REMAJA">Kasus Pasien Remaja</option>
              <option value="DEWASA">Kasus Pasien Dewasa</option>
              <option value="ABK">Kasus ABK (Kebutuhan Khusus)</option>
            </select>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchMethodQuery}
              onChange={(e) => setSearchMethodQuery(e.target.value)}
              placeholder="Cari metode / cabang..."
              className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handleSyncPendingFees}
          disabled={isSyncingPending}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 rounded-lg text-xs font-black transition-colors cursor-pointer border border-amber-200 disabled:opacity-50"
          title="Perbarui nominal fee pada semua tindakan berstatus PENDING dengan tarif terbaru ini"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isSyncingPending ? 'animate-spin' : ''}`} />
          <span>{isSyncingPending ? 'Menyinkronkan...' : 'Terapkan ke Transaksi PENDING'}</span>
        </button>
      </div>

      {(activeSpecificDoctor || activeSpecificBranch) && (
        <div className="bg-sky-50 border border-sky-200 rounded-xl px-4 py-2.5 text-xs text-sky-900 font-medium flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>
            Menampilkan aturan tarif untuk{' '}
            <strong>{activeSpecificDoctor ? activeSpecificDoctor.name : 'Semua Dokter'}</strong>
            {activeSpecificBranch ? (
              <> di cabang <strong>{activeSpecificBranch.name} ({activeSpecificBranch.code})</strong></>
            ) : (
              <> (semua aturan cabang)</>
            )}
            . Prioritas otomatis: <strong>Khusus Dokter + Cabang</strong> → Khusus Dokter (Semua Cabang) → Standar Cabang → Standar Klinik.
          </span>
          <button
            type="button"
            onClick={() => openNewRuleModal(METHOD_PRESETS[0], 'STANDAR')}
            className="px-2.5 py-1 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-[11px] font-black cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            + Buat Tarif Khusus {activeSpecificBranch ? activeSpecificBranch.code : 'Dokter Ini'}
          </button>
        </div>
      )}

      {/* Grouped Method Rate Cards */}
      <div className="space-y-4">
        {Object.keys(groupedMethodRules).length === 0 ? (
          <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 text-slate-400 font-medium">
            <Sliders className="w-10 h-10 mx-auto text-slate-300 mb-2" />
            <p className="text-sm">Tidak ada aturan tarif metode khitan yang sesuai filter.</p>
            <button
              type="button"
              onClick={() => openNewRuleModal()}
              className="mt-3 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              Tambah Aturan Metode Baru
            </button>
          </div>
        ) : (
          Object.entries(groupedMethodRules).map(([methodName, rawRules]) => {
            const rules = rawRules as DoctorMethodFeeRule[];
            const isGlans =
              methodName.toLowerCase().includes('glans') ||
              methodName.toLowerCase().includes('bipolar');
            const isNano =
              methodName.toLowerCase().includes('nano') ||
              methodName.toLowerCase().includes('klem');
            return (
              <div
                key={methodName}
                className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
              >
                {/* Method Group Header */}
                <div className="p-4 bg-slate-50/80 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`p-2 rounded-xl text-white ${
                        isGlans ? 'bg-indigo-600' : isNano ? 'bg-sky-600' : 'bg-emerald-600'
                      }`}
                    >
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-slate-900 tracking-tight">
                        {methodName}
                      </h4>
                      <span className="text-[11px] text-slate-500 font-medium">
                        {rules.length} variasi kasus terkonfigurasi (Normal, Gemuk, Remaja, Dewasa, ABK)
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openNewRuleModal(methodName, 'GEMUK')}
                      className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-lg text-[11px] font-black cursor-pointer transition-colors flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Kasus</span>
                    </button>
                  </div>
                </div>

                {/* Method Conditions Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-white text-slate-400 text-[10px] font-black uppercase border-b border-slate-100">
                      <tr>
                        <th className="py-2.5 px-4 w-1/4">Kondisi / Kasus Klinis Pasien</th>
                        <th className="py-2.5 px-4 w-1/4">Fee Pasien REGULER (Rp)</th>
                        <th className="py-2.5 px-4 w-1/4">Fee Pasien VIP (Rp)</th>
                        <th className="py-2.5 px-4 w-1/4 text-right">Aksi &amp; Lingkup</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rules.map((rule) => {
                        const condBadge = CONDITION_BADGES[rule.patientCondition] || {
                          label: rule.patientCondition,
                          bg: 'bg-slate-100',
                          text: 'text-slate-800',
                          border: 'border-slate-200',
                        };
                        const isEdited = Boolean(editedRates[rule.id]);
                        const curReg =
                          editedRates[rule.id]?.regulerFee !== undefined
                            ? editedRates[rule.id].regulerFee
                            : rule.regulerFee;
                        const curVip =
                          editedRates[rule.id]?.vipFee !== undefined
                            ? editedRates[rule.id].vipFee
                            : rule.vipFee;
                        const isDoctorOverride = Boolean(rule.doctorId);

                        return (
                          <tr
                            key={rule.id}
                            className={`hover:bg-slate-50/60 transition-colors ${
                              isEdited ? 'bg-amber-50/30' : ''
                            }`}
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className={`px-2.5 py-1 rounded-lg text-xs font-black border uppercase ${condBadge.bg} ${condBadge.text} ${condBadge.border}`}
                                >
                                  {condBadge.label}
                                </span>
                                {isEdited && (
                                  <span className="text-[10px] text-amber-600 font-bold bg-amber-100 px-1.5 py-0.5 rounded">
                                    Diedit
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 font-medium mt-1">
                                {rule.description ||
                                  `Fee tindakan ${methodName} untuk ${condBadge.label}`}
                              </div>
                            </td>

                            <td className="py-3 px-4">
                              <div className="relative max-w-xs">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                                  Rp
                                </span>
                                <input
                                  type="number"
                                  step="5000"
                                  min="0"
                                  value={curReg}
                                  onChange={(e) =>
                                    handleRateInputChange(rule.id, 'regulerFee', e.target.value)
                                  }
                                  className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-black text-slate-800 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                />
                              </div>
                              <span className="text-[10px] text-slate-400 font-bold mt-0.5 block">
                                {formatRupiah(curReg)}
                              </span>
                            </td>

                            <td className="py-3 px-4">
                              <div className="relative max-w-xs">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                                  Rp
                                </span>
                                <input
                                  type="number"
                                  step="5000"
                                  min="0"
                                  value={curVip}
                                  onChange={(e) =>
                                    handleRateInputChange(rule.id, 'vipFee', e.target.value)
                                  }
                                  className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-black text-amber-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                />
                              </div>
                              <span className="text-[10px] text-amber-600 font-bold mt-0.5 block">
                                {formatRupiah(curVip)}
                              </span>
                            </td>

                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5 flex-wrap">
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-md inline-flex items-center gap-1 ${
                                    normalizeBranchCode(rule.branchCode)
                                      ? 'text-teal-800 bg-teal-50 border border-teal-200'
                                      : 'text-slate-500 bg-slate-100'
                                  }`}
                                >
                                  <Building2 className="w-2.5 h-2.5" />
                                  {getBranchLabel(rule.branchCode, rule.branchName)}
                                </span>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                    isDoctorOverride
                                      ? 'text-indigo-800 bg-indigo-100 border border-indigo-200'
                                      : 'text-slate-500 bg-slate-100'
                                  }`}
                                >
                                  {isDoctorOverride
                                    ? `Khusus: ${rule.doctorName || `Dokter #${rule.doctorId}`}`
                                    : activeSpecificDoctor
                                      ? 'Standar Klinik'
                                      : 'Semua Dokter'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeletingRule({
                                      id: rule.id,
                                      methodName,
                                      patientCondition: rule.patientCondition,
                                      doctorName: rule.doctorName,
                                      branchName: normalizeBranchCode(rule.branchCode)
                                        ? getBranchLabel(rule.branchCode, rule.branchName)
                                        : undefined,
                                    })
                                  }
                                  className="p-1 text-slate-300 hover:text-rose-600 rounded-md transition-colors cursor-pointer"
                                  title="Hapus Aturan Ini"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal: Tambah Aturan Fee Metode Baru */}
      {isNewRuleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 bg-gradient-to-r from-indigo-700 to-sky-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-white/10 rounded-lg">
                  <Sliders className="w-5 h-5 text-indigo-200" />
                </div>
                <div>
                  <h3 className="font-black text-sm uppercase tracking-wide">
                    Tambah Aturan Fee Metode Baru
                  </h3>
                  <p className="text-[11px] text-indigo-200">
                    Konfigurasi fee dokter per metode &amp; kondisi kasus pasien
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsNewRuleModalOpen(false)}
                className="text-white/70 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNewRule} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nama Metode Tindakan Khitan <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newRuleForm.methodName}
                  onChange={(e) => setNewRuleForm({ ...newRuleForm, methodName: e.target.value })}
                  className="w-full py-2 px-3 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="Contoh: Metode Glans Pro Bipolar Pensealer"
                />
                <div className="flex gap-1.5 mt-1.5 flex-wrap">
                  {METHOD_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setNewRuleForm({ ...newRuleForm, methodName: preset })}
                      className="px-2 py-0.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 rounded-md text-[10px] font-medium transition-colors cursor-pointer"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Kategori Kondisi Pasien <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={newRuleForm.patientCondition}
                  onChange={(e) =>
                    setNewRuleForm({ ...newRuleForm, patientCondition: e.target.value })
                  }
                  className="w-full py-2 px-3 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="STANDAR">STANDAR (Anak Normal / Standar)</option>
                  <option value="GEMUK">GEMUK (Kasus Anak Gemuk / Mikropenis / Buried)</option>
                  <option value="REMAJA">REMAJA (Pasien Usia Remaja)</option>
                  <option value="DEWASA">DEWASA (Pasien Usia Dewasa)</option>
                  <option value="ABK">ABK (Anak Berkebutuhan Khusus / Hiperaktif)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tarif Fee REGULER (Rp) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                      Rp
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="5000"
                      required
                      value={newRuleForm.regulerFee}
                      onChange={(e) =>
                        setNewRuleForm({
                          ...newRuleForm,
                          regulerFee: e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)),
                        })
                      }
                      className="w-full pl-8 pr-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <span className="text-[10px] text-slate-400 font-bold mt-0.5 block">
                    {formatRupiah(newRuleForm.regulerFee)}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tarif Fee VIP (Rp) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                      Rp
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="5000"
                      required
                      value={newRuleForm.vipFee}
                      onChange={(e) =>
                        setNewRuleForm({
                          ...newRuleForm,
                          vipFee: e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)),
                        })
                      }
                      className="w-full pl-8 pr-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-black text-amber-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <span className="text-[10px] text-amber-600 font-bold mt-0.5 block">
                    {formatRupiah(newRuleForm.vipFee)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Berlaku Untuk Dokter
                  </label>
                  <select
                    value={newRuleForm.doctorId}
                    onChange={(e) => setNewRuleForm({ ...newRuleForm, doctorId: e.target.value })}
                    className="w-full py-2 px-3 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="GLOBAL">Semua Dokter (Aturan Standar)</option>
                    {doctors.map((d) => (
                      <option key={d.id} value={String(d.id)}>
                        Khusus: {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Berlaku Untuk Cabang
                  </label>
                  <select
                    value={newRuleForm.branchCode}
                    onChange={(e) => setNewRuleForm({ ...newRuleForm, branchCode: e.target.value })}
                    className="w-full py-2 px-3 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="GLOBAL">Semua Cabang (General)</option>
                    {branches.map((b) => (
                      <option key={b.id || b.code} value={b.code}>
                        Khusus: {b.name} ({b.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Keterangan Kasus / Catatan
                </label>
                <input
                  type="text"
                  value={newRuleForm.description}
                  onChange={(e) =>
                    setNewRuleForm({ ...newRuleForm, description: e.target.value })
                  }
                  className="w-full py-2 px-3 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="Contoh: Kasus penyulit anak obesitas dengan teknik hemostatis ganda"
                />
              </div>

              <div className="pt-2 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewRuleModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingNewRule}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-black shadow-md cursor-pointer transition-all flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSubmittingNewRule ? 'Menyimpan...' : 'Simpan Aturan Baru'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Konfirmasi Hapus Aturan Fee Metode */}
      {deletingRule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-rose-100 text-rose-600 rounded-xl shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900 uppercase">
                  Hapus Aturan Fee Metode?
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Aturan untuk <strong>{deletingRule.methodName}</strong> ({deletingRule.patientCondition}
                  {deletingRule.doctorName ? ` — ${deletingRule.doctorName}` : ''}
                  {deletingRule.branchName ? ` — ${deletingRule.branchName}` : ''}) akan dihapus permanen.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isDeletingRule}
                onClick={() => setDeletingRule(null)}
                className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-50 cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isDeletingRule}
                onClick={handleConfirmDeleteRule}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-black cursor-pointer disabled:opacity-50"
              >
                {isDeletingRule ? 'Menghapus...' : 'Hapus Aturan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
