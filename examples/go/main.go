package main

import (
	"context"
	"flag"
	"log"
	"os"
	"os/signal"

	game "github.com/vogclub/bot-starter/examples/go/games/chinesecheckers"
	"github.com/vogclub/bot-starter/examples/go/protocol"
)

func main() {
	practice := flag.Bool("practice", false, "try the strategy on offline positions")
	flag.Parse()
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	if *practice {
		if err := game.Practice(ctx); err != nil {
			log.Fatal(err)
		}
		return
	}
	endpoint, token := os.Getenv("VOG_URL"), os.Getenv("VOG_TOKEN")
	if err := protocol.Run(ctx, endpoint, token, game.Subprotocol, game.Choose); err != nil {
		log.Fatal(err)
	}
}
