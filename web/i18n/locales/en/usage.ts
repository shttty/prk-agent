export default {
  rows: {
    context: "Context",
    messages: "Messages",
    breakdown_one: "{{total}} message · You {{user}} · Assistant {{assistant}} · Tool calls {{tools}}", breakdown_other: "{{total}} messages · You {{user}} · Assistant {{assistant}} · Tool calls {{tools}}",
    history: "Messages",
    historyCount_one: "{{total}} message · No token statistics for read-only history", historyCount_other: "{{total}} messages · No token statistics for read-only history",
    tokens: "Total tokens",
    details: "Details",
    tokenBreakdown: "Input {{input}} · Output {{output}} · Cache reads {{read}} · Cache writes {{write}}",
    hitRate: "Cache hit rate",
    cost: "Cost",
  },
  context: { missing: "Not yet reported by the SDK", percent: " · {{percent}}%" },
  facts: { statistics: "Statistics", loading: "Loading…", unavailable: "Statistics", failed: "Failed to load. Try again later." },
} as const;
