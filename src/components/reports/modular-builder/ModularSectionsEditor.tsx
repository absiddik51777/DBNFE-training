import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Copy,
  Image as ImageIcon,
  Plus,
  Repeat,
  Table2,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  ModularBlockType,
  ModularChartConfig,
  ModularChartDataSource,
  ModularChartPalette,
  ModularChartType,
  ModularColumnWidth,
  ModularReportColumn,
  ModularReportSection,
  ModularSectionType,
} from '../../../types';
import { toBn, toEnDigits } from '../../../lib/dateUtils';
import {
  DEFAULT_REPORT_LOGO_SIZE_PX,
  MAX_REPORT_LOGO_SIZE_PX,
  MIN_REPORT_LOGO_SIZE_PX,
  optimizeLogoFileToDataUrl,
  readSavedReportLogos,
  removeSavedReportLogo,
  SavedReportLogo,
  saveReportLogoPreset,
} from '../../../lib/reportLogoUtils';
import { CodeAutocompleteField } from '../custom-builder/CodeAutocompleteField';
import {
  CHART_DATA_SOURCE_OPTIONS,
  CHART_PALETTES,
  CHART_TYPE_OPTIONS,
  createDefaultColumn,
  createDefaultSection,
  getDefaultChartConfig,
  MODULAR_BLOCK_TYPE_OPTIONS,
  MODULAR_SECTION_TYPES,
} from './modularCatalog';

export type ModularFocusTarget =
  | {
      kind: 'modular-col';
      sectionIndex: number;
      colIndex: number;
      key: 'text' | 'memoValue' | 'sigLabel' | 'sigName' | 'sigDesignation';
    }
  | {
      kind: 'table-col';
      colIndex: number;
      key: 'label' | 'text';
    };

interface ModularSectionsEditorProps {
  sections: ModularReportSection[];
  repeatTopOnAllPages: boolean;
  repeatBottomOnAllPages: boolean;
  onChangeSections: (next: ModularReportSection[]) => void;
  onToggleRepeatTop: (next: boolean) => void;
  onToggleRepeatBottom: (next: boolean) => void;
  onOpenTableTab: () => void;
  onFocusTarget?: (target: ModularFocusTarget) => void;
  onNotify?: (toast: { type: 'success' | 'error'; message: string }) => void;
}

const SECTION_TYPE_META = Object.fromEntries(
  MODULAR_SECTION_TYPES.map((m) => [m.type, m])
) as Record<ModularSectionType, (typeof MODULAR_SECTION_TYPES)[number]>;

const BLOCK_LABEL = Object.fromEntries(
  MODULAR_BLOCK_TYPE_OPTIONS.map((b) => [b.type, b.labelBn])
) as Record<ModularBlockType, string>;

const WIDTH_PERCENT_LABELS: Record<ModularColumnWidth, string> = {
  1: '১/৬ (১৭%)',
  2: '২/৬ (৩৩%)',
  3: '৩/৬ (৫০%)',
  4: '৪/৬ (৬৭%)',
  5: '৫/৬ (৮৩%)',
  6: '৬/৬ (১০০%)',
};

const BG_SWATCHES: ReadonlyArray<{ hex: string; label: string }> = [
  { hex: '', label: 'স্বচ্ছ' },
  { hex: '#f8fafc', label: 'হালকা ধূসর' },
  { hex: '#f0fdf4', label: 'হালকা সবুজ' },
  { hex: '#eff6ff', label: 'হালকা নীল' },
  { hex: '#fefce8', label: 'হালকা হলুদ' },
];

