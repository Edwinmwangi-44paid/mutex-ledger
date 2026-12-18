import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  TrendingUp,
  Search,
  Star,
  ArrowUpRight,
  ArrowDownRight,
  BarChart2,
  LineChart as LineIcon,
  Activity,
  Layers,
  Loader2,
  Maximize2,
  Sparkles,
  Bot,
  ChevronRight,
  MessageSquare,
} from 'lucide-react';
import { FinnhubClient, FinnhubTrade } from '../../services/finnhubClient';
import { SuperchartTerminal } from '../tradingview/SuperchartTerminal';
import { MarketAIChatModal } from './MarketAIChatModal';

interface CryptoIntelligenceHubProps {
  apiBase: string;
}

export const CryptoIntelligenceHub: React.FC<CryptoIntelligenceHubProps> = ({ apiBase }) => {
  const navigate = useNavigate();
  const [overview, setOverview] = useState<any>(null);
  const [coins, setCoins] = useState<any[]>([]);
  const [selectedCoin, setSelectedCoin] = useState<any>(null);
  const [chartData, setChartData] = useState<any>(null);
  const [aiInsight, setAiInsight] = useState<any>(null);
  const [loadingInsight, setLoadingInsight] = useState<boolean>(false);
  const [timeframe, setTimeframe] = useState<string>('7d');
  const [activeTab, setActiveTab] = useState<'all' | 'crypto' | 'stocks' | 'forex'>('all');
  const [chartType, setChartType] = useState<'line' | 'candlestick'>('candlestick');
  const [showIndicators, setShowIndicators] = useState<boolean>(true);
  const [hoveredCandle, setHoveredCandle] = useState<any>(null);
  const [search, setSearch] = useState<string>('');
  const [loadingInitial, setLoadingInitial] = useState<boolean>(true);
  const [loadingChart, setLoadingChart] = useState<boolean>(false);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [, setPage] = useState<number>(1);
  const [hasMore, setHasMore] = useState<boolean>(true);
  const [isTradingModalOpen, setIsTradingModalOpen] = useState<boolean>(false);
  const [isAIChatOpen, setIsAIChatOpen] = useState<boolean>(false);

  const [watchlist, setWatchlist] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('pesaflip_crypto_watchlist') || '["bitcoin", "aapl", "eur-usd"]');
    } catch {
      return ['bitcoin', 'aapl', 'eur-usd'];
    }
  });

  const leftColRef = useRef<HTMLDivElement>(null);
  const [rightColHeight, setRightColHeight] = useState<number | undefined>(undefined);

  // Sync right asset container height to left column's exact natural height
  useEffect(() => {
    if (!leftColRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.height > 0) {
          // Sync height matching left column exactly
          setRightColHeight(Math.round(entry.target.getBoundingClientRect().height));
        }
      }
    });

    observer.observe(leftColRef.current);
    return () => observer.disconnect();
  }, [selectedCoin, aiInsight, loadingInsight, chartData]);

  const finnhubClientRef = useRef<FinnhubClient | null>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    fetchInitialData();

    // Permanent WebSocket streaming for high-frequency crypto & stock updates
    const client = new FinnhubClient({
      apiKey: 'dbpjv1hr01qr0r9nu7dgdbpjv1hr01qr0r9nu7e0',
      autoSubscribeTickers: [
        'BINANCE:BTCUSDT',
        'BINANCE:ETHUSDT',
        'BINANCE:SOLUSDT',
        'BINANCE:XRPUSDT',
        'BINANCE:BNBUSDT',
        'BINANCE:DOGEUSDT',
        'BINANCE:ADAUSDT',
        'BINANCE:AVAXUSDT',
        'BINANCE:LINKUSDT',
        'BINANCE:SUIUSDT',
        'AAPL',
        'NVDA',
        'MSFT',
        'AMZN',
        'GOOGL',
        'TSLA',
        'BINANCE:PAXGUSDT',
      ],
      onTrade: (trade: FinnhubTrade) => {
        handleIncomingTrade(trade);
      },
    });

    finnhubClientRef.current = client;

    // Fast-polling interval for live forex & commodity quotes (every 8 seconds)
    const quotePollInterval = setInterval(async () => {
      try {
        const res = await fetch(`${apiBase}/crypto/coins?page=1&limit=16${activeTab !== 'all' ? `&category=${activeTab}` : ''}`);
        if (res.ok) {
          const data = await res.json();
          const refreshedItems = data.items || [];
          setCoins((prevCoins) => {
            const priceMap = new Map<string, any>(refreshedItems.map((item: any) => [item.id, item]));
            return prevCoins.map((coin) => {
              const fresh = priceMap.get(coin.id);
              if (fresh) {
                return {
                  ...coin,
                  price: fresh.price,
                  change_24h: fresh.change_24h,
                };
              }
              return coin;
            });
          });

          setSelectedCoin((prev: any) => {
            if (!prev) return prev;
            const updated = refreshedItems.find((item: any) => item.id === prev.id);
            if (updated && (updated.price !== prev.price || updated.change_24h !== prev.change_24h)) {
              return { ...prev, price: updated.price, change_24h: updated.change_24h };
            }
            return prev;
          });
        }
      } catch {
        /* ignore polling errors  - basically polling errors removed */
      }
    }, 8000);

    return () => {
      clearInterval(quotePollInterval);
      client.disconnect();
    };
  }, [activeTab]);

  const handleIncomingTrade = (trade: FinnhubTrade) => {
    const symbolMap: Record<string, string> = {
      'BINANCE:BTCUSDT': 'bitcoin',
      'BINANCE:ETHUSDT': 'ethereum',
      'BINANCE:SOLUSDT': 'solana',
      'BINANCE:XRPUSDT': 'ripple',
      'BINANCE:BNBUSDT': 'binancecoin',
      'BINANCE:DOGEUSDT': 'dogecoin',
      'BINANCE:ADAUSDT': 'cardano',
      'BINANCE:AVAXUSDT': 'avalanche-2',
      'BINANCE:LINKUSDT': 'chainlink',
      'BINANCE:SUIUSDT': 'sui',
      'AAPL': 'aapl',
      'NVDA': 'nvda',
      'MSFT': 'msft',
      'AMZN': 'amzn',
      'GOOGL': 'googl',
      'TSLA': 'tsla',
      'BINANCE:PAXGUSDT': 'gold-usd',
    };

    const assetId = symbolMap[trade.s];
    if (!assetId) return;

    setCoins((prevCoins) =>
      prevCoins.map((c) => (c.id === assetId ? { ...c, price: trade.p } : c))
    );

    setSelectedCoin((prev: any) => {
      if (prev && prev.id === assetId) {
        return { ...prev, price: trade.p };
      }
      return prev;
    });
  };

  // Reset page and reload on tab or search change this page meant for the page and search -reset  page
  useEffect(() => {
    setPage(1);
    fetchAssetPage(1, true);
  }, [activeTab, search]);

  useEffect(() => {
    if (selectedCoin) {
      fetchChart(selectedCoin.id, timeframe);
      fetchAIInsight(selectedCoin.id);
    }
  }, [selectedCoin?.id, timeframe]);

  const fetchAIInsight = async (coinId: string) => {
    setLoadingInsight(true);
    try {
      const res = await fetch(`${apiBase}/crypto/coins/${coinId}/ai-insight`);
      if (res.ok) {
        const data = await res.json();
        setAiInsight(data);
      }
    } catch (e) {
      console.error('Failed to load AI market insight:', e);
    } finally {
      setLoadingInsight(false);
    }
  };

  const fetchInitialData = async () => {
    setLoadingInitial(true);
    try {
      const ovRes = await fetch(`${apiBase}/crypto/overview`);
      if (ovRes.ok) {
        const ovJson = await ovRes.json();
        setOverview(ovJson);
      }
      await fetchAssetPage(1, true);
    } catch {
      /* ignore */
    } finally {
      setLoadingInitial(false);
    }
  };

  const fetchAssetPage = async (pageNumber: number, reset = false) => {
    if (!reset) setLoadingMore(true);
    try {
      let url = `${apiBase}/crypto/coins?page=${pageNumber}&limit=16`;
      if (activeTab !== 'all') url += `&category=${activeTab}`;
      if (search.trim()) url += `&search=${encodeURIComponent(search.trim())}`;

      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        const newItems = data.items || [];
        setHasMore(data.has_more ?? false);

        setCoins((prev) => (reset ? newItems : [...prev, ...newItems]));
        if (reset && newItems.length > 0 && !selectedCoin) {
          setSelectedCoin(newItems[0]);
        }
      }
    } catch {
      /* ignore */
    } finally {
      setLoadingMore(false);
    }
  };

  // Infinite scroll trigger callback
  const lastElementRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (loadingMore || loadingInitial) return;
      if (observerRef.current) observerRef.current.disconnect();

      observerRef.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && hasMore) {
          setPage((prev) => {
            const nextPage = prev + 1;
            fetchAssetPage(nextPage, false);
            return nextPage;
          });
        }
      });

      if (node) observerRef.current.observe(node);
    },
    [loadingMore, hasMore, loadingInitial, activeTab, search]
  );

  const fetchChart = async (coinId: string, tf: string) => {
    setLoadingChart(true);
    try {
      const res = await fetch(`${apiBase}/crypto/coins/${coinId}/chart?timeframe=${tf}`);
      if (res.ok) {
        const data = await res.json();
        setChartData(data);
      }
    } catch {
      /* ignore */
    } finally {
      setLoadingChart(false);
    }
  };

  const toggleWatchlist = (coinId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setWatchlist((prev) => {
      const next = prev.includes(coinId) ? prev.filter((id) => id !== coinId) : [...prev, coinId];
      localStorage.setItem('pesaflip_crypto_watchlist', JSON.stringify(next));
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Editorial Platform Header */}
      <div className="relative rounded-3xl overflow-hidden micro-card border border-black/[0.08] dark:border-white/[0.08] p-6 md:p-8 micro-glow-cyan shadow-xl">
        <div className="max-w-3xl space-y-2 relative z-10">
          <h1 className="text-3xl md:text-4xl font-extrabold text-gray-950 dark:text-white tracking-tight">
            TradingView Market Intelligence
          </h1>
          <p className="text-sm md:text-base text-gray-600 dark:text-[#94A3B8] leading-relaxed">
            Real-time market quotes across Crypto, US Equities, and Forex, institutional ICT CIT order flow analytics, live multi-timeframe charts, and transparent asset metrics.
          </p>
        </div>
      </div>

      {/* SKELETON LOADING FRAME (Rendered when loading initial data)  - here basically where screen is loading */}
      {loadingInitial ? (
        <div className="space-y-6 animate-pulse">
          {/* Skeleton Metrics Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-28 rounded-2xl micro-card border border-black/[0.06] dark:border-white/[0.06] p-4.5 space-y-2.5"
              >
                <div className="w-24 h-3 bg-black/[0.06] dark:bg-white/[0.08] rounded-md" />
                <div className="w-32 h-6 bg-black/[0.08] dark:bg-white/[0.12] rounded-md" />
                <div className="w-16 h-3 bg-black/[0.05] dark:bg-white/[0.06] rounded-md" />
              </div>
            ))}
          </div>

          {/* Skeleton Dual Explorer */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 h-[540px] rounded-2xl micro-card border border-black/[0.06] dark:border-white/[0.06] p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-black/[0.06] dark:bg-white/[0.08]" />
                <div className="space-y-2">
                  <div className="w-32 h-5 bg-black/[0.08] dark:bg-white/[0.12] rounded-md" />
                  <div className="w-20 h-3 bg-black/[0.05] dark:bg-white/[0.06] rounded-md" />
                </div>
              </div>
              <div className="h-64 rounded-xl bg-black/[0.04] dark:bg-white/[0.04]" />
              <div className="grid grid-cols-3 gap-3 pt-2">
                <div className="h-16 rounded-xl bg-black/[0.04] dark:bg-white/[0.04]" />
                <div className="h-16 rounded-xl bg-black/[0.04] dark:bg-white/[0.04]" />
                <div className="h-16 rounded-xl bg-black/[0.04] dark:bg-white/[0.04]" />
              </div>
            </div>

            <div className="lg:col-span-5 h-[540px] rounded-2xl micro-card border border-black/[0.06] dark:border-white/[0.06] p-4 space-y-3">
              <div className="h-9 rounded-xl bg-black/[0.06] dark:bg-white/[0.06]" />
              <div className="h-9 rounded-xl bg-black/[0.04] dark:bg-white/[0.04]" />
              <div className="space-y-2 pt-2">
                {[1, 2, 3, 4, 5, 6].map((k) => (
                  <div key={k} className="h-12 rounded-xl bg-black/[0.03] dark:bg-white/[0.03]" />
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Overview Metric Cards  this metric cards */}
          {overview && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-4.5 rounded-2xl micro-card border border-black/[0.08] dark:border-white/[0.07] space-y-1.5 shadow-sm">
                <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">Total Market Cap</span>
                <div className="text-lg md:text-xl font-bold text-gray-950 dark:text-white font-mono tracking-tight">
                  ${(overview.total_market_cap / 1e12).toFixed(2)} Trillion
                </div>
                <div className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-semibold">
                  <TrendingUp className="w-3 h-3" />
                  <span>+{overview.market_cap_change_24h}% 24h</span>
                </div>
              </div>

              <div className="p-4.5 rounded-2xl micro-card border border-black/[0.08] dark:border-white/[0.07] space-y-1.5 shadow-sm">
                <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">Bitcoin Dominance</span>
                <div className="text-lg md:text-xl font-bold text-gray-950 dark:text-white font-mono tracking-tight">
                  {overview.btc_dominance}%
                </div>
                <span className="text-[11px] text-gray-400 dark:text-gray-500">Global Share</span>
              </div>

              <div className="p-4.5 rounded-2xl micro-card border border-black/[0.08] dark:border-white/[0.07] space-y-1.5 shadow-sm">
                <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">24h Global Volume</span>
                <div className="text-lg md:text-xl font-bold text-gray-950 dark:text-white font-mono tracking-tight">
                  ${(overview.total_volume_24h / 1e9).toFixed(1)} Billion
                </div>
                <span className="text-[11px] text-gray-400 dark:text-gray-500">Liquidity Volume</span>
              </div>

              <div className="p-4.5 rounded-2xl micro-card border border-black/[0.08] dark:border-[#1F2533] space-y-1.5 shadow-sm">
                <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">Top Mover Today</span>
                <div className="text-lg md:text-xl font-bold text-emerald-600 dark:text-emerald-400 truncate">
                  {overview.top_gainers[0]?.name} (+{overview.top_gainers[0]?.change_24h}%)
                </div>
                <span className="text-[11px] text-gray-400 dark:text-gray-500">Highest 24h Gain</span>
              </div>
            </div>
          )}

          {/* Main Dual Grid: Interactive Chart + Paginated Infinite-Scroll Assets */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Interactive Asset Explorer & Live Chart (7 cols) */}
            {selectedCoin && (
              <div
                ref={leftColRef}
                className="lg:col-span-7 rounded-2xl micro-card border border-black/[0.08] dark:border-white/[0.08] p-6 space-y-6 shadow-sm flex flex-col"
              >
                {/* Coin Header */}
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <img
                      src={selectedCoin.logo}
                      alt={selectedCoin.name}
                      className="w-10 h-10 rounded-full p-1 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.08]"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedCoin.symbol)}&background=3E4FFF&color=fff&size=64`;
                      }}
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-xl font-black text-gray-950 dark:text-white">{selectedCoin.name}</h2>
                        <span className="text-xs font-bold text-gray-600 dark:text-gray-300 uppercase bg-black/[0.05] dark:bg-white/[0.08] border border-black/[0.06] dark:border-white/[0.06] px-2 py-0.5 rounded-md">
                          {selectedCoin.symbol}
                        </span>
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 font-bold border border-cyan-500/20">
                          {selectedCoin.category === 'forex' ? 'Forex' : selectedCoin.category === 'stocks' ? 'US Equity' : 'Crypto'}
                        </span>
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">Market Rank #{selectedCoin.rank}</div>
                    </div>
                  </div>

                  {/* Price & Change */}
                  <div className="text-right">
                    <div className="text-2xl font-black text-gray-950 dark:text-white font-mono">
                      ${selectedCoin.price.toLocaleString(undefined, {
                        minimumFractionDigits: selectedCoin.price < 2 ? 4 : 2,
                        maximumFractionDigits: selectedCoin.price < 2 ? 4 : 2,
                      })}
                    </div>
                    <div
                      className={`text-xs font-bold flex items-center justify-end gap-1 font-mono ${selectedCoin.change_24h >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                        }`}
                    >
                      {selectedCoin.change_24h >= 0 ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                      <span>{selectedCoin.change_24h}% (24h)</span>
                    </div>
                  </div>
                </div>

                {/* Interactive Analysis Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-b border-black/[0.06] dark:border-white/[0.06] py-3">
                  {/* Chart Mode Toggle */}
                  <div className="flex items-center gap-1 p-1 bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.08] dark:border-white/[0.06] rounded-xl">
                    <button
                      onClick={() => setChartType('candlestick')}
                      className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${chartType === 'candlestick'
                        ? 'bg-[#3E4FFF] text-white shadow-sm'
                        : 'text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white'
                        }`}
                    >
                      <BarChart2 className="w-3.5 h-3.5" />
                      <span>Candlesticks</span>
                    </button>
                    <button
                      onClick={() => setChartType('line')}
                      className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${chartType === 'line'
                        ? 'bg-[#3E4FFF] text-white shadow-sm'
                        : 'text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white'
                        }`}
                    >
                      <LineIcon className="w-3.5 h-3.5" />
                      <span>Line</span>
                    </button>
                  </div>

                  {/* Indicator Controls */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setShowIndicators((prev) => !prev)}
                      className={`px-3 py-1 rounded-xl text-xs font-mono font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${showIndicators
                        ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/30'
                        : 'bg-black/[0.02] dark:bg-white/[0.02] text-gray-500 border-black/10 dark:border-white/10'
                        }`}
                    >
                      <Layers className="w-3 h-3" />
                      <span>SMA (7)</span>
                    </button>
                  </div>

                  {/* Timeframe Controls */}
                  <div className="flex items-center gap-1 p-1 bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.08] dark:border-white/[0.06] rounded-xl backdrop-blur-md">
                    {['1h', '24h', '7d', '30d', '90d', '1y', 'all'].map((tf) => (
                      <button
                        key={tf}
                        onClick={() => setTimeframe(tf)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold uppercase transition-all cursor-pointer ${timeframe === tf
                          ? 'bg-[#3E4FFF] text-white shadow-sm'
                          : 'text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white'
                          }`}
                      >
                        {tf}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Inspection Bar (Hover / Active Candle) */}
                <div className="flex items-center justify-between text-[11px] font-mono px-1 py-1 rounded-lg bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.05] dark:border-white/[0.05] text-gray-600 dark:text-gray-400">
                  {hoveredCandle ? (
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-gray-900 dark:text-white font-bold">{new Date(hoveredCandle.timestamp).toLocaleString()}</span>
                      <span>O: <strong className="text-gray-900 dark:text-white">${hoveredCandle.open}</strong></span>
                      <span>H: <strong className="text-emerald-500">${hoveredCandle.high}</strong></span>
                      <span>L: <strong className="text-rose-500">${hoveredCandle.low}</strong></span>
                      <span>C: <strong className="text-gray-900 dark:text-white">${hoveredCandle.close}</strong></span>
                      {hoveredCandle.sma7 && <span className="text-indigo-400 font-bold">SMA: ${hoveredCandle.sma7}</span>}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Activity className="w-3 h-3 text-[#3E4FFF]" />
                      <span>Hover across bars to inspect candle OHLC and technical metrics in real time</span>
                    </div>
                  )}
                </div>

                {/* Interactive SVG Chart Canvas (Candlestick + Line Modes) with Pro Fullscreen Click */}
                <div
                  onClick={() =>
                    navigate(`/tradingview/terminal?symbol=${encodeURIComponent(selectedCoin?.symbol || 'BTCUSD')}`)
                  }
                  className="group/canvas h-80 relative flex items-center justify-center bg-black/[0.02] dark:bg-black/50 rounded-2xl border border-black/[0.08] dark:border-white/[0.06] p-3 sm:p-4 shadow-inner cursor-pointer transition-all hover:border-[#3E4FFF]/50 hover:shadow-lg hover:shadow-[#3E4FFF]/5 overflow-hidden"
                  title="Click to launch full GoCharting Live Pro Terminal"
                >
                  {/* Subtle hover launch pro banner */}
                  <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-md border border-white/10 text-white text-[10px] font-mono font-bold opacity-0 group-hover/canvas:opacity-100 transition-all pointer-events-none shadow-md">
                    <Maximize2 className="w-3 h-3 text-[#3E4FFF]" />
                    <span>LAUNCH PRO TERMINAL</span>
                  </div>

                  {loadingChart ? (
                    <div className="text-xs text-gray-500 dark:text-gray-400 animate-pulse">Loading live market candles...</div>
                  ) : chartData && chartData.points?.length > 1 ? (
                    <svg className="w-full h-full overflow-visible" viewBox="0 0 640 260">
                      <defs>
                        <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.30" />
                          <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.0" />
                        </linearGradient>
                      </defs>

                      {(() => {
                        const candles = chartData.points;
                        const min = Math.min(...candles.map((p: any) => p.low ?? p.price));
                        const max = Math.max(...candles.map((p: any) => p.high ?? p.price));
                        const range = max - min || 1;
                        const svgW = 640;
                        const svgH = 260;
                        const leftMargin = 16;
                        const rightPriceColWidth = 64; // Dedicated right margin reserved for price scale
                        const topPadding = 16;
                        const bottomDateAxisHeight = 26; // Dedicated bottom margin for X-axis timestamps
                        const chartW = svgW - leftMargin - rightPriceColWidth;
                        const chartH = svgH - topPadding - bottomDateAxisHeight;

                        const getY = (price: number) => topPadding + (1 - (price - min) / range) * chartH;
                        const barW = Math.max(3, Math.min(10, (chartW / candles.length) * 0.72));

                        // X-axis date/time label formatter depending on selected timeframe
                        const formatXDate = (rawTs: any) => {
                          const dt = new Date(rawTs);
                          if (isNaN(dt.getTime())) return '';
                          if (['1h', '24h'].includes(timeframe.toLowerCase())) {
                            return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                          } else if (['7d', '30d'].includes(timeframe.toLowerCase())) {
                            return `${dt.toLocaleDateString([], { month: 'short', day: 'numeric' })} ${dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
                          } else {
                            return dt.toLocaleDateString([], { month: 'short', day: 'numeric' });
                          }
                        };

                        return (
                          <>
                            {/* Horizontal Grid lines & Non-Overlapping Price Column on Far Right */}
                            {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
                              const y = topPadding + chartH * pct;
                              const pVal = max - range * pct;
                              return (
                                <g key={idx}>
                                  <line
                                    x1={leftMargin}
                                    y1={y}
                                    x2={leftMargin + chartW}
                                    y2={y}
                                    stroke="rgba(255,255,255,0.06)"
                                    strokeDasharray="3 3"
                                  />
                                  {/* Right Y-Axis Scale (isolated beyond candles) */}
                                  <text
                                    x={svgW - 4}
                                    y={y + 3}
                                    fill="#848E9C"
                                    fontSize="9.5"
                                    textAnchor="end"
                                    fontFamily="'JetBrains Mono', monospace"
                                    className="select-none font-semibold"
                                  >
                                    ${pVal < 2 ? pVal.toFixed(4) : pVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </text>
                                </g>
                              );
                            })}

                            {/* Boundary separator line between candle drawing area and price axisv - this  axis depend on its length */}
                            <line
                              x1={leftMargin + chartW}
                              y1={topPadding}
                              x2={leftMargin + chartW}
                              y2={topPadding + chartH}
                              stroke="rgba(255,255,255,0.08)"
                            />

                            {/* CANDLESTICK MODE - forex candle stick */}
                            {chartType === 'candlestick' &&
                              candles.map((c: any, idx: number) => {
                                const x = leftMargin + (idx / Math.max(1, candles.length - 1)) * chartW;
                                const isGreen = c.close >= c.open;
                                const yOpen = getY(c.open);
                                const yClose = getY(c.close);
                                const yHigh = getY(c.high);
                                const yLow = getY(c.low);
                                const rectY = Math.min(yOpen, yClose);
                                const rectH = Math.max(2, Math.abs(yClose - yOpen));
                                const color = isGreen ? '#0ECB81' : '#F6465D';

                                return (
                                  <g
                                    key={idx}
                                    onMouseEnter={() => setHoveredCandle(c)}
                                    onMouseLeave={() => setHoveredCandle(null)}
                                    className="cursor-crosshair transition-opacity hover:opacity-80"
                                  >
                                    <line x1={x} y1={yHigh} x2={x} y2={yLow} stroke={color} strokeWidth="1.2" />
                                    <rect
                                      x={x - barW / 2}
                                      y={rectY}
                                      width={barW}
                                      height={rectH}
                                      fill={color}
                                      rx="1"
                                    />
                                  </g>
                                );
                              })}

                            {/* LINE MODE this basically for line chart purposes */}
                            {chartType === 'line' &&
                              (() => {
                                const coords = candles.map((p: any, idx: number) => {
                                  const x = leftMargin + (idx / Math.max(1, candles.length - 1)) * chartW;
                                  const y = getY(p.close || p.price);
                                  return `${x},${y}`;
                                });
                                const pathLine = `M ${coords.join(' L ')}`;
                                const pathArea = `${pathLine} L ${leftMargin + chartW},${topPadding + chartH} L ${leftMargin},${topPadding + chartH} Z`;

                                return (
                                  <>
                                    <path d={pathArea} fill="url(#chartGradient)" />
                                    <path d={pathLine} fill="none" stroke="#06B6D4" strokeWidth="2.5" strokeLinecap="round" />
                                    {candles.map((c: any, idx: number) => {
                                      const x = leftMargin + (idx / Math.max(1, candles.length - 1)) * chartW;
                                      const y = getY(c.close || c.price);
                                      return (
                                        <circle
                                          key={idx}
                                          cx={x}
                                          cy={y}
                                          r="4"
                                          fill="transparent"
                                          className="cursor-crosshair"
                                          onMouseEnter={() => setHoveredCandle(c)}
                                          onMouseLeave={() => setHoveredCandle(null)}
                                        />
                                      );
                                    })}
                                  </>
                                );
                              })()}

                            {/* OVERLAY INDICATOR: SMA(7) */}
                            {showIndicators &&
                              (() => {
                                const smaCoords = candles.map((p: any, idx: number) => {
                                  const x = leftMargin + (idx / Math.max(1, candles.length - 1)) * chartW;
                                  const y = getY(p.sma7 || p.close);
                                  return `${x},${y}`;
                                });
                                return (
                                  <path
                                    d={`M ${smaCoords.join(' L ')}`}
                                    fill="none"
                                    stroke="#818CF8"
                                    strokeWidth="1.8"
                                    strokeDasharray="4 3"
                                  />
                                );
                              })()}

                            {/* Bottom X-Axis Divider Line */}
                            <line
                              x1={leftMargin}
                              y1={topPadding + chartH}
                              x2={leftMargin + chartW}
                              y2={topPadding + chartH}
                              stroke="rgba(255,255,255,0.08)"
                            />

                            {/* Real Date/Time Ticks on X-Axis - basicall time and date for it */}
                            {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
                              const candleIndex = Math.min(
                                candles.length - 1,
                                Math.floor(pct * (candles.length - 1))
                              );
                              const targetCandle = candles[candleIndex];
                              if (!targetCandle) return null;
                              const x = leftMargin + pct * chartW;
                              const formattedTime = formatXDate(targetCandle.timestamp || targetCandle.time * 1000);

                              return (
                                <g key={idx}>
                                  <line
                                    x1={x}
                                    y1={topPadding + chartH}
                                    x2={x}
                                    y2={topPadding + chartH + 4}
                                    stroke="rgba(255,255,255,0.2)"
                                  />
                                  <text
                                    x={x}
                                    y={topPadding + chartH + 16}
                                    fill="#848E9C"
                                    fontSize="9"
                                    textAnchor={idx === 0 ? 'start' : idx === 4 ? 'end' : 'middle'}
                                    fontFamily="'JetBrains Mono', monospace"
                                    className="select-none font-medium"
                                  >
                                    {formattedTime}
                                  </text>
                                </g>
                              );
                            })}
                          </>
                        );
                      })()}
                    </svg>
                  ) : (
                    <div className="text-xs text-gray-400">Historical chart data preview</div>
                  )}
                </div>

                {/* In-depth Asset Metrics - this  for analysis mostly*/}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                  <div className="p-3.5 rounded-xl bg-black/[0.02] dark:bg-[#0F121A] border border-black/[0.06] dark:border-[#1B212D]">
                    <div className="text-[11px] text-gray-500 font-medium">Market Capitalization</div>
                    <div className="text-sm font-bold text-gray-950 dark:text-white mt-1 font-mono">
                      {selectedCoin.market_cap > 0 ? `$${(selectedCoin.market_cap / 1e9).toFixed(2)}B` : 'Global Forex'}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-black/[0.02] dark:bg-[#0F121A] border border-black/[0.06] dark:border-[#1B212D]">
                    <div className="text-[11px] text-gray-500 font-medium">Circulating Supply</div>
                    <div className="text-sm font-bold text-gray-950 dark:text-white mt-1 font-mono">
                      {selectedCoin.circulating_supply > 0
                        ? `${selectedCoin.circulating_supply.toLocaleString()} ${selectedCoin.symbol}`
                        : 'Fiat Benchmark'}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-black/[0.02] dark:bg-[#0F121A] border border-black/[0.06] dark:border-[#1B212D]">
                    <div className="text-[11px] text-gray-500 font-medium">All Time High (ATH)</div>
                    <div className="text-sm font-bold text-gray-950 dark:text-white mt-1 font-mono">
                      ${selectedCoin.all_time_high?.toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* AI Market Analysis & Intelligent Advisory Card */}
                <div className="rounded-2xl p-5 bg-gradient-to-br from-black/[0.03] via-white/[0.01] to-black/[0.02] dark:from-[#0E121E] dark:via-[#090C14] dark:to-[#0D101A] border border-[#3E4FFF]/30 shadow-lg relative overflow-hidden space-y-4">
                  {/* Subtle glowing ambient background effect */}
                  <div className="absolute top-0 right-0 w-64 h-64 bg-[#3E4FFF]/10 rounded-full blur-3xl pointer-events-none" />

                  <div className="flex flex-wrap items-center justify-between gap-2 relative z-10">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-xl bg-[#3E4FFF]/15 border border-[#3E4FFF]/40 text-[#3E4FFF]">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                            AI Market Intelligence & Technical Advisory
                          </h3>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#3E4FFF]/15 text-[#3E4FFF] border border-[#3E4FFF]/30">
                            Quant AI
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400">
                          Real-time algorithmic bias, institutional order flow, and risk projections for {selectedCoin.name}
                        </p>
                      </div>
                    </div>

                    {aiInsight?.signal && (
                      <span
                        className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg border shadow-sm"
                        style={{
                          backgroundColor: `${aiInsight.signal_color}18`,
                          color: aiInsight.signal_color,
                          borderColor: `${aiInsight.signal_color}40`,
                        }}
                      >
                        {aiInsight.signal}
                      </span>
                    )}
                  </div>

                  {loadingInsight ? (
                    <div className="py-6 flex items-center justify-center gap-2 text-xs text-gray-400 font-mono">
                      <Loader2 className="w-4 h-4 animate-spin text-[#3E4FFF]" />
                      <span>Synthesizing multi-orderbook AI metrics...</span>
                    </div>
                  ) : aiInsight ? (
                    <div className="space-y-3.5 relative z-10 text-xs">
                      {/* Bias Summary Callout */}
                      <p className="text-gray-700 dark:text-gray-200 leading-relaxed font-sans">
                        {aiInsight.bias_summary}
                      </p>

                      {/* Technical Key Levels Strip */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
                        <div className="p-2 rounded-lg bg-black/[0.02] dark:bg-black/40 border border-black/[0.05] dark:border-white/[0.05]">
                          <span className="text-gray-400 block text-[10px]">14D RSI</span>
                          <span className="font-bold text-gray-900 dark:text-white">{aiInsight.rsi_14}</span>
                        </div>
                        <div className="p-2 rounded-lg bg-black/[0.02] dark:bg-black/40 border border-black/[0.05] dark:border-white/[0.05]">
                          <span className="text-gray-400 block text-[10px]">Sentiment Index</span>
                          <span className="font-bold text-[#0ECB81]">{aiInsight.sentiment_score}/100</span>
                        </div>
                        <div className="p-2 rounded-lg bg-black/[0.02] dark:bg-black/40 border border-black/[0.05] dark:border-white/[0.05]">
                          <span className="text-gray-400 block text-[10px]">Target Signal Price</span>
                          <span className="font-bold text-emerald-500">${aiInsight.target_signal_price ?? aiInsight.resistance_levels?.[0]}</span>
                        </div>
                        <div className="p-2 rounded-lg bg-black/[0.02] dark:bg-black/40 border border-black/[0.05] dark:border-white/[0.05]">
                          <span className="text-gray-400 block text-[10px]">Primary Key Floor</span>
                          <span className="font-bold text-rose-500">${aiInsight.support_levels?.[0]}</span>
                        </div>
                      </div>

                      {/* ICT CIT & Issued Date Timestamp Strip */}
                      {aiInsight.issued_date && (
                        <div className="flex flex-wrap items-center justify-between text-[11px] font-mono px-3 py-1.5 rounded-lg bg-[#3E4FFF]/5 border border-[#3E4FFF]/20 text-gray-600 dark:text-gray-300">
                          <span className="flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            <strong>ICT CIT Model:</strong> Smart Money Liquidity Setup
                          </span>
                          <span>Issued: <strong>{aiInsight.issued_date} • {aiInsight.issued_time}</strong></span>
                        </div>
                      )}

                      {/* Action Advice Quote */}
                      <div className="p-3 rounded-xl bg-indigo-500/[0.06] dark:bg-indigo-500/10 border border-indigo-500/20 text-gray-800 dark:text-indigo-200 text-xs leading-relaxed">
                        <span className="font-bold text-indigo-600 dark:text-indigo-300 mr-1.5">Strategic Advice:</span>
                        {aiInsight.action_advice}
                      </div>

                      {/* Interactive "Want to know more?" CTA banner */}
                      <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                        <div className="text-xs text-gray-600 dark:text-gray-400 flex items-center gap-1.5">
                          <Bot className="w-4 h-4 text-[#3E4FFF]" />
                          <span>Want to know more details or ask questions about {selectedCoin.symbol}?</span>
                        </div>
                        <button
                          onClick={() => setIsAIChatOpen(true)}
                          className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#3E4FFF] to-[#2535DF] hover:from-[#4E5FFF] hover:to-[#3E4FFF] text-white text-xs font-bold transition-all shadow-md shadow-[#3E4FFF]/20 flex items-center gap-1.5 active:scale-95 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Ask AI Analyst</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Asset Description */}
                <div className="p-4 rounded-xl bg-black/[0.02] dark:bg-[#0F121A] border border-black/[0.06] dark:border-[#1B212D] text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                  <div className="font-bold text-gray-900 dark:text-white mb-1">About {selectedCoin.name}</div>
                  {selectedCoin.description}
                </div>
              </div>
            )}

            {/* Right Column: Tracked Assets Table with Infinite Scroll (5 cols, full height matching left column exactly) */}
            <div
              style={rightColHeight ? { height: `${rightColHeight}px` } : undefined}
              className="lg:col-span-5 rounded-2xl micro-card border border-black/[0.08] dark:border-white/[0.08] p-4 flex flex-col space-y-3 shadow-sm min-h-[500px]"
            >
              {/* Category Tabs: All / Crypto / Stocks / Forex */}
              <div className="flex items-center gap-1 p-1 bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.06] rounded-xl shrink-0">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'crypto', label: 'Crypto' },
                  { id: 'stocks', label: 'Stocks' },
                  { id: 'forex', label: 'Forex' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${activeTab === tab.id
                      ? 'bg-[#3E4FFF] text-white shadow-sm font-bold'
                      : 'text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white'
                      }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Search Bar */}
              <div className="relative shrink-0">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search 1,000+ cryptos, stocks, or forex..."
                  className="w-full pl-9 pr-3 py-2 bg-black/[0.03] dark:bg-[#0F121A] border border-black/[0.08] dark:border-[#1F2535] rounded-xl text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:border-[#3E4FFF]"
                />
              </div>

              {/* Coins & Currencies Scroll Container - fills vertical space with ultra-thin scrollbar */}
              <div className="flex-1 overflow-y-auto space-y-1.5 thin-scrollbar pr-1 min-h-0">
                {coins.map((coin, index) => {
                  const isSelected = selectedCoin?.id === coin.id;
                  const isWatched = watchlist.includes(coin.id);
                  const isLastItem = index === coins.length - 1;

                  return (
                    <div
                      key={`${coin.id}_${index}`}
                      ref={isLastItem ? lastElementRef : null}
                      onClick={() => setSelectedCoin(coin)}
                      className={`flex items-center justify-between p-3 rounded-xl cursor-pointer transition-all ${isSelected
                        ? 'bg-[#3E4FFF]/10 border border-[#3E4FFF]/40 text-gray-950 dark:text-white shadow-sm'
                        : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.04] border border-transparent text-gray-700 dark:text-gray-300'
                        }`}
                    >
                      <div className="flex items-center gap-3">
                        <button
                          onClick={(e) => toggleWatchlist(coin.id, e)}
                          className="text-gray-400 hover:text-amber-400 transition-colors"
                        >
                          <Star
                            className={`w-3.5 h-3.5 ${isWatched ? 'text-amber-400 fill-amber-400' : ''
                              }`}
                          />
                        </button>
                        <img
                          src={coin.logo}
                          alt={coin.name}
                          className="w-7 h-7 rounded-full p-0.5 object-cover bg-black/[0.03] dark:bg-white/[0.05]"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(coin.symbol)}&background=3E4FFF&color=fff&size=64`;
                          }}
                        />
                        <div>
                          <div className="text-xs font-bold text-gray-950 dark:text-white">{coin.name}</div>
                          <div className="text-[10px] text-gray-400 dark:text-gray-500 uppercase flex items-center gap-1.5">
                            <span>{coin.symbol}</span>
                            <span className="text-[9px] px-1 py-0.2 rounded bg-black/[0.04] dark:bg-white/[0.04]">
                              {coin.category}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-xs font-bold text-gray-950 dark:text-white font-mono">
                          ${coin.price.toLocaleString(undefined, {
                            minimumFractionDigits: coin.price < 2 ? 4 : 2,
                            maximumFractionDigits: coin.price < 2 ? 4 : 2,
                          })}
                        </div>
                        <div
                          className={`text-[10px] font-semibold font-mono ${coin.change_24h >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                            }`}
                        >
                          {coin.change_24h >= 0 ? '+' : ''}
                          {coin.change_24h}%
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Bottom Scroll Loader for Infinite Scrolling */}
                {loadingMore && (
                  <div className="py-3 flex items-center justify-center gap-2 text-xs text-gray-400 font-mono">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#3E4FFF]" />
                    <span>Loading more live assets...</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Full Live GoCharting / TradingView Pro Terminal Modal */}
      {isTradingModalOpen && selectedCoin && (
        <div className="fixed inset-0 z-50 bg-[#131722] animate-fadeIn">
          <SuperchartTerminal
            apiBase={apiBase}
            initialSymbol={selectedCoin.symbol || 'BTCUSD'}
            onExit={() => setIsTradingModalOpen(false)}
          />
        </div>
      )}

      {/* Floating Bottom-Right AI Market Analyst Chat Widget */}
      {selectedCoin && (
        <MarketAIChatModal
          asset={selectedCoin}
          insight={aiInsight}
          isOpen={isAIChatOpen}
          onClose={() => setIsAIChatOpen(false)}
          apiBase={apiBase}
        />
      )}

      {/* Floating Bottom-Right Launcher Pill if chat is closed */}
      {!isAIChatOpen && selectedCoin && (
        <button
          onClick={() => setIsAIChatOpen(true)}
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2 px-4 py-2.5 rounded-full bg-gradient-to-r from-[#3E4FFF] to-[#2031C5] text-white shadow-xl shadow-[#3E4FFF]/30 hover:shadow-[#3E4FFF]/50 hover:scale-105 active:scale-95 transition-all font-semibold text-xs border border-white/20 select-none cursor-pointer"
        >
          <div className="relative">
            <Bot className="w-4 h-4" />
            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          </div>
          <span>Ask AI: {selectedCoin.symbol}</span>
        </button>
      )}
    </div>
  );
};
