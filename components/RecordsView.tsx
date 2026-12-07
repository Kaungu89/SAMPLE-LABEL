'use client';

import React, { useMemo, useState } from 'react';
import {
  Copy,
  Edit3,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  SAMPLE_STATUSES,
  SAMPLE_TIMES,
  SET_METADATA,
  formatLabelDate,
  getShiftForTime,
  makeDuplicateKey,
} from '@/lib/constants';
import type {
  SampleCodeDef,
  SampleRecord,
  SampleSetId,
  SampleStatus,
} from '@/types/sample';

interface RecordsViewProps {
  records: SampleRecord[];
  allCodes: SampleCodeDef[];
  onUpdateRecord: (
    id: string,
    updates: Pick<
      SampleRecord,
      'code' | 'dateISO' | 'time' | 'batch' | 'status' | 'notes'
    >
  ) => { ok: boolean; error?: string };
  onDuplicateRecord: (record: SampleRecord) => void;
  onDeleteRecords: (ids: string[]) => void;
  onBulkPrintRecords: (ids: string[]) => void;
}

export const RecordsView: React.FC<RecordsViewProps> = ({
  records,
  allCodes,
  onUpdateRecord,
  onDuplicateRecord,
  onDeleteRecords,
  onBulkPrintRecords,
}) => {
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [timeFilter, setTimeFilter] = useState('ALL');
  const [setFilter, setSetFilter] = useState<'ALL' | SampleSetId>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | SampleStatus>('ALL');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [editingRecord, setEditingRecord] = useState<SampleRecord | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toUpperCase();
    return [...records]
      .sort((a, b) => {
        if (a.dateISO !== b.dateISO) return b.dateISO.localeCompare(a.dateISO);
        if (a.time !== b.time) return a.time.localeCompare(b.time);
        return a.code.localeCompare(b.code);
      })
      .filter((r) => {
        if (startDate && r.dateISO < startDate) return false;
        if (endDate && r.dateISO > endDate) return false;
        if (timeFilter !== 'ALL' && r.time !== timeFilter) return false;
        if (setFilter !== 'ALL' && r.setId !== setFilter) return false;
        if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
        if (
          q &&
          !r.code.toUpperCase().includes(q) &&
          !r.batch.toUpperCase().includes(q) &&
          !r.notes.toUpperCase().includes(q)
        ) {
          return false;
        }
        return true;
      });
  }, [records, search, startDate, endDate, timeFilter, setFilter, statusFilter]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const allVisibleSelected =
    filteredRecords.length > 0 &&
    filteredRecords.every((r) => selectedSet.has(r.id));

  const toggleAllVisible = () => {
    if (allVisibleSelected) {
      const visible = new Set(filteredRecords.map((r) => r.id));
      setSelectedIds((prev) => prev.filter((id) => !visible.has(id)));
    } else {
      const next = new Set(selectedIds);
      for (const r of filteredRecords) next.add(r.id);
      setSelectedIds(Array.from(next));
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    const res = onUpdateRecord(editingRecord.id, {
      code: editingRecord.code,
      dateISO: editingRecord.dateISO,
      time: editingRecord.time,
      batch: editingRecord.batch,
      status: editingRecord.status,
      notes: editingRecord.notes,
    });
    if (!res.ok) {
      setEditError(res.error ?? 'Duplicate Code + Date + Time.');
      return;
    }
    setEditingRecord(null);
    setEditError(null);
  };

  const editDuplicateConflict = useMemo(() => {
    if (!editingRecord) return false;
    const targetKey = makeDuplicateKey(
      editingRecord.code,
      editingRecord.dateISO,
      editingRecord.time
    );
    return records.some(
      (r) =>
        r.id !== editingRecord.id &&
        makeDuplicateKey(r.code, r.dateISO, r.time) === targetKey
    );
  }, [editingRecord, records]);

  const resetFilters = () => {
    setSearch('');
    setStartDate('');
    setEndDate('');
    setTimeFilter('ALL');
    setSetFilter('ALL');
    setStatusFilter('ALL');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Search, Filter, Edit & Bulk Print
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Sample Records
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {selectedIds.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => onBulkPrintRecords(selectedIds)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                Bulk Print ({selectedIds.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteRecords(selectedIds);
                  setSelectedIds([]);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-md hover:bg-rose-100 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Selected
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search code, batch, or notes..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          aria-label="Filter start date"
          title="Start Date"
          className="px-2.5 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
        />

        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          aria-label="Filter end date"
          title="End Date"
          className="px-2.5 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
        />

        <select
          value={timeFilter}
          onChange={(e) => setTimeFilter(e.target.value)}
          aria-label="Filter by time"
          className="px-2.5 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
        >
          <option value="ALL">All Times</option>
          {SAMPLE_TIMES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <select
            value={setFilter}
            onChange={(e) =>
              setSetFilter(e.target.value as 'ALL' | SampleSetId)
            }
            aria-label="Filter by set"
            className="w-1/2 px-2 py-2 text-xs bg-white border border-slate-300 rounded-md"
          >
            <option value="ALL">All Sets</option>
            {(['A', 'B', 'C', 'D', 'CUSTOM'] as SampleSetId[]).map((s) => (
              <option key={s} value={s}>
                {SET_METADATA[s].shortLabel}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'ALL' | SampleStatus)
            }
            aria-label="Filter by status"
            className="w-1/2 px-2 py-2 text-xs bg-white border border-slate-300 rounded-md"
          >
            <option value="ALL">All Status</option>
            {SAMPLE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
          <span className="font-mono tabular-nums">
            Showing {filteredRecords.length} of {records.length} records
          </span>
          {(search ||
            startDate ||
            endDate ||
            timeFilter !== 'ALL' ||
            setFilter !== 'ALL' ||
            statusFilter !== 'ALL') && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-blue-700 hover:underline font-medium cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 text-left bg-white">
                <th className="py-2.5 pl-4 pr-2 w-8">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleAllVisible}
                    aria-label="Select all visible records"
                    className="w-4 h-4 accent-blue-700 cursor-pointer"
                  />
                </th>
                <th className="py-2.5 px-3 font-semibold">Code</th>
                <th className="py-2.5 px-3 font-semibold">Set</th>
                <th className="py-2.5 px-3 font-semibold">Date</th>
                <th className="py-2.5 px-3 font-semibold">Time</th>
                <th className="py-2.5 px-3 font-semibold">Shift</th>
                <th className="py-2.5 px-3 font-semibold">Batch</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-3 font-semibold">Notes</th>
                <th className="py-2.5 pl-3 pr-4 text-right font-semibold">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-sm text-slate-500">
                    No matching sample records found.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 pl-4 pr-2">
                      <input
                        type="checkbox"
                        checked={selectedSet.has(rec.id)}
                        onChange={() => toggleRow(rec.id)}
                        aria-label={`Select ${rec.code}`}
                        className="w-4 h-4 accent-blue-700 cursor-pointer"
                      />
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {rec.code}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                      Set {rec.setId}
                      {rec.parent ? ` · ${rec.parent}` : ''}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatLabelDate(rec.dateISO)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {rec.time}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-700 whitespace-nowrap">
                      {rec.shift}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {rec.batch || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {rec.status}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-500 max-w-[180px] truncate">
                      {rec.notes || '—'}
                    </td>
                    <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onBulkPrintRecords([rec.id])}
                          title="Print Label"
                          className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditError(null);
                            setEditingRecord({ ...rec });
                          }}
                          title="Edit Record"
                          className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateRecord(rec)}
                          title="Duplicate to Quick Entry"
                          className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteRecords([rec.id]);
                            setSelectedIds((prev) =>
                              prev.filter((id) => id !== rec.id)
                            );
                          }}
                          title="Delete Record"
                          className="p-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Modal */}
      {editingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg bg-white border border-slate-200 rounded-lg p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                Edit Sample Record
              </h2>
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                className="p-1 text-slate-500 hover:text-slate-800 rounded cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(editError || editDuplicateConflict) && (
              <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-900">
                {editError ||
                  `Duplicate conflict: ${editingRecord.code} already exists on ${formatLabelDate(editingRecord.dateISO)} at ${editingRecord.time}.`}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sample Code
                </label>
                <select
                  value={editingRecord.code}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, code: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm font-mono font-semibold border border-slate-300 rounded-md"
                >
                  {allCodes.map((c) => (
                    <option key={c.id} value={c.code}>
                      {c.code} (Set {c.setId})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Date ({formatLabelDate(editingRecord.dateISO)})
                </label>
                <input
                  type="date"
                  value={editingRecord.dateISO}
                  onChange={(e) =>
                    setEditingRecord({
                      ...editingRecord,
                      dateISO: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Time ({getShiftForTime(editingRecord.time)} Shift)
                </label>
                <select
                  value={editingRecord.time}
                  onChange={(e) =>
                    setEditingRecord({
                      ...editingRecord,
                      time: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                >
                  {SAMPLE_TIMES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Batch
                </label>
                <input
                  type="text"
                  value={editingRecord.batch}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, batch: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Status
                </label>
                <select
                  value={editingRecord.status}
                  onChange={(e) =>
                    setEditingRecord({
                      ...editingRecord,
                      status: e.target.value as SampleStatus,
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                >
                  {SAMPLE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={editingRecord.notes}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, notes: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editDuplicateConflict}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
