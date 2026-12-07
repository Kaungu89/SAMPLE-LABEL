'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CornerDownLeft,
  Layers,
  Printer,
  Save,
} from 'lucide-react';
import { SampleLabelCard } from '@/components/SampleLabelCard';
import {
  SAMPLE_STATUSES,
  SAMPLE_TIMES,
  SET_METADATA,
  formatLabelDate,
  getShiftForTime,
  makeDuplicateKey,
} from '@/lib/constants';
import type {
  QuickEntryDraft,
  SampleCodeDef,
  SampleRecord,
  SampleSetId,
  SampleStatus,
} from '@/types/sample';

interface QuickEntryViewProps {
  draft: QuickEntryDraft;
  records: SampleRecord[];
  allCodes: SampleCodeDef[];
  onChangeDraft: (next: QuickEntryDraft) => void;
  onSaveRecord: (
    entry: QuickEntryDraft,
    advanceMode: 'stay' | 'next'
  ) => { ok: boolean; error?: string; createdId?: string };
  onSaveSetGroup: (
    setId: 'B' | 'D',
    dateISO: string,
    time: string,
    batch: string,
    status: SampleStatus,
    notes: string
  ) => { added: number; skipped: number };
  onPrintPreviewRecord: (draft: QuickEntryDraft) => void;
}

