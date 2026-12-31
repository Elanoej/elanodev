package shortener

import (
	"context"
	"crypto/rand"
	"errors"
	"math/big"
	"net/url"
	"regexp"
	"strings"
)

var (
	ErrInvalidURL        = errors.New("invalid URL: must be a valid http or https URL")
	ErrInvalidCode       = errors.New("invalid custom code: use 3-32 alphanumeric characters, '-' or '_'")
	ErrCodeAlreadyExists = errors.New("short code already exists")
	ErrNotFound          = errors.New("short code not found")
)

const (
	alphabet       = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
	defaultCodeLen = 6
	maxRetries     = 3
)

var validCodeRegex = regexp.MustCompile(`^[a-zA-Z0-9_-]{3,32}$`)

type LinkRepository interface {
	Save(ctx context.Context, code, originalURL string) error
	GetOriginalURL(ctx context.Context, code string) (string, error)
}

type ClickPublisher interface {
	PublishClick(ctx context.Context, code string, userAgent string) error
}

type Service struct {
	repo      LinkRepository
	publisher ClickPublisher
}

func NewService(repo LinkRepository, publisher ClickPublisher) *Service {
	return &Service{
		repo:      repo,
		publisher: publisher,
	}
}

func (s *Service) Create(ctx context.Context, rawURL, customCode string) (string, error) {
	cleanURL := strings.TrimSpace(rawURL)
	if !isValidURL(cleanURL) {
		return "", ErrInvalidURL
	}

	// se o usuário enviou um código personalizado (ex: "cv", "github")
	if customCode != "" {
		code := strings.TrimSpace(customCode)
		if !validCodeRegex.MatchString(code) {
			return "", ErrInvalidCode
		}
		if err := s.repo.Save(ctx, code, cleanURL); err != nil {
			return "", err
		}
		return code, nil
	}

	// Se não enviou, gera um código aleatório com retry em caso de colisão rara
	for range maxRetries {
		code, err := generateCode(defaultCodeLen)
		if err != nil {
			return "", err
		}

		err = s.repo.Save(ctx, code, cleanURL)
		if err == nil {
			return code, nil
		}
		if !errors.Is(err, ErrCodeAlreadyExists) {
			return "", err
		}

	}

	return "", errors.New("failed to generate unique short code after retries")
}

func (s *Service) Resolve(ctx context.Context, code, userAgent string) (string, error) {
	cleanCode := strings.TrimSpace(code)
	if cleanCode == "" {
		return "", ErrNotFound
	}

	originalURL, err := s.repo.GetOriginalURL(ctx, cleanCode)
	if err != nil {
		return "", err
	}

	if s.publisher != nil {
		_ = s.publisher.PublishClick(ctx, cleanCode, userAgent)
	}

	return originalURL, nil
}

func isValidURL(raw string) bool {
	u, err := url.ParseRequestURI(raw)
	if err != nil {
		return false
	}
	return (u.Scheme == "http" || u.Scheme == "https") && u.Host != ""
}

func generateCode(length int) (string, error) {
	b := make([]byte, length)
	max := big.NewInt(int64(len(alphabet)))

	for i := range b {
		n, err := rand.Int(rand.Reader, max)
		if err != nil {
			return "", err
		}
		b[i] = alphabet[n.Int64()]
	}
	return string(b), nil

}
