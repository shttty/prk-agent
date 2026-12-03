
export type WorkspaceFileFormat = "text" | "base64";

export interface WorkspaceFileMetadata {
  readonly name: string;
  readonly path: string;
  readonly type: string;
  readonly size: number | null;
  readonly mimetype: string | null;
  readonly last_modified: string | null;
  readonly writable: boolean | null;
  /** Modification time in epoch milliseconds (the same instant as `last_modified`). */
  readonly modified: number;
  /** Listings only, when the target's `stat` reports them: `rwxr-xr-x` without the type character. */
  readonly permissions?: string;
  readonly owner?: string;
  readonly group?: string;
  /** Birth time in epoch milliseconds, where the file system records one. */
  readonly created?: number;
  /** Listings only: a symbolic link whose target does not exist. */
  readonly dangling?: true;
}
