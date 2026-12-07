import type {
  AppDrafts,
  AppSettings,
  SampleCodeDef,
  SampleRecord,
  SampleSetId,
  SampleStatus,
  ShiftType,
} from '@/types/sample';

export const SAMPLE_TIMES: readonly string[] = [
  '00:00hrs',
  '02:00hrs',
  '04:00hrs',
  '06:00hrs',
  '08:00hrs',
  '10:00hrs',
  '12:00hrs',
  '14:00hrs',
  '16:00hrs',
  '18:00hrs',
  '20:00hrs',
  '22:00hrs',
] as const;

export const DAY_SHIFT_TIMES: readonly string[] = [
  '08:00hrs',
  '10:00hrs',
  '12:00hrs',
  '14:00hrs',
  '16:00hrs',
  '18:00hrs',
] as const;

export const NIGHT_SHIFT_TIMES: readonly string[] = [
  '20:00hrs',
  '22:00hrs',
  '00:00hrs',
  '02:00hrs',
  '04:00hrs',
  '06:00hrs',
] as const;

export const SAMPLE_STATUSES: readonly SampleStatus[] = [
  'Logged',
  'Printed',
  'Sampled',
  'Verified',
  'Hold',
] as const;

export const SET_METADATA: Record<
  SampleSetId,
  { label: string; shortLabel: string; summary: string; sharedDateTime?: boolean }
> = {
  A: {
    label: 'Set A — Leach & Heap Circuits',
    shortLabel: 'Set A',
    summary: 'PLS, RAD, ILS, ILD, LP1–LP15, HEAP 4–11 SPECIAL, SPECIAL SAMPLE',
  },
  B: {
    label: 'Set B — SX1 Train (Shared Date & Time)',
    shortLabel: 'Set B',
    summary: 'PCF1, SEX1, PLD, RAF (all 4 share same date and time)',
    sharedDateTime: true,
  },
  C: {
    label: 'Set C — SX2 Parent Circuit',
    shortLabel: 'Set C',
    summary: 'SX2 parent with PCF, SEX, PLD, RAF, Loaded & Stripped Organic',
  },
  D: {
    label: 'Set D — Clarifiers (Shared Date & Time)',
    shortLabel: 'Set D',
    summary: 'CCF1, CCF2 (share same date and time)',
    sharedDateTime: true,
  },
  CUSTOM: {
    label: 'Custom Sample Codes',
    shortLabel: 'Custom',
    summary: 'User-defined process and special sample codes',
  },
};

const SET_A_CODES: SampleCodeDef[] = [
  'PLS',
  'RAD',
  'ILS',
  'ILD',
  'LP1',
  'LP2',
  'LP3',
  '2LP4',
  '2LP5',
  '2LP6',
  '2LP7',
  '2LP8',
  '2LP9',
  '2LP10',
  '2LP11',
  'LP12',
  'LP13',
  'LP14',
  'LP15',
  'HEAP 4 SPECIAL',
  'HEAP 5 SPECIAL',
  'HEAP 6 SPECIAL',
  'HEAP 7 SPECIAL',
  'HEAP 8 SPECIAL',
  'HEAP 9 SPECIAL',
  'HEAP 10 SPECIAL',
  'HEAP 11 SPECIAL',
  'SPECIAL SAMPLE',
].map((code) => ({
  id: `A:${code}`,
  code,
  setId: 'A',
  description: code.startsWith('HEAP')
    ? 'Heap pad composite special sample'
    : 'Primary leach & pond circuit sample',
}));

const SET_B_CODES: SampleCodeDef[] = ['PCF1', 'SEX1', 'PLD', 'RAF'].map((code) => ({
  id: `B:${code}`,
  code,
  setId: 'B',
  description: 'SX1 train synchronous sample (shared date & time)',
}));

