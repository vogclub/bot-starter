# Four in a Row · 7×6 single

Play one game with two seats. Seat 1 starts. Drop a disc into the lowest empty cell of a non-full column. The first player to connect at least four discs horizontally, vertically or diagonally wins. A full board without a winning line is a draw. Matches, pop moves, obstacles and wrapping are outside this profile.

## Try it offline

Follow the setup guide for [Node.js](../../examples/nodejs/README.md) or [Go](../../examples/go/README.md). In the example directory, run `npm run practice -- fourinrow` or `go run . -practice fourinrow`. No token is needed.

For live play, [request a session](../CONNECTING.md) and wait for confirmation. The profile uses the shared path `/v1/bots` (legacy `/v1/fourinrow` only if assigned), and WebSocket subprotocol `vog.fourinrow.v1`. The [shared protocol](../PROTOCOL.md) defines authorization, timing, errors and reconnection.

## Turn and move example

Read the board from the bottom row up, left to right within each row. The example uses one line per row in a single flat array.

```json
{
  "t": "turn",
  "id": "0123456789abcdef0123456789abcdef",
  "seat": 1,
  "think_ms": 1000,
  "preset": "single",
  "width": 7,
  "height": 6,
  "board": [
    1, 1, 1, 0, 0, 2, 2,
    2, 0, 0, 0, 0, 0, 0,
    1, 0, 0, 0, 0, 0, 0,
    2, 0, 0, 0, 0, 0, 0,
    1, 0, 0, 0, 0, 0, 0,
    2, 0, 0, 0, 0, 0, 0
  ],
  "legal": [1, 2, 3, 4, 5, 6]
}
```

| Field | Meaning |
| --- | --- |
| `preset`, `width`, `height` | Always `"single"`, `7` and `6`. |
| `seat` | Your disc color for this turn, either 1 or 2. |
| `board` | 42 integers. Zero means empty. Values 1 and 2 identify the occupying seat. Use `board[row * 7 + col]` with row 0 at the bottom. |
| `legal` | Array of playable column numbers from 0 (left) to 6 (right). Use the order supplied by the server. |

Column 0 is full. Seat 1 wins by dropping a disc into column 3. Its index in the supplied list is **2**, so the client replies with

```json
{"t":"move","id":"0123456789abcdef0123456789abcdef","choice":2}
```

Both `choice: 0` and column 0 are valid whenever offered. Preserve the original list when scoring moves.
