"""Read-only YouTube Data API v3 integration for public video discovery and comments."""
from __future__ import annotations

import os
from typing import Any

import httpx

API_ROOT = "https://www.googleapis.com/youtube/v3"
TIMEOUT = httpx.Timeout(20.0, connect=5.0)


class YouTubeApiError(RuntimeError):
    """Safe, user-facing YouTube API failure."""


def _api_key() -> str:
    key = os.getenv("YOUTUBE_API_KEY", "").strip()
    if not key:
        raise YouTubeApiError(
            "YouTube integration is not configured. Add YOUTUBE_API_KEY to the server environment."
        )
    return key


def _raise_api_error(response: httpx.Response) -> None:
    if response.is_success:
        return
    try:
        payload = response.json()
        error = payload.get("error", {})
        reason = next(
            (item.get("reason") for item in error.get("errors", []) if item.get("reason")),
            "",
        )
        message = error.get("message", "YouTube API request failed.")
    except (ValueError, AttributeError):
        reason, message = "", "YouTube API request failed."

    if reason in {"commentsDisabled", "videoNotFound", "forbidden"}:
        raise YouTubeApiError(
            "Comments are disabled or unavailable for this video. Try another public video."
        )
    if response.status_code == 403 and ("quota" in str(message).lower() or reason == "quotaExceeded"):
        raise YouTubeApiError("YouTube API quota exceeded. Try again after your daily quota resets.")
    if response.status_code == 400:
        raise YouTubeApiError("YouTube rejected the request. Check the video ID and API configuration.")
    if response.status_code == 403:
        raise YouTubeApiError("YouTube denied this request. Check that the Data API is enabled and the key is unrestricted only as intended.")
    if response.status_code == 404:
        raise YouTubeApiError("The requested YouTube resource was not found.")
    raise YouTubeApiError(f"YouTube API request failed ({response.status_code}).")


async def search_videos(query: str, max_results: int = 10, region_code: str | None = None) -> list[dict[str, Any]]:
    query = query.strip()
    if len(query) < 2:
        raise ValueError("Enter at least two characters to search YouTube.")
    if len(query) > 100:
        raise ValueError("Search query must be 100 characters or fewer.")
    if not 1 <= max_results <= 25:
        raise ValueError("max_results must be between 1 and 25.")

    params: dict[str, Any] = {
        "key": _api_key(), "part": "snippet", "type": "video",
        "q": query, "maxResults": max_results, "safeSearch": "moderate",
        "order": "relevance",
    }
    if region_code:
        if len(region_code) != 2 or not region_code.isalpha():
            raise ValueError("region_code must be a two-letter country code.")
        params["regionCode"] = region_code.upper()

    async with httpx.AsyncClient(timeout=TIMEOUT) as client:
        response = await client.get(f"{API_ROOT}/search", params=params)
    _raise_api_error(response)
    payload = response.json()
    return [
        {
            "video_id": item.get("id", {}).get("videoId", ""),
            "title": item.get("snippet", {}).get("title", ""),
            "description": item.get("snippet", {}).get("description", ""),
            "channel_title": item.get("snippet", {}).get("channelTitle", ""),
            "channel_id": item.get("snippet", {}).get("channelId", ""),
            "published_at": item.get("snippet", {}).get("publishedAt", ""),
            "thumbnail": (
                item.get("snippet", {}).get("thumbnails", {}).get("medium", {}).get("url")
                or item.get("snippet", {}).get("thumbnails", {}).get("default", {}).get("url")
            ),
            "url": f"https://www.youtube.com/watch?v={item.get('id', {}).get('videoId', '')}",
        }
        for item in payload.get("items", [])
        if item.get("id", {}).get("videoId")
    ]


async def fetch_video_comments(video_id: str, max_comments: int = 100) -> dict[str, Any]:
    video_id = video_id.strip()
    if not video_id or len(video_id) > 100:
        raise ValueError("A valid YouTube video ID is required.")
    if not 1 <= max_comments <= 100:
        raise ValueError("max_comments must be between 1 and 100.")

    key = _api_key()
    async with httpx.AsyncClient(timeout=TIMEOUT) as client:
        video_response = await client.get(
            f"{API_ROOT}/videos",
            params={"key": key, "part": "snippet,statistics,contentDetails", "id": video_id},
        )
        _raise_api_error(video_response)
        videos = video_response.json().get("items", [])
        if not videos:
            raise YouTubeApiError("The video was not found or is not publicly accessible.")
        video = videos[0]
        snippet = video.get("snippet", {})
        statistics = video.get("statistics", {})

        comments_response = await client.get(
            f"{API_ROOT}/commentThreads",
            params={
                "key": key, "part": "snippet", "videoId": video_id,
                "maxResults": max_comments, "textFormat": "plainText", "order": "relevance",
            },
        )
        _raise_api_error(comments_response)

    comments = []
    for item in comments_response.json().get("items", []):
        thread = item.get("snippet", {}).get("topLevelComment", {}).get("snippet", {})
        text = thread.get("textDisplay", "").strip()
        if text:
            comments.append({
                "comment": text,
                "author": thread.get("authorDisplayName", ""),
                "published_at": thread.get("publishedAt", ""),
                "like_count": thread.get("likeCount", 0),
            })

    return {
        "video": {
            "video_id": video_id,
            "title": snippet.get("title", ""),
            "description": snippet.get("description", ""),
            "channel_title": snippet.get("channelTitle", ""),
            "channel_id": snippet.get("channelId", ""),
            "published_at": snippet.get("publishedAt", ""),
            "thumbnail": snippet.get("thumbnails", {}).get("medium", {}).get("url"),
            "url": f"https://www.youtube.com/watch?v={video_id}",
            "view_count": int(statistics.get("viewCount", 0)),
            "like_count": int(statistics.get("likeCount", 0)),
            "comment_count": int(statistics.get("commentCount", 0)),
        },
        "comments": comments,
        "comments_retrieved": len(comments),
    }