const SET_C_CODES: SampleCodeDef[] = [
  {
    id: 'C:SX2 PCF',
    code: 'SX2 PCF',
    setId: 'C',
    parent: 'SX2',
    subCode: 'PCF',
    description: 'SX2 Parent — Pregnant Clarifier Feed',
  },
  {
    id: 'C:SX2 SEX',
    code: 'SX2 SEX',
    setId: 'C',
    parent: 'SX2',
    subCode: 'SEX',
    description: 'SX2 Parent — Solvent Extraction Feed',
  },
  {
    id: 'C:SX2 PLD',
    code: 'SX2 PLD',
    setId: 'C',
    parent: 'SX2',
    subCode: 'PLD',
    description: 'SX2 Parent — Pregnant Leach Discharge',
  },
  {
    id: 'C:SX2 RAF',
    code: 'SX2 RAF',
    setId: 'C',
    parent: 'SX2',
    subCode: 'RAF',
    description: 'SX2 Parent — Raffinate Return',
  },
  {
    id: 'C:SX2 LOADED ORGANIC',
    code: 'SX2 LOADED ORGANIC',
    setId: 'C',
    parent: 'SX2',
    subCode: 'LOADED ORGANIC',
    description: 'SX2 Parent — Loaded Organic Phase',
  },
  {
    id: 'C:SX2 STRIPPED ORGANIC',
    code: 'SX2 STRIPPED ORGANIC',
    setId: 'C',
    parent: 'SX2',
    subCode: 'STRIPPED ORGANIC',
    description: 'SX2 Parent — Stripped Organic Phase',
  },
];

const SET_D_CODES: SampleCodeDef[] = ['CCF1', 'CCF2'].map((code) => ({
  id: `D:${code}`,
  code,
  setId: 'D',
  description: 'Clarifier check feed (shared date & time)',
}));

export const PRELOADED_CODES: SampleCodeDef[] = [
  ...SET_A_CODES,
  ...SET_B_CODES,
  ...SET_C_CODES,
  ...SET_D_CODES,
];

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const MONTH_INDEX: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

/**
 * Formats YYYY-MM-DD into D-Mon-YY (e.g. 2026-12-07 -> "7-Dec-26").
 * Matches the specification: "format DD-Mon-YY, example 7-Dec-26".
 */
export function formatLabelDate(dateISO: string): string {
  if (!dateISO || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) {
    return dateISO || '7-Dec-26';
  }
  const [yearStr, monthStr, dayStr] = dateISO.split('-');
  const day = parseInt(dayStr, 10);
  const monthIdx = parseInt(monthStr, 10) - 1;
  const yy = yearStr.slice(-2);
  const mon = MONTHS_SHORT[monthIdx] ?? 'Jan';
  return `${day}-${mon}-${yy}`;
}

/**
 * Parses flexible date inputs ("2026-12-07", "7-Dec-26", "07-Dec-2026") to YYYY-MM-DD.
 */
export function parseFlexibleDateToISO(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const dMonY = trimmed.match(/^(\d{1,2})[-\s]([A-Za-z]{3})[-\s](\d{2,4})$/);
  if (dMonY) {
    const day = parseInt(dMonY[1], 10);
    const monIdx = MONTH_INDEX[dMonY[2].toLowerCase()];
    let year = parseInt(dMonY[3], 10);
    if (dMonY[3].length === 2) {
      year += 2000;
    }
    if (monIdx !== undefined && day >= 1 && day <= 31) {
      const mm = String(monIdx + 1).padStart(2, '0');
      const dd = String(day).padStart(2, '0');
      return `${year}-${mm}-${dd}`;
    }
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return null;
}

/**
 * Normalizes a time input like "12:00", "12:00hrs", "8:00" into "HH:00hrs".
 */
export function normalizeSampleTime(raw: string): string {
  const match = raw.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(?:hrs)?$/i);
  if (match) {
    const hh = String(parseInt(match[1], 10) % 24).padStart(2, '0');
    const mm = match[2] ?? '00';
    return `${hh}:${mm}hrs`;
  }
  return raw.trim();
}

/**
 * Shifts rule:
 * Day: 08:00 to 18:00hrs (hours 8..18 inclusive)
 * Night: 20:00 to 06:00hrs (hours 20, 22, 0, 2, 4, 6)
 */
export function getShiftForTime(time: string): ShiftType {
  const match = time.match(/^(\d{1,2}):/);
  const hour = match ? parseInt(match[1], 10) : 12;
  if (hour >= 8 && hour <= 18) {
    return 'Day';
  }
  return 'Night';
}

export function formatSavedClock(isoString: string | null): string {
  if (!isoString) return '--:--:--';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '--:--:--';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function enumerateDateRangeISO(startISO: string, endISO: string): string[] {
  if (!startISO || !endISO) return [];
  const start = new Date(`${startISO}T00:00:00`);
  const end = new Date(`${endISO}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return [];
  }
  const dates: string[] = [];
  const cur = new Date(start);
  let safety = 0;
  while (cur <= end && safety < 90) {
    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, '0');
    const d = String(cur.getDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${d}`);
    cur.setDate(cur.getDate() + 1);
    safety += 1;
  }
  return dates;
}

