import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  Search,
  Printer,
  CheckCircle2,
  History,
  UserCheck,
  User,
  CreditCard,
  Banknote,
  QrCode,
  Ban,
} from 'lucide-react';
import { useClinic } from '../../context/ClinicContext';

interface RetailSaleItem {
  id?: number;
  productId: number;
  productSku: string;
  productName: string;
  category: string;
  quantity: number;
  sellPriceSnapshot: number;
  totalAmount: number;
}

interface RetailSaleRecord {
  id: number;
  saleNumber: string;
  saleDate: string;
  saleTime: string;
  buyerType: 'EXISTING_PATIENT' | 'WALK_IN';
  patientId?: number | null;
  patientRm?: string | null;
  buyerName: string;
  buyerPhone?: string;
  subtotal: number;
  discount: number;
  totalAmount: number;
  paymentMethod: 'CASH' | 'TRANSFER' | 'QRIS';
  status: 'PAID' | 'VOID';
  branchCode: string;
  notes?: string;
  soldBy: string;
  voidReason?: string | null;
  items: RetailSaleItem[];
}

interface CartItem {
  productId: number;
  sku: string;
  name: string;
  category: string;
  sellPrice: number;
  stock: number;
  quantity: number;
}

interface StandaloneProductSaleModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultPatientId?: number | null;
}

function getAuthHeaders(activeBranchCode?: string) {
  const token =
    typeof window !== 'undefined'
      ? sessionStorage.getItem('clinic_session_token') || localStorage.getItem('clinic_session_token')
      : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(token ? { 'x-session-token': token } : {}),
    'x-branch-code': activeBranchCode || 'PUSAT',
  };
}

function formatRupiah(amount: number) {
  return `Rp ${Number(amount || 0).toLocaleString('id-ID')}`;
}

