import { useState, useEffect, useCallback, useRef } from 'react';

export interface CandlePoint {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface VolumePoint {
  time: number;
  value: number;
  color: string;
}

export interface EmaPoint {
  time: number;
  value: number;
}

export type WsStatus = 'OPEN' | 'CONNECTING' | 'CLOSED';

const FOREX_AND_STOCKS = new Set([
  'EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD',
  'XAUUSD', 'XAGUSD', 'AAPL', 'NVDA', 'TSLA', 'MSFT', 'AMZN', 'GOOGL', 'META', 'SPY', 'QQQ',
]);

function resolveBinancePair(symbol: string): string | null {
  const upper = symbol.toUpperCase().trim();
  if (FOREX_AND_STOCKS.has(upper)) return null;
  if (upper.endsWith('USDT')) return upper;
  if (upper.endsWith('USD') && upper.length > 3) return `${upper.slice(0, -3)}USDT`;
  if (/^[A-Z0-9]{2,6}$/.test(upper)) return `${upper}USDT`;
  return null;
}

const BINANCE_INTERVAL_MAP: Record<string, string> = {
  '1m': '1m',
  '5m': '5m',
  '15m': '15m',
  '1h': '1h',
  '4h': '4h',
  '1d': '1d',
  '1D': '1d',
  '1W': '1w',
  '1w': '1w',
};

function calculateEMA(candles: CandlePoint[], period = 20): EmaPoint[] {
  if (candles.length === 0) return [];
  const k = 2 / (period + 1);
  const result: EmaPoint[] = [];
  let ema = candles[0].close;

  for (let i = 0; i < candles.length; i++) {
    const close = candles[i].close;
    ema = i === 0 ? close : close * k + ema * (1 - k);
    result.push({ time: candles[i].time, value: Number(ema.toFixed(4)) });
  }
  return result;
}

const rawApiUrl = (import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const API_BASE = rawApiUrl
  ? (rawApiUrl.endsWith('/api/v1') ? rawApiUrl : `${rawApiUrl}/api/v1`)
  : 'http://127.0.0.1:8000/api/v1';

export function useMarketData(symbol: string, interval: string) {
  const [candles, setCandles] = useState<CandlePoint[]>([]);
  const [volumes, setVolumes] = useState<VolumePoint[]>([]);
  const [ema20, setEma20] = useState<EmaPoint[]>([]);
  const [wsStatus, setWsStatus] = useState<WsStatus>('CONNECTING');
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const wsRef = useRef<WebSocket | null>(null);
  const isLoadingHistoryRef = useRef(false);
  const hasMoreHistoryRef = useRef(true);
  const candlesRef = useRef<CandlePoint[]>([]);
  candlesRef.current = candles;

  const retry = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  const loadMoreHistory = useCallback(async () => {
    const binancePair = resolveBinancePair(symbol);
    const binanceInterval = BINANCE_INTERVAL_MAP[interval] || '1h';
    const current = candlesRef.current;

    if (!binancePair || isLoadingHistoryRef.current || !hasMoreHistoryRef.current || current.length === 0) {
      return;
    }

    isLoadingHistoryRef.current = true;
    try {
      const oldestTimeMs = current[0].time * 1000 - 1;
      const res = await fetch(
        `https://api.binance.com/api/v3/klines?symbol=${binancePair}&interval=${binanceInterval}&limit=500&endTime=${oldestTimeMs}`
      );
      if (!res.ok) return;
      const raw: any[] = await res.json();
      if (!raw || raw.length === 0) {
        hasMoreHistoryRef.current = false;
        return;
      }

      const olderCandles: CandlePoint[] = raw.map((k) => ({
        time: Math.floor(k[0] / 1000),
        open: parseFloat(k[1]),
        high: parseFloat(k[2]),
        low: parseFloat(k[3]),
        close: parseFloat(k[4]),
      }));
      const olderVolumes: VolumePoint[] = raw.map((k) => {
        const open = parseFloat(k[1]);
        const close = parseFloat(k[4]);
        return {
          time: Math.floor(k[0] / 1000),
          value: parseFloat(k[5]),
          color: close >= open ? 'rgba(8, 153, 129, 0.5)' : 'rgba(242, 54, 69, 0.5)',
        };
      });

      setCandles((prev) => {
        const merged = [...olderCandles, ...prev];
        setEma20(calculateEMA(merged, 20));
        return merged;
      });
      setVolumes((prev) => [...olderVolumes, ...prev]);
    } catch {
      /* ignore transient backfill error */
    } finally {
      isLoadingHistoryRef.current = false;
    }
  }, [symbol, interval]);

  useEffect(() => {
    let cancelled = false;
    hasMoreHistoryRef.current = true;
    isLoadingHistoryRef.current = false;
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    const binancePair = resolveBinancePair(symbol);
    const binanceInterval = BINANCE_INTERVAL_MAP[interval] || '1h';

    const loadCrypto = async (pair: string) => {
      setWsStatus('CONNECTING');
      setError(null);
      try {
        const res = await fetch(
          `${API_BASE}/market/bars?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}&limit=500`
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const raw: Array<{ time: number; open: number; high: number; low: number; close: number; volume: number }> = await res.json();
        if (cancelled) return;

        const parsedCandles: CandlePoint[] = raw.map((k) => ({
          time: k.time,
          open: k.open,
          high: k.high,
          low: k.low,
          close: k.close,
        }));
        const parsedVolumes: VolumePoint[] = raw.map((k) => ({
          time: k.time,
          value: k.volume,
          color: k.close >= k.open ? 'rgba(8, 153, 129, 0.5)' : 'rgba(242, 54, 69, 0.5)',
        }));

        setCandles(parsedCandles);
        setVolumes(parsedVolumes);
        setEma20(calculateEMA(parsedCandles, 20));
        if (!binancePair) {
          setWsStatus('OPEN');
          return;
        }

        const ws = new WebSocket(
          `wss://stream.binance.com:9443/ws/${pair.toLowerCase()}@kline_${binanceInterval}`
        );
        wsRef.current = ws;

        ws.onopen = () => {
          if (!cancelled) setWsStatus('OPEN');
        };
        ws.onclose = () => {
          if (!cancelled) setWsStatus('CLOSED');
        };
        ws.onerror = () => {
          if (!cancelled) setWsStatus('CLOSED');
        };
        ws.onmessage = (event) => {
          if (cancelled) return;
          try {
            const msg = JSON.parse(event.data);
            const k = msg?.k;
            if (!k) return;
            const point: CandlePoint = {
              time: Math.floor(k.t / 1000),
              open: parseFloat(k.o),
              high: parseFloat(k.h),
              low: parseFloat(k.l),
              close: parseFloat(k.c),
            };
            const volPoint: VolumePoint = {
              time: point.time,
              value: parseFloat(k.v),
              color: point.close >= point.open ? 'rgba(8, 153, 129, 0.5)' : 'rgba(242, 54, 69, 0.5)',
            };

            setCandles((prev) => {
              const next = [...prev];
              const lastIdx = next.length - 1;
              if (lastIdx >= 0 && next[lastIdx].time === point.time) {
                next[lastIdx] = point;
              } else {
                next.push(point);
              }
              setEma20(calculateEMA(next, 20));
              return next;
            });

            setVolumes((prev) => {
              const next = [...prev];
              const lastIdx = next.length - 1;
              if (lastIdx >= 0 && next[lastIdx].time === volPoint.time) {
                next[lastIdx] = volPoint;
              } else {
                next.push(volPoint);
              }
              return next;
            });
          } catch {
            /* ignore malformed tick - this is just there to catch the error */
          }
        };
      } catch (err: any) {
        if (!cancelled) {
          setError(err?.message || 'Failed to load market data');
          setWsStatus('CLOSED');
        }
      }
    };

    const loadFinnhub = async () => {
      const apiKey = import.meta.env.VITE_FINNHUB_API_KEY;
      if (!apiKey) {
        setWsStatus('CLOSED');
        setError('VITE_FINNHUB_API_KEY not configured for non-crypto assets');
        return;
      }
      setWsStatus('CONNECTING');
      setError(null);

      const resolutionMap: Record<string, string> = {
        '1m': '1',
        '5m': '5',
        '15m': '15',
        '1h': '60',
        '4h': '240',
        '1d': 'D',
        '1D': 'D',
        '1W': 'W',
        '1w': 'W',
      };
      const resolution = resolutionMap[interval] || '60';
      const isForexOrMetal =
        upper.length === 6 &&
        (upper.endsWith('USD') || upper.endsWith('JPY') || upper.endsWith('EUR') || upper.endsWith('GBP'));
      const fhSymbol = isForexOrMetal ? `OANDA:${upper.slice(0, 3)}_${upper.slice(3)}` : upper;
      const endpoint = isForexOrMetal ? 'forex/candle' : 'stock/candle';

      const nowSec = Math.floor(Date.now() / 1000);
      const secPerBar = resolution === 'D' ? 86400 : resolution === 'W' ? 604800 : Number(resolution) * 60;
      const fromSec = nowSec - secPerBar * 500;

      try {
        const res = await fetch(// this api end point points directly to finhub via proxy server
          `https://finnhub.io/api/v1/${endpoint}?symbol=${encodeURIComponent(fhSymbol)}&resolution=${resolution}&from=${fromSec}&to=${nowSec}&token=${apiKey}`
        );
        if (res.ok && !cancelled) {
          const data = await res.json();
          if (data.s === 'ok' && Array.isArray(data.t)) {
            const parsedCandles: CandlePoint[] = data.t.map((t: number, i: number) => ({
              time: t,
              open: data.o[i],
              high: data.h[i],
              low: data.l[i],
              close: data.c[i],
            }));
            const parsedVolumes: VolumePoint[] = data.t.map((t: number, i: number) => ({
              time: t,
              value: data.v?.[i] || 0,
              color: data.c[i] >= data.o[i] ? 'rgba(8, 153, 129, 0.5)' : 'rgba(242, 54, 69, 0.5)',
            }));
            setCandles(parsedCandles);
            setVolumes(parsedVolumes);
            setEma20(calculateEMA(parsedCandles, 20));
          }
        }
      } catch {
        /* ignore REST error and still connect WS */
      }

      const ws = new WebSocket(`wss://ws.finnhub.io?token=${apiKey}`);
      wsRef.current = ws;
      ws.onopen = () => {
        if (!cancelled) {
          setWsStatus('OPEN');
          ws.send(JSON.stringify({ type: 'subscribe', symbol: fhSymbol }));
        }
      };
      ws.onmessage = (event) => {
        if (cancelled) return;
        try {
          const msg = JSON.parse(event.data);
          const trade = msg?.data?.[0];
          if (!trade || typeof trade.p !== 'number') return;
          const price = trade.p;
          setCandles((prev) => {
            if (prev.length === 0) return prev;
            const next = [...prev];
            const last = { ...next[next.length - 1] };
            last.close = price;
            last.high = Math.max(last.high, price);
            last.low = Math.min(last.low, price);
            next[next.length - 1] = last;
            setEma20(calculateEMA(next, 20));
            return next;
          });
        } catch {
          /* ignore */
        }
      };
      ws.onclose = () => {
        if (!cancelled) setWsStatus('CLOSED');
      };
      ws.onerror = () => {
        if (!cancelled) setWsStatus('CLOSED');
      };
    };

    if (binancePair) {
      loadCrypto(binancePair);
    } else {
      loadCrypto(upper);
      if (import.meta.env.VITE_FINNHUB_API_KEY) {
        loadFinnhub();
      }
    }

    return () => {
      cancelled = true;
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [symbol, interval, reloadNonce]);

  return {
    candles,
    volumes,
    ema20,
    latestCandle: candles.length > 0 ? candles[candles.length - 1] : null,
    wsStatus,
    error,
    retry,
    loadMoreHistory,
  };
}
