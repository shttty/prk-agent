import type { ImageContent } from "@earendil-works/pi-ai";

export type ToolObservationPart = "both" | "args" | "result";

export type ReadToolRequest = {
  readonly sessionId: string;
  readonly toolCallId: string;
  readonly part?: ToolObservationPart;
  readonly offset?: number;
};

export type ToolObservation = {
  readonly sessionId: string;
  readonly toolCallId: string;
  readonly toolName?: string;
  readonly status: "running" | "completed" | "error";
  readonly isError?: boolean;
  readonly hasArgumentsError?: true;
  readonly part: ToolObservationPart;
  readonly text: string;
  readonly nextOffset?: number;
  readonly totalChars: number;
  readonly argsBytes?: number;
  readonly resultBytes?: number;
  readonly images?: Pick<ImageContent, "type" | "mimeType" | "data">[];
  readonly imagesOmitted?: number;
};
