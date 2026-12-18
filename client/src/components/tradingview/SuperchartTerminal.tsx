import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { TopToolbar } from './TopToolbar';
import { DrawingSidebar } from './DrawingSidebar';
import { ChartCanvas, ChartCanvasHandle } from './ChartCanvas';
import { RightWatchlist } from './RightWatchlist';
import { BottomFooter } from './BottomFooter';
import {
  ChartStyleType,
  DrawingItem,
  DrawingToolId,
  IndicatorSettings,
  TimeframeId,
} from './types';
import { FinnhubClient } from '../../services/finnhubClient';

interface SuperchartTerminalProps {
  apiBase: string;
  initialSymbol?: string;
  onExit?: () => void;
}

export const SuperchartTerminal: React.FC<SuperchartTerminalProps> = ({
  apiBase,
  initialSymbol = 'BTCUSD',
  onExit,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [currentSymbol, setCurrentSymbol] = useState<string>(
    () => searchParams.get('symbol') || initialSymbol
  );
  const [timeframe, setTimeframe] = useState<TimeframeId>(
    () => (searchParams.get('tf') as TimeframeId) || '1h'
  );

  useEffect(() => {
    setSearchParams({ symbol: currentSymbol, tf: timeframe }, { replace: true });
  }, [currentSymbol, timeframe, setSearchParams]);
  const [chartStyle, setChartStyle] = useState<ChartStyleType>('candles');
  const [activeDrawingTool, setActiveDrawingTool] = useState<DrawingToolId>('cursor');
  const [drawings, setDrawings] = useState<DrawingItem[]>([]);
  const [drawingsHistory, setDrawingsHistory] = useState<DrawingItem[][]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);

  const [magnetEnabled, setMagnetEnabled] = useState(false);
  const [drawingsLocked, setDrawingsLocked] = useState(false);
  const [drawingsHidden, setDrawingsHidden] = useState(false);

  const [gridlinesVisible, setGridlinesVisible] = useState(true);
  const [percentScale, setPercentScale] = useState(false);
  const [logScale, setLogScale] = useState(false);
  const [autoScale, setAutoScale] = useState(true);

  const [watchlistCollapsed, setWatchlistCollapsed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [indicators, setIndicators] = useState<IndicatorSettings>({
    ema20: { enabled: true, period: 20, color: '#FF9800', visible: true },
    sma50: { enabled: false, period: 50, color: '#2962FF', visible: true },
    bollinger: { enabled: false, period: 20, stdDev: 2, color: '#9C27B0', visible: true },
  });

  const [candles, setCandles] = useState<any[]>([]);
  const [availableSymbols, setAvailableSymbols] = useState<any[]>([
    { id: 'bitcoin', symbol: 'BTCUSD', name: 'Bitcoin / US Dollar', category: 'crypto' },
    { id: 'ethereum', symbol: 'ETHUSD', name: 'Ethereum / US Dollar', category: 'crypto' },
    { id: 'solana', symbol: 'SOLUSD', name: 'Solana / US Dollar', category: 'crypto' },
    { id: 'eur-usd', symbol: 'EURUSD', name: 'Euro / US Dollar', category: 'forex' },
    { id: 'gbp-usd', symbol: 'GBPUSD', name: 'British Pound / US Dollar', category: 'forex' },
    { id: 'gold-usd', symbol: 'XAUUSD', name: 'Gold / US Dollar', category: 'forex' },
    { id: 'aapl', symbol: 'AAPL', name: 'Apple Inc.', category: 'stocks' },
    { id: 'nvda', symbol: 'NVDA', name: 'NVIDIA Corporation', category: 'stocks' },
    { id: 'tsla', symbol: 'TSLA', name: 'Tesla Inc.', category: 'stocks' },
  ]);

  const [watchlistData, setWatchlistData] = useState<any[]>([
    { symbol: 'BTCUSD', name: 'Bitcoin', last: 60172.54, change: -1120.4, changePct: -1.88, category: 'Crypto' },
    { symbol: 'ETHUSD', name: 'Ethereum', last: 1693.42, change: -24.8, changePct: -1.45, category: 'Crypto' },
    { symbol: 'SOLUSD', name: 'Solana', last: 71.27, change: -0.52, changePct: -0.72, category: 'Crypto' },
    { symbol: 'EURUSD', name: 'Euro / USD', last: 1.0542, change: 0.002, changePct: 0.19, category: 'Forex' },
    { symbol: 'XAUUSD', name: 'Gold Bullion', last: 3552.4, change: 12.8, changePct: 0.36, category: 'Forex' },
    { symbol: 'AAPL', name: 'Apple Inc.', last: 232.45, change: 0.35, changePct: 0.15, category: 'Stocks' },
    { symbol: 'NVDA', name: 'NVIDIA Corp', last: 147.23, change: 4.8, changePct: 3.37, category: 'Stocks' },
  ]);

  const chartCanvasRef = useRef<ChartCanvasHandle | null>(null);
  const finnhubClientRef = useRef<FinnhubClient | null>(null);

  // Map timeframe pills to backend API format - this basically the backend pupose
  const getBackendTf = (tf: TimeframeId): string => {
    switch (tf) {
      case '1m':
      case '5m':
      case '15m':
        return '1h';
      case '1h':
        return '24h';
      case '4h':
        return '7d';
      case '1D':
        return '30d';
      case '1W':
        return '1y';
      default:
        return '7d';
    }
  };

  // Convert clean symbol (e.g. BTCUSD) to backend coin id
  const resolveCoinId = (sym: string): string => {
    const s = sym.toUpperCase().replace('/', '');
    if (s.includes('BTC')) return 'bitcoin';
    if (s.includes('ETH')) return 'ethereum';
    if (s.includes('SOL')) return 'solana';
    if (s.includes('EUR')) return 'eur-usd';
    if (s.includes('GBP')) return 'gbp-usd';
    if (s.includes('XAU') || s.includes('GOLD')) return 'gold-usd';
    if (s.includes('AAPL')) return 'aapl';
    if (s.includes('NVDA')) return 'nvda';
    if (s.includes('TSLA')) return 'tsla';
    return sym.toLowerCase();
  };

  // Fetch candle data for active symbol & timeframe
  const fetchCandles = useCallback(async () => {
    try {
      const coinId = resolveCoinId(currentSymbol);
      const tfParam = getBackendTf(timeframe);
      const res = await fetch(`${apiBase}/crypto/coins/${coinId}/chart?timeframe=${tfParam}`);
      if (res.ok) {
        const data = await res.json();
        if (data.candles && data.candles.length > 0) {
          setCandles(data.candles);
        } else if (data.points && data.points.length > 0) {
          setCandles(data.points);
        }
      }
    } catch (e) {
      console.error('Failed to fetch candles:', e);
    }
  }, [apiBase, currentSymbol, timeframe]);

  useEffect(() => {
    fetchCandles();
  }, [fetchCandles]);

  // Connect WebSocket live quotes -  this mostly for the live quotes purpose mostly
  useEffect(() => {
    const client = new FinnhubClient({
      apiKey: 'dbpjv1hr01qr0r9nu7dgdbpjv1hr01qr0r9nu7e0',
      autoSubscribeTickers: ['BINANCE:BTCUSDT', 'BINANCE:ETHUSDT', 'BINANCE:SOLUSDT', 'AAPL', 'NVDA', 'TSLA'],
      onTrade: (trade) => {
        if (!trade || !trade.s || !trade.p) return;
        setWatchlistData((prev) =>
          prev.map((item) => {
            const match =
              (item.symbol.includes('BTC') && trade.s.includes('BTC')) ||
              (item.symbol.includes('ETH') && trade.s.includes('ETH')) ||
              (item.symbol.includes('SOL') && trade.s.includes('SOL')) ||
              item.symbol === trade.s;
            if (match && trade.p > 0) {
              const diff = trade.p - item.last;
              const pct = (diff / item.last) * 100;
              return { ...item, last: trade.p, change: diff, changePct: pct };
            }
            return item;
          })
        );
      },
    });

    finnhubClientRef.current = client;

    return () => {
      client.disconnect();
    };
  }, []);

  // Drawing undo/redo management
  const handleDrawingComplete = (drawing: DrawingItem) => {
    const newDrawings = [...drawings, drawing];
    setDrawings(newDrawings);
    const newHistory = drawingsHistory.slice(0, historyIndex + 1);
    newHistory.push(newDrawings);
    setDrawingsHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
    setActiveDrawingTool('cursor');
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      const newIdx = historyIndex - 1;
      setHistoryIndex(newIdx);
      setDrawings(drawingsHistory[newIdx]);
    } else if (historyIndex === 0) {
      setHistoryIndex(-1);
      setDrawings([]);
    }
  };

  const handleRedo = () => {
    if (historyIndex < drawingsHistory.length - 1) {
      const newIdx = historyIndex + 1;
      setHistoryIndex(newIdx);
      setDrawings(drawingsHistory[newIdx]);
    }
  };

  const handleClearDrawings = () => {
    setDrawings([]);
    const newHistory = drawingsHistory.slice(0, historyIndex + 1);
    newHistory.push([]);
    setDrawingsHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
    setActiveDrawingTool('cursor');
  };

  // Screenshot canvas export
  const handleTakeScreenshot = () => {
    const canvas = chartCanvasRef.current?.getChartCanvas();
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `pesaflip-chart-${currentSymbol}-${Date.now()}.png`;
    a.click();
  };

  // Fullscreen toggle
  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => { });
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => { });
      setIsFullscreen(false);
    }
  };

  // Range zoom buttons - thsi handles zoom or trading view chat time zones
  const handleRangeZoom = (range: '1D' | '5D' | '1M' | '3M' | '6M' | 'YTD' | '1Y' | 'All') => {
    if (!chartCanvasRef.current) return;
    const len = candles.length;
    if (len === 0) return;

    const tfMinutesMap: Record<string, number> = {
      '1m': 1,
      '5m': 5,
      '15m': 15,
      '1h': 60,
      '4h': 240,
      '1D': 1440,
      '1d': 1440,
      '1W': 10080,
      '1w': 10080,
    };
    const tfMinutes = tfMinutesMap[timeframe] || 60;
    const rangeDaysMap: Record<string, number> = {
      '1D': 1,
      '5D': 5,
      '1M': 30,
      '3M': 90,
      '6M': 180,
      '1Y': 365,
    };

    if (range === 'All') {
      chartCanvasRef.current.resetLogicalRange();
      return;
    }

    const days =
      range === 'YTD'
        ? Math.max(1, Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 1).getTime()) / 86400000))
        : rangeDaysMap[range] || 30;

    const bars = Math.max(5, Math.round((days * 1440) / tfMinutes));
    const totalBars = Math.max(len, 500);
    chartCanvasRef.current.setVisibleRange(Math.max(0, totalBars - bars), totalBars + 5);
  };

  const selectedAssetDetails =
    watchlistData.find((w) => w.symbol === currentSymbol) || {
      symbol: currentSymbol,
      name: currentSymbol,
      last: candles.length > 0 ? candles[candles.length - 1].close : 60000,
      change: 0,
      changePct: 0,
    };

  return (
    <div className="w-full h-screen bg-white dark:bg-[#131722] text-slate-800 dark:text-[#D1D4DC] flex flex-col overflow-hidden select-none font-sans">
      {/* 1. TOP HEADER BAR (42px) */}
      <TopToolbar
        currentSymbol={currentSymbol}// for symbols only
        onSelectSymbol={(sym) => setCurrentSymbol(sym)}
        availableSymbols={availableSymbols}
        timeframe={timeframe}
        onChangeTimeframe={(tf) => setTimeframe(tf)}
        chartStyle={chartStyle}
        onChangeChartStyle={(style) => setChartStyle(style)}
        indicators={indicators}
        onUpdateIndicators={setIndicators}
        onUndo={handleUndo}
        onRedo={handleRedo}
        canUndo={historyIndex >= 0 && drawings.length > 0}
        canRedo={historyIndex < drawingsHistory.length - 1}
        onTakeScreenshot={handleTakeScreenshot}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        isLiveActive={true}
        gridlinesVisible={gridlinesVisible}
        onToggleGridlines={() => setGridlinesVisible((prev) => !prev)}
        onExit={onExit}
      />

      {/* 2. MAIN BODY (LEFT DRAWING BAR + CHART CANVAS + RIGHT WATCHLIST) */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Left Drawing Toolbar (48px) - tool for  easy drawing */}
        <DrawingSidebar
          activeTool={activeDrawingTool}
          onSelectTool={(tool) => setActiveDrawingTool(tool)}
          magnetEnabled={magnetEnabled}
          onToggleMagnet={() => setMagnetEnabled((prev) => !prev)}
          drawingsLocked={drawingsLocked}
          onToggleLock={() => setDrawingsLocked((prev) => !prev)}
          drawingsHidden={drawingsHidden}
          onToggleHide={() => setDrawingsHidden((prev) => !prev)}
          onClearDrawings={handleClearDrawings}
          drawingsCount={drawings.length}
        />

        {/* Center Interactive Canvas this where the canvas  and price  action is mostly*/}
        <ChartCanvas
          ref={chartCanvasRef}
          candles={candles}
          chartStyle={chartStyle}
          indicators={indicators}
          onUpdateIndicators={setIndicators}
          activeDrawingTool={activeDrawingTool}
          onDrawingComplete={handleDrawingComplete}
          onDeleteDrawing={(id) => setDrawings((prev) => prev.filter((d) => d.id !== id))}
          onUpdateDrawing={(updated) =>
            setDrawings((prev) => prev.map((d) => (d.id === updated.id ? updated : d)))
          }
          onCloneDrawing={(drawing) =>
            setDrawings((prev) => [
              ...prev,
              {
                ...drawing,
                id: `${drawing.id}_clone_${Date.now()}`,
                points: drawing.points.map((p) => ({ ...p, x: p.x + 20, y: p.y + 20 })),
              },
            ])
          }
          drawings={drawings}
          drawingsHidden={drawingsHidden}
          drawingsLocked={drawingsLocked}
          gridlinesVisible={gridlinesVisible}
          percentScale={percentScale}
          logScale={logScale}
          autoScale={autoScale}//autoscale
          currentSymbol={currentSymbol}
          timeframe={timeframe}
        />

        {/* Right Watchlist & Asset Details (280px collapsible) */}
        <RightWatchlist
          currentSymbol={currentSymbol}
          onSelectSymbol={(sym) => setCurrentSymbol(sym)}
          drawings={drawings}
          onDeleteDrawing={(id) => setDrawings((prev) => prev.filter((d) => d.id !== id))}
          onUpdateDrawing={(updated) =>
            setDrawings((prev) => prev.map((d) => (d.id === updated.id ? updated : d)))
          }
          watchlist={watchlistData}
          onAddToWatchlist={(sym) => {
            setWatchlistData((prev) => [
              ...prev,
              {
                symbol: sym,
                name: sym,
                last: 100,
                change: 0,//change
                changePct: 0,
                category: 'Custom',
              },
            ]);
            setAvailableSymbols((prev) => [// this for  all the availanle symbols basically
              ...prev,
              { id: sym.toLowerCase(), symbol: sym, name: sym, category: 'Custom' },
            ]);
          }}
          selectedAssetDetails={selectedAssetDetails}
          collapsed={watchlistCollapsed}
          onToggleCollapse={() => setWatchlistCollapsed((prev) => !prev)}
        />
      </div>

      {/* 3. BOTTOM FOOTER BAR THIS FOR OUR CLASSICAL FOOTER(32px) */}
      <BottomFooter
        onRangeZoom={handleRangeZoom}// this basically the footer
        percentScale={percentScale}
        onTogglePercentScale={() => setPercentScale((prev) => !prev)}
        logScale={logScale}
        onToggleLogScale={() => setLogScale((prev) => !prev)}
        autoScale={autoScale}
        onToggleAutoScale={() => setAutoScale((prev) => !prev)}
      />
    </div>
  );
};