export const ModularSectionsEditor: React.FC<ModularSectionsEditorProps> = ({
  sections,
  repeatTopOnAllPages,
  repeatBottomOnAllPages,
  onChangeSections,
  onToggleRepeatTop,
  onToggleRepeatBottom,
  onOpenTableTab,
  onFocusTarget,
  onNotify,
}) => {
  const [expandedSectionId, setExpandedSectionId] = useState<string>(
    () => sections[0]?.id || ''
  );
  const [savedLogos, setSavedLogos] = useState<SavedReportLogo[]>(() =>
    readSavedReportLogos()
  );
  const [uploadingColId, setUploadingColId] = useState<string | null>(null);

  useEffect(() => {
    if (sections.length > 0 && !sections.some((s) => s.id === expandedSectionId)) {
      setExpandedSectionId(sections[0].id);
    }
  }, [sections, expandedSectionId]);

  const hasTopSection = sections.some((s) => s.type === 'top');
  const hasBottomSection = sections.some((s) => s.type === 'bottom');

  const updateSection = (
    sectionId: string,
    updater: (sec: ModularReportSection) => ModularReportSection
  ) => {
    onChangeSections(sections.map((s) => (s.id === sectionId ? updater(s) : s)));
  };

  const handleAddSection = (type: ModularSectionType, withTable = false, withChart = false) => {
    if (sections.length >= 25) {
      onNotify?.({ type: 'error', message: 'সর্বোচ্চ ২৫টি সেকশন যোগ করা যাবে।' });
      return;
    }
    const sec = createDefaultSection(
      type,
      withTable ? 'টেবিল সেকশন' : withChart ? 'চার্ট ও বিশ্লেষণ' : undefined
    );
    if (withTable) {
      sec.columns = [createDefaultColumn('table', 6, '_t')];
    } else if (withChart) {
      sec.columns = [createDefaultColumn('chart', 6, '_ch')];
    }
    onChangeSections([...sections, sec]);
    setExpandedSectionId(sec.id);
    if (withTable) {
      onNotify?.({
        type: 'success',
        message: 'টেবিল যোগ হয়েছে! এখন উপরের "টেবিল" ট্যাব থেকে কলাম সেট করুন।',
      });
    }
  };

  const handleDuplicateSection = (sec: ModularReportSection) => {
    if (sections.length >= 25) return;
    const now = Date.now();
    const copy: ModularReportSection = {
      ...sec,
      id: `msec_${now}_${Math.random().toString(36).slice(2, 5)}`,
      title: `${sec.title} (কপি)`,
      columns: sec.columns.map((c, idx) => ({
        ...c,
        id: `mcol_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        ...(c.chart
          ? {
              chart: {
                ...c.chart,
                customSeries: c.chart.customSeries?.map((p) => ({ ...p })),
              },
            }
          : {}),
      })),
    };
    const idx = sections.findIndex((s) => s.id === sec.id);
    const next = [...sections];
    next.splice(idx + 1, 0, copy);
    onChangeSections(next);
    setExpandedSectionId(copy.id);
  };

  const handleDeleteSection = (sectionId: string) => {
    if (sections.length <= 1) return;
    onChangeSections(sections.filter((s) => s.id !== sectionId));
  };

  const handleMoveSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    onChangeSections(next);
  };

  const handleAddColumn = (sectionId: string, blockType: ModularBlockType = 'text') => {
    updateSection(sectionId, (sec) => {
      if (sec.columns.length >= 12) return sec;
      const defaultWidth: ModularColumnWidth =
        blockType === 'table' ? 6 : blockType === 'chart' ? 3 : 3;
      return {
        ...sec,
        columns: [...sec.columns, createDefaultColumn(blockType, defaultWidth)],
      };
    });
  };

  const handleMoveColumn = (sectionId: string, colIdx: number, dir: -1 | 1) => {
    updateSection(sectionId, (sec) => {
      const target = colIdx + dir;
      if (target < 0 || target >= sec.columns.length) return sec;
      const cols = [...sec.columns];
      const [moved] = cols.splice(colIdx, 1);
      cols.splice(target, 0, moved);
      return { ...sec, columns: cols };
    });
  };

  const handleRemoveColumn = (sectionId: string, colId: string) => {
    updateSection(sectionId, (sec) => {
      if (sec.columns.length <= 1) return sec;
      return { ...sec, columns: sec.columns.filter((c) => c.id !== colId) };
    });
  };

  const updateColumn = (
    sectionId: string,
    colId: string,
    patch: Partial<ModularReportColumn>
  ) => {
    updateSection(sectionId, (sec) => ({
      ...sec,
      columns: sec.columns.map((c) => (c.id === colId ? { ...c, ...patch } : c)),
    }));
  };

  const handleChangeBlockType = (
    sectionId: string,
    col: ModularReportColumn,
    nextType: ModularBlockType
  ) => {
    const templateCol = createDefaultColumn(nextType, col.width);
    const merged: ModularReportColumn = {
      ...templateCol,
      id: col.id,
      width:
        nextType === 'table'
          ? 6
          : nextType === 'chart' && col.width < 3
          ? 3
          : col.width,
    };
    updateColumn(sectionId, col.id, merged);
    if (nextType === 'table') {
      onNotify?.({
        type: 'success',
        message: 'টেবিল যুক্ত হয়েছে — "টেবিল" ট্যাব থেকে কলাম কাস্টমাইজ করুন।',
      });
    }
  };

  const handleUploadColumnImage = async (
    sectionId: string,
    colId: string,
    file?: File | null
  ) => {
    if (!file) return;
    setUploadingColId(colId);
    try {
      const dataUrl = await optimizeLogoFileToDataUrl(file);
      updateColumn(sectionId, colId, { imageUrl: dataUrl });
      const nextLogos = saveReportLogoPreset({
        label: file.name || 'লোগো',
        url: dataUrl,
      });
      setSavedLogos(nextLogos);
      onNotify?.({ type: 'success', message: 'ছবি/লোগো সফলভাবে যুক্ত হয়েছে।' });
    } catch (err: unknown) {
      onNotify?.({
        type: 'error',
        message: err instanceof Error ? err.message : 'ছবি আপলোড ব্যর্থ হয়েছে।',
      });
    } finally {
      setUploadingColId(null);
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Top & Bottom Repeat Toggle Banners */}
      {(hasTopSection || hasBottomSection) && (
        <div className="space-y-2">
          {hasTopSection && (
            <div className="rounded-[12px] border border-theme-primary/30 bg-theme-primary-soft/45 px-3 py-2.5 flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-theme-text-primary flex items-center gap-1.5">
                  <Repeat size={13} className="text-theme-primary shrink-0" />
                  <span>Top (শিরোনাম) সব পেইজে রিপিট</span>
                </div>
                <div className="text-[11px] text-theme-text-secondary leading-snug mt-0.5">
                  চালু থাকলে শিরোনাম ও অন্যান্য অংশ সব পেইজে রিপিট হবে, তবে স্মারক ও তারিখ শুধু ১ম পেইজেই থাকবে
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={repeatTopOnAllPages}
                onClick={() => onToggleRepeatTop(!repeatTopOnAllPages)}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-theme-primary ${
                  repeatTopOnAllPages
                    ? 'bg-theme-primary border-theme-primary'
                    : 'bg-theme-surface-subtle border-theme-border'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition ${
                    repeatTopOnAllPages ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          )}

          {hasBottomSection && (
            <div className="rounded-[12px] border border-theme-primary/30 bg-theme-primary-soft/45 px-3 py-2.5 flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-theme-text-primary flex items-center gap-1.5">
                  <Repeat size={13} className="text-theme-primary shrink-0" />
                  <span>Bottom (স্বাক্ষর) প্রতি পেইজে রিপিট</span>
                </div>
                <div className="text-[11px] text-theme-text-secondary leading-snug mt-0.5">
                  চালু থাকলে স্বাক্ষর এলাকা প্রতিটি পেইজে দেখাবে; বন্ধ থাকলে শুধু রিপোর্টের শেষে দেখাবে
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={repeatBottomOnAllPages}
                onClick={() => onToggleRepeatBottom(!repeatBottomOnAllPages)}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-theme-primary ${
                  repeatBottomOnAllPages
                    ? 'bg-theme-primary border-theme-primary'
                    : 'bg-theme-surface-subtle border-theme-border'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition ${
                    repeatBottomOnAllPages ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Quick Section Add Toolbar */}
      <div className="rounded-[12px] border border-theme-border bg-theme-surface-subtle p-2.5 space-y-2">
        <div className="text-[11.5px] font-semibold text-theme-text-primary">
          নতুন সেকশন যোগ করুন:
        </div>
        <div className="flex flex-wrap gap-1.5">
          {MODULAR_SECTION_TYPES.map((st) => (
            <button
              key={st.type}
              type="button"
              onClick={() => handleAddSection(st.type)}
              className="min-h-[34px] px-2.5 rounded-lg border border-theme-border bg-theme-surface hover:bg-theme-surface-hover text-xs font-medium text-theme-text-primary inline-flex items-center gap-1 transition cursor-pointer"
            >
              <Plus size={12} className="text-theme-primary" />
              <span>{st.shortLabelBn}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleAddSection('body', true, false)}
            className="min-h-[34px] px-2.5 rounded-lg border border-theme-primary/40 bg-theme-primary-soft text-theme-primary hover:opacity-90 text-xs font-semibold inline-flex items-center gap-1 transition cursor-pointer"
          >
            <Table2 size={12} />
            <span>+ টেবিল</span>
          </button>
          <button
            type="button"
            onClick={() => handleAddSection('body', false, true)}
            className="min-h-[34px] px-2.5 rounded-lg border border-theme-primary/40 bg-theme-primary-soft text-theme-primary hover:opacity-90 text-xs font-semibold inline-flex items-center gap-1 transition cursor-pointer"
          >
            <BarChart3 size={12} />
            <span>+ চার্ট</span>
          </button>
        </div>
      </div>

      {/* Section Accordion List */}
      <div className="space-y-2.5">
        {sections.map((sec, sIdx) => {
          const isOpen = expandedSectionId === sec.id;
          const meta = SECTION_TYPE_META[sec.type] || SECTION_TYPE_META.body;
          const colWidthSum = sec.columns.reduce(
            (sum, c) => sum + (Number(c.width) || 0),
            0
          );

          return (
            <div
              key={sec.id}
              className={`rounded-[12px] border transition ${
                isOpen
                  ? 'border-theme-primary bg-theme-surface shadow-xs'
                  : 'border-theme-border bg-theme-surface-subtle'
              }`}
            >
              {/* Section Header Row */}
              <div className="px-3 py-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setExpandedSectionId(isOpen ? '' : sec.id)}
                  className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
                >
                  <span className="w-6 h-6 rounded-md bg-theme-primary-soft text-theme-primary text-xs font-bold grid place-items-center shrink-0 tabular-nums">
                    {toBn(sIdx + 1)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-sm font-semibold text-theme-text-primary truncate">
                      {sec.title || meta.shortLabelBn}
                    </div>
                    <div className="text-[11px] text-theme-text-secondary flex flex-wrap items-center gap-x-2">
                      <span className="font-medium text-theme-primary">
                        {meta.shortLabelBn}
                      </span>
                      <span>· {toBn(sec.columns.length)} কলাম</span>
                      {sec.type === 'header' || sec.type === 'footer' ? (
                        <span>· সব পেইজে রিপিট</span>
                      ) : sec.type === 'top' ? (
                        <span>
                          · {repeatTopOnAllPages ? 'সব পেইজে রিপিট (স্মারক ও তারিখ বাদে)' : 'শুধু ১ম পেইজে'}
                        </span>
                      ) : sec.type === 'bottom' ? (
                        <span>
                          · {repeatBottomOnAllPages ? 'প্রতি পেইজে রিপিট' : 'শুধু রিপোর্ট শেষে'}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  {isOpen ? (
                    <ChevronUp size={16} className="text-theme-text-secondary shrink-0" />
                  ) : (
                    <ChevronDown size={16} className="text-theme-text-secondary shrink-0" />
                  )}
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleMoveSection(sIdx, -1)}
                    disabled={sIdx === 0}
                    aria-label="সেকশন উপরে নিন"
                    className="w-8 h-8 rounded-lg border border-theme-border bg-theme-surface hover:bg-theme-surface-hover text-theme-text-secondary inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMoveSection(sIdx, 1)}
                    disabled={sIdx === sections.length - 1}
                    aria-label="সেকশন নিচে নিন"
                    className="w-8 h-8 rounded-lg border border-theme-border bg-theme-surface hover:bg-theme-surface-hover text-theme-text-secondary inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDuplicateSection(sec)}
                    aria-label="সেকশন ডুপ্লিকেট করুন"
                    title="সেকশন কপি করুন"
                    className="w-8 h-8 rounded-lg border border-theme-border bg-theme-surface hover:bg-theme-surface-hover text-theme-text-secondary inline-flex items-center justify-center cursor-pointer"
                  >
                    <Copy size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSection(sec.id)}
                    disabled={sections.length <= 1}
                    aria-label="সেকশন মুছুন"
                    className="w-8 h-8 rounded-lg border border-theme-border bg-theme-surface hover:bg-theme-danger-soft text-theme-danger inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              {/* Expanded Section Body */}
              {isOpen && (
                <div className="border-t border-theme-border p-3 space-y-3.5">
                  {/* Section Title & Type */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-theme-text-secondary mb-1">
                        সেকশনের নাম
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={sec.title}
                        onChange={(e) =>
                          updateSection(sec.id, (s) => ({ ...s, title: e.target.value }))
                        }
                        className="w-full min-h-[40px] px-3 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs sm:text-sm text-theme-text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-theme-primary"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-theme-text-secondary mb-1">
                        সেকশন টাইপ
                      </label>
                      <select
                        value={sec.type}
                        onChange={(e) =>
                          updateSection(sec.id, (s) => ({
                            ...s,
                            type: e.target.value as ModularSectionType,
                          }))
                        }
                        className="w-full min-h-[40px] px-2.5 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs sm:text-sm text-theme-text-primary cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-theme-primary"
                      >
                        {MODULAR_SECTION_TYPES.map((st) => (
                          <option key={st.type} value={st.type}>
                            {st.labelBn}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Top Section Inline Toggle */}
                  {sec.type === 'top' && (
                    <label className="min-h-[40px] px-3 py-1.5 rounded-xl border border-theme-primary/30 bg-theme-primary-soft/35 flex items-center justify-between gap-2 cursor-pointer select-none">
                      <div>
                        <div className="text-xs font-medium text-theme-text-primary">
                          এই Top (শিরোনাম) সব পেইজে রিপিট হবে
                        </div>
                        <div className="text-[10.5px] text-theme-text-secondary">
                          স্মারক ও তারিখ শুধু ১ম পেইজেই থাকবে, বাকিগুলো রিপিট হবে
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={repeatTopOnAllPages}
                        onChange={(e) => onToggleRepeatTop(e.target.checked)}
                        className="w-4.5 h-4.5 accent-theme-primary rounded cursor-pointer shrink-0"
                      />
                    </label>
                  )}

                  {/* Bottom Section Inline Toggle */}
                  {sec.type === 'bottom' && (
                    <label className="min-h-[40px] px-3 py-1.5 rounded-xl border border-theme-primary/30 bg-theme-primary-soft/35 flex items-center justify-between gap-2 cursor-pointer select-none">
                      <div>
                        <div className="text-xs font-medium text-theme-text-primary">
                          স্বাক্ষর এলাকা (Bottom) প্রতি পেইজে রিপিট হবে
                        </div>
                        <div className="text-[10.5px] text-theme-text-secondary">
                          বন্ধ থাকলে শুধু রিপোর্টের শেষ পৃষ্ঠায় দেখাবে
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={repeatBottomOnAllPages}
                        onChange={(e) => onToggleRepeatBottom(e.target.checked)}
                        className="w-4.5 h-4.5 accent-theme-primary rounded cursor-pointer shrink-0"
                      />
                    </label>
                  )}

                  {/* Section Spacing & Borders */}
                  <div className="rounded-xl border border-theme-border bg-theme-surface-subtle p-2.5 space-y-2.5">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] text-theme-text-secondary mb-1 tabular-nums">
                          কলামের ফাঁক: {toBn(sec.gapPx)}px
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={24}
                          step={2}
                          value={sec.gapPx}
                          onChange={(e) =>
                            updateSection(sec.id, (s) => ({
                              ...s,
                              gapPx: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-theme-primary cursor-pointer"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-theme-text-secondary mb-1 tabular-nums">
                          উপর-নিচ প্যাডিং: {toBn(sec.paddingY)}px
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={24}
                          step={2}
                          value={sec.paddingY}
                          onChange={(e) =>
                            updateSection(sec.id, (s) => ({
                              ...s,
                              paddingY: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-theme-primary cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(sec.borderTop)}
                          onChange={(e) =>
                            updateSection(sec.id, (s) => ({
                              ...s,
                              borderTop: e.target.checked,
                            }))
                          }
                          className="w-4 h-4 accent-theme-primary rounded"
                        />
                        <span>উপরে দাগ</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(sec.borderBottom)}
                          onChange={(e) =>
                            updateSection(sec.id, (s) => ({
                              ...s,
                              borderBottom: e.target.checked,
                            }))
                          }
                          className="w-4 h-4 accent-theme-primary rounded"
                        />
                        <span>নিচে দাগ</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(sec.borderBox)}
                          onChange={(e) =>
                            updateSection(sec.id, (s) => ({
                              ...s,
                              borderBox: e.target.checked,
                            }))
                          }
                          className="w-4 h-4 accent-theme-primary rounded"
                        />
                        <span>চারপাশে বর্ডার</span>
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="text-[11px] text-theme-text-secondary mr-1">
                        পটভূমি:
                      </span>
                      {BG_SWATCHES.map((sw) => {
                        const active = (sec.backgroundHex || '') === sw.hex;
                        return (
                          <button
                            key={sw.label}
                            type="button"
                            onClick={() =>
                              updateSection(sec.id, (s) => ({
                                ...s,
                                backgroundHex: sw.hex,
                              }))
                            }
                            className={`px-2 py-0.5 rounded-md border text-[11px] inline-flex items-center gap-1 cursor-pointer ${
                              active
                                ? 'border-theme-primary bg-theme-surface font-semibold'
                                : 'border-theme-border bg-theme-surface text-theme-text-secondary'
                            }`}
                          >
                            <span
                              className="w-3 h-3 rounded-xs border border-slate-400"
                              style={{ backgroundColor: sw.hex || '#ffffff' }}
                            />
                            <span>{sw.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Bootstrap 6-col Grid Overview Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-theme-text-secondary">
                      <span>সেকশনের কলামসমূহ (৬-কলাম গ্রিড)</span>
                      <span className="tabular-nums">মোট প্রস্থ: {toBn(colWidthSum)} / ৬</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {sec.columns.map((c, ci) => (
                        <span
                          key={c.id}
                          style={{ width: `calc(${(c.width / 6) * 100}% - 4px)` }}
                          className="min-w-[44px] px-1.5 py-1 rounded bg-theme-primary-soft/60 border border-theme-primary/30 text-[10.5px] font-medium text-theme-primary text-center truncate tabular-nums"
                        >
                          {toBn(ci + 1)}. {BLOCK_LABEL[c.blockType]} ({toBn(c.width)})
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Column Cards */}
                  <div className="space-y-2.5">
                    {sec.columns.map((col, cIdx) => (
                      <div
                        key={col.id}
                        className="rounded-xl border border-theme-border bg-theme-surface-subtle p-2.5 space-y-2.5"
                      >
                        {/* Column Header + Move/Delete */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="px-2 py-0.5 rounded-md bg-theme-primary-soft text-theme-primary text-[11px] font-semibold tabular-nums">
                              কলাম {toBn(cIdx + 1)}
                            </span>
                            <span className="text-xs font-medium text-theme-text-primary truncate">
                              {WIDTH_PERCENT_LABELS[col.width]}
                            </span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleMoveColumn(sec.id, cIdx, -1)}
                              disabled={cIdx === 0}
                              aria-label="কলাম বামে নিন"
                              className="w-7 h-7 rounded-lg border border-theme-border bg-theme-surface hover:bg-theme-surface-hover text-theme-text-secondary inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
                            >
                              <ArrowLeft size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveColumn(sec.id, cIdx, 1)}
                              disabled={cIdx === sec.columns.length - 1}
                              aria-label="কলাম ডানে নিন"
                              className="w-7 h-7 rounded-lg border border-theme-border bg-theme-surface hover:bg-theme-surface-hover text-theme-text-secondary inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
                            >
                              <ArrowRight size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveColumn(sec.id, col.id)}
                              disabled={sec.columns.length <= 1}
                              aria-label="কলাম মুছুন"
                              className="w-7 h-7 rounded-lg border border-theme-border bg-theme-surface hover:bg-theme-danger-soft text-theme-danger inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>

                        {/* 1-6 Width Selector + Block Type */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <span className="block text-[11px] text-theme-text-secondary mb-1">
                              কলাম প্রস্থ (১ – ৬)
                            </span>
                            <div className="grid grid-cols-6 gap-1">
                              {([1, 2, 3, 4, 5, 6] as ModularColumnWidth[]).map((w) => {
                                const active = col.width === w;
                                return (
                                  <button
                                    key={w}
                                    type="button"
                                    onClick={() =>
                                      updateColumn(sec.id, col.id, { width: w })
                                    }
                                    className={`min-h-[36px] rounded-lg border text-xs font-semibold tabular-nums transition cursor-pointer ${
                                      active
                                        ? 'bg-theme-primary text-theme-primary-fg border-theme-primary'
                                        : 'bg-theme-surface text-theme-text-primary border-theme-border hover:bg-theme-surface-hover'
                                    }`}
                                  >
                                    {toBn(w)}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div>
                            <label className="block text-[11px] text-theme-text-secondary mb-1">
                              ব্লকের ধরন
                            </label>
                            <select
                              value={col.blockType}
                              onChange={(e) =>
                                handleChangeBlockType(
                                  sec.id,
                                  col,
                                  e.target.value as ModularBlockType
                                )
                              }
                              className="w-full min-h-[36px] px-2.5 rounded-lg bg-theme-surface border border-theme-border text-xs font-medium text-theme-text-primary cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-theme-primary"
                            >
                              {MODULAR_BLOCK_TYPE_OPTIONS.map((opt) => (
                                <option key={opt.type} value={opt.type}>
                                  {opt.labelBn}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* Alignment & Vertical Alignment */}
                        {col.blockType !== 'divider' && col.blockType !== 'table' && (
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[11px] text-theme-text-secondary mb-1">
                                আনুভূমিক অবস্থান
                              </label>
                              <select
                                value={col.align}
                                onChange={(e) =>
                                  updateColumn(sec.id, col.id, {
                                    align: e.target.value as 'left' | 'center' | 'right',
                                  })
                                }
                                className="w-full min-h-[36px] px-2.5 rounded-lg bg-theme-surface border border-theme-border text-xs text-theme-text-primary cursor-pointer"
                              >
                                <option value="left">বামে</option>
                                <option value="center">মাঝে</option>
                                <option value="right">ডানে</option>
                              </select>
                            </div>

                            <div>
                              <label className="block text-[11px] text-theme-text-secondary mb-1">
                                উল্লম্ব অবস্থান
                              </label>
                              <select
                                value={col.verticalAlign || 'top'}
                                onChange={(e) =>
                                  updateColumn(sec.id, col.id, {
                                    verticalAlign: e.target.value as
                                      | 'top'
                                      | 'middle'
                                      | 'bottom',
                                  })
                                }
                                className="w-full min-h-[36px] px-2.5 rounded-lg bg-theme-surface border border-theme-border text-xs text-theme-text-primary cursor-pointer"
                              >
                                <option value="top">উপরে</option>
                                <option value="middle">মাঝামাঝি</option>
                                <option value="bottom">নিচে</option>
                              </select>
                            </div>
                          </div>
                        )}

                        {/* BLOCK-SPECIFIC SETTINGS */}
                        {col.blockType === 'text' && (
                          <div className="space-y-2 pt-1 border-t border-theme-border/60">
                            <div>
                              <label className="block text-[11px] text-theme-text-secondary mb-1">
                                টেক্সট / বিষয়বস্তু —{' '}
                                <code className="font-mono">{'{{'}</code> লিখে ডাটা কোড বসান
                              </label>
                              <CodeAutocompleteField
                                multiline
                                rows={3}
                                maxLength={2000}
                                scope="all"
                                value={col.text || ''}
                                onFocus={() =>
                                  onFocusTarget?.({
                                    kind: 'modular-col',
                                    sectionIndex: sIdx,
                                    colIndex: cIdx,
                                    key: 'text',
                                  })
                                }
                                onChangeValue={(val) =>
                                  updateColumn(sec.id, col.id, { text: val })
                                }
                                placeholder="যেকোনো লেখা বা {{institute}}, {{trade}}, {{total}} লিখুন"
                                className="w-full px-3 py-2 rounded-xl bg-theme-surface border border-theme-border text-xs sm:text-sm text-theme-text-primary leading-relaxed resize-y focus:outline-none focus-visible:ring-2 focus-visible:ring-theme-primary"
                              />
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <label className="block text-[10.5px] text-theme-text-secondary mb-1">
                                  ফন্ট আকার
                                </label>
                                <select
                                  value={String(col.fontSizeScale || 1)}
                                  onChange={(e) =>
                                    updateColumn(sec.id, col.id, {
                                      fontSizeScale: Number(e.target.value),
                                    })
                                  }
                                  className="w-full min-h-[36px] px-2 rounded-lg bg-theme-surface border border-theme-border text-xs text-theme-text-primary cursor-pointer"
                                >
                                  <option value="0.8">ছোট (৮০%)</option>
                                  <option value="0.9">মাঝারি-ছোট</option>
                                  <option value="1">স্বাভাবিক</option>
                                  <option value="1.15">বড় (১১৫%)</option>
                                  <option value="1.35">শিরোনাম (১৩৫%)</option>
                                  <option value="1.6">বড় শিরোনাম</option>
                                </select>
                              </div>

                              <div>
                                <label className="block text-[10.5px] text-theme-text-secondary mb-1">
                                  ফন্ট পুরুত্ব
                                </label>
                                <select
                                  value={col.fontWeight || 'normal'}
                                  onChange={(e) =>
                                    updateColumn(sec.id, col.id, {
                                      fontWeight: e.target.value as
                                        | 'normal'
                                        | 'medium'
                                        | 'semibold'
                                        | 'bold',
                                    })
                                  }
                                  className="w-full min-h-[36px] px-2 rounded-lg bg-theme-surface border border-theme-border text-xs text-theme-text-primary cursor-pointer"
                                >
                                  <option value="normal">সাধারণ</option>
                                  <option value="medium">মাঝারি</option>
                                  <option value="semibold">সেমি-বোল্ড</option>
                                  <option value="bold">বোল্ড</option>
                                </select>
                              </div>

                              <div>
                                <label className="block text-[10.5px] text-theme-text-secondary mb-1">
                                  বক্স স্টাইল
                                </label>
                                <select
                                  value={col.boxStyle || 'none'}
                                  onChange={(e) =>
                                    updateColumn(sec.id, col.id, {
                                      boxStyle: e.target.value as
                                        | 'none'
                                        | 'underline'
                                        | 'pill-box'
                                        | 'bordered',
                                    })
                                  }
                                  className="w-full min-h-[36px] px-2 rounded-lg bg-theme-surface border border-theme-border text-xs text-theme-text-primary cursor-pointer"
                                >
                                  <option value="none">সাধারণ</option>
                                  <option value="pill-box">ব্যানার বক্স</option>
                                  <option value="bordered">কার্ড বর্ডার</option>
                                  <option value="underline">নিচে দাগ</option>
                                </select>
                              </div>
                            </div>
                          </div>
                        )}

                        {col.blockType === 'image' && (
                          <div className="space-y-2 pt-1 border-t border-theme-border/60">
                            <div className="flex flex-wrap items-center gap-2">
                              <label className="min-h-[38px] px-3 rounded-lg bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-fg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition">
                                <Upload size={14} />
                                <span>
                                  {uploadingColId === col.id
                                    ? 'প্রসেস হচ্ছে...'
                                    : 'ছবি / লোগো আপলোড'}
                                </span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) => {
                                    void handleUploadColumnImage(
                                      sec.id,
                                      col.id,
                                      e.target.files?.[0]
                                    );
                                    e.target.value = '';
                                  }}
                                />
                              </label>

                              {col.imageUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateColumn(sec.id, col.id, { imageUrl: '' })
                                  }
                                  className="min-h-[38px] px-2.5 rounded-lg border border-theme-danger-border text-theme-danger text-xs font-medium cursor-pointer"
                                >
                                  ছবি সরান
                                </button>
                              )}
                            </div>

                            <input
                              type="url"
                              value={
                                col.imageUrl?.startsWith('data:') ? '' : col.imageUrl || ''
                              }
                              onChange={(e) =>
                                updateColumn(sec.id, col.id, { imageUrl: e.target.value })
                              }
                              placeholder="অথবা ছবির লিংক দিন (https://...)"
                              className="w-full min-h-[38px] px-3 rounded-lg bg-theme-surface border border-theme-border text-xs text-theme-text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-theme-primary"
                            />

                            <div>
                              <label className="block text-[11px] text-theme-text-secondary mb-1 tabular-nums">
                                লোগোর আকার:{' '}
                                {toBn(col.imageSizePx || DEFAULT_REPORT_LOGO_SIZE_PX)} px
                              </label>
                              <input
                                type="range"
                                min={MIN_REPORT_LOGO_SIZE_PX}
                                max={MAX_REPORT_LOGO_SIZE_PX}
                                step={2}
                                value={col.imageSizePx || DEFAULT_REPORT_LOGO_SIZE_PX}
                                onChange={(e) =>
                                  updateColumn(sec.id, col.id, {
                                    imageSizePx: Number(e.target.value),
                                  })
                                }
                                className="w-full accent-theme-primary cursor-pointer"
                              />
                            </div>

                            {savedLogos.length > 0 && (
                              <div className="space-y-1">
                                <div className="text-[11px] text-theme-text-secondary flex items-center gap-1">
                                  <ImageIcon size={12} />
                                  <span>সংরক্ষিত লোগো থেকে বাছুন:</span>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {savedLogos.map((lg) => (
                                    <div
                                      key={lg.id}
                                      className="inline-flex items-center rounded-lg border border-theme-border bg-theme-surface overflow-hidden"
                                    >
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateColumn(sec.id, col.id, { imageUrl: lg.url })
                                        }
                                        className="px-2 py-1 inline-flex items-center gap-1.5 text-[11px] hover:bg-theme-surface-hover cursor-pointer"
                                      >
                                        <img
                                          src={lg.url}
                                          alt={lg.label}
                                          className="w-5 h-5 object-contain"
                                        />
                                        <span className="max-w-[72px] truncate">
                                          {lg.label}
                                        </span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setSavedLogos(removeSavedReportLogo(lg.id))
                                        }
                                        aria-label="লোগো মুছুন"
                                        className="px-1.5 py-1 text-theme-text-muted hover:text-theme-danger cursor-pointer"
                                      >
                                        ×
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {col.blockType === 'memo-date' && (
                          <div className="space-y-2 pt-1 border-t border-theme-border/60">
                            <div>
                              <label className="block text-[11px] text-theme-text-secondary mb-1">
                                প্রদর্শনের ধরন
                              </label>
                              <select
                                value={col.memoDateMode || 'dual-date'}
                                onChange={(e) =>
                                  updateColumn(sec.id, col.id, {
                                    memoDateMode: e.target.value as
                                      | 'memo'
                                      | 'dual-date'
                                      | 'page-number',
                                  })
                                }
                                className="w-full min-h-[38px] px-2.5 rounded-lg bg-theme-surface border border-theme-border text-xs text-theme-text-primary cursor-pointer"
                              >
                                <option value="memo">সরকারি স্মারক নম্বর</option>
                                <option value="dual-date">
                                  বঙ্গাব্দ + খ্রিস্টাব্দ তারিখ (স্ট্যাক)
                                </option>
                                <option value="page-number">পৃষ্ঠা নম্বর (পৃষ্ঠা X / Y)</option>
                              </select>
                            </div>

                            {col.memoDateMode === 'memo' && (
                              <div className="grid grid-cols-3 gap-2">
                                <div>
                                  <label className="block text-[10.5px] text-theme-text-secondary mb-1">
                                    শুরুর শব্দ
                                  </label>
                                  <input
                                    type="text"
                                    maxLength={60}
                                    value={col.memoPrefix ?? 'নম্বর:'}
                                    onChange={(e) =>
                                      updateColumn(sec.id, col.id, {
                                        memoPrefix: e.target.value,
                                      })
                                    }
                                    className="w-full min-h-[38px] px-2.5 rounded-lg bg-theme-surface border border-theme-border text-xs text-theme-text-primary"
                                  />
                                </div>
                                <div className="col-span-2">
                                  <label className="block text-[10.5px] text-theme-text-secondary mb-1">
                                    স্মারক নম্বর
                                  </label>
                                  <CodeAutocompleteField
                                    maxLength={200}
                                    scope="document"
                                    value={col.memoValue || ''}
                                    onFocus={() =>
                                      onFocusTarget?.({
                                        kind: 'modular-col',
                                        sectionIndex: sIdx,
                                        colIndex: cIdx,
                                        key: 'memoValue',
                                      })
                                    }
                                    onChangeValue={(val) =>
                                      updateColumn(sec.id, col.id, { memoValue: val })
                                    }
                                    placeholder="৩৮.০২.৬১০০.০০০.০০০.৯৯.০০০০.০০-০০০"
                                    className="w-full min-h-[38px] px-2.5 rounded-lg bg-theme-surface border border-theme-border text-xs text-theme-text-primary"
                                  />
                                </div>
                              </div>
                            )}

                            {col.memoDateMode === 'page-number' && (
                              <div>
                                <label className="block text-[10.5px] text-theme-text-secondary mb-1">
                                  পৃষ্ঠা নম্বর ফরম্যাট
                                </label>
                                <input
                                  type="text"
                                  maxLength={100}
                                  value={col.memoValue || 'পৃষ্ঠা {{page}} / {{totalPages}}'}
                                  onChange={(e) =>
                                    updateColumn(sec.id, col.id, { memoValue: e.target.value })
                                  }
                                  className="w-full min-h-[38px] px-2.5 rounded-lg bg-theme-surface border border-theme-border text-xs text-theme-text-primary"
                                />
                              </div>
                            )}
                          </div>
                        )}

                        {col.blockType === 'table' && (
                          <div className="pt-1 border-t border-theme-border/60 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs text-theme-text-secondary">
                              এখানে ডায়নামিক ডাটা টেবিল প্রদর্শিত হবে।
                            </span>
                            <button
                              type="button"
                              onClick={onOpenTableTab}
                              className="min-h-[36px] px-3 rounded-lg bg-theme-primary-soft border border-theme-primary/35 text-theme-primary text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
                            >
                              <Table2 size={13} />
                              <span>টেবিল সেটিংস ট্যাবে যান</span>
                            </button>
                          </div>
                        )}

                        {col.blockType === 'chart' && (() => {
                          const chart: ModularChartConfig =
                            col.chart || getDefaultChartConfig();
                          const updateChart = (patch: Partial<ModularChartConfig>) =>
                            updateColumn(sec.id, col.id, {
                              chart: { ...chart, ...patch },
                            });

                          return (
                            <div className="space-y-2.5 pt-1 border-t border-theme-border/60">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-[10.5px] text-theme-text-secondary mb-1">
                                    চার্টের ধরন
                                  </label>
                                  <select
                                    value={chart.chartType}
                                    onChange={(e) =>
                                      updateChart({
                                        chartType: e.target.value as ModularChartType,
                                      })
                                    }
                                    className="w-full min-h-[38px] px-2.5 rounded-lg bg-theme-surface border border-theme-border text-xs text-theme-text-primary cursor-pointer"
                                  >
                                    {CHART_TYPE_OPTIONS.map((o) => (
                                      <option key={o.value} value={o.value}>
                                        {o.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                <div>
                                  <label className="block text-[10.5px] text-theme-text-secondary mb-1">
                                    চার্টের তথ্যের উৎস
                                  </label>
                                  <select
                                    value={chart.dataSource}
                                    onChange={(e) =>
                                      updateChart({
                                        dataSource: e.target
                                          .value as ModularChartDataSource,
                                      })
                                    }
                                    className="w-full min-h-[38px] px-2.5 rounded-lg bg-theme-surface border border-theme-border text-xs text-theme-text-primary cursor-pointer"
                                  >
                                    {CHART_DATA_SOURCE_OPTIONS.map((o) => (
                                      <option key={o.value} value={o.value}>
                                        {o.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              </div>

                              <div>
                                <label className="block text-[10.5px] text-theme-text-secondary mb-1">
                                  চার্টের শিরোনাম
                                </label>
                                <input
                                  type="text"
                                  maxLength={150}
                                  value={chart.title}
                                  onChange={(e) => updateChart({ title: e.target.value })}
                                  placeholder="চার্টের শিরোনাম"
                                  className="w-full min-h-[38px] px-2.5 rounded-lg bg-theme-surface border border-theme-border text-xs text-theme-text-primary"
                                />
                              </div>

                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-[10.5px] text-theme-text-secondary mb-1">
                                    রঙের প্যালেট
                                  </label>
                                  <select
                                    value={chart.palette}
                                    onChange={(e) =>
                                      updateChart({
                                        palette: e.target.value as ModularChartPalette,
                                      })
                                    }
                                    className="w-full min-h-[38px] px-2.5 rounded-lg bg-theme-surface border border-theme-border text-xs text-theme-text-primary cursor-pointer"
                                  >
                                    {(
                                      Object.keys(CHART_PALETTES) as ModularChartPalette[]
                                    ).map((pk) => (
                                      <option key={pk} value={pk}>
                                        {CHART_PALETTES[pk].label}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                <div>
                                  <label className="block text-[10.5px] text-theme-text-secondary mb-1 tabular-nums">
                                    উচ্চতা: {toBn(chart.heightPx)}px
                                  </label>
                                  <input
                                    type="range"
                                    min={120}
                                    max={340}
                                    step={10}
                                    value={chart.heightPx}
                                    onChange={(e) =>
                                      updateChart({ heightPx: Number(e.target.value) })
                                    }
                                    className="w-full accent-theme-primary cursor-pointer mt-2"
                                  />
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-4 text-xs">
                                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={chart.showLegend}
                                    onChange={(e) =>
                                      updateChart({ showLegend: e.target.checked })
                                    }
                                    className="w-4 h-4 accent-theme-primary rounded"
                                  />
                                  <span>লিজেন্ড দেখান</span>
                                </label>
                                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={chart.showValues}
                                    onChange={(e) =>
                                      updateChart({ showValues: e.target.checked })
                                    }
                                    className="w-4 h-4 accent-theme-primary rounded"
                                  />
                                  <span>মান (সংখ্যা/%) দেখান</span>
                                </label>
                              </div>

                              {chart.dataSource === 'custom' && (
                                <div className="rounded-lg border border-theme-border bg-theme-surface p-2 space-y-1.5">
                                  <div className="text-[11px] font-medium text-theme-text-secondary">
                                    কাস্টম চার্ট ডাটা (সর্বোচ্চ ১২টি):
                                  </div>
                                  {(chart.customSeries || []).map((pt, pIdx) => (
                                    <div key={pIdx} className="flex items-center gap-1.5">
                                      <input
                                        type="text"
                                        maxLength={60}
                                        value={pt.label}
                                        placeholder="লেবেল"
                                        onChange={(e) => {
                                          const next = [...(chart.customSeries || [])];
                                          next[pIdx] = { ...pt, label: e.target.value };
                                          updateChart({ customSeries: next });
                                        }}
                                        className="flex-1 min-h-[34px] px-2 rounded-lg bg-theme-surface-subtle border border-theme-border text-xs"
                                      />
                                      <input
                                        type="text"
                                        inputMode="numeric"
                                        value={String(pt.value)}
                                        onChange={(e) => {
                                          const n = Number(
                                            toEnDigits(e.target.value).replace(
                                              /[^0-9.]/g,
                                              ''
                                            )
                                          );
                                          const next = [...(chart.customSeries || [])];
                                          next[pIdx] = {
                                            ...pt,
                                            value: Number.isFinite(n) ? n : 0,
                                          };
                                          updateChart({ customSeries: next });
                                        }}
                                        className="w-20 min-h-[34px] px-2 rounded-lg bg-theme-surface-subtle border border-theme-border text-xs tabular-nums"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const next = (chart.customSeries || []).filter(
                                            (_, idx) => idx !== pIdx
                                          );
                                          updateChart({ customSeries: next });
                                        }}
                                        className="w-8 h-8 rounded-lg border border-theme-border text-theme-danger hover:bg-theme-danger-soft cursor-pointer"
                                      >
                                        ×
                                      </button>
                                    </div>
                                  ))}
                                  {(chart.customSeries || []).length < 12 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateChart({
                                          customSeries: [
                                            ...(chart.customSeries || []),
                                            { label: 'নতুন আইটেম', value: 10 },
                                          ],
                                        })
                                      }
                                      className="text-xs font-medium text-theme-primary hover:underline cursor-pointer"
                                    >
                                      + মান যোগ করুন
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {col.blockType === 'signature' && (
                          <div className="space-y-2 pt-1 border-t border-theme-border/60">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[10.5px] text-theme-text-secondary mb-1">
                                  নাম
                                </label>
                                <CodeAutocompleteField
                                  maxLength={120}
                                  scope="signature"
                                  value={col.sigName || ''}
                                  onFocus={() =>
                                    onFocusTarget?.({
                                      kind: 'modular-col',
                                      sectionIndex: sIdx,
                                      colIndex: cIdx,
                                      key: 'sigName',
                                    })
                                  }
                                  onChangeValue={(val) =>
                                    updateColumn(sec.id, col.id, { sigName: val })
                                  }
                                  placeholder="মোঃ বোরহান উদ্দিন"
                                  className="w-full min-h-[38px] px-2.5 rounded-lg bg-theme-surface border border-theme-border text-xs text-theme-text-primary"
                                />
                              </div>
                              <div>
                                <label className="block text-[10.5px] text-theme-text-secondary mb-1">
                                  পদবী
                                </label>
                                <CodeAutocompleteField
                                  maxLength={120}
                                  scope="signature"
                                  value={col.sigLabel || ''}
                                  onFocus={() =>
                                    onFocusTarget?.({
                                      kind: 'modular-col',
                                      sectionIndex: sIdx,
                                      colIndex: cIdx,
                                      key: 'sigLabel',
                                    })
                                  }
                                  onChangeValue={(val) =>
                                    updateColumn(sec.id, col.id, { sigLabel: val })
                                  }
                                  placeholder="যেমন: ফিল্ড মনিটরিং অ্যাসিস্ট্যান্ট"
                                  className="w-full min-h-[38px] px-2.5 rounded-lg bg-theme-surface border border-theme-border text-xs text-theme-text-primary"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block text-[10.5px] text-theme-text-secondary mb-1">
                                কার্যালয় / ঠিকানা (প্রতি লাইনে একটি করে লিখুন)
                              </label>
                              <CodeAutocompleteField
                                multiline
                                rows={3}
                                maxLength={400}
                                scope="signature"
                                value={col.sigDesignation || ''}
                                onFocus={() =>
                                  onFocusTarget?.({
                                    kind: 'modular-col',
                                    sectionIndex: sIdx,
                                    colIndex: cIdx,
                                    key: 'sigDesignation',
                                  })
                                }
                                onChangeValue={(val) =>
                                  updateColumn(sec.id, col.id, {
                                    sigDesignation: val,
                                  })
                                }
                                placeholder={'জেলা উপানুষ্ঠানিক শিক্ষা ব্যুরো\nময়মনসিংহ'}
                                className="w-full px-2.5 py-2 rounded-lg bg-theme-surface border border-theme-border text-xs text-theme-text-primary leading-relaxed resize-y"
                              />
                            </div>
                          </div>
                        )}

                        {col.blockType === 'divider' && (
                          <div className="pt-1 border-t border-theme-border/60">
                            <label className="block text-[10.5px] text-theme-text-secondary mb-1">
                              বিভাজকের ধরন
                            </label>
                            <select
                              value={col.dividerStyle || 'solid'}
                              onChange={(e) =>
                                updateColumn(sec.id, col.id, {
                                  dividerStyle: e.target.value as
                                    | 'solid'
                                    | 'dashed'
                                    | 'blank',
                                })
                              }
                              className="w-full min-h-[38px] px-2.5 rounded-lg bg-theme-surface border border-theme-border text-xs text-theme-text-primary cursor-pointer"
                            >
                              <option value="solid">সলিড রেখা</option>
                              <option value="dashed">ড্যাশড রেখা</option>
                              <option value="blank">খালি স্পেসার (ফাঁকা কলাম)</option>
                            </select>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Add Column Buttons */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      disabled={sec.columns.length >= 12}
                      onClick={() => handleAddColumn(sec.id, 'text')}
                      className="flex-1 min-h-[40px] px-3 rounded-xl border border-dashed border-theme-primary bg-theme-surface hover:bg-theme-primary-soft/45 text-theme-primary text-xs font-semibold inline-flex items-center justify-center gap-1 disabled:opacity-45 cursor-pointer"
                    >
                      <Plus size={14} />
                      <span>কলাম যোগ ({toBn(sec.columns.length)}/{toBn(12)})</span>
                    </button>
                    <button
                      type="button"
                      disabled={sec.columns.length >= 12}
                      onClick={() => handleAddColumn(sec.id, 'table')}
                      className="min-h-[40px] px-3 rounded-xl border border-theme-border bg-theme-surface hover:bg-theme-surface-hover text-theme-text-primary text-xs font-medium inline-flex items-center gap-1 disabled:opacity-45 cursor-pointer"
                    >
                      <Table2 size={13} className="text-theme-primary" />
                      <span>টেবিল</span>
                    </button>
                    <button
                      type="button"
                      disabled={sec.columns.length >= 12}
                      onClick={() => handleAddColumn(sec.id, 'chart')}
                      className="min-h-[40px] px-3 rounded-xl border border-theme-border bg-theme-surface hover:bg-theme-surface-hover text-theme-text-primary text-xs font-medium inline-flex items-center gap-1 disabled:opacity-45 cursor-pointer"
                    >
                      <BarChart3 size={13} className="text-theme-primary" />
                      <span>চার্ট</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
