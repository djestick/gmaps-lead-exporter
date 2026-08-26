# Chrome Web Store Listing - MapLeads Pro

## Store Metadata

- **Name**: MapLeads Pro - Google Maps Lead Extractor
- **Summary**: Instantly extract business leads, phone numbers, websites, ratings, and addresses from Google Maps into CSV.
- **Category**: Productivity / Search Tools
- **Version**: 1.0.0
- **Supported Browsers**: Google Chrome, Microsoft Edge, Brave, Opera, Vivaldi (Manifest V3)

---

## Detailed Description

MapLeads Pro is a lightweight, privacy-focused lead generation tool for Chromium browsers. Instantly extract local business contacts, phone numbers, verified websites, review ratings, categories, and addresses directly from Google Maps search results into cleanly formatted CSV and JSON files.

### Key Capabilities:
- **⚡ 1-Click Quick Scan**: Scrapes all places currently visible on the Google Maps screen.
- **🔄 Auto-Scroll & Scrape**: Smoothly scrolls the search feed with natural pacing to extract every lazy-loaded listing.
- **📊 Comprehensive Data Extraction**:
  - Business Name & Category
  - Average Star Rating & Total Review Count
  - Cleaned Phone Numbers
  - Direct Website URLs (tracking redirects removed)
  - Full Physical Address
  - Direct Google Maps Place URL
- **📥 One-Click Export**:
  - Export to Microsoft Excel / Google Sheets compatible CSV with UTF-8 BOM encoding.
  - Copy structured JSON data directly to clipboard.
- **🔒 Pure Client-Side Privacy**: Runs 100% locally in your browser. No external servers, no tracking, and zero API subscriptions required.

---

## Permissions Justification

| Permission | Reason / Justification |
| :--- | :--- |
| `activeTab` | Required to detect the active Google Maps search results tab when the user opens the popup. |
| `scripting` | Required to inject the extraction content script into Google Maps search pages. |
| `storage` | Required to save captured leads locally so data persists across popup re-opens. |
| `downloads` | Required to trigger the CSV file download to the user's local downloads folder. |
| `tabs` | Required to identify whether the active tab is Google Maps and to open Google Maps when the user clicks the shortcut. |
| `host_permissions` (`*://*.google.com/maps/*`) | Required to read and parse public business search listings on Google Maps DOM. |

---

## Privacy Disclosures

- **Data Collection**: None. The extension does not collect, transmit, or sell any personal data or browsing history to any third-party servers or external services.
- **Data Storage**: All extracted business contact information remains strictly on the user's local machine inside `chrome.storage.local`.
- **Remote Code**: No remote scripts, analytics trackers, or eval calls are used. Manifest V3 compliant.
