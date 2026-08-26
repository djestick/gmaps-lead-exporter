/**
 * MapLeads Pro - Popup UI Controller
 * Manifest V3 Compliant
 */

// Global UI State
let currentTabId = null;
let isMapsTab = false;
let isAutoScrolling = false;
let capturedLeads = [];
let activeSearchQuery = '';

// DOM Element References
const elements = {
  queryContainer: document.getElementById('queryContainer'),
  queryText: document.getElementById('queryText'),
  openMapsAlert: document.getElementById('openMapsAlert'),
  btnOpenMaps: document.getElementById('btnOpenMaps'),

  statTotalLeads: document.getElementById('statTotalLeads'),
  statPhonesCount: document.getElementById('statPhonesCount'),
  statWebsitesCount: document.getElementById('statWebsitesCount'),
  statAvgRating: document.getElementById('statAvgRating'),

  btnQuickScan: document.getElementById('btnQuickScan'),
  btnAutoScroll: document.getElementById('btnAutoScroll'),
  btnAutoScrollText: document.getElementById('btnAutoScrollText'),
  btnStopScroll: document.getElementById('btnStopScroll'),
  liveActivityBar: document.getElementById('liveActivityBar'),
  activityStatusText: document.getElementById('activityStatusText'),
  primaryActionsGrid: document.querySelector('.primary-actions-grid'),

  previewCountBadge: document.getElementById('previewCountBadge'),
  previewContainer: document.getElementById('previewContainer'),
  emptyState: document.getElementById('emptyState'),
  leadsList: document.getElementById('leadsList'),

  btnExportCsv: document.getElementById('btnExportCsv'),
  btnCopyJson: document.getElementById('btnCopyJson'),
  btnClear: document.getElementById('btnClear'),

  toastNotification: document.getElementById('toastNotification'),
  toastIcon: document.getElementById('toastIcon'),
  toastMessage: document.getElementById('toastMessage')
};

// -------------------------------------------------------------------
// Initialization
// -------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', async () => {
  setupEventListeners();
  await loadPersistedState();
  await checkActiveTab();
});

// -------------------------------------------------------------------
// Event Listeners Setup
// -------------------------------------------------------------------
function setupEventListeners() {
  // Navigation & Alerts
  elements.btnOpenMaps.addEventListener('click', handleOpenGoogleMaps);

  // Core Actions
  elements.btnQuickScan.addEventListener('click', handleQuickScan);
  elements.btnAutoScroll.addEventListener('click', handleToggleAutoScroll);
  elements.btnStopScroll.addEventListener('click', handleStopAutoScroll);

  // Export Toolbar
  elements.btnExportCsv.addEventListener('click', handleExportCsv);
  elements.btnCopyJson.addEventListener('click', handleCopyJson);
  elements.btnClear.addEventListener('click', handleClearData);

  // Runtime Message Listener
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    handleRuntimeMessage(message, sender, sendResponse);
  });
}

// -------------------------------------------------------------------
// State Persistence & Synchronization
// -------------------------------------------------------------------
async function loadPersistedState() {
  try {
    const data = await chrome.storage.local.get([
      'mapLeadsPro_leads',
      'mapLeadsPro_searchQuery',
      'mapLeadsPro_isScrolling'
    ]);

    if (Array.isArray(data.mapLeadsPro_leads)) {
      capturedLeads = data.mapLeadsPro_leads;
    }
    if (data.mapLeadsPro_searchQuery) {
      activeSearchQuery = data.mapLeadsPro_searchQuery;
    }
    if (data.mapLeadsPro_isScrolling) {
      isAutoScrolling = true;
    }

    updateStats();
    renderLeadsPreview();
    updateAutoScrollUI(isAutoScrolling);
  } catch (error) {
    console.error('Error loading stored state:', error);
  }
}

async function persistState() {
  try {
    await chrome.storage.local.set({
      mapLeadsPro_leads: capturedLeads,
      mapLeadsPro_searchQuery: activeSearchQuery,
      mapLeadsPro_isScrolling: isAutoScrolling
    });
  } catch (error) {
    console.error('Error persisting state:', error);
  }
}

