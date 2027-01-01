package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"testing"

	"github.com/Elanoej/elanodev/apps/shortener/internal/shortener"
	"github.com/aws/aws-lambda-go/events"
)

type stubRedirectRepository struct {
	originalURL string
	getErr      error
	getCalls    int
	gotCode     string
}

func (s *stubRedirectRepository) Save(context.Context, string, string) error {
	return nil
}

func (s *stubRedirectRepository) GetOriginalURL(_ context.Context, code string) (string, error) {
	s.getCalls++
	s.gotCode = code
	return s.originalURL, s.getErr
}

type stubClickPublisher struct {
	calls     int
	code      string
	userAgent string
}

func (p *stubClickPublisher) PublishClick(_ context.Context, code, userAgent string) error {
	p.calls++
	p.code = code
	p.userAgent = userAgent
	return nil
}

func newRedirectTestApp(repo *stubRedirectRepository, publisher shortener.ClickPublisher) *app {
	return &app{service: shortener.NewService(repo, publisher)}
}

func decodeRedirectError(t *testing.T, resp events.APIGatewayV2HTTPResponse) string {
	t.Helper()
	var payload map[string]string
	if err := json.Unmarshal([]byte(resp.Body), &payload); err != nil {
		t.Fatalf("failed to decode response body %q: %v", resp.Body, err)
	}
	return payload["error"]
}

func TestRedirectHandler(t *testing.T) {
	ctx := context.Background()

	t.Run("redirects and publishes click with user agent", func(t *testing.T) {
		repo := &stubRedirectRepository{originalURL: "https://example.com/landing"}
		publisher := &stubClickPublisher{}
		a := newRedirectTestApp(repo, publisher)
		req := events.APIGatewayV2HTTPRequest{
			PathParameters: map[string]string{"code": "  abc123  "},
			Headers:        map[string]string{"user-agent": "Mozilla/5.0"},
		}

		resp, err := a.handler(ctx, req)
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if resp.StatusCode != http.StatusFound {
			t.Errorf("expected status %d, got %d", http.StatusFound, resp.StatusCode)
		}
		if resp.Headers["Location"] != "https://example.com/landing" {
			t.Errorf("expected Location %q, got %q", "https://example.com/landing", resp.Headers["Location"])
		}
		if repo.gotCode != "abc123" {
			t.Errorf("expected trimmed code %q, got %q", "abc123", repo.gotCode)
		}
		if publisher.calls != 1 {
			t.Errorf("expected 1 publish call, got %d", publisher.calls)
		}
		if publisher.code != "abc123" {
			t.Errorf("expected published code %q, got %q", "abc123", publisher.code)
		}
		if publisher.userAgent != "Mozilla/5.0" {
			t.Errorf("expected user agent %q, got %q", "Mozilla/5.0", publisher.userAgent)
		}
	})

	t.Run("returns bad request when code is missing", func(t *testing.T) {
		repo := &stubRedirectRepository{}
		a := newRedirectTestApp(repo, nil)

		resp, err := a.handler(ctx, events.APIGatewayV2HTTPRequest{})
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if resp.StatusCode != http.StatusBadRequest {
			t.Errorf("expected status %d, got %d", http.StatusBadRequest, resp.StatusCode)
		}
		if got := decodeRedirectError(t, resp); got != "missing short code" {
			t.Errorf("expected error %q, got %q", "missing short code", got)
		}
		if repo.getCalls != 0 {
			t.Errorf("expected no repository calls, got %d", repo.getCalls)
		}
	})

	t.Run("returns not found when code does not exist", func(t *testing.T) {
		repo := &stubRedirectRepository{getErr: shortener.ErrNotFound}
		a := newRedirectTestApp(repo, nil)
		req := events.APIGatewayV2HTTPRequest{
			PathParameters: map[string]string{"code": "missing"},
		}

		resp, err := a.handler(ctx, req)
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if resp.StatusCode != http.StatusNotFound {
			t.Errorf("expected status %d, got %d", http.StatusNotFound, resp.StatusCode)
		}
		if got := decodeRedirectError(t, resp); got != "short link not found" {
			t.Errorf("expected error %q, got %q", "short link not found", got)
		}
		if repo.getCalls != 1 {
			t.Errorf("expected 1 repository call, got %d", repo.getCalls)
		}
	})

	t.Run("returns internal server error on repository failure", func(t *testing.T) {
		repo := &stubRedirectRepository{getErr: errors.New("dynamo down")}
		a := newRedirectTestApp(repo, nil)
		req := events.APIGatewayV2HTTPRequest{
			PathParameters: map[string]string{"code": "abc123"},
		}

		resp, err := a.handler(ctx, req)
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if resp.StatusCode != http.StatusInternalServerError {
			t.Errorf("expected status %d, got %d", http.StatusInternalServerError, resp.StatusCode)
		}
		if got := decodeRedirectError(t, resp); got != "internal server error" {
			t.Errorf("expected error %q, got %q", "internal server error", got)
		}
		if repo.getCalls != 1 {
			t.Errorf("expected 1 repository call, got %d", repo.getCalls)
		}
	})

	t.Run("returns internal server error for wrapped repository failure", func(t *testing.T) {
		repo := &stubRedirectRepository{getErr: fmt.Errorf("repository: %w", errors.New("boom"))}
		a := newRedirectTestApp(repo, nil)
		req := events.APIGatewayV2HTTPRequest{
			PathParameters: map[string]string{"code": "abc123"},
		}

		resp, err := a.handler(ctx, req)
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if resp.StatusCode != http.StatusInternalServerError {
			t.Errorf("expected status %d, got %d", http.StatusInternalServerError, resp.StatusCode)
		}
	})
}
