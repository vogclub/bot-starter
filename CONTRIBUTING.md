# Support and contributions

Ask about registration, access or a private test room through the [contact form](https://vogclub.com/en/contact). If a token was exposed, contact the organizer privately for revocation.

For a client bug, open a GitHub issue with your OS, Node version, reproduction steps, expected behavior and actual behavior. Use synthetic positions such as the ones in demo.js. Remove tokens, URLs with credentials, private room details and player information.

Before a pull request, run `npm ci --ignore-scripts`, `npm test`, `node demo.js` and `npm run practice`. Cover changes to the wire format with a loopback test and update PROTOCOL.md. Tests should work without live accounts, private data or network access beyond loopback after dependencies are installed.

For Go changes, run `go vet ./...`, `go test -race ./...` and `go run . -practice` from the go directory. The Go client can be developed independently of Node.js.
