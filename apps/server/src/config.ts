export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  const token = env.OPENPHYSIO_TOKEN;
  if (!token) throw new Error("OPENPHYSIO_TOKEN is required (set it in the environment or .env)");
  return {
    token,
    dataDir: env.DATA_DIR || "./data",
    port: Number(env.PORT) || 8787,
    aiProvider: env.AI_PROVIDER || "mock",
    anthropicApiKey: env.ANTHROPIC_API_KEY || "",
    aiModel: env.AI_MODEL || "claude-sonnet-5-5",
    openrouterApiKey: env.OPENROUTER_API_KEY || "",
    openrouterModel: env.OPENROUTER_MODEL || "",
    // First-run default only; the synced `ai.monthlyCapUsd` setting wins once it exists.
    openrouterMonthlyCapUsd: env.OPENROUTER_MONTHLY_CAP_USD
      ? Number(env.OPENROUTER_MONTHLY_CAP_USD)
      : undefined,
  };
}
