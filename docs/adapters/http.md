---
title: HTTP Adapter
summary: HTTP webhook adapter
---

The `http` adapter sends a webhook request to an external agent service. The agent runs externally and Paperclip just triggers it.

## When to Use

- Agent runs as an external service (cloud function, dedicated server)
- Fire-and-forget invocation model
- Integration with third-party agent platforms

## When Not to Use

- If the agent runs locally on the same machine (use `process`, `claude_local`, or `codex_local`)
- If you need stdout capture and real-time run viewing

## Configuration

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `url` | string | Yes | Webhook URL to POST to |
| `headers` | object | No | Additional HTTP headers |
| `timeoutSec` | number | No | Request timeout |
| `asyncContinuationOnSuccess` | boolean | No | When `true`, a 2xx webhook response is a completed handoff. Paperclip does not start a follow-up wake for disposition repair, assigned-work continuation, or a plain comment. Reassignment, a status change, an interaction reply, chat, and a manual wake still start a wake. You can also list the agent id in the `PAPERCLIP_ASYNC_CONTINUATION_AGENT_IDS` environment variable (comma-separated). |

## How It Works

1. Paperclip sends a POST request to the configured URL
2. The request body includes the execution context (agent ID, task info, wake reason)
3. The external agent processes the request and calls back to the Paperclip API
4. Response from the webhook is captured as the run result

If the agent continues work outside Paperclip after it returns 2xx, set `asyncContinuationOnSuccess` to `true` (or list the agent id in `PAPERCLIP_ASYNC_CONTINUATION_AGENT_IDS`). This stops Paperclip from starting a second wake because the issue is still open and assigned with no live run.

A comment that reopens a done issue (`issue_reopened_via_comment`) still starts a wake. If the external agent fails after a 2xx response and does not report back, Paperclip does not start a wake automatically.

## Request Body

The webhook receives a JSON payload with:

```json
{
  "runId": "...",
  "agentId": "...",
  "companyId": "...",
  "context": {
    "taskId": "...",
    "wakeReason": "...",
    "commentId": "..."
  }
}
```

The external agent uses `PAPERCLIP_API_URL` and an API key to call back to Paperclip.
