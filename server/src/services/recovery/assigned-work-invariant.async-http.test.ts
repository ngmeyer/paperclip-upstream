import { describe, expect, it } from "vitest";
import {
  evaluateAssignedWork,
  type AssignedWorkFacts,
} from "./assigned-work-invariant.js";

const now = new Date("2026-12-07T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);

function facts(overrides: Partial<AssignedWorkFacts> & { issue?: Partial<AssignedWorkFacts["issue"]>; agent?: AssignedWorkFacts["agent"] } = {}): AssignedWorkFacts {
  const { issue, agent, ...rest } = overrides;
  return {
    issue: {
      status: "in_progress",
      assigneeAgentId: "agent-1",
      assigneeUserId: null,
      hidden: false,
      blockedTransitionAt: null,
      updatedAt: ago(3 * 60 * 60_000),
      createdAt: ago(3 * 60 * 60_000),
      unblockOwner: null,
      monitorNextCheckAt: null,
      isConversation: false,
      awaitingFirstMessage: false,
      ...issue,
    },
    activeRuns: [],
    latestRun: {
      id: "run-1",
      status: "succeeded",
      errorCode: null,
      finishedAt: ago(10 * 60_000),
      settlingUntil: null,
      operatorStopped: false,
    },
    pendingWakes: 0,
    nativeRecoveryPending: false,
    pendingHandoff: false,
    sessionGoal: null,
    interruption: null,
    pendingInteractions: 0,
    pendingApprovals: 0,
    openBlockers: 0,
    openChildren: 0,
    reviewPending: false,
    activeRecoveryAction: null,
    agent: agent === undefined ? { status: "idle", invokable: true, asyncHttp: true } : agent,
    companyPaused: false,
    pauseHold: false,
    budgetStop: false,
    blockedBy: null,
    ...rest,
  };
}

describe("assigned-work invariant for async http agents", () => {
  it("treats an opted-in http agent as waiting after a successful handoff", () => {
    expect(evaluateAssignedWork(facts(), now)).toEqual({
      kind: "ok",
      clause: "waiting",
      reason: "async_http_agent",
    });
  });

  it("does not use that wait when the flag is absent or the task is blocked", () => {
    expect(evaluateAssignedWork(facts({ agent: { status: "idle", invokable: true } }), now)).toMatchObject({
      kind: "violation",
      reason: "no_pending_path",
    });
    expect(evaluateAssignedWork(facts({
      issue: { status: "blocked", blockedTransitionAt: ago(60_000) },
      blockedBy: "system",
    }), now)).toMatchObject({
      kind: "violation",
      reason: "recovery_block",
    });
  });

  it("still reports a paused agent before the async http wait", () => {
    expect(evaluateAssignedWork(facts({
      agent: { status: "paused", invokable: false, asyncHttp: true },
    }), now)).toEqual({
      kind: "ok",
      clause: "waiting",
      reason: "agent_paused",
    });
  });
});
