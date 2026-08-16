/**
 * app.js - BigQuery Release Notes Explorer & Tweet Composer
 * Plain vanilla JavaScript client application
 */

(function () {
  'use strict';

  // State
  let feedData = null;
  let activeCategory = 'All';
  let searchQuery = '';
  let selectedItemIds = new Set();
  let currentModalItem = null;
  let includeHashtags = true;
  let includeDocLink = true;
  let isShortened = false;
  let currentTheme = 'light';

  // DOM Elements
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const themeToggleLabel = document.getElementById('themeToggleLabel');

  const refreshBtn = document.getElementById('refreshBtn');
  const refreshSpinner = document.getElementById('refreshSpinner');
  const refreshBtnLabel = document.getElementById('refreshBtnLabel');
  const lastUpdatedText = document.getElementById('lastUpdatedText');

  const statTotalUpdates = document.getElementById('statTotalUpdates');
  const statFeatures = document.getElementById('statFeatures');
  const statAnnouncements = document.getElementById('statAnnouncements');
  const statChanges = document.getElementById('statChanges');
  const statLatestDate = document.getElementById('statLatestDate');

  const searchInput = document.getElementById('searchInput');
  const clearSearchBtn = document.getElementById('clearSearchBtn');
  const categoryFilters = document.getElementById('categoryFilters');

  const feedSection = document.getElementById('feedSection');
  const feedStream = document.getElementById('feedStream');
  const loadingState = document.getElementById('loadingState');
  const emptyState = document.getElementById('emptyState');
  const errorState = document.getElementById('errorState');
  const errorMessageText = document.getElementById('errorMessageText');
  const retryFetchBtn = document.getElementById('retryFetchBtn');
  const resetFiltersBtn = document.getElementById('resetFiltersBtn');

  // Selection Dock
  const selectionDock = document.getElementById('selectionDock');
  const selectedCountBadge = document.getElementById('selectedCountBadge');
  const selectedItemTitlePreview = document.getElementById('selectedItemTitlePreview');
  const clearSelectionBtn = document.getElementById('clearSelectionBtn');
  const tweetSelectedBtn = document.getElementById('tweetSelectedBtn');

  // Tweet Modal Elements
  const tweetModalBackdrop = document.getElementById('tweetModalBackdrop');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const modalCategoryBadge = document.getElementById('modalCategoryBadge');
  const modalDateBadge = document.getElementById('modalDateBadge');
  const modalHeadline = document.getElementById('modalHeadline');
  const modalSummary = document.getElementById('modalSummary');
  const tweetTextArea = document.getElementById('tweetTextArea');
  const charProgressPath = document.getElementById('charProgressPath');
  const charCountLabel = document.getElementById('charCountLabel');
  const charCountWarning = document.getElementById('charCountWarning');
  const toggleHashtagsBtn = document.getElementById('toggleHashtagsBtn');
  const toggleDocLinkBtn = document.getElementById('toggleDocLinkBtn');
  const shortenTweetBtn = document.getElementById('shortenTweetBtn');
  const copyTweetBtn = document.getElementById('copyTweetBtn');
  const copyBtnLabel = document.getElementById('copyBtnLabel');
  const openTwitterBtn = document.getElementById('openTwitterBtn');
  const toastContainer = document.getElementById('toastContainer');

  // Category counts badges
  const badgeAll = document.getElementById('badgeAll');
  const badgeFeature = document.getElementById('badgeFeature');
  const badgeAnnouncement = document.getElementById('badgeAnnouncement');
  const badgeChange = document.getElementById('badgeChange');
  const badgeSecurity = document.getElementById('badgeSecurity');
  const badgeIssue = document.getElementById('badgeIssue');

  /**
   * Initialize application
   */
  function init() {
    initTheme();
    setupEventListeners();
    fetchFeed(false);
  }

  /**
   * Initialize Theme from localStorage or system preference
   */
  function initTheme() {
    const savedTheme = localStorage.getItem('bq_theme');
    if (savedTheme === 'dark' || savedTheme === 'light') {
      applyTheme(savedTheme, false);
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      applyTheme('dark', false);
    } else {
      applyTheme('light', false);
    }

    // Listen for OS theme changes if user hasn't explicitly set one
    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
        if (!localStorage.getItem('bq_theme')) {
          applyTheme(e.matches ? 'dark' : 'light', false);
        }
      });
    }
  }

  /**
   * Apply Theme (overriding root CSS variables via data-theme attribute)
   */
  function applyTheme(theme, save = true) {
    currentTheme = theme;
    document.documentElement.setAttribute('data-theme', theme);

    if (themeToggleLabel) {
      themeToggleLabel.textContent = theme === 'dark' ? 'Light' : 'Dark';
    }

    if (themeToggleBtn) {
      themeToggleBtn.setAttribute(
        'title',
        theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
      );
      themeToggleBtn.setAttribute(
        'aria-label',
        theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
      );
    }

    if (save) {
      localStorage.setItem('bq_theme', theme);
    }
  }

  /**
   * Toggle between Dark and Light mode
   */
  function toggleTheme() {
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    applyTheme(newTheme, true);
    showToast(`Switched to ${newTheme} mode`, 'info');
  }

  /**
   * Set up DOM Event Listeners
   */
  function setupEventListeners() {
    // Theme toggle switch
    if (themeToggleBtn) {
      themeToggleBtn.addEventListener('click', toggleTheme);
    }

    // Refresh button
    refreshBtn.addEventListener('click', () => {
      fetchFeed(true);
    });

    retryFetchBtn.addEventListener('click', () => {
      fetchFeed(true);
    });

    // Search input
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.trim().toLowerCase();
      clearSearchBtn.style.display = searchQuery.length > 0 ? 'block' : 'none';
      renderFeed();
    });

    clearSearchBtn.addEventListener('click', () => {
      searchInput.value = '';
      searchQuery = '';
      clearSearchBtn.style.display = 'none';
      renderFeed();
      searchInput.focus();
    });

    // Category pills filter
    categoryFilters.addEventListener('click', (e) => {
      const pill = e.target.closest('.filter-pill');
      if (!pill) return;

      const category = pill.getAttribute('data-category');
      if (category === activeCategory) return;

      document.querySelectorAll('.filter-pill').forEach((btn) => btn.classList.remove('active'));
      pill.classList.add('active');
      activeCategory = category;
      renderFeed();
    });

    resetFiltersBtn.addEventListener('click', () => {
      searchInput.value = '';
      searchQuery = '';
      clearSearchBtn.style.display = 'none';
      activeCategory = 'All';
      document.querySelectorAll('.filter-pill').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-category') === 'All');
      });
      renderFeed();
    });

    // Selection Dock
    clearSelectionBtn.addEventListener('click', () => {
      selectedItemIds.clear();
      updateSelectionUI();
      renderFeed();
    });

    tweetSelectedBtn.addEventListener('click', () => {
      if (selectedItemIds.size === 0) return;
      const firstSelectedId = Array.from(selectedItemIds)[0];
      const item = findItemById(firstSelectedId);
      if (item) {
        openTweetModal(item);
      }
    });

    // Modal Events
    closeModalBtn.addEventListener('click', closeTweetModal);
    tweetModalBackdrop.addEventListener('click', (e) => {
      if (e.target === tweetModalBackdrop) {
        closeTweetModal();
      }
    });

    tweetTextArea.addEventListener('input', updateCharCounter);

    // Modal quick toggles
    toggleHashtagsBtn.addEventListener('click', () => {
      includeHashtags = !includeHashtags;
      toggleHashtagsBtn.classList.toggle('active', includeHashtags);
      regenerateModalTweet();
    });

    toggleDocLinkBtn.addEventListener('click', () => {
      includeDocLink = !includeDocLink;
      toggleDocLinkBtn.classList.toggle('active', includeDocLink);
      regenerateModalTweet();
    });

    shortenTweetBtn.addEventListener('click', () => {
      isShortened = !isShortened;
      shortenTweetBtn.classList.toggle('active', isShortened);
      regenerateModalTweet();
    });

    copyTweetBtn.addEventListener('click', handleCopyTweet);
    openTwitterBtn.addEventListener('click', handleOpenTwitter);

    // Global keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && document.activeElement !== searchInput && tweetModalBackdrop.style.display === 'none') {
        e.preventDefault();
        searchInput.focus();
      } else if (e.key === 'Escape') {
        if (tweetModalBackdrop.style.display !== 'none') {
          closeTweetModal();
        } else if (searchQuery) {
          searchInput.value = '';
          searchQuery = '';
          clearSearchBtn.style.display = 'none';
          renderFeed();
        }
      }
    });
  }

  /**
   * Fetch BigQuery release notes feed from API
   */
  async function fetchFeed(forceRefresh = false) {
    // Show spinner & loading state
    refreshSpinner.classList.add('spinning');
    refreshBtn.disabled = true;
    refreshBtnLabel.textContent = 'Refreshing...';
    lastUpdatedText.textContent = 'Fetching latest feed...';

    if (!feedData) {
      loadingState.style.display = 'flex';
      feedStream.style.display = 'none';
      emptyState.style.display = 'none';
      errorState.style.display = 'none';
    }

    try {
      const url = `/api/feed${forceRefresh ? '?refresh=1' : ''}`;
      const res = await fetch(url);

      if (!res.ok) {
        throw new Error(`Server returned status ${res.status}`);
      }

      const json = await res.json();
      if (json.status !== 'success' || !json.data) {
        throw new Error(json.message || 'Malformed feed response');
      }

      feedData = json.data;
      updateStatsAndBadges(feedData);
      renderFeed();

      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      lastUpdatedText.textContent = `Updated ${timeStr}`;

      if (forceRefresh) {
        showToast('BigQuery release notes updated successfully!', 'success');
      }
    } catch (err) {
      console.error('Fetch error:', err);
      if (!feedData) {
        loadingState.style.display = 'none';
        errorState.style.display = 'flex';
        errorMessageText.textContent = err.message || 'Failed to connect to BigQuery feed.';
      } else {
        showToast('Could not refresh feed: ' + (err.message || 'Network error'), 'error');
      }
    } finally {
      refreshSpinner.classList.remove('spinning');
      refreshBtn.disabled = false;
      refreshBtnLabel.textContent = 'Refresh';
    }
  }

  /**
   * Update stats overview and category filter badges
   */
  function updateStatsAndBadges(data) {
    const counts = data.category_counts || {};

    statTotalUpdates.textContent = data.total_updates || 0;
    statFeatures.textContent = counts.Feature || 0;
    statAnnouncements.textContent = counts.Announcement || 0;
    statChanges.textContent = (counts.Change || 0) + (counts.Issue || 0) + (counts.Security || 0);

    if (data.entries && data.entries.length > 0) {
      statLatestDate.textContent = data.entries[0].title;
    }

    badgeAll.textContent = counts.All || 0;
    badgeFeature.textContent = counts.Feature || 0;
    badgeAnnouncement.textContent = counts.Announcement || 0;
    badgeChange.textContent = counts.Change || 0;
    badgeSecurity.textContent = counts.Security || 0;
    badgeIssue.textContent = counts.Issue || 0;
  }

  /**
   * Helper to find an item across all feed entries by ID
   */
  function findItemById(itemId) {
    if (!feedData || !feedData.entries) return null;
    for (const entry of feedData.entries) {
      for (const item of entry.sub_items) {
        if (item.id === itemId) return item;
      }
    }
    return null;
  }

  /**
   * Filter and Render Feed Stream
   */
  function renderFeed() {
    loadingState.style.display = 'none';
    errorState.style.display = 'none';

    if (!feedData || !feedData.entries || feedData.entries.length === 0) {
      feedStream.style.display = 'none';
      emptyState.style.display = 'flex';
      return;
    }

    // Filter entries and items
    const filteredEntries = [];
    let totalMatchingItems = 0;

    for (const entry of feedData.entries) {
      const matchingItems = entry.sub_items.filter((item) => {
        // Category check
        if (activeCategory !== 'All' && item.category.toLowerCase() !== activeCategory.toLowerCase()) {
          return false;
        }
        // Search query check
        if (searchQuery) {
          const searchHaystack = (
            item.headline + ' ' +
            item.text + ' ' +
            item.category + ' ' +
            entry.title
          ).toLowerCase();

          if (!searchHaystack.includes(searchQuery)) {
            return false;
          }
        }
        return true;
      });

      if (matchingItems.length > 0) {
        totalMatchingItems += matchingItems.length;
        filteredEntries.push({
          ...entry,
          sub_items: matchingItems,
        });
      }
    }

    if (totalMatchingItems === 0) {
      feedStream.style.display = 'none';
      emptyState.style.display = 'flex';
      return;
    }

    emptyState.style.display = 'none';
    feedStream.style.display = 'flex';
    feedStream.innerHTML = '';

    filteredEntries.forEach((entry) => {
      const groupEl = document.createElement('div');
      groupEl.className = 'date-group';

      // Header for date group
      groupEl.innerHTML = `
        <div class="date-group-header">
          <div class="date-header-left">
            <svg class="date-calendar-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
              <line x1="16" y1="2" x2="16" y2="6"></line>
              <line x1="8" y1="2" x2="8" y2="6"></line>
              <line x1="3" y1="10" x2="21" y2="10"></line>
            </svg>
            <h2 class="date-title">${escapeHtml(entry.title)}</h2>
            <span class="date-count-pill">${entry.sub_items.length} ${entry.sub_items.length === 1 ? 'update' : 'updates'}</span>
          </div>
          <div>
            ${entry.link ? `<a href="${entry.link}" target="_blank" rel="noopener noreferrer" class="doc-link-btn" title="View in Google Cloud Docs">
              <span>GCP Docs</span>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                <polyline points="15 3 21 3 21 9"></polyline>
                <line x1="10" y1="14" x2="21" y2="3"></line>
              </svg>
            </a>` : ''}
          </div>
        </div>
        <div class="update-item-list"></div>
      `;

      const listContainer = groupEl.querySelector('.update-item-list');

      entry.sub_items.forEach((item) => {
        const isSelected = selectedItemIds.has(item.id);
        const cardEl = document.createElement('article');
        cardEl.className = `update-card ${isSelected ? 'selected' : ''}`;
        cardEl.id = `card-${item.id}`;

        const categoryClass = `badge-${item.category.toLowerCase()}`;

        cardEl.innerHTML = `
          <div class="update-card-top">
            <div class="update-meta-left">
              <label class="select-checkbox-label" title="Select this update">
                <input type="checkbox" class="item-checkbox" data-id="${item.id}" ${isSelected ? 'checked' : ''} />
                <span>Select</span>
              </label>
              <span class="badge ${categoryClass}">
                ${getCategoryEmoji(item.category)} ${escapeHtml(item.category)}
              </span>
            </div>

            <div class="card-actions">
              <button class="action-btn-icon copy-link-btn" data-url="${escapeHtml(item.primary_link || item.doc_link)}" title="Copy documentation link">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
                </svg>
                <span>Link</span>
              </button>

              <button class="action-btn-icon tweet-btn tweet-item-btn" data-id="${item.id}" title="Compose and Tweet this update">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                </svg>
                <span>Tweet</span>
              </button>
            </div>
          </div>

          <h3 class="update-headline">${highlightText(escapeHtml(item.headline), searchQuery)}</h3>
          <div class="update-body-html">${item.html}</div>
        `;

        // Checkbox change listener
        const checkbox = cardEl.querySelector('.item-checkbox');
        checkbox.addEventListener('change', (e) => {
          if (e.target.checked) {
            selectedItemIds.add(item.id);
            cardEl.classList.add('selected');
          } else {
            selectedItemIds.delete(item.id);
            cardEl.classList.remove('selected');
          }
          updateSelectionUI();
        });

        // Copy link listener
        const copyLinkBtn = cardEl.querySelector('.copy-link-btn');
        copyLinkBtn.addEventListener('click', () => {
          const url = copyLinkBtn.getAttribute('data-url');
          if (url) {
            navigator.clipboard.writeText(url).then(() => {
              showToast('Documentation link copied to clipboard!', 'success');
            });
          }
        });

        // Tweet item listener
        const tweetBtn = cardEl.querySelector('.tweet-item-btn');
        tweetBtn.addEventListener('click', () => {
          openTweetModal(item);
        });

        listContainer.appendChild(cardEl);
      });

      feedStream.appendChild(groupEl);
    });

    updateSelectionUI();
  }

  /**
   * Update Floating Selection Dock UI
   */
  function updateSelectionUI() {
    const count = selectedItemIds.size;
    if (count > 0) {
      selectionDock.style.display = 'block';
      selectedCountBadge.textContent = count;

      if (count === 1) {
        const itemId = Array.from(selectedItemIds)[0];
        const item = findItemById(itemId);
        selectedItemTitlePreview.textContent = item ? item.headline : '1 update selected';
      } else {
        selectedItemTitlePreview.textContent = `${count} updates selected`;
      }
    } else {
      selectionDock.style.display = 'none';
    }
  }

  /**
   * Open the Tweet Composer Modal with pre-drafted tweet
   */
  function openTweetModal(item) {
    currentModalItem = item;
    isShortened = false;
    shortenTweetBtn.classList.remove('active');

    modalCategoryBadge.className = `badge badge-${item.category.toLowerCase()}`;
    modalCategoryBadge.textContent = `${getCategoryEmoji(item.category)} ${item.category}`;
    modalDateBadge.textContent = item.date_title || '';
    modalHeadline.textContent = item.headline || 'BigQuery Update';
    modalSummary.textContent = item.text || '';

    regenerateModalTweet();

    tweetModalBackdrop.style.display = 'flex';
    tweetModalBackdrop.setAttribute('aria-hidden', 'false');
    tweetTextArea.focus();
  }

  /**
   * Regenerate draft tweet text based on current item and toggles
   */
  function regenerateModalTweet() {
    if (!currentModalItem) return;

    const emoji = getCategoryEmoji(currentModalItem.category);
    const category = currentModalItem.category;
    const dateStr = currentModalItem.date_title;
    const headline = currentModalItem.headline;
    const summary = currentModalItem.text;
    const url = currentModalItem.primary_link || currentModalItem.doc_link || 'https://docs.cloud.google.com/bigquery/docs/release-notes';

    let tweet = '';

    if (isShortened) {
      tweet = `${emoji} BigQuery ${category}: ${headline}`;
      if (includeDocLink && url) {
        tweet += `\n\n🔗 ${url}`;
      }
      if (includeHashtags) {
        tweet += `\n\n#BigQuery #GoogleCloud`;
      }
    } else {
      const prefix = `${emoji} BigQuery ${category} (${dateStr}): ${headline}\n\n`;
      const hashtags = includeHashtags ? '\n\n#BigQuery #GoogleCloud #Data' : '';
      const urlText = includeDocLink && url ? `\n🔗 ${url}` : '';

      const fixedLen = prefix.length + hashtags.length + urlText.length;
      const budget = 280 - fixedLen;

      let snippet = '';
      if (budget > 30 && summary) {
        let clean = summary.replace(/\s+/g, ' ').trim();
        if (clean.startsWith(headline)) {
          clean = clean.slice(headline.length).trim().replace(/^[-.:,\s]+/, '');
        }
        if (clean.length > budget) {
          snippet = clean.substring(0, budget - 3).replace(/\s+\S*$/, '') + '...';
        } else {
          snippet = clean;
        }
      }

      tweet = `${prefix}${snippet}${urlText}${hashtags}`;
    }

    tweetTextArea.value = tweet;
    updateCharCounter();
  }

  /**
   * Update modal character counter and progress indicator
   */
  function updateCharCounter() {
    const text = tweetTextArea.value;
    const length = text.length;
    const remaining = 280 - length;

    charCountLabel.textContent = remaining;

    // Progress circle stroke-dasharray (0 to 100)
    const percentage = Math.min(100, Math.max(0, (length / 280) * 100));
    charProgressPath.setAttribute('stroke-dasharray', `${percentage}, 100`);

    if (remaining < 0) {
      charCountLabel.className = 'char-count-label danger';
      charProgressPath.style.stroke = '#dc2626';
      charCountWarning.textContent = `${Math.abs(remaining)} characters over the 280 limit!`;
      charCountWarning.style.color = '#dc2626';
    } else if (remaining <= 25) {
      charCountLabel.className = 'char-count-label warn';
      charProgressPath.style.stroke = '#d97706';
      charCountWarning.textContent = `${remaining} chars left`;
      charCountWarning.style.color = '#d97706';
    } else {
      charCountLabel.className = 'char-count-label';
      charProgressPath.style.stroke = 'var(--brand-primary)';
      charCountWarning.textContent = '';
    }
  }

  /**
   * Close Tweet Modal
   */
  function closeTweetModal() {
    tweetModalBackdrop.style.display = 'none';
    tweetModalBackdrop.setAttribute('aria-hidden', 'true');
    currentModalItem = null;
  }

  /**
   * Handle Copy Tweet Action
   */
  function handleCopyTweet() {
    const text = tweetTextArea.value;
    if (!text) return;

    navigator.clipboard.writeText(text).then(() => {
      copyBtnLabel.textContent = 'Copied!';
      showToast('Tweet text copied to clipboard!', 'success');
      setTimeout(() => {
        copyBtnLabel.textContent = 'Copy Text';
      }, 1800);
    }).catch(() => {
      showToast('Could not copy to clipboard', 'error');
    });
  }

  /**
   * Handle Open Twitter Action
   */
  function handleOpenTwitter() {
    const text = tweetTextArea.value;
    if (!text) return;

    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(twitterUrl, '_blank', 'noopener,noreferrer');
    showToast('Opening 𝕏 / Twitter composer...', 'info');
  }

  /**
   * Toast notification helper
   */
  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = 'toast';

    let iconSvg = '';
    if (type === 'success') {
      iconSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#22c55e" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>';
    } else if (type === 'error') {
      iconSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#ef4444" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>';
    } else {
      iconSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#38bdf8" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>';
    }

    toast.innerHTML = `${iconSvg} <span>${escapeHtml(message)}</span>`;
    toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('toast-exit');
      setTimeout(() => toast.remove(), 250);
    }, 3200);
  }

  /**
   * Utility: Escape HTML
   */
  function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  /**
   * Utility: Highlight search term matches
   */
  function highlightText(text, query) {
    if (!query || !text) return text;
    const escaped = query.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'gi');
    return text.replace(regex, '<mark style="background:#fef08a;color:#713f12;border-radius:2px;padding:0 2px;">$1</mark>');
  }

  /**
   * Utility: Emoji for category
   */
  function getCategoryEmoji(category) {
    switch (category) {
      case 'Feature': return '✨';
      case 'Announcement': return '📢';
      case 'Change': return '🔄';
      case 'Security': return '🔒';
      case 'Issue': return '⚠️';
      default: return '⚡';
    }
  }

  // Start app on DOMContentLoaded
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
