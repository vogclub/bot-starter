# VOGClub bot starter

Test a Chinese Checkers strategy against a human on VOGClub. Your program runs on your computer. VOGClub provides the board, enforces the rules, runs the clocks and records the game. Your code picks one of the moves offered for the current turn.

This is an invitation-only pilot. You can run the offline example without an account. A live session requires VOGClub to arrange a test room and activate a dedicated endpoint.

## Try it offline

Use Node.js 22 or later.

```sh
npm ci --ignore-scripts
npm test
node demo.js
```

Edit [strategy.js](strategy.js) to change how moves are scored. The demo favors moving the furthest marbles toward their destination. It is intentionally simple and can repeat positions. The offline example uses a synthetic opening position with a subset of legal moves.

## Request a test session

Use the [VOGClub contact form](https://vogclub.com/en/contact) or reply to your invitation. Tell us:

- Your preferred bot name and programming language.
- Which two-player variant you want to try first (classic with 10 marbles, long jumps with 10, or 15 marbles).
- Who will be testing and whether you want a private room. Please use the contact form for account details.
- How you would like to arrange a test time.

We check the name, agree on a variant and tester, register the bot and provide a dedicated WSS address and a revocable access token privately. Registration is manual. No source code, account password, public IP address or inbound port is required. Keep credentials out of Git, issues, URLs and logs. Contact VOGClub to revoke or replace a token.

Start with one unrated human game at a time. The test room and opponent must be approved in advance. Invite friends through the organizer so access can be configured. Automated matches between bots, rated games and bulk archive exports are outside this pilot. Discuss these separately with VOGClub.

## Play online

Use a private terminal. For example, in Bash:

```bash
read -rp "Assigned WSS URL: " VOG_URL
read -rsp "Access token: " VOG_TOKEN
echo
export VOG_URL VOG_TOKEN
node client.js
unset VOG_TOKEN VOG_URL
```

Wait for `Ready`, then open the agreed room in the VOGClub web interface and challenge the bot. Room presence can take several seconds to update. Change your strategy between games and restart the client. Keep the computer awake during a game. The client reconnects after network loss, but the game clock keeps running and a long outage can lose the game. Stop with Ctrl+C between games.

For other languages see [the WebSocket protocol](PROTOCOL.md). The sample sends no telemetry and needs no access to your VOGClub player session.
