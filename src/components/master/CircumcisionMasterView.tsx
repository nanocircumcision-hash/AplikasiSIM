import React, { useState, useEffect } from 'react';
import { useClinic } from '../../context/ClinicContext';
import { 
  Database, Tag, Award, Stethoscope, DollarSign, 
  Calendar, CheckCircle2, Edit2, Plus, X, Package,
  Briefcase, Users, Sparkles
} from 'lucide-react';
import { PackageIncludedItemsTab } from './PackageIncludedItemsTab';
import { CircumcisionMethodsTab } from './CircumcisionMethodsTab';
import { DoctorsAndStaffTab } from './DoctorsAndStaffTab';
import { DoctorMethodFeeRulesPanel } from '../doctor-fees/DoctorMethodFeeRulesPanel';

interface CircumcisionMasterViewProps {
  initialTab?: 'methods' | 'staff' | 'packages' | 'doctors' | 'categories' | 'package-items';
}

export const CircumcisionMasterView: React.FC<CircumcisionMasterViewProps> = ({ initialTab = 'methods' }) => {
  const { categories } = useClinic();
  const effectiveInitialTab = initialTab === 'packages' ? 'methods' : initialTab;
  const [activeTab, setActiveTab] = useState<'methods' | 'staff' | 'packages' | 'doctors' | 'categories' | 'package-items'>(effectiveInitialTab);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab === 'packages' ? 'methods' : initialTab);
    }
  }, [initialTab]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight uppercase flex items-center gap-2">
            <span className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-orange-500 via-rose-600 to-purple-700 text-white flex items-center justify-center font-bold text-sm shadow-md shadow-orange-500/20">
              <Database className="w-5 h-5" />
            </span>
            Master Data & Konfigurasi Klinik
          </h1>
          <p className="text-slate-500 text-sm font-medium">
            Kelola master metode tindakan khitan &amp; tarif (VIP &amp; Reguler), dokter &amp; karyawan, aturan fee, dan kelengkapan paket secara terpusat.
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 border-b border-slate-200 overflow-x-auto pb-px">
        <button
          onClick={() => setActiveTab('methods')}
          className={`py-3 px-4 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'methods' || activeTab === 'packages'
              ? 'border-orange-600 text-orange-600 bg-orange-50/40 rounded-t-xl'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <Stethoscope className="w-4 h-4 text-orange-600" />
          Metode &amp; Tarif Khitan (VIP &amp; Reguler)
        </button>

        <button
          onClick={() => setActiveTab('staff')}
          className={`py-3 px-4 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'staff'
              ? 'border-purple-600 text-purple-600 bg-purple-50/40 rounded-t-xl'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <Users className="w-4 h-4 text-purple-600" />
          Dokter &amp; Karyawan
        </button>

        <button
          onClick={() => setActiveTab('doctors')}
          className={`py-3 px-4 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'doctors'
              ? 'border-orange-600 text-orange-600 bg-orange-50/40 rounded-t-xl'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <Award className="w-4 h-4 text-orange-600" />
          Aturan Fee Dokter
        </button>

        <button
          onClick={() => setActiveTab('package-items')}
          className={`py-3 px-4 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'package-items'
              ? 'border-purple-600 text-purple-600 bg-purple-50/40 rounded-t-xl'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <Package className="w-4 h-4 text-purple-600" />
          Isi Paket (Celana &amp; Obat)
        </button>

        <button
          onClick={() => setActiveTab('categories')}
          className={`py-3 px-4 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'categories'
              ? 'border-slate-800 text-slate-900 bg-slate-50 rounded-t-xl'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Kategori Pasien
        </button>
      </div>

      {/* Tab 1: Metode Tindakan Khitan & Tarif (VIP & Reguler) */}
      {(activeTab === 'methods' || activeTab === 'packages') && <CircumcisionMethodsTab />}

      {/* Tab 2: Dokter & Karyawan / Staf */}
      {activeTab === 'staff' && <DoctorsAndStaffTab />}

      {/* Tab 4: Aturan Fee Dokter (Terpadu per Metode & Kasus) */}
      {activeTab === 'doctors' && <DoctorMethodFeeRulesPanel />}

      {/* Tab 5: Kategori Pasien */}
      {activeTab === 'categories' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {categories.map((c) => (
            <div key={c.id} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono font-black text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                  {c.code}
                </span>
                <span className="text-xs font-bold text-emerald-600">Aktif</span>
              </div>
              <h3 className="text-lg font-black text-slate-900 uppercase">{c.name}</h3>
              <p className="text-xs text-slate-500 font-medium">{c.description}</p>
            </div>
          ))}
        </div>
      )}

      {/* Tab 6: Package Included Items */}
      {activeTab === 'package-items' && <PackageIncludedItemsTab />}
    </div>
  );
};
