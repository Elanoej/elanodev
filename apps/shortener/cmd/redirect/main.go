package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"

	"github.com/Elanoej/elanodev/apps/shortener/internal/httpx"
	"github.com/Elanoej/elanodev/apps/shortener/internal/shortener"
	"github.com/Elanoej/elanodev/apps/shortener/internal/storage"
	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-lambda-go/lambda"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
)

type app struct {
	service *shortener.Service
}

func (a *app) handler(ctx context.Context, req events.APIGatewayV2HTTPRequest) (events.APIGatewayV2HTTPResponse, error) {
	code := req.PathParameters["code"]
	if code == "" {
		return httpx.JSONResponse(http.StatusBadRequest, map[string]string{
			"error": "missing short code",
		}), nil
	}

	userAgent := req.Headers["user-agent"]

	originalURL, err := a.service.Resolve(ctx, code, userAgent)
	if err != nil {
		if errors.Is(err, shortener.ErrNotFound) {
			return httpx.JSONResponse(http.StatusNotFound, map[string]string{
				"error": "short link not found",
			}), nil
		}

		slog.Error("failed to resolve short link", "code", code, "error", err)
		return httpx.JSONResponse(http.StatusInternalServerError, map[string]string{
			"error": "internal server error",
		}), nil
	}

	return events.APIGatewayV2HTTPResponse{
		StatusCode: http.StatusFound,
		Headers: map[string]string{
			"Location": originalURL,
		},
	}, nil
}

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)))

	tableName := os.Getenv("TABLE_NAME")
	if tableName == "" {
		slog.Error("missing required environment variable: TABLE_NAME")
		os.Exit(1)
	}

	cfg, err := config.LoadDefaultConfig(context.Background())
	if err != nil {
		slog.Error("failed to load AWS config", "error", err)
		os.Exit(1)
	}

	dbClient := dynamodb.NewFromConfig(cfg)
	repo := storage.NewDynamoRepository(dbClient, tableName)
	service := shortener.NewService(repo, nil)

	a := &app{service: service}
	lambda.Start(a.handler)
}
