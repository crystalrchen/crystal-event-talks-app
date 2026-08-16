"""
feed_parser.py - BigQuery Release Notes RSS/Atom Parser
Fetches, parses, categorizes, and formats release notes from Google Cloud BigQuery.
"""

import re
import ssl
import time
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime
from bs4 import BeautifulSoup

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
ATOM_NS = {"atom": "http://www.w3.org/2005/Atom"}


def fetch_raw_feed(url=FEED_URL, timeout=12):
    """Fetches the raw XML feed string with SSL fallback and browser headers."""
    headers = {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept": "application/atom+xml, application/xml, text/xml, */*",
    }
    req = urllib.request.Request(url, headers=headers)
    
    try:
        # Try standard SSL context
        with urllib.request.urlopen(req, timeout=timeout) as response:
            return response.read().decode("utf-8")
    except Exception:
        # Fallback to unverified SSL context if system certificates are outdated
        ctx = ssl._create_unverified_context()
        with urllib.request.urlopen(req, context=ctx, timeout=timeout) as response:
            return response.read().decode("utf-8")


def sanitize_and_enhance_html(html_str):
    """Clean HTML and ensure all links open in a new tab with noopener."""
    if not html_str:
        return ""
    soup = BeautifulSoup(html_str, "html.parser")
    for a in soup.find_all("a"):
        a["target"] = "_blank"
        a["rel"] = "noopener noreferrer"
    return str(soup)


def extract_headline(text, max_length=95):
    """Extracts a short, readable title/headline from the first sentence or text fragment."""
    clean_text = " ".join(text.split())
    if not clean_text:
        return "BigQuery Update"
    
    # Split by first period followed by space or end
    sentences = re.split(r'(?<=[.!?])\s+', clean_text)
    first_sentence = sentences[0].strip() if sentences else clean_text
    
    if len(first_sentence) <= max_length:
        return first_sentence.rstrip(".")
    
    # If the first sentence is long, truncate cleanly at word boundary
    truncated = clean_text[:max_length].rsplit(" ", 1)[0]
    return f"{truncated}..."


def generate_tweet_draft(category, headline, summary_text, doc_url, date_str):
    """Generates an engaging, character-budgeted tweet text."""
    emoji_map = {
        "Feature": "✨",
        "Announcement": "📢",
        "Change": "🔄",
        "Security": "🔒",
        "Issue": "⚠️",
        "General": "⚡",
    }
    emoji = emoji_map.get(category, "🚀")
    
    # Base tweet template:
    # 🚀 BigQuery Update ([Date]): [Headline]
    #
    # [Brief snippet]
    # 🔗 [Doc URL]
    # #BigQuery #GoogleCloud #DataEngineering
    
    prefix = f"{emoji} BigQuery {category} ({date_str}): {headline}\n\n"
    hashtags = "\n\n#BigQuery #GoogleCloud #Data"
    url_text = f"\n🔗 {doc_url}" if doc_url else ""
    
    # Calculate available budget for summary text (standard 280 chars total)
    fixed_len = len(prefix) + len(hashtags) + len(url_text)
    avail = 280 - fixed_len
    
    if avail > 40 and summary_text:
        # Take snippet that fits
        clean_summary = " ".join(summary_text.split())
        # Strip duplicated headline if present
        if clean_summary.startswith(headline):
            clean_summary = clean_summary[len(headline):].strip(" -.:,")
        
        if len(clean_summary) > avail:
            snippet = clean_summary[:avail - 3].rsplit(" ", 1)[0] + "..."
        else:
            snippet = clean_summary
        
        if snippet:
            return f"{prefix}{snippet}{url_text}{hashtags}"
            
    return f"{prefix.strip()}{url_text}{hashtags}"


def parse_release_feed(xml_content):
    """Parses Atom XML string into structured release notes with sub-items."""
    root = ET.fromstring(xml_content)
    
    feed_title_el = root.find("atom:title", ATOM_NS)
    feed_title = feed_title_el.text if feed_title_el is not None else "BigQuery Release Notes"
    
    feed_updated_el = root.find("atom:updated", ATOM_NS)
    feed_updated = feed_updated_el.text if feed_updated_el is not None else ""
    
    entries = []
    category_counts = {
        "All": 0,
        "Feature": 0,
        "Announcement": 0,
        "Change": 0,
        "Security": 0,
        "Issue": 0,
        "General": 0,
    }
    
    raw_entries = root.findall("atom:entry", ATOM_NS)
    
    for entry_idx, entry in enumerate(raw_entries):
        title_el = entry.find("atom:title", ATOM_NS)
        date_title = title_el.text.strip() if title_el is not None and title_el.text else "Release Update"
        
        updated_el = entry.find("atom:updated", ATOM_NS)
        iso_updated = updated_el.text.strip() if updated_el is not None and updated_el.text else ""
        
        link_el = entry.find("atom:link", ATOM_NS)
        entry_link = link_el.attrib.get("href", "") if link_el is not None else ""
        
        content_el = entry.find("atom:content", ATOM_NS)
        content_raw = content_el.text or "" if content_el is not None else ""
        
        # Parse HTML inside entry content
        soup = BeautifulSoup(content_raw, "html.parser")
        
        # Group items by <h3> tags
        items_data = []
        current_category = "General"
        current_elements = []
        
        for child in soup.children:
            if child.name == "h3":
                if current_elements:
                    items_data.append((current_category, "".join(str(c) for c in current_elements)))
                    current_elements = []
                current_category = child.get_text().strip() or "General"
            else:
                if str(child).strip():
                    current_elements.append(child)
        if current_elements or not items_data:
            items_data.append((current_category, "".join(str(c) for c in current_elements)))
            
        parsed_sub_items = []
        for item_idx, (cat, html_snippet) in enumerate(items_data):
            # Normalize category
            norm_cat = cat.capitalize() if cat else "General"
            if norm_cat not in category_counts:
                norm_cat = "General"
            category_counts[norm_cat] = category_counts.get(norm_cat, 0) + 1
            category_counts["All"] += 1
            
            sub_soup = BeautifulSoup(html_snippet, "html.parser")
            plain_text = sub_soup.get_text(separator=" ", strip=True)
            
            # Find primary documentation link inside this sub-item
            primary_link = entry_link
            links = []
            for a in sub_soup.find_all("a"):
                href = a.get("href")
                if href and href.startswith("http"):
                    links.append({"text": a.get_text(strip=True), "url": href})
            if links:
                primary_link = links[0]["url"]
                
            headline = extract_headline(plain_text)
            enhanced_html = sanitize_and_enhance_html(html_snippet)
            tweet_text = generate_tweet_draft(
                category=norm_cat,
                headline=headline,
                summary_text=plain_text,
                doc_url=primary_link or entry_link,
                date_str=date_title,
            )
            
            item_id = f"item-{entry_idx}-{item_idx}"
            parsed_sub_items.append({
                "id": item_id,
                "category": norm_cat,
                "headline": headline,
                "html": enhanced_html,
                "text": plain_text,
                "primary_link": primary_link,
                "doc_link": entry_link,
                "links": links,
                "tweet_text": tweet_text,
                "date_title": date_title,
                "iso_date": iso_updated,
            })
            
        entries.append({
            "id": f"entry-{entry_idx}",
            "title": date_title,
            "updated": iso_updated,
            "link": entry_link,
            "sub_items": parsed_sub_items,
            "total_items": len(parsed_sub_items),
        })
        
    return {
        "title": feed_title,
        "updated": feed_updated,
        "fetched_at": datetime.now().isoformat(),
        "total_entries": len(entries),
        "total_updates": category_counts["All"],
        "category_counts": category_counts,
        "entries": entries,
    }


class FeedCache:
    """In-memory cache for the feed data with TTL support."""
    def __init__(self, ttl_seconds=300):
        self.ttl_seconds = ttl_seconds
        self._cached_data = None
        self._last_fetched = 0
        
    def get(self, force_refresh=False):
        now = time.time()
        if not force_refresh and self._cached_data and (now - self._last_fetched < self.ttl_seconds):
            return self._cached_data, False  # Cached
        
        xml_content = fetch_raw_feed()
        parsed_data = parse_release_feed(xml_content)
        self._cached_data = parsed_data
        self._last_fetched = now
        return self._cached_data, True  # Freshly fetched
