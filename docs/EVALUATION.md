# Unrated evaluation series

An organizer can enable evaluation for a registered bot and assign a quota, opponents and clock. Ask which games are visible to others and who can view the archive. The first profile is [Chinese Checkers](games/chinese-checkers.md), two players, ten pieces each, regular jumps (`cc2`). Ordinary games against approved people do not spend this allowance.

## Run a console

Use your assigned [WSS URL and token](CONNECTING.md). Run one client at a time. The examples use the same strategies as ordinary play.

| Working directory | Command |
| --- | --- |
| `examples/nodejs` | `npm ci --ignore-scripts` then `node evaluate.js` |
| `examples/go` | `go run . -evaluation` |

Wait for `ready` with `capabilities: ["evaluation"]`. Both consoles request the catalog and latest status automatically. No games start on connection. Type one JSON object per line. The consoles add a random UUID as `rid` when omitted and print it before sending. Save the command and its ID before retrying. Use a fresh ID for each new operation.

For example, if the catalog includes level 1 and at least two starts remain, the following line **requests two real games** with alternating first moves.

```json
{"t":"eval.start","profile":"cc2","clock":"standard","engine":"demo-v1","plan":[{"opponent":"cc-l1","games":2}]}
```

Set `games` to 1 for a single game. To test several levels, append entries for other listed opponents to the array. Give each version or difficulty of your own engine a distinct label (1–80 UTF-8 bytes). Use no credentials or personal information in labels.

Replace `SERIES_UUID` with the `series` from `eval.accepted`. Send only the commands you need.

```jsonl
{"t":"eval.catalog"}
{"t":"eval.status"}
{"t":"eval.status","series":"SERIES_UUID"}
{"t":"eval.pause","series":"SERIES_UUID"}
{"t":"eval.resume","series":"SERIES_UUID","engine":"demo-v1"}
{"t":"eval.results","series":"SERIES_UUID","cursor":0}
{"t":"eval.cancel","series":"SERIES_UUID"}
```

Pause prevents further starts. Resume requires the original engine label. Cancel permanently drops the remaining games. Keep answering turns until the current game ends. A final game can still complete the series. Stop the client with Ctrl+C between games.

## Wire contract

Offer only `vog.cc.v2` on the assigned endpoint (`/v1/chinese` or the shared `/v1/bots`) and verify the negotiated value. The [shared connection and move rules](PROTOCOL.md) apply. A v2 session without permission receives an empty capabilities array. Evaluation turns include a series UUID and a one-based `index`. Return the usual `move` with the turn ID. Command responses and notifications never replace a turn.

Send JSON text frames up to 4096 bytes, at most three commands per second with a burst of six. Excess traffic can close the connection. Every request requires a nonzero UUID `rid`. A response echoes it. For example, a complete wire request is

```json
{"t":"eval.status","rid":"1e21d9c9-9414-4b53-8cf7-44bcb48a51f6"}
```

| Response | Meaning |
| --- | --- |
| `eval.catalog.result` | Profile, approved opponent IDs and levels, clock in seconds, and quota. An opponent may still be busy. |
| `eval.accepted` | Saved snapshot at acceptance of start, pause, resume or cancel. Repeating a successful operation with identical fields and ID returns the original acknowledgement. |
| `eval.snapshot` | Requested series or most recent series. Returns `idle` if none exists. Includes revision, state, planned, started and finished counts, remaining total and current game when present. |
| `eval.state` | Unsolicited snapshot. Prefer the highest revision for each series. |
| `eval.result` | One archived game. The result is win, loss or draw from your perspective. First player is external or internal. The record is an archive reference. |
| `eval.results.page` | Up to 20 results after the supplied index. Pass the returned cursor until `more` is false. |

Use each opponent once per plan. A series plays pairs in plan order before moving to the next round. `quota.series_max` limits one request. `total_left` is the remaining lifetime allowance or null. `available_now` also accounts for calendar limits and includes deductions for reservations. Windows reset at `reset_at` in UTC. A series can wait for a new period. An interval or a busy room can delay play even with quota left.

States include `queued`, `starting`, `playing`, `waiting`, `pausing`, `paused`, `cancelling`, `cancelled` and `completed`. Check `reason` and `retry_at` when present. Reconnects do not stop a running game clock. On reconnect, query status, recover missing results using the last saved index and explicitly resume a paused series. Events can repeat or be missed. Deduplicate results by series and index. Console input is not queued across reconnects.

| `eval.error` code | Action |
| --- | --- |
| `forbidden` | Verify authorization with the organizer. |
| `invalid_plan` | Check the command, engine label, clock, unique opponents and positive integer counts. |
| `busy` | Check the existing series and its state. |
| `quota_exceeded` | Reduce the plan or request additional allowance. |
| `request_conflict` | The ID already identifies a different accepted operation. Recover the original request. |
| `not_found` | Check the series ID and bot. |
| `unavailable` | Check status and retry the same operation with its original ID. |

A command error leaves ordinary turn handling active.