// -------------------------------------------------------------------
// Active Tab Detection & Content Script Injection
// -------------------------------------------------------------------
async function checkActiveTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.url) {
      setDisconnectedState('No Tab Active');
      return;
    }

    currentTabId = tab.id;
    const isGoogleMaps = tab.url.includes('google.com/maps') || tab.url.includes('maps.google.com');

    if (isGoogleMaps) {
      isMapsTab = true;
      setConnectedState();

      // Ensure content script is injected
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['scripts/content.js']
        });
      } catch (err) {
        // Content script might already be active or restricted
        console.log('Script injection check:', err.message);
      }

      // Query content script for current status
      try {
        const response = await chrome.tabs.sendMessage(tab.id, { action: 'GET_STATE' });
        if (response) {
          if (response.searchQuery) {
            activeSearchQuery = response.searchQuery;
            updateQueryBar(activeSearchQuery);
          }
          if (Array.isArray(response.leads) && response.leads.length > 0) {
            // Merge deduplicated leads
            mergeNewLeads(response.leads);
          }
          if (typeof response.isScrolling === 'boolean') {
            isAutoScrolling = response.isScrolling;
            updateAutoScrollUI(isAutoScrolling);
          }
        }
      } catch (e) {
        console.log('Content script handshake:', e.message);
      }
    } else {
      isMapsTab = false;
      setDisconnectedState('Open Google Maps');
    }
  } catch (error) {
    console.error('Check active tab error:', error);
    setDisconnectedState('Error');
  }
}

function setConnectedState() {
  elements.openMapsAlert.classList.add('hidden');
  elements.btnQuickScan.disabled = false;
  elements.btnAutoScroll.disabled = false;

  if (activeSearchQuery) {
    updateQueryBar(activeSearchQuery);
  }
}

function setDisconnectedState(label = 'Open Google Maps') {
  elements.openMapsAlert.classList.remove('hidden');
  elements.queryContainer.classList.add('hidden');
  elements.btnQuickScan.disabled = true;
  elements.btnAutoScroll.disabled = true;
}

function updateQueryBar(query) {
  if (query && query.trim().length > 0) {
    elements.queryText.textContent = query;
    elements.queryContainer.classList.remove('hidden');
  } else {
    elements.queryContainer.classList.add('hidden');
  }
}

// -------------------------------------------------------------------
// User Actions
// -------------------------------------------------------------------
async function handleOpenGoogleMaps() {
  try {
    // Check if an existing Google Maps tab is open
    const allTabs = await chrome.tabs.query({});
    const existingMapsTab = allTabs.find(t => t.url && (t.url.includes('google.com/maps') || t.url.includes('maps.google.com')));

    if (existingMapsTab) {
      await chrome.tabs.update(existingMapsTab.id, { active: true });
      if (existingMapsTab.windowId) {
        await chrome.windows.update(existingMapsTab.windowId, { focused: true });
      }
    } else {
      await chrome.tabs.create({ url: 'https://www.google.com/maps' });
    }
    window.close();
  } catch (error) {
    console.error('Failed to open Maps:', error);
  }
}

async function handleQuickScan() {
  if (!isMapsTab || !currentTabId) return;

  elements.btnQuickScan.disabled = true;
  showToast('⚡ Scanning visible results...', '⚡', 2000);

  try {
    const response = await chrome.tabs.sendMessage(currentTabId, { action: 'QUICK_SCAN' });
    if (response && response.success) {
      if (response.searchQuery) {
        activeSearchQuery = response.searchQuery;
        updateQueryBar(activeSearchQuery);
      }
      const addedCount = mergeNewLeads(response.leads || []);
      if (addedCount > 0) {
        showToast(`Captured ${addedCount} new leads! (Total: ${capturedLeads.length})`, '✓', 3000);
      } else {
        showToast(`No new leads found in visible view.`, 'ℹ', 2500);
      }
    } else {
      showToast('Could not find results feed. Ensure a search is active.', '⚠', 3000);
    }
  } catch (error) {
    console.error('Quick scan failed:', error);
    showToast('Failed to scan. Try refreshing Google Maps.', '⚠', 3000);
  } finally {
    elements.btnQuickScan.disabled = false;
  }
}

