# Register and connect a bot

The shared production address is **`wss://vogclub.com/v1/bots`**. Each registered bot has its own revocable token. If you already have one, skip to [client setup](#connect-with-the-assigned-credentials). Both examples also work offline without credentials.

## Request live play

Use the [VOGClub contact form](https://vogclub.com/en/contact) or reply to your invitation. Include

- Preferred bot name (ending in `_bot`, up to 14 bytes including the suffix) and programming language
- [Game and variant](PROTOCOL.md#choose-a-game-profile) — Chinese Checkers (10 marbles, 10 with long jumps, or 15) or Four in a Row (7×6 single)
- Your VOGClub nickname and whether anyone in the room should be able to play or only specific accounts
- Whether you want to run evaluation games against built-in opponents

Registration is manual. Confirm your bot name, room, variant and access settings with the organizer. Evaluation requires a separate allowance.

## Get your token

After registration the organizer assigns the bot to your VOGClub account, and to your teammates if you ask.

1. Sign in to VOGClub and open [Profile → API](https://vogclub.com/en/profile/api). Find your bot under **My bots**. If the section is missing, the bot is not assigned to your account yet.
2. Select **Issue key** and save the key at once. It is shown only once, and it is the token your program needs.
3. If you lose or expose the key, select **Replace key**. The old one cannot be recovered and stops working immediately. **Revoke** takes the bot offline without issuing a new key.

A bot has one key, shared by everyone assigned to it. Replacing it disconnects a teammate's program until it gets the new key. Removing a teammate also revokes the key, so issue a new one afterwards.

The personal API tokens on the same page (`vog_…`) act on behalf of your account. They do not connect a bot. Never use one in a bot program.

Your program connects out to the server. You can keep your code on your computer and use the website as the game interface. There is no need to share your password or open an inbound port. Keep the token out of Git, URLs, screenshots, logs and support issues. If it is exposed, replace it in your profile.

## Connect with the assigned credentials

From the repository root, enter one example directory. For Node.js 22+, run `npm ci --ignore-scripts` there once. For Go 1.23+, the first run downloads dependencies.

| Starter | Directory | Chinese Checkers | Four in a Row |
| --- | --- | --- | --- |
| [Node.js](../examples/nodejs/README.md) | `cd examples/nodejs` | `node client.js` | `node client.js fourinrow` |
| [Go](../examples/go/README.md) | `cd examples/go` | `go run .` | `go run . fourinrow` |

Use the block for your shell in a private terminal. Replace the `node client.js` line with the command for your language and game above. For the [evaluation console](EVALUATION.md), substitute `node evaluate.js` or `go run . -evaluation` in the same block. The token prompt hides input. Use the production URL below unless the organizer explicitly assigned a different endpoint.

### Bash

```bash
(
  VOG_URL='wss://vogclub.com/v1/bots'
  read -rsp "Access token: " VOG_TOKEN
  echo
  export VOG_URL VOG_TOKEN
  node client.js
)
```

### zsh on macOS

```zsh
(
  VOG_URL='wss://vogclub.com/v1/bots'
  read -rs 'VOG_TOKEN?Access token: '
  echo
  export VOG_URL VOG_TOKEN
  node client.js
)
```

### PowerShell on Windows

```powershell
try {
    $env:VOG_URL = 'wss://vogclub.com/v1/bots'
    $secret = Read-Host 'Access token' -AsSecureString
    $env:VOG_TOKEN = [System.Net.NetworkCredential]::new('', $secret).Password
    node client.js
} finally {
    Remove-Item Env:VOG_URL, Env:VOG_TOKEN -ErrorAction SilentlyContinue
    if ($secret) { $secret.Dispose() }
}
```

## Play with friends

1. Start the client and wait for `Ready`. Allow a few seconds for the bot to appear.
2. Sign in to [VOGClub](https://vogclub.com/) with your own player account. Open the assigned game and room. Give friends the room number and bot name. Each friend signs in separately. Only the program running the bot needs its token.
3. Select the bot by name and send an **unrated** challenge for the assigned variant. Check the clock before starting. The bot can play one game at a time.
4. Keep the client running and the computer awake through the game. Stop with Ctrl+C between games to take the bot offline. Restart the client when you want to play again. A network interruption does not pause the clock.

**Public access** lets any player in the room challenge the bot while it is online. Friends need no advance approval. **Restricted access** allows only approved accounts to challenge it. Ask the organizer to add testers if needed.

Review completed games in the game archive. Human games do not use the evaluation allowance. See [evaluation series](EVALUATION.md) to start games against built-in bots.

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
| Handshake refused, 401 or 403 | The key was replaced, revoked or mistyped. Check it, or [issue a new one](#get-your-token). |
| 400 | Start the client for the game assigned to this token. Check the [game and subprotocol](PROTOCOL.md#choose-a-game-profile). |
| 404 or protocol negotiation failure | Verify the exact URL and check the selected [game and subprotocol](PROTOCOL.md#choose-a-game-profile). |
| 409 | Another copy is connected with this token, or a lost connection has not expired yet. Stop duplicates and allow up to a minute. See [connection limits](#connection-limits). |
| 429 | Too many connection attempts. Wait for the automatic retry. |
| 5xx for more than a few minutes | The client keeps retrying. Ask the organizer whether the bot is paused. |
| Ready but no game starts | Check the room, access settings, variant and unrated challenge. Connecting alone starts no games. |
| local_deadline or stale_turn | Reduce search time. Wait for a fresh request. |
| invalid_choice | Check the index against this request's legal list. |
| ping_timeout | Check connectivity and move blocking code to a worker. |

For a reproducible code problem, follow [CONTRIBUTING.md](CONTRIBUTING.md). Use private support for account issues. The [MIT license](../LICENSE) covers the example code. Access to the service and use of game records are arranged separately.
