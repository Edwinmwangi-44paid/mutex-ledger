from typing import Optional
import httpx
from fastapi import APIRouter, Query

router = APIRouter(prefix="/market", tags=["Market Data Gateway"])

FOREX_AND_STOCKS = {
    "EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD", "USDCHF", "NZDUSD",
    "XAUUSD", "XAGUSD", "AAPL", "NVDA", "TSLA", "MSFT", "AMZN", "GOOGL", "META", "SPY", "QQQ", "US30",
}

YAHOO_SYMBOL_MAP = {
    "XAUUSD": "GC=F",
    "XAGUSD": "SI=F",
    "US30": "^DJI",
}


def _resolve_binance_pair(symbol: str) -> Optional[str]:
    upper = symbol.upper().strip()
    if upper in FOREX_AND_STOCKS:
        return None
    if upper.endswith("USDT"):
        return upper
    if upper.endswith("USD") and len(upper) > 3:
        return f"{upper[:-3]}USDT"
    if upper.isalnum() and 2 <= len(upper) <= 6:
        return f"{upper}USDT"
    return None


def _resolve_yahoo_symbol(symbol: str) -> str:
    upper = symbol.upper().strip()
    if upper in YAHOO_SYMBOL_MAP:
        return YAHOO_SYMBOL_MAP[upper]
    if len(upper) == 6 and (upper.endswith("USD") or upper.endswith("JPY") or upper.endswith("EUR") or upper.endswith("GBP")):
        return f"{upper}=X"
    return upper


@router.get("/bars")
async def get_market_bars(
    symbol: str = Query(..., description="Asset symbol e.g. BTCUSD, GBPUSD, AAPL"),
    interval: str = Query("1h", description="1m, 5m, 15m, 1h, 4h, 1D, 1W"),
    limit: int = Query(500, ge=10, le=1000),
    end_time: Optional[int] = Query(None, description="Unix timestamp in seconds for pagination"),
):
    """
    Unified Market Data Gateway: normalizes Crypto (Binance) and Forex/Stocks/Gold (Yahoo Finance)
    into standard TradingView OHLCV bars.
    """
    binance_pair = _resolve_binance_pair(symbol)
    interval_map = {
        "1m": "1m", "5m": "5m", "15m": "15m",
        "1h": "1h", "4h": "4h", "1D": "1d", "1d": "1d", "1W": "1w", "1w": "1w",
    }
    norm_interval = interval_map.get(interval, "1h")

    async with httpx.AsyncClient(timeout=12.0) as client:
        if binance_pair:
            params: dict = {"symbol": binance_pair, "interval": norm_interval, "limit": limit}
            if end_time:
                params["endTime"] = end_time * 1000 - 1
            res = await client.get("https://api.binance.com/api/v3/klines", params=params)
            if res.status_code == 200:
                raw = res.json()
                return [
                    {
                        "time": int(k[0] // 1000),
                        "open": float(k[1]),
                        "high": float(k[2]),
                        "low": float(k[3]),
                        "close": float(k[4]),
                        "volume": float(k[5]),
                    }
                    for k in raw
                ]
            return []

        # Forex, Gold, Stocks, Indices via Yahoo Finance
        yf_symbol = _resolve_yahoo_symbol(symbol)
        yf_interval_map = {
            "1m": "1m", "5m": "5m", "15m": "15m",
            "1h": "60m", "4h": "60m", "1d": "1d", "1w": "1wk",
        }
        yf_range_map = {
            "1m": "5d", "5m": "1mo", "15m": "1mo",
            "60m": "6mo", "1d": "2y", "1wk": "5y",
        }
        yf_int = yf_interval_map.get(norm_interval, "60m")
        yf_range = yf_range_map.get(yf_int, "6mo")
        url = f"https://query1.finance.yahoo.com/v8/finance/chart/{yf_symbol}"
        res = await client.get(
            url,
            params={"interval": yf_int, "range": yf_range},
            headers={"User-Agent": "Mozilla/5.0"},
        )
        if res.status_code != 200:
            return []

        data = res.json()
        result = (data.get("chart") or {}).get("result") or []
        if not result:
            return []

        timestamps = result[0].get("timestamp") or []
        quote = ((result[0].get("indicators") or {}).get("quote") or [{}])[0]
        opens = quote.get("open") or []
        highs = quote.get("high") or []
        lows = quote.get("low") or []
        closes = quote.get("close") or []
        volumes = quote.get("volume") or []

        bars = []
        for i, t in enumerate(timestamps):
            o = opens[i] if i < len(opens) else None
            h = highs[i] if i < len(highs) else None
            l = lows[i] if i < len(lows) else None
            c = closes[i] if i < len(closes) else None
            v = volumes[i] if i < len(volumes) else 0
            if None in (o, h, l, c):
                continue
            if end_time and int(t) >= end_time:
                continue
            bars.append({
                "time": int(t),
                "open": float(o),
                "high": float(h),
                "low": float(l),
                "close": float(c),
                "volume": float(v or 0),
            })
        return bars[-limit:]
