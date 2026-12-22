# Support and contributions

For registration, access or a private room, use the [contact form](https://vogclub.com/en/contact). If a token was exposed, [replace it in your profile](CONNECTING.md#get-your-token) at once.

For a client bug, open a GitHub issue with your OS, runtime version, reproduction steps, expected behavior and actual behavior. Use synthetic positions. Remove tokens, URLs with credentials, private room details and player information.

## Test a change

Each example is independent. From the repository root, run the block for the client you changed.

### Node.js

```sh
cd examples/nodejs
npm ci --ignore-scripts
npm test
node demo.js
npm run practice
node demo.js fourinrow
npm run practice -- fourinrow
```

### Go

```sh
cd examples/go
go mod download
go vet ./...
go test -race ./...
go run . -practice
go run . -practice fourinrow
```

Cover wire format changes with a loopback test and update the [shared protocol](PROTOCOL.md) or the affected [game profile](PROTOCOL.md#choose-a-game-profile). After installing dependencies, tests must work without live accounts, private data or connectivity beyond loopback.
