import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  FileSpreadsheet,
  Upload,
  Users,
  Code,
  Plus,
  Check,
  AlertCircle,
  ArrowRight,
  SlidersHorizontal,
  RefreshCw,
} from 'lucide-react';
import { dataService } from '../../lib/dataService';
import type { Batch, Institute, Trade, Trainee } from '../../types';
import {
  BNFE_MAPPABLE_FIELDS,
  BnfeDefaultDropdowns,
  BnfeExportRecord,
  BnfeFieldKey,
  BnfeLocalRecord,
  banglaToEnglishDigits,
  createEmptyBnfeExportRecord,
  generateLocalId,
  getDataUrlByteSize,
  loadColumnMapping,
  loadDefaultDropdowns,
  normalizeBnfeFieldValue,
  normalizeDigitsOnly,
  normalizeMobileNumber,
  normalizeToDdMmYyyy,
  saveColumnMapping,
  saveDefaultDropdowns,
} from './bnfeTypesAndValidation';

type ImportSourceTab = 'app' | 'spreadsheet' | 'json';

interface BnfeImportPanelProps {
  existingRecords: BnfeLocalRecord[];
  preselectedTraineeIds?: string[];
  onImportRecords: (newRecords: BnfeLocalRecord[]) => void;
  onCreateManual: () => void;
}

const COLUMN_GUESS_HINTS: Partial<Record<BnfeFieldKey, string[]>> = {
  program: ['program', 'প্রোগ্রাম'],
  instituteType: ['institutetype', 'institute type', 'প্রতিষ্ঠানের ধরন'],
  institution: ['institution', 'institute', 'institutename', 'প্রতিষ্ঠান'],
  trade: ['trade', 'tradename', 'ট্রেড'],
  gender: ['gender', 'sex', 'লিঙ্গ'],
  upazila: ['upazila', 'thana', 'উপজেলা'],
  nameBn: ['namebn', 'name bn', 'বাংলা নাম', 'শিক্ষার্থীর নাম বাংলা'],
  nameEn: ['nameen', 'name en', 'english name', 'নাম (ইংরেজি)', 'trainee name'],
  fatherNameEn: ['fathernameen', 'father name en', 'fatheren', 'পিতার নাম ইংরেজি'],
  fatherNameBn: ['fathernamebn', 'father name bn', 'fatherbn', 'পিতার নাম বাংলা', 'পিতার নাম'],
  motherNameEn: ['mothernameen', 'mother name en', 'motheren', 'মাতার নাম ইংরেজি'],
  motherNameBn: ['mothernamebn', 'mother name bn', 'motherbn', 'মাতার নাম বাংলা', 'মাতার নাম'],
  address: ['address', 'presentaddress', 'ঠিকানা'],
  email: ['email', 'e-mail', 'ইমেইল'],
  dateOfBirth: ['dateofbirth', 'dob', 'birthdate', 'জন্ম তারিখ'],
  brn: ['brn', 'birthreg', 'birthregistration', 'জন্ম নিবন্ধন'],
  nid: ['nid', 'nationalid', 'এনআইডি', 'জাতীয় পরিচয়পত্র'],
  mobile: ['mobile', 'mobilenumber', 'phone', 'মোবাইল'],
  startDate: ['startdate', 'trainingstartdate', 'শুরুর তারিখ'],
  education: ['education', 'lastclass', 'class', 'শিক্ষাগত যোগ্যতা'],
  studentType: ['studenttype', 'student type', 'ধরন'],
};

function guessColumnForField(fieldKey: BnfeFieldKey, headers: string[]): string {
  const hints = COLUMN_GUESS_HINTS[fieldKey] || [fieldKey.toLowerCase()];
  for (const h of headers) {
    const normalized = h.trim().toLowerCase().replace(/[_\s-]+/g, '');
    if (normalized === fieldKey.toLowerCase()) return h;
    if (
      hints.some((hint) => {
        const cleanHint = hint.toLowerCase().replace(/[_\s-]+/g, '');
        return normalized === cleanHint || normalized.includes(cleanHint);
      })
    ) {
      return h;
    }
  }
  return '';
}

function formatTraineeGenderForBnfe(
  gender: Trainee['gender'] | string | undefined,
  defaults: BnfeDefaultDropdowns
): string {
  const g = String(gender || '').trim().toLowerCase();
  if (g === 'female' || g === 'নারী' || g === 'মহিলা' || g === 'f') {
    return defaults.femaleLabel.trim() || 'Female';
  }
  if (g === 'other' || g === 'অন্যান্য') {
    return defaults.otherGenderLabel.trim() || 'Other';
  }
  return defaults.maleLabel.trim() || 'Male';
}

