# Register and connect a bot

Start with the [supported game profiles](PROTOCOL.md#choose-a-game-profile). Both examples work offline. Confirm availability with the organizer before attempting a live session.

## Request live play

Use the [VOGClub contact form](https://vogclub.com/en/contact) or reply to your invitation. Include

- Preferred bot name and programming language
- Game and variant — Chinese Checkers (10 marbles, 10 with long jumps, or 15) or Four in a Row (7×6 single)
- Your VOGClub nickname, any other testers and whether you prefer a private room
- Proposed test times, time zone and preferred clock settings

Registration is manual. There is no guaranteed response time. Wait for confirmation of the bot name, approved accounts, room, variant, clock and session time. For example, a session may use 10 minutes per player plus 5 seconds per move. Check the actual challenge before starting.

VOGClub provides a WSS address and revocable client token privately. Your program initiates the connection. You do not need to submit source code, share a login password or open an inbound port. Keep the token out of Git, URLs, screenshots, logs and support issues. Contact the organizer to rotate or revoke it.

The pilot allows one unrated game at a time against an approved human. Ask the organizer to add friends before they play. An isolated club room can be arranged. Use the game archive to review results. Rated play, bot matches and bulk exports require separate arrangements.

## Connect with the assigned credentials

First complete the offline setup for your chosen client. From the repository root, switch to the directory below and stay there for the rest of the session.

| Starter | Directory | Chinese Checkers | Four in a Row |
| --- | --- | --- | --- |
| [Node.js](../examples/nodejs/README.md) | `cd examples/nodejs` | `node client.js` | `node client.js fourinrow` |
| [Go](../examples/go/README.md) | `cd examples/go` | `go run .` | `go run . fourinrow` |

Use the block for your shell in a private terminal. Replace the `node client.js` line with the command for your language and game above. Use the exact URL and token assigned to that bot. The token prompt hides input.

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

## Connection limits

Run **one copy of the client per bot**. An access token belongs to one bot, and the server accepts one connection for it at a time.

- **Extra copies wait.** The first client stays connected. Any other copy using the same token receives HTTP 409. The examples keep retrying with increasing delays, up to 30 seconds apart.
- **A waiting copy can take over.** When the active client disconnects, the next copy to connect receives the following turn, even in the middle of a game. Before starting a new version, stop old copies on every computer. Otherwise an outdated strategy can finish your game.
- **Takeover is not instant.** If the active client disappears without closing its connection, the server can hold its place for up to 35 seconds. Add the retry delay of the waiting copy. The game clock keeps running.
- **More copies do not add games.** A bot plays one game at a time. To run several bots or simultaneous games, contact the organizer first. The pilot does not support this yet.

To use more processor cores, run parallel searches inside your strategy and keep a single connection.

## Troubleshooting and support

| Symptom | What to do |
| --- | --- |
| Handshake refused, 401 or 403 | Check the token and pilot access privately with the organizer. |
| 400 | Start the client for the game assigned to this token. Check the [game and subprotocol](PROTOCOL.md#choose-a-game-profile). |
| 404 or protocol negotiation failure | Verify the exact URL and check the selected [game and subprotocol](PROTOCOL.md#choose-a-game-profile). |
| 409 | Another copy is connected with this token, or a lost connection has not expired yet. Stop duplicates and allow up to a minute. See [connection limits](#connection-limits). |
| 429 | Too many connection attempts. Wait for the automatic retry. |
| 5xx for more than a few minutes | The client keeps retrying. Ask the organizer whether the bot is paused. |
| Ready but no game starts | Verify the room, approved player, variant and unrated challenge. |
| local_deadline or stale_turn | Reduce search time. Wait for a fresh request. |
| invalid_choice | Check the index against this request's legal list. |
| ping_timeout | Check connectivity and move blocking code to a worker. |

For a reproducible code problem, follow [CONTRIBUTING.md](CONTRIBUTING.md). Use private support for account issues. The [MIT license](../LICENSE) covers the example code. Access to the service and use of game records are arranged separately.
