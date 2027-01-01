package main

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"testing"

	"github.com/Elanoej/elanodev/apps/shortener/internal/shortener"
	"github.com/aws/aws-lambda-go/events"
)

type stubCreateRepository struct {
	saveErr   error
	saveCalls int
	savedCode string
	savedURL  string
}

func (s *stubCreateRepository) Save(_ context.Context, code, originalURL string) error {
	s.saveCalls++
	s.savedCode = code
	s.savedURL = originalURL
	return s.saveErr
}

func (s *stubCreateRepository) GetOriginalURL(context.Context, string) (string, error) {
	return "", shortener.ErrNotFound
}

func newCreateTestApp(repo *stubCreateRepository) *app {
	return &app{
		service: shortener.NewService(repo, nil),
		baseUrl: "https://go.elanodev.com.br",
	}
}

func decodedCreateBody(t *testing.T, body string) map[string]string {
	t.Helper()
	var payload map[string]string
	if err := json.Unmarshal([]byte(body), &payload); err != nil {
		t.Fatalf("failed to decode response body %q: %v", body, err)
	}
	return payload
}

func TestCreateHandler(t *testing.T) {
	ctx := context.Background()

	t.Run("creates short link with custom code", func(t *testing.T) {
		repo := &stubCreateRepository{}
		a := newCreateTestApp(repo)
		req := events.APIGatewayV2HTTPRequest{
			Body: `{"url": " https://example.com/path   ", "custom_code":"my-code"}`,
		}

		resp, err := a.handler(ctx, req)
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if resp.StatusCode != http.StatusCreated {
			t.Errorf("expected status %d, got %d", http.StatusCreated, resp.StatusCode)
		}
		if resp.Headers["Content-Type"] != "application/json" {
			t.Errorf("expected Content-Type application/json, got %q", resp.Headers["Content-Type"])
		}

		body := decodedCreateBody(t, resp.Body)
		if body["code"] != "my-code" {
			t.Errorf("expected code %q, got %q", "my-code", body["code"])
		}
		if body["short_url"] != "https://go.elanodev.com.br/my-code" {
			t.Errorf("unexpected short_url %q", body["short_url"])
		}
		if body["original_url"] != "https://example.com/path" {
			t.Errorf("expected trimmed original_url, got %q", body["original_url"])
		}
		if repo.savedCode != "my-code" {
			t.Errorf("expected saved code %q, got %q", "my-code", repo.savedCode)
		}
		if repo.savedURL != "https://example.com/path" {
			t.Errorf("expected saved URL %q, got %q", "https://example.com/path", repo.savedURL)
		}
	})

	t.Run("creates short link with generated code", func(t *testing.T) {
		repo := &stubCreateRepository{}
		a := newCreateTestApp(repo)

		resp, err := a.handler(ctx, events.APIGatewayV2HTTPRequest{
			Body: `{"url":"https://example.com"}`,
		})
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if resp.StatusCode != http.StatusCreated {
			t.Errorf("expected status %d, got %d", http.StatusCreated, resp.StatusCode)
		}

		body := decodedCreateBody(t, resp.Body)
		if body["code"] == "" {
			t.Fatal("expected a generated code")
		}
		if body["short_url"] != "https://go.elanodev.com.br/"+body["code"] {
			t.Errorf("unexpected short_url %q", body["short_url"])
		}
	})

	t.Run("rejects invalid JSON", func(t *testing.T) {
		repo := &stubCreateRepository{}
		a := newCreateTestApp(repo)

		resp, err := a.handler(ctx, events.APIGatewayV2HTTPRequest{Body: `{invalid`})
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if resp.StatusCode != http.StatusBadRequest {
			t.Errorf("expected status %d, got %d", http.StatusBadRequest, resp.StatusCode)
		}
		if got := decodedCreateBody(t, resp.Body)["error"]; got != "invalid JSON payload" {
			t.Errorf("expected error %q, got %q", "invalid JSON payload", got)
		}
		if repo.saveCalls != 0 {
			t.Errorf("expected no save calls, got %d", repo.saveCalls)
		}
	})

	t.Run("rejects invalid URL", func(t *testing.T) {
		repo := &stubCreateRepository{}
		a := newCreateTestApp(repo)

		resp, err := a.handler(ctx, events.APIGatewayV2HTTPRequest{
			Body: `{"url":"not-a-url"}`,
		})
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if resp.StatusCode != http.StatusBadRequest {
			t.Errorf("expected status %d, got %d", http.StatusBadRequest, resp.StatusCode)
		}
		if got := decodedCreateBody(t, resp.Body)["error"]; got != shortener.ErrInvalidURL.Error() {
			t.Errorf("expected error %q, got %q", shortener.ErrInvalidURL.Error(), got)
		}
		if repo.saveCalls != 0 {
			t.Errorf("expected no save calls, got %d", repo.saveCalls)
		}
	})

	t.Run("rejects invalid custom code", func(t *testing.T) {
		repo := &stubCreateRepository{}
		a := newCreateTestApp(repo)

		resp, err := a.handler(ctx, events.APIGatewayV2HTTPRequest{
			Body: `{"url":"https://example.com","custom_code":"ab"}`,
		})
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if resp.StatusCode != http.StatusBadRequest {
			t.Errorf("expected status %d, got %d", http.StatusBadRequest, resp.StatusCode)
		}
		if got := decodedCreateBody(t, resp.Body)["error"]; got != shortener.ErrInvalidCode.Error() {
			t.Errorf("expected error %q, got %q", shortener.ErrInvalidCode.Error(), got)
		}
		if repo.saveCalls != 0 {
			t.Errorf("expected no save calls, got %d", repo.saveCalls)
		}
	})

	t.Run("returns conflict when code already exists", func(t *testing.T) {
		repo := &stubCreateRepository{saveErr: shortener.ErrCodeAlreadyExists}
		a := newCreateTestApp(repo)

		resp, err := a.handler(ctx, events.APIGatewayV2HTTPRequest{
			Body: `{"url":"https://example.com","custom_code":"taken"}`,
		})
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if resp.StatusCode != http.StatusConflict {
			t.Errorf("expected status %d, got %d", http.StatusConflict, resp.StatusCode)
		}
		if got := decodedCreateBody(t, resp.Body)["error"]; got != shortener.ErrCodeAlreadyExists.Error() {
			t.Errorf("expected error %q, got %q", shortener.ErrCodeAlreadyExists.Error(), got)
		}
		if repo.saveCalls != 1 {
			t.Errorf("expected 1 save call, got %d", repo.saveCalls)
		}
	})

	t.Run("returns internal server error on repository failure", func(t *testing.T) {
		repo := &stubCreateRepository{saveErr: errors.New("dynamo down")}
		a := newCreateTestApp(repo)

		resp, err := a.handler(ctx, events.APIGatewayV2HTTPRequest{
			Body: `{"url":"https://example.com","custom_code":"my-code"}`,
		})
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if resp.StatusCode != http.StatusInternalServerError {
			t.Errorf("expected status %d, got %d", http.StatusInternalServerError, resp.StatusCode)
		}
		if got := decodedCreateBody(t, resp.Body)["error"]; got != "internal server error" {
			t.Errorf("expected error %q, got %q", "internal server error", got)
		}
		if repo.saveCalls != 1 {
			t.Errorf("expected 1 save call, got %d", repo.saveCalls)
		}
	})
}