export function makeDuplicateKey(code: string, dateISO: string, time: string): string {
  return `${code.trim().toUpperCase()}::${dateISO.trim()}::${normalizeSampleTime(time).toLowerCase()}`;
}

export const DEFAULT_SETTINGS: AppSettings = {
  companyName: 'Copperbelt Hydrometallurgy Laboratory',
  defaultBatchPrefix: 'LAB-26',
  defaultColumns: 4,
  printSelectedOnly: false,
};

export const DEFAULT_DRAFTS: AppDrafts = {
  activeScreen: 'dashboard',
  quickEntry: {
    code: 'PLS',
    dateISO: '2026-12-07',
    time: '12:00hrs',
    batch: 'B261207-D',
    status: 'Logged',
    notes: '',
  },
  bulkGenerator: {
    setId: 'B',
    selectedCodes: ['PCF1', 'SEX1', 'PLD', 'RAF'],
    startDateISO: '2026-12-07',
    endDateISO: '2026-12-08',
    timeMode: 'custom',
    selectedTimes: ['08:00hrs', '12:00hrs', '16:00hrs'],
    batch: 'B261207-BULK',
    status: 'Logged',
    notes: '',
  },
  selectedLabelIds: [],
};

/**
 * 30 realistic preloaded demo records spanning 6-Dec-26 to 8-Dec-26
 * across Sets A, B, C, and D, Day & Night shifts, zero duplicate Code+Date+Time.
 */
