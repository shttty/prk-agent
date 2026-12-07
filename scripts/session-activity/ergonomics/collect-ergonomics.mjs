export function collectErgonomics() {
  const byModel = new Map();
  function bucket(model) {
    if (!byModel.has(model)) byModel.set(model, emptyBucket());
    return byModel.get(model);
  }
  function merge(other) {
    for (const [model, source] of other) add(bucket(model), source);
  }
  function report() {
    const totals = emptyBucket();
    const models = [...byModel].sort(([a], [b]) => a.localeCompare(b)).map(([model, value]) => {
      add(totals, value);
      return [model, summarize(value)];
    });
    return { totals: summarize(totals), byModel: Object.fromEntries(models) };
  }
  return { byModel, bucket, merge, report };
}

function emptyBucket() {
  return {
    retryStreaks: 0,
    retriedErrors: { hashline: 0, validation: 0, other: 0 },
    properCalls: 0,
    bypasses: { customFileHelpers: 0, pathTextMethods: 0, directOpen: 0, shellFileCommands: 0 },
    printWrappedCalls: 0,
    shadowedHelperWarnings: 0,
    noCallableToolErrors: 0,
    gatewaySearchCalls: 0,
    consecutiveSearchStreaks: 0,
    thinking: new Map(),
    editedFileSamples: 0,
    kernelRoundTrips: 0,
  };
}

function add(target, source) {
  for (const key of Object.keys(target)) {
    if (key === "thinking") continue;
    if (typeof target[key] === "number") target[key] += source[key];
    else for (const kind of Object.keys(target[key])) target[key][kind] += source[key][kind];
  }
  for (const [tool, sample] of source.thinking) {
    const previous = target.thinking.get(tool) ?? { calls: 0, characters: 0 };
    target.thinking.set(tool, { calls: previous.calls + sample.calls, characters: previous.characters + sample.characters });
  }
}

function summarize(value) {
  const bypassEvents = Object.values(value.bypasses).reduce((sum, count) => sum + count, 0);
  const totalFileEvents = value.properCalls + bypassEvents;
  return {
    errorRetries: { streaks: value.retryStreaks, failedAttemptsByKind: value.retriedErrors },
    workarounds: { properCalls: value.properCalls, bypassEvents, bypasses: value.bypasses, bypassRatio: totalFileEvents ? bypassEvents / totalFileEvents : null },
    redundancy: { printWrappedCalls: value.printWrappedCalls, shadowedHelperWarnings: value.shadowedHelperWarnings },
    discovery: { noCallableToolErrors: value.noCallableToolErrors, gatewaySearchCalls: value.gatewaySearchCalls, consecutiveSearchStreaks: value.consecutiveSearchStreaks },
    cognitiveTax: {
      thinkingBeforeToolCall: Object.fromEntries([...value.thinking].sort(([a], [b]) => a.localeCompare(b)).map(([tool, sample]) => [tool, {
        ...sample, averageCharacters: sample.characters / sample.calls,
      }])),
      kernelRoundTripsPerEditedFile: { fileSamples: value.editedFileSamples, roundTrips: value.kernelRoundTrips,
        average: value.editedFileSamples ? value.kernelRoundTrips / value.editedFileSamples : null },
    },
  };
}
