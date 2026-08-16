# BigQuery Release Notes Explorer & Tweet Composer

A web application built with **Python Flask** and **plain vanilla HTML, CSS, and JavaScript** that fetches the live Google Cloud BigQuery Release Notes RSS/Atom feed ([https://docs.cloud.google.com/feeds/bigquery-release-notes.xml](https://docs.cloud.google.com/feeds/bigquery-release-notes.xml)), presents them in an organized feed, and allows you to compose and tweet about any specific update directly on **𝕏 (Twitter)**.

---

## Features

- **Live RSS/Atom Feed Ingestion**:
  - Automatically fetches and parses Google Cloud BigQuery's official XML feed.
  - Automatically extracts date entries and splits them into distinct sub-items by category (`Feature`, `Announcement`, `Change`, `Security`, `Issue`).
  - In-memory caching with on-demand force refresh (`?refresh=1`).

- **Refresh Button with Animated Spinner**:
  - Click the **Refresh** button to pull fresh release notes on demand.
  - Features an animated spinning indicator and interactive state transitions while updating.

- **Select & Tweet Any Update**:
  - **Direct Tweet Button**: Every individual update has a dedicated `Tweet` action.
  - **Checkbox Selection**: Select any update card to trigger a floating selection dock with quick actions.
  - **Interactive Tweet Composer**:
    - Generates pre-formatted tweet drafts with title, concise summary, official Google Cloud doc links, and hashtags (`#BigQuery #GoogleCloud #Data`).
    - 280-character live counter with circular visual progress indicator and character limit warnings.
    - Quick formatting toggles: Toggle hashtags, toggle doc links, or switch to a punchy one-sentence summary (`⚡ Shorten`).
    - **One-Click Post to 𝕏 / Twitter**: Opens Twitter Web intent (`https://twitter.com/intent/tweet?text=...`) pre-populated with your tweet.
    - **Copy to Clipboard**: Instant copy with toast notification.

- **Instant Search & Category Filters**:
  - Real-time client-side search across all updates and titles (press `/` to focus).
  - Category filter pills with dynamic count badges (`All`, `Features`, `Announcements`, `Changes`, `Security`, `Issues`).

- **Clean Vanilla Tech Stack**:
  - **Backend**: Python 3, Flask.
  - **Frontend**: Plain Vanilla HTML5, CSS3 (custom design system, no Tailwind), Vanilla JavaScript (ES6+, no frameworks).

---

## Getting Started

### 1. Install Dependencies

```bash
pip3 install -r requirements.txt
```

### 2. Run the Application

```bash
python3 app.py
```

The application will start at **[http://localhost:5001](http://localhost:5001)**.

---

## File Structure

```
.
├── app.py                  # Flask web server & REST API endpoints
├── feed_parser.py          # BigQuery Atom/XML parser, categorizer & tweet generator
├── requirements.txt        # Project dependencies (Flask, requests, beautifulsoup4)
├── README.md               # Documentation & usage guide
├── templates/
│   └── index.html          # Semantic HTML5 frontend layout
└── static/
    ├── css/
    │   └── style.css       # Clean, modern vanilla CSS design system
    └── js/
        └── app.js          # Dynamic UI logic, search, selection & tweet composer
```

---

## API Endpoints

- `GET /`: Main web application interface.
- `GET /api/feed`: Fetches parsed BigQuery release notes. Pass `?refresh=1` to bypass cache.
- `POST /api/generate-tweet`: Generates a custom tweet draft payload.
- `GET /api/health`: Application health check.
