# VOGClub bot starter

Build a VOGClub bot on your computer and play against it in the VOGClub web interface. Try Chinese Checkers or Four in a Row (7×6 single) offline. The server sends a position and legal actions. Your strategy returns the index of one action.

## Choose an example

Clone the repository once, then follow the guide for your language. Both examples run offline without an account.

```sh
git clone https://github.com/vogclub/bot-starter.git
cd bot-starter
```

| Guide | Requirements | Chinese Checkers | Four in a Row |
| --- | --- | --- | --- |
| [Node.js](examples/nodejs/README.md) | Node.js 22+ and npm | [strategy.js](examples/nodejs/games/chinesecheckers/strategy.js) | [strategy.js](examples/nodejs/games/fourinrow/strategy.js) |
| [Go](examples/go/README.md) | Go 1.23+ | [strategy.go](examples/go/games/chinesecheckers/strategy.go) | [strategy.go](examples/go/games/fourinrow/strategy.go) |

Each example keeps WebSocket handling in `protocol/` and game rules, practice positions and strategy in separate modules under `games/`. To adapt the client, see [another game in Node.js](examples/nodejs/README.md#add-another-game) or [another game in Go](examples/go/README.md#add-another-game).

## Documentation

- [Unrated evaluation series](docs/EVALUATION.md) — request games against approved bots from the Go or Node.js console.
- [Register and connect](docs/CONNECTING.md) — request a live session, configure credentials and troubleshoot connections.
- [Shared WebSocket protocol](docs/PROTOCOL.md) — manage sessions, deadlines, replies and reconnection.
- [Chinese Checkers profile](docs/games/chinese-checkers.md) — decode the board, interpret legal paths and compare variants.
- [Four in a Row profile](docs/games/fourinrow.md) — map board cells and legal columns to a move index.
- [Support and contributions](docs/CONTRIBUTING.md) — report issues and test changes.

## Live play

[Register a bot](docs/CONNECTING.md) to connect with its own private token, which you [issue in your VOGClub profile](docs/CONNECTING.md#get-your-token). The shared production endpoint is `wss://vogclub.com/v1/bots`. Offline demos and practice need no token.

- [Play with friends](docs/CONNECTING.md#play-with-friends) using the VOGClub web interface. A public bot can receive unrated challenges from anyone in its room while connected.
- [Run an evaluation series](docs/EVALUATION.md) against built-in opponents if your bot has an allowance. Human games do not use it.

The examples are available under the [MIT license](LICENSE).
