'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, Layers, Sparkles } from 'lucide-react';
import { SampleLabelCard } from '@/components/SampleLabelCard';
import {
  DAY_SHIFT_TIMES,
  NIGHT_SHIFT_TIMES,
  SAMPLE_STATUSES,
  SAMPLE_TIMES,
  SET_METADATA,
  enumerateDateRangeISO,
  formatLabelDate,
  getShiftForTime,
  makeDuplicateKey,
} from '@/lib/constants';
import type {
  BulkGeneratorDraft,
  SampleCodeDef,
  SampleRecord,
  SampleSetId,
  SampleStatus,
} from '@/types/sample';

interface BulkGeneratorViewProps {
  draft: BulkGeneratorDraft;
  records: SampleRecord[];
  allCodes: SampleCodeDef[];
  onChangeDraft: (next: BulkGeneratorDraft) => void;
  onGenerateRecords: (
    candidates: Array<{
      code: string;
      setId: SampleSetId;
      parent?: string;
      dateISO: string;
      time: string;
      batch: string;
      status: SampleStatus;
      notes: string;
    }>
  ) => { created: number; skipped: number };
}

export const BulkGeneratorView: React.FC<BulkGeneratorViewProps> = ({
  draft,
  records,
  allCodes,
  onChangeDraft,
  onGenerateRecords,
}) => {
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'labels' | 'table'>('labels');

  const setCodes = useMemo(() => {
    return allCodes.filter((c) => c.setId === draft.setId);
  }, [allCodes, draft.setId]);

  const activeTimes = useMemo(() => {
    switch (draft.timeMode) {
      case 'all-2hr':
        return [...SAMPLE_TIMES];
      case 'day-shift':
        return [...DAY_SHIFT_TIMES];
      case 'night-shift':
        return [...NIGHT_SHIFT_TIMES];
      case 'custom':
      default:
        return draft.selectedTimes;
    }
  }, [draft.timeMode, draft.selectedTimes]);

  const dateList = useMemo(() => {
    return enumerateDateRangeISO(draft.startDateISO, draft.endDateISO);
  }, [draft.startDateISO, draft.endDateISO]);

  const existingKeys = useMemo(() => {
    return new Set(records.map((r) => makeDuplicateKey(r.code, r.dateISO, r.time)));
  }, [records]);

  const previewPlan = useMemo(() => {
    const codeDefs = setCodes.filter((c) => draft.selectedCodes.includes(c.code));
    const items: Array<{
      code: string;
      setId: SampleSetId;
      parent?: string;
      dateISO: string;
      time: string;
      isDuplicate: boolean;
    }> = [];

    let newCount = 0;
    let duplicateCount = 0;

    for (const dateISO of dateList) {
      for (const time of activeTimes) {
        for (const c of codeDefs) {
          const dup = existingKeys.has(makeDuplicateKey(c.code, dateISO, time));
          if (dup) duplicateCount += 1;
          else newCount += 1;
          if (items.length < 180) {
            items.push({
              code: c.code,
              setId: c.setId,
              parent: c.parent,
              dateISO,
              time,
              isDuplicate: dup,
            });
          }
        }
      }
    }

    const totalCount = dateList.length * activeTimes.length * codeDefs.length;
    return {
      totalCount,
      newCount,
      duplicateCount,
      items,
      codeDefs,
    };
  }, [setCodes, draft.selectedCodes, dateList, activeTimes, existingKeys]);

  const handleSetChange = (setId: SampleSetId) => {
    const nextCodes = allCodes
      .filter((c) => c.setId === setId)
      .map((c) => c.code);
    setResultMsg(null);
    onChangeDraft({
      ...draft,
      setId,
      selectedCodes: nextCodes,
    });
  };

  const toggleCode = (code: string) => {
    const exists = draft.selectedCodes.includes(code);
    const next = exists
      ? draft.selectedCodes.filter((c) => c !== code)
      : [...draft.selectedCodes, code];
    onChangeDraft({ ...draft, selectedCodes: next });
  };

  const toggleCustomTime = (time: string) => {
    const base = activeTimes;
    const exists = base.includes(time);
    const next = exists
      ? base.filter((t) => t !== time)
      : SAMPLE_TIMES.filter((t) => base.includes(t) || t === time);
    onChangeDraft({
      ...draft,
      timeMode: 'custom',
      selectedTimes: next,
    });
  };

  const handleGenerate = () => {
    const candidates: Array<{
      code: string;
      setId: SampleSetId;
      parent?: string;
      dateISO: string;
      time: string;
      batch: string;
      status: SampleStatus;
      notes: string;
    }> = [];

    for (const dateISO of dateList) {
      for (const time of activeTimes) {
        for (const c of previewPlan.codeDefs) {
          candidates.push({
            code: c.code,
            setId: c.setId,
            parent: c.parent,
            dateISO,
            time,
            batch: draft.batch,
            status: draft.status,
            notes: draft.notes,
          });
        }
      }
    }

    const res = onGenerateRecords(candidates);
    setResultMsg(
      `Generated ${res.created} new sample record(s). Skipped ${res.skipped} duplicate(s).`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Batch Scheduling · Automatic Duplicate Skip
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Bulk Generator
          </h1>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-600">
          <span>Total: {previewPlan.totalCount}</span>
          <span aria-hidden="true">·</span>
          <span className="text-emerald-700 font-semibold">
            New: {previewPlan.newCount}
          </span>
          <span aria-hidden="true">·</span>
          <span className="text-amber-700 font-semibold">
            Skip Dup: {previewPlan.duplicateCount}
          </span>
        </div>
      </div>

      {resultMsg && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-md bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{resultMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Controls */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-2">
              1. Choose Sample Set
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(['A', 'B', 'C', 'D', 'CUSTOM'] as SampleSetId[]).map((setId) => {
                const count = allCodes.filter((c) => c.setId === setId).length;
                if (setId === 'CUSTOM' && count === 0) return null;
                return (
                  <button
                    key={setId}
                    type="button"
                    onClick={() => handleSetChange(setId)}
                    className={`px-3 py-2 text-xs font-medium rounded-md border text-left cursor-pointer transition-colors ${
                      draft.setId === setId
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-semibold">{SET_METADATA[setId].shortLabel}</div>
                    <div
                      className={`text-[11px] tabular-nums ${
                        draft.setId === setId ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {count} codes
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 border border-slate-200 rounded-md p-3 bg-slate-50/70">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-700">
                  Codes in Set {draft.setId} ({draft.selectedCodes.length}/
                  {setCodes.length})
                </span>
                <div className="flex gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeDraft({
                        ...draft,
                        selectedCodes: setCodes.map((c) => c.code),
                      })
                    }
                    className="text-blue-700 hover:underline cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeDraft({ ...draft, selectedCodes: [] })}
                    className="text-slate-600 hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>
              <div className="max-h-36 overflow-y-auto flex flex-wrap gap-1.5">
                {setCodes.map((c) => {
                  const checked = draft.selectedCodes.includes(c.code);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleCode(c.code)}
                      className={`px-2 py-1 text-[11px] font-mono rounded border cursor-pointer transition-colors ${
                        checked
                          ? 'bg-blue-700 text-white border-blue-700'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {c.code}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="bulk-start"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Start Date
              </label>
              <input
                id="bulk-start"
                type="date"
                value={draft.startDateISO}
                onChange={(e) =>
                  onChangeDraft({ ...draft, startDateISO: e.target.value })
                }
                className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label
                htmlFor="bulk-end"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                End Date
              </label>
              <input
                id="bulk-end"
                type="date"
                value={draft.endDateISO}
                onChange={(e) =>
                  onChangeDraft({ ...draft, endDateISO: e.target.value })
                }
                className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-2">
              3. Times or 2-Hour Interval
            </span>
            <div className="grid grid-cols-2 gap-2 mb-2.5">
              {(
                [
                  { id: 'all-2hr', label: 'All 2-hr (00–22)' },
                  { id: 'day-shift', label: 'Day (08–18hrs)' },
                  { id: 'night-shift', label: 'Night (20–06hrs)' },
                  { id: 'custom', label: 'Pick Times' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() =>
                    onChangeDraft({
                      ...draft,
                      timeMode: mode.id,
                      selectedTimes:
                        mode.id === 'all-2hr'
                          ? [...SAMPLE_TIMES]
                          : mode.id === 'day-shift'
                            ? [...DAY_SHIFT_TIMES]
                            : mode.id === 'night-shift'
                              ? [...NIGHT_SHIFT_TIMES]
                              : draft.selectedTimes,
                    })
                  }
                  className={`px-2.5 py-1.5 text-xs font-medium rounded border cursor-pointer transition-colors ${
                    draft.timeMode === mode.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {SAMPLE_TIMES.map((t) => {
                const active = activeTimes.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleCustomTime(t)}
                    className={`py-1.5 text-[11px] font-mono tabular-nums rounded border cursor-pointer transition-colors ${
                      active
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="bulk-batch"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Batch
              </label>
              <input
                id="bulk-batch"
                type="text"
                value={draft.batch}
                onChange={(e) => onChangeDraft({ ...draft, batch: e.target.value })}
                className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label
                htmlFor="bulk-status"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Default Status
              </label>
              <select
                id="bulk-status"
                value={draft.status}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    status: e.target.value as SampleStatus,
                  })
                }
                className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md"
              >
                {SAMPLE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            disabled={previewPlan.newCount === 0}
            onClick={handleGenerate}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            Generate {previewPlan.newCount} New Label
            {previewPlan.newCount === 1 ? '' : 's'}
          </button>
        </div>

        {/* Live Preview */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Generation Preview
              </h2>
              <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                {dateList.length} day(s) × {activeTimes.length} time(s) ×{' '}
                {previewPlan.codeDefs.length} code(s) = {previewPlan.totalCount} total
                ({previewPlan.duplicateCount} duplicate skipped)
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              <button
                type="button"
                onClick={() => setPreviewMode('labels')}
                className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                  previewMode === 'labels'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Label Cards
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('table')}
                className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                  previewMode === 'table'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Table List
              </button>
            </div>
          </div>

          {previewPlan.totalCount === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-200 rounded-md text-sm text-slate-500">
              <Layers className="w-6 h-6 mx-auto text-slate-400 mb-2" />
              Select at least one code, valid date range, and time slot to preview.
            </div>
          ) : previewMode === 'labels' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[540px] overflow-y-auto p-1">
              {previewPlan.items.map((item, idx) => (
                <div
                  key={`${item.code}-${item.dateISO}-${item.time}-${idx}`}
                  className={item.isDuplicate ? 'opacity-40 relative' : 'relative'}
                >
                  <SampleLabelCard
                    code={item.code}
                    dateISO={item.dateISO}
                    time={item.time}
                    density="cols-4"
                  />
                  {item.isDuplicate && (
                    <span className="mt-1 block text-center text-[10px] font-medium text-amber-800">
                      Duplicate (Skip)
                    </span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="max-h-[540px] overflow-y-auto border border-slate-200 rounded-md">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                  <tr className="text-left text-slate-600">
                    <th className="px-3 py-2 font-semibold">Code</th>
                    <th className="px-3 py-2 font-semibold">Date</th>
                    <th className="px-3 py-2 font-semibold">Time</th>
                    <th className="px-3 py-2 font-semibold">Shift</th>
                    <th className="px-3 py-2 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewPlan.items.map((item, idx) => (
                    <tr
                      key={`${item.code}-${item.dateISO}-${item.time}-${idx}`}
                      className={item.isDuplicate ? 'bg-amber-50/40 text-slate-400' : ''}
                    >
                      <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                        {item.code}
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums">
                        {formatLabelDate(item.dateISO)}
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums">{item.time}</td>
                      <td className="px-3 py-2">{getShiftForTime(item.time)}</td>
                      <td className="px-3 py-2 font-medium">
                        {item.isDuplicate ? (
                          <span className="text-amber-700">Skip Duplicate</span>
                        ) : (
                          <span className="text-emerald-700">Create</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
