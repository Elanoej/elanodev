package shortener

import "context"

type LinkRepository interface {
	GetOriginalURL(ctx context.Context, code string) (string, error)
}

type ClickPublisher interface {
	PublishClick(ctx context.Context, code string, userAgent string) error
}

type Service struct {
	repo      LinkRepository
	publisher ClickPublisher
}

func (s *Service) Resolve(ctx context.Context, code, userAgent string) (string, error) {
	url, err := s.repo.GetOriginalURL(ctx, code)
	if err != nil {
		return "", nil
	}

	_ = s.publisher.PublishClick(ctx, code, userAgent)
	return url, nil
}
