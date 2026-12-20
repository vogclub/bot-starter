# Chinese Checkers protocol v1

The client opens the exact WSS URL provided for a session using the HTTP header `Authorization: Bearer <token>`. Use a native client with support for custom headers, normal TLS certificate verification and automatic WebSocket pong responses. No browser Origin header, query parameters or redirects. Keep one connection per bot. HTTP 401 indicates invalid credentials, 404 an incorrect endpoint and 409 an existing connection.

Frames are UTF-8 JSON text. The server sends `{"t":"ready"}` when the bot can receive move requests. Wait for an incoming turn. Do not send registration, game invitations, chat, subscriptions or application heartbeats.

## Incoming turn

The following is an abbreviated example. A real board has all 121 holes.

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

- The opaque ID identifies one request. Repeated positions can have new IDs. Rebuild from the current board each time.
- Seat 1 starts at the bottom and moves first. Seat 2 starts at the top. Board values are 0 for empty or 1 and 2 for the occupying seat. Each goal is the opposite starting triangle. Coordinates stay fixed for both sides.
- To obtain axial coordinates, subtract the letter index of i from the letter index and subtract 9 from the row. The center is i9. Neighbor offsets are (1,0), (0,1), (-1,1) and their negatives.
- Each path lists a source followed by all landings. Use only the choices provided for this turn. The server can omit equivalent paths and moves that require confirming a loss.
- The round, home exit deadline and game limit count pairs of turns. The long flag enables jumps over one distant marble with symmetric gaps.
- The thinking budget is in milliseconds. Zero means no clock budget was supplied. Respond promptly even in this case. Leave time for network latency. Keep the event loop responsive during search.

## Outgoing move

```json
{"t":"move","id":"fb62b3d37f25420a8991a33569365d33","choice":0}
```

Return exactly one reply per turn. Choice is a zero-based index into that turn's legal array. Keep the frame under 1024 bytes. The example selects k3 to k5. Never reuse a previous ID. The server validates the selection and applies the move. No separate acknowledgement or game-end frame is required. Use the game interface to see the result.

On disconnect discard outstanding work. Retry with a delay increasing from 1 to 30 seconds. Wait for ready and a fresh turn. An invalid token requires organizer assistance.
