/** A native provider whose network catalog refresh is driven by the test; `refresh(publish)` publishes model ids. */
export function catalogProvider(id, refresh) {
  const model = (modelId) => ({ id: modelId, name: modelId, api: "openai-completions", provider: id, baseUrl: "http://127.0.0.1:1",
    reasoning: false, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 32_000, maxTokens: 4096 });
  let models = [model(`${id}-stored`)];
  return {
    id, name: id,
    auth: { apiKey: { name: id, resolve: async () => ({ auth: {}, source: "test" }) } },
    getModels: () => models,
    async refreshModels(context) {
      if (context.allowNetwork) await refresh((ids) => context.publish({ update: () => { models = ids.map(model); } }));
    },
    stream() { throw new Error("Unused in catalog tests"); },
    streamSimple() { throw new Error("Unused in catalog tests"); },
  };
}
