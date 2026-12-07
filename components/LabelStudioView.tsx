'use client';

import React, { useMemo, useState } from 'react';
import { CheckSquare, Printer, Search, Square } from 'lucide-react';
import { SampleLabelCard } from '@/components/SampleLabelCard';
import { SET_METADATA, formatLabelDate } from '@/lib/constants';
import type { SampleRecord, SampleSetId, ShiftType } from '@/types/sample';

interface LabelStudioViewProps {
  records: SampleRecord[];
  columns: 4 | 6 | 8;
  printSelectedOnly: boolean;
  selectedIds: string[];
  onChangeColumns: (cols: 4 | 6 | 8) => void;
  onTogglePrintSelectedOnly: (val: boolean) => void;
  onChangeSelectedIds: (ids: string[]) => void;
  onTriggerPrint: (printedRecordIds: string[]) => void;
}

export const LabelStudioView: React.FC<LabelStudioViewProps> = ({
  records,
  columns,
  printSelectedOnly,
  selectedIds,
  onChangeColumns,
  onTogglePrintSelectedOnly,
  onChangeSelectedIds,
  onTriggerPrint,
}) => {
  const [search, setSearch] = useState('');
  const [setFilter, setSetFilter] = useState<'ALL' | SampleSetId>('ALL');
  const [dateFilter, setDateFilter] = useState<string>('ALL');
  const [shiftFilter, setShiftFilter] = useState<'ALL' | ShiftType>('ALL');

  const uniqueDates = useMemo(() => {
    return Array.from(new Set(records.map((r) => r.dateISO))).sort();
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toUpperCase();
    return [...records]
      .sort((a, b) => {
        if (a.dateISO !== b.dateISO) return a.dateISO.localeCompare(b.dateISO);
        if (a.time !== b.time) return a.time.localeCompare(b.time);
        return a.code.localeCompare(b.code);
      })
      .filter((r) => {
        if (setFilter !== 'ALL' && r.setId !== setFilter) return false;
        if (dateFilter !== 'ALL' && r.dateISO !== dateFilter) return false;
        if (shiftFilter !== 'ALL' && r.shift !== shiftFilter) return false;
        if (
          q &&
          !r.code.toUpperCase().includes(q) &&
          !r.batch.toUpperCase().includes(q)
        ) {
          return false;
        }
        return true;
      });
  }, [records, search, setFilter, dateFilter, shiftFilter]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const labelsToPrint = useMemo(() => {
    if (printSelectedOnly) {
      return filteredRecords.filter((r) => selectedSet.has(r.id));
    }
    return filteredRecords;
  }, [filteredRecords, printSelectedOnly, selectedSet]);

  const toggleSelect = (id: string) => {
    if (selectedSet.has(id)) {
      onChangeSelectedIds(selectedIds.filter((x) => x !== id));
    } else {
      onChangeSelectedIds([...selectedIds, id]);
    }
  };

  const selectAllVisible = () => {
    const merged = new Set(selectedIds);
    for (const r of filteredRecords) {
      merged.add(r.id);
    }
    onChangeSelectedIds(Array.from(merged));
  };

  const clearSelection = () => {
    onChangeSelectedIds([]);
  };

  const gridColsClass =
    columns === 8
      ? 'grid-cols-2 sm:grid-cols-4 md:grid-cols-8 print:grid-cols-8'
      : columns === 6
        ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-6 print:grid-cols-6'
        : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 print:grid-cols-4';

  const density =
    columns === 8 ? 'cols-8' : columns === 6 ? 'cols-6' : 'cols-4';

  return (
    <div className="space-y-5">
      {/* Studio Toolbar (hidden in print) */}
      <div className="no-print space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="text-xs font-medium text-slate-500">
              A4 Print Sheet · Exact 2px Black Border Template
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
              Label Studio
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md border border-slate-200">
              {([4, 6, 8] as const).map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => onChangeColumns(col)}
                  className={`px-3 py-1 text-xs font-mono font-semibold rounded cursor-pointer transition-colors ${
                    columns === col
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {col} Cols
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onTriggerPrint(labelsToPrint.map((r) => r.id))}
              disabled={labelsToPrint.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              Print {labelsToPrint.length} Label
              {labelsToPrint.length === 1 ? '' : 's'}
            </button>
          </div>
        </div>

        {/* Filter & Selection Bar */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter code or batch..."
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md w-44 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <select
              value={setFilter}
              onChange={(e) =>
                setSetFilter(e.target.value as 'ALL' | SampleSetId)
              }
              aria-label="Filter by set"
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
            >
              <option value="ALL">All Sets</option>
              {(['A', 'B', 'C', 'D', 'CUSTOM'] as SampleSetId[]).map((s) => (
                <option key={s} value={s}>
                  {SET_METADATA[s].shortLabel}
                </option>
              ))}
            </select>

            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter by date"
              className="px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
            >
              <option value="ALL">All Dates</option>
              {uniqueDates.map((d) => (
                <option key={d} value={d}>
                  {formatLabelDate(d)}
                </option>
              ))}
            </select>

            <select
              value={shiftFilter}
              onChange={(e) =>
                setShiftFilter(e.target.value as 'ALL' | ShiftType)
              }
              aria-label="Filter by shift"
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
            >
              <option value="ALL">All Shifts</option>
              <option value="Day">Day (08–18hrs)</option>
              <option value="Night">Night (20–06hrs)</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              onClick={selectAllVisible}
              className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-900 font-medium cursor-pointer"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              Select Visible ({filteredRecords.length})
            </button>
            <button
              type="button"
              onClick={clearSelection}
              className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 font-medium cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
              Clear ({selectedIds.length})
            </button>

            <label className="inline-flex items-center gap-2 pl-3 border-l border-slate-200 font-medium text-slate-800 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={printSelectedOnly}
                onChange={(e) => onTogglePrintSelectedOnly(e.target.checked)}
                className="w-4 h-4 accent-blue-700 rounded cursor-pointer"
              />
              Print Selected Only
            </label>
          </div>
        </div>
      </div>

      {/* Screen Preview + Print Sheet */}
      <div className="bg-slate-200/70 border border-slate-300 rounded-lg p-4 sm:p-6 print:bg-white print:border-0 print:p-0">
        {printSelectedOnly && selectedIds.length === 0 ? (
          <div className="no-print bg-white border border-slate-200 rounded-md p-10 text-center">
            <p className="text-sm font-medium text-slate-800">
              Print Selected Only is active, and no labels are selected yet.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Click any label below to select it, or turn off Print Selected Only to preview all {filteredRecords.length} visible labels.
            </p>
            <div className="mt-4 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => onTogglePrintSelectedOnly(false)}
                className="px-3.5 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md cursor-pointer"
              >
                Show All Visible Labels
              </button>
              <button
                type="button"
                onClick={selectAllVisible}
                className="px-3.5 py-1.5 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-md cursor-pointer"
              >
                Select All Visible
              </button>
            </div>
          </div>
        ) : null}

        {/* Interactive A4 Canvas on screen */}
        <div className="no-print mx-auto max-w-[210mm] bg-white shadow-sm border border-slate-300 p-5 sm:p-8 min-h-[297mm]">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 pb-3 mb-4 border-b border-slate-100">
            <span>A4 SHEET PREVIEW · {columns} COLUMNS</span>
            <span>
              {printSelectedOnly
                ? `SHOWING SELECTED (${labelsToPrint.length})`
                : `SHOWING ALL VISIBLE (${filteredRecords.length})`}
            </span>
          </div>

          {filteredRecords.length === 0 ? (
            <div className="py-20 text-center text-sm text-slate-500">
              No records match the current filters.
            </div>
          ) : (
            <div className={`grid gap-2.5 ${gridColsClass}`}>
              {filteredRecords.map((rec) => {
                const isSelected = selectedSet.has(rec.id);
                if (printSelectedOnly && !isSelected) {
                  return (
                    <div key={rec.id} className="opacity-35">
                      <SampleLabelCard
                        code={rec.code}
                        dateISO={rec.dateISO}
                        time={rec.time}
                        density={density}
                        selectable
                        selected={false}
                        onToggleSelect={() => toggleSelect(rec.id)}
                      />
                    </div>
                  );
                }
                return (
                  <SampleLabelCard
                    key={rec.id}
                    code={rec.code}
                    dateISO={rec.dateISO}
                    time={rec.time}
                    density={density}
                    selectable
                    selected={isSelected}
                    onToggleSelect={() => toggleSelect(rec.id)}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Dedicated Print-Only Output Container (renders ONLY what should print, pure black on white) */}
        <div className="hidden print-only-container">
          <div className={`grid gap-2 ${gridColsClass}`}>
            {labelsToPrint.map((rec) => (
              <SampleLabelCard
                key={rec.id}
                code={rec.code}
                dateISO={rec.dateISO}
                time={rec.time}
                density={density}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
