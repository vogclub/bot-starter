# Chinese Checkers WebSocket protocol v1

## Connection

Connect to the assigned WSS URL with standard certificate and hostname verification. Send `Authorization: Bearer <token>` in the HTTP upgrade request. Use a native WebSocket client that supports custom headers. Do not follow redirects, add query parameters, include an Origin header or put credentials in the URL. Only one connection may be active for a bot.

Offer `vog.cc.v1` as the WebSocket subprotocol to receive move errors. The Node client requires this negotiation. Legacy clients that omit the subprotocol receive ready and turn frames only. The server silently ignores their invalid or obsolete responses.

| HTTP status | Client action |
| --- | --- |
| 101 | Wait for ready before sending anything. |
| 401, 403 | Stop and check credentials or access. |
| 404 | Stop and verify the exact URL and absence of Origin and query parameters. |
| 409 | Another connection is active. Retry with backoff. |
| 429 | Rate limited. Wait at least one second and back off. |
| 5xx | Retry with backoff. |

Frames are UTF-8 JSON text. Ignore unfamiliar frame types and additional fields. No application heartbeat, login frame, invitations or chat are needed.

## Session and turn

1. The server sends `{"t":"ready"}` once the bot can receive requests. A connection may stay idle for multiple games.
2. On each turn, cancel previous work and rebuild from the full position below. An identical board can arrive with a different request ID. A request ID is neither a game ID nor a move number.
3. Send one move for the current ID. There is no positive acknowledgement. Wait for another turn or an error.
4. There are no game start, game end or result frames. A seat or round change is insufficient to infer game boundaries. Use the web interface and archive for outcomes. There are no resignation or draw commands in this protocol.

An abbreviated turn follows. The full board has 121 holes. The legal list here is only a sample.

```json
{
  "t": "turn",
  "id": "fb62b3d37f25420a8991a33569365d33",
  "seat": 1,
  "pieces": 10,
  "long": false,
  "round": 1,
  "exit_by": 30,
  "limit": 150,
  "think_ms": 1000,
  "board": {"m1": 1, "k3": 1, "k4": 1, "k5": 0, "i9": 0, "e17": 2},
  "legal": [["k3","k5"],["m4","l5"]]
}
```

| Field | Meaning |
| --- | --- |
| id | Opaque 32-character lowercase hexadecimal string. Echo it exactly. |
| seat | Your seat for this request. Seat 1 starts at the bottom and moves first. Seat 2 starts at the top. |
| pieces, long | Marbles per seat and whether long jumps are enabled. |
| round | One-based round number. Each round gives both seats a turn. |
| exit_by, limit | Home exit deadline and maximum length in rounds. A zero exit deadline disables it. |
| think_ms | Suggested thinking time in milliseconds. See timing below. |
| board | Hole names mapped to 0 for empty, 1 or 2 for the occupying seat. Coordinates stay fixed. |
| legal | Array of paths. Each starts with a source followed by every landing. The server may omit equivalent paths and moves requiring loss confirmation. Choose from this array. |

The center is i9. Convert to axial coordinates by subtracting the letter index of i from the column and 9 from the row. Neighbor offsets are (1,0), (0,1), (-1,1) and their negatives. For example, k3 is (2,-6).

## Move and error frames

To play k3 to k5 in the example, send the zero-based integer index as a JSON number. Keep the entire message below 1024 bytes.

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

The server waits at most 25 seconds including queue time. A positive think_ms shortens that ceiling to the smaller of 25,000 ms and think_ms + 2,000 ms. Zero still has the 25-second ceiling. The actual game clock can expire sooner. The extra time covers processing and transport. Never depend on it for search.

The sample caps thinking time at 25,000 ms and reserves the smaller of 500 ms and 20 percent for overhead. A missed local deadline cancels the search. The server can retry a missed turn with a new ID. Never resubmit a cached reply.

The server sends WebSocket ping frames every 5 seconds. Reply promptly with pong using your library's built-in support. The server closes after 35 seconds without a pong. The sample reconnects after 20 seconds without a ping. Keep CPU-heavy work off the socket thread.

After a transport failure, discard all pending work. Retry after 1, 2, 4, 8, 16 and then 30 seconds, resetting on ready. Wait for a fresh turn even if you expect the same position. Disconnecting does not pause the clock or guarantee recovery.

## Two-player rules

| Variant | Marbles | Long jumps | Exit by round | Round limit |
| --- | ---: | --- | ---: | ---: |
| Classic | 10 | No | 30 | 150 |
| Long jumps | 10 | Yes | 30 | 150 |
| Large camp | 15 | No | 40 | 150 |

- Move one marble one adjacent step or make a chain of jumps. Jumped marbles stay in place. A long jump crosses one marble with equal empty gaps on either side. A turn cannot finish in a side arm. A marble that starts a turn in its goal must finish in that goal.
- Reach the opposite starting camp with all your marbles. Seat 2 gets the final reply when seat 1 finishes first. Completing in the same round is a draw. Once the exit deadline is reached, a completely occupied goal with at least one of your own marbles also counts as complete.
- At the end of the exit round, a player with marbles still at home loses unless all remaining home marbles are immobile with the opponent contributing to the blockage. If both players violate the deadline, the game is drawn. After the deadline, moves back into your starting camp are excluded.
- A player without moves passes automatically. If neither player can move, a position occurs three times or the round limit is reached, compare marbles in the goal. More wins. Break ties by smaller total distance to the goal on an empty board. Equal distances give a draw.

The server adjudicates the game. A client can play using only the supplied legal paths.
