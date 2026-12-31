package storage

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/Elanoej/elanodev/apps/shortener/internal/shortener"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb/types"
)

type DynamoRepository struct {
	client    *dynamodb.Client
	tableName string
}

func NewDynamoRepository(client *dynamodb.Client, tableName string) *DynamoRepository {
	return &DynamoRepository{
		client:    client,
		tableName: tableName,
	}
}

func (r *DynamoRepository) Save(ctx context.Context, code, originalURL string) error {
	_, err := r.client.PutItem(ctx, &dynamodb.PutItemInput{
		TableName: aws.String(r.tableName),
		Item: map[string]types.AttributeValue{
			"code":         &types.AttributeValueMemberS{Value: code},
			"original_url": &types.AttributeValueMemberS{Value: originalURL},
			"created_at":   &types.AttributeValueMemberS{Value: time.Now().UTC().Format(time.RFC3339)},
		},
		ConditionExpression: aws.String("attribute_not_exists(code)"),
	})
	if err != nil {
		var condErr *types.ConditionalCheckFailedException
		if errors.As(err, &condErr) {
			return shortener.ErrCodeAlreadyExists
		}
		return fmt.Errorf("dynamodb put item: %w", err)
	}

	return nil
}

func (r *DynamoRepository) GetOriginalURL(ctx context.Context, code string) (string, error) {
	out, err := r.client.GetItem(ctx, &dynamodb.GetItemInput{
		TableName: aws.String(r.tableName),
		Key: map[string]types.AttributeValue{
			"code": &types.AttributeValueMemberS{Value: code},
		},
		ProjectionExpression: aws.String("original_url"),
	})
	if err != nil {
		return "", fmt.Errorf("dynamodb get item: %w", err)
	}
	if out.Item == nil {
		return "", shortener.ErrNotFound
	}

	attr, ok := out.Item["original_url"].(*types.AttributeValueMemberS)
	if !ok {
		return "", fmt.Errorf("invalid original_url attribute type for code %q", code)
	}

	return attr.Value, nil
}
