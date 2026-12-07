import { readFileSync } from "node:fs";
import { Type } from "typebox";
import { Value } from "typebox/value";
import type { LimitsOptions } from "../../../config/limits/limits-options.ts";
import { subscriptionEventsSchema } from "../../../plugins/sessions/subscription-schema.ts";
import { routingIdentifier } from "../../wire/fields/is-routing-identifier.ts";
import type { SubscriptionRecord } from "../subscription-types.ts";

const records = Type.Array(Type.Object({
  subscriber: Type.String(), target: Type.String(), events: subscriptionEventsSchema, createdAt: Type.Integer({ minimum: 0 }),
}, { additionalProperties: false }));

export function loadSubscriptions(path: string, limits: LimitsOptions): readonly SubscriptionRecord[] {
  let text: string;
  try { text = readFileSync(path, "utf8"); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
  const value: unknown = JSON.parse(text);
  if (!Value.Check(records, value)) throw new Error(`Invalid session subscription document in ${path}.`);
  const keys = new Set<string>();
  for (const { subscriber, target } of value) {
    if (!routingIdentifier(subscriber, limits) || !routingIdentifier(target, limits)) throw new Error(`Invalid session ID in ${path}.`);
    const key = `${subscriber}\0${target}`;
    if (keys.has(key)) throw new Error(`Duplicate session subscription for ${subscriber} and ${target} in ${path}.`);
    keys.add(key);
  }
  return value;
}