export const BnfeImportPanel: React.FC<BnfeImportPanelProps> = ({
  existingRecords,
  preselectedTraineeIds,
  onImportRecords,
  onCreateManual,
}) => {
  const [sourceTab, setSourceTab] = useState<ImportSourceTab>('app');
  const [defaults, setDefaults] = useState<BnfeDefaultDropdowns>(() => loadDefaultDropdowns());

  // App Trainees state
  const [loadingAppData, setLoadingAppData] = useState(false);
  const [appTrainees, setAppTrainees] = useState<Trainee[]>([]);
  const [appInstitutes, setAppInstitutes] = useState<Institute[]>([]);
  const [appTrades, setAppTrades] = useState<Trade[]>([]);
  const [appBatches, setAppBatches] = useState<Batch[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [appSearch, setAppSearch] = useState('');
  const [selectedAppIds, setSelectedAppIds] = useState<Set<string>>(
    () => new Set(preselectedTraineeIds || [])
  );
  const [appLoadError, setAppLoadError] = useState('');

  // Spreadsheet import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState('');
  const [sheetHeaders, setSheetHeaders] = useState<string[]>([]);
  const [sheetRows, setSheetRows] = useState<Record<string, unknown>[]>([]);
  const [columnMapping, setColumnMapping] = useState<Partial<Record<BnfeFieldKey, string>>>(() =>
    loadColumnMapping()
  );
  const [sheetBatchLabel, setSheetBatchLabel] = useState('');
  const [sheetError, setSheetError] = useState('');

  // JSON paste state
  const [jsonText, setJsonText] = useState('');
  const [jsonBatchLabel, setJsonBatchLabel] = useState('');
  const [jsonError, setJsonError] = useState('');

  const updateDefaults = (patch: Partial<BnfeDefaultDropdowns>) => {
    setDefaults((prev) => {
      const next = { ...prev, ...patch };
      saveDefaultDropdowns(next);
      return next;
    });
  };

  const fetchAppEntities = async () => {
    setLoadingAppData(true);
    setAppLoadError('');
    try {
      const [traineesList, instList, tradeList, batchList] = await Promise.all([
        dataService.getItems<Trainee>('trainees'),
        dataService.getItems<Institute>('institutes'),
        dataService.getItems<Trade>('trades'),
        dataService.getItems<Batch>('batches'),
      ]);
      setAppTrainees(traineesList.filter((t) => !t.isArchived));
      setAppInstitutes(instList);
      setAppTrades(tradeList);
      setAppBatches(batchList);
    } catch {
      setAppLoadError('অ্যাপের প্রশিক্ষণার্থী তালিকা লোড করা যায়নি।');
    } finally {
      setLoadingAppData(false);
    }
  };

  useEffect(() => {
    void fetchAppEntities();
  }, []);

  useEffect(() => {
    if (preselectedTraineeIds && preselectedTraineeIds.length > 0) {
      setSelectedAppIds(new Set(preselectedTraineeIds));
      setSourceTab('app');
    }
  }, [preselectedTraineeIds]);

  const instituteMap = useMemo(() => {
    const map = new Map<string, Institute>();
    appInstitutes.forEach((i) => map.set(i.id, i));
    return map;
  }, [appInstitutes]);

  const tradeMap = useMemo(() => {
    const map = new Map<string, Trade>();
    appTrades.forEach((t) => map.set(t.id, t));
    return map;
  }, [appTrades]);

  const batchMap = useMemo(() => {
    const map = new Map<string, Batch>();
    appBatches.forEach((b) => map.set(b.id, b));
    return map;
  }, [appBatches]);

  const alreadyImportedIds = useMemo(() => {
    const set = new Set<string>();
    existingRecords.forEach((r) => {
      if (r.sourceTraineeId) set.add(r.sourceTraineeId);
    });
    return set;
  }, [existingRecords]);

  const filteredAppTrainees = useMemo(() => {
    const q = appSearch.trim().toLowerCase();
    return appTrainees.filter((t) => {
      if (selectedBatchId && t.batchId !== selectedBatchId) return false;
      if (!q) return true;
      return (
        (t.nameBn || '').toLowerCase().includes(q) ||
        (t.nameEn || '').toLowerCase().includes(q) ||
        (t.nidOrBirthRegistration || '').toLowerCase().includes(q) ||
        (t.mobileNumber || '').toLowerCase().includes(q) ||
        (t.traineeId || '').toLowerCase().includes(q)
      );
    });
  }, [appTrainees, selectedBatchId, appSearch]);

  const handleToggleAppTrainee = (id: string) => {
    setSelectedAppIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleAllFilteredApp = () => {
    const visibleIds = filteredAppTrainees.map((t) => t.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedAppIds.has(id));
    setSelectedAppIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        visibleIds.forEach((id) => next.delete(id));
      } else {
        visibleIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const handleImportFromApp = () => {
    const chosen = appTrainees.filter((t) => selectedAppIds.has(t.id));
    if (chosen.length === 0) return;

    const built: BnfeLocalRecord[] = chosen.map((t) => {
      const inst = instituteMap.get(t.instituteId);
      const trade = tradeMap.get(t.tradeId);
      const batch = batchMap.get(t.batchId);

      const docDigits = normalizeDigitsOnly(t.nidOrBirthRegistration);
      const brn = docDigits.length === 17 ? docDigits : '';
      const nid =
        docDigits.length === 10 || docDigits.length === 13 ? docDigits : '';

      const rawPhoto = String(t.photoUrl || '').trim();
      const validInlineJpeg =
        /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/i.test(rawPhoto) &&
        getDataUrlByteSize(rawPhoto) <= 100 * 1024
          ? rawPhoto
          : '';

      const batchStart =
        normalizeToDdMmYyyy(t.trainingStartDate || batch?.startDate) ||
        normalizeToDdMmYyyy(defaults.startDate);

      const data: BnfeExportRecord = {
        program: defaults.program.trim(),
        instituteType: defaults.instituteType.trim(),
        institution: defaults.institution.trim() || inst?.name || '',
        trade: defaults.trade.trim() || trade?.nameEn || trade?.name || '',
        gender: formatTraineeGenderForBnfe(t.gender, defaults),
        upazila: defaults.upazila.trim(),
        nameBn: (t.nameBn || '').trim(),
        nameEn: (t.nameEn || '').trim(),
        fatherNameEn: (t.fatherNameEn || '').trim(),
        fatherNameBn: (t.fatherNameBn || '').trim(),
        motherNameEn: (t.motherNameEn || '').trim(),
        motherNameBn: (t.motherNameBn || '').trim(),
        address: (t.presentAddressEn || t.presentAddress || t.addressEn || t.address || '').trim(),
        email: '',
        dateOfBirth: normalizeToDdMmYyyy(t.dateOfBirth),
        brn,
        nid,
        mobile: normalizeMobileNumber(t.mobileNumber),
        startDate: batchStart,
        education: banglaToEnglishDigits(t.lastClassCompleted || '').trim(),
        studentType: defaults.studentType === 'RPL' ? 'RPL' : 'REG',
        photo: validInlineJpeg,
        attachment: '',
      };

      return {
        localId: generateLocalId(),
        status: 'Pending',
        batchLabel: batch ? `${batch.name}${batch.batchCode ? ` (${batch.batchCode})` : ''}` : '',
        sourceTraineeId: t.id,
        sourcePhotoUrl: rawPhoto || undefined,
        updatedAt: Date.now(),
        data,
      };
    });

    onImportRecords(built);
    setSelectedAppIds(new Set());
  };

  // Spreadsheet upload handler
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setSheetError('');
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) {
        setSheetError('ফাইলে কোনো ওয়ার্কশিট পাওয়া যায়নি।');
        return;
      }
      const ws = workbook.Sheets[firstSheet];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
        defval: '',
        raw: true,
      });

      if (!rows.length) {
        setSheetError('ফাইলটি খালি বা বৈধ ডেটা পাওয়া যায়নি।');
        return;
      }

      const headersSet = new Set<string>();
      rows.forEach((row) => {
        Object.keys(row).forEach((k) => headersSet.add(k));
      });
      const headers = Array.from(headersSet);

      const saved = loadColumnMapping();
      const mergedMapping: Partial<Record<BnfeFieldKey, string>> = {};
      BNFE_MAPPABLE_FIELDS.forEach((f) => {
        const prevChoice = saved[f.key];
        if (prevChoice && headers.includes(prevChoice)) {
          mergedMapping[f.key] = prevChoice;
        } else {
          const guessed = guessColumnForField(f.key, headers);
          if (guessed) mergedMapping[f.key] = guessed;
        }
      });

      setFileName(file.name);
      setSheetHeaders(headers);
      setSheetRows(rows);
      setColumnMapping(mergedMapping);
      saveColumnMapping(mergedMapping);
    } catch {
      setSheetError('Excel বা CSV ফাইলটি পড়া যায়নি। সঠিক .xlsx বা .csv ফাইল নির্বাচন করুন।');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleMappingChange = (fieldKey: BnfeFieldKey, headerName: string) => {
    setColumnMapping((prev) => {
      const next = { ...prev, [fieldKey]: headerName };
      saveColumnMapping(next);
      return next;
    });
  };

  const handleImportFromSpreadsheet = () => {
    if (!sheetRows.length) return;
    const built: BnfeLocalRecord[] = sheetRows.map((row) => {
      const data = createEmptyBnfeExportRecord(defaults);

      BNFE_MAPPABLE_FIELDS.forEach((f) => {
        const mappedHeader = columnMapping[f.key];
        if (mappedHeader && row[mappedHeader] !== undefined && row[mappedHeader] !== '') {
          const normalized = normalizeBnfeFieldValue(f.key, row[mappedHeader]);
          if (f.key === 'studentType') {
            data.studentType = normalized === 'RPL' ? 'RPL' : 'REG';
          } else {
            data[f.key] = normalized;
          }
        }
      });

      if (!data.program && defaults.program) data.program = defaults.program.trim();
      if (!data.instituteType && defaults.instituteType) data.instituteType = defaults.instituteType.trim();
      if (!data.institution && defaults.institution) data.institution = defaults.institution.trim();
      if (!data.trade && defaults.trade) data.trade = defaults.trade.trim();
      if (!data.upazila && defaults.upazila) data.upazila = defaults.upazila.trim();
      if (!data.startDate && defaults.startDate) {
        data.startDate = normalizeToDdMmYyyy(defaults.startDate);
      }

      return {
        localId: generateLocalId(),
        status: 'Pending',
        batchLabel: sheetBatchLabel.trim() || fileName.replace(/\.(xlsx|xls|csv)$/i, ''),
        updatedAt: Date.now(),
        data,
      };
    });

    onImportRecords(built);
    setSheetRows([]);
    setSheetHeaders([]);
    setFileName('');
  };

  const handleImportFromJson = () => {
    setJsonError('');
    const raw = jsonText.trim();
    if (!raw) {
      setJsonError('অনুগ্রহ করে JSON পেস্ট করুন।');
      return;
    }

    try {
      const parsed = JSON.parse(raw);
      const list: unknown[] = Array.isArray(parsed) ? parsed : [parsed];
      if (!list.length) {
        setJsonError('JSON অ্যারে খালি রয়েছে।');
        return;
      }

      const built: BnfeLocalRecord[] = list.map((item) => {
        const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        const data = createEmptyBnfeExportRecord(defaults);

        (Object.keys(data) as BnfeFieldKey[]).forEach((key) => {
          if (obj[key] !== undefined && obj[key] !== null) {
            const val = String(obj[key]);
            if (key === 'photo' || key === 'attachment') {
              data[key] = val.trim();
            } else if (key === 'studentType') {
              data.studentType = val.toUpperCase() === 'RPL' ? 'RPL' : 'REG';
            } else {
              data[key] = normalizeBnfeFieldValue(key, val);
            }
          }
        });

        return {
          localId: generateLocalId(),
          status: 'Pending',
          batchLabel: jsonBatchLabel.trim(),
          updatedAt: Date.now(),
          data,
        };
      });

      onImportRecords(built);
      setJsonText('');
    } catch {
      setJsonError('সঠিক JSON ফরম্যাট নয়। অনুগ্রহ করে কপি করা JSON অ্যারে বা অবজেক্ট পেস্ট করুন।');
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Action Strip + Source Switcher */}
      <div className="bg-theme-surface border border-theme-border rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-theme-text-primary">
              প্রশিক্ষণার্থী তথ্য যুক্ত করুন (Import & Add)
            </h2>
            <p className="text-xs sm:text-sm text-theme-text-secondary">
              অ্যাপের বর্তমান প্রশিক্ষণার্থী, Excel/CSV ফাইল, JSON অথবা ম্যানুয়াল ফর্ম থেকে যুক্ত করুন
            </p>
          </div>

          <button
            type="button"
            onClick={onCreateManual}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-fg font-semibold text-sm inline-flex items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-theme-primary cursor-pointer shrink-0"
          >
            <Plus size={18} />
            <span>নতুন প্রশিক্ষণার্থী যোগ করুন</span>
          </button>
        </div>

        {/* Source Selector */}
        <div
          role="tablist"
          aria-label="ইমপোর্টের উৎস নির্বাচন করুন"
          className="grid grid-cols-1 sm:grid-cols-3 gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={sourceTab === 'app'}
            onClick={() => setSourceTab('app')}
            className={`min-h-[46px] px-4 py-2.5 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition focus-visible:outline-2 focus-visible:outline-theme-primary cursor-pointer ${
              sourceTab === 'app'
                ? 'bg-theme-primary-soft border-theme-primary text-theme-primary-soft-fg'
                : 'bg-theme-surface-subtle border-theme-border text-theme-text-secondary hover:bg-theme-surface-hover hover:text-theme-text-primary'
            }`}
          >
            <Users size={17} />
            <span>অ্যাপের প্রশিক্ষণার্থী</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={sourceTab === 'spreadsheet'}
            onClick={() => setSourceTab('spreadsheet')}
            className={`min-h-[46px] px-4 py-2.5 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition focus-visible:outline-2 focus-visible:outline-theme-primary cursor-pointer ${
              sourceTab === 'spreadsheet'
                ? 'bg-theme-primary-soft border-theme-primary text-theme-primary-soft-fg'
                : 'bg-theme-surface-subtle border-theme-border text-theme-text-secondary hover:bg-theme-surface-hover hover:text-theme-text-primary'
            }`}
          >
            <FileSpreadsheet size={17} />
            <span>Excel / CSV (.xlsx)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={sourceTab === 'json'}
            onClick={() => setSourceTab('json')}
            className={`min-h-[46px] px-4 py-2.5 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition focus-visible:outline-2 focus-visible:outline-theme-primary cursor-pointer ${
              sourceTab === 'json'
                ? 'bg-theme-primary-soft border-theme-primary text-theme-primary-soft-fg'
                : 'bg-theme-surface-subtle border-theme-border text-theme-text-secondary hover:bg-theme-surface-hover hover:text-theme-text-primary'
            }`}
          >
            <Code size={17} />
            <span>JSON পেস্ট</span>
          </button>
        </div>
      </div>

      {/* Default BNFE Dropdown Option Values (Saved locally) */}
      <details className="bg-theme-surface border border-theme-border rounded-2xl p-4">
        <summary className="flex items-center justify-between gap-2 cursor-pointer text-sm font-bold text-theme-text-primary min-h-[36px] focus-visible:outline-2 focus-visible:outline-theme-primary rounded-lg">
          <span className="inline-flex items-center gap-2">
            <SlidersHorizontal size={16} className="text-theme-primary" />
            <span>ডিফল্ট BNFE ড্রপডাউন মান (স্বয়ংক্রিয়ভাবে পূরণের জন্য — localStorage-এ সংরক্ষিত)</span>
          </span>
          <span className="text-xs font-normal text-theme-text-secondary">বিস্তারিত দেখুন</span>
        </summary>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-4 mt-3 border-t border-theme-border">
          <div>
            <label htmlFor="def-program" className="block text-xs font-semibold text-theme-text-secondary mb-1">
              প্রোগ্রাম (program)
            </label>
            <input
              id="def-program"
              type="text"
              value={defaults.program}
              onChange={(e) => updateDefaults({ program: e.target.value })}
              placeholder="BNFE ড্রপডাউন অপশনের হুবহু টেক্সট"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle text-sm text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary"
            />
          </div>
          <div>
            <label htmlFor="def-inst-type" className="block text-xs font-semibold text-theme-text-secondary mb-1">
              প্রতিষ্ঠানের ধরন (instituteType)
            </label>
            <input
              id="def-inst-type"
              type="text"
              value={defaults.instituteType}
              onChange={(e) => updateDefaults({ instituteType: e.target.value })}
              placeholder="যেমন: Private / Govt / NGO"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle text-sm text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary"
            />
          </div>
          <div>
            <label htmlFor="def-upazila" className="block text-xs font-semibold text-theme-text-secondary mb-1">
              উপজেলা (upazila)
            </label>
            <input
              id="def-upazila"
              type="text"
              value={defaults.upazila}
              onChange={(e) => updateDefaults({ upazila: e.target.value })}
              placeholder="BNFE ড্রপডাউন অপশনের হুবহু টেক্সট"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle text-sm text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary"
            />
          </div>
          <div>
            <label htmlFor="def-inst" className="block text-xs font-semibold text-theme-text-secondary mb-1">
              প্রতিষ্ঠান ওভাররাইড (institution - ঐচ্ছিক)
            </label>
            <input
              id="def-inst"
              type="text"
              value={defaults.institution}
              onChange={(e) => updateDefaults({ institution: e.target.value })}
              placeholder="ফাঁকা রাখলে অ্যাপের প্রতিষ্ঠান নেবে"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle text-sm text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary"
            />
          </div>
          <div>
            <label htmlFor="def-trade" className="block text-xs font-semibold text-theme-text-secondary mb-1">
              ট্রেড ওভাররাইড (trade - ঐচ্ছিক)
            </label>
            <input
              id="def-trade"
              type="text"
              value={defaults.trade}
              onChange={(e) => updateDefaults({ trade: e.target.value })}
              placeholder="ফাঁকা রাখলে অ্যাপের ট্রেড নেবে"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle text-sm text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="def-start-date" className="block text-xs font-semibold text-theme-text-secondary mb-1">
                শুরুর তারিখ (dd-mm-yyyy)
              </label>
              <input
                id="def-start-date"
                type="text"
                value={defaults.startDate}
                onChange={(e) => updateDefaults({ startDate: banglaToEnglishDigits(e.target.value) })}
                placeholder="01-02-2026"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle text-sm text-theme-text-primary tabular-nums focus-visible:outline-2 focus-visible:outline-theme-primary"
              />
            </div>
            <div>
              <label htmlFor="def-student-type" className="block text-xs font-semibold text-theme-text-secondary mb-1">
                শিক্ষার্থীর ধরন
              </label>
              <select
                id="def-student-type"
                value={defaults.studentType}
                onChange={(e) => updateDefaults({ studentType: e.target.value === 'RPL' ? 'RPL' : 'REG' })}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle text-sm text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary"
              >
                <option value="REG">REG</option>
                <option value="RPL">RPL</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:col-span-2 lg:col-span-3">
            <div>
              <label htmlFor="def-male" className="block text-xs font-semibold text-theme-text-secondary mb-1">
                BNFE Gender (পুরুষ অপশন টেক্সট)
              </label>
              <input
                id="def-male"
                type="text"
                value={defaults.maleLabel}
                onChange={(e) => updateDefaults({ maleLabel: e.target.value })}
                placeholder="Male"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle text-sm text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary"
              />
            </div>
            <div>
              <label htmlFor="def-female" className="block text-xs font-semibold text-theme-text-secondary mb-1">
                BNFE Gender (নারী অপশন টেক্সট)
              </label>
              <input
                id="def-female"
                type="text"
                value={defaults.femaleLabel}
                onChange={(e) => updateDefaults({ femaleLabel: e.target.value })}
                placeholder="Female"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle text-sm text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary"
              />
            </div>
          </div>
        </div>
      </details>

      {/* TAB 1: FROM APP TRAINEES */}
      {sourceTab === 'app' && (
        <div className="bg-theme-surface border border-theme-border rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5">
              <label htmlFor="app-batch-filter" className="block text-xs font-semibold text-theme-text-secondary mb-1">
                ব্যাচ নির্বাচন করুন
              </label>
              <select
                id="app-batch-filter"
                value={selectedBatchId}
                onChange={(e) => setSelectedBatchId(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle text-sm text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary"
              >
                <option value="">সকল ব্যাচ ({appTrainees.length} জন)</option>
                {appBatches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} {b.batchCode ? `(${b.batchCode})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-5">
              <label htmlFor="app-trainee-search" className="block text-xs font-semibold text-theme-text-secondary mb-1">
                প্রশিক্ষণার্থী খুঁজুন
              </label>
              <input
                id="app-trainee-search"
                type="search"
                value={appSearch}
                onChange={(e) => setAppSearch(e.target.value)}
                placeholder="নাম, আইডি, জন্ম নিবন্ধন বা মোবাইল..."
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle text-sm text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary"
              />
            </div>

            <div className="md:col-span-2 flex items-end">
              <button
                type="button"
                onClick={() => void fetchAppEntities()}
                disabled={loadingAppData}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle hover:bg-theme-surface-hover text-sm font-medium text-theme-text-primary inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw size={15} className={loadingAppData ? 'animate-spin' : ''} />
                <span>রিফ্রেশ</span>
              </button>
            </div>
          </div>

          {appLoadError && (
            <div className="p-3 rounded-xl bg-theme-danger-soft border border-theme-danger-border text-theme-danger text-sm flex items-center gap-2">
              <AlertCircle size={16} />
              <span>{appLoadError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 py-2 border-y border-theme-border">
            <button
              type="button"
              onClick={handleToggleAllFilteredApp}
              className="min-h-[44px] px-3 py-1.5 rounded-xl border border-theme-border bg-theme-surface-subtle hover:bg-theme-surface-hover text-xs sm:text-sm font-semibold text-theme-text-primary cursor-pointer"
            >
              {filteredAppTrainees.length > 0 &&
              filteredAppTrainees.every((t) => selectedAppIds.has(t.id))
                ? 'দৃশ্যমান সব বাতিল করুন'
                : `দৃশ্যমান সব নির্বাচন করুন (${filteredAppTrainees.length})`}
            </button>

            <button
              type="button"
              disabled={selectedAppIds.size === 0}
              onClick={handleImportFromApp}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-fg font-semibold text-sm inline-flex items-center gap-2 disabled:opacity-45 cursor-pointer"
            >
              <span>নির্বাচিত ({selectedAppIds.size}) জন BNFE তালিকায় আনুন</span>
              <ArrowRight size={16} />
            </button>
          </div>

          {loadingAppData ? (
            <p className="text-sm text-theme-text-secondary py-6 text-center">
              প্রশিক্ষণার্থীদের তথ্য লোড হচ্ছে...
            </p>
          ) : filteredAppTrainees.length === 0 ? (
            <p className="text-sm text-theme-text-secondary py-6 text-center">
              কোনো প্রশিক্ষণার্থী পাওয়া যায়নি।
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
              {filteredAppTrainees.map((t) => {
                const checked = selectedAppIds.has(t.id);
                const imported = alreadyImportedIds.has(t.id);
                const inst = instituteMap.get(t.instituteId);
                const trade = tradeMap.get(t.tradeId);
                const batch = batchMap.get(t.batchId);

                return (
                  <label
                    key={t.id}
                    className={`min-h-[58px] p-3 rounded-xl border flex items-start gap-3 cursor-pointer transition ${
                      checked
                        ? 'bg-theme-primary-soft border-theme-primary'
                        : 'bg-theme-surface-subtle border-theme-border hover:bg-theme-surface-hover'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleAppTrainee(t.id)}
                      className="mt-1 w-5 h-5 accent-theme-primary rounded cursor-pointer shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-theme-text-primary truncate">
                          {t.nameBn || t.nameEn}
                        </span>
                        {imported && (
                          <span className="text-[11px] font-semibold text-theme-primary shrink-0">
                            ইতিমধ্যে তালিকায় আছে
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-theme-text-secondary truncate">
                        {t.nameEn} · <span className="tabular-nums">{t.mobileNumber || 'মোবাইল নেই'}</span>
                      </p>
                      <p className="text-[11px] text-theme-text-muted truncate mt-0.5">
                        {[batch?.name, trade?.name, inst?.name].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: EXCEL / CSV WITH REMEMBERED COLUMN MAPPING */}
      {sourceTab === 'spreadsheet' && (
        <div className="bg-theme-surface border border-theme-border rounded-2xl p-4 sm:p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-theme-text-primary">
                Excel (.xlsx / .xls) বা CSV আপলোড ও কলাম ম্যাপিং
              </h3>
              <p className="text-xs text-theme-text-secondary">
                একবার কলাম ম্যাপ করলে ব্রাউজার পরবর্তী ফাইলের জন্য সেটি মনে রাখবে
              </p>
            </div>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="sr-only"
                id="bnfe-sheet-upload"
              />
              <label
                htmlFor="bnfe-sheet-upload"
                className="min-h-[44px] px-4 py-2 rounded-xl bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-fg font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <Upload size={16} />
                <span>{fileName ? 'অন্য ফাইল নির্বাচন করুন' : 'ফাইল নির্বাচন করুন (.xlsx / .csv)'}</span>
              </label>
            </div>
          </div>

          {sheetError && (
            <div className="p-3 rounded-xl bg-theme-danger-soft border border-theme-danger-border text-theme-danger text-sm flex items-center gap-2">
              <AlertCircle size={16} />
              <span>{sheetError}</span>
            </div>
          )}

          {sheetRows.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 p-3 rounded-xl bg-theme-surface-subtle border border-theme-border">
                <div className="text-sm">
                  <p className="font-bold text-theme-text-primary">
                    ফাইল: {fileName} ({sheetRows.length}টি সারি পাওয়া গেছে)
                  </p>
                  <p className="text-xs text-theme-text-secondary">
                    নিচে প্রতিটি BNFE ফিল্ডের সাথে আপনার স্প্রেডশিটের কলাম মিলিয়ে নিন
                  </p>
                </div>
                <div className="sm:w-64">
                  <label htmlFor="sheet-batch-label" className="block text-xs font-semibold text-theme-text-secondary mb-1">
                    ব্যাচের নাম (ফিল্টারের জন্য ঐচ্ছিক)
                  </label>
                  <input
                    id="sheet-batch-label"
                    type="text"
                    value={sheetBatchLabel}
                    onChange={(e) => setSheetBatchLabel(e.target.value)}
                    placeholder="যেমন: Batch-01 Sewing"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-theme-border bg-theme-surface text-sm text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {BNFE_MAPPABLE_FIELDS.map((field) => {
                  const selectedCol = columnMapping[field.key] || '';
                  const sampleVal = selectedCol ? String(sheetRows[0]?.[selectedCol] ?? '') : '';
                  return (
                    <div
                      key={field.key}
                      className="p-3 rounded-xl border border-theme-border bg-theme-surface-subtle space-y-1.5"
                    >
                      <label
                        htmlFor={`map-${field.key}`}
                        className="block text-xs font-bold text-theme-text-primary"
                      >
                        {field.labelBn}
                        {field.required && <span className="text-theme-danger ml-1">*</span>}
                      </label>
                      <select
                        id={`map-${field.key}`}
                        value={selectedCol}
                        onChange={(e) => handleMappingChange(field.key, e.target.value)}
                        className="w-full min-h-[44px] px-2.5 py-2 rounded-xl border border-theme-border bg-theme-surface text-sm text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary"
                      >
                        <option value="">-- ম্যাপ করা হয়নি --</option>
                        {sheetHeaders.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                      {sampleVal && (
                        <p className="text-[11px] text-theme-text-secondary truncate">
                          প্রথম সারির নমুনা: {sampleVal}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={handleImportFromSpreadsheet}
                  className="min-h-[46px] px-5 py-2.5 rounded-xl bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-fg font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <Check size={17} />
                  <span>{sheetRows.length}টি রেকর্ড BNFE তালিকায় যোগ করুন</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: JSON PASTE */}
      {sourceTab === 'json' && (
        <div className="bg-theme-surface border border-theme-border rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-theme-text-primary">
                JSON অ্যারে বা অবজেক্ট পেস্ট করুন
              </h3>
              <p className="text-xs text-theme-text-secondary">
                পূর্বে কপি করা BNFE JSON অথবা আপনার সিস্টেম থেকে প্রাপ্ত JSON সরাসরি পেস্ট করে ইমপোর্ট করুন
              </p>
            </div>
            <div className="sm:w-64">
              <label htmlFor="json-batch-label" className="block text-xs font-semibold text-theme-text-secondary mb-1">
                ব্যাচের নাম (ঐচ্ছিক)
              </label>
              <input
                id="json-batch-label"
                type="text"
                value={jsonBatchLabel}
                onChange={(e) => setJsonBatchLabel(e.target.value)}
                placeholder="যেমন: Batch-02"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-theme-border bg-theme-surface-subtle text-sm text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary"
              />
            </div>
          </div>

          <textarea
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            rows={7}
            aria-label="JSON ডেটা পেস্ট করার বক্স"
            placeholder='[{"nameBn":"...","nameEn":"...","brn":"17digits","mobile":"017..."}]'
            className="w-full p-3 rounded-xl border border-theme-border bg-theme-surface-subtle text-sm font-mono text-theme-text-primary focus-visible:outline-2 focus-visible:outline-theme-primary"
          />

          {jsonError && (
            <div className="p-3 rounded-xl bg-theme-danger-soft border border-theme-danger-border text-theme-danger text-sm flex items-center gap-2">
              <AlertCircle size={16} />
              <span>{jsonError}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleImportFromJson}
              className="min-h-[46px] px-5 py-2.5 rounded-xl bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-fg font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Check size={17} />
              <span>JSON ইমপোর্ট করুন</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
