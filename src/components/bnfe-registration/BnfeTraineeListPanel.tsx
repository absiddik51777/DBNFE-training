import React, { useMemo, useRef, useState } from 'react';
import {
  Search,
  Copy,
  Edit3,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  X,
  Check,
  Image as ImageIcon,
  UserPlus,
} from 'lucide-react';
import {
  BNFE_FIELD_LABEL_MAP,
  BnfeLocalRecord,
  BnfePrepStatus,
  findDuplicateBrnNid,
  getDataUrlByteSize,
  toBnfeExportPayload,
  validateBnfeRecord,
} from './bnfeTypesAndValidation';

interface BnfeTraineeListPanelProps {
  records: BnfeLocalRecord[];
  onEditRecord: (localId: string) => void;
  onDeleteRecord: (localId: string) => void;
  onUpdateStatus: (localIds: string[], status: BnfePrepStatus) => void;
  onUpdateCandidateId: (localId: string, candidateId: string) => void;
  onGoToImport: () => void;
}

const STATUS_STYLE: Record<BnfePrepStatus, string> = {
  Pending: 'bg-theme-warning-soft text-theme-warning border-theme-warning-border',
  Copied: 'bg-theme-info-soft text-theme-info border-theme-info-border',
  Registered: 'bg-theme-success-soft text-theme-success border-theme-success-border',
};

const STATUS_LABEL_BN: Record<BnfePrepStatus, string> = {
  Pending: 'Pending (অপেক্ষমাণ)',
  Copied: 'Copied (কপি করা হয়েছে)',
  Registered: 'Registered (নিবন্ধিত)',
};

const STATUS_CYCLE: Record<BnfePrepStatus, BnfePrepStatus> = {
  Pending: 'Copied',
  Copied: 'Registered',
  Registered: 'Pending',
};

