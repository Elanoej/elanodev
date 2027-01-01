package shortener

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"testing"
)

type fakeRepository struct {
	saveFn func(ctx context.Context, code, originalURL string) error
	getFn  func(ctx context.Context, code string) (string, error)
}

func (f *fakeRepository) Save(ctx context.Context, code, originalURL string) error {
	if f.saveFn != nil {
		return f.saveFn(ctx, code, originalURL)
	}
	return nil
}

func (f *fakeRepository) GetOriginalURL(ctx context.Context, code string) (string, error) {
	if f.getFn != nil {
		return f.getFn(ctx, code)
	}
	return "", ErrNotFound
}

type fakePublisher struct {
	calls     int
	code      string
	userAgent string
	err       error
}

func (p *fakePublisher) PublishClick(ctx context.Context, code, userAgent string) error {
	p.calls++
	p.code = code
	p.userAgent = userAgent
	return p.err
}

func TestServiceCreate(t *testing.T) {
	ctx := context.Background()

	t.Run("creates random code and trims URL", func(t *testing.T) {
		var savedCode, savedURL string
		repo := &fakeRepository{
			saveFn: func(ctx context.Context, code, originalURL string) error {
				savedCode = code
				savedURL = originalURL
				return nil
			},
		}

		service := NewService(repo, nil)

		code, err := service.Create(ctx, "  https://example.com/path   ", "")
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if len(code) != defaultCodeLen {
			t.Fatalf("expected code length %d, got %d", defaultCodeLen, len(code))
		}
		if code != savedCode {
			t.Errorf("expected saved code %q, got %q", code, savedCode)
		}
		if savedURL != "https://example.com/path" {
			t.Errorf("expected trimmed URL, got %q", savedURL)
		}
	})

	t.Run("rejects invalid URLs", func(t *testing.T) {
		invalidURLs := []string{
			"",
			"example.com",
			"ftp://example.com",
			"javascript:alert(1)",
			"https://",
		}

		for _, rawURL := range invalidURLs {
			name := rawURL
			if name == "" {
				name = "empty"
			}
			t.Run(name, func(t *testing.T) {
				repo := &fakeRepository{
					saveFn: func(ctx context.Context, code, originalURL string) error {
						t.Fatalf("repository should not be called for invalid URL %q", rawURL)
						return nil
					},
				}
				service := NewService(repo, nil)

				_, err := service.Create(ctx, rawURL, "")
				if !errors.Is(err, ErrInvalidURL) {
					t.Errorf("expected ErrInvalidURL, got %v", err)
				}
			})
		}
	})

	t.Run("uses valid custom code", func(t *testing.T) {
		var savedCode, savedURL string
		repo := &fakeRepository{
			saveFn: func(ctx context.Context, code, originalURL string) error {
				savedCode = code
				savedURL = originalURL
				return nil
			},
		}
		service := NewService(repo, nil)

		code, err := service.Create(ctx, "https://example.com", "my-code")
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if code != "my-code" {
			t.Errorf("expected code %q, got %q", "my-code", code)
		}
		if savedCode != "my-code" {
			t.Errorf("expected saved code %q, got %q", "my-code", savedCode)
		}
		if savedURL != "https://example.com" {
			t.Errorf("expected saved URL %q, got %q", "https://example.com", savedURL)
		}
	})

	t.Run("trims custom code", func(t *testing.T) {
		repo := &fakeRepository{}
		service := NewService(repo, nil)

		code, err := service.Create(ctx, "https://example.com", "  mycode  ")
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if code != "mycode" {
			t.Errorf("expected code %q, got %q", "mycode", code)
		}
	})

	t.Run("rejects invalid custom codes", func(t *testing.T) {
		invalidCodes := []string{
			"ab",
			"with space",
			"code/123",
			strings.Repeat("a", 33),
		}

		for _, customCode := range invalidCodes {
			t.Run(customCode, func(t *testing.T) {
				repo := &fakeRepository{
					saveFn: func(ctx context.Context, code, originalURL string) error {
						t.Fatalf("repository should not be called for invalid code %q", customCode)
						return nil
					},
				}
				service := NewService(repo, nil)

				_, err := service.Create(ctx, "https://example.com", customCode)
				if !errors.Is(err, ErrInvalidCode) {
					t.Errorf("expected ErrInvalidCode, got %v", err)
				}
			})
		}
	})

	t.Run("returns conflict for existing code", func(t *testing.T) {
		repo := &fakeRepository{
			saveFn: func(ctx context.Context, code, originalURL string) error {
				return ErrCodeAlreadyExists
			},
		}
		service := NewService(repo, nil)

		_, err := service.Create(ctx, "https://example.com", "taken")
		if !errors.Is(err, ErrCodeAlreadyExists) {
			t.Errorf("expected ErrCodeAlreadyExists, got %v", err)
		}
	})

	t.Run("retries on random code collision", func(t *testing.T) {
		calls := 0
		repo := &fakeRepository{
			saveFn: func(ctx context.Context, code, originalURL string) error {
				calls++
				if calls < maxRetries {
					return ErrCodeAlreadyExists
				}
				return nil
			},
		}
		service := NewService(repo, nil)

		code, err := service.Create(ctx, "https://example.com", "")
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if code == "" {
			t.Error("expected a generated code")
		}
		if calls != maxRetries {
			t.Errorf("expected %d save attempts, got %d", maxRetries, calls)
		}
	})

	t.Run("fails after max retries", func(t *testing.T) {
		calls := 0
		repo := &fakeRepository{
			saveFn: func(ctx context.Context, code, originalURL string) error {
				calls++
				return ErrCodeAlreadyExists
			},
		}
		service := NewService(repo, nil)

		_, err := service.Create(ctx, "https://example.com", "")
		if err == nil {
			t.Fatalf("expected an error after max retries")
		}

		if calls != maxRetries {
			t.Errorf("expected %d save attempts, got %d", maxRetries, calls)
		}
	})

	t.Run("propagates unexpected repository error", func(t *testing.T) {
		repoErr := errors.New("dynamo down")
		calls := 0
		repo := &fakeRepository{
			saveFn: func(ctx context.Context, code, originalURL string) error {
				calls++
				return repoErr
			},
		}
		service := NewService(repo, nil)

		_, err := service.Create(ctx, "https://example.com", "")
		if !errors.Is(err, repoErr) {
			t.Errorf("expected error %v, got %v", repoErr, err)
		}
		if calls != 1 {
			t.Errorf("expected 1 save attempt, got %d", calls)
		}
	})
}
func TestServiceResolve(t *testing.T) {
	ctx := context.Background()

	t.Run("returns original URL and trims code", func(t *testing.T) {
		var receivedCode string
		repo := &fakeRepository{
			getFn: func(ctx context.Context, code string) (string, error) {
				receivedCode = code
				return "https://example.com/path", nil
			},
		}
		svc := NewService(repo, nil)

		originalURL, err := svc.Resolve(ctx, "  abc123  ", "Go-Test")
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if originalURL != "https://example.com/path" {
			t.Errorf("expected URL %q, got %q", "https://example.com/path", originalURL)
		}
		if receivedCode != "abc123" {
			t.Errorf("expected trimmed code %q, got %q", "abc123", receivedCode)
		}
	})

	t.Run("returns ErrNotFound for empty code", func(t *testing.T) {
		called := false
		repo := &fakeRepository{
			getFn: func(ctx context.Context, code string) (string, error) {
				called = true
				return "", nil
			},
		}
		svc := NewService(repo, nil)

		_, err := svc.Resolve(ctx, "   ", "")
		if !errors.Is(err, ErrNotFound) {
			t.Errorf("expected ErrNotFound, got %v", err)
		}
		if called {
			t.Error("repository should not be called for empty code")
		}
	})

	t.Run("propagates repository not found", func(t *testing.T) {
		repo := &fakeRepository{
			getFn: func(ctx context.Context, code string) (string, error) {
				return "", ErrNotFound
			},
		}
		svc := NewService(repo, nil)

		_, err := svc.Resolve(ctx, "missing", "")
		if !errors.Is(err, ErrNotFound) {
			t.Errorf("expected ErrNotFound, got %v", err)
		}
	})

	t.Run("propagates unexpected repository error", func(t *testing.T) {
		boom := errors.New("boom")
		repo := &fakeRepository{
			getFn: func(ctx context.Context, code string) (string, error) {
				return "", fmt.Errorf("repository: %w", boom)
			},
		}
		svc := NewService(repo, nil)

		_, err := svc.Resolve(ctx, "abc123", "")
		if !errors.Is(err, boom) {
			t.Errorf("expected wrapped error %v, got %v", boom, err)
		}
	})

	t.Run("publishes click with user agent", func(t *testing.T) {
		repo := &fakeRepository{
			getFn: func(ctx context.Context, code string) (string, error) {
				return "https://example.com", nil
			},
		}
		publisher := &fakePublisher{}
		svc := NewService(repo, publisher)

		originalURL, err := svc.Resolve(ctx, "abc123", "Mozilla/5.0")
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if originalURL != "https://example.com" {
			t.Errorf("expected URL %q, got %q", "https://example.com", originalURL)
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

	t.Run("ignores publisher failure", func(t *testing.T) {
		repo := &fakeRepository{
			getFn: func(ctx context.Context, code string) (string, error) {
				return "https://example.com", nil
			},
		}
		publisher := &fakePublisher{err: errors.New("publish failed")}
		svc := NewService(repo, publisher)

		originalURL, err := svc.Resolve(ctx, "abc123", "")
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if originalURL != "https://example.com" {
			t.Errorf("expected URL %q, got %q", "https://example.com", originalURL)
		}
		if publisher.calls != 1 {
			t.Errorf("expected 1 publish call, got %d", publisher.calls)
		}
	})

	t.Run("does not publish when repository fails", func(t *testing.T) {
		repo := &fakeRepository{
			getFn: func(ctx context.Context, code string) (string, error) {
				return "", ErrNotFound
			},
		}
		publisher := &fakePublisher{}
		svc := NewService(repo, publisher)

		_, err := svc.Resolve(ctx, "missing", "")
		if !errors.Is(err, ErrNotFound) {
			t.Errorf("expected ErrNotFound, got %v", err)
		}
		if publisher.calls != 0 {
			t.Errorf("expected no publish calls, got %d", publisher.calls)
		}
	})
}

func TestGenerateCode(t *testing.T) {
	code, err := generateCode(32)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if len(code) != 32 {
		t.Fatalf("expected length 32, got %d", len(code))
	}
	for _, char := range code {
		if !strings.ContainsRune(alphabet, char) {
			t.Errorf("character %q is not in alphabet", char)
		}
	}
}
