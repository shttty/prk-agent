/** One row of a directory listing (what the Gateway's file listing returns per entry). Times are epoch milliseconds;
 * permissions, owner, group and creation time are absent where the target's `stat` does not report them. */
export type DirEntry = {
  name: string; path: string; type: "directory" | "file"; size?: number; mimetype?: string; last_modified?: string;
  modified?: number; created?: number; permissions?: string; owner?: string; group?: string; dangling?: true;
};
