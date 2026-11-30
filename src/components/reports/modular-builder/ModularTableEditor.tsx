import React from 'react';
import type { ModularTableConfig, ReportTemplateColumn } from '../../../types';
import { BuilderColumnsEditor } from '../custom-builder/BuilderColumnsEditor';
import { LastFocusTarget } from '../custom-builder/fieldCatalog';

interface ModularTableEditorProps {
  tableConfig: ModularTableConfig;
  onChangeTableConfig: (next: ModularTableConfig) => void;
  onFocusTableColumnTarget?: (index: number, key: 'label' | 'text') => void;
}

const HEADER_BG_SWATCHES: ReadonlyArray<{ hex: string; label: string }> = [
  { hex: '#f1f5f9', label: 'হালকা ধূসর' },
  { hex: '#ecfdf5', label: 'হালকা সবুজ' },
  { hex: '#eff6ff', label: 'হালকা নীল' },
  { hex: '#fef3c7', label: 'হালকা হলুদ' },
  { hex: '#ffffff', label: 'সাদা' },
];

export const ModularTableEditor: React.FC<ModularTableEditorProps> = ({
  tableConfig,
  onChangeTableConfig,
  onFocusTableColumnTarget,
}) => {
  const update = <K extends keyof ModularTableConfig>(
    key: K,
    val: ModularTableConfig[K]
  ) => {
    onChangeTableConfig({ ...tableConfig, [key]: val });
  };

  const handleFocusBridge = (target: LastFocusTarget) => {
    if (target.kind === 'column' && onFocusTableColumnTarget) {
      onFocusTableColumnTarget(target.index, target.key);
    }
  };

  return (
    <div className="space-y-4">
      {/* Table Appearance & Style Options */}
      <div className="rounded-[12px] border border-theme-border bg-theme-surface-subtle p-3 space-y-3">
        <div className="text-xs font-semibold text-theme-text-primary">
          টেবিলের নকশা ও সেটিংস
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="mrb-tbl-border"
              className="block text-xs text-theme-text-secondary mb-1"
            >
              বর্ডার ধরন
            </label>
            <select
              id="mrb-tbl-border"
              value={tableConfig.borderStyle}
              onChange={(e) =>
                update(
                  'borderStyle',
                  e.target.value as ModularTableConfig['borderStyle']
                )
              }
              className="w-full min-h-[42px] px-2.5 rounded-xl bg-theme-surface border border-theme-border text-xs sm:text-sm text-theme-text-primary cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-theme-primary"
            >
              <option value="full">সম্পূর্ণ গ্রিড (সব বর্ডার)</option>
              <option value="horizontal">শুধু আনুভূমিক দাগ</option>
              <option value="minimal">মিনিমাল (বর্ডারহীন)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="mrb-tbl-pad"
              className="block text-xs text-theme-text-secondary mb-1"
            >
              সেলের ফাঁকা স্থান
            </label>
            <select
              id="mrb-tbl-pad"
              value={tableConfig.cellPadding}
              onChange={(e) =>
                update(
                  'cellPadding',
                  e.target.value as ModularTableConfig['cellPadding']
                )
              }
              className="w-full min-h-[42px] px-2.5 rounded-xl bg-theme-surface border border-theme-border text-xs sm:text-sm text-theme-text-primary cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-theme-primary"
            >
              <option value="compact">কমপ্যাক্ট</option>
              <option value="normal">স্বাভাবিক</option>
              <option value="relaxed">প্রশস্ত</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs text-theme-text-secondary">
            হেডার সারি পটভূমির রঙ
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {HEADER_BG_SWATCHES.map((sw) => {
              const active =
                (tableConfig.headerBgHex || '#f1f5f9').toLowerCase() ===
                sw.hex.toLowerCase();
              return (
                <button
                  key={sw.hex}
                  type="button"
                  onClick={() => update('headerBgHex', sw.hex)}
                  title={sw.label}
                  className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
                    active
                      ? 'border-theme-primary ring-1 ring-theme-primary text-theme-text-primary bg-theme-surface'
                      : 'border-theme-border text-theme-text-secondary bg-theme-surface hover:bg-theme-surface-hover'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-xs border border-slate-400 shrink-0"
                    style={{ backgroundColor: sw.hex }}
                  />
                  <span>{sw.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="divide-y divide-theme-border border-t border-theme-border pt-1">
          <label className="min-h-[42px] py-1 flex items-center justify-between gap-2 cursor-pointer select-none">
            <span className="text-xs sm:text-sm text-theme-text-primary">
              টেবিল হেডার সারি দেখান
            </span>
            <input
              type="checkbox"
              checked={tableConfig.showHeader}
              onChange={(e) => update('showHeader', e.target.checked)}
              className="w-5 h-5 accent-theme-primary rounded cursor-pointer"
            />
          </label>

          <label className="min-h-[42px] py-1 flex items-center justify-between gap-2 cursor-pointer select-none">
            <span className="text-xs sm:text-sm text-theme-text-primary">
              বিকল্প সারি রঙ (Zebra Stripe)
            </span>
            <input
              type="checkbox"
              checked={tableConfig.stripedRows}
              onChange={(e) => update('stripedRows', e.target.checked)}
              className="w-5 h-5 accent-theme-primary rounded cursor-pointer"
            />
          </label>
        </div>

        <div>
          <label
            htmlFor="mrb-tbl-empty"
            className="block text-xs text-theme-text-secondary mb-1"
          >
            কোনো তথ্য না থাকলে বার্তা
          </label>
          <input
            id="mrb-tbl-empty"
            type="text"
            maxLength={250}
            value={tableConfig.emptyMessage}
            onChange={(e) => update('emptyMessage', e.target.value)}
            className="w-full min-h-[40px] px-3 rounded-xl bg-theme-surface border border-theme-border text-xs sm:text-sm text-theme-text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-theme-primary"
          />
        </div>
      </div>

      {/* Table Columns Configuration (reusing BuilderColumnsEditor) */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-theme-text-primary px-0.5">
          টেবিলের কলামসমূহ
        </div>
        <BuilderColumnsEditor
          columns={tableConfig.columns}
          onChangeColumns={(cols: ReportTemplateColumn[]) =>
            update('columns', cols)
          }
          onFocusTarget={handleFocusBridge}
        />
      </div>
    </div>
  );
};
