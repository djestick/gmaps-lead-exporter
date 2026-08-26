# MapLeads Pro - Google Maps Lead Extractor

> **MapLeads Pro** is a modern, lightweight, client-side Chromium Extension (Manifest V3) designed to instantly extract business leads, phone numbers, verified website URLs, star ratings, reviews count, categories, and physical addresses from Google Maps search results directly into CSV or JSON.

<p align="center">
  <img src="assets/screenshot.png" alt="MapLeads Pro Extension in Action on Google Maps" width="100%" />
</p>

---

## 🌟 Key Features

- **⚡ Quick Scan**: Instantly parses and extracts all currently loaded business cards in your active Google Maps view.
- **🔄 Auto-Scroll & Scrape**: Recursively scrolls the Google Maps results feed container with organic jitter (500–800ms delays) to scrape every lazy-loaded listing until completion or stopped.
- **🎯 Smart Extraction Engine**:
  - Business Name / Title
  - Star Rating & Review Count
  - Business Category / Industry
  - Formatted Address
  - Phone Numbers (International & Domestic Regex pattern matching)
  - Direct Website Link (with Google redirect cleaner)
  - Direct Google Maps Link
- **📥 One-Click Export**:
  - **CSV Export**: Clean RFC-4180 spreadsheet with UTF-8 BOM encoding for Microsoft Excel & Google Sheets.
  - **Copy JSON**: Instant clipboard copy with toast confirmation.
- **🔒 100% Privacy & Zero API Keys**: Runs entirely within your browser DOM. No external servers, no tracking, and zero API subscriptions required.
- **☀️ Clean Light Theme**: Elegant UI crafted with pure white (`#FFFFFF`) surfaces, subtle slate borders, and royal blue accents.

---

## 🚀 Quick Start & Installation

### Step 1: Clone or Download the Project
The extension files are located in `/Users/sviatoslav/projects/gmaps-lead-exporter`.

### Step 2: Enable Developer Mode in Your Browser

#### Google Chrome / Brave:
1. Open your browser and navigate to `chrome://extensions` (or `brave://extensions`).
2. Toggle the **Developer mode** switch in the top right corner.
3. Click the **Load unpacked** button.
4. Select the directory: `/Users/sviatoslav/projects/gmaps-lead-exporter`.

#### Microsoft Edge:
1. Navigate to `edge://extensions`.
2. Toggle **Developer mode** on the left navigation sidebar.
3. Click **Load unpacked** and select the `/Users/sviatoslav/projects/gmaps-lead-exporter` folder.

### Step 3: Pin the Extension
Click the puzzle icon (Extensions) in your browser toolbar and pin **MapLeads Pro** for fast 1-click access.

---

## 📖 How to Extract Leads

1. **Open Google Maps**: Go to [https://www.google.com/maps](https://www.google.com/maps).
2. **Perform a Search**: Type any business niche and location into the search bar, for example:
   - `Dental clinics in New York`
   - `Real estate agencies in Miami`
   - `Italian restaurants in Chicago`
   - `Plumbers in Austin, TX`
3. **Open MapLeads Pro**: Click the extension icon in your browser toolbar.
4. **Extract Leads**:
   - Click **⚡ Quick Scan** to extract all places currently visible on the page.
   - Or click **🔄 Auto-Scroll & Scrape** to let the extension automatically scroll down through all results until the end of the list. Click **⏹ Stop** at any time.
5. **Export Your Data**:
   - Click **📥 Export CSV** to download a spreadsheet file.
   - Click **📋 Copy JSON** to paste the structured dataset into any tool.

---

## 📊 CSV Export Columns

The exported CSV file includes the following columns:

| Column Header | Description | Example |
| :--- | :--- | :--- |
| `Business Name` | Name of the business or establishment | `Manhattan Dental Spa` |
| `Rating` | Average Google Maps review rating | `4.9` |
| `Reviews Count` | Total number of published reviews | `342` |
| `Category` | Primary business category | `Dentist` |
| `Address` | Physical street address and area | `200 Madison Ave, New York, NY 10016` |
| `Phone` | Business telephone number | `+1 212-683-2530` |
| `Website` | Official website URL (unwrapped from redirects) | `https://manhattandentalspa.com` |
| `Google Maps URL` | Direct URL to the place on Google Maps | `https://www.google.com/maps/place/...` |
| `Scraped At` | ISO timestamp of extraction | `2026-08-26T15:30:00.000Z` |

---

## 📁 Project Directory Structure

```
gmaps-lead-exporter/
├── manifest.json            # Manifest V3 Extension Configuration
├── CHROMEWEBSTORE.md        # Chrome Web Store submission & permissions guide
├── README.md                # Documentation & Setup Guide
├── popup/
│   ├── popup.html           # Light-themed Popup UI
│   ├── popup.js             # UI Controller & Data Synchronizer
│   └── popup.css            # Light theme styling & micro-animations
├── scripts/
│   ├── content.js           # Google Maps DOM Extraction Engine & Auto-Scroller
│   └── background.js        # Service Worker & Badge Manager
└── icons/
    ├── icon.svg             # Source Vector SVG Icon
    ├── icon16.png           # 16x16 Toolbar Icon
    ├── icon48.png           # 48x48 Extension Management Icon
    ├── icon128.png          # 128x128 Web Store Icon
    └── generate_icons.py    # Icon generator script
```

---

## 🛠️ Troubleshooting & Tips

- **Status shows "⚪ Open Google Maps"**:
  Make sure you are on a Google Maps search results tab (`https://www.google.com/maps/...`). Click the "Open Google Maps" button in the popup to jump directly to Maps.
- **No leads captured on Quick Scan**:
  Wait for the Google Maps left-hand sidebar search results to finish loading before scanning.
- **Handling Large Searches**:
  Google Maps returns up to ~120 listings per search viewport. To gather hundreds of leads in a large city, zoom into specific neighborhoods (e.g. "Dentists in Brooklyn", "Dentists in Queens", "Dentists in Manhattan") and run Auto-Scroll on each.

---

## 📄 License
MIT License. Free for personal and commercial lead generation workflows.
