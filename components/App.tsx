'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Database,
  Grid,
  LayoutDashboard,
  Layers,
  Menu,
  PlusSquare,
  Printer,
  Settings,
  X,
} from 'lucide-react';
import { BulkGeneratorView } from '@/components/BulkGeneratorView';
import { DashboardView } from '@/components/DashboardView';
import { LabelStudioView } from '@/components/LabelStudioView';
import { OfflineBanner, PWAInstallButton } from '@/components/PWAInstallButton';
import { QuickEntryView } from '@/components/QuickEntryView';
import { RecordsView } from '@/components/RecordsView';
import { SampleLabelCard } from '@/components/SampleLabelCard';
import { SettingsView } from '@/components/SettingsView';
import {
  PRELOADED_CODES,
  SAMPLE_TIMES,
  formatSavedClock,
  getShiftForTime,
  makeDuplicateKey,
  normalizeSampleTime,
} from '@/lib/constants';
import {
  createInitialWorkspace,
  generateRecordId,
  loadPersistedWorkspace,
  resolveCodeMeta,
  savePersistedWorkspace,
} from '@/lib/storage';
import type {
  AppSettings,
  BulkGeneratorDraft,
  NavScreen,
  PersistedWorkspace,
  QuickEntryDraft,
  SampleCodeDef,
  SampleRecord,
  SampleSetId,
  SampleStatus,
} from '@/types/sample';

const NAV_ITEMS: Array<{
  id: NavScreen;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'quick-entry', label: 'Quick Entry', icon: PlusSquare },
  { id: 'bulk-generator', label: 'Bulk Generator', icon: Layers },
  { id: 'label-studio', label: 'Label Studio', icon: Grid },
  { id: 'records', label: 'Records', icon: Database },
  { id: 'settings', label: 'Settings & Backup', icon: Settings },
];

