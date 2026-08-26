/**
 * MapLeads Pro - Content Script DOM Extraction Engine
 * Google Maps Results Feed Scraper & Auto-Scroller
 */

(function () {
  // Prevent duplicate script execution
  if (window.__mapLeadsProInitialized) {
    return;
  }
  window.__mapLeadsProInitialized = true;

  // Extraction State
  let isAutoScrolling = false;
  let scrollTimeout = null;
  let consecutiveStallCount = 0;
  let collectedLeadsMap = new Map();

  // -------------------------------------------------------------------
  // Message Listener
  // -------------------------------------------------------------------
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || !message.action) return false;

    switch (message.action) {
      case 'GET_STATE': {
        const query = getActiveSearchQuery();
        const leads = Array.from(collectedLeadsMap.values());
        sendResponse({
          success: true,
          isScrolling: isAutoScrolling,
          searchQuery: query,
          leads: leads
        });
        return false;
      }

      case 'QUICK_SCAN': {
        try {
          const newLeads = extractVisibleCards();
          const query = getActiveSearchQuery();
          sendResponse({
            success: true,
            leads: newLeads,
            totalCollected: collectedLeadsMap.size,
            searchQuery: query
          });
        } catch (err) {
          sendResponse({ success: false, message: err.message });
        }
        return false;
      }

      case 'START_AUTO_SCROLL': {
        if (isAutoScrolling) {
          sendResponse({ success: true, message: 'Already scrolling' });
          return false;
        }

        const feed = findResultsFeed();
        if (!feed) {
          sendResponse({
            success: false,
            message: 'Results feed not found. Please make sure Google Maps search results are visible.'
          });
          return false;
        }

        isAutoScrolling = true;
        consecutiveStallCount = 0;
        sendResponse({ success: true });

        // Start auto-scroll loop
        runAutoScrollLoop();
        return false;
      }

      case 'STOP_AUTO_SCROLL': {
        stopAutoScroll('Stopped by user');
        sendResponse({ success: true });
        return false;
      }

      case 'CLEAR_LEADS': {
        collectedLeadsMap.clear();
        stopAutoScroll('Session cleared');
        sendResponse({ success: true });
        return false;
      }

      default:
        return false;
    }
  });

  // -------------------------------------------------------------------
  // Query Detection
  // -------------------------------------------------------------------
  function getActiveSearchQuery() {
    // 1. Check Google Maps search input
    const searchInput = document.querySelector('input#searchboxinput');
    if (searchInput && searchInput.value && searchInput.value.trim().length > 0) {
      return searchInput.value.trim();
    }

    // 2. Check search feed aria-label (e.g., "Results for dental clinics")
    const feed = document.querySelector('div[role="feed"]');
    if (feed) {
      const ariaLabel = feed.getAttribute('aria-label');
      if (ariaLabel) {
        const match = ariaLabel.match(/Results for (.+)/i) || ariaLabel.match(/Результаты поиска: (.+)/i) || ariaLabel.match(/Результати пошуку: (.+)/i);
        if (match && match[1]) return cleanPageTitle(match[1].trim());
      }
    }

    // 3. Check page title
    const title = document.title;
    if (title && title.trim().length > 0) {
      const cleanTitle = cleanPageTitle(title);
      if (cleanTitle && cleanTitle.length > 0) return cleanTitle;
    }

    // 4. Check URL
    const urlMatch = window.location.href.match(/\/maps\/search\/([^/@?]+)/);
    if (urlMatch && urlMatch[1]) {
      try {
        return decodeURIComponent(urlMatch[1].replace(/\+/g, ' '));
      } catch (e) {
        return urlMatch[1];
      }
    }

    return '';
  }

  function cleanPageTitle(title) {
    if (!title) return '';
    return title
      .replace(/\s*[-–—|•·]\s*(?:Google\s*Maps|Google\s*Карты|Google\s*Mapy|Карти\s*Google|Google\s*Haritalar|Google).*$/i, '')
      .replace(/\s*[-–—|•·]\s*Google.*$/i, '')
      .trim();
  }

  // -------------------------------------------------------------------
  // DOM Feed & Card Locators
  // -------------------------------------------------------------------
  function findResultsFeed() {
    // Standard role="feed"
    const feed = document.querySelector('div[role="feed"]');
    if (feed) return feed;

    // Fallback: Check for container of Nv2PK cards
    const card = document.querySelector('div.Nv2PK');
    if (card) {
      // Find the scrollable ancestor
      let parent = card.parentElement;
      while (parent && parent !== document.body) {
        const overflowY = window.getComputedStyle(parent).overflowY;
        if (overflowY === 'auto' || overflowY === 'scroll') {
          return parent;
        }
        parent = parent.parentElement;
      }
      return card.parentElement;
    }

    // Fallback: aria-label containing Results
    const resultsContainer = document.querySelector('div[aria-label*="Results for" i]');
    if (resultsContainer) return resultsContainer;

    return null;
  }

  function getCardElements() {
    // Primary Google Maps listing card selector
    let cards = Array.from(document.querySelectorAll('div.Nv2PK'));
    if (cards.length > 0) return cards;

    // Fallback: role="article"
    cards = Array.from(document.querySelectorAll('div[role="article"]'));
    if (cards.length > 0) return cards;

    // Fallback: Elements containing place link hfpxzc
    const links = Array.from(document.querySelectorAll('a.hfpxzc'));
    if (links.length > 0) {
      return links.map(a => a.closest('div.Nv2PK') || a.parentElement).filter(Boolean);
    }

    // Fallback: General result items
    cards = Array.from(document.querySelectorAll('div.THOPZb, div.m6QErb div.lI920b'));
    return cards;
  }

  // -------------------------------------------------------------------
  // Card Data Extraction
  // -------------------------------------------------------------------
  function extractVisibleCards() {
    const cardElements = getCardElements();
    const newlyExtracted = [];
    const query = getActiveSearchQuery();

    for (const card of cardElements) {
      const lead = extractLeadDataFromCard(card);
      if (lead && lead.name) {
        const key = generateLeadKey(lead);
        if (!collectedLeadsMap.has(key)) {
          lead.scraped_at = new Date().toISOString();
          lead.search_query = query;
          collectedLeadsMap.set(key, lead);
          newlyExtracted.push(lead);
        }
      }
    }

    // Broadcast update to popup if new leads found
    if (newlyExtracted.length > 0) {
      notifyLeadsUpdated(query);
    }

    return newlyExtracted;
  }

  function extractLeadDataFromCard(card) {
    if (!card) return null;

    // 1. Name / Title
    let name = '';
    const titleEl = card.querySelector('div.qBF1Pd, div.fontHeadlineSmall, .fontHeadlineMedium');
    if (titleEl) {
      name = titleEl.textContent.trim();
    }
    if (!name) {
      const linkEl = card.querySelector('a.hfpxzc');
      if (linkEl && linkEl.getAttribute('aria-label')) {
        name = linkEl.getAttribute('aria-label').trim();
      }
    }

    if (!name) return null; // Skip if no title can be extracted

    // 2. Google Maps URL
    let gmapsUrl = '';
    const linkEl = card.querySelector('a.hfpxzc');
    if (linkEl && linkEl.href) {
      gmapsUrl = cleanUrl(linkEl.href);
    }

    // 3. Rating & Reviews
    let rating = '';
    let reviewsCount = '';

    const ratingEl = card.querySelector('span.MW4etd, span.ceNzKf');
    if (ratingEl) {
      const ratingText = ratingEl.textContent.trim();
      if (ratingText) {
        rating = ratingText;
      } else {
        const aria = ratingEl.getAttribute('aria-label');
        if (aria) {
          const match = aria.match(/([0-9.]+)\s*stars?/i);
          if (match) rating = match[1];
        }
      }
    }

    const reviewsEl = card.querySelector('span.UY7F9, span.RDApEe');
    if (reviewsEl) {
      const text = reviewsEl.textContent.trim();
      const match = text.match(/\(([0-9,]+)\)/) || text.match(/([0-9,]+)/);
      if (match && match[1]) {
        reviewsCount = match[1].replace(/,/g, '');
      }
    }

    // 4. Text lines & Details Parsing (Category, Address, Phone, Website)
    const textLines = Array.from(card.querySelectorAll('div.W4Efsd, div.UaQ4mc'))
      .map(el => el.textContent.trim())
      .filter(t => t.length > 0);

    const fullCardText = card.innerText || card.textContent || '';

    // Category extraction (Strictly filter out rating & reviews strings)
    let category = '';
    const categoryContainers = card.querySelectorAll('div.W4Efsd');
    if (categoryContainers.length > 0) {
      const allSpans = Array.from(categoryContainers[0].querySelectorAll('span'))
        .map(s => s.textContent.trim())
        .filter(s => s.length > 0 && s !== '·' && s !== '•' && s !== '|');

      for (const spanText of allSpans) {
        // Exclude rating/reviews (e.g., "4,7", "(41)", "4,7(41)", "5.0 (90)", "4.9")
        const isRatingOrReviews = /^[0-9.,\s()]+$/.test(spanText) ||
                                 /[0-9.,]+\s*\([0-9,]+\)/.test(spanText) ||
                                 /[0-9.,]+\s*(?:stars?|звезд|зірок|avis)/i.test(spanText) ||
                                 /^\([0-9,]+\)$/.test(spanText);

        const isStatusOrPrice = spanText.includes('Open') ||
                                spanText.includes('Closed') ||
                                spanText.includes('Відчинено') ||
                                spanText.includes('Зачинено') ||
                                spanText.includes('Ouvert') ||
                                spanText.includes('Fermé') ||
                                /^[$\u20AC\u00A3\u00A5]+$/.test(spanText);

        const hasLetters = /[a-zA-Z\u0400-\u04FF\u00C0-\u024F]/.test(spanText);

        if (!isRatingOrReviews && !isStatusOrPrice && hasLetters) {
          category = spanText;
          break;
        }
      }
    }

    // Address extraction
    let address = '';
    if (categoryContainers.length > 1) {
      const secondLineSpans = Array.from(categoryContainers[1].querySelectorAll('span'))
        .map(s => s.textContent.trim())
        .filter(s => s.length > 0 && s !== '·' && s !== '•');

      for (const span of secondLineSpans) {
        if (!span.includes('Open') && !span.includes('Closed') && !span.includes('Відчинено') && !span.includes('Зачинено') && !span.includes('Ouvert') && !span.includes('Fermé')) {
          const cleaned = cleanAddressSnippet(span);
          if (cleaned) {
            address = cleaned;
            break;
          }
        }
      }
    }
    if (!address && categoryContainers.length > 0) {
      const spans = Array.from(categoryContainers[0].querySelectorAll('span'))
        .map(s => s.textContent.trim())
        .filter(s => s.length > 0 && s !== '·' && s !== '•');
      for (const span of spans) {
        if (span !== category && !/^[0-9.,\s()]+$/.test(span) && (span.match(/\d+/) || span.includes('St') || span.includes('Rue') || span.includes('Ave') || span.includes('Rd') || span.includes('Blvd') || span.includes(','))) {
          const cleaned = cleanAddressSnippet(span);
          if (cleaned) {
            address = cleaned;
            break;
          }
        }
      }
    }

    // Phone number extraction
    let phone = extractPhoneNumber(fullCardText);

    // Website extraction
    let website = '';
    const websiteEl = card.querySelector('a.lcr4fd, a[data-value="Website"], a[aria-label*="website" i]');
    if (websiteEl && websiteEl.href) {
      website = cleanWebsiteUrl(websiteEl.href);
    }
    if (!website) {
      // Find any outbound link not pointing to Google Maps / Google
      const allLinks = Array.from(card.querySelectorAll('a[href^="http"]'));
      for (const a of allLinks) {
        const href = a.href;
        if (!href.includes('google.com') && !href.includes('google.ca') && !href.includes('goo.gl') && !href.includes('gstatic.com')) {
          website = cleanWebsiteUrl(href);
          break;
        }
      }
    }

    return {
      name: name,
      rating: rating,
      reviews_count: reviewsCount,
      category: category,
      address: address,
      phone: phone,
      website: website,
      gmaps_url: gmapsUrl
    };
  }

  // -------------------------------------------------------------------
  // Text Cleaning & Regex Helpers
  // -------------------------------------------------------------------
  function extractPhoneNumber(text) {
    if (!text) return '';

    // Regex for domestic & international phone numbers (at least 8 valid chars)
    // Matches formats: +1 234 567 8900, (123) 456-7890, +44 20 7123 4567, 020 7946 0991, etc.
    const phoneRegex = /(?:(?:\+|00)\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3,4}[\s.-]?\d{3,4}(?:[\s.-]?\d{1,4})?/g;

    const matches = text.match(phoneRegex);
    if (!matches) return '';

    for (const match of matches) {
      const trimmed = match.trim();
      const digitsOnly = trimmed.replace(/\D/g, '');

      // Valid phone must have 8 to 15 digits
      if (digitsOnly.length >= 8 && digitsOnly.length <= 15) {
        // Exclude common false positives (e.g. zip codes, hours like 09:00 - 18:00, coordinate patterns)
        if (!trimmed.includes(':') && !trimmed.includes('/') && !trimmed.startsWith('202') && digitsOnly.length !== 8 || digitsOnly.length >= 9) {
          return trimmed;
        }
      }
    }

    return '';
  }

  function cleanAddressSnippet(str) {
    if (!str) return '';
    return str
      .replace(/^[·•\s]+|[·•\s]+$/g, '')
      .replace(/Open\s*⋅\s*Closes.*$/i, '')
      .replace(/Closed\s*⋅\s*Opens.*$/i, '')
      .replace(/Open\s*24\s*hours/i, '')
      .replace(/Temporarily\s*closed/i, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function cleanWebsiteUrl(url) {
    if (!url) return '';
    // Handle Google redirect wrappers: https://www.google.com/url?q=TARGET_URL
    try {
      if (url.includes('google.com/url?')) {
        const parsed = new URL(url);
        const target = parsed.searchParams.get('q') || parsed.searchParams.get('url');
        if (target) return target;
      }
    } catch (e) {}

    // Clean tracking parameters
    try {
      const parsed = new URL(url);
      return `${parsed.origin}${parsed.pathname}`;
    } catch (e) {
      return url;
    }
  }

  function cleanUrl(url) {
    if (!url) return '';
    return url.split('?')[0];
  }

  function generateLeadKey(lead) {
    if (lead.gmaps_url) {
      const match = lead.gmaps_url.match(/!1s([^!]+)/);
      if (match && match[1]) return match[1];
    }
    return `${(lead.name || '').trim().toLowerCase()}_${(lead.address || '').trim().toLowerCase()}`;
  }

  // -------------------------------------------------------------------
  // Auto-Scroll Engine Loop
  // -------------------------------------------------------------------
  function runAutoScrollLoop() {
    if (!isAutoScrolling) return;

    const feed = findResultsFeed();
    if (!feed) {
      stopAutoScroll('Results feed container lost');
      return;
    }

    const prevCount = collectedLeadsMap.size;
    extractVisibleCards();
    const currentCount = collectedLeadsMap.size;

    // Check for end of list indicators
    const isEndOfList = checkIfEndOfList(feed);
    if (isEndOfList) {
      finishAutoScroll();
      return;
    }

    // Check if feed is stuck / not loading more items
    if (currentCount === prevCount) {
      consecutiveStallCount++;
      if (consecutiveStallCount >= 8) {
        // 8 consecutive attempts with no new items = reached end of loaded list
        finishAutoScroll();
        return;
      }
    } else {
      consecutiveStallCount = 0;
    }

    // Scroll down the feed
    const cards = getCardElements();
    if (cards.length > 0) {
      const lastCard = cards[cards.length - 1];
      lastCard.scrollIntoView({ behavior: 'smooth', block: 'end' });
    } else {
      feed.scrollTop += 600;
    }

    // Notify scroll progress
    chrome.runtime.sendMessage({
      action: 'SCROLL_PROGRESS',
      count: collectedLeadsMap.size
    }).catch(() => {});

    // Natural random delay between 500ms and 800ms to allow lazy loading
    const delay = Math.floor(Math.random() * 300) + 500;
    scrollTimeout = setTimeout(runAutoScrollLoop, delay);
  }

  function checkIfEndOfList(feed) {
    // 1. Check for standard Google Maps "You've reached the end of the list" banner
    const endTextEl = document.querySelector('div.HqnIx, span.HqnIx, div.PbZDve');
    if (endTextEl && endTextEl.textContent) {
      const text = endTextEl.textContent.toLowerCase();
      if (text.includes('end of the list') ||
          text.includes('конец списка') ||
          text.includes('fin de la liste') ||
          text.includes('fin de la lista')) {
        return true;
      }
    }

    // 2. Check if scroll is at the very bottom
    if (feed.scrollHeight > 0 && (feed.scrollTop + feed.clientHeight >= feed.scrollHeight - 10)) {
      if (consecutiveStallCount >= 4) {
        return true;
      }
    }

    return false;
  }

  function stopAutoScroll(reason = '') {
    isAutoScrolling = false;
    if (scrollTimeout) {
      clearTimeout(scrollTimeout);
      scrollTimeout = null;
    }
    consecutiveStallCount = 0;

    const query = getActiveSearchQuery();
    notifyLeadsUpdated(query);
  }

  function finishAutoScroll() {
    isAutoScrolling = false;
    if (scrollTimeout) {
      clearTimeout(scrollTimeout);
      scrollTimeout = null;
    }
    consecutiveStallCount = 0;

    const query = getActiveSearchQuery();
    notifyLeadsUpdated(query);

    chrome.runtime.sendMessage({
      action: 'SCROLL_COMPLETED',
      count: collectedLeadsMap.size,
      searchQuery: query
    }).catch(() => {});
  }

  function notifyLeadsUpdated(query) {
    const leads = Array.from(collectedLeadsMap.values());
    chrome.runtime.sendMessage({
      action: 'LEADS_UPDATED',
      leads: leads,
      searchQuery: query,
      isScrolling: isAutoScrolling
    }).catch(() => {});
  }

})();
