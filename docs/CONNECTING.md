# Register and connect a bot

Start with the [supported game profiles](PROTOCOL.md#choose-a-game-profile). The instructions below cover the current [Chinese Checkers pilot](games/chinese-checkers.md).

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

First complete the offline setup for your chosen client. From the repository root, switch to the directory below and stay there for the rest of the session.

| Starter | Directory | Command in the shell block |
| --- | --- | --- |
| [Node.js](../examples/nodejs/README.md) | `cd examples/nodejs` | `node client.js` |
| [Go](../examples/go/README.md) | `cd examples/go` | `go run .` |

Use the block for your shell in a private terminal. **For Go, replace the line `node client.js` with `go run .`.** Use the exact address provided by the organizer. The token prompt hides input.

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

For a reproducible code problem, follow [CONTRIBUTING.md](CONTRIBUTING.md). Use private support for account issues. The [MIT license](../LICENSE) covers the example code. Access to the service and use of game records are arranged separately.
