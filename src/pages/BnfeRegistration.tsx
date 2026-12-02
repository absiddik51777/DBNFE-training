import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import {
  ListChecks,
  UploadCloud,
  Edit3,
  Wrench,
  CheckCircle2,
  ClipboardCheck,
  Clock,
} from 'lucide-react';
import { useConfirm } from '../contexts/ConfirmationContext';
import {
  BnfeLocalRecord,
  BnfePrepStatus,
  createEmptyBnfeExportRecord,
  generateLocalId,
  loadBnfeRecords,
  loadDefaultDropdowns,
  saveBnfeRecords,
} from '../components/bnfe-registration/bnfeTypesAndValidation';
import { BnfeImportPanel } from '../components/bnfe-registration/BnfeImportPanel';
import { BnfeTraineeListPanel } from '../components/bnfe-registration/BnfeTraineeListPanel';
import { BnfeTraineeEditPanel } from '../components/bnfe-registration/BnfeTraineeEditPanel';
import { BnfeSetupPanel } from '../components/bnfe-registration/BnfeSetupPanel';

type ActiveScreen = 'list' | 'import' | 'edit' | 'setup';

const BnfeRegistration: React.FC = () => {
  const { confirm } = useConfirm();
  const [searchParams] = useSearchParams();
  const location = useLocation();

  const [records, setRecords] = useState<BnfeLocalRecord[]>(() => loadBnfeRecords());
  const [activeScreen, setActiveScreen] = useState<ActiveScreen>('list');
  const [editingLocalId, setEditingLocalId] = useState<string | null>(null);
  const [draftNewRecord, setDraftNewRecord] = useState<BnfeLocalRecord | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string>('');

  const preselectedTraineeIds = useMemo(() => {
    const paramIds = searchParams.get('importTraineeIds');
    if (paramIds) {
      return paramIds
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
    const state = location.state as { importTraineeIds?: string[] } | null;
    if (Array.isArray(state?.importTraineeIds) && state.importTraineeIds.length > 0) {
      return state.importTraineeIds;
    }
    return undefined;
  }, [searchParams, location.state]);

  useEffect(() => {
    if (preselectedTraineeIds && preselectedTraineeIds.length > 0) {
      setActiveScreen('import');
    }
  }, [preselectedTraineeIds]);

  const commitRecords = (updater: (prev: BnfeLocalRecord[]) => BnfeLocalRecord[]) => {
    setRecords((prev) => {
      const next = updater(prev);
      saveBnfeRecords(next);
      return next;
    });
  };

  const counts = useMemo(() => {
    let pending = 0;
    let copied = 0;
    let registered = 0;
    for (const r of records) {
      if (r.status === 'Copied') copied += 1;
      else if (r.status === 'Registered') registered += 1;
      else pending += 1;
    }
    return { pending, copied, registered, total: records.length };
  }, [records]);

  const showToastBanner = (msg: string) => {
    setBannerMessage(msg);
    setTimeout(() => {
      setBannerMessage((curr) => (curr === msg ? '' : curr));
    }, 5000);
  };

  const handleImportRecords = (newItems: BnfeLocalRecord[]) => {
    if (!newItems.length) return;
    commitRecords((prev) => [...newItems, ...prev]);
    setActiveScreen('list');
    showToastBanner(`${newItems.length}টি প্রশিক্ষণার্থী রেকর্ড BNFE তালিকায় যুক্ত হয়েছে।`);
  };

  const handleCreateManual = () => {
    const defaults = loadDefaultDropdowns();
    const blank: BnfeLocalRecord = {
      localId: generateLocalId(),
      status: 'Pending',
      batchLabel: '',
      updatedAt: Date.now(),
      data: createEmptyBnfeExportRecord(defaults),
    };
    setDraftNewRecord(blank);
    setEditingLocalId(blank.localId);
    setActiveScreen('edit');
  };

  const handleOpenEdit = (localId: string) => {
    setDraftNewRecord(null);
    setEditingLocalId(localId);
    setActiveScreen('edit');
  };

  const handleSaveEditedRecord = (updated: BnfeLocalRecord) => {
    commitRecords((prev) => {
      const exists = prev.some((r) => r.localId === updated.localId);
      if (exists) {
        return prev.map((r) => (r.localId === updated.localId ? updated : r));
      }
      return [updated, ...prev];
    });
    setDraftNewRecord(null);
    setEditingLocalId(updated.localId);
    setActiveScreen('list');
    showToastBanner('প্রশিক্ষণার্থীর তথ্য ব্রাউজারে (localStorage) সংরক্ষিত হয়েছে।');
  };

  const handleDeleteRecord = async (localId: string) => {
    const target = records.find((r) => r.localId === localId);
    const name = target?.data.nameBn || target?.data.nameEn || 'এই রেকর্ডটি';
    const ok = await confirm({
      title: 'রেকর্ড মুছে ফেলুন',
      message: `আপনি কি নিশ্চিতভাবে "${name}" BNFE প্রস্তুতি তালিকা থেকে মুছে ফেলতে চান? এটি আপনার মূল ডাটাবেস থেকে শিক্ষার্থীকে মুছবে না।`,
      confirmText: 'হ্যাঁ, মুছুন',
      cancelText: 'বাতিল',
      variant: 'danger',
    });
    if (!ok) return;

    commitRecords((prev) => prev.filter((r) => r.localId !== localId));
    if (editingLocalId === localId) {
      setEditingLocalId(null);
    }
    showToastBanner('রেকর্ড তালিকা থেকে অপসারণ করা হয়েছে।');
  };

  const handleUpdateStatus = (localIds: string[], status: BnfePrepStatus) => {
    const idSet = new Set(localIds);
    commitRecords((prev) =>
      prev.map((r) => (idSet.has(r.localId) ? { ...r, status, updatedAt: Date.now() } : r))
    );
  };

  const handleUpdateCandidateId = (localId: string, candidateId: string) => {
    commitRecords((prev) =>
      prev.map((r) =>
        r.localId === localId ? { ...r, bnfeCandidateId: candidateId, updatedAt: Date.now() } : r
      )
    );
  };

  const editingRecord = useMemo(() => {
    if (draftNewRecord && editingLocalId === draftNewRecord.localId) {
      return draftNewRecord;
    }
    if (editingLocalId) {
      const found = records.find((r) => r.localId === editingLocalId);
      if (found) return found;
    }
    return records[0] || null;
  }, [draftNewRecord, editingLocalId, records]);

  return (
    <div className="max-w-6xl mx-auto space-y-5 font-['Hind_Siliguri',sans-serif]">
      {/* Page Header & Registered Tracker */}
      <div className="bg-theme-surface border border-theme-border rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-theme-text-primary leading-snug">
              BNFE পোর্টাল নিবন্ধন প্রস্তুতি
            </h1>
            <p className="text-xs sm:text-sm text-theme-text-secondary">
              তথ্য যাচাই, ছবি ক্রপ (&lt;100 KB JPEG) ও JSON কপি করে bnfe.mysoftheaven.com-এ দ্রুত নিবন্ধন করুন (সম্পূর্ণ অফলাইন localStorage)
            </p>
          </div>
          <span className="text-xs font-semibold text-theme-primary bg-theme-primary-soft border border-theme-primary-border px-3 py-1.5 rounded-xl self-start md:self-auto tabular-nums">
            মোট রেকর্ড: {counts.total}টি
          </span>
        </div>

        {/* Registered Tracker Counts */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4" aria-label="নিবন্ধন অগ্রগতির হিসাব">
          <div className="p-3 rounded-xl border border-theme-warning-border bg-theme-warning-soft">
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-semibold text-theme-warning">Pending</span>
              <Clock size={15} className="text-theme-warning shrink-0" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-theme-text-primary mt-0.5 tabular-nums">
              {counts.pending}
            </p>
            <p className="text-[11px] text-theme-text-secondary">অপেক্ষমাণ</p>
          </div>

          <div className="p-3 rounded-xl border border-theme-info-border bg-theme-info-soft">
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-semibold text-theme-info">Copied</span>
              <ClipboardCheck size={15} className="text-theme-info shrink-0" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-theme-text-primary mt-0.5 tabular-nums">
              {counts.copied}
            </p>
            <p className="text-[11px] text-theme-text-secondary">কপি করা হয়েছে</p>
          </div>

          <div className="p-3 rounded-xl border border-theme-success-border bg-theme-success-soft">
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-semibold text-theme-success">Registered</span>
              <CheckCircle2 size={15} className="text-theme-success shrink-0" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-theme-text-primary mt-0.5 tabular-nums">
              {counts.registered}
            </p>
            <p className="text-[11px] text-theme-text-secondary">নিবন্ধিত</p>
          </div>
        </div>

        {/* 4 Screens Tab Switcher */}
        <nav
          aria-label="BNFE নিবন্ধন ধাপসমূহ"
          className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1"
        >
          <button
            type="button"
            onClick={() => setActiveScreen('list')}
            className={`min-h-[46px] px-3 py-2 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-2 transition focus-visible:outline-2 focus-visible:outline-theme-primary cursor-pointer ${
              activeScreen === 'list'
                ? 'bg-theme-primary text-theme-primary-fg border-theme-primary'
                : 'bg-theme-surface-subtle text-theme-text-secondary border-theme-border hover:bg-theme-surface-hover hover:text-theme-text-primary'
            }`}
          >
            <ListChecks size={17} />
            <span>তালিকা ({counts.total})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveScreen('import')}
            className={`min-h-[46px] px-3 py-2 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-2 transition focus-visible:outline-2 focus-visible:outline-theme-primary cursor-pointer ${
              activeScreen === 'import'
                ? 'bg-theme-primary text-theme-primary-fg border-theme-primary'
                : 'bg-theme-surface-subtle text-theme-text-secondary border-theme-border hover:bg-theme-surface-hover hover:text-theme-text-primary'
            }`}
          >
            <UploadCloud size={17} />
            <span>ইমপোর্ট</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!editingRecord) {
                handleCreateManual();
              } else {
                setActiveScreen('edit');
              }
            }}
            className={`min-h-[46px] px-3 py-2 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-2 transition focus-visible:outline-2 focus-visible:outline-theme-primary cursor-pointer ${
              activeScreen === 'edit'
                ? 'bg-theme-primary text-theme-primary-fg border-theme-primary'
                : 'bg-theme-surface-subtle text-theme-text-secondary border-theme-border hover:bg-theme-surface-hover hover:text-theme-text-primary'
            }`}
          >
            <Edit3 size={17} />
            <span>সম্পাদনা</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveScreen('setup')}
            className={`min-h-[46px] px-3 py-2 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-2 transition focus-visible:outline-2 focus-visible:outline-theme-primary cursor-pointer ${
              activeScreen === 'setup'
                ? 'bg-theme-primary text-theme-primary-fg border-theme-primary'
                : 'bg-theme-surface-subtle text-theme-text-secondary border-theme-border hover:bg-theme-surface-hover hover:text-theme-text-primary'
            }`}
          >
            <Wrench size={17} />
            <span>সেটআপ</span>
          </button>
        </nav>
      </div>

      {/* Feedback Banner */}
      {bannerMessage && (
        <div
          role="status"
          className="p-3.5 rounded-2xl bg-theme-success-soft border border-theme-success-border text-theme-success text-sm font-semibold flex items-center gap-2"
        >
          <CheckCircle2 size={17} className="shrink-0" />
          <span>{bannerMessage}</span>
        </div>
      )}

      {/* Active Screen Content */}
      {activeScreen === 'list' && (
        <BnfeTraineeListPanel
          records={records}
          onEditRecord={handleOpenEdit}
          onDeleteRecord={(id) => void handleDeleteRecord(id)}
          onUpdateStatus={handleUpdateStatus}
          onUpdateCandidateId={handleUpdateCandidateId}
          onGoToImport={() => setActiveScreen('import')}
        />
      )}

      {activeScreen === 'import' && (
        <BnfeImportPanel
          existingRecords={records}
          preselectedTraineeIds={preselectedTraineeIds}
          onImportRecords={handleImportRecords}
          onCreateManual={handleCreateManual}
        />
      )}

      {activeScreen === 'edit' && editingRecord && (
        <BnfeTraineeEditPanel
          key={editingRecord.localId}
          record={editingRecord}
          allRecords={records}
          onSave={handleSaveEditedRecord}
          onCancel={() => setActiveScreen('list')}
        />
      )}

      {activeScreen === 'setup' && <BnfeSetupPanel />}
    </div>
  );
};

export default BnfeRegistration;
