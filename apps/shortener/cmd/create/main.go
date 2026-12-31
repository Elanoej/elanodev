package main

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"strings"

	"github.com/Elanoej/elanodev/apps/shortener/internal/shortener"
	"github.com/Elanoej/elanodev/apps/shortener/internal/storage"
	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-lambda-go/lambda"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
)

type createRequest struct {
	URL        string `json:"url"`
	CustomCode string `json:"custom_code,omitempty"`
}

type createResponse struct {
	Code        string `json:"code"`
	ShortURL    string `json:"short_url"`
	OriginalURL string `json:"original_url"`
}

type app struct {
	service *shortener.Service
	baseUrl string
}

func (a *app) handler(ctx context.Context, req events.APIGatewayV2HTTPRequest) (events.APIGatewayV2HTTPResponse, error) {
	var body createRequest
	if err := json.Unmarshal([]byte(req.Body), &body); err != nil {
		return jsonResponse(http.StatusBadRequest, map[string]string{
			"error": "invalid JSON payload",
		}), nil
	}

	code, err := a.service.Create(ctx, body.URL, body.CustomCode)
	if err != nil {
		return handleServiceError(err), nil
	}

	return jsonResponse(http.StatusCreated, createResponse{
		Code:        code,
		ShortURL:    a.baseUrl + "/" + code,
		OriginalURL: strings.TrimSpace(body.URL),
	}), nil

}

func handleServiceError(err error) events.APIGatewayV2HTTPResponse {
	switch {
	case errors.Is(err, shortener.ErrInvalidURL), errors.Is(err, shortener.ErrInvalidCode):
		return jsonResponse(http.StatusBadRequest, map[string]string{"error": err.Error()})
	case errors.Is(err, shortener.ErrCodeAlreadyExists):
		return jsonResponse(http.StatusConflict, map[string]string{"error": err.Error()})
	default:
		slog.Error("failed to create short link", "error", err)
		return jsonResponse(http.StatusInternalServerError, map[string]string{"error": "internal server error"})
	}
}

func jsonResponse(status int, payload any) events.APIGatewayV2HTTPResponse {
	b, _ := json.Marshal(payload)
	return events.APIGatewayV2HTTPResponse{
		StatusCode: status,
		Headers:    map[string]string{"Content-Type": "application/json"},
		Body:       string(b),
	}
}

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)))

	tableName := os.Getenv("TABLE_NAME")
	baseURL := os.Getenv("BASE_URL")
	if tableName == "" || baseURL == "" {
		slog.Error("Missing required environment variables: TABLE_NAME or BASE_URL")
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

	a := &app{
		service: service,
		baseUrl: baseURL,
	}

	lambda.Start(a.handler)

}
