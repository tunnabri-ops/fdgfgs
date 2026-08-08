"""
Faphouse Player - Responsive Web Video Player (Guest-only)
Extracts M3U8 stream URL from Faphouse video pages and plays them
in a custom responsive player (Mobile + PC). No login required.
"""

import os
import re
import gzip
import zlib
import logging
from functools import lru_cache

import requests
from flask import Flask, jsonify, request, render_template

# ------------------- Setup -------------------
app = Flask(__name__)
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

BASE_URL = "https://faphouse2.com"

DEFAULT_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.5",
    "Accept-Encoding": "gzip, deflate, br",
    "Referer": BASE_URL,
    "DNT": "1",
    "Connection": "keep-alive",
    "Upgrade-Insecure-Requests": "1",
}


# ------------------- Helpers -------------------
def decode_response(response):
    """Decode gzip / deflate / brotli encoded responses."""
    encoding = response.headers.get("Content-Encoding", "").lower()
    content = response.content

    try:
        if "gzip" in encoding:
            return gzip.decompress(content).decode("utf-8", errors="ignore")
        if "deflate" in encoding:
            try:
                return zlib.decompress(content).decode("utf-8", errors="ignore")
            except zlib.error:
                return zlib.decompress(content, -zlib.MAX_WBITS).decode("utf-8", errors="ignore")
        if "br" in encoding:
            try:
                import brotli
                return brotli.decompress(content).decode("utf-8", errors="ignore")
            except ImportError:
                logger.warning("brotli not installed; falling back to response.text")
    except Exception as e:
        logger.warning(f"Decode error: {e}")

    return response.text


def extract_m3u8(html):
    """Extract the first valid M3U8 URL from HTML content."""
    if not html:
        return None

    # Strip control characters
    html = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", html)

    patterns = [
        r'https?://[^\s"\'<>]+\.m3u8[^\s"\'<>]*',
        r'//[^\s"\'<>]+\.m3u8[^\s"\'<>]*',
        r'["\']([^"\']+\.m3u8[^"\']*)["\']',
    ]

    seen = set()
    for pat in patterns:
        for match in re.findall(pat, html, re.IGNORECASE):
            url = match if isinstance(match, str) else match[0]
            url = url.strip().replace("&amp;", "&")
            if url.startswith("//"):
                url = "https:" + url
            if url.startswith("http") and ".m3u8" in url and url not in seen:
                seen.add(url)
                return url
    return None


@lru_cache(maxsize=200)
def get_m3u8_url(video_url):
    """Fetch a video page as guest and extract the M3U8 stream URL (cached)."""
    if "#" in video_url:
        video_url = video_url.split("#")[0]

    logger.info(f"Extracting M3U8 from: {video_url[:80]}")

    try:
        res = requests.get(video_url, headers=DEFAULT_HEADERS, timeout=15)
        if res.status_code == 200:
            html = decode_response(res)
            m3u8 = extract_m3u8(html)
            if m3u8:
                logger.info("M3U8 found")
                return m3u8
        logger.warning(f"HTTP {res.status_code}")
    except Exception as e:
        logger.error(f"Fetch error: {e}")

    return None


# ------------------- Routes -------------------
@app.route("/")
def index():
    return render_template("index.html")


@app.route("/play")
def play_video():
    video_url = request.args.get("url", "").strip()
    if not video_url:
        return render_template("index.html", error="No URL provided")

    if "#" in video_url:
        video_url = video_url.split("#")[0]

    try:
        m3u8_url = get_m3u8_url(video_url)
        if m3u8_url:
            return render_template("player.html", m3u8_url=m3u8_url, video_url=video_url)
        return render_template("index.html", error="Could not find M3U8 URL. Video may be unavailable.")
    except Exception as e:
        logger.error(f"Play error: {e}")
        return render_template("index.html", error=str(e))


@app.route("/api/m3u8")
def api_m3u8():
    video_url = request.args.get("url", "").strip()
    if not video_url:
        return jsonify({"success": False, "error": "Missing 'url' parameter"}), 400
    try:
        if "#" in video_url:
            video_url = video_url.split("#")[0]
        m3u8_url = get_m3u8_url(video_url)
        if m3u8_url:
            return jsonify({"success": True, "m3u8_url": m3u8_url, "video_url": video_url})
        return jsonify({"success": False, "error": "No M3U8 URL found"}), 404
    except Exception as e:
        logger.error(f"API error: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/status")
def api_status():
    return jsonify({
        "status": "online",
        "cache_info": get_m3u8_url.cache_info()._asdict(),
    })


# ------------------- Main -------------------
if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    print("=" * 60)
    print(" Faphouse Player  (Guest Mode)")
    print(f"   PC:     http://127.0.0.1:{port}")
    print(f"   Mobile: http://<your-pc-ip>:{port}  (same Wi-Fi)")
    print("=" * 60)
    app.run(host="0.0.0.0", port=port, debug=True)
