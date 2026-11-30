import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  CopyPlus,
  FileSpreadsheet,
  Loader2,
  Plus,
  Printer,
  Save,
} from 'lucide-react';
import type {
  AttendanceRecord,
  Batch,
  DocumentPrintConfig,
  Institute,
  ModularReportTemplate,
  Trade,
  Trainee,
  UserProfile,
} from '../../../types';
import { auth } from '../../../lib/firebase';
import { dataService } from '../../../lib/dataService';
import { useConfirm } from '../../../contexts/ConfirmationContext';
import { useSystemSettings } from '../../../contexts/SystemSettingsContext';
import { downloadCSV } from '../../../lib/exportUtils';
import {
  formatBengaliDate,
  formatOfficialDualBengaliDate,
  toBn,
} from '../../../lib/dateUtils';
import { normalizeDocumentPrintConfig } from '../../../lib/documentFrameService';
import {
  DocumentPrintFrame,
  ModularDocumentSpec,
} from '../../document-frame/DocumentPrintFrame';
import { MONTH_NAMES_BN, ReportsToast } from '../types';
import {
  buildRowTokenMap,
  computeMonthlyAttendanceStatsMap,
  formatByDigitMode,
  ReportContextTokens,
  ReportRowEntity,
  resolveReportCellValue,
  resolveTokenTemplate,
} from '../custom-builder/fieldCatalog';
import { BuilderDataFilterBar } from '../custom-builder/BuilderDataFilterBar';
import { BuilderCodesPanel } from '../custom-builder/BuilderCodesPanel';
import { BuilderPageEditor } from '../custom-builder/BuilderPageEditor';
import {
  createModularTemplateFromPreset,
  DEFAULT_MODULAR_TABLE_CONFIG,
  sanitizeModularTemplateForSave,
  templateHasTable,
  templateNeedsAttendance,
} from './modularCatalog';
import { ModularTemplateManagerBar } from './ModularTemplateManagerBar';
import {
  ModularFocusTarget,
  ModularSectionsEditor,
} from './ModularSectionsEditor';
import { ModularTableEditor } from './ModularTableEditor';
import {
  ExtendedModularTokens,
  ModularSectionRenderer,
} from './ModularSectionRenderer';

interface ModularReportBuilderProps {
  userProfile: UserProfile | null;
  institutes: Institute[];
  trades: Trade[];
  batches: Batch[];
  trainees: Trainee[];
  attendance: AttendanceRecord[];
  canExport: boolean;
  externalTemplates?: ModularReportTemplate[];
  loadingExternalTemplates?: boolean;
  requestedTemplateId?: string | null;
  onSyncTemplateId?: (tplId: string | null) => void;
  onNotify: (toast: ReportsToast) => void;
}

type ModularEditorTabId = 'sections' | 'table' | 'codes' | 'page';
type MobileViewMode = 'edit' | 'pv';

const EXTRA_MODULAR_CODES: ReadonlyArray<{ key: string; desc: string }> = [
  { key: 'page', desc: 'বর্তমান পৃষ্ঠা নম্বর' },
  { key: 'totalPages', desc: 'মোট পৃষ্ঠা সংখ্যা' },
  { key: 'banglaDate', desc: 'বাংলা তারিখ (বঙ্গাব্দ)' },
  { key: 'gregorianDate', desc: 'ইংরেজি তারিখ (খ্রিস্টাব্দ)' },
  { key: 'avgAttendance', desc: 'গড় উপস্থিতি হার (%)' },
  { key: 'eligibleCount', desc: 'যোগ্য প্রশিক্ষণার্থীর সংখ্যা' },
];

function serializeComparable(t: ModularReportTemplate): string {
  return JSON.stringify({
    name: t.name,
    dataSource: t.dataSource,
    repeatTopOnAllPages: Boolean(t.repeatTopOnAllPages),
    repeatBottomOnAllPages: Boolean(t.repeatBottomOnAllPages),
    reportDate: t.reportDate || '',
    sections: t.sections,
    tableConfig: t.tableConfig,
    page: t.page,
    useBengaliDigits: t.useBengaliDigits,
  });
}

function cloneModularTemplate(tpl: ModularReportTemplate): ModularReportTemplate {
  return {
    ...tpl,
    repeatTopOnAllPages: Boolean(tpl.repeatTopOnAllPages),
    repeatBottomOnAllPages: Boolean(tpl.repeatBottomOnAllPages),
    sections: (tpl.sections || []).map((s) => ({
      ...s,
      columns: (s.columns || []).map((c) => ({
        ...c,
        ...(c.chart
          ? {
              chart: {
                ...c.chart,
                customSeries: c.chart.customSeries?.map((pt) => ({ ...pt })),
              },
            }
          : {}),
      })),
    })),
    tableConfig: {
      ...DEFAULT_MODULAR_TABLE_CONFIG,
      ...(tpl.tableConfig || {}),
      columns: (
        tpl.tableConfig?.columns || DEFAULT_MODULAR_TABLE_CONFIG.columns
      ).map((c) => ({ ...c })),
    },
    page: normalizeDocumentPrintConfig(tpl.page, 'portrait'),
  };
}