export function buildDemoRecords(): SampleRecord[] {
  const seedRows: Array<{
    code: string;
    setId: SampleSetId;
    parent?: string;
    dateISO: string;
    time: string;
    batch: string;
    status: SampleStatus;
    notes: string;
  }> = [
    // 6-Dec-26 (10 records)
    { code: 'PLS', setId: 'A', dateISO: '2026-12-06', time: '08:00hrs', batch: 'B261206-D1', status: 'Verified', notes: 'Morning pregnant leach composite' },
    { code: 'RAD', setId: 'A', dateISO: '2026-12-06', time: '08:00hrs', batch: 'B261206-D1', status: 'Verified', notes: 'Raffinate discharge check' },
    { code: 'ILS', setId: 'A', dateISO: '2026-12-06', time: '10:00hrs', batch: 'B261206-D1', status: 'Printed', notes: 'Intermediate leach solution' },
    { code: 'ILD', setId: 'A', dateISO: '2026-12-06', time: '10:00hrs', batch: 'B261206-D1', status: 'Printed', notes: 'Intermediate pond return' },
    { code: 'PCF1', setId: 'B', dateISO: '2026-12-06', time: '12:00hrs', batch: 'B261206-SX1', status: 'Verified', notes: 'SX1 noon sync sample' },
    { code: 'SEX1', setId: 'B', dateISO: '2026-12-06', time: '12:00hrs', batch: 'B261206-SX1', status: 'Verified', notes: 'SX1 noon sync sample' },
    { code: 'PLD', setId: 'B', dateISO: '2026-12-06', time: '12:00hrs', batch: 'B261206-SX1', status: 'Verified', notes: 'SX1 noon sync sample' },
    { code: 'RAF', setId: 'B', dateISO: '2026-12-06', time: '12:00hrs', batch: 'B261206-SX1', status: 'Verified', notes: 'SX1 noon sync sample' },
    { code: 'CCF1', setId: 'D', dateISO: '2026-12-06', time: '20:00hrs', batch: 'B261206-N1', status: 'Sampled', notes: 'Night shift clarifier 1' },
    { code: 'CCF2', setId: 'D', dateISO: '2026-12-06', time: '20:00hrs', batch: 'B261206-N1', status: 'Sampled', notes: 'Night shift clarifier 2' },

    // 7-Dec-26 (12 records)
    { code: 'LP1', setId: 'A', dateISO: '2026-12-07', time: '00:00hrs', batch: 'B261207-N1', status: 'Verified', notes: 'Midnight pond survey' },
    { code: 'LP2', setId: 'A', dateISO: '2026-12-07', time: '02:00hrs', batch: 'B261207-N1', status: 'Verified', notes: 'Pond 2 gravity feed' },
    { code: '2LP4', setId: 'A', dateISO: '2026-12-07', time: '06:00hrs', batch: 'B261207-N2', status: 'Printed', notes: 'End of night shift' },
    { code: 'PLS', setId: 'A', dateISO: '2026-12-07', time: '12:00hrs', batch: 'B261207-D1', status: 'Printed', notes: 'Noon main PLS header' },
    { code: 'HEAP 4 SPECIAL', setId: 'A', dateISO: '2026-12-07', time: '14:00hrs', batch: 'B261207-SP', status: 'Sampled', notes: 'Pad 4 trench assay' },
    { code: 'HEAP 5 SPECIAL', setId: 'A', dateISO: '2026-12-07', time: '14:00hrs', batch: 'B261207-SP', status: 'Sampled', notes: 'Pad 5 trench assay' },
    { code: 'SX2 PCF', setId: 'C', parent: 'SX2', dateISO: '2026-12-07', time: '16:00hrs', batch: 'B261207-SX2', status: 'Printed', notes: 'SX2 afternoon circuit run' },
    { code: 'SX2 SEX', setId: 'C', parent: 'SX2', dateISO: '2026-12-07', time: '16:00hrs', batch: 'B261207-SX2', status: 'Printed', notes: 'SX2 afternoon circuit run' },
    { code: 'SX2 PLD', setId: 'C', parent: 'SX2', dateISO: '2026-12-07', time: '16:00hrs', batch: 'B261207-SX2', status: 'Logged', notes: 'SX2 afternoon circuit run' },
    { code: 'SX2 RAF', setId: 'C', parent: 'SX2', dateISO: '2026-12-07', time: '16:00hrs', batch: 'B261207-SX2', status: 'Logged', notes: 'SX2 afternoon circuit run' },
    { code: 'SX2 LOADED ORGANIC', setId: 'C', parent: 'SX2', dateISO: '2026-12-07', time: '18:00hrs', batch: 'B261207-SX2', status: 'Sampled', notes: 'Organic phase Cu check' },
    { code: 'SX2 STRIPPED ORGANIC', setId: 'C', parent: 'SX2', dateISO: '2026-12-07', time: '18:00hrs', batch: 'B261207-SX2', status: 'Hold', notes: 'Re-test entrainment' },

    // 8-Dec-26 (8 records)
    { code: 'PCF1', setId: 'B', dateISO: '2026-12-08', time: '04:00hrs', batch: 'B261208-SX1', status: 'Logged', notes: 'Pre-dawn SX1 sync' },
    { code: 'SEX1', setId: 'B', dateISO: '2026-12-08', time: '04:00hrs', batch: 'B261208-SX1', status: 'Logged', notes: 'Pre-dawn SX1 sync' },
    { code: 'PLD', setId: 'B', dateISO: '2026-12-08', time: '04:00hrs', batch: 'B261208-SX1', status: 'Logged', notes: 'Pre-dawn SX1 sync' },
    { code: 'RAF', setId: 'B', dateISO: '2026-12-08', time: '04:00hrs', batch: 'B261208-SX1', status: 'Logged', notes: 'Pre-dawn SX1 sync' },
    { code: 'CCF1', setId: 'D', dateISO: '2026-12-08', time: '08:00hrs', batch: 'B261208-D1', status: 'Printed', notes: 'Morning clarifier check' },
    { code: 'CCF2', setId: 'D', dateISO: '2026-12-08', time: '08:00hrs', batch: 'B261208-D1', status: 'Printed', notes: 'Morning clarifier check' },
    { code: 'LP12', setId: 'A', dateISO: '2026-12-08', time: '10:00hrs', batch: 'B261208-D1', status: 'Logged', notes: 'Pond 12 line check' },
    { code: 'SPECIAL SAMPLE', setId: 'A', dateISO: '2026-12-08', time: '12:00hrs', batch: 'B261208-SP', status: 'Hold', notes: 'Metallurgical audit sample' },
  ];

  const baseTs = new Date('2026-12-06T08:00:00.000Z').getTime();
  return seedRows.map((row, idx) => {
    const ts = new Date(baseTs + idx * 1800000).toISOString();
    return {
      id: `demo-${String(idx + 1).padStart(2, '0')}`,
      code: row.code,
      setId: row.setId,
      parent: row.parent,
      dateISO: row.dateISO,
      time: row.time,
      shift: getShiftForTime(row.time),
      batch: row.batch,
      status: row.status,
      notes: row.notes,
      createdAt: ts,
      updatedAt: ts,
    };
  });
}
