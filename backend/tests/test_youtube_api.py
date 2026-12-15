from fastapi.testclient import TestClient

from youtube_insight import api


def test_youtube_status_does_not_expose_key(monkeypatch):
    monkeypatch.setenv("YOUTUBE_API_KEY", "secret-test-value")
    response = TestClient(api.app).get("/youtube/status")
    assert response.status_code == 200
    assert response.json() == {"configured": True}
    assert "secret-test-value" not in response.text


def test_youtube_search_uses_public_search_service(monkeypatch):
    async def fake_search(query, max_results, region_code):
        assert query == "python tutorials"
        assert max_results == 5
        assert region_code == "US"
        return [{"video_id": "abc123", "title": "Python tutorial"}]

    monkeypatch.setattr(api, "search_videos", fake_search)
    response = TestClient(api.app).post(
        "/youtube/search",
        json={"query": "python tutorials", "max_results": 5, "region_code": "US"},
    )
    assert response.status_code == 200
    assert response.json()["count"] == 1
    assert response.json()["videos"][0]["video_id"] == "abc123"


def test_youtube_analyze_passes_live_comments_through_existing_vader_pipeline(monkeypatch):
    async def fake_comments(video_id, max_comments):
        assert video_id == "abc123"
        assert max_comments == 2
        return {
            "video": {"video_id": video_id, "title": "Real video", "url": "https://youtube.com/watch?v=abc123"},
            "comments": [
                {"comment": "Great tutorial", "author": "A", "published_at": "2026-01-01T00:00:00Z", "like_count": 2},
                {"comment": "Terrible explanation", "author": "B", "published_at": "2026-01-02T00:00:00Z", "like_count": 0},
            ],
            "comments_retrieved": 2,
        }

    monkeypatch.setattr(api, "fetch_video_comments", fake_comments)
    response = TestClient(api.app).post(
        "/youtube/analyze", json={"video_id": "abc123", "max_comments": 2}
    )
    assert response.status_code == 200
    body = response.json()
    assert body["summary"]["total_comments"] == 2
    assert body["source"] == "YouTube Data API v3"
    assert body["results"][0]["author"] == "A"


def test_youtube_search_validates_query_before_calling_service():
    response = TestClient(api.app).post("/youtube/search", json={"query": "x"})
    assert response.status_code == 422
