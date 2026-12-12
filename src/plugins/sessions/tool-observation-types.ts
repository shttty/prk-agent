import type { Static } from "typebox";
import type { ReadToolSchemas } from "./tools/read-tool.ts";

export type ReadToolRequest = Readonly<Static<ReadToolSchemas["parameters"]>>;
export type ToolObservation = Readonly<Static<ReadToolSchemas["outputSchema"]>>;
export type ToolObservationPart = ToolObservation["part"];