export const QuickEntryView: React.FC<QuickEntryViewProps> = ({
  draft,
  records,
  allCodes,
  onChangeDraft,
  onSaveRecord,
  onSaveSetGroup,
  onPrintPreviewRecord,
}) => {
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const selectedCodeDef = useMemo(() => {
    return allCodes.find(
      (c) => c.code.toUpperCase() === draft.code.trim().toUpperCase()
    );
  }, [allCodes, draft.code]);

  const autoShift = useMemo(() => getShiftForTime(draft.time), [draft.time]);

  const isDuplicate = useMemo(() => {
    const key = makeDuplicateKey(draft.code, draft.dateISO, draft.time);
    return records.some(
      (r) => makeDuplicateKey(r.code, r.dateISO, r.time) === key
    );
  }, [records, draft.code, draft.dateISO, draft.time]);

  const codesBySet = useMemo(() => {
    const groups: Record<SampleSetId, SampleCodeDef[]> = {
      A: [],
      B: [],
      C: [],
      D: [],
      CUSTOM: [],
    };
    for (const c of allCodes) {
      groups[c.setId].push(c);
    }
    return groups;
  }, [allCodes]);

  const handleFieldChange = <K extends keyof QuickEntryDraft>(
    key: K,
    value: QuickEntryDraft[K]
  ) => {
    setFeedback(null);
    onChangeDraft({ ...draft, [key]: value });
  };

  const handleSubmit = (advanceMode: 'stay' | 'next') => {
    const res = onSaveRecord(draft, advanceMode);
    if (!res.ok) {
      setFeedback({
        type: 'error',
        message: res.error ?? 'Duplicate Code + Date + Time cannot be saved.',
      });
      return;
    }
    setFeedback({
      type: 'success',
      message:
        advanceMode === 'next'
          ? `Saved ${draft.code} (${formatLabelDate(draft.dateISO)} ${draft.time}) and advanced to next slot.`
          : `Saved ${draft.code} (${formatLabelDate(draft.dateISO)} ${draft.time}).`,
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if (e.key === 'Enter' && (e.target as HTMLElement).tagName !== 'TEXTAREA') {
      e.preventDefault();
      handleSubmit('next');
    }
  };

  const handleSyncGroup = (setId: 'B' | 'D') => {
    const res = onSaveSetGroup(
      setId,
      draft.dateISO,
      draft.time,
      draft.batch,
      draft.status,
      draft.notes
    );
    setFeedback({
      type: res.added > 0 ? 'success' : 'error',
      message: `Set ${setId} sync at ${formatLabelDate(draft.dateISO)} ${draft.time}: ${res.added} added, ${res.skipped} duplicate(s) skipped.`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Single Entry · Draft Auto-Saved
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Quick Entry
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSyncGroup('B')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5" />
            Log Set B (All 4)
          </button>
          <button
            type="button"
            onClick={() => handleSyncGroup('D')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5" />
            Log Set D (CCF1 + CCF2)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit('next');
          }}
          onKeyDown={handleKeyDown}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-5"
        >
          {feedback && (
            <div
              role="status"
              className={`flex items-start gap-2.5 p-3 rounded-md border text-sm ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {isDuplicate && (
            <div className="flex items-start gap-2.5 p-3 rounded-md bg-rose-50 border border-rose-200 text-sm text-rose-900">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <div>
                <span className="font-semibold">Duplicate detected:</span>{' '}
                <span className="font-mono">{draft.code}</span> already exists for{' '}
                <span className="font-mono">{formatLabelDate(draft.dateISO)}</span> at{' '}
                <span className="font-mono">{draft.time}</span>. Change code, date, or time.
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="qe-code"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Sample Code
              </label>
              <select
                id="qe-code"
                value={draft.code}
                onChange={(e) => handleFieldChange('code', e.target.value)}
                className="w-full px-3 py-2.5 text-sm font-mono font-semibold bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {(['A', 'B', 'C', 'D', 'CUSTOM'] as SampleSetId[]).map((setId) => {
                  const list = codesBySet[setId];
                  if (list.length === 0) return null;
                  return (
                    <optgroup key={setId} label={SET_METADATA[setId].label}>
                      {list.map((item) => (
                        <option key={item.id} value={item.code}>
                          {item.code}
                          {item.parent ? ` (Parent: ${item.parent})` : ''}
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
              {selectedCodeDef && (
                <p className="mt-1.5 text-xs text-slate-500">
                  Set {selectedCodeDef.setId}
                  {selectedCodeDef.parent
                    ? ` · Parent: ${selectedCodeDef.parent}`
                    : ''}
                  {selectedCodeDef.description
                    ? ` · ${selectedCodeDef.description}`
                    : ''}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="qe-date"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Sample Date ({formatLabelDate(draft.dateISO)})
              </label>
              <input
                id="qe-date"
                type="date"
                value={draft.dateISO}
                onChange={(e) => handleFieldChange('dateISO', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {['2026-12-06', '2026-12-07', '2026-12-08'].map((iso) => (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => handleFieldChange('dateISO', iso)}
                    className={`px-2 py-1 text-[11px] font-mono rounded border cursor-pointer transition-colors ${
                      draft.dateISO === iso
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {formatLabelDate(iso)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="qe-time"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Sample Time · Auto Shift:{' '}
                <span className="font-mono text-blue-700">{autoShift}</span>
              </label>
              <select
                id="qe-time"
                value={draft.time}
                onChange={(e) => handleFieldChange('time', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {SAMPLE_TIMES.map((t) => (
                  <option key={t} value={t}>
                    {t} ({getShiftForTime(t)} Shift)
                  </option>
                ))}
              </select>
              <div className="mt-2 grid grid-cols-6 gap-1">
                {SAMPLE_TIMES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleFieldChange('time', t)}
                    className={`py-1 text-[11px] font-mono tabular-nums rounded border cursor-pointer transition-colors ${
                      draft.time === t
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {t.slice(0, 2)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="qe-batch"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Batch Reference
              </label>
              <input
                id="qe-batch"
                type="text"
                value={draft.batch}
                onChange={(e) => handleFieldChange('batch', e.target.value)}
                placeholder="e.g. B261207-D1"
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="qe-status"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Status
              </label>
              <select
                id="qe-status"
                value={draft.status}
                onChange={(e) =>
                  handleFieldChange('status', e.target.value as SampleStatus)
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {SAMPLE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="qe-notes"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Notes
              </label>
              <textarea
                id="qe-notes"
                rows={2}
                value={draft.notes}
                onChange={(e) => handleFieldChange('notes', e.target.value)}
                placeholder="Optional sampling remarks, composite instructions, or lab handoff note..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Press <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-300 rounded font-mono text-[11px]">Enter</kbd> to Save & Next · <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-300 rounded font-mono text-[11px]">Ctrl+S</kbd> to Save
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={isDuplicate}
                onClick={() => handleSubmit('stay')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                <Save className="w-4 h-4" />
                Save
              </button>
              <button
                type="submit"
                disabled={isDuplicate}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                <CornerDownLeft className="w-4 h-4" />
                Save & Next
              </button>
            </div>
          </div>
        </form>

        {/* Live Exact Label Preview */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Live Label Template Preview
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Exact 2px solid black border · Centered sans-serif
              </p>
            </div>
            <button
              type="button"
              onClick={() => onPrintPreviewRecord(draft)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Label
            </button>
          </div>

          <div className="p-6 bg-slate-100 border border-slate-200 rounded-md flex items-center justify-center">
            <div className="w-full max-w-[280px]">
              <SampleLabelCard
                code={draft.code}
                dateISO={draft.dateISO}
                time={draft.time}
                density="preview"
              />
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4 grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-slate-500">Computed Shift</span>
              <div className="font-semibold text-slate-900 mt-0.5">
                {autoShift} Shift ({autoShift === 'Day' ? '08:00–18:00hrs' : '20:00–06:00hrs'})
              </div>
            </div>
            <div>
              <span className="text-slate-500">Duplicate Check</span>
              <div
                className={`font-semibold mt-0.5 ${
                  isDuplicate ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                {isDuplicate ? 'Conflict Found' : 'Unique Slot Available'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