async function handleToggleAutoScroll() {
  if (!isMapsTab || !currentTabId) return;

  try {
    isAutoScrolling = true;
    updateAutoScrollUI(true);
    showToast('Auto-scroll initiated. Extracting leads...', '🔄', 2500);

    const response = await chrome.tabs.sendMessage(currentTabId, { action: 'START_AUTO_SCROLL' });
    if (!response || !response.success) {
      isAutoScrolling = false;
      updateAutoScrollUI(false);
      showToast(response?.message || 'Could not start auto-scroll. Ensure results are loaded.', '⚠', 3500);
    }
  } catch (error) {
    console.error('Auto scroll start error:', error);
    isAutoScrolling = false;
    updateAutoScrollUI(false);
    showToast('Communication error with Maps tab.', '⚠', 3000);
  }
}

async function handleStopAutoScroll() {
  if (!isMapsTab || !currentTabId) return;

  try {
    await chrome.tabs.sendMessage(currentTabId, { action: 'STOP_AUTO_SCROLL' });
    isAutoScrolling = false;
    updateAutoScrollUI(false);
    showToast('Auto-scroll stopped.', '⏹', 2500);
    await persistState();
  } catch (error) {
    console.error('Auto scroll stop error:', error);
    isAutoScrolling = false;
    updateAutoScrollUI(false);
  }
}

function updateAutoScrollUI(active) {
  if (active) {
    elements.primaryActionsGrid.classList.add('has-stop');
    elements.btnAutoScroll.classList.add('hidden');
    elements.btnStopScroll.classList.remove('hidden');
    elements.liveActivityBar.classList.remove('hidden');
    elements.activityStatusText.textContent = `Auto-scrolling... (${capturedLeads.length} leads)`;
  } else {
    elements.primaryActionsGrid.classList.remove('has-stop');
    elements.btnAutoScroll.classList.remove('hidden');
    elements.btnStopScroll.classList.add('hidden');
    elements.liveActivityBar.classList.add('hidden');
  }
}

// -------------------------------------------------------------------
// Runtime Message Receiver
// -------------------------------------------------------------------
function handleRuntimeMessage(message, sender, sendResponse) {
  if (!message || !message.action) return;

  switch (message.action) {
    case 'LEADS_UPDATED':
      if (message.searchQuery) {
        activeSearchQuery = message.searchQuery;
        updateQueryBar(activeSearchQuery);
      }
      if (Array.isArray(message.leads)) {
        mergeNewLeads(message.leads);
      }
      if (typeof message.isScrolling === 'boolean') {
        isAutoScrolling = message.isScrolling;
        updateAutoScrollUI(isAutoScrolling);
      }
      break;

    case 'SCROLL_PROGRESS':
      if (message.count !== undefined) {
        elements.activityStatusText.textContent = `Scraped ${message.count} leads...`;
      }
      break;

    case 'SCROLL_COMPLETED':
      isAutoScrolling = false;
      updateAutoScrollUI(false);
      persistState();
      showToast(`Finished! Total ${capturedLeads.length} leads collected.`, '🎉', 4000);
      break;

    case 'SCROLL_ERROR':
      isAutoScrolling = false;
      updateAutoScrollUI(false);
      showToast(message.message || 'Auto-scroll interrupted.', '⚠', 3500);
      break;
  }
}

// -------------------------------------------------------------------
// Lead Data Merging & Deduplication
// -------------------------------------------------------------------
function mergeNewLeads(newLeads) {
  let addedCount = 0;
  const existingKeys = new Set(
    capturedLeads.map(lead => generateLeadKey(lead))
  );

  for (const lead of newLeads) {
    const key = generateLeadKey(lead);
    if (!existingKeys.has(key)) {
      existingKeys.add(key);
      capturedLeads.push(lead);
      addedCount++;
    }
  }

  if (addedCount > 0 || capturedLeads.length > 0) {
    updateStats();
    renderLeadsPreview();
    persistState();

    // Request background badge update
    chrome.runtime.sendMessage({
      action: 'UPDATE_BADGE',
      count: capturedLeads.length
    }).catch(() => {});
  }

  return addedCount;
}

function generateLeadKey(lead) {
  if (lead.gmaps_url) {
    // Extract place ID or hex key from Google Maps URL
    const match = lead.gmaps_url.match(/!1s([^!]+)/);
    if (match && match[1]) return match[1];
  }
  return `${(lead.name || '').trim().toLowerCase()}_${(lead.address || '').trim().toLowerCase()}`;
}

