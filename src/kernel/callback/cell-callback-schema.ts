import { Type, type Static } from "typebox";
import { workspaceFileParameters as file } from "../../codemode/kernel-protocol/workspace-file.ts";

const closed = { additionalProperties: false };
const result = Type.Literal("file");
const socket = Type.String({ minLength: 1 });
export const gatewayRequest = Type.Union([
  Type.Object({ name: Type.String(), args: Type.Record(Type.String(), Type.Unknown()) }, closed),
  Type.Object({ name: Type.Literal("read"), args: file.read, result }, closed),
  Type.Object({ name: Type.Literal("edit"), args: file.edit, result, socket }, closed),
  Type.Object({ name: Type.Literal("write"), args: file.write, result, socket }, closed),
]);
/** gateway.describe() sends nothing, describe(name) a name, search(query, limit) a query; the Gateway answers all three on this channel. */
export const describeRequest = Type.Object({
  name: Type.Optional(Type.Union([Type.String(), Type.Null()])),
  query: Type.Optional(Type.String({ minLength: 1 })),
  limit: Type.Optional(Type.Integer({ minimum: 1 })),
});
export type GatewayDescribeRequest = Static<typeof describeRequest>;
