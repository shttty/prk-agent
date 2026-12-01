export type PendingKernelMemory = Map<string, { owner: string; resolve(approve: boolean): void }>;