// -------------------------------------------------------------------
// UI Statistics & Preview Rendering
// -------------------------------------------------------------------
function updateStats() {
  const total = capturedLeads.length;
  elements.statTotalLeads.textContent = total;
  elements.previewCountBadge.textContent = total;

  let phones = 0;
  let websites = 0;
  let ratingSum = 0;
  let ratingCount = 0;

  for (const lead of capturedLeads) {
    if (lead.phone && lead.phone !== 'N/A' && lead.phone.trim().length > 0) {
      phones++;
    }
    if (lead.website && lead.website !== 'N/A' && lead.website.trim().length > 0) {
      websites++;
    }
    const r = parseFloat(lead.rating);
    if (!isNaN(r) && r > 0) {
      ratingSum += r;
      ratingCount++;
    }
  }

  elements.statPhonesCount.textContent = phones;
  elements.statWebsitesCount.textContent = websites;

  if (ratingCount > 0) {
    elements.statAvgRating.textContent = (ratingSum / ratingCount).toFixed(1);
  } else {
    elements.statAvgRating.textContent = '-';
  }

  // Toggle export buttons state
  const hasData = total > 0;
  elements.btnExportCsv.disabled = !hasData;
  elements.btnCopyJson.disabled = !hasData;
  elements.btnClear.disabled = !hasData;
}

function renderLeadsPreview() {
  if (capturedLeads.length === 0) {
    elements.emptyState.classList.remove('hidden');
    elements.leadsList.classList.add('hidden');
    elements.leadsList.innerHTML = '';
    return;
  }

  elements.emptyState.classList.add('hidden');
  elements.leadsList.classList.remove('hidden');

  // Render recent leads first (up to last 100 for smooth DOM rendering)
  const fragment = document.createDocumentFragment();
  const leadsToDisplay = [...capturedLeads].reverse();

  for (const lead of leadsToDisplay) {
    const item = document.createElement('div');
    item.className = 'lead-item';

    const safeName = escapeHtml(lead.name || 'Unnamed Business');
    const safeRating = lead.rating ? `⭐ ${escapeHtml(lead.rating)}` : '';
    const safeReviews = lead.reviews_count ? `(${escapeHtml(lead.reviews_count)})` : '';
    
    // Validate category so that ratings or review counts (e.g. "4,7(41)", "5.0 (90)", "4.8", "(12)") never appear in the blue badge
    const isRatingOrReviews = !lead.category ||
      /^[0-9.,\s()]+$/.test(lead.category) ||
      /^[0-9.,]+\s*\([0-9,]+\)/.test(lead.category) ||
      /^[0-9.,]+\s*(?:stars?|звезд|зірок|avis)/i.test(lead.category);

    const safeCategory = (!isRatingOrReviews) ? escapeHtml(lead.category.trim()) : '';
    const safePhone = lead.phone ? escapeHtml(lead.phone) : '';
    const safeAddress = lead.address ? escapeHtml(lead.address) : 'No address provided';

    let ratingHtml = '';
    if (safeRating) {
      ratingHtml = `<span class="lead-rating-badge">${safeRating} ${safeReviews}</span>`;
    }

    let categoryHtml = '';
    if (safeCategory) {
      categoryHtml = `<span class="lead-category">${safeCategory}</span>`;
    }

    let phoneHtml = '';
    if (safePhone) {
      phoneHtml = `<span class="lead-phone">📞 ${safePhone}</span>`;
    }

    let linksHtml = '';
    if (lead.website) {
      linksHtml += `<a href="${escapeHtml(lead.website)}" target="_blank" class="lead-link-badge badge-web" title="Visit Website">🌐 Site</a>`;
    }
    if (lead.gmaps_url) {
      linksHtml += `<a href="${escapeHtml(lead.gmaps_url)}" target="_blank" class="lead-link-badge badge-gmaps" title="Open on Google Maps">📍 Maps</a>`;
    }

    item.innerHTML = `
      <div class="lead-row-top">
        <div class="lead-name" title="${safeName}">${safeName}</div>
        ${ratingHtml}
      </div>
      <div class="lead-row-mid">
        ${categoryHtml}
        ${phoneHtml}
      </div>
      <div class="lead-row-bottom">
        <div class="lead-address" title="${safeAddress}">${safeAddress}</div>
        <div class="lead-links">
          ${linksHtml}
        </div>
      </div>
    `;

    // Intercept clicks on links to open via chrome.tabs safely
    const links = item.querySelectorAll('a');
    links.forEach(a => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        chrome.tabs.create({ url: a.getAttribute('href') });
      });
    });

    fragment.appendChild(item);
  }

  elements.leadsList.innerHTML = '';
  elements.leadsList.appendChild(fragment);
}