export default function App() {
  const [workspace, setWorkspace] = useState<PersistedWorkspace>(() =>
    createInitialWorkspace()
  );
  const [hydrated, setHydrated] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adHocPrintLabel, setAdHocPrintLabel] = useState<QuickEntryDraft | null>(
    null
  );
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hydrate from IndexedDB + localStorage on mount
  useEffect(() => {
    let active = true;
    loadPersistedWorkspace().then((loaded) => {
      if (!active) return;
      setWorkspace(loaded);
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Auto-save after every workspace change
  const commitWorkspace = useCallback(
    (updater: (prev: PersistedWorkspace) => PersistedWorkspace) => {
      setWorkspace((prev) => {
        const next = updater(prev);
        const stamped: PersistedWorkspace = {
          ...next,
          lastSavedAt: new Date().toISOString(),
        };
        if (saveTimerRef.current) {
          clearTimeout(saveTimerRef.current);
        }
        saveTimerRef.current = setTimeout(() => {
          void savePersistedWorkspace(stamped);
        }, 50);
        return stamped;
      });
    },
    []
  );

  const allCodes = useMemo<SampleCodeDef[]>(() => {
    return [...PRELOADED_CODES, ...workspace.customCodes];
  }, [workspace.customCodes]);

  const activeScreen = workspace.drafts.activeScreen;

  const setActiveScreen = useCallback(
    (screen: NavScreen) => {
      setMobileMenuOpen(false);
      commitWorkspace((prev) => ({
        ...prev,
        drafts: { ...prev.drafts, activeScreen: screen },
      }));
    },
    [commitWorkspace]
  );

  const handleSaveQuickEntry = useCallback(
    (entry: QuickEntryDraft, advanceMode: 'stay' | 'next') => {
      const cleanCode = entry.code.trim().toUpperCase();
      const cleanTime = normalizeSampleTime(entry.time);
      const dupKey = makeDuplicateKey(cleanCode, entry.dateISO, cleanTime);

      const exists = workspace.records.some(
        (r) => makeDuplicateKey(r.code, r.dateISO, r.time) === dupKey
      );
      if (exists) {
        return {
          ok: false,
          error: `Duplicate rejected: ${cleanCode} on ${entry.dateISO} at ${cleanTime} already exists.`,
        };
      }

      const meta = resolveCodeMeta(cleanCode, allCodes);
      const now = new Date().toISOString();
      const created: SampleRecord = {
        id: generateRecordId(),
        code: cleanCode,
        setId: meta.setId,
        parent: meta.parent,
        dateISO: entry.dateISO,
        time: cleanTime,
        shift: getShiftForTime(cleanTime),
        batch: entry.batch.trim(),
        status: entry.status,
        notes: entry.notes.trim(),
        createdAt: now,
        updatedAt: now,
      };

      // Compute next code or next time slot for Save & Next
      let nextDraft = { ...entry };
      if (advanceMode === 'next') {
        const sameSetCodes = allCodes.filter((c) => c.setId === meta.setId);
        const curIdx = sameSetCodes.findIndex(
          (c) => c.code.toUpperCase() === cleanCode
        );
        if (curIdx >= 0 && curIdx + 1 < sameSetCodes.length) {
          nextDraft.code = sameSetCodes[curIdx + 1].code;
        } else {
          if (sameSetCodes.length > 0) {
            nextDraft.code = sameSetCodes[0].code;
          }
          const tIdx = SAMPLE_TIMES.indexOf(cleanTime);
          if (tIdx >= 0 && tIdx + 1 < SAMPLE_TIMES.length) {
            nextDraft.time = SAMPLE_TIMES[tIdx + 1];
          }
        }
      }

      commitWorkspace((prev) => ({
        ...prev,
        records: [created, ...prev.records],
        drafts: {
          ...prev.drafts,
          quickEntry: nextDraft,
        },
      }));

      return { ok: true, createdId: created.id };
    },
    [workspace.records, allCodes, commitWorkspace]
  );

  const handleSaveSetGroup = useCallback(
    (
      setId: 'B' | 'D',
      dateISO: string,
      time: string,
      batch: string,
      status: SampleStatus,
      notes: string
    ) => {
      const cleanTime = normalizeSampleTime(time);
      const groupCodes = allCodes.filter((c) => c.setId === setId);
      const existingKeys = new Set(
        workspace.records.map((r) => makeDuplicateKey(r.code, r.dateISO, r.time))
      );
      const now = new Date().toISOString();
      const addedRecords: SampleRecord[] = [];
      let skipped = 0;

      for (const c of groupCodes) {
        const k = makeDuplicateKey(c.code, dateISO, cleanTime);
        if (existingKeys.has(k)) {
          skipped += 1;
          continue;
        }
        existingKeys.add(k);
        addedRecords.push({
          id: generateRecordId(),
          code: c.code,
          setId: c.setId,
          parent: c.parent,
          dateISO,
          time: cleanTime,
          shift: getShiftForTime(cleanTime),
          batch: batch.trim(),
          status,
          notes: notes.trim(),
          createdAt: now,
          updatedAt: now,
        });
      }

      if (addedRecords.length > 0) {
        commitWorkspace((prev) => ({
          ...prev,
          records: [...addedRecords, ...prev.records],
        }));
      }

      return { added: addedRecords.length, skipped };
    },
    [allCodes, workspace.records, commitWorkspace]
  );

  const handleGenerateBulk = useCallback(
    (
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
    ) => {
      const existingKeys = new Set(
        workspace.records.map((r) => makeDuplicateKey(r.code, r.dateISO, r.time))
      );
      const now = new Date().toISOString();
      const toCreate: SampleRecord[] = [];
      let skipped = 0;

      for (const c of candidates) {
        const cleanTime = normalizeSampleTime(c.time);
        const k = makeDuplicateKey(c.code, c.dateISO, cleanTime);
        if (existingKeys.has(k)) {
          skipped += 1;
          continue;
        }
        existingKeys.add(k);
        toCreate.push({
          id: generateRecordId(),
          code: c.code.trim().toUpperCase(),
          setId: c.setId,
          parent: c.parent,
          dateISO: c.dateISO,
          time: cleanTime,
          shift: getShiftForTime(cleanTime),
          batch: c.batch.trim(),
          status: c.status,
          notes: c.notes.trim(),
          createdAt: now,
          updatedAt: now,
        });
      }

      if (toCreate.length > 0) {
        commitWorkspace((prev) => ({
          ...prev,
          records: [...toCreate, ...prev.records],
        }));
      }

      return { created: toCreate.length, skipped };
    },
    [workspace.records, commitWorkspace]
  );

  const handleUpdateRecord = useCallback(
    (
      id: string,
      updates: Pick<
        SampleRecord,
        'code' | 'dateISO' | 'time' | 'batch' | 'status' | 'notes'
      >
    ) => {
      const cleanCode = updates.code.trim().toUpperCase();
      const cleanTime = normalizeSampleTime(updates.time);
      const targetKey = makeDuplicateKey(cleanCode, updates.dateISO, cleanTime);

      const conflict = workspace.records.some(
        (r) =>
          r.id !== id &&
          makeDuplicateKey(r.code, r.dateISO, r.time) === targetKey
      );
      if (conflict) {
        return {
          ok: false,
          error: `Duplicate conflict: ${cleanCode} on ${updates.dateISO} at ${cleanTime} already exists.`,
        };
      }

      const meta = resolveCodeMeta(cleanCode, allCodes);
      const now = new Date().toISOString();

      commitWorkspace((prev) => ({
        ...prev,
        records: prev.records.map((r) =>
          r.id === id
            ? {
                ...r,
                code: cleanCode,
                setId: meta.setId,
                parent: meta.parent,
                dateISO: updates.dateISO,
                time: cleanTime,
                shift: getShiftForTime(cleanTime),
                batch: updates.batch.trim(),
                status: updates.status,
                notes: updates.notes.trim(),
                updatedAt: now,
              }
            : r
        ),
      }));

      return { ok: true };
    },
    [workspace.records, allCodes, commitWorkspace]
  );

  const handleDeleteRecords = useCallback(
    (ids: string[]) => {
      const idSet = new Set(ids);
      commitWorkspace((prev) => ({
        ...prev,
        records: prev.records.filter((r) => !idSet.has(r.id)),
        drafts: {
          ...prev.drafts,
          selectedLabelIds: prev.drafts.selectedLabelIds.filter(
            (x) => !idSet.has(x)
          ),
        },
      }));
    },
    [commitWorkspace]
  );

  const handleDuplicateToQuickEntry = useCallback(
    (record: SampleRecord) => {
      const idx = SAMPLE_TIMES.indexOf(record.time);
      const nextTime =
        idx >= 0 && idx + 1 < SAMPLE_TIMES.length
          ? SAMPLE_TIMES[idx + 1]
          : SAMPLE_TIMES[0];

      commitWorkspace((prev) => ({
        ...prev,
        drafts: {
          ...prev.drafts,
          activeScreen: 'quick-entry',
          quickEntry: {
            code: record.code,
            dateISO: record.dateISO,
            time: nextTime,
            batch: record.batch,
            status: 'Logged',
            notes: record.notes,
          },
        },
      }));
    },
    [commitWorkspace]
  );

  const handleFillMissingSlot = useCallback(
    (code: string, dateISO: string, time: string) => {
      commitWorkspace((prev) => ({
        ...prev,
        drafts: {
          ...prev.drafts,
          activeScreen: 'quick-entry',
          quickEntry: {
            ...prev.drafts.quickEntry,
            code,
            dateISO,
            time,
          },
        },
      }));
    },
    [commitWorkspace]
  );

  const handleTriggerPrintForIds = useCallback(
    (ids: string[]) => {
      setAdHocPrintLabel(null);
      commitWorkspace((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          printSelectedOnly: ids.length > 0,
        },
        drafts: {
          ...prev.drafts,
          activeScreen: 'label-studio',
          selectedLabelIds: ids,
        },
      }));
      setTimeout(() => {
        window.print();
      }, 120);
    },
    [commitWorkspace]
  );

  const handlePrintFromStudio = useCallback(
    (printedIds: string[]) => {
      setAdHocPrintLabel(null);
      if (printedIds.length > 0) {
        const printedSet = new Set(printedIds);
        const now = new Date().toISOString();
        commitWorkspace((prev) => ({
          ...prev,
          records: prev.records.map((r) =>
            printedSet.has(r.id) && r.status === 'Logged'
              ? { ...r, status: 'Printed', updatedAt: now }
              : r
          ),
        }));
      }
      setTimeout(() => {
        window.print();
      }, 80);
    },
    [commitWorkspace]
  );

  const handlePrintPreviewAdHoc = useCallback((draft: QuickEntryDraft) => {
    setAdHocPrintLabel({ ...draft });
    setTimeout(() => {
      window.print();
    }, 80);
  }, []);

  // Global keyboard shortcuts: Ctrl+S (save) and Ctrl+P (print)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;

      if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (activeScreen === 'quick-entry') {
          handleSaveQuickEntry(workspace.drafts.quickEntry, 'stay');
        } else {
          commitWorkspace((prev) => ({ ...prev }));
        }
      } else if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setAdHocPrintLabel(null);
        if (activeScreen !== 'label-studio') {
          commitWorkspace((prev) => ({
            ...prev,
            drafts: { ...prev.drafts, activeScreen: 'label-studio' },
          }));
          setTimeout(() => {
            window.print();
          }, 120);
        } else {
          window.print();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeScreen, workspace.drafts.quickEntry, handleSaveQuickEntry, commitWorkspace]);

  useEffect(() => {
    const clearAdHoc = () => setAdHocPrintLabel(null);
    window.addEventListener('afterprint', clearAdHoc);
    return () => window.removeEventListener('afterprint', clearAdHoc);
  }, []);

  const savedClock = formatSavedClock(workspace.lastSavedAt);

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Ad-hoc Single Label Print Container (only active when printing from Quick Entry preview) */}
      {adHocPrintLabel && (
        <div className="hidden print-only-container">
          <div className="grid grid-cols-4 gap-2">
            <SampleLabelCard
              code={adHocPrintLabel.code}
              dateISO={adHocPrintLabel.dateISO}
              time={adHocPrintLabel.time}
              density="cols-4"
            />
          </div>
        </div>
      )}

      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-150 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="h-14 px-5 border-b border-slate-200 flex items-center justify-between">
            <span className="font-bold text-sm tracking-tight text-slate-900 whitespace-nowrap">
              SampleLabels
            </span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav className="p-3 space-y-1" aria-label="Primary Navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveScreen(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-200 space-y-2.5 text-xs text-slate-500">
          <div className="flex items-center justify-between font-mono tabular-nums">
            <span>Total Labels</span>
            <span className="font-semibold text-slate-900">
              {workspace.records.length}
            </span>
          </div>
          <div className="flex items-center justify-between font-mono tabular-nums">
            <span>Codes Pool</span>
            <span className="font-semibold text-slate-900">
              {allCodes.length}
            </span>
          </div>
          <div className="pt-2 border-t border-slate-100 text-[11px] leading-relaxed text-slate-400">
            Shortcuts: Enter Save & Next · Ctrl+S Save · Ctrl+P Print
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Utility Bar */}
        <header className="no-print h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-xs font-medium text-slate-500 truncate">
              {workspace.settings.companyName}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <OfflineBanner />

            <div
              className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap"
              aria-live="polite"
            >
              <Check className="w-3.5 h-3.5 text-emerald-700" />
              <span>Saved at {savedClock}</span>
            </div>

            <PWAInstallButton />

            <button
              type="button"
              onClick={() => {
                setAdHocPrintLabel(null);
                if (activeScreen !== 'label-studio') {
                  setActiveScreen('label-studio');
                } else {
                  window.print();
                }
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print View
            </button>
          </div>
        </header>

        {/* Active Screen Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto print:p-0 print:max-w-none">
          {!hydrated ? (
            <div className="no-print space-y-4 py-8">
              <div className="h-8 w-56 bg-slate-200 rounded animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="h-28 bg-slate-200 rounded animate-pulse" />
                <div className="h-28 bg-slate-200 rounded animate-pulse" />
                <div className="h-28 bg-slate-200 rounded animate-pulse" />
                <div className="h-28 bg-slate-200 rounded animate-pulse" />
              </div>
            </div>
          ) : (
            <>
              {activeScreen === 'dashboard' && (
                <DashboardView
                  records={workspace.records}
                  allCodes={allCodes}
                  companyName={workspace.settings.companyName}
                  onNavigate={setActiveScreen}
                  onFillMissingSlot={handleFillMissingSlot}
                  onPrintRecordIds={handleTriggerPrintForIds}
                />
              )}

              {activeScreen === 'quick-entry' && (
                <QuickEntryView
                  draft={workspace.drafts.quickEntry}
                  records={workspace.records}
                  allCodes={allCodes}
                  onChangeDraft={(nextDraft) =>
                    commitWorkspace((prev) => ({
                      ...prev,
                      drafts: { ...prev.drafts, quickEntry: nextDraft },
                    }))
                  }
                  onSaveRecord={handleSaveQuickEntry}
                  onSaveSetGroup={handleSaveSetGroup}
                  onPrintPreviewRecord={handlePrintPreviewAdHoc}
                />
              )}

              {activeScreen === 'bulk-generator' && (
                <BulkGeneratorView
                  draft={workspace.drafts.bulkGenerator}
                  records={workspace.records}
                  allCodes={allCodes}
                  onChangeDraft={(nextDraft: BulkGeneratorDraft) =>
                    commitWorkspace((prev) => ({
                      ...prev,
                      drafts: { ...prev.drafts, bulkGenerator: nextDraft },
                    }))
                  }
                  onGenerateRecords={handleGenerateBulk}
                />
              )}

              {activeScreen === 'label-studio' && (
                <LabelStudioView
                  records={workspace.records}
                  columns={workspace.settings.defaultColumns}
                  printSelectedOnly={workspace.settings.printSelectedOnly}
                  selectedIds={workspace.drafts.selectedLabelIds}
                  onChangeColumns={(cols) =>
                    commitWorkspace((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, defaultColumns: cols },
                    }))
                  }
                  onTogglePrintSelectedOnly={(val) =>
                    commitWorkspace((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, printSelectedOnly: val },
                    }))
                  }
                  onChangeSelectedIds={(ids) =>
                    commitWorkspace((prev) => ({
                      ...prev,
                      drafts: { ...prev.drafts, selectedLabelIds: ids },
                    }))
                  }
                  onTriggerPrint={handlePrintFromStudio}
                />
              )}

              {activeScreen === 'records' && (
                <RecordsView
                  records={workspace.records}
                  allCodes={allCodes}
                  onUpdateRecord={handleUpdateRecord}
                  onDuplicateRecord={handleDuplicateToQuickEntry}
                  onDeleteRecords={handleDeleteRecords}
                  onBulkPrintRecords={handleTriggerPrintForIds}
                />
              )}

              {activeScreen === 'settings' && (
                <SettingsView
                  settings={workspace.settings}
                  customCodes={workspace.customCodes}
                  allCodes={allCodes}
                  records={workspace.records}
                  workspace={workspace}
                  onUpdateSettings={(nextSettings: AppSettings) =>
                    commitWorkspace((prev) => ({
                      ...prev,
                      settings: nextSettings,
                    }))
                  }
                  onAddCustomCode={(codeDef) =>
                    commitWorkspace((prev) => ({
                      ...prev,
                      customCodes: [...prev.customCodes, codeDef],
                    }))
                  }
                  onRemoveCustomCode={(id) =>
                    commitWorkspace((prev) => ({
                      ...prev,
                      customCodes: prev.customCodes.filter((c) => c.id !== id),
                    }))
                  }
                  onImportRecords={(newRecords) =>
                    commitWorkspace((prev) => ({
                      ...prev,
                      records: [...newRecords, ...prev.records],
                    }))
                  }
                  onRestoreBackup={(backup, mode) => {
                    let finalCount = 0;
                    commitWorkspace((prev) => {
                      const nextRecords =
                        mode === 'replace'
                          ? backup.records
                          : [...backup.records, ...prev.records];
                      finalCount = nextRecords.length;
                      return {
                        version: 1,
                        records: nextRecords,
                        customCodes: Array.isArray(backup.customCodes)
                          ? backup.customCodes
                          : prev.customCodes,
                        settings: backup.settings
                          ? { ...prev.settings, ...backup.settings }
                          : prev.settings,
                        drafts: prev.drafts,
                        lastSavedAt: new Date().toISOString(),
                      };
                    });
                    return { recordsCount: finalCount };
                  }}
                  onResetDemoData={() => {
                    const fresh = createInitialWorkspace();
                    commitWorkspace((prev) => ({
                      ...fresh,
                      drafts: {
                        ...fresh.drafts,
                        activeScreen: prev.drafts.activeScreen,
                      },
                    }));
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
