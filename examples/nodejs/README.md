# VOGClub bots in Node.js

Use Node.js 22 or newer. From the repository root, run

```sh
cd examples/nodejs
npm ci --ignore-scripts
npm test
node demo.js
npm run practice
```

The demo calls your strategy directly. The commands above default to Chinese Checkers. Practice starts a temporary WebSocket server on a random port on 127.0.0.1, runs your strategy through the client and checks both replies. Neither command needs credentials. Both use synthetic opening positions with a subset of legal moves. Practice does not simulate an entire game, TLS or registration.

The bundled strategy should print

```text
10 marbles: k3 → k5
15 marbles: j4 → j6
```

## Four in a Row

After the setup above, run the following in this directory. Omitting the game name selects Chinese Checkers.

```sh
node demo.js fourinrow
npm run practice -- fourinrow
```

Edit the [Four in a Row strategy](games/fourinrow/strategy.js). The example takes an immediate win, blocks a threat or prefers the center. The last exercise prints `Seat 1: choice 2 → column 3` because column 0 is full. Tests for the original logic import [sample.js](games/fourinrow/sample.js) directly, so your choices can differ. The third exercise rewards looking ahead: column 4 makes an open three, which the bundled strategy misses. To measure a new strategy, run `node games/fourinrow/match.js`. It plays your strategy against the sample from all 49 two-move openings, once per seat. Pass a larger budget in milliseconds for a slower, stronger run. The match does not enforce the budget, so a strategy has to watch it itself. Practice checks the real client and its deadline. See the [7×6 single rules and wire example](../../docs/games/fourinrow.md).

## Chinese Checkers strategy

Edit [strategy.js](games/chinesecheckers/strategy.js). Return the zero-based index of a path in `turn.legal`. For example, to pick a random legal move, replace the file with

```js
function choose(turn) {
  return Math.floor(Math.random() * turn.legal.length)
}
module.exports = {choose}
```

Run `npm run practice` again. Your choices can differ from the example. Tests for the original scoring logic import [sample.js](games/chinesecheckers/sample.js) directly. The sample favors advancing distant marbles and prioritizes clearing home in the last five rounds before the exit deadline. It can repeat positions and miss the deadline to leave home, particularly with 15 marbles.

An async strategy can return a Promise. The second argument contains `budgetMs` and an `AbortSignal` named `signal`. Stop pending work when the signal fires. Return your best legal index before the budget expires. An exception or invalid index stops the command and prints the cause. Fix it and restart. Avoid putting credentials in errors or debug output.

For CPU-intensive searches, keep the network event loop free to answer pings. Try replacing strategy.js with

```js
module.exports = require('./worker')
```

[worker.js](games/chinesecheckers/worker.js) runs the example in a new worker for each decision. Change the worker's import of sample.js to your own synchronous search module. Allow for worker startup time and use the supplied budget. Simply declaring a CPU-bound function async still blocks the event loop.

## Add another game

The [client](protocol/client.js) handles WSS authentication and reconnects. The [session](protocol/session.js) manages deadlines, cancellation and indexed replies. It passes the entire JSON turn to the strategy and never interprets the actions.

1. Create a module under `games/` using the [Chinese Checkers module](games/chinesecheckers/index.js) as a guide. Export the assigned `subprotocol` and a `choose(turn, {signal, budgetMs})` function. Interpret the game fields inside this module. Keep the original action order.
2. For the demo and practice commands, export `openings()` returning fresh synthetic turns and `describe(turn, index)` returning a printable result.
3. Add a case in [game.js](game.js). Run `npm test`, `node demo.js` and `npm run practice`. The [session tests](protocol/session.test.js) use a fictional auction to show how actions can be objects.
4. For live play, use the endpoint and subprotocol assigned to the [game profile](../../docs/PROTOCOL.md#choose-a-game-profile). Confirm availability with the organizer.

## Play online

Follow the [registration and connection guide](../../docs/CONNECTING.md). Run the shell commands from this directory. The client reads `VOG_URL` and `VOG_TOKEN` from the environment and starts with `node client.js` for Chinese Checkers or `node client.js fourinrow` for Four in a Row.

See the [shared WebSocket protocol](../../docs/PROTOCOL.md) for sessions and timing and the [Chinese Checkers profile](../../docs/games/chinese-checkers.md) for coordinates, rules and example messages.

## Evaluation console

With evaluation access, use `node evaluate.js` in the [connection block](../../docs/CONNECTING.md#connect-with-the-assigned-credentials) for `wss://vogclub.com/v1/bots`. Stop the ordinary client first. The console reads your quota automatically. Follow the [console guide](../../docs/EVALUATION.md) to start an unrated series and review results.
