import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Upload,
  Crop,
  Trash2,
  Save,
  AlertTriangle,
  CheckCircle2,
  FileText,
} from 'lucide-react';
import {
  BNFE_FIELDS_META,
  BnfeExportRecord,
  BnfeFieldKey,
  BnfeLocalRecord,
  BnfePrepStatus,
  banglaToEnglishDigits,
  findDuplicateBrnNid,
  getDataUrlByteSize,
  normalizeToDdMmYyyy,
  validateBnfeRecord,
} from './bnfeTypesAndValidation';
import { PhotoCropperModal } from './PhotoCropperModal';

interface BnfeTraineeEditPanelProps {
  record: BnfeLocalRecord;
  allRecords: BnfeLocalRecord[];
  onSave: (updated: BnfeLocalRecord) => void;
  onCancel: () => void;
}

const DIGIT_CONVERT_FIELDS = new Set<BnfeFieldKey>([
  'brn',
  'nid',
  'mobile',
  'dateOfBirth',
  'startDate',
  'education',
]);

export const BnfeTraineeEditPanel: React.FC<BnfeTraineeEditPanelProps> = ({
  record,
  allRecords,
  onSave,
  onCancel,
}) => {
  const [draftData, setDraftData] = useState<BnfeExportRecord>(() => ({ ...record.data }));
  const [status, setStatus] = useState<BnfePrepStatus>(record.status);
  const [bnfeCandidateId, setBnfeCandidateId] = useState(record.bnfeCandidateId || '');
  const [batchLabel, setBatchLabel] = useState(record.batchLabel || '');

  const [cropSource, setCropSource] = useState<string>('');
  const [cropOpen, setCropOpen] = useState(false);
  const [rawPhotoSource, setRawPhotoSource] = useState<string>(record.data.photo || '');
  const [attachmentNote, setAttachmentNote] = useState<string>('');

  const filePhotoRef = useRef<HTMLInputElement | null>(null);
  const cameraPhotoRef = useRef<HTMLInputElement | null>(null);
  const attachmentRef = useRef<HTMLInputElement | null>(null);

  const validation = useMemo(() => validateBnfeRecord(draftData), [draftData]);

  const duplicateCheck = useMemo(() => {
    const simulated = allRecords.some((r) => r.localId === record.localId)
      ? allRecords.map((r) => (r.localId === record.localId ? { ...r, data: draftData } : r))
      : [...allRecords, { ...record, data: draftData }];
    const dup = findDuplicateBrnNid(simulated);
    return {
      dupBrn: dup.duplicateBrnIds.has(record.localId),
      dupNid: dup.duplicateNidIds.has(record.localId),
    };
  }, [allRecords, record, draftData]);

  const updateField = (key: BnfeFieldKey, rawVal: string) => {
    const val = DIGIT_CONVERT_FIELDS.has(key) ? banglaToEnglishDigits(rawVal) : rawVal;
    setDraftData((prev) => ({
      ...prev,
      [key]: key === 'studentType' ? (val === 'RPL' ? 'RPL' : 'REG') : val,
    }));
  };

  const handleBlurNormalize = (key: BnfeFieldKey) => {
    if (key === 'dateOfBirth' || key === 'startDate') {
      setDraftData((prev) => ({
        ...prev,
        [key]: normalizeToDdMmYyyy(prev[key]),
      }));
    } else if (key === 'brn' || key === 'nid') {
      setDraftData((prev) => ({
        ...prev,
        [key]: banglaToEnglishDigits(prev[key]).replace(/[^\d]/g, ''),
      }));
    } else if (key === 'mobile') {
      setDraftData((prev) => ({
        ...prev,
        mobile: banglaToEnglishDigits(prev.mobile).replace(/[^\d]/g, ''),
      }));
    }
  };

  const handlePhotoFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawPhotoSource(reader.result);
        setCropSource(reader.result);
        setCropOpen(true);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAttachmentSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    setAttachmentNote('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setAttachmentNote('সতর্কতা: ১ MB এর বেশি সংযুক্তি localStorage জায়গা দ্রুত পূর্ণ করতে পারে।');
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraftData((prev) => ({ ...prev, attachment: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedData: BnfeExportRecord = {
      ...draftData,
      dateOfBirth: normalizeToDdMmYyyy(draftData.dateOfBirth),
      startDate: normalizeToDdMmYyyy(draftData.startDate),
      brn: banglaToEnglishDigits(draftData.brn).replace(/[^\d]/g, ''),
      nid: banglaToEnglishDigits(draftData.nid).replace(/[^\d]/g, ''),
      mobile: banglaToEnglishDigits(draftData.mobile).replace(/[^\d]/g, ''),
      education: banglaToEnglishDigits(draftData.education).trim(),
    };
    onSave({
      ...record,
      status,
      bnfeCandidateId: bnfeCandidateId.trim(),
      batchLabel: batchLabel.trim(),
      updatedAt: Date.now(),
      data: cleanedData,
    });
  };

  const dropdownFields = BNFE_FIELDS_META.filter((f) => f.group === 'dropdown');
  const textFields = BNFE_FIELDS_META.filter((f) => f.group === 'text');
  const numberDateFields = BNFE_FIELDS_META.filter((f) => f.group === 'number_date');

  const photoBytes = getDataUrlByteSize(draftData.photo);
  const attachmentBytes = getDataUrlByteSize(draftData.attachment);

  const renderFieldInput = (meta: (typeof BNFE_FIELDS_META)[number]) => {
    const errorMsg = validation.fieldErrors[meta.key];
    const extraDupMsg =
      meta.key === 'brn' && duplicateCheck.dupBrn
        ? 'এই জন্ম নিবন্ধন নম্বর তালিকার অন্য শিক্ষার্থীর সাথে মিলে যাচ্ছে!'
        : meta.key === 'nid' && duplicateCheck.dupNid
          ? 'এই এনআইডি নম্বর তালিকার অন্য শিক্ষার্থীর সাথে মিলে যাচ্ছে!'
          : '';
    const errId = `err-${meta.key}`;
    const inputId = `field-${meta.key}`;
    const isMonospaceDigit =
      meta.key === 'brn' ||
      meta.key === 'nid' ||
      meta.key === 'mobile' ||
      meta.key === 'dateOfBirth' ||
      meta.key === 'startDate';

    return (
      <div key={meta.key} className="space-y-1">
        <label htmlFor={inputId} className="block text-xs sm:text-sm font-semibold text-theme-text-primary">
          {meta.labelBn}
          {meta.required && <span className="text-theme-danger ml-1">*</span>}
        </label>
        <input
          id={inputId}
          type={meta.key === 'email' ? 'email' : 'text'}
          inputMode={meta.key === 'brn' || meta.key === 'nid' || meta.key === 'mobile' ? 'numeric' : undefined}
          value={draftData[meta.key]}
          onChange={(e) => updateField(meta.key, e.target.value)}
          onBlur={() => handleBlurNormalize(meta.key)}
          placeholder={meta.placeholder}
          aria-invalid={Boolean(errorMsg)}
          aria-describedby={errorMsg ? errId : undefined}
          className={`w-full min-h-[44px] px-3 py-2 rounded-xl border bg-theme-surface-subtle text-sm text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary ${
            isMonospaceDigit ? 'tabular-nums' : ''
          } ${
            errorMsg ? 'border-theme-danger' : 'border-theme-border'
          }`}
        />
        {errorMsg && (
          <p id={errId} className="text-xs font-medium text-theme-danger">
            {errorMsg}
          </p>
        )}
        {!errorMsg && extraDupMsg && (
          <p className="text-xs font-medium text-theme-warning flex items-center gap-1">
            <AlertTriangle size={13} />
            <span>{extraDupMsg}</span>
          </p>
        )}
      </div>
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 pb-12" noValidate>
      {/* Top Bar */}
      <div className="bg-theme-surface border border-theme-border rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-theme-border bg-theme-surface-subtle hover:bg-theme-surface-hover text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary cursor-pointer"
            aria-label="তালিকায় ফিরে যান"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-theme-text-primary truncate">
              {draftData.nameBn || draftData.nameEn || 'নতুন শিক্ষার্থী সম্পাদনা'}
            </h2>
            <p className="text-xs text-theme-text-secondary">
              {validation.isValid
                ? 'সকল আবশ্যক ফিল্ড সঠিক রয়েছে'
                : `আবশ্যক বা ফরম্যাট বাকি: ${Object.keys(validation.fieldErrors).length}টি`}
            </p>
          </div>
        </div>

        <button
          type="submit"
          className="min-h-[44px] px-5 py-2 rounded-xl bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-fg font-semibold text-sm inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-theme-primary cursor-pointer"
        >
          <Save size={16} />
          <span>সংরক্ষণ করুন</span>
        </button>
      </div>

      {/* SECTION 1: PHOTO (<100KB JPEG) & ATTACHMENT */}
      <div className="bg-theme-surface border border-theme-border rounded-2xl p-4 sm:p-5 space-y-4">
        <h3 className="text-sm sm:text-base font-bold text-theme-text-primary border-b border-theme-border pb-2">
          ছবি ও সংযুক্তি (Photo & Attachment)
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Passport Photo */}
          <div className="space-y-3">
            <p className="text-xs sm:text-sm font-semibold text-theme-text-primary">
              পাসপোর্ট ছবি — JPEG (&lt; 100 KB) <span className="text-theme-danger">*</span>
            </p>
            <div className="flex items-start gap-4">
              <div className="w-24 h-28 rounded-xl border border-theme-border bg-theme-surface-subtle overflow-hidden flex items-center justify-center shrink-0">
                {draftData.photo ? (
                  <img
                    src={draftData.photo}
                    alt="প্রশিক্ষণার্থীর ছবি প্রিভিউ"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-xs text-theme-text-muted text-center px-2">ছবি নেই</span>
                )}
              </div>

              <div className="flex-1 space-y-2">
                <input
                  ref={filePhotoRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoFileSelected}
                  className="sr-only"
                  id="bnfe-photo-file"
                />
                <input
                  ref={cameraPhotoRef}
                  type="file"
                  accept="image/*"
                  capture="user"
                  onChange={handlePhotoFileSelected}
                  className="sr-only"
                  id="bnfe-photo-camera"
                />

                <div className="flex flex-wrap gap-2">
                  <label
                    htmlFor="bnfe-photo-file"
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-theme-primary-soft border border-theme-primary-border text-theme-primary-soft-fg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload size={15} />
                    <span>ছবি বাছাই</span>
                  </label>

                  <label
                    htmlFor="bnfe-photo-camera"
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle hover:bg-theme-surface-hover text-theme-text-primary text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera size={15} />
                    <span>ছবি তুলুন</span>
                  </label>
                </div>

                <div className="flex flex-wrap gap-2">
                  {rawPhotoSource && (
                    <button
                      type="button"
                      onClick={() => {
                        setCropSource(rawPhotoSource);
                        setCropOpen(true);
                      }}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-theme-border bg-theme-surface-subtle hover:bg-theme-surface-hover text-xs font-semibold text-theme-text-primary inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Crop size={14} />
                      <span>পুনরায় ক্রপ করুন</span>
                    </button>
                  )}

                  {record.sourcePhotoUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setRawPhotoSource(record.sourcePhotoUrl || '');
                        setCropSource(record.sourcePhotoUrl || '');
                        setCropOpen(true);
                      }}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-theme-border bg-theme-surface-subtle hover:bg-theme-surface-hover text-xs font-semibold text-theme-primary inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Crop size={14} />
                      <span>অ্যাপের ছবি থেকে ক্রপ</span>
                    </button>
                  )}

                  {draftData.photo && (
                    <button
                      type="button"
                      onClick={() => updateField('photo', '')}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-theme-danger-border bg-theme-danger-soft text-xs font-semibold text-theme-danger inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 size={14} />
                      <span>মুছুন</span>
                    </button>
                  )}
                </div>

                {draftData.photo ? (
                  <p className="text-xs font-semibold text-theme-success inline-flex items-center gap-1 tabular-nums">
                    <CheckCircle2 size={14} />
                    <span>JPEG প্রস্তুত ({Math.max(1, Math.round(photoBytes / 1024))} KB)</span>
                  </p>
                ) : null}

                {validation.fieldErrors.photo && (
                  <p className="text-xs font-medium text-theme-danger">
                    {validation.fieldErrors.photo}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Optional Attachment */}
          <div className="space-y-3">
            <p className="text-xs sm:text-sm font-semibold text-theme-text-primary">
              সংযুক্তি ডকুমেন্ট (attachment — ঐচ্ছিক)
            </p>
            <input
              ref={attachmentRef}
              type="file"
              onChange={handleAttachmentSelected}
              className="sr-only"
              id="bnfe-attachment-file"
            />
            <div className="p-3.5 rounded-xl border border-dashed border-theme-border-strong bg-theme-surface-subtle space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="bnfe-attachment-file"
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-theme-border bg-theme-surface hover:bg-theme-surface-hover text-xs sm:text-sm font-semibold text-theme-text-primary inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileText size={15} />
                  <span>{draftData.attachment ? 'সংযুক্তি পরিবর্তন করুন' : 'সংযুক্তি আপলোড করুন'}</span>
                </label>

                {draftData.attachment && (
                  <button
                    type="button"
                    onClick={() => updateField('attachment', '')}
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-theme-danger-border bg-theme-danger-soft text-xs font-semibold text-theme-danger inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 size={14} />
                    <span>সরান</span>
                  </button>
                )}
              </div>

              <p className="text-xs text-theme-text-secondary tabular-nums">
                {draftData.attachment
                  ? `সংযুক্তি যুক্ত হয়েছে (${Math.max(1, Math.round(attachmentBytes / 1024))} KB Data URL)`
                  : 'যদি জন্ম নিবন্ধন বা কোনো কাগজ BNFE ফর্মে সংযুক্ত করতে চান তবে নির্বাচন করুন।'}
              </p>
              {attachmentNote && (
                <p className="text-xs font-medium text-theme-warning">{attachmentNote}</p>
              )}
              {validation.fieldErrors.attachment && (
                <p className="text-xs font-medium text-theme-danger">
                  {validation.fieldErrors.attachment}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: BNFE DROPDOWNS (EXACT TEXT) */}
      <div className="bg-theme-surface border border-theme-border rounded-2xl p-4 sm:p-5 space-y-4">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-theme-text-primary">
            BNFE ড্রপডাউন তথ্য (ড্রপডাউনের হুবহু টেক্সট লিখুন)
          </h3>
          <p className="text-xs text-theme-text-secondary">
            ইউজারস্ক্রিপ্ট এই টেক্সট মিলিয়ে BNFE ফর্মের ড্রপডাউন অপশন স্বয়ংক্রিয়ভাবে নির্বাচন করবে
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {dropdownFields.map(renderFieldInput)}

          <div className="space-y-1">
            <label htmlFor="field-studentType" className="block text-xs sm:text-sm font-semibold text-theme-text-primary">
              শিক্ষার্থীর ধরন (studentType)
            </label>
            <select
              id="field-studentType"
              value={draftData.studentType}
              onChange={(e) => updateField('studentType', e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle text-sm text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary"
            >
              <option value="REG">REG (নিয়মিত)</option>
              <option value="RPL">RPL</option>
            </select>
          </div>
        </div>
      </div>

      {/* SECTION 3: PERSONAL & PARENT NAMES + ADDRESS */}
      <div className="bg-theme-surface border border-theme-border rounded-2xl p-4 sm:p-5 space-y-4">
        <h3 className="text-sm sm:text-base font-bold text-theme-text-primary border-b border-theme-border pb-2">
          ব্যক্তিগত ও অভিভাবকের তথ্য
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {textFields.map(renderFieldInput)}
        </div>
      </div>

      {/* SECTION 4: NUMBERS & DATES */}
      <div className="bg-theme-surface border border-theme-border rounded-2xl p-4 sm:p-5 space-y-4">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-theme-text-primary">
            সংখ্যা ও তারিখ (বাংলা সংখ্যা লিখলেও স্বয়ংক্রিয়ভাবে ইংরেজিতে রূপান্তর হবে)
          </h3>
          <p className="text-xs text-theme-text-secondary">
            তারিখের ফরম্যাট: dd-mm-yyyy (যেমন 15-03-2008), BRN সঠিক ১৭ ডিজিট, মোবাইল 01[3-9]xxxxxxxx
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {numberDateFields.map(renderFieldInput)}
        </div>
      </div>

      {/* SECTION 5: LOCAL TRACKING (NOT SENT IN BNFE JSON) */}
      <div className="bg-theme-surface border border-theme-border rounded-2xl p-4 sm:p-5 space-y-4">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-theme-text-primary">
            লোকাল ট্র্যাকিং তথ্য (শুধুমাত্র এই অ্যাপের ব্রাউজারে সংরক্ষিত থাকবে)
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label htmlFor="local-batch" className="block text-xs sm:text-sm font-semibold text-theme-text-primary">
              ব্যাচ লেবেল (ফিল্টারের জন্য)
            </label>
            <input
              id="local-batch"
              type="text"
              value={batchLabel}
              onChange={(e) => setBatchLabel(e.target.value)}
              placeholder="যেমন: Batch-01"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle text-sm text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="local-status" className="block text-xs sm:text-sm font-semibold text-theme-text-primary">
              নিবন্ধন অবস্থা
            </label>
            <select
              id="local-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as BnfePrepStatus)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle text-sm text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary"
            >
              <option value="Pending">Pending (অপেক্ষমাণ)</option>
              <option value="Copied">Copied (কপি করা হয়েছে)</option>
              <option value="Registered">Registered (নিবন্ধিত)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="local-candidate-id" className="block text-xs sm:text-sm font-semibold text-theme-text-primary">
              BNFE Candidate ID (ঐচ্ছিক)
            </label>
            <input
              id="local-candidate-id"
              type="text"
              value={bnfeCandidateId}
              onChange={(e) => setBnfeCandidateId(e.target.value)}
              placeholder="BNFE সাইটে Save করার পর আইডি লিখুন"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle text-sm text-theme-text-primary tabular-nums focus-visible:outline-2 focus-visible:outline-theme-primary"
            />
          </div>
        </div>
      </div>

      {/* Bottom Save & Cancel */}
      <div className="flex flex-col sm:flex-row justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[46px] px-6 py-2.5 rounded-xl border border-theme-border bg-theme-surface text-theme-text-secondary hover:bg-theme-surface-hover font-semibold text-sm cursor-pointer"
        >
          বাতিল করুন
        </button>
        <button
          type="submit"
          className="min-h-[46px] px-6 py-2.5 rounded-xl bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-fg font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Save size={17} />
          <span>পরিবর্তন সংরক্ষণ করুন</span>
        </button>
      </div>

      <PhotoCropperModal
        isOpen={cropOpen}
        imageSource={cropSource}
        onCancel={() => setCropOpen(false)}
        onConfirm={(jpegDataUrl) => {
          setDraftData((prev) => ({ ...prev, photo: jpegDataUrl }));
          setCropOpen(false);
        }}
      />
    </form>
  );
};