// -------------------------------------------------------------------
// Export Handlers
// -------------------------------------------------------------------
async function handleExportCsv() {
  if (capturedLeads.length === 0) return;

  try {
    const csvContent = generateCsvString(capturedLeads);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const timestamp = new Date().toISOString().slice(0, 10);
    const sanitizedQuery = (activeSearchQuery || 'leads')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '_')
      .replace(/_+/g, '_')
      .slice(0, 30);
    const filename = `mapleads_${sanitizedQuery}_${timestamp}.csv`;

    // Trigger download via chrome.downloads API
    await chrome.downloads.download({
      url: url,
      filename: filename,
      saveAs: true
    });

    showToast(`Exported ${capturedLeads.length} leads to CSV!`, '📥', 3500);
  } catch (error) {
    console.error('CSV Export Error:', error);
    showToast('Failed to export CSV.', '⚠', 3000);
  }
}

function generateCsvString(leads) {
  const headers = [
    'Business Name',
    'Rating',
    'Reviews Count',
    'Category',
    'Address',
    'Phone',
    'Website',
    'Google Maps URL',
    'Scraped At'
  ];

  const escapeCsvCell = (val) => {
    if (val === null || val === undefined) return '""';
    const str = String(val);
    if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return `"${str}"`;
  };

  const rows = [headers.map(h => `"${h}"`).join(',')];

  for (const lead of leads) {
    const row = [
      escapeCsvCell(lead.name || ''),
      escapeCsvCell(lead.rating || ''),
      escapeCsvCell(lead.reviews_count || ''),
      escapeCsvCell(lead.category || ''),
      escapeCsvCell(lead.address || ''),
      escapeCsvCell(lead.phone || ''),
      escapeCsvCell(lead.website || ''),
      escapeCsvCell(lead.gmaps_url || ''),
      escapeCsvCell(lead.scraped_at || new Date().toISOString())
    ];
    rows.push(row.join(','));
  }

  // Prepend UTF-8 BOM for Microsoft Excel compatibility
  return '\uFEFF' + rows.join('\r\n');
}

async function handleCopyJson() {
  if (capturedLeads.length === 0) return;

  try {
    const jsonString = JSON.stringify(capturedLeads, null, 2);
    await navigator.clipboard.writeText(jsonString);
    showToast(`Copied ${capturedLeads.length} leads as JSON to clipboard!`, '📋', 3500);
  } catch (error) {
    console.error('Clipboard copy failed:', error);
    showToast('Failed to copy JSON to clipboard.', '⚠', 3000);
  }
}

async function handleClearData() {
  if (capturedLeads.length === 0) return;

  capturedLeads = [];
  activeSearchQuery = '';
  isAutoScrolling = false;

  await chrome.storage.local.remove([
    'mapLeadsPro_leads',
    'mapLeadsPro_searchQuery',
    'mapLeadsPro_isScrolling'
  ]);

  if (isMapsTab && currentTabId) {
    try {
      await chrome.tabs.sendMessage(currentTabId, { action: 'CLEAR_LEADS' });
    } catch (e) {}
  }

  // Reset icon badge
  chrome.runtime.sendMessage({ action: 'UPDATE_BADGE', count: 0 }).catch(() => {});

  updateStats();
  renderLeadsPreview();
  updateAutoScrollUI(false);
  elements.queryContainer.classList.add('hidden');
  showToast('All leads cleared.', '🗑️', 2500);
}

// -------------------------------------------------------------------
// Helper Utilities
// -------------------------------------------------------------------
let toastTimeout = null;
function showToast(message, icon = '✓', duration = 3000) {
  if (toastTimeout) {
    clearTimeout(toastTimeout);
  }

  elements.toastIcon.textContent = icon;
  elements.toastMessage.textContent = message;
  elements.toastNotification.classList.remove('hidden');

  toastTimeout = setTimeout(() => {
    elements.toastNotification.classList.add('hidden');
  }, duration);
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
