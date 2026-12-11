export interface StoredProjectRecord {
  readonly id: string;
  readonly name: string;
  readonly created?: string;
  readonly archived: boolean;
  readonly defaultTarget?: string;
  readonly defaultCwd?: string;
}

export interface ProjectRecordOptions {
  readonly archived?: boolean;
  readonly defaultTarget?: string;
  readonly defaultCwd?: string;
}

export interface ProjectRecordPatch {
  readonly name?: string;
  readonly archived?: boolean;
  readonly defaultTarget?: string | null;
  readonly defaultCwd?: string | null;
}
