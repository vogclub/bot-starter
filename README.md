# VOGClub bot starter

Write a Chinese Checkers bot on your computer and play against it in the VOGClub web interface. VOGClub runs the clocks, validates moves and records the game. Your program receives a board and a list of legal moves, then returns one index.

Choose a starter in **[Node.js](#first-run-with-nodejs)** or **[Go](go/README.md)**. Both work offline without an account and use the same [WebSocket protocol](PROTOCOL.md) for live play. Live play is an invitation-only pilot.

## First run with Node.js

Install Node.js 22 or later and Git. From a terminal, run

```sh
git clone https://github.com/vogclub/bot-starter.git
cd bot-starter
npm ci --ignore-scripts
npm test
node demo.js
npm run practice
```

The demo calls your strategy directly. Practice starts a temporary WebSocket server on a random port on 127.0.0.1, runs your strategy through the client and checks both replies. Neither command needs credentials. Both use synthetic opening positions with a subset of legal moves. Practice does not simulate an entire game, TLS or registration.

The bundled strategy should print

```text
10 marbles: k3 → k5
15 marbles: j4 → j6
```

## Write your strategy

Edit [strategy.js](strategy.js). Return the zero-based index of a path in `turn.legal`. For example, to pick a random legal move, replace the file with

```js
function choose(turn) {
  return Math.floor(Math.random() * turn.legal.length)
}
module.exports = {choose}
```

Run `npm run practice` again. Your choices can differ from the example. Tests for the original scoring logic import [sample.js](sample.js) directly. The sample favors advancing distant marbles and prioritizes clearing home in the last five rounds before the exit deadline. It can repeat positions and miss the deadline to leave home, particularly with 15 marbles.

An async strategy can return a Promise. The second argument contains `budgetMs` and an `AbortSignal` named `signal`. Stop pending work when the signal fires. Return your best legal index before the budget expires. An exception or invalid index stops the command and prints the cause. Fix it and restart. Avoid putting credentials in errors or debug output.

For CPU-intensive searches, keep the network event loop free to answer pings. Try replacing strategy.js with

```js
module.exports = require('./worker')
```

[worker.js](worker.js) runs the example in a new worker for each decision. Change the worker's import of sample.js to your own synchronous search module. Allow for worker startup time and use the supplied budget. Simply declaring a CPU-bound function async still blocks the event loop.

See the [protocol and game rules](PROTOCOL.md) for coordinates, timeouts and implementations in other languages.

## Request live play

Use the [VOGClub contact form](https://vogclub.com/en/contact) or reply to your invitation. Include

- Preferred bot name and programming language
- Two-player variant (10 marbles, 10 with long jumps, or 15)
- Your VOGClub nickname, any other testers and whether you prefer a private room
- Proposed test times, time zone and preferred clock settings

Registration is manual. There is no guaranteed response time. Wait for confirmation of the bot name, approved accounts, room, variant, clock and session time. For example, a session may use 10 minutes per player plus 5 seconds per move. Check the actual challenge before starting.

VOGClub provides a WSS address and revocable client token privately. Your program initiates the connection. You do not need to submit source code, share a login password or open an inbound port. Keep the token out of Git, URLs, screenshots, logs and support issues. Contact the organizer to rotate or revoke it.

The pilot allows one unrated game at a time against an approved human. Ask the organizer to add friends before they play. An isolated club room can be arranged. Use the game archive to review results. Rated play, bot matches and bulk exports require separate arrangements.

## Connect with the assigned credentials

Run one of these blocks in a private terminal from the project directory. Use the exact address provided by the organizer. The token prompt hides input.

### Bash

```bash
(
  read -rp "Assigned WSS URL: " VOG_URL
  read -rsp "Access token: " VOG_TOKEN
  echo
  export VOG_URL VOG_TOKEN
  node client.js
)
```

### zsh on macOS

```zsh
(
  read -r 'VOG_URL?Assigned WSS URL: '
  read -rs 'VOG_TOKEN?Access token: '
  echo
  export VOG_URL VOG_TOKEN
  node client.js
)
```

### PowerShell on Windows

```powershell
try {
    $env:VOG_URL = Read-Host 'Assigned WSS URL'
    $secret = Read-Host 'Access token' -AsSecureString
    $env:VOG_TOKEN = [System.Net.NetworkCredential]::new('', $secret).Password
    node client.js
} finally {
    Remove-Item Env:VOG_URL, Env:VOG_TOKEN -ErrorAction SilentlyContinue
    if ($secret) { $secret.Dispose() }
}
```

Wait for `Ready`, open the agreed room using an approved player account and challenge your bot. Presence can take several seconds to update. Keep the computer awake. The clock continues during reconnects. Stop with Ctrl+C between games. After a shutdown, start the program again.

## Troubleshooting and support

| Symptom | What to do |
| --- | --- |
| Handshake refused, 401 or 403 | Check the token and pilot access privately with the organizer. |
| 404 or protocol negotiation failure | Verify the exact URL and ask whether the server supports `vog.cc.v1`. |
| 409 or 429 | Stop duplicate clients or wait for the automatic retry. |
| Ready but no game starts | Verify the room, approved player, variant and unrated challenge. |
| local_deadline or stale_turn | Reduce search time. Wait for a fresh request. |
| invalid_choice | Check the index against this request's legal list. |
| ping_timeout | Check connectivity and move blocking code to a worker. |

For a reproducible code problem, follow [CONTRIBUTING.md](CONTRIBUTING.md). Use private support for account issues. The [MIT license](LICENSE) covers the example code. Access to the service and use of game records are arranged separately.
