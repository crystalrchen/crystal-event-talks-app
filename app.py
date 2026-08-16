"""
app.py - Flask Web Application for BigQuery Release Notes Explorer & Tweet Composer
"""

import logging
from flask import Flask, render_template, jsonify, request
from feed_parser import FeedCache, generate_tweet_draft

# Setup logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

app = Flask(__name__)
feed_cache = FeedCache(ttl_seconds=300)


@app.route("/")
def index():
    """Renders the main dashboard shell."""
    return render_template("index.html")


@app.route("/api/feed")
def get_feed():
    """API endpoint to get parsed BigQuery release notes.
    Query param `refresh=1` forces an immediate fetch bypassing cache.
    """
    force_refresh = request.args.get("refresh", "0") in ("1", "true", "True")
    try:
        data, is_fresh = feed_cache.get(force_refresh=force_refresh)
        return jsonify({
            "status": "success",
            "is_fresh": is_fresh,
            "data": data,
        })
    except Exception as exc:
        logger.error(f"Error fetching feed: {exc}", exc_info=True)
        return jsonify({
            "status": "error",
            "message": f"Failed to retrieve BigQuery release notes: {str(exc)}",
        }), 502


@app.route("/api/generate-tweet", methods=["POST"])
def custom_tweet():
    """Helper endpoint to generate tailored tweet drafts."""
    payload = request.get_json(silent=True) or {}
    category = payload.get("category", "Feature")
    headline = payload.get("headline", "BigQuery Update")
    summary = payload.get("summary", "")
    url = payload.get("url", "https://cloud.google.com/bigquery/docs/release-notes")
    date_str = payload.get("date", "")
    
    draft = generate_tweet_draft(
        category=category,
        headline=headline,
        summary_text=summary,
        doc_url=url,
        date_str=date_str,
    )
    return jsonify({"status": "success", "tweet": draft, "length": len(draft)})


@app.route("/api/health")
def health():
    """Health check endpoint."""
    return jsonify({"status": "healthy"})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5001, debug=True)
