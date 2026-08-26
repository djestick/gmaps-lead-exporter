/**
 * MapLeads Pro - Background Service Worker (Manifest V3)
 * Manages extension badge, storage events, and background tasks.
 */

// Initialize badge settings on install or startup
chrome.runtime.onInstalled.addListener(async (details) => {
  try {
    await chrome.action.setBadgeBackgroundColor({ color: '#2563EB' });
    const data = await chrome.storage.local.get('mapLeadsPro_leads');
    const count = Array.isArray(data.mapLeadsPro_leads) ? data.mapLeadsPro_leads.length : 0;
    await updateBadge(count);
  } catch (error) {
    console.error('Service worker initialization error:', error);
  }
});

chrome.runtime.onStartup.addListener(async () => {
  try {
    const data = await chrome.storage.local.get('mapLeadsPro_leads');
    const count = Array.isArray(data.mapLeadsPro_leads) ? data.mapLeadsPro_leads.length : 0;
    await updateBadge(count);
  } catch (error) {
    console.error('Service worker startup error:', error);
  }
});

// -------------------------------------------------------------------
// Runtime Message Listener
// -------------------------------------------------------------------
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.action) return false;

  if (message.action === 'UPDATE_BADGE') {
    (async () => {
      try {
        await updateBadge(message.count || 0);
        sendResponse({ success: true });
      } catch (err) {
        sendResponse({ success: false, error: err.message });
      }
    })();
    return true; // Keep message channel open for async response
  }

  if (message.action === 'LEADS_UPDATED') {
    (async () => {
      try {
        const count = Array.isArray(message.leads) ? message.leads.length : 0;
        await updateBadge(count);
        // Persist leads and scroll state to storage
        await chrome.storage.local.set({
          mapLeadsPro_leads: message.leads,
          mapLeadsPro_searchQuery: message.searchQuery || '',
          mapLeadsPro_isScrolling: !!message.isScrolling
        });
        sendResponse({ success: true });
      } catch (err) {
        sendResponse({ success: false, error: err.message });
      }
    })();
    return true;
  }

  if (message.action === 'SCROLL_COMPLETED') {
    (async () => {
      try {
        await chrome.storage.local.set({ mapLeadsPro_isScrolling: false });
        sendResponse({ success: true });
      } catch (err) {
        sendResponse({ success: false, error: err.message });
      }
    })();
    return true;
  }

  return false;
});

// -------------------------------------------------------------------
// Helper Functions
// -------------------------------------------------------------------
async function updateBadge(count) {
  try {
    if (typeof count === 'number' && count > 0) {
      const badgeText = count > 999 ? '999+' : String(count);
      await chrome.action.setBadgeText({ text: badgeText });
      await chrome.action.setBadgeBackgroundColor({ color: '#2563EB' });
    } else {
      await chrome.action.setBadgeText({ text: '' });
    }
  } catch (e) {
    console.error('Failed to update action badge:', e);
  }
}
