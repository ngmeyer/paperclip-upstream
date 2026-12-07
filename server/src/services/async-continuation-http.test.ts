import { afterEach, describe, expect, it } from "vitest";
import {
  ASYNC_CONTINUATION_AGENT_IDS_ENV,
  agentUsesAsyncContinuationOnSuccess,
  shouldDropPlainIssueCommentedWake,
  shouldSkipDispositionRepairForAsyncHttp,
} from "./async-continuation-http.js";

const listedId = "listed-http";
const flagged = {
  id: "flagged-http",
  adapterType: "http",
  adapterConfig: { asyncContinuationOnSuccess: true },
};

afterEach(() => {
  delete process.env[ASYNC_CONTINUATION_AGENT_IDS_ENV];
});

describe("agentUsesAsyncContinuationOnSuccess", () => {
  it("accepts an http agent with the boolean flag", () => {
    expect(agentUsesAsyncContinuationOnSuccess(flagged)).toBe(true);
  });

  it("accepts an http agent whose id is listed in the env var", () => {
    process.env[ASYNC_CONTINUATION_AGENT_IDS_ENV] = " listed-http , other ";
    expect(agentUsesAsyncContinuationOnSuccess({
      id: listedId,
      adapterType: "http",
      adapterConfig: {},
    })).toBe(true);
  });

  it("ignores a missing flag, a non-boolean flag, a non-http adapter, and an unlisted id", () => {
    process.env[ASYNC_CONTINUATION_AGENT_IDS_ENV] = "listed-http";
    expect(agentUsesAsyncContinuationOnSuccess({
      id: "x",
      adapterType: "http",
      adapterConfig: {},
    })).toBe(false);
    expect(agentUsesAsyncContinuationOnSuccess({
      id: "x",
      adapterType: "http",
      adapterConfig: { asyncContinuationOnSuccess: "true" },
    })).toBe(false);
    expect(agentUsesAsyncContinuationOnSuccess({
      ...flagged,
      adapterType: "claude_local",
    })).toBe(false);
    expect(agentUsesAsyncContinuationOnSuccess({
      id: listedId,
      adapterType: "claude_local",
      adapterConfig: {},
    })).toBe(false);
    expect(agentUsesAsyncContinuationOnSuccess(null)).toBe(false);
  });
});

describe("shouldSkipDispositionRepairForAsyncHttp", () => {
  const ok = { status: "succeeded", agentId: "flagged-http" };

  it("skips after a succeeded run owned by the current opted-in assignee", () => {
    expect(shouldSkipDispositionRepairForAsyncHttp({
      latestRun: ok,
      assigneeAgentId: "flagged-http",
      agent: flagged,
    })).toBe(true);
  });

  it("does not skip a failed run, a reassigned task, or an agent that is not opted in", () => {
    expect(shouldSkipDispositionRepairForAsyncHttp({
      latestRun: { ...ok, status: "failed" },
      assigneeAgentId: "flagged-http",
      agent: flagged,
    })).toBe(false);
    expect(shouldSkipDispositionRepairForAsyncHttp({
      latestRun: { ...ok, agentId: "someone-else" },
      assigneeAgentId: "flagged-http",
      agent: flagged,
    })).toBe(false);
    expect(shouldSkipDispositionRepairForAsyncHttp({
      latestRun: ok,
      assigneeAgentId: "flagged-http",
      agent: { id: "flagged-http", adapterType: "http", adapterConfig: {} },
    })).toBe(false);
    expect(shouldSkipDispositionRepairForAsyncHttp({
      latestRun: null,
      assigneeAgentId: "flagged-http",
      agent: flagged,
    })).toBe(false);
  });
});

describe("shouldDropPlainIssueCommentedWake", () => {
  const comment = { reason: "issue_commented" as const, payload: { commentId: "c1" } };

  it("drops a plain comment wake for an opted-in http agent", () => {
    expect(shouldDropPlainIssueCommentedWake({
      ...comment,
      agent: flagged,
    })).toBe(true);
  });

  it("keeps interaction replies, chat requests, manual wakes, and other reasons", () => {
    expect(shouldDropPlainIssueCommentedWake({
      reason: "issue_commented",
      payload: { commentId: "c1", interactionId: "i1" },
      agent: flagged,
    })).toBe(false);
    expect(shouldDropPlainIssueCommentedWake({
      ...comment,
      durableChatRequest: {},
      agent: flagged,
    })).toBe(false);
    expect(shouldDropPlainIssueCommentedWake({
      ...comment,
      manualUserWake: true,
      agent: flagged,
    })).toBe(false);
    expect(shouldDropPlainIssueCommentedWake({
      reason: "issue_assigned",
      payload: { issueId: "i" },
      agent: flagged,
    })).toBe(false);
    expect(shouldDropPlainIssueCommentedWake({
      reason: "issue_commented",
      payload: {},
      agent: flagged,
    })).toBe(false);
    expect(shouldDropPlainIssueCommentedWake({
      ...comment,
      agent: { id: "x", adapterType: "http", adapterConfig: {} },
    })).toBe(false);
    expect(shouldDropPlainIssueCommentedWake({
      reason: "issue_reopened_via_comment",
      payload: { commentId: "c1" },
      agent: flagged,
    })).toBe(false);
  });
});
