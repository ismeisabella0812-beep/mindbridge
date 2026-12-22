import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "mindbridge",
    compatibilityDate: "2026-12-22",
    entrypoint: "./worker/index.ts",
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/functions/*"],
    },
    env: {
      /** Cloudflare Workers AI free tier binding (active by default) */
      AI: bindings.ai(),
      /** Default Workers AI chat model (override via Worker Variables if desired) */
      WORKERS_AI_MODEL: bindings.text("@cf/meta/llama-3.1-8b-instruct-fast"),
      /**
       * To switch to your own OpenAI-compatible LLM API later without code changes,
       * configure these secrets/variables in Cloudflare Dashboard or via CLI:
       *   LLM_API_BASE_URL  (e.g. https://api.openai.com/v1 or https://api.deepseek.com/v1)
       *   LLM_API_KEY       (your API key secret)
       *   LLM_MODEL         (e.g. gpt-4o-mini / deepseek-chat / gemini-2.5-flash)
       */
    },
  },
});
