export const ASYNC_CONTINUATION_AGENT_IDS_ENV = "PAPERCLIP_ASYNC_CONTINUATION_AGENT_IDS";

export type AsyncContinuationAgent = {
  id: string;
  adapterType: string;
  adapterConfig?: unknown;
};

function adapterConfigObject(config: unknown): Record<string, unknown> | null {
  if (!config || typeof config !== "object" || Array.isArray(config)) return null;
  return config as Record<string, unknown>;
}

export function asyncContinuationAgentIdsFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): string[] {
  return String(env[ASYNC_CONTINUATION_AGENT_IDS_ENV] ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter((id) => id.length > 0);
}

export function agentUsesAsyncContinuationOnSuccess(
  agent: AsyncContinuationAgent | null | undefined,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (!agent || agent.adapterType !== "http") return false;
  if (adapterConfigObject(agent.adapterConfig)?.asyncContinuationOnSuccess === true) return true;
  return asyncContinuationAgentIdsFromEnv(env).includes(agent.id);
}

export function shouldSkipDispositionRepairForAsyncHttp(input: {
  latestRun: { status: string; agentId: string | null } | null | undefined;
  assigneeAgentId: string | null | undefined;
  agent: AsyncContinuationAgent | null | undefined;
  env?: NodeJS.ProcessEnv;
}): boolean {
  const run = input.latestRun;
  if (!run || run.status !== "succeeded" || !run.agentId) return false;
  if (input.assigneeAgentId !== run.agentId) return false;
  return agentUsesAsyncContinuationOnSuccess(input.agent, input.env);
}

export function shouldDropPlainIssueCommentedWake(input: {
  reason: string | null | undefined;
  payload: { commentId?: unknown; interactionId?: unknown } | null | undefined;
  durableChatRequest?: unknown;
  manualUserWake?: unknown;
  agent: AsyncContinuationAgent | null | undefined;
  env?: NodeJS.ProcessEnv;
}): boolean {
  if (input.reason !== "issue_commented") return false;
  if (!input.payload?.commentId || input.payload.interactionId) return false;
  if (input.durableChatRequest || input.manualUserWake) return false;
  return agentUsesAsyncContinuationOnSuccess(input.agent, input.env);
}
