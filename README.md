<p align="center">
  <img src="client/public/icon-192x192.png" alt="PesaFlip Logo" width="96" height="96" />
</p>

<h1 align="center">PesaFlip — Intelligence, Sports & Media</h1>

<p align="center">
  Real-time Sports AI Predictions, TradingView Superchart Market Intelligence, and Entertainment Discovery — available on Web and Android.
</p>

---

## 📱 Download Android App

You can download the latest Android APK directly from **GitHub Releases**:

👉 **[Download `pesaflip-android.apk` (Latest Release)](https://github.com/Edwinmwangi-44paid/mutex-ledger/releases/tag/android-latest)**

Every push to `main` automatically builds and publishes an updated APK via [GitHub Actions](.github/workflows/android-apk.yml).

---

## ✨ Features

- **TradingView Superchart Terminal**:
  - Powered by `lightweight-charts` with live Finnhub & Binance WebSocket feeds.
  - Interactive timeframes (`1m`, `5m`, `15m`, `1h`, `4h`, `1D`, `1W`), chart styles (Candlesticks, Hollow Candles, Line, Area), and technical overlays (EMA 20, SMA 50, Bollinger Bands).
  - Drawing toolbar (Trend Line, Horizontal Ray, Fibonacci Retracement, Brush, Text, Long/Short Risk-Reward, Ruler) with Undo/Redo, Magnet snap, Lock, and PNG Snapshot export.
  - Collapsible live Watchlist & Asset Inspector.
- **Sports AI Predictions**:
  - Live match center, probabilistic AI predictions, and detailed match analytics.
- **Entertainment & Media Discovery**:
  - Curated media discovery and trending entertainment feeds.
- **PWA & Native Android**:
  - Installable as a Progressive Web App (`manifest.json`) or native Android APK via Capacitor.

---

## 🛠 Tech Stack

- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS v4, `lightweight-charts`, Lucide Icons
- **Mobile**: Capacitor (`@capacitor/android`)
- **Backend**: Python, FastAPI, SQLAlchemy, PostgreSQL / SQLite
- **CI/CD**: GitHub Actions (automated Android APK builds & releases)

---

## 📂 Project Structure

```text
mutex-ledger/
├── .github/workflows/
│   └── android-apk.yml      # Automated Android APK build & GitHub Release
├── client/
│   ├── android/             # Capacitor native Android project
│   ├── public/              # App icons, favicons & PWA manifest.json
│   ├── src/
│   │   ├── components/
│   │   │   ├── tradingview/ # Superchart Terminal components
│   │   │   ├── crypto/      # Market Intelligence Hub
│   │   │   ├── sports/      # Sports Match Center
│   │   │   └── ...
│   │   └── App.tsx
│   ├── capacitor.config.ts
│   └── package.json
└── server/                  # FastAPI backend
```

---

## 🚀 Local Development

### 1. Backend (`server/`)

```bash
cd server
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (`client/`)

```bash
cd client
npm install
npm run dev
```

### 3. Sync Android Project

```bash
cd client
npm run build
npx cap sync android
```
