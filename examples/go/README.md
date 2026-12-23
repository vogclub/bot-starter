# VOGClub bots in Go

Use Go 1.23 or newer. From the repository root, run

```sh
cd examples/go
go mod download
go test ./...
go run . -practice
```

By default the practice flag calls your strategy on two synthetic openings with 121 holes and a small selection of legal moves. No account, token or Node.js installation is required. The default output is

```text
10 marbles: k3 → k5
15 marbles: j4 → j6
```

The tests also start a temporary TLS WebSocket server on loopback. They exercise authentication, retries, expired decisions, dropped connections and strategy failures. Run `go test -race ./...` on a supported platform to check for data races.

## Four in a Row

After the setup above, run the following in this directory. Omitting the game name selects Chinese Checkers.

```sh
go run . -practice fourinrow
```

Edit the [Four in a Row strategy](games/fourinrow/strategy.go). The example takes an immediate win, blocks a threat or prefers the center. The last exercise prints `Seat 1: choice 2 → column 3` because column 0 is full. The tests in this package check the choices of the bundled strategy. Update them when you replace it. See the [7×6 single rules and wire example](../../docs/games/fourinrow.md).

## Chinese Checkers strategy

Edit [Choose](games/chinesecheckers/strategy.go). Its input is a [Turn](games/chinesecheckers/turn.go) and a context with a deadline. Return a zero-based index into `turn.Legal`. For example, this valid strategy always takes the first option.

```go
package chinesecheckers

import "context"

func Choose(ctx context.Context, turn Turn) (int, error) {
    return 0, ctx.Err()
}
```

The bundled example favors progress toward the opposite camp and prioritizes leaving home near the deadline. It can miss tactical jumps or repeat a position.

For a deeper search, use `ctx.Deadline()` to reserve time for returning your best move. Check `ctx.Err()` in long loops. Each decision runs in its own goroutine. A new request or disconnection cancels earlier work. Go cannot forcibly stop a search that ignores cancellation. Keep state local or protect any shared caches. Returning an error or an invalid index for a live request stops the program.

## Add another game

The [client](protocol/client.go) handles WSS authentication and reconnects. The [session](protocol/session.go) manages deadlines, cancellation and indexed replies. The strategy receives a typed turn.

1. Create a package under `games/`. Embed `protocol.Turn[Action]` in your position type. Set `Action` to the type of **one** legal entry. Chinese Checkers uses `[]string` for a path. The [tests](protocol/client_test.go) use a fictional auction with a struct for each bid. Embedding keeps all fields at the top level of the JSON object.
2. Export the assigned `Subprotocol`, a `Choose(context.Context, Turn) (int, error)` function and a `Practice(context.Context) error` function for offline play.
3. Add a case for the package in [main.go](main.go). Run `go test ./...` and `go run . -practice`.
4. For live play, use the endpoint and subprotocol assigned to the [game profile](../../docs/PROTOCOL.md#choose-a-game-profile). Confirm availability with the organizer.

## Live session

Follow the [registration and credential instructions](../../docs/CONNECTING.md). Run the terminal block from this directory, using `go run .` for Chinese Checkers or `go run . fourinrow` for Four in a Row. The program reads `VOG_URL` and `VOG_TOKEN` from the environment. Never put a token on the command line or in source control.

Wait for `Ready`, then invite the bot in the approved room. The client negotiates the selected subprotocol, keeps reading pings while choosing a move and retries transient failures with backoff. A lost connection does not pause the game clock. Stop with Ctrl+C between games.

See the [shared WebSocket protocol](../../docs/PROTOCOL.md) for sessions and timing and the [Chinese Checkers profile](../../docs/games/chinese-checkers.md) for coordinates, rules and example messages. The repository's [MIT license](../../LICENSE) covers this example.

## Evaluation console

With evaluation access, use `go run . -evaluation` in the [connection block](../../docs/CONNECTING.md#connect-with-the-assigned-credentials) for `wss://vogclub.com/v1/bots`. Stop the ordinary client first. The console reads your quota automatically. Follow the [console guide](../../docs/EVALUATION.md) to start an unrated series and review results.
