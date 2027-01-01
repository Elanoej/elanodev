package httpx

import (
	"encoding/json"
	"net/http"
	"testing"
)

func TestJSONResponse(t *testing.T) {
	resp := JSONResponse(http.StatusCreated, map[string]string{"code": "abc123"})

	if resp.StatusCode != http.StatusCreated {
		t.Errorf("expected status %d, got %d", http.StatusCreated, resp.StatusCode)
	}
	if resp.Headers["Content-Type"] != "application/json" {
		t.Errorf("expected Content-Type application/json, got %q", resp.Headers["Content-Type"])
	}

	var body map[string]string
	if err := json.Unmarshal([]byte(resp.Body), &body); err != nil {
		t.Fatalf("failed to decode response body %q: %v", resp.Body, err)
	}
	if body["code"] != "abc123" {
		t.Errorf("expected code %q, got %q", "abc123", body["code"])
	}
}
