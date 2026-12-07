'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Clock,
  Layers,
  Plus,
  Printer,
} from 'lucide-react';
import {
  SAMPLE_TIMES,
  SET_METADATA,
  formatLabelDate,
  makeDuplicateKey,
} from '@/lib/constants';
import type {
  NavScreen,
  SampleCodeDef,
  SampleRecord,
  SampleSetId,
} from '@/types/sample';

interface DashboardViewProps {
  records: SampleRecord[];
  allCodes: SampleCodeDef[];
  companyName: string;
  onNavigate: (screen: NavScreen) => void;
  onFillMissingSlot: (code: string, dateISO: string, time: string) => void;
  onPrintRecordIds: (ids: string[]) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  records,
  allCodes,
  companyName,
  onNavigate,
  onFillMissingSlot,
  onPrintRecordIds,
}) => {
  const uniqueDates = useMemo(() => {
    const set = new Set(records.map((r) => r.dateISO));
    if (set.size === 0) {
      return ['2026-12-06', '2026-12-07', '2026-12-08'];
    }
    return Array.from(set).sort();
  }, [records]);

  const [matrixDateISO, setMatrixDateISO] = useState<string>(
    uniqueDates.includes('2026-12-07') ? '2026-12-07' : uniqueDates[uniqueDates.length - 1]
  );
  const [matrixSetId, setMatrixSetId] = useState<SampleSetId>('B');

  const activeMatrixDate = uniqueDates.includes(matrixDateISO)
    ? matrixDateISO
    : uniqueDates[uniqueDates.length - 1];

  const totalsBySet = useMemo(() => {
    const counts: Record<SampleSetId, number> = {
      A: 0,
      B: 0,
      C: 0,
      D: 0,
      CUSTOM: 0,
    };
    for (const r of records) {
      counts[r.setId] = (counts[r.setId] ?? 0) + 1;
    }
    return (['A', 'B', 'C', 'D', 'CUSTOM'] as SampleSetId[]).map((setId) => ({
      setId,
      label: SET_METADATA[setId].shortLabel,
      summary: SET_METADATA[setId].summary,
      count: counts[setId],
      codeCount: allCodes.filter((c) => c.setId === setId).length,
    }));
  }, [records, allCodes]);

  const totalsByDate = useMemo(() => {
    const map = new Map<string, { total: number; day: number; night: number }>();
    for (const r of records) {
      const entry = map.get(r.dateISO) ?? { total: 0, day: 0, night: 0 };
      entry.total += 1;
      if (r.shift === 'Day') entry.day += 1;
      else entry.night += 1;
      map.set(r.dateISO, entry);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dateISO, stats]) => ({
        dateISO,
        displayDate: formatLabelDate(dateISO),
        ...stats,
      }));
  }, [records]);

  const shiftStats = useMemo(() => {
    let day = 0;
    let night = 0;
    for (const r of records) {
      if (r.shift === 'Day') day += 1;
      else night += 1;
    }
    const total = day + night || 1;
    return {
      day,
      night,
      dayPct: Math.round((day / total) * 100),
      nightPct: Math.round((night / total) * 100),
    };
  }, [records]);

  const existingKeySet = useMemo(() => {
    return new Set(records.map((r) => makeDuplicateKey(r.code, r.dateISO, r.time)));
  }, [records]);

  const matrixCodes = useMemo(() => {
    const filtered = allCodes.filter((c) => c.setId === matrixSetId);
    return filtered.slice(0, 14);
  }, [allCodes, matrixSetId]);

  const missingSummary = useMemo(() => {
    const totalExpected = matrixCodes.length * SAMPLE_TIMES.length;
    let missingCount = 0;
    const sampleMissing: Array<{ code: string; time: string }> = [];
    for (const c of matrixCodes) {
      for (const t of SAMPLE_TIMES) {
        if (!existingKeySet.has(makeDuplicateKey(c.code, activeMatrixDate, t))) {
          missingCount += 1;
          if (sampleMissing.length < 8) {
            sampleMissing.push({ code: c.code, time: t });
          }
        }
      }
    }
    return {
      totalExpected,
      loggedCount: totalExpected - missingCount,
      missingCount,
      sampleMissing,
    };
  }, [matrixCodes, existingKeySet, activeMatrixDate]);

  const recentEntries = useMemo(() => {
    return [...records]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 8);
  }, [records]);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">{companyName}</p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Operations Overview
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('quick-entry')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Quick Entry
          </button>
          <button
            type="button"
            onClick={() => onNavigate('bulk-generator')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Layers className="w-4 h-4" />
            Bulk Generate
          </button>
        </div>
      </div>

      {/* Totals by Set + Shift Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-8 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Totals by Sample Set</h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {records.length} total records
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {totalsBySet.map((item) => (
              <div
                key={item.setId}
                className="border border-slate-200 rounded-md p-3.5 bg-slate-50/60 flex flex-col justify-between"
              >
                <div className="text-xs font-medium text-slate-600">{item.label}</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-2">
                  {item.count}
                </div>
                <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                  {item.codeCount} codes
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="xl:col-span-4 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Totals by Shift</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Day 08:00–18:00hrs · Night 20:00–06:00hrs
            </p>
          </div>
          <div className="my-4 space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-medium text-slate-700">Day Shift</span>
              <span className="text-lg font-bold font-mono tabular-nums text-slate-900">
                {shiftStats.day}{' '}
                <span className="text-xs font-normal text-slate-500">
                  ({shiftStats.dayPct}%)
                </span>
              </span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-sm overflow-hidden flex">
              <div
                className="bg-blue-700 h-full transition-all"
                style={{ width: `${shiftStats.dayPct}%` }}
              />
              <div
                className="bg-slate-800 h-full transition-all"
                style={{ width: `${shiftStats.nightPct}%` }}
              />
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-medium text-slate-700">Night Shift</span>
              <span className="text-lg font-bold font-mono tabular-nums text-slate-900">
                {shiftStats.night}{' '}
                <span className="text-xs font-normal text-slate-500">
                  ({shiftStats.nightPct}%)
                </span>
              </span>
            </div>
          </div>
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>2-Hour Sampling Cadence</span>
            <span className="font-mono tabular-nums">12 slots / 24h</span>
          </div>
        </section>
      </div>

      {/* Totals by Date + Missing Slots Coverage Matrix */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-4 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Totals by Date</h2>
            <Calendar className="w-4 h-4 text-slate-400" />
          </div>
          {totalsByDate.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              No dated records yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {totalsByDate.map((row) => (
                <div
                  key={row.dateISO}
                  className="py-2.5 flex items-center justify-between gap-2 text-sm"
                >
                  <div>
                    <div className="font-semibold font-mono tabular-nums text-slate-900">
                      {row.displayDate}
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      Day: {row.day} · Night: {row.night}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMatrixDateISO(row.dateISO);
                    }}
                    className="px-2.5 py-1 text-xs font-mono font-semibold tabular-nums bg-slate-100 hover:bg-slate-200 text-slate-800 rounded cursor-pointer transition-colors"
                  >
                    {row.total} labels
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="xl:col-span-8 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                Missing Slots Coverage Matrix
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {formatLabelDate(activeMatrixDate)} · {missingSummary.loggedCount}/
                {missingSummary.totalExpected} logged ·{' '}
                <span className="text-amber-700 font-medium">
                  {missingSummary.missingCount} missing slots
                </span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={activeMatrixDate}
                onChange={(e) => setMatrixDateISO(e.target.value)}
                aria-label="Select coverage date"
                className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-800"
              >
                {uniqueDates.map((d) => (
                  <option key={d} value={d}>
                    {formatLabelDate(d)}
                  </option>
                ))}
              </select>
              <select
                value={matrixSetId}
                onChange={(e) => setMatrixSetId(e.target.value as SampleSetId)}
                aria-label="Select coverage set"
                className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-800"
              >
                {(['A', 'B', 'C', 'D'] as SampleSetId[]).map((id) => (
                  <option key={id} value={id}>
                    {SET_METADATA[id].shortLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="text-left font-semibold px-2.5 py-2 whitespace-nowrap">
                    Code
                  </th>
                  {SAMPLE_TIMES.map((t) => (
                    <th
                      key={t}
                      className="text-center font-mono font-medium px-1.5 py-2 whitespace-nowrap"
                    >
                      {t.replace('hrs', '')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {matrixCodes.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-2.5 py-1.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {c.code}
                    </td>
                    {SAMPLE_TIMES.map((t) => {
                      const exists = existingKeySet.has(
                        makeDuplicateKey(c.code, activeMatrixDate, t)
                      );
                      return (
                        <td key={t} className="p-1 text-center">
                          {exists ? (
                            <span
                              title={`${c.code} @ ${formatLabelDate(activeMatrixDate)} ${t} (Logged)`}
                              className="inline-block w-5 h-5 leading-5 rounded bg-emerald-100 text-emerald-800 font-mono text-[10px] font-semibold"
                            >
                              OK
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                onFillMissingSlot(c.code, activeMatrixDate, t)
                              }
                              title={`Fill missing slot: ${c.code} @ ${formatLabelDate(activeMatrixDate)} ${t}`}
                              className="inline-block w-5 h-5 leading-5 rounded bg-amber-50 border border-amber-300 text-amber-800 hover:bg-amber-200 font-mono text-[10px] font-semibold cursor-pointer transition-colors"
                            >
                              +
                            </button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {missingSummary.sampleMissing.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1 font-medium text-amber-800">
                <AlertTriangle className="w-3.5 h-3.5" />
                Next missing slots (click to log):
              </span>
              {missingSummary.sampleMissing.slice(0, 5).map((slot) => (
                <button
                  key={`${slot.code}-${slot.time}`}
                  type="button"
                  onClick={() =>
                    onFillMissingSlot(slot.code, activeMatrixDate, slot.time)
                  }
                  className="px-2 py-1 bg-slate-100 hover:bg-blue-50 hover:text-blue-800 border border-slate-200 rounded font-mono tabular-nums cursor-pointer transition-colors"
                >
                  {slot.code} · {slot.time}
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Entries */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Recent Entries</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Latest logged or modified sample labels
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('records')}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap cursor-pointer"
          >
            View All Records
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentEntries.length === 0 ? (
          <div className="py-10 text-center border border-dashed border-slate-200 rounded-md">
            <p className="text-sm text-slate-600">No sample labels recorded yet.</p>
            <button
              type="button"
              onClick={() => onNavigate('quick-entry')}
              className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Log First Entry
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                  <th className="py-2 pr-3 font-medium">Sample Code</th>
                  <th className="py-2 px-3 font-medium">Set</th>
                  <th className="py-2 px-3 font-medium">Date</th>
                  <th className="py-2 px-3 font-medium">Time</th>
                  <th className="py-2 px-3 font-medium">Shift</th>
                  <th className="py-2 px-3 font-medium">Batch</th>
                  <th className="py-2 px-3 font-medium">Status</th>
                  <th className="py-2 pl-3 text-right font-medium">Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentEntries.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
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
                    <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onPrintRecordIds([rec.id])}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100 cursor-pointer"
                      >
                        <Printer className="w-3 h-3" />
                        Print
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
