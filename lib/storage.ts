import {
  DEFAULT_DRAFTS,
  DEFAULT_SETTINGS,
  PRELOADED_CODES,
  buildDemoRecords,
  getShiftForTime,
  makeDuplicateKey,
  normalizeSampleTime,
  parseFlexibleDateToISO,
} from '@/lib/constants';
import type {
  PersistedWorkspace,
  SampleCodeDef,
  SampleRecord,
  SampleSetId,
  SampleStatus,
} from '@/types/sample';

const DB_NAME = 'sample_label_entry_db';
const DB_VERSION = 1;
const STORE_NAME = 'workspace';
const WORKSPACE_KEY = 'primary_workspace_v1';
const LOCAL_STORAGE_KEY = 'sample_label_workspace_v1';

function openIndexedDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
  });
}

async function readFromIndexedDB(): Promise<PersistedWorkspace | null> {
  try {
    const db = await openIndexedDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(WORKSPACE_KEY);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as PersistedWorkspace | undefined) ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

async function writeToIndexedDB(payload: PersistedWorkspace): Promise<void> {
  try {
    const db = await openIndexedDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(payload, WORKSPACE_KEY);
      req.onsuccess = () => {
        db.close();
        resolve();
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  } catch {
    // Fallback handled by localStorage mirror
  }
}

function readFromLocalStorage(): PersistedWorkspace | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PersistedWorkspace;
  } catch {
    return null;
  }
}

function writeToLocalStorage(payload: PersistedWorkspace): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function createInitialWorkspace(): PersistedWorkspace {
  return {
    version: 1,
    records: buildDemoRecords(),
    customCodes: [],
    settings: { ...DEFAULT_SETTINGS },
    drafts: {
      activeScreen: DEFAULT_DRAFTS.activeScreen,
      quickEntry: { ...DEFAULT_DRAFTS.quickEntry },
      bulkGenerator: {
        ...DEFAULT_DRAFTS.bulkGenerator,
        selectedCodes: [...DEFAULT_DRAFTS.bulkGenerator.selectedCodes],
        selectedTimes: [...DEFAULT_DRAFTS.bulkGenerator.selectedTimes],
      },
      selectedLabelIds: [],
    },
    lastSavedAt: new Date().toISOString(),
  };
}

function mergeHydratedWorkspace(raw: PersistedWorkspace): PersistedWorkspace {
  const initial = createInitialWorkspace();
  return {
    version: 1,
    records: Array.isArray(raw.records) ? raw.records : initial.records,
    customCodes: Array.isArray(raw.customCodes) ? raw.customCodes : [],
    settings: { ...initial.settings, ...(raw.settings ?? {}) },
    drafts: {
      activeScreen: raw.drafts?.activeScreen ?? initial.drafts.activeScreen,
      quickEntry: { ...initial.drafts.quickEntry, ...(raw.drafts?.quickEntry ?? {}) },
      bulkGenerator: {
        ...initial.drafts.bulkGenerator,
        ...(raw.drafts?.bulkGenerator ?? {}),
      },
      selectedLabelIds: Array.isArray(raw.drafts?.selectedLabelIds)
        ? raw.drafts.selectedLabelIds
        : [],
    },
    lastSavedAt: raw.lastSavedAt ?? new Date().toISOString(),
  };
}

/**
 * Loads workspace preferring IndexedDB, falling back to localStorage,
 * and seeding the 30 demo records on initial load.
 */
export async function loadPersistedWorkspace(): Promise<PersistedWorkspace> {
  const idbData = await readFromIndexedDB();
  const lsData = readFromLocalStorage();

  if (idbData && lsData) {
    const idbTime = idbData.lastSavedAt ? new Date(idbData.lastSavedAt).getTime() : 0;
    const lsTime = lsData.lastSavedAt ? new Date(lsData.lastSavedAt).getTime() : 0;
    const chosen = lsTime > idbTime ? lsData : idbData;
    return mergeHydratedWorkspace(chosen);
  }
  if (idbData) {
    writeToLocalStorage(idbData);
    return mergeHydratedWorkspace(idbData);
  }
  if (lsData) {
    await writeToIndexedDB(lsData);
    return mergeHydratedWorkspace(lsData);
  }

  const seeded = createInitialWorkspace();
  await savePersistedWorkspace(seeded);
  return seeded;
}

/**
 * Dual-writes workspace to both localStorage and IndexedDB simultaneously.
 */
export async function savePersistedWorkspace(
  workspace: PersistedWorkspace
): Promise<PersistedWorkspace> {
  const stamped: PersistedWorkspace = {
    ...workspace,
    lastSavedAt: workspace.lastSavedAt ?? new Date().toISOString(),
  };
  writeToLocalStorage(stamped);
  await writeToIndexedDB(stamped);
  return stamped;
}

