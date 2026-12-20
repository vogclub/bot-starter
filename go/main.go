package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"strings"
	"time"

	"github.com/gorilla/websocket"
)

const protocol = "vog.cc.v1"

func main() {
	practice := flag.Bool("practice", false, "try the strategy on two offline openings")
	flag.Parse()
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	if *practice {
		if err := offline(ctx); err != nil {
			log.Fatal(err)
		}
		return
	}
	endpoint, token := os.Getenv("VOG_URL"), os.Getenv("VOG_TOKEN")
	if err := run(ctx, endpoint, token, websocket.DefaultDialer, Choose, time.Second); err != nil {
		log.Fatal(err)
	}
}

func run(ctx context.Context, endpoint, token string, dialer *websocket.Dialer, choose Strategy, initial time.Duration) error {
	u, err := url.Parse(endpoint)
	if err != nil || u.Scheme != "wss" || u.Hostname() == "" || u.User != nil || strings.ContainsAny(endpoint, "?#") || token == "" || strings.ContainsAny(token, " \r\n\t") {
		return errors.New("set VOG_URL to the assigned WSS address and VOG_TOKEN to its separate token")
	}
	dial := *dialer
	dial.Subprotocols = []string{protocol}
	dial.HandshakeTimeout = 10 * time.Second
	delay := initial
	for ctx.Err() == nil {
		conn, resp, err := dial.DialContext(ctx, endpoint, http.Header{"Authorization": {"Bearer " + token}})
		if resp != nil && resp.Body != nil {
			resp.Body.Close()
		}
		if err != nil {
			if resp != nil {
				status := resp.StatusCode
				if status != 409 && status != 429 && status < 500 {
					return fmt.Errorf("handshake refused: HTTP %d", status)
				}
				log.Printf("HTTP %d", status)
			} else {
				log.Print("connection failed, check the network and certificate")
			}
		} else {
			if conn.Subprotocol() != protocol {
				conn.Close()
				return errors.New("server did not negotiate " + protocol)
			}
			ready, err := session(ctx, conn, choose)
			conn.Close()
			if ctx.Err() != nil {
				return nil
			}
			if errors.Is(err, errFatal) || websocket.IsCloseError(err, 1002, 1003, 1007, 1008, 1009) {
				return err
			}
			if ready {
				delay = initial
			}
		}
		log.Printf("Disconnected. Retrying in %s", delay)
		select {
		case <-ctx.Done():
			return nil
		case <-time.After(delay):
		}
		delay = min(delay*2, 30*time.Second)
	}
	return nil
}
