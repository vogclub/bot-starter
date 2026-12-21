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
	evaluation := flag.Bool("evaluation", false, "Chinese Checkers v2 command console")
	flag.Parse()
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	if *evaluation {
		if *practice || flag.NArg() != 0 {
			log.Fatal("use -evaluation alone for Chinese Checkers")
		}
		if err := protocol.Evaluate(ctx, os.Getenv("VOG_URL"), os.Getenv("VOG_TOKEN"), "vog.cc.v2", chinesecheckers.Choose, os.Stdin); err != nil {
			log.Fatal(err)
		}
		return
	}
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
