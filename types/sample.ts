export type SampleSetId = 'A' | 'B' | 'C' | 'D' | 'CUSTOM';

export type ShiftType = 'Day' | 'Night';

export type SampleStatus = 'Logged' | 'Printed' | 'Sampled' | 'Verified' | 'Hold';

export type NavScreen =
  | 'dashboard'
  | 'quick-entry'
  | 'bulk-generator'
  | 'label-studio'
  | 'records'
  | 'settings';

export interface SampleCodeDef {
  id: string;
  code: string;
  setId: SampleSetId;
  parent?: string;
  subCode?: string;
  description?: string;
  isCustom?: boolean;
}

export interface SampleRecord {
  id: string;
  code: string;
  setId: SampleSetId;
  parent?: string;
  dateISO: string; // YYYY-MM-DD
  time: string; // e.g. 12:00hrs
  shift: ShiftType;
  batch: string;
  status: SampleStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  companyName: string;
  defaultBatchPrefix: string;
  defaultColumns: 4 | 6 | 8;
  printSelectedOnly: boolean;
}

export interface QuickEntryDraft {
  code: string;
  dateISO: string;
  time: string;
  batch: string;
  status: SampleStatus;
  notes: string;
}

export interface BulkGeneratorDraft {
  setId: SampleSetId;
  selectedCodes: string[];
  startDateISO: string;
  endDateISO: string;
  timeMode: 'all-2hr' | 'day-shift' | 'night-shift' | 'custom';
  selectedTimes: string[];
  batch: string;
  status: SampleStatus;
  notes: string;
}

export interface AppDrafts {
  activeScreen: NavScreen;
  quickEntry: QuickEntryDraft;
  bulkGenerator: BulkGeneratorDraft;
  selectedLabelIds: string[];
}

export interface PersistedWorkspace {
  version: number;
  records: SampleRecord[];
  customCodes: SampleCodeDef[];
  settings: AppSettings;
  drafts: AppDrafts;
  lastSavedAt: string | null; // ISO timestamp
}
