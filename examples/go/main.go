package main

import (
	"context"
	"flag"
	"fmt"
	"log"
	"os"
	"os/signal"

	"github.com/vogclub/bot-starter/examples/go/games/chinesecheckers"
	"github.com/vogclub/bot-starter/examples/go/games/fourinrow"
	"github.com/vogclub/bot-starter/examples/go/protocol"
)

func main() {
	practice := flag.Bool("practice", false, "try the strategy on offline positions")
	flag.Parse()
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	if err := run(ctx, *practice, flag.Args()); err != nil {
		log.Fatal(err)
	}
}

func run(ctx context.Context, practice bool, args []string) error {
	name := "chinese"
	if len(args) > 0 {
		name = args[0]
	}
	if len(args) > 1 {
		return fmt.Errorf("expected one game name")
	}
	endpoint, token := os.Getenv("VOG_URL"), os.Getenv("VOG_TOKEN")
	switch name {
	case "chinese":
		if practice {
			return chinesecheckers.Practice(ctx)
		}
		return protocol.Run(ctx, endpoint, token, chinesecheckers.Subprotocol, chinesecheckers.Choose)
	case "fourinrow":
		if practice {
			return fourinrow.Practice(ctx)
		}
		return protocol.Run(ctx, endpoint, token, fourinrow.Subprotocol, fourinrow.Choose)
	default:
		return fmt.Errorf("expected chinese or fourinrow")
	}
}