export const StandaloneProductSaleModal: React.FC<StandaloneProductSaleModalProps> = ({
  isOpen,
  onClose,
  defaultPatientId,
}) => {
  const { patients, products, settings, activeBranchCode, currentUser, refreshAllData, showToast } = useClinic();
  const [activeTab, setActiveTab] = useState<'NEW' | 'HISTORY'>('NEW');
  const [buyerType, setBuyerType] = useState<'EXISTING_PATIENT' | 'WALK_IN'>('EXISTING_PATIENT');
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [patientSearch, setPatientSearch] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState<'ALL' | 'OBAT' | 'CELANA' | 'LAINNYA'>('ALL');
  const [productSearch, setProductSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discount, setDiscount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'TRANSFER' | 'QRIS'>('CASH');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // History & Receipt
  const [history, setHistory] = useState<RetailSaleRecord[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [receiptSale, setReceiptSale] = useState<RetailSaleRecord | null>(null);

  const roleLower = String(currentUser?.role || '').toLowerCase();
  const isAdminOrOwner =
    roleLower === 'owner' ||
    roleLower === 'admin' ||
    roleLower === 'super_admin' ||
    roleLower === 'superadmin' ||
    roleLower === 'super admin' ||
    roleLower === 'master';

  useEffect(() => {
    if (!isOpen) return;
    if (defaultPatientId) {
      const matched = patients.find((p) => p.id === defaultPatientId);
      if (matched) {
        setBuyerType('EXISTING_PATIENT');
        setSelectedPatientId(String(matched.id));
        setBuyerName(matched.fullName || '');
        setBuyerPhone(matched.guardianPhone || matched.phone || '');
      }
    }
    loadHistory();
  }, [isOpen, defaultPatientId]);

  const loadHistory = async () => {
    try {
      setIsLoadingHistory(true);
      const res = await fetch('/api/retail-sales', { headers: getAuthHeaders(activeBranchCode) });
      if (res.ok) {
        const data = await res.json();
        setHistory(Array.isArray(data) ? data : []);
      }
    } catch {
      // ignore silently
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const activePatients = useMemo(() => {
    const q = patientSearch.trim().toLowerCase();
    return patients
      .filter((p: any) => !p.isDeleted)
      .filter((p) => {
        if (!q) return true;
        return (
          (p.fullName || '').toLowerCase().includes(q) ||
          (p.rmNumber || '').toLowerCase().includes(q) ||
          (p.guardianName || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 40);
  }, [patients, patientSearch]);

  const sellableProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products
      .filter((p) => p.isActive)
      .filter((p) => {
        if (!activeBranchCode || activeBranchCode === 'ALL') return true;
        return String(p.branchCode || 'PUSAT').toUpperCase() === activeBranchCode.toUpperCase();
      })
      .filter((p) => {
        const cat = String(p.category || '').toUpperCase();
        const name = String(p.name || '').toLowerCase();
        if (productCategoryFilter === 'OBAT') {
          return cat.includes('OBAT') || name.includes('spray') || name.includes('tetes') || name.includes('salep');
        }
        if (productCategoryFilter === 'CELANA') {
          return cat.includes('CELANA') || name.includes('celana');
        }
        if (productCategoryFilter === 'LAINNYA') {
          return (
            !cat.includes('OBAT') &&
            !cat.includes('CELANA') &&
            !name.includes('spray') &&
            !name.includes('tetes') &&
            !name.includes('celana')
          );
        }
        return true;
      })
      .filter((p) => {
        if (!q) return true;
        return (p.name || '').toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q);
      });
  }, [products, productCategoryFilter, productSearch, activeBranchCode]);

  const subtotal = useMemo(() => cart.reduce((acc, item) => acc + item.sellPrice * item.quantity, 0), [cart]);
  const cleanDiscount = Math.max(0, Math.min(subtotal, Number(discount || 0)));
  const totalAmount = Math.max(0, subtotal - cleanDiscount);

  const handleSelectPatient = (pid: string) => {
    setSelectedPatientId(pid);
    const matched = patients.find((p) => String(p.id) === pid);
    if (matched) {
      setBuyerName(matched.fullName || '');
      setBuyerPhone(matched.guardianPhone || matched.phone || '');
    }
  };

  const handleAddToCart = (prod: any) => {
    if ((prod.stock || 0) <= 0) {
      showToast(`Stok "${prod.name}" sedang kosong.`, 'error');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === prod.id);
      if (existing) {
        if (existing.quantity >= prod.stock) {
          showToast(`Jumlah melebihi stok tersedia (${prod.stock}).`, 'error');
          return prev;
        }
        return prev.map((i) => (i.productId === prod.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [
        ...prev,
        {
          productId: prod.id,
          sku: prod.sku,
          name: prod.name,
          category: prod.category,
          sellPrice: Number(prod.sellPrice || 0),
          stock: Number(prod.stock || 0),
          quantity: 1,
        },
      ];
    });
  };

  const handleUpdateQty = (productId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const next = item.quantity + delta;
          if (next > item.stock) {
            showToast(`Maksimal sesuai stok tersedia (${item.stock}).`, 'error');
            return item;
          }
          return { ...item, quantity: next };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const handleSubmitSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyerName.trim()) {
      showToast('Nama pembeli atau pasien wajib diisi.', 'error');
      return;
    }
    if (cart.length === 0) {
      showToast('Tambahkan minimal 1 produk ke daftar pembelian.', 'error');
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await fetch('/api/retail-sales', {
        method: 'POST',
        headers: getAuthHeaders(activeBranchCode),
        body: JSON.stringify({
          buyerType,
          patientId: buyerType === 'EXISTING_PATIENT' && selectedPatientId ? Number(selectedPatientId) : null,
          buyerName: buyerName.trim(),
          buyerPhone: buyerPhone.trim(),
          paymentMethod,
          discount: cleanDiscount,
          notes: notes.trim(),
          branchCode: activeBranchCode || 'PUSAT',
          items: cart.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || 'Gagal menyimpan transaksi pembelian.', 'error');
        return;
      }

      showToast(data.message || 'Transaksi berhasil disimpan!', 'success');
      setReceiptSale(data.sale);
      setCart([]);
      setDiscount(0);
      setNotes('');
      await Promise.all([loadHistory(), refreshAllData()]);
    } catch (err: any) {
      showToast('Gagal menyimpan transaksi: ' + (err?.message || String(err)), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVoidSale = async (sale: RetailSaleRecord) => {
    if (!isAdminOrOwner) return;
    const reason = window.prompt ? window.prompt(`Alasan pembatalan (VOID) nota ${sale.saleNumber}:`) : '';
    if (!reason || !reason.trim()) return;
    try {
      const res = await fetch(`/api/retail-sales/${sale.id}/void`, {
        method: 'POST',
        headers: getAuthHeaders(activeBranchCode),
        body: JSON.stringify({ reason: reason.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || 'Gagal membatalkan transaksi.', 'error');
        return;
      }
      showToast(data.message || 'Transaksi berhasil di-VOID.', 'success');
      await Promise.all([loadHistory(), refreshAllData()]);
    } catch (err: any) {
      showToast('Gagal membatalkan transaksi: ' + (err?.message || String(err)), 'error');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-hidden">
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[94vh] shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 bg-gradient-to-r from-teal-50 via-white to-sky-50 flex items-center justify-between gap-3 shrink-0 print:hidden">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 uppercase tracking-tight">
                Pembelian Obat / Alkes di Luar Tindakan
              </h3>
              <p className="text-[11px] text-slate-500 font-medium">
                Catat pembelian obat spray, obat tetes, atau celana sunat tanpa perlu membuat jadwal tindakan baru.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setReceiptSale(null);
              onClose();
            }}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Receipt View */}
        {receiptSale ? (
          <div className="flex-1 overflow-y-auto p-5 bg-slate-50 flex flex-col items-center">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 max-w-md w-full shadow-sm space-y-3 text-xs">
              <div className="text-center border-b border-dashed border-slate-300 pb-3">
                <div className="font-black text-sm text-slate-900 uppercase">{settings.clinicName}</div>
                <div className="text-[11px] text-slate-500">Nota Pembelian Obat / Alkes (Non-Tindakan)</div>
                <div className="font-mono font-bold text-teal-700 mt-1">{receiptSale.saleNumber}</div>
                <div className="text-[10.5px] text-slate-400">
                  {receiptSale.saleDate} • {receiptSale.saleTime} WIB • Cabang {receiptSale.branchCode}
                </div>
              </div>

              <div className="space-y-1 text-[11.5px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Pembeli:</span>
                  <span className="font-bold text-slate-900">
                    {receiptSale.buyerName}
                    {receiptSale.patientRm ? ` (${receiptSale.patientRm})` : ''}
                  </span>
                </div>
                {receiptSale.buyerPhone && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">No. HP/WA:</span>
                    <span className="font-mono text-slate-700">{receiptSale.buyerPhone}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-500">Metode Bayar:</span>
                  <span className="font-bold text-emerald-700">{receiptSale.paymentMethod} (LUNAS)</span>
                </div>
              </div>

              <div className="border-t border-b border-dashed border-slate-300 py-2.5 space-y-1.5">
                {receiptSale.items.map((it, idx) => (
                  <div key={`rcpt-it-${idx}`} className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900">{it.productName}</div>
                      <div className="text-[10.5px] text-slate-500">
                        {it.quantity} × {formatRupiah(it.sellPriceSnapshot)}
                      </div>
                    </div>
                    <div className="font-mono font-bold text-slate-900 shrink-0">
                      {formatRupiah(it.totalAmount)}
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono">{formatRupiah(receiptSale.subtotal)}</span>
                </div>
                {receiptSale.discount > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>Diskon</span>
                    <span className="font-mono">- {formatRupiah(receiptSale.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-black text-slate-900 pt-1 border-t border-slate-200">
                  <span>Total Dibayar</span>
                  <span className="font-mono text-emerald-700">{formatRupiah(receiptSale.totalAmount)}</span>
                </div>
              </div>

              {receiptSale.notes && (
                <div className="text-[11px] text-slate-500 bg-slate-50 p-2 rounded-lg border border-slate-200">
                  Catatan: {receiptSale.notes}
                </div>
              )}

              <div className="text-[10.5px] text-center text-slate-400 pt-1">
                Kasir: {receiptSale.soldBy} • Terima kasih atas kepercayaan Anda.
              </div>
            </div>

            <div className="flex items-center gap-2 mt-4 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak Nota</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setReceiptSale(null);
                  setActiveTab('NEW');
                }}
                className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold cursor-pointer"
              >
                Transaksi Baru
              </button>
              <button
                type="button"
                onClick={() => {
                  setReceiptSale(null);
                  setActiveTab('HISTORY');
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
              >
                Lihat Riwayat
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Tab Bar */}
            <div className="px-5 py-2.5 border-b border-slate-100 bg-slate-50/70 flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('NEW')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  activeTab === 'NEW'
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Transaksi Baru</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('HISTORY');
                  loadHistory();
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  activeTab === 'HISTORY'
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>Riwayat Penjualan ({history.length})</span>
              </button>
            </div>

            {activeTab === 'NEW' ? (
              <form onSubmit={handleSubmitSale} className="flex-1 flex flex-col min-h-0 overflow-hidden">
                <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-5 gap-4">
                  {/* Left: Buyer & Product Catalog */}
                  <div className="lg:col-span-3 space-y-4">
                    {/* Buyer Card */}
                    <div className="p-3.5 bg-slate-50/80 rounded-2xl border border-slate-200 space-y-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setBuyerType('EXISTING_PATIENT')}
                          className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border cursor-pointer ${
                            buyerType === 'EXISTING_PATIENT'
                              ? 'bg-sky-600 text-white border-sky-600'
                              : 'bg-white text-slate-600 border-slate-200'
                          }`}
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Pasien Terdaftar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setBuyerType('WALK_IN');
                            setSelectedPatientId('');
                          }}
                          className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border cursor-pointer ${
                            buyerType === 'WALK_IN'
                              ? 'bg-teal-600 text-white border-teal-600'
                              : 'bg-white text-slate-600 border-slate-200'
                          }`}
                        >
                          <User className="w-3.5 h-3.5" />
                          <span>Pembeli Umum</span>
                        </button>
                      </div>

                      {buyerType === 'EXISTING_PATIENT' && (
                        <div className="space-y-2">
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              placeholder="Cari nama pasien / No. RM..."
                              value={patientSearch}
                              onChange={(e) => setPatientSearch(e.target.value)}
                              className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
                            />
                          </div>
                          <select
                            value={selectedPatientId}
                            onChange={(e) => handleSelectPatient(e.target.value)}
                            className="w-full py-2 px-3 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-800 cursor-pointer"
                          >
                            <option value="">-- Pilih Pasien Terdaftar --</option>
                            {activePatients.map((p) => (
                              <option key={`ret-pt-${p.id}`} value={p.id}>
                                {p.rmNumber} — {p.fullName} (Wali: {p.guardianName})
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Nama Pembeli / Anak <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            value={buyerName}
                            onChange={(e) => setBuyerName(e.target.value)}
                            placeholder="Contoh: Ibu Rina / Adik Rafi"
                            className="w-full py-1.5 px-3 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            No. HP / WA (Opsional)
                          </label>
                          <input
                            type="text"
                            value={buyerPhone}
                            onChange={(e) => setBuyerPhone(e.target.value)}
                            placeholder="08..."
                            className="w-full py-1.5 px-3 bg-white border border-slate-300 rounded-xl text-xs font-mono text-slate-900"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Product Picker */}
                    <div className="p-3.5 bg-white rounded-2xl border border-slate-200 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-black text-slate-800 uppercase">Pilih Produk Obat / Celana / Alkes</span>
                        <div className="flex items-center gap-1">
                          {(['ALL', 'OBAT', 'CELANA', 'LAINNYA'] as const).map((cat) => (
                            <button
                              key={`ret-cat-${cat}`}
                              type="button"
                              onClick={() => setProductCategoryFilter(cat)}
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                                productCategoryFilter === cat
                                  ? 'bg-teal-600 text-white'
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                              }`}
                            >
                              {cat === 'ALL' ? 'Semua' : cat === 'OBAT' ? 'Obat & Spray' : cat === 'CELANA' ? 'Celana' : 'Lainnya'}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          placeholder="Cari nama obat spray, tetes, celana ukuran..."
                          value={productSearch}
                          onChange={(e) => setProductSearch(e.target.value)}
                          className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                        />
                      </div>
                      <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-xl">
                        {sellableProducts.length === 0 ? (
                          <div className="p-4 text-center text-xs text-slate-400">Produk tidak ditemukan.</div>
                        ) : (
                          sellableProducts.map((prod) => (
                            <div
                              key={`ret-prod-${prod.id}`}
                              className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-slate-50"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 truncate">{prod.name}</div>
                                <div className="text-[10.5px] text-slate-500 flex items-center gap-2">
                                  <span className="font-mono font-bold text-emerald-700">{formatRupiah(prod.sellPrice)}</span>
                                  <span>•</span>
                                  <span className={prod.stock <= 0 ? 'text-rose-600 font-bold' : ''}>
                                    Stok: {prod.stock}
                                  </span>
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={prod.stock <= 0}
                                onClick={() => handleAddToCart(prod)}
                                className="px-2.5 py-1 bg-teal-50 hover:bg-teal-600 hover:text-white text-teal-700 border border-teal-200 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0 transition-colors"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Tambah</span>
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Cart & Payment */}
                  <div className="lg:col-span-2 flex flex-col justify-between gap-3 bg-slate-50/90 p-3.5 rounded-2xl border border-slate-200">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-slate-900 uppercase">Daftar Belanja ({cart.length})</span>
                        {cart.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setCart([])}
                            className="text-[10.5px] font-bold text-rose-600 hover:underline cursor-pointer"
                          >
                            Kosongkan
                          </button>
                        )}
                      </div>

                      {cart.length === 0 ? (
                        <div className="py-8 px-3 text-center text-xs text-slate-400 bg-white rounded-xl border border-dashed border-slate-300">
                          Belum ada item dipilih. Klik tombol <strong>+ Tambah</strong> pada daftar produk di kiri.
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-52 overflow-y-auto pr-0.5">
                          {cart.map((item) => (
                            <div
                              key={`cart-${item.productId}`}
                              className="p-2.5 bg-white rounded-xl border border-slate-200 space-y-1.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="text-xs font-bold text-slate-900 leading-tight">{item.name}</div>
                                <button
                                  type="button"
                                  onClick={() => setCart((prev) => prev.filter((c) => c.productId !== item.productId))}
                                  className="text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <div className="flex items-center justify-between">
                                <div className="inline-flex items-center gap-1.5 bg-slate-100 rounded-lg p-0.5">
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateQty(item.productId, -1)}
                                    className="w-6 h-6 rounded-md bg-white text-slate-700 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="w-6 text-center text-xs font-black">{item.quantity}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateQty(item.productId, 1)}
                                    className="w-6 h-6 rounded-md bg-white text-slate-700 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                                <span className="font-mono text-xs font-black text-slate-900">
                                  {formatRupiah(item.sellPrice * item.quantity)}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="space-y-2 pt-2 border-t border-slate-200">
                        <div>
                          <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Diskon (Rp)</label>
                          <input
                            type="number"
                            min={0}
                            max={subtotal}
                            value={discount}
                            onChange={(e) => setDiscount(Number(e.target.value || 0))}
                            className="w-full py-1.5 px-3 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900"
                          />
                        </div>

                        <div>
                          <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Metode Pembayaran</label>
                          <div className="grid grid-cols-3 gap-1.5">
                            {([
                              { id: 'CASH', label: 'Tunai', icon: Banknote },
                              { id: 'TRANSFER', label: 'Transfer', icon: CreditCard },
                              { id: 'QRIS', label: 'QRIS', icon: QrCode },
                            ] as const).map((m) => {
                              const Icon = m.icon;
                              return (
                                <button
                                  key={`pm-${m.id}`}
                                  type="button"
                                  onClick={() => setPaymentMethod(m.id)}
                                  className={`py-1.5 px-2 rounded-xl text-[11px] font-bold border inline-flex items-center justify-center gap-1 cursor-pointer ${
                                    paymentMethod === m.id
                                      ? 'bg-emerald-600 text-white border-emerald-600'
                                      : 'bg-white text-slate-600 border-slate-200'
                                  }`}
                                >
                                  <Icon className="w-3.5 h-3.5" />
                                  <span>{m.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Catatan (Opsional)</label>
                          <textarea
                            rows={2}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Contoh: Tambah obat spray & celana untuk adiknya"
                            className="w-full py-1.5 px-3 bg-white border border-slate-300 rounded-xl text-xs text-slate-900"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-300 space-y-2">
                      <div className="flex justify-between text-xs text-slate-600">
                        <span>Subtotal</span>
                        <span className="font-mono font-bold">{formatRupiah(subtotal)}</span>
                      </div>
                      {cleanDiscount > 0 && (
                        <div className="flex justify-between text-xs text-rose-600">
                          <span>Diskon</span>
                          <span className="font-mono font-bold">- {formatRupiah(cleanDiscount)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-sm font-black text-slate-900">
                        <span>Total Bayar</span>
                        <span className="font-mono text-emerald-700">{formatRupiah(totalAmount)}</span>
                      </div>

                      <button
                        type="submit"
                        disabled={isSubmitting || cart.length === 0}
                        className="w-full py-2.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-xs cursor-pointer inline-flex items-center justify-center gap-2"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{isSubmitting ? 'Menyimpan...' : 'Simpan & Kurangi Stok'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            ) : (
              <div className="flex-1 overflow-y-auto p-4 sm:p-5">
                {isLoadingHistory ? (
                  <div className="py-10 text-center text-xs text-slate-400">Memuat riwayat penjualan...</div>
                ) : history.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    Belum ada transaksi pembelian obat / alkes di luar tindakan.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {history.map((sale) => (
                      <div
                        key={`rs-${sale.id}`}
                        className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          sale.status === 'VOID'
                            ? 'bg-slate-50 border-slate-200 opacity-65'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-black text-teal-800">{sale.saleNumber}</span>
                            <span className="text-[10.5px] font-semibold text-slate-500">
                              {sale.saleDate} • {sale.saleTime} WIB
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase ${
                              sale.status === 'VOID'
                                ? 'bg-slate-200 text-slate-600'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}>
                              {sale.status === 'VOID' ? 'VOID' : `LUNAS • ${sale.paymentMethod}`}
                            </span>
                          </div>
                          <div className="text-xs font-extrabold text-slate-900">
                            {sale.buyerName}
                            {sale.patientRm ? ` (${sale.patientRm})` : ' • Umum'}
                          </div>
                          <div className="text-[11px] text-slate-600">
                            {sale.items.map((it) => `${it.productName} ×${it.quantity}`).join(', ')}
                          </div>
                          {sale.notes && <div className="text-[10.5px] italic text-slate-500">{sale.notes}</div>}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right mr-2">
                            <div className="text-[10px] font-bold uppercase text-slate-400">Total</div>
                            <div className="font-mono text-xs font-black text-slate-900">
                              {formatRupiah(sale.totalAmount)}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setReceiptSale(sale)}
                            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Nota</span>
                          </button>
                          {isAdminOrOwner && sale.status !== 'VOID' && (
                            <button
                              type="button"
                              onClick={() => handleVoidSale(sale)}
                              className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                              title="Batalkan transaksi & kembalikan stok"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>VOID</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
