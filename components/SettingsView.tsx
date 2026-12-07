'use client';

import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { SET_METADATA, makeDuplicateKey } from '@/lib/constants';
import { parseRecordsFromCSV, recordsToCSV } from '@/lib/storage';
import type {
  AppSettings,
  PersistedWorkspace,
  SampleCodeDef,
  SampleRecord,
  SampleSetId,
} from '@/types/sample';

interface SettingsViewProps {
  settings: AppSettings;
  customCodes: SampleCodeDef[];
  allCodes: SampleCodeDef[];
  records: SampleRecord[];
  workspace: PersistedWorkspace;
  onUpdateSettings: (next: AppSettings) => void;
  onAddCustomCode: (code: SampleCodeDef) => void;
  onRemoveCustomCode: (id: string) => void;
  onImportRecords: (newRecords: SampleRecord[]) => void;
  onRestoreBackup: (
    backup: PersistedWorkspace,
    mode: 'replace' | 'merge'
  ) => { recordsCount: number };
  onResetDemoData: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  customCodes,
  allCodes,
  records,
  workspace,
  onUpdateSettings,
  onAddCustomCode,
  onRemoveCustomCode,
  onImportRecords,
  onRestoreBackup,
  onResetDemoData,
}) => {
  const [newCode, setNewCode] = useState('');
  const [newCodeSet, setNewCodeSet] = useState<SampleSetId>('CUSTOM');
  const [newCodeDesc, setNewCodeDesc] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const importFileRef = useRef<HTMLInputElement | null>(null);
  const backupFileRef = useRef<HTMLInputElement | null>(null);

  const triggerDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleAddCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newCode.trim().toUpperCase();
    if (!cleaned) return;
    if (allCodes.some((c) => c.code.toUpperCase() === cleaned)) {
      setStatusMessage(`Code "${cleaned}" already exists.`);
      return;
    }
    onAddCustomCode({
      id: `CUSTOM:${cleaned}:${Date.now()}`,
      code: cleaned,
      setId: newCodeSet,
      description: newCodeDesc.trim() || 'Custom user-defined sample code',
      isCustom: true,
    });
    setNewCode('');
    setNewCodeDesc('');
    setStatusMessage(`Added custom sample code "${cleaned}".`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    try {
      if (file.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(text);
        const rawList: SampleRecord[] = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.records)
            ? parsed.records
            : [];
        const existingKeys = new Set(
          records.map((r) => makeDuplicateKey(r.code, r.dateISO, r.time))
        );
        const validNew: SampleRecord[] = [];
        let skipped = 0;
        for (const item of rawList) {
          if (!item?.code || !item?.dateISO || !item?.time) continue;
          const k = makeDuplicateKey(item.code, item.dateISO, item.time);
          if (existingKeys.has(k)) {
            skipped += 1;
            continue;
          }
          existingKeys.add(k);
          validNew.push(item);
        }
        onImportRecords(validNew);
        setStatusMessage(
          `Imported ${validNew.length} JSON record(s); skipped ${skipped} duplicate(s).`
        );
      } else {
        const res = parseRecordsFromCSV(text, allCodes, records);
        onImportRecords(res.imported);
        setStatusMessage(
          `Imported ${res.imported.length} CSV record(s); skipped ${res.skippedDuplicates} duplicate(s), ${res.invalidRows} invalid row(s).`
        );
      }
    } catch {
      setStatusMessage('Import failed: invalid CSV or JSON format.');
    }
    e.target.value = '';
  };

  const handleRestoreFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
    mode: 'replace' | 'merge'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as PersistedWorkspace;
      if (!parsed || !Array.isArray(parsed.records)) {
        setStatusMessage('Invalid backup file: missing records array.');
        return;
      }
      const res = onRestoreBackup(parsed, mode);
      setStatusMessage(
        `Backup restored (${mode}): workspace now holds ${res.recordsCount} record(s).`
      );
    } catch {
      setStatusMessage('Restore failed: unreadable JSON backup file.');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-medium text-slate-500">
          Workspace Configuration · Offline Backup
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
          Settings & Backup
        </h1>
      </div>

      {statusMessage && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-md bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Company & Defaults */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Laboratory & Printing Preferences
          </h2>

          <div>
            <label
              htmlFor="company-name"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Company / Laboratory Name
            </label>
            <input
              id="company-name"
              type="text"
              value={settings.companyName}
              onChange={(e) =>
                onUpdateSettings({ ...settings, companyName: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="batch-prefix"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Default Batch Prefix
              </label>
              <input
                id="batch-prefix"
                type="text"
                value={settings.defaultBatchPrefix}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    defaultBatchPrefix: e.target.value,
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>

            <div>
              <label
                htmlFor="default-cols"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Default A4 Grid Columns
              </label>
              <select
                id="default-cols"
                value={settings.defaultColumns}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    defaultColumns: Number(e.target.value) as 4 | 6 | 8,
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
              >
                <option value={4}>4 Columns</option>
                <option value={6}>6 Columns</option>
                <option value={8}>8 Columns</option>
              </select>
            </div>
          </div>
        </section>

        {/* Custom Sample Codes */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Custom Sample Codes
          </h2>
          <form onSubmit={handleAddCode} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              type="text"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              placeholder="Code (e.g. SX3 PLS)"
              className="sm:col-span-4 px-3 py-2 text-xs font-mono uppercase border border-slate-300 rounded-md"
              required
            />
            <select
              value={newCodeSet}
              onChange={(e) => setNewCodeSet(e.target.value as SampleSetId)}
              aria-label="Assign set"
              className="sm:col-span-3 px-2.5 py-2 text-xs border border-slate-300 rounded-md"
            >
              {(['CUSTOM', 'A', 'B', 'C', 'D'] as SampleSetId[]).map((s) => (
                <option key={s} value={s}>
                  {SET_METADATA[s].shortLabel}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newCodeDesc}
              onChange={(e) => setNewCodeDesc(e.target.value)}
              placeholder="Description (optional)"
              className="sm:col-span-3 px-3 py-2 text-xs border border-slate-300 rounded-md"
            />
            <button
              type="submit"
              className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </form>

          {customCodes.length === 0 ? (
            <p className="text-xs text-slate-500 py-3 border border-dashed border-slate-200 rounded-md text-center">
              No custom codes added yet. Preloaded Sets A, B, C, and D remain active.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-md max-h-44 overflow-y-auto">
              {customCodes.map((c) => (
                <div
                  key={c.id}
                  className="px-3 py-2 flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-mono font-semibold text-slate-900">
                      {c.code}
                    </span>{' '}
                    <span className="text-slate-500">
                      · Set {c.setId} · {c.description}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveCustomCode(c.id)}
                    className="p-1 text-slate-400 hover:text-rose-700 cursor-pointer"
                    aria-label={`Remove ${c.code}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Import / Export CSV & JSON */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Import & Export Records (CSV / JSON)
          </h2>
          <p className="text-xs text-slate-500">
            Imports automatically validate and skip duplicate Code + Date + Time entries.
          </p>

          <div className="flex flex-wrap gap-2.5">
            <input
              ref={importFileRef}
              type="file"
              accept=".csv,.json,text/csv,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Import CSV / JSON
            </button>

            <button
              type="button"
              onClick={() =>
                triggerDownload(
                  `sample-labels-${new Date().toISOString().slice(0, 10)}.csv`,
                  recordsToCSV(records),
                  'text/csv;charset=utf-8'
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV ({records.length})
            </button>

            <button
              type="button"
              onClick={() =>
                triggerDownload(
                  `sample-labels-${new Date().toISOString().slice(0, 10)}.json`,
                  JSON.stringify(records, null, 2),
                  'application/json'
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
          </div>
        </section>

        {/* Full Workspace Backup & Restore */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Full Workspace Backup & Restore
          </h2>
          <p className="text-xs text-slate-500">
            Includes all sample records, custom codes, company name, and printing defaults. Stored offline in IndexedDB + localStorage.
          </p>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() =>
                triggerDownload(
                  `sample-label-backup-${new Date().toISOString().slice(0, 10)}.json`,
                  JSON.stringify(workspace, null, 2),
                  'application/json'
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download Full Backup
            </button>

            <input
              ref={backupFileRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => handleRestoreFile(e, 'replace')}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => backupFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Restore Backup (Replace)
            </button>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Restore the initial 30 demo records (6-Dec-26 to 8-Dec-26)
            </span>
            {confirmReset ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetDemoData();
                    setConfirmReset(false);
                    setStatusMessage('Reset workspace to 30 preloaded demo records.');
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-700 rounded-md hover:bg-rose-800 cursor-pointer"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Demo Data
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