export const ModularReportBuilder: React.FC<ModularReportBuilderProps> = ({
  userProfile,
  institutes,
  trades,
  batches,
  trainees,
  attendance,
  canExport,
  externalTemplates,
  loadingExternalTemplates,
  requestedTemplateId,
  onSyncTemplateId,
  onNotify,
}) => {
  const { confirm } = useConfirm();
  const { settings } = useSystemSettings();
  const isTrainer = userProfile?.role === 'Trainer';
  const currentUid = auth.currentUser?.uid || userProfile?.id || 'system';
  const isPrivilegedRole =
    userProfile?.role === 'Course Director' || userProfile?.role === 'FMA';
  const passThreshold = settings.minAttendancePercentForCert ?? 75;

  const printActionRef = useRef<(() => void) | null>(null);

  const [internalTemplates, setInternalTemplates] = useState<ModularReportTemplate[]>([]);
  const [loadingInternalTemplates, setLoadingInternalTemplates] = useState(
    externalTemplates === undefined
  );
  const savedTemplates = externalTemplates ?? internalTemplates;
  const loadingTemplates =
    externalTemplates !== undefined
      ? Boolean(loadingExternalTemplates)
      : loadingInternalTemplates;

  const [activePresetId, setActivePresetId] = useState<string | null>('modular-proposal');
  const [draft, setDraft] = useState<ModularReportTemplate>(() =>
    createModularTemplateFromPreset('modular-proposal', currentUid)
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [savedSnapshotJson, setSavedSnapshotJson] = useState<string>(() =>
    serializeComparable(createModularTemplateFromPreset('modular-proposal', currentUid))
  );
  const [hasEditedDraft, setHasEditedDraft] = useState(false);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);

  const [editorTab, setEditorTab] = useState<ModularEditorTabId>('sections');
  const [mobileView, setMobileView] = useState<MobileViewMode>(() =>
    requestedTemplateId ? 'pv' : 'edit'
  );
  const [lastFocusTarget, setLastFocusTarget] = useState<ModularFocusTarget | null>(null);
  const appliedRequestRef = useRef<string | null>(null);

  // Filters
  const now = useMemo(() => new Date(), []);
  const [filterInstitute, setFilterInstitute] = useState<string>(() =>
    isTrainer && userProfile?.instituteId ? userProfile.instituteId : ''
  );
  const [filterTrade, setFilterTrade] = useState<string>('');
  const [filterBatch, setFilterBatch] = useState<string>(() =>
    isTrainer && userProfile?.batchId ? userProfile.batchId : ''
  );
  const [statusFilter, setStatusFilter] = useState<string>('Active');
  const [selectedYear, setSelectedYear] = useState<number>(() => now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(() => now.getMonth() + 1);

  const hasTable = useMemo(() => templateHasTable(draft.sections), [draft.sections]);

  // Hide Table tab automatically if user removes all table blocks
  useEffect(() => {
    if (!hasTable && editorTab === 'table') {
      setEditorTab('sections');
    }
  }, [hasTable, editorTab]);

  // Fallback subscription if externalTemplates omitted
  useEffect(() => {
    if (externalTemplates !== undefined) return;
    let active = true;
    const unsubscribe = dataService.subscribeCollection<ModularReportTemplate>(
      'modular_report_templates',
      (items) => {
        if (!active) return;
        const sorted = [...items].sort(
          (a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)
        );
        setInternalTemplates(sorted);
        setLoadingInternalTemplates(false);
      },
      (err) => {
        if (!active) return;
        console.warn('Failed to subscribe modular_report_templates:', err);
        setLoadingInternalTemplates(false);
      }
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [externalTemplates]);

  useEffect(() => {
    if (!requestedTemplateId) {
      appliedRequestRef.current = null;
      return;
    }
    if (appliedRequestRef.current === requestedTemplateId) return;
    const found = savedTemplates.find((t) => t.id === requestedTemplateId);
    if (!found) return;
    appliedRequestRef.current = requestedTemplateId;
    const cloned = cloneModularTemplate(found);
    setDraft(cloned);
    setSelectedTemplateId(found.id);
    setActivePresetId(null);
    setSavedSnapshotJson(serializeComparable(cloned));
    setHasEditedDraft(false);
    setLastFocusTarget(null);
    setMobileView('pv');
  }, [requestedTemplateId, savedTemplates]);

  useEffect(() => {
    if (isTrainer && userProfile?.instituteId) {
      setFilterInstitute(userProfile.instituteId);
    }
    if (isTrainer && userProfile?.batchId) {
      setFilterBatch(userProfile.batchId);
    }
  }, [isTrainer, userProfile?.instituteId, userProfile?.batchId]);

  const selectedTemplate = useMemo(
    () => savedTemplates.find((t) => t.id === selectedTemplateId) || null,
    [savedTemplates, selectedTemplateId]
  );

  const hasUnsavedChanges = useMemo(() => {
    if (!selectedTemplateId) return hasEditedDraft;
    return serializeComparable(draft) !== savedSnapshotJson;
  }, [draft, savedSnapshotJson, selectedTemplateId, hasEditedDraft]);

  const canModifySelected = useMemo(() => {
    if (!selectedTemplate) return true;
    return isPrivilegedRole || selectedTemplate.createdBy === currentUid;
  }, [selectedTemplate, isPrivilegedRole, currentUid]);

  const updateDraft = useCallback(
    (updater: (prev: ModularReportTemplate) => ModularReportTemplate) => {
      setHasEditedDraft(true);
      setDraft((prev) => updater(prev));
    },
    []
  );

  const handleSelectSavedTemplate = (tpl: ModularReportTemplate) => {
    const cloned = cloneModularTemplate(tpl);
    appliedRequestRef.current = tpl.id;
    setDraft(cloned);
    setSelectedTemplateId(tpl.id);
    setActivePresetId(null);
    setSavedSnapshotJson(serializeComparable(cloned));
    setHasEditedDraft(false);
    setLastFocusTarget(null);
    onSyncTemplateId?.(tpl.id);
  };

  const handleStartFromPreset = (presetId: string) => {
    const fresh = createModularTemplateFromPreset(presetId, currentUid);
    appliedRequestRef.current = null;
    setDraft(fresh);
    setSelectedTemplateId(null);
    setActivePresetId(presetId);
    setSavedSnapshotJson(serializeComparable(fresh));
    setHasEditedDraft(false);
    setLastFocusTarget(null);
    onSyncTemplateId?.(null);
  };

  const focusNameInput = () => {
    const input = document.getElementById('mrb-tpl-name') as HTMLInputElement | null;
    if (input) {
      input.focus();
      input.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleSaveTemplate = async () => {
    if (saving || deleting) return;
    if (!draft.name.trim()) {
      focusNameInput();
      onNotify({ type: 'error', message: 'আগে টেমপ্লেটের নাম লিখুন।' });
      return;
    }

    const activeUid = auth.currentUser?.uid;
    if (!activeUid) {
      onNotify({
        type: 'error',
        message: 'সেশন যাচাই হয়নি। অনুগ্রহ করে পুনরায় লগইন করে চেষ্টা করুন।',
      });
      return;
    }

    const isUpdate = Boolean(selectedTemplateId && selectedTemplate);
    if (isUpdate && !canModifySelected) {
      onNotify({
        type: 'error',
        message: 'অন্যের টেমপ্লেট সরাসরি আপডেট করা যাবে না। "নতুন হিসেবে সেভ" ব্যবহার করুন।',
      });
      return;
    }

    setSaving(true);
    try {
      const nowMs = Date.now();
      const targetId = isUpdate
        ? selectedTemplate!.id
        : `MOD_TPL_${nowMs}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

      const payload = sanitizeModularTemplateForSave(draft, {
        id: targetId,
        createdBy: isUpdate ? selectedTemplate!.createdBy || activeUid : activeUid,
        createdAt: isUpdate ? selectedTemplate!.createdAt || nowMs : nowMs,
        ...(isUpdate ? { updatedAt: nowMs } : {}),
      });

      const saved = await dataService.saveItem<ModularReportTemplate>(
        'modular_report_templates',
        payload,
        {
          module: 'settings',
          title: isUpdate
            ? 'মডুলার রিপোর্ট টেমপ্লেট আপডেট করা হয়েছে'
            : 'নতুন মডুলার রিপোর্ট টেমপ্লেট তৈরি করা হয়েছে',
          targetLabel: payload.name,
        }
      );

      const clonedSaved = cloneModularTemplate(saved);
      appliedRequestRef.current = saved.id;
      setDraft(clonedSaved);
      setSelectedTemplateId(saved.id);
      setActivePresetId(null);
      setSavedSnapshotJson(serializeComparable(clonedSaved));
      setHasEditedDraft(false);
      onSyncTemplateId?.(saved.id);

      onNotify({
        type: 'success',
        message: isUpdate
          ? `"${payload.name}" টেমপ্লেট সফলভাবে আপডেট হয়েছে।`
          : `"${payload.name}" ডাটাবেইজে সংরক্ষিত হয়েছে। এখন যেকোনো সময় পুনর্ব্যবহার করা যাবে।`,
      });
    } catch (err: unknown) {
      onNotify({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'সংরক্ষণ ব্যর্থ হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAsNew = async () => {
    if (saving || deleting) return;
    if (!draft.name.trim()) {
      focusNameInput();
      onNotify({ type: 'error', message: 'আগে নতুন টেমপ্লেটের নাম লিখুন।' });
      return;
    }

    const activeUid = auth.currentUser?.uid;
    if (!activeUid) {
      onNotify({
        type: 'error',
        message: 'সেশন যাচাই হয়নি। অনুগ্রহ করে পুনরায় লগইন করে চেষ্টা করুন।',
      });
      return;
    }

    setSaving(true);
    try {
      const nowMs = Date.now();
      const newId = `MOD_TPL_${nowMs}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const baseName =
        selectedTemplate && draft.name.trim() === selectedTemplate.name.trim()
          ? `${draft.name.trim()} (কপি)`
          : draft.name.trim();

      const payload = sanitizeModularTemplateForSave(
        { ...draft, name: baseName },
        {
          id: newId,
          createdBy: activeUid,
          createdAt: nowMs,
        }
      );

      const saved = await dataService.saveItem<ModularReportTemplate>(
        'modular_report_templates',
        payload,
        {
          module: 'settings',
          title: 'মডুলার রিপোর্ট টেমপ্লেট (কপি) তৈরি করা হয়েছে',
          targetLabel: payload.name,
        }
      );

      const clonedSaved = cloneModularTemplate(saved);
      appliedRequestRef.current = saved.id;
      setDraft(clonedSaved);
      setSelectedTemplateId(saved.id);
      setActivePresetId(null);
      setSavedSnapshotJson(serializeComparable(clonedSaved));
      setHasEditedDraft(false);
      onSyncTemplateId?.(saved.id);

      onNotify({
        type: 'success',
        message: `"${payload.name}" নতুন টেমপ্লেট হিসেবে সংরক্ষিত হয়েছে।`,
      });
    } catch (err: unknown) {
      onNotify({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'নতুন টেমপ্লেট সংরক্ষণ করা যায়নি।',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (!selectedTemplate || saving || deleting || !canModifySelected) return;
    const confirmed = await confirm({
      title: 'টেমপ্লেট মুছে ফেলবেন?',
      message: `"${selectedTemplate.name}" টেমপ্লেটটি স্থায়ীভাবে ডাটাবেইজ থেকে মুছে যাবে।`,
      detail: 'মুছে ফেলার পর এটি আর সংরক্ষিত তালিকায় পাওয়া যাবে না।',
      confirmText: 'হ্যাঁ, মুছে ফেলুন',
      cancelText: 'বাতিল',
      variant: 'danger',
    });
    if (!confirmed) return;

    setDeleting(true);
    try {
      await dataService.deleteItem('modular_report_templates', selectedTemplate.id, false, {
        module: 'settings',
        title: 'মডুলার রিপোর্ট টেমপ্লেট মুছে ফেলা হয়েছে',
        targetLabel: selectedTemplate.name,
      });

      const deletedName = selectedTemplate.name;
      handleStartFromPreset('modular-proposal');
      onNotify({
        type: 'success',
        message: `"${deletedName}" টেমপ্লেট মুছে ফেলা হয়েছে।`,
      });
    } catch (err: unknown) {
      onNotify({
        type: 'error',
        message: err instanceof Error ? err.message : 'মুছতে ব্যর্থ হয়েছে।',
      });
    } finally {
      setDeleting(false);
    }
  };

  // Lookups & Filters
  const institutesById = useMemo(
    () => new Map(institutes.map((i) => [i.id, i])),
    [institutes]
  );
  const tradesById = useMemo(
    () => new Map(trades.map((t) => [t.id, t])),
    [trades]
  );
  const batchesById = useMemo(
    () => new Map(batches.map((b) => [b.id, b])),
    [batches]
  );

  const effectiveInstitute =
    isTrainer && userProfile?.instituteId ? userProfile.instituteId : filterInstitute;
  const effectiveBatch =
    isTrainer && userProfile?.batchId ? userProfile.batchId : filterBatch;

  const filteredTrainees = useMemo(() => {
    return trainees
      .filter((t) => {
        if (t.status === 'Archived') return false;
        if (effectiveInstitute && t.instituteId !== effectiveInstitute) return false;
        if (filterTrade && t.tradeId !== filterTrade) return false;
        if (effectiveBatch && t.batchId !== effectiveBatch) return false;
        if (statusFilter !== 'all' && (t.status || 'Active') !== statusFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) =>
        (a.registrationNumber || a.traineeId || a.id).localeCompare(
          b.registrationNumber || b.traineeId || b.id,
          undefined,
          { numeric: true }
        )
      );
  }, [trainees, effectiveInstitute, filterTrade, effectiveBatch, statusFilter]);

  const monthPrefix = useMemo(
    () => `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`,
    [selectedYear, selectedMonth]
  );

  const needsAttendance = useMemo(
    () => templateNeedsAttendance(draft.sections, draft.tableConfig),
    [draft.sections, draft.tableConfig]
  );

  const attendanceStatsMap = useMemo(() => {
    if (!needsAttendance) return null;
    return computeMonthlyAttendanceStatsMap(filteredTrainees, attendance, monthPrefix);
  }, [needsAttendance, filteredTrainees, attendance, monthPrefix]);

  const reportRows = useMemo<ReportRowEntity[]>(() => {
    return filteredTrainees.map((trainee) => ({
      trainee,
      attendanceStats: attendanceStatsMap?.get(trainee.id),
    }));
  }, [filteredTrainees, attendanceStatsMap]);

  const todayIso = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  }, []);

  const effectiveDateIso = useMemo(() => {
    const raw = draft.reportDate?.trim() || '';
    return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : todayIso;
  }, [draft.reportDate, todayIso]);

  const dualTodayDate = useMemo(
    () => formatOfficialDualBengaliDate(effectiveDateIso),
    [effectiveDateIso]
  );

  const selectedBatchObj = effectiveBatch ? batchesById.get(effectiveBatch) : undefined;
  const activeInstLabel = effectiveInstitute
    ? institutesById.get(effectiveInstitute)?.name || 'নির্বাচিত'
    : selectedBatchObj
    ? institutesById.get(selectedBatchObj.instituteId)?.name || 'সকল প্রতিষ্ঠান'
    : 'সকল প্রতিষ্ঠান';
  const activeTradeLabel = filterTrade
    ? tradesById.get(filterTrade)?.name || 'নির্বাচিত'
    : selectedBatchObj
    ? tradesById.get(selectedBatchObj.tradeId)?.name || 'সকল ট্রেড'
    : 'সকল ট্রেড';
  const activeBatchLabel = selectedBatchObj ? selectedBatchObj.name : 'সকল ব্যাচ';

  const selectedMonthLabel = `${MONTH_NAMES_BN[selectedMonth - 1] || ''} ${formatByDigitMode(
    selectedYear,
    draft.useBengaliDigits
  )}`;

  const maxRecordedWorkDays = useMemo(() => {
    if (!attendanceStatsMap || attendanceStatsMap.size === 0) return 0;
    let maxDays = 0;
    attendanceStatsMap.forEach((st) => {
      if (st.totalClasses > maxDays) maxDays = st.totalClasses;
    });
    return maxDays;
  }, [attendanceStatsMap]);

  const summaryMetrics = useMemo(() => {
    let brnVerifiedCount = 0;
    let brnInvalidCount = 0;
    let brnPendingCount = 0;
    let rateSum = 0;
    let rateCount = 0;
    let eligibleCount = 0;

    for (const r of reportRows) {
      if (r.trainee.is_brn_verified === true) brnVerifiedCount += 1;
      else if (r.trainee.is_brn_verified === false) brnInvalidCount += 1;
      else brnPendingCount += 1;

      const rate = r.attendanceStats?.attendanceRate;
      if (rate !== null && rate !== undefined) {
        rateSum += rate;
        rateCount += 1;
        if (rate >= passThreshold) eligibleCount += 1;
      }
    }

    const avgRate = rateCount > 0 ? Math.round(rateSum / rateCount) : 0;
    return {
      brnVerifiedCount,
      brnInvalidCount,
      brnPendingCount,
      avgRate,
      eligibleCount,
    };
  }, [reportRows, passThreshold]);

  const docContext = useMemo<ReportContextTokens>(() => {
    const yr = selectedYear;
    const fyFallback = `${yr}-${yr + 1}`;
    const rawFy = selectedBatchObj?.fiscalYear || fyFallback;
    const trainerName =
      selectedBatchObj?.skillTrainerName ||
      selectedBatchObj?.literacyTrainerName ||
      (isTrainer && userProfile?.name) ||
      'প্রশিক্ষক';

    return {
      institute: activeInstLabel,
      trade: activeTradeLabel,
      batch: activeBatchLabel,
      month: selectedMonthLabel,
      fiscalYear: formatByDigitMode(rawFy, draft.useBengaliDigits),
      date: formatBengaliDate(effectiveDateIso),
      total: formatByDigitMode(reportRows.length, draft.useBengaliDigits),
      workDays: formatByDigitMode(maxRecordedWorkDays, draft.useBengaliDigits),
      pass: formatByDigitMode(passThreshold, draft.useBengaliDigits),
      trainer: trainerName,
      brnVerifiedTotal: formatByDigitMode(
        summaryMetrics.brnVerifiedCount,
        draft.useBengaliDigits
      ),
      brnPendingTotal: formatByDigitMode(
        summaryMetrics.brnPendingCount,
        draft.useBengaliDigits
      ),
      brnInvalidTotal: formatByDigitMode(
        summaryMetrics.brnInvalidCount,
        draft.useBengaliDigits
      ),
    };
  }, [
    activeInstLabel,
    activeTradeLabel,
    activeBatchLabel,
    selectedMonthLabel,
    selectedBatchObj,
    selectedYear,
    draft.useBengaliDigits,
    effectiveDateIso,
    reportRows.length,
    maxRecordedWorkDays,
    passThreshold,
    isTrainer,
    userProfile?.name,
    summaryMetrics,
  ]);

  const sampleRowTokens = useMemo<Record<string, string>>(() => {
    const firstRow = reportRows[0];
    if (!firstRow) {
      return {
        serial: formatByDigitMode(1, draft.useBengaliDigits),
        nameBn: 'মোছা. রুনা আক্তার',
        nameEn: 'Mst. Runa Akter',
        fatherNameBn: 'আব্দুল করিম',
        fatherNameEn: 'Abdul Karim',
        motherNameBn: 'সালমা বেগম',
        motherNameEn: 'Salma Begum',
        traineeId: 'T-0101',
        registrationNumber: formatByDigitMode('260101', draft.useBengaliDigits),
        mobileNumber: '01712-345601',
        nid: formatByDigitMode('20051234567890123', draft.useBengaliDigits),
        docType: 'জন্ম নিবন্ধন (BRN)',
        brnStatus: 'যাচাইকৃত',
        brnStatusEn: 'Verified',
        brnRemark: 'তথ্য সঠিক পাওয়া গেছে',
        brnVerifiedAt: formatByDigitMode('27/11/2026', draft.useBengaliDigits),
        brnVerifiedBy: 'Course Director',
        gender: 'নারী',
        genderEn: 'Female',
        dob: formatByDigitMode('05/03/2005', draft.useBengaliDigits),
        age: formatByDigitMode('২০ বছর ৮ মাস', draft.useBengaliDigits),
        address: 'ত্রিশাল, ময়মনসিংহ',
        addressEn: 'Trishal, Mymensingh',
        permanentAddress: 'ত্রিশাল, ময়মনসিংহ',
        permanentAddressEn: 'Trishal, Mymensingh',
        tradeName: 'কম্পিউটার অফিস অ্যাপ্লিকেশন',
        tradeNameEn: 'Computer Office Application',
        presentDays: formatByDigitMode(21, draft.useBengaliDigits),
        absentDays: formatByDigitMode(1, draft.useBengaliDigits),
        leaveDays: formatByDigitMode(0, draft.useBengaliDigits),
        totalDays: formatByDigitMode(22, draft.useBengaliDigits),
        pct: formatByDigitMode(95, draft.useBengaliDigits),
        eligible: 'যোগ্য',
      };
    }
    return buildRowTokenMap({
      rowIndex: 0,
      row: firstRow,
      institutesById,
      tradesById,
      batchesById,
      useBengaliDigits: draft.useBengaliDigits,
      passThreshold,
    });
  }, [
    reportRows,
    draft.useBengaliDigits,
    institutesById,
    tradesById,
    batchesById,
    passThreshold,
  ]);

  const handleCopyCode = async (codeKey: string) => {
    const token = `{{${codeKey}}}`;
    try {
      await navigator.clipboard.writeText(token);
      onNotify({ type: 'success', message: `${token} ক্লিপবোর্ডে কপি হয়েছে` });
    } catch {
      onNotify({ type: 'success', message: `কোড: ${token}` });
    }
  };

  const handleInsertCode = (codeKey: string) => {
    const token = `{{${codeKey}}}`;
    if (!lastFocusTarget) {
      void handleCopyCode(codeKey);
      return;
    }

    if (lastFocusTarget.kind === 'modular-col') {
      const targetSec = draft.sections[lastFocusTarget.sectionIndex];
      const targetCol = targetSec?.columns[lastFocusTarget.colIndex];
      if (!targetSec || !targetCol) {
        void handleCopyCode(codeKey);
        return;
      }
      updateDraft((prev) => ({
        ...prev,
        sections: prev.sections.map((s, sIdx) =>
          sIdx === lastFocusTarget.sectionIndex
            ? {
                ...s,
                columns: s.columns.map((c, cIdx) =>
                  cIdx === lastFocusTarget.colIndex
                    ? {
                        ...c,
                        [lastFocusTarget.key]: `${c[lastFocusTarget.key] || ''}${token}`,
                      }
                    : c
                ),
              }
            : s
        ),
      }));
      onNotify({
        type: 'success',
        message: `${token} যোগ হয়েছে — সেকশন ট্যাবে দেখুন`,
      });
      return;
    }

    if (lastFocusTarget.kind === 'table-col') {
      const col = draft.tableConfig.columns[lastFocusTarget.colIndex];
      if (!col) {
        void handleCopyCode(codeKey);
        return;
      }
      updateDraft((prev) => ({
        ...prev,
        tableConfig: {
          ...prev.tableConfig,
          columns: prev.tableConfig.columns.map((c, idx) =>
            idx === lastFocusTarget.colIndex
              ? { ...c, [lastFocusTarget.key]: `${c[lastFocusTarget.key] || ''}${token}` }
              : c
          ),
        },
      }));
      onNotify({
        type: 'success',
        message: `${token} যোগ হয়েছে — টেবিল ট্যাবে দেখুন`,
      });
    }
  };

  const handleResetFilters = () => {
    if (!(isTrainer && userProfile?.instituteId)) setFilterInstitute('');
    setFilterTrade('');
    if (!(isTrainer && userProfile?.batchId)) setFilterBatch('');
    setStatusFilter('Active');
    const current = new Date();
    setSelectedYear(current.getFullYear());
    setSelectedMonth(current.getMonth() + 1);
  };

  const handleExportCSV = async () => {
    if (exportingCsv || !hasTable) return;
    setExportingCsv(true);
    try {
      const cols = draft.tableConfig.columns;
      const headers = cols.map((c) => resolveTokenTemplate(c.label, docContext));
      const csvRows = reportRows.map((row, idx) =>
        cols.map((col) =>
          resolveReportCellValue({
            rowIndex: idx,
            row,
            col,
            institutesById,
            tradesById,
            batchesById,
            useBengaliDigits: draft.useBengaliDigits,
            passThreshold,
            docContext,
          })
        )
      );

      const safeTitle = (draft.name || 'modular_report')
        .trim()
        .replace(/[^\w\u0980-\u09FF-]+/g, '_');

      const res = await downloadCSV(`bnfe_${safeTitle}`, headers, csvRows);
      onNotify({
        type: res.success ? 'success' : 'error',
        message: res.message,
      });
    } catch (err: unknown) {
      onNotify({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'CSV ফাইল তৈরি করা সম্ভব হয়নি। আবার চেষ্টা করুন।',
      });
    } finally {
      setExportingCsv(false);
    }
  };

  const handleTriggerPrint = () => {
    if (mobileView !== 'pv') {
      setMobileView('pv');
      window.setTimeout(() => {
        printActionRef.current?.();
      }, 180);
      return;
    }
    printActionRef.current?.();
  };

  const handleFrameConfigChange = (nextConfig: DocumentPrintConfig) => {
    updateDraft((prev) => ({
      ...prev,
      page: normalizeDocumentPrintConfig(nextConfig, prev.page.orientation),
    }));
  };

  const modularSpec = useMemo<ModularDocumentSpec>(() => {
    return {
      sections: draft.sections.map((s) => ({
        id: s.id,
        type: s.type,
        hasTable: s.columns.some((c) => c.blockType === 'table'),
      })),
      repeatTopOnAllPages: draft.repeatTopOnAllPages,
      repeatBottomOnAllPages: Boolean(draft.repeatBottomOnAllPages),
      tableRowCount: reportRows.length,
      renderSection: (sectionIndex, ctx) => {
        const sec = draft.sections[sectionIndex];
        if (!sec) return null;

        const extendedTokens: ExtendedModularTokens = {
          ...docContext,
          page: formatByDigitMode(ctx.pageIndex + 1, draft.useBengaliDigits),
          totalPages: formatByDigitMode(ctx.totalPages, draft.useBengaliDigits),
          banglaDate: dualTodayDate.banglaDateLine,
          gregorianDate: dualTodayDate.gregorianDateLine,
          avgAttendance: formatByDigitMode(
            summaryMetrics.avgRate,
            draft.useBengaliDigits
          ),
          eligibleCount: formatByDigitMode(
            summaryMetrics.eligibleCount,
            draft.useBengaliDigits
          ),
        };

        return (
          <ModularSectionRenderer
            section={sec}
            tableConfig={draft.tableConfig}
            rows={reportRows}
            rowIndices={ctx.rowIndices}
            isTableContinuation={ctx.isTableContinuation}
            isRepeatedTop={ctx.isRepeatedTop}
            institutesById={institutesById}
            tradesById={tradesById}
            batchesById={batchesById}
            useBengaliDigits={draft.useBengaliDigits}
            passThreshold={passThreshold}
            tokens={extendedTokens}
            dualDate={dualTodayDate}
            scale={ctx.scale}
            px={ctx.px}
          />
        );
      },
    };
  }, [
    draft.sections,
    draft.repeatTopOnAllPages,
    draft.repeatBottomOnAllPages,
    draft.tableConfig,
    draft.useBengaliDigits,
    reportRows,
    docContext,
    dualTodayDate,
    summaryMetrics,
    institutesById,
    tradesById,
    batchesById,
    passThreshold,
  ]);

  const measureKey = useMemo(
    () =>
      [
        draft.id || activePresetId || 'mod-draft',
        mobileView,
        draft.repeatTopOnAllPages ? 'rt1' : 'rt0',
        draft.repeatBottomOnAllPages ? 'rb1' : 'rb0',
        draft.useBengaliDigits ? 'bn' : 'en',
        draft.reportDate || '',
        JSON.stringify(draft.sections),
        JSON.stringify(draft.tableConfig),
        effectiveInstitute,
        filterTrade,
        effectiveBatch,
        statusFilter,
        monthPrefix,
        passThreshold,
        reportRows.length,
      ].join('|'),
    [
      draft.id,
      activePresetId,
      mobileView,
      draft.repeatTopOnAllPages,
      draft.repeatBottomOnAllPages,
      draft.useBengaliDigits,
      draft.reportDate,
      draft.sections,
      draft.tableConfig,
      effectiveInstitute,
      filterTrade,
      effectiveBatch,
      statusFilter,
      monthPrefix,
      passThreshold,
      reportRows.length,
    ]
  );

  const visibleTabs = useMemo<
    ReadonlyArray<{ id: ModularEditorTabId; label: string }>
  >(() => {
    const tabs: Array<{ id: ModularEditorTabId; label: string }> = [
      { id: 'sections', label: 'সেকশন' },
    ];
    if (hasTable) {
      tabs.push({ id: 'table', label: 'টেবিল' });
    }
    tabs.push({ id: 'codes', label: 'ডাটা কোড' });
    tabs.push({ id: 'page', label: 'পাতা' });
    return tabs;
  }, [hasTable]);

  const mappedCodeFocusTarget = useMemo(() => {
    if (!lastFocusTarget) return null;
    if (lastFocusTarget.kind === 'table-col') {
      return {
        kind: 'column' as const,
        index: lastFocusTarget.colIndex,
        key: lastFocusTarget.key,
      };
    }
    return {
      kind: 'heading' as const,
      key: 'reportTitle' as const,
    };
  }, [lastFocusTarget]);

  const customFocusLabel = useMemo(() => {
    if (!lastFocusTarget) return null;
    return lastFocusTarget.kind === 'modular-col' ? 'সেকশন ট্যাব' : 'টেবিল ট্যাব';
  }, [lastFocusTarget]);

  const safeFilePrefix = useMemo(() => {
    const cleaned = (draft.name || 'Modular_Report')
      .trim()
      .replace(/[^\w\u0980-\u09FF-]+/g, '_');
    return `BNFE_${cleaned || 'Modular_Report'}`;
  }, [draft.name]);

  return (
    <div className="space-y-3.5 pb-20 min-[1200px]:pb-4">
      {/* 1. Template Manager */}
      <ModularTemplateManagerBar
        templates={savedTemplates}
        loadingTemplates={loadingTemplates}
        activePresetId={activePresetId}
        selectedTemplateId={selectedTemplateId}
        templateName={draft.name}
        hasUnsavedChanges={hasUnsavedChanges}
        saving={saving}
        deleting={deleting}
        canModifySelected={canModifySelected}
        canDeleteSelected={canModifySelected}
        onSelectSavedTemplate={handleSelectSavedTemplate}
        onStartFromPreset={handleStartFromPreset}
        onChangeName={(name) => updateDraft((prev) => ({ ...prev, name }))}
        onSaveTemplate={handleSaveTemplate}
        onSaveAsNew={handleSaveAsNew}
        onDeleteSelected={handleDeleteSelected}
      />

      {/* 2. Mobile 2-Tab Switcher */}
      <div
        role="tablist"
        aria-label="সম্পাদনা ও প্রিভিউ পরিবর্তন"
        className="grid grid-cols-2 rounded-[12px] bg-theme-surface-subtle p-1 gap-1 border border-theme-border min-[1200px]:hidden print:hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobileView === 'edit'}
          onClick={() => setMobileView('edit')}
          className={`min-h-[40px] rounded-[10px] text-xs sm:text-sm font-medium transition cursor-pointer ${
            mobileView === 'edit'
              ? 'bg-theme-surface text-theme-primary shadow-xs border border-theme-border'
              : 'text-theme-text-secondary hover:text-theme-text-primary'
          }`}
        >
          সম্পাদনা
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileView === 'pv'}
          onClick={() => setMobileView('pv')}
          className={`min-h-[40px] rounded-[10px] text-xs sm:text-sm font-medium transition cursor-pointer ${
            mobileView === 'pv'
              ? 'bg-theme-surface text-theme-primary shadow-xs border border-theme-border'
              : 'text-theme-text-secondary hover:text-theme-text-primary'
          }`}
        >
          প্রিভিউ ({toBn(reportRows.length)} জন)
        </button>
      </div>

      {/* 3. Main Split Layout (Left Sticky Editor 390px + Right Live Paginated Preview) */}
      <div className="min-[1200px]:grid min-[1200px]:grid-cols-[390px_1fr] min-[1200px]:gap-5 min-[1200px]:items-start">
        {/* LEFT PANE */}
        <div
          className={`${
            mobileView === 'edit' ? 'block' : 'hidden min-[1200px]:block'
          } min-[1200px]:sticky min-[1200px]:top-4 space-y-3 print:hidden`}
        >
          {/* Segmented Editor Tabs (Table tab appears dynamically when a table is inserted) */}
          <div
            role="tablist"
            aria-label="মডুলার রিপোর্ট বিল্ডার অংশসমূহ"
            className={`grid ${
              visibleTabs.length === 4 ? 'grid-cols-4' : 'grid-cols-3'
            } rounded-[12px] bg-theme-surface-subtle p-1 gap-0.5 border border-theme-border`}
          >
            {visibleTabs.map((t) => {
              const active = editorTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setEditorTab(t.id)}
                  className={`min-h-[40px] px-1 rounded-[10px] text-[11.5px] sm:text-xs transition cursor-pointer truncate focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-theme-primary ${
                    active
                      ? 'bg-theme-surface text-theme-primary font-semibold shadow-xs border border-theme-border'
                      : 'text-theme-text-secondary hover:text-theme-text-primary'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Active Editor Card */}
          <div className="rounded-[14px] border border-theme-border bg-theme-surface p-3.5 max-h-[68vh] min-[1200px]:max-h-[70vh] overflow-y-auto">
            {editorTab === 'sections' && (
              <ModularSectionsEditor
                sections={draft.sections}
                repeatTopOnAllPages={draft.repeatTopOnAllPages}
                repeatBottomOnAllPages={Boolean(draft.repeatBottomOnAllPages)}
                onChangeSections={(nextSections) =>
                  updateDraft((prev) => ({
                    ...prev,
                    sections: nextSections,
                    dataSource: templateNeedsAttendance(
                      nextSections,
                      prev.tableConfig
                    )
                      ? 'attendance-summary'
                      : 'trainees',
                  }))
                }
                onToggleRepeatTop={(nextRepeat) =>
                  updateDraft((prev) => ({
                    ...prev,
                    repeatTopOnAllPages: nextRepeat,
                  }))
                }
                onToggleRepeatBottom={(nextRepeatBottom) =>
                  updateDraft((prev) => ({
                    ...prev,
                    repeatBottomOnAllPages: nextRepeatBottom,
                  }))
                }
                onOpenTableTab={() => setEditorTab('table')}
                onFocusTarget={setLastFocusTarget}
                onNotify={onNotify}
              />
            )}

            {editorTab === 'table' && hasTable && (
              <ModularTableEditor
                tableConfig={draft.tableConfig}
                onChangeTableConfig={(nextTbl) =>
                  updateDraft((prev) => ({
                    ...prev,
                    tableConfig: nextTbl,
                    dataSource: templateNeedsAttendance(prev.sections, nextTbl)
                      ? 'attendance-summary'
                      : 'trainees',
                  }))
                }
                onFocusTableColumnTarget={(colIndex, key) =>
                  setLastFocusTarget({ kind: 'table-col', colIndex, key })
                }
              />
            )}

            {editorTab === 'codes' && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-theme-text-primary">
                    মডুলার পেইজ ও পরিসংখ্যান কোড
                  </div>
                  <div className="divide-y divide-theme-border border-t border-b border-theme-border">
                    {EXTRA_MODULAR_CODES.map((ec) => (
                      <div
                        key={ec.key}
                        className="py-1.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <code className="inline-block font-mono text-[11.5px] font-medium bg-theme-primary-soft text-theme-primary px-1.5 py-0.5 rounded-md border border-theme-primary/20">
                            {`{{${ec.key}}}`}
                          </code>
                          <div className="text-[11px] text-theme-text-secondary truncate">
                            {ec.desc}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCopyCode(ec.key)}
                            className="min-h-[32px] px-2 rounded-lg border border-theme-border bg-theme-surface hover:bg-theme-surface-hover text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Copy size={11} />
                            <span>কপি</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleInsertCode(ec.key)}
                            className="min-h-[32px] px-2 rounded-lg border border-theme-primary/35 bg-theme-primary-soft text-theme-primary text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Plus size={11} />
                            <span>যোগ</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <BuilderCodesPanel
                  docContext={docContext}
                  sampleRowTokens={sampleRowTokens}
                  lastFocusTarget={mappedCodeFocusTarget}
                  customTargetLabel={customFocusLabel}
                  onCopyCode={handleCopyCode}
                  onInsertCode={handleInsertCode}
                />
              </div>
            )}

            {editorTab === 'page' && (
              <BuilderPageEditor
                page={draft.page}
                useBengaliDigits={draft.useBengaliDigits}
                onChangePage={(nextPage) =>
                  updateDraft((prev) => ({ ...prev, page: nextPage }))
                }
                onChangeUseBengaliDigits={(nextBn) =>
                  updateDraft((prev) => ({ ...prev, useBengaliDigits: nextBn }))
                }
                modularTopRepeat={{
                  value: draft.repeatTopOnAllPages,
                  onChange: (nextVal) =>
                    updateDraft((prev) => ({
                      ...prev,
                      repeatTopOnAllPages: nextVal,
                    })),
                }}
                modularBottomRepeat={{
                  value: Boolean(draft.repeatBottomOnAllPages),
                  onChange: (nextVal) =>
                    updateDraft((prev) => ({
                      ...prev,
                      repeatBottomOnAllPages: nextVal,
                    })),
                }}
              />
            )}
          </div>

          {/* Action Bar */}
          <div className="fixed left-0 right-0 bottom-0 z-30 bg-theme-surface/95 backdrop-blur-xs border-t border-theme-border px-3.5 py-2.5 pb-[calc(0.65rem+env(safe-area-inset-bottom,0px))] flex items-center gap-2 min-[1200px]:static min-[1200px]:bg-transparent min-[1200px]:backdrop-blur-none min-[1200px]:border-0 min-[1200px]:p-0">
            {selectedTemplateId && (
              <button
                type="button"
                disabled={saving || deleting}
                onClick={handleSaveAsNew}
                title="নতুন নামে আলাদা কপি সংরক্ষণ করুন"
                className="min-h-[46px] px-3 rounded-xl border border-theme-border bg-theme-surface hover:bg-theme-surface-hover text-theme-text-primary text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 transition disabled:opacity-50 cursor-pointer"
              >
                <CopyPlus size={15} />
                <span className="hidden sm:inline">কপি সেভ</span>
              </button>
            )}

            <button
              type="button"
              disabled={
                saving ||
                deleting ||
                (Boolean(selectedTemplateId) && !canModifySelected)
              }
              onClick={handleSaveTemplate}
              className="flex-1 min-h-[46px] px-4 rounded-xl border border-theme-border bg-theme-surface hover:bg-theme-surface-hover text-theme-text-primary text-sm font-medium inline-flex items-center justify-center gap-1.5 transition disabled:opacity-50 cursor-pointer"
            >
              {saving ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Save size={16} />
              )}
              <span>{selectedTemplateId ? 'আপডেট' : 'সংরক্ষণ'}</span>
            </button>

            <button
              type="button"
              onClick={handleTriggerPrint}
              className="flex-1 min-h-[46px] px-4 rounded-xl bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-fg text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Printer size={16} />
              <span>প্রিন্ট / PDF</span>
            </button>
          </div>
        </div>

        {/* RIGHT PANE: Paginated Modular Preview with Filter Icon Dropdown */}
        <div
          className={`${
            mobileView === 'pv' ? 'block' : 'hidden min-[1200px]:block'
          } min-w-0`}
        >
          <DocumentPrintFrame
            documentTitle={draft.name.trim() || 'মডুলার কাস্টম রিপোর্ট'}
            fileNamePrefix={safeFilePrefix}
            config={draft.page}
            defaultOrientation={draft.page.orientation}
            onConfigChange={handleFrameConfigChange}
            supportsSignatures={false}
            supportsGeneratedDate={false}
            canExport={canExport}
            modularSpec={modularSpec}
            measureKey={measureKey}
            printActionRef={printActionRef}
            onNotify={onNotify}
            toolbarLeftExtra={
              <BuilderDataFilterBar
                mode="dropdown"
                userProfile={userProfile}
                showMonthFilter={needsAttendance}
                institutes={institutes}
                trades={trades}
                batches={batches}
                filterInstitute={effectiveInstitute}
                onChangeInstitute={setFilterInstitute}
                filterTrade={filterTrade}
                onChangeTrade={setFilterTrade}
                filterBatch={effectiveBatch}
                onChangeBatch={setFilterBatch}
                statusFilter={statusFilter}
                onChangeStatus={setStatusFilter}
                selectedYear={selectedYear}
                selectedMonth={selectedMonth}
                onChangeYear={setSelectedYear}
                onChangeMonth={setSelectedMonth}
                reportDate={draft.reportDate || ''}
                todayIso={todayIso}
                onChangeReportDate={(nextDate) =>
                  updateDraft((prev) => ({
                    ...prev,
                    reportDate: nextDate,
                  }))
                }
                rowCount={reportRows.length}
                onResetFilters={handleResetFilters}
              />
            }
            extraDownloadItems={
              canExport && hasTable
                ? [
                    {
                      id: 'csv',
                      label: exportingCsv ? 'CSV তৈরি হচ্ছে...' : 'CSV স্প্রেডশিট (.csv)',
                      subtitle: 'Excel-এ খোলার উপযোগী',
                      icon: <FileSpreadsheet size={16} />,
                      disabled: exportingCsv,
                      onClick: handleExportCSV,
                    },
                  ]
                : []
            }
          />
        </div>
      </div>
    </div>
  );
};