export const BnfeTraineeListPanel: React.FC<BnfeTraineeListPanelProps> = ({
  records,
  onEditRecord,
  onDeleteRecord,
  onUpdateStatus,
  onUpdateCandidateId,
  onGoToImport,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | BnfePrepStatus>('ALL');
  const [batchFilter, setBatchFilter] = useState<string>('ALL');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Copy workflow modal states
  const [copiedJsonModal, setCopiedJsonModal] = useState<{
    open: boolean;
    jsonText: string;
    targetIds: string[];
    clipboardOk: boolean;
    partialWarnings: Array<{ localId: string; name: string; missingCount: number; issues: string[] }>;
  }>({ open: false, jsonText: '', targetIds: [], clipboardOk: false, partialWarnings: [] });
  const copyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const uniqueBatches = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (r.batchLabel?.trim()) set.add(r.batchLabel.trim());
    });
    return Array.from(set).sort();
  }, [records]);

  const duplicates = useMemo(() => findDuplicateBrnNid(records), [records]);

  const validationMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof validateBnfeRecord>>();
    records.forEach((r) => map.set(r.localId, validateBnfeRecord(r.data)));
    return map;
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      if (statusFilter !== 'ALL' && rec.status !== statusFilter) return false;
      if (batchFilter !== 'ALL' && (rec.batchLabel || '').trim() !== batchFilter) return false;
      if (!q) return true;
      const d = rec.data;
      return (
        d.nameBn.toLowerCase().includes(q) ||
        d.nameEn.toLowerCase().includes(q) ||
        d.brn.toLowerCase().includes(q) ||
        d.nid.toLowerCase().includes(q) ||
        d.mobile.toLowerCase().includes(q) ||
        d.institution.toLowerCase().includes(q) ||
        d.trade.toLowerCase().includes(q) ||
        (rec.bnfeCandidateId || '').toLowerCase().includes(q) ||
        (rec.batchLabel || '').toLowerCase().includes(q)
      );
    });
  }, [records, searchQuery, statusFilter, batchFilter]);

  const selectedRecords = useMemo(
    () => records.filter((r) => selectedIds.has(r.localId)),
    [records, selectedIds]
  );

  const toggleSelectOne = (localId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(localId)) next.delete(localId);
      else next.add(localId);
      return next;
    });
  };

  const toggleSelectAllVisible = () => {
    const visibleIds = filteredRecords.map((r) => r.localId);
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        visibleIds.forEach((id) => next.delete(id));
      } else {
        visibleIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const handleCopyForBnfe = async () => {
    if (selectedRecords.length === 0) return;

    const partialWarnings: Array<{
      localId: string;
      name: string;
      missingCount: number;
      issues: string[];
    }> = [];

    for (const rec of selectedRecords) {
      const val = validationMap.get(rec.localId) || validateBnfeRecord(rec.data);
      if (!val.isValid) {
        const issues = Object.entries(val.fieldErrors).map(
          ([key, msg]) => msg || BNFE_FIELD_LABEL_MAP[key as keyof typeof BNFE_FIELD_LABEL_MAP]
        );
        partialWarnings.push({
          localId: rec.localId,
          name: rec.data.nameBn || rec.data.nameEn || '(নামহীন রেকর্ড)',
          missingCount: issues.length,
          issues,
        });
      }
    }

    const payload = toBnfeExportPayload(selectedRecords);
    const jsonText = JSON.stringify(payload, null, 2);

    let clipboardOk = false;
    try {
      await navigator.clipboard.writeText(jsonText);
      clipboardOk = true;
    } catch {
      clipboardOk = false;
    }

    setCopiedJsonModal({
      open: true,
      jsonText,
      targetIds: selectedRecords.map((r) => r.localId),
      clipboardOk,
      partialWarnings,
    });
  };

  const handleSelectAllTextarea = () => {
    if (!copyTextareaRef.current) return;
    copyTextareaRef.current.focus();
    copyTextareaRef.current.select();
    try {
      document.execCommand('copy');
    } catch {
      // Selection alone suffices as fallback on mobile
    }
  };

  const handleMarkCopiedAndClose = () => {
    onUpdateStatus(copiedJsonModal.targetIds, 'Copied');
    setCopiedJsonModal({
      open: false,
      jsonText: '',
      targetIds: [],
      clipboardOk: false,
      partialWarnings: [],
    });
  };

  if (records.length === 0) {
    return (
      <div className="bg-theme-surface border border-dashed border-theme-border-strong rounded-2xl p-10 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-theme-primary-soft text-theme-primary mx-auto flex items-center justify-center">
          <UserPlus size={24} />
        </div>
        <div className="space-y-1 max-w-md mx-auto">
          <h3 className="text-base font-bold text-theme-text-primary">
            BNFE নিবন্ধনের তালিকায় কোনো প্রশিক্ষণার্থী নেই
          </h3>
          <p className="text-sm text-theme-text-secondary">
            অ্যাপের বর্তমান প্রশিক্ষণার্থী, Excel/CSV ফাইল অথবা JSON থেকে তথ্য ইমপোর্ট করুন কিংবা ম্যানুয়ালি যোগ করুন।
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToImport}
          className="min-h-[46px] px-5 py-2.5 rounded-xl bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-fg font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
        >
          <UserPlus size={18} />
          <span>তথ্য ইমপোর্ট / যোগ করুন</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-24">
      {/* Duplicate Warning Banner */}
      {(duplicates.duplicateBrnCount > 0 || duplicates.duplicateNidCount > 0) && (
        <div
          role="alert"
          className="p-3.5 rounded-2xl bg-theme-warning-soft border border-theme-warning-border text-theme-warning text-sm flex items-start gap-2.5"
        >
          <AlertTriangle size={18} className="shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">ডুপ্লিকেট জন্ম নিবন্ধন বা এনআইডি সনাক্ত হয়েছে</p>
            <p className="text-xs text-theme-text-primary mt-0.5">
              {duplicates.duplicateBrnCount > 0 && (
                <span>একই জন্ম নিবন্ধন (BRN) একাধিক শিক্ষার্থীর মধ্যে রয়েছে ({duplicates.duplicateBrnCount}টি)। </span>
              )}
              {duplicates.duplicateNidCount > 0 && (
                <span>একই এনআইডি (NID) একাধিক শিক্ষার্থীর মধ্যে রয়েছে ({duplicates.duplicateNidCount}টি)।</span>
              )}
            </p>
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-theme-surface border border-theme-border rounded-2xl p-3.5 sm:p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-theme-text-muted pointer-events-none"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="তালিকায় প্রশিক্ষণার্থী খুঁজুন"
              placeholder="নাম, BRN, NID, মোবাইল, প্রতিষ্ঠান বা BNFE আইডি দিয়ে খুঁজুন..."
              className="w-full min-h-[44px] pl-10 pr-3 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle text-sm text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | BnfePrepStatus)}
              aria-label="স্ট্যাটাস ফিল্টার"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle text-sm text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary"
            >
              <option value="ALL">সকল স্ট্যাটাস ({records.length})</option>
              <option value="Pending">Pending (অপেক্ষমাণ)</option>
              <option value="Copied">Copied (কপি করা)</option>
              <option value="Registered">Registered (নিবন্ধিত)</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
              aria-label="ব্যাচ ফিল্টার"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle text-sm text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary"
            >
              <option value="ALL">সকল ব্যাচ</option>
              {uniqueBatches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Batch selection & Desktop Copy action */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-theme-border">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleSelectAllVisible}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle hover:bg-theme-surface-hover text-xs sm:text-sm font-semibold text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary cursor-pointer"
            >
              {filteredRecords.length > 0 &&
              filteredRecords.every((r) => selectedIds.has(r.localId))
                ? 'সব নির্বাচন বাতিল করুন'
                : `দৃশ্যমান সব নির্বাচন (${filteredRecords.length})`}
            </button>
            {selectedIds.size > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-theme-text-secondary hover:bg-theme-surface-hover cursor-pointer"
              >
                পরিষ্কার করুন ({selectedIds.size})
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={selectedRecords.length === 0}
            onClick={() => void handleCopyForBnfe()}
            className="hidden sm:inline-flex min-h-[44px] px-4 py-2 rounded-xl bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-fg font-semibold text-sm items-center gap-2 disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-theme-primary cursor-pointer"
          >
            <Copy size={16} />
            <span className="tabular-nums">BNFE-এর জন্য কপি ({selectedRecords.length})</span>
          </button>
        </div>
      </div>

      {/* Records List */}
      <div className="space-y-2.5">
        {filteredRecords.length === 0 ? (
          <div className="bg-theme-surface border border-theme-border rounded-2xl p-8 text-center text-sm text-theme-text-secondary">
            ফিল্টারের সাথে মিলে এমন কোনো প্রশিক্ষণার্থী পাওয়া যায়নি।
          </div>
        ) : (
          filteredRecords.map((rec) => {
            const isSelected = selectedIds.has(rec.localId);
            const validation = validationMap.get(rec.localId) || validateBnfeRecord(rec.data);
            const isDupBrn = duplicates.duplicateBrnIds.has(rec.localId);
            const isDupNid = duplicates.duplicateNidIds.has(rec.localId);
            const photoSizeKb = rec.data.photo
              ? Math.round(getDataUrlByteSize(rec.data.photo) / 1024)
              : 0;

            return (
              <article
                key={rec.localId}
                className={`bg-theme-surface border rounded-2xl p-3.5 sm:p-4 transition ${
                  isSelected
                    ? 'border-theme-primary ring-1 ring-theme-primary/30'
                    : 'border-theme-border'
                }`}
              >
                <div className="flex items-start gap-3">
                  {/* Large tap target checkbox */}
                  <label className="min-w-[44px] min-h-[44px] flex items-center justify-center -ml-2 -mt-1 cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelectOne(rec.localId)}
                      aria-label={`${rec.data.nameBn || rec.data.nameEn || 'প্রশিক্ষণার্থী'} নির্বাচন করুন`}
                      className="w-5 h-5 accent-theme-primary rounded cursor-pointer"
                    />
                  </label>

                  {/* Photo thumbnail */}
                  <div className="w-12 h-14 rounded-xl border border-theme-border bg-theme-surface-subtle overflow-hidden flex items-center justify-center shrink-0">
                    {rec.data.photo ? (
                      <img
                        src={rec.data.photo}
                        alt={rec.data.nameEn || rec.data.nameBn}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImageIcon size={18} className="text-theme-text-muted" />
                    )}
                  </div>

                  {/* Details */}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-sm sm:text-base font-bold text-theme-text-primary leading-snug break-words">
                          {rec.data.nameBn || '(বাংলা নাম নেই)'}{' '}
                          <span className="font-medium text-theme-text-secondary">
                            {rec.data.nameEn ? `· ${rec.data.nameEn}` : ''}
                          </span>
                        </h3>
                        <p className="text-xs text-theme-text-secondary tabular-nums">
                          BRN: {rec.data.brn || '—'} · মোবাইল: {rec.data.mobile || '—'} · জন্ম তারিখ:{' '}
                          {rec.data.dateOfBirth || '—'}
                        </p>
                      </div>

                      {/* Interactive Status Chip (1-tap cycle) */}
                      <button
                        type="button"
                        onClick={() => onUpdateStatus([rec.localId], STATUS_CYCLE[rec.status])}
                        title="ট্যাপ করে স্ট্যাটাস পরিবর্তন করুন"
                        className={`min-h-[38px] px-3 py-1 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-theme-primary shrink-0 ${STATUS_STYLE[rec.status]}`}
                      >
                        <span>{STATUS_LABEL_BN[rec.status]}</span>
                      </button>
                    </div>

                    {/* Metadata line using middle dot */}
                    <p className="text-xs text-theme-text-muted break-words">
                      {[
                        rec.batchLabel,
                        rec.data.institution,
                        rec.data.trade,
                        rec.data.photo ? `ছবি: ${photoSizeKb} KB` : 'ছবি নেই',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>

                    {/* Validation & Duplicate Notice */}
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {validation.isValid ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-theme-success">
                          <CheckCircle2 size={14} />
                          <span>সকল তথ্য সম্পূর্ণ</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-theme-warning">
                          <AlertTriangle size={14} />
                          <span>
                            আংশিক তথ্য ({Object.keys(validation.fieldErrors).length}টি ফিল্ড ফাঁকা/অসমাপ্ত — যেটুকু আছে কপি করা যাবে)
                          </span>
                        </span>
                      )}

                      {(isDupBrn || isDupNid) && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-theme-warning">
                          <AlertTriangle size={14} />
                          <span>{isDupBrn ? 'ডুপ্লিকেট BRN' : 'ডুপ্লিকেট NID'}</span>
                        </span>
                      )}
                    </div>

                    {/* Registered Candidate ID input when Registered */}
                    {rec.status === 'Registered' && (
                      <div className="pt-1 flex items-center gap-2 max-w-sm">
                        <label
                          htmlFor={`cand-${rec.localId}`}
                          className="text-xs font-semibold text-theme-text-secondary shrink-0"
                        >
                          BNFE আইডি:
                        </label>
                        <input
                          id={`cand-${rec.localId}`}
                          type="text"
                          value={rec.bnfeCandidateId || ''}
                          onChange={(e) => onUpdateCandidateId(rec.localId, e.target.value)}
                          placeholder="ঐচ্ছিক Candidate ID লিখুন"
                          className="flex-1 min-h-[38px] px-2.5 py-1 rounded-lg border border-theme-border bg-theme-surface-subtle text-xs text-theme-text-primary tabular-nums focus-visible:outline-2 focus-visible:outline-theme-primary"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Action buttons row (large >=44px tap targets for one-handed phone use) */}
                <div className="flex items-center justify-end gap-2 mt-3 pt-2.5 border-t border-theme-border">
                  <button
                    type="button"
                    onClick={() => onEditRecord(rec.localId)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle hover:bg-theme-surface-hover text-xs sm:text-sm font-semibold text-theme-text-primary inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-theme-primary cursor-pointer"
                  >
                    <Edit3 size={15} />
                    <span>সম্পাদনা</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteRecord(rec.localId)}
                    aria-label={`${rec.data.nameBn || rec.data.nameEn} মুছে ফেলুন`}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-theme-danger-border bg-theme-danger-soft hover:opacity-90 text-xs sm:text-sm font-semibold text-theme-danger inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-theme-danger cursor-pointer"
                  >
                    <Trash2 size={15} />
                    <span>মুছুন</span>
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Compact Sticky Mobile/One-handed Copy Action Bar (<=15% height cap) */}
      {selectedRecords.length > 0 && (
        <div
          className="fixed bottom-16 lg:bottom-4 left-3 right-3 lg:left-auto lg:right-6 lg:w-auto z-30 bg-theme-surface border-2 border-theme-primary rounded-2xl p-2.5 shadow-lg flex items-center justify-between gap-3"
          role="region"
          aria-label="নির্বাচিতদের BNFE কপি বার"
        >
          <span className="text-xs sm:text-sm font-bold text-theme-text-primary pl-1 tabular-nums">
            নির্বাচিত: {selectedRecords.length} জন
          </span>
          <button
            type="button"
            onClick={() => void handleCopyForBnfe()}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-fg font-semibold text-sm inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-theme-primary cursor-pointer"
          >
            <Copy size={16} />
            <span>BNFE-এর জন্য কপি</span>
          </button>
        </div>
      )}

      {/* COPY JSON RESULT + FALLBACK TEXTAREA + MARK COPIED MODAL */}
      {copiedJsonModal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bnfe-copy-modal-title"
        >
          <div className="w-full max-w-xl max-h-[88vh] bg-theme-surface border border-theme-border rounded-2xl p-5 flex flex-col gap-3.5 shadow-xl overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="bnfe-copy-modal-title" className="text-base font-bold text-theme-text-primary">
                  {copiedJsonModal.clipboardOk
                    ? 'ক্লিপবোর্ডে JSON কপি হয়েছে'
                    : 'ম্যানুয়ালি নিচের JSON কপি করুন'}
                </h3>
                <p className="text-xs text-theme-text-secondary mt-0.5">
                  {copiedJsonModal.targetIds.length} জন শিক্ষার্থীর যেটুকু তথ্য রয়েছে তা প্রস্তুত করা হয়েছে। এখন BNFE পোর্টালে গিয়ে ইউজারস্ক্রিপ্টে পেস্ট করুন — বাকি তথ্য ফর্মে নিজে লিখে দিতে পারবেন।
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setCopiedJsonModal({
                    open: false,
                    jsonText: '',
                    targetIds: [],
                    clipboardOk: false,
                    partialWarnings: [],
                  })
                }
                aria-label="বন্ধ করুন"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-theme-border text-theme-text-secondary hover:bg-theme-surface-hover cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {copiedJsonModal.partialWarnings.length > 0 && (
              <details className="p-3 rounded-xl border border-theme-warning-border bg-theme-warning-soft text-xs space-y-2">
                <summary className="font-bold text-theme-warning cursor-pointer flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <AlertTriangle size={14} />
                    <span>
                      সতর্কতা: {copiedJsonModal.partialWarnings.length} জন শিক্ষার্থীর কিছু তথ্য ফাঁকা/অসমাপ্ত (ফর্মে গিয়ে নিজে পূরণ করতে পারবেন)
                    </span>
                  </span>
                  <span className="underline font-normal shrink-0">দেখুন</span>
                </summary>
                <div className="pt-1 space-y-2 max-h-36 overflow-y-auto">
                  {copiedJsonModal.partialWarnings.map((w) => (
                    <div key={w.localId} className="p-2 rounded-lg bg-theme-surface border border-theme-border space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-theme-text-primary">{w.name}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setCopiedJsonModal({
                              open: false,
                              jsonText: '',
                              targetIds: [],
                              clipboardOk: false,
                              partialWarnings: [],
                            });
                            onEditRecord(w.localId);
                          }}
                          className="text-theme-primary font-semibold underline cursor-pointer"
                        >
                          এখানে সম্পাদনা
                        </button>
                      </div>
                      <p className="text-[11px] text-theme-text-secondary">
                        বাকি ({w.missingCount}টি): {w.issues.join(' · ')}
                      </p>
                    </div>
                  ))}
                </div>
              </details>
            )}

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-theme-text-secondary">
                রিড-অনলি JSON প্রিভিউ (বিকল্প কপি):
              </span>
              <button
                type="button"
                onClick={handleSelectAllTextarea}
                className="min-h-[38px] px-3 py-1 rounded-lg border border-theme-border bg-theme-surface-subtle hover:bg-theme-surface-hover text-xs font-semibold text-theme-text-primary cursor-pointer"
              >
                সব নির্বাচন করুন (Select all)
              </button>
            </div>

            <textarea
              ref={copyTextareaRef}
              readOnly
              value={copiedJsonModal.jsonText}
              rows={8}
              aria-label="কপি করার জন্য JSON আউটপুট"
              className="w-full p-3 rounded-xl border border-theme-border bg-theme-surface-subtle text-xs font-mono text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary"
            />

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() =>
                  setCopiedJsonModal({
                    open: false,
                    jsonText: '',
                    targetIds: [],
                    clipboardOk: false,
                    partialWarnings: [],
                  })
                }
                className="flex-1 min-h-[44px] px-4 py-2 rounded-xl border border-theme-border bg-theme-surface text-theme-text-secondary font-medium text-sm hover:bg-theme-surface-hover cursor-pointer"
              >
                স্ট্যাটাস পরিবর্তন না করে বন্ধ করুন
              </button>
              <button
                type="button"
                onClick={handleMarkCopiedAndClose}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-fg font-semibold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check size={16} />
                <span>নির্বাচিতদের &apos;Copied&apos; চিহ্নিত করুন</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