export function generateRecordId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `rec-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function resolveCodeMeta(
  code: string,
  allCodes: SampleCodeDef[]
): { setId: SampleSetId; parent?: string } {
  const upper = code.trim().toUpperCase();
  const found = allCodes.find((c) => c.code.toUpperCase() === upper);
  if (found) {
    return { setId: found.setId, parent: found.parent };
  }
  const preloaded = PRELOADED_CODES.find((c) => c.code.toUpperCase() === upper);
  if (preloaded) {
    return { setId: preloaded.setId, parent: preloaded.parent };
  }
  return { setId: 'CUSTOM' };
}

export function recordsToCSV(records: SampleRecord[]): string {
  const header = ['Code', 'Set', 'Parent', 'Date', 'Time', 'Shift', 'Batch', 'Status', 'Notes'];
  const escapeCell = (val: string) => {
    const safe = val.replace(/"/g, '""');
    return /[",\n\r]/.test(safe) ? `"${safe}"` : safe;
  };
  const rows = records.map((r) =>
    [
      r.code,
      r.setId,
      r.parent ?? '',
      r.dateISO,
      r.time,
      r.shift,
      r.batch,
      r.status,
      r.notes,
    ]
      .map(escapeCell)
      .join(',')
  );
  return [header.join(','), ...rows].join('\n');
}

function parseCSVLine(line: string): string[] {
  const out: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  out.push(current.trim());
  return out;
}

export function parseRecordsFromCSV(
  csvText: string,
  allCodes: SampleCodeDef[],
  existingRecords: SampleRecord[]
): { imported: SampleRecord[]; skippedDuplicates: number; invalidRows: number } {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) {
    return { imported: [], skippedDuplicates: 0, invalidRows: 0 };
  }

  const firstCells = parseCSVLine(lines[0]).map((c) => c.toLowerCase());
  const hasHeader = firstCells.includes('code') || firstCells.includes('sample code');
  const startIdx = hasHeader ? 1 : 0;

  const colIdx = {
    code: hasHeader ? firstCells.findIndex((c) => c === 'code' || c === 'sample code') : 0,
    set: hasHeader ? firstCells.findIndex((c) => c === 'set' || c === 'setid') : 1,
    parent: hasHeader ? firstCells.findIndex((c) => c === 'parent') : 2,
    date: hasHeader ? firstCells.findIndex((c) => c === 'date' || c === 'dateiso') : 3,
    time: hasHeader ? firstCells.findIndex((c) => c === 'time') : 4,
    batch: hasHeader ? firstCells.findIndex((c) => c === 'batch') : 6,
    status: hasHeader ? firstCells.findIndex((c) => c === 'status') : 7,
    notes: hasHeader ? firstCells.findIndex((c) => c === 'notes') : 8,
  };

  const seenKeys = new Set(
    existingRecords.map((r) => makeDuplicateKey(r.code, r.dateISO, r.time))
  );
  const imported: SampleRecord[] = [];
  let skippedDuplicates = 0;
  let invalidRows = 0;
  const now = new Date().toISOString();

  const validStatuses = new Set<SampleStatus>([
    'Logged',
    'Printed',
    'Sampled',
    'Verified',
    'Hold',
  ]);

  for (let i = startIdx; i < lines.length; i++) {
    const cells = parseCSVLine(lines[i]);
    const rawCode = (colIdx.code >= 0 ? cells[colIdx.code] : cells[0]) ?? '';
    const rawDate = (colIdx.date >= 0 ? cells[colIdx.date] : cells[1]) ?? '';
    const rawTime = (colIdx.time >= 0 ? cells[colIdx.time] : cells[2]) ?? '';

    const code = rawCode.trim().toUpperCase();
    const dateISO = parseFlexibleDateToISO(rawDate);
    const time = normalizeSampleTime(rawTime);

    if (!code || !dateISO || !time) {
      invalidRows += 1;
      continue;
    }

    const dupKey = makeDuplicateKey(code, dateISO, time);
    if (seenKeys.has(dupKey)) {
      skippedDuplicates += 1;
      continue;
    }
    seenKeys.add(dupKey);

    const meta = resolveCodeMeta(code, allCodes);
    const rawSet = colIdx.set >= 0 ? (cells[colIdx.set] ?? '').toUpperCase() : '';
    const setId: SampleSetId =
      rawSet === 'A' || rawSet === 'B' || rawSet === 'C' || rawSet === 'D' || rawSet === 'CUSTOM'
        ? rawSet
        : meta.setId;

    const rawStatus = colIdx.status >= 0 ? (cells[colIdx.status] ?? '').trim() : 'Logged';
    const status: SampleStatus = validStatuses.has(rawStatus as SampleStatus)
      ? (rawStatus as SampleStatus)
      : 'Logged';

    imported.push({
      id: generateRecordId(),
      code,
      setId,
      parent: (colIdx.parent >= 0 ? cells[colIdx.parent] : '') || meta.parent,
      dateISO,
      time,
      shift: getShiftForTime(time),
      batch: (colIdx.batch >= 0 ? cells[colIdx.batch] : '') || '',
      status,
      notes: (colIdx.notes >= 0 ? cells[colIdx.notes] : '') || '',
      createdAt: now,
      updatedAt: now,
    });
  }

  return { imported, skippedDuplicates, invalidRows };
}
