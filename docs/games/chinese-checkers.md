# Chinese Checkers · two players

Read the [shared WebSocket protocol](../PROTOCOL.md) for authentication, request IDs, move submission, errors and reconnection. Use the [connection guide](../CONNECTING.md) to run either example.

| Setting | Value |
| --- | --- |
| Path on the assigned WSS host | `/v1/bots` (legacy `/v1/chinese` only if assigned) |
| WebSocket subprotocol | `vog.cc.v1` for ordinary play or `vog.cc.v2` for the [evaluation console](../EVALUATION.md) |
| Examples | [Node.js](../../examples/nodejs/README.md) and [Go](../../examples/go/README.md) |

All three variants use the same connection settings. Read `pieces` and `long` on each turn to identify the variant. Both examples require the negotiated subprotocol. On `/v1/chinese`, legacy clients that omit it receive ready and turn frames only. The server silently ignores their invalid or obsolete responses.

## Turn and move example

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
  "board": {"m1": 1, "k3": 1, "k4": 1, "k5": 0, "m4": 1, "l5": 0, "i9": 0, "e17": 2},
  "legal": [["k3","k5"],["m4","l5"]]
}
```

The following fields specialize the shared turn for Chinese Checkers.

| Field | JSON type | Meaning |
| --- | --- | --- |
| `seat` | integer | Your seat for this request. Seat 1 starts at the bottom and moves first. Seat 2 starts at the top. |
| `pieces`, `long` | integer, boolean | Marbles per seat and whether long jumps are enabled. |
| `round` | integer | One-based round number. Each round gives both seats a turn. |
| `exit_by`, `limit` | integers | Home exit deadline and maximum length in rounds. A zero exit deadline disables it. |
| `board` | object | Hole names mapped to 0 for empty, 1 or 2 for the occupying seat. Coordinates stay fixed. |
| `legal` | array of string arrays | Array of paths. Each starts with a source followed by every landing. The server may omit equivalent paths and moves requiring loss confirmation. Choose from this array. |

The center is i9. Convert to axial coordinates by subtracting the letter index of i from the column and 9 from the row. Neighbor offsets are (1,0), (0,1), (-1,1) and their negatives. For example, k3 is (2,-6).

In this turn, `legal[0]` is the path from k3 to k5. Return its index, keeping the request ID unchanged.

```json
{"t":"move","id":"fb62b3d37f25420a8991a33569365d33","choice":0}
```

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
