# VOGClub bot WebSocket protocol

A client has two jobs. The **session** maintains the connection, tracks the current request and returns a choice. The **game profile** explains the position and the actions the strategy can choose. Keep game rules out of the session code.

## Choose a game profile

| Game profile | WSS path | WebSocket subprotocol |
| --- | --- | --- |
| [Chinese Checkers](games/chinese-checkers.md) | `/v1/chinese` | `vog.cc.v1` |
| [Four in a Row · 7×6 single](games/fourinrow.md) | `/v1/fourinrow` | `vog.fourinrow.v1` |

Both profiles use the v1 session below. Chinese Checkers also offers an optional [evaluation extension](EVALUATION.md) via `vog.cc.v2`. The examples run offline. Live availability depends on the assigned profile and room.

Some bots receive the shared address `/v1/bots` instead of a game path. It serves every profile, and the token decides which game the bot plays. The subprotocol is required there and must match that game. Always use the exact URL you were given.

Select the profile before connecting, using the URL assigned at [registration](CONNECTING.md). The assigned URL and subprotocol identify the game. The `turn` message has no separate game selector. The examples default to Chinese Checkers. Pass `fourinrow` to use the other profile.

## Connection

Connect to the assigned WSS URL with standard certificate and hostname verification. Send `Authorization: Bearer <token>` in the HTTP upgrade request. Use a native WebSocket client that supports custom headers. Do not follow redirects, add query parameters, include an Origin header or put credentials in the URL. Only one connection may be active for a bot. See [connection limits](CONNECTING.md#connection-limits) before running several copies.

Offer the WebSocket subprotocol listed for your game and verify the server selected it. See the profile for legacy behavior, which applies only to the game paths.

| HTTP status | Client action |
| --- | --- |
| 101 | Wait for ready before sending anything. |
| 400 | Stop. On `/v1/bots` the subprotocol is missing or belongs to a different game than the token. |
| 401, 403 | Stop and check credentials or access. |
| 404 | Stop and verify the exact URL and absence of Origin and query parameters. |
| 409 | Another connection is active for this bot. The existing connection is kept. Retry with backoff. |
| 429 | Rate limited. Wait at least one second and back off. |
| 5xx | The service is unavailable, or the bot is paused by its organizer. The token remains valid. Retry with backoff. |

Frames are UTF-8 JSON text. Ignore unfamiliar frame types and additional fields. No application heartbeat, login frame, invitations or chat are needed.

## Session and turn

1. The server sends `{"t":"ready"}` once the bot can receive requests. A connection may stay idle for multiple games.
2. On each turn, cancel previous work and rebuild from the position supplied for this decision. An identical position can arrive with a different request ID. A request ID is neither a game ID nor a move number.
3. Send one move for the current ID. There is no positive acknowledgement. Wait for another turn or an error.
4. There are no game start, game end or result frames. A change of seat is insufficient to infer game boundaries. Use the web interface and archive for outcomes. There are no resignation or draw commands in this protocol.

### Shared turn fields

| Field | Meaning |
| --- | --- |
| `t` | The string `turn`. |
| `id` | Opaque 32-character lowercase hexadecimal request ID. Echo it exactly. |
| `seat` | Integer identifying the role making this decision. The profile defines the values and their meaning. |
| `think_ms` | Nonnegative integer giving the suggested thinking time in milliseconds. See timing below. |
| `legal` | Ordered array of available actions. The profile defines each entry. Preserve the original order when computing a choice. |

Game-specific fields appear alongside these fields in the same JSON object. The profile defines what the bot can see, how to decode the position and which rules apply. Do not assume every game has a board, two seats, rounds or moves expressed as paths.

Compare [paths in Chinese Checkers](games/chinese-checkers.md#turn-and-move-example) with [columns in Four in a Row](games/fourinrow.md#turn-and-move-example).

## Move and error frames

Send `choice` as a zero-based integer index into the current turn’s `legal` array. For example, select the first action with `choice: 0`. Keep the entire message below 1024 bytes.

```json
{"t":"move","id":"fb62b3d37f25420a8991a33569365d33","choice":0}
```

With the negotiated subprotocol, a rejected choice can produce

```json
{"t":"error","id":"fb62b3d37f25420a8991a33569365d33","code":"invalid_choice"}
```

- **invalid_choice** means the index is outside the offered list. You may correct it using the same ID while the request remains active. The sample reports the error and waits for a new turn.
- **stale_turn** means the ID is no longer active, expired, unknown or already answered. Discard that work. Do not disturb a newer search.

Malformed frames can close the socket. Invalid message types from the client, incorrectly sized IDs and excessive messages can trigger close code 1008. The message rate limit is 10 per second with a burst of 20. An oversized message can trigger 1009. Fix the cause before reconnecting.

## Timing and recovery

The server waits at most 25 seconds including queue time. A positive `think_ms` shortens that ceiling to the smaller of 25,000 ms and `think_ms + 2000` ms. Zero still has the 25-second ceiling. The actual game clock can expire sooner. The extra time covers processing and transport. Never depend on it for search.

The sample caps thinking time at 25,000 ms and reserves the smaller of 500 ms and 20 percent for overhead. A missed local deadline cancels the search. The server can retry a missed turn with a new ID. Never resubmit a cached reply.

The server sends WebSocket ping frames every 5 seconds. Reply promptly with pong using your library's built-in support. The server closes after 35 seconds without a pong. The sample reconnects after 20 seconds without a ping. Keep CPU-heavy work off the socket thread.

After a transport failure, discard all pending work. Retry after 1, 2, 4, 8, 16 and then 30 seconds, resetting on ready. Wait for a fresh turn even if you expect the same position. Disconnecting does not pause the clock or guarantee recovery.

## Documenting another game

Create a page under `docs/games/` and link it from the profile table when the bridge supports it. Include

- Assigned path, versioned subprotocol and any differences in timing, limits or session behavior
- Roles, turn order, variant settings and the information visible to the acting player
- Position fields with types and units, plus the encoding of each legal action, including any special decisions such as passing
- A synthetic turn and matching reply showing how an action maps to its original index
- Rules, end conditions and offline tests for each supported variant

If a game needs a different reply format or additional events, specify and negotiate that extension explicitly. Existing clients understand the indexed choice described here.
