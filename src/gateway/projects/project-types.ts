export interface ProjectAssignment {
  readonly id: string;
  readonly name: string;
}

export interface ProjectSelection {
  readonly id?: string;
  readonly name: string;
}

export interface ProjectDefaults {
  readonly defaultTarget?: string | null;
  readonly defaultCwd?: string | null;
}

export interface CreateProjectRequest extends ProjectDefaults {
  readonly name: string;
}

export interface ProjectSnapshot {
  readonly id: string;
  readonly name: string;
  readonly created?: string;
  readonly defaultTarget?: string;
  readonly defaultCwd?: string;
}

export interface ProjectChangedEvent {
  type: "project_changed";
  timestamp: string;
  details: { project: ProjectSnapshot };
  sessionId?: never;
}

export interface ProjectRemovedEvent {
  type: "project_removed";
  timestamp: string;
  details: { projectId: string };
  sessionId?: never;
}
