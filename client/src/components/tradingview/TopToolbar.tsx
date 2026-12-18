import React, { useState, useEffect } from 'react';
import {
  Search,
  ChevronDown,
  BarChart2,
  LineChart,
  Activity,
  Undo2,
  Redo2,
  Settings,
  Camera,
  Maximize2,
  Minimize2,
  Sun,
  Moon,
  Check,
  X,
} from 'lucide-react';
import { TimeframeId, ChartStyleType, IndicatorSettings } from './types';

interface TopToolbarProps {
  currentSymbol: string;
  onSelectSymbol: (symbol: string) => void;
  availableSymbols: Array<{ id: string; symbol: string; name: string; category?: string }>;
  timeframe: TimeframeId;
  onChangeTimeframe: (tf: TimeframeId) => void;
  chartStyle: ChartStyleType;
  onChangeChartStyle: (style: ChartStyleType) => void;
  indicators: IndicatorSettings;
  onUpdateIndicators: (updater: (prev: IndicatorSettings) => IndicatorSettings) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onTakeScreenshot: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  isLiveActive: boolean;
  gridlinesVisible: boolean;
  onToggleGridlines: () => void;
  onExit?: () => void;
}

export const TopToolbar: React.FC<TopToolbarProps> = ({
  currentSymbol,
  onSelectSymbol,
  availableSymbols,
  timeframe,
  onChangeTimeframe,
  chartStyle,
  onChangeChartStyle,
  indicators,
  onUpdateIndicators,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onTakeScreenshot,
  isFullscreen,
  onToggleFullscreen,
  isLiveActive,
  gridlinesVisible,
  onToggleGridlines,
  onExit,
}) => {
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [allBinancePairs, setAllBinancePairs] = useState<Array<{ id: string; symbol: string; name: string; category: string }>>([]);
  const [finnhubResults, setFinnhubResults] = useState<Array<{ id: string; symbol: string; name: string; category: string }>>([]);

  useEffect(() => {
    if (!searchModalOpen || allBinancePairs.length > 0) return;
    fetch('https://api.binance.com/api/v3/ticker/24hr')
      .then((res) => (res.ok ? res.json() : []))
      .then((data: any[]) => {
        const usdtPairs = data
          .filter((d) => typeof d.symbol === 'string' && d.symbol.endsWith('USDT'))
          .sort((a, b) => parseFloat(b.quoteVolume || '0') - parseFloat(a.quoteVolume || '0'))
          .slice(0, 200)
          .map((d) => ({
            id: `bn-${d.symbol}`,
            symbol: d.symbol,
            name: `${d.symbol.replace('USDT', '')} / TetherUS`,
            category: 'Crypto',
          }));
        setAllBinancePairs(usdtPairs);
      })
      .catch(() => {});
  }, [searchModalOpen, allBinancePairs.length]);

  useEffect(() => {
    const q = searchQuery.trim();
    const apiKey = import.meta.env.VITE_FINNHUB_API_KEY;
    if (!searchModalOpen || q.length < 2 || !apiKey) {
      setFinnhubResults([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`https://finnhub.io/api/v1/search?q=${encodeURIComponent(q)}&token=${apiKey}`);
        if (res.ok) {
          const data = await res.json();
          setFinnhubResults(
            (data.result || []).slice(0, 15).map((r: any, idx: number) => ({
              id: `fh-${r.symbol}-${idx}`,
              symbol: r.displaySymbol || r.symbol,
              name: r.description || r.symbol,
              category: r.type || 'Stocks',
            }))
          );
        }
      } catch {
        /* ignore */
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchQuery, searchModalOpen]);
  const [indicatorsModalOpen, setIndicatorsModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [styleDropdownOpen, setStyleDropdownOpen] = useState(false);

  const timeframes: TimeframeId[] = ['1m', '5m', '15m', '1h', '4h', '1D', '1W'];

  const filteredSymbols = availableSymbols.filter(
    (s) =>
      s.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="h-[42px] bg-white dark:bg-[#131722] border-b border-slate-200 dark:border-[#2A2E39] px-2 flex items-center justify-between text-xs text-slate-800 dark:text-[#D1D4DC] select-none z-30 relative shrink-0">
      {/* Left section: Symbol search + Timeframe + Style + Indicators + all the necessary tools  needed*/}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
        {/* Symbol Search Button */}
        <button
          onClick={() => {
            setSearchQuery('');
            setSearchModalOpen(true);
          }}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-[#2A2E39] text-slate-900 dark:text-white font-bold transition-colors cursor-pointer group"
          title="Search symbols"
        >
          <Search className="w-3.5 h-3.5 text-slate-500 dark:text-[#787B86] group-hover:text-white" />
          <span className="font-mono text-sm tracking-wide">{currentSymbol}</span>
          <ChevronDown className="w-3 h-3 text-slate-500 dark:text-[#787B86]" />
        </button>

        <div className="h-4 w-[1px] bg-slate-100 dark:bg-[#2A2E39] mx-1" />

        {/* Timeframe Pills */}
        <div className="flex items-center gap-0.5">
          {timeframes.map((tf) => (
            <button
              key={tf}
              onClick={() => onChangeTimeframe(tf)}
              className={`px-2 py-1 rounded text-[11px] font-semibold transition-all cursor-pointer font-mono ${timeframe === tf
                ? 'bg-[#2962FF] text-white font-bold shadow-sm'
                : 'text-slate-500 dark:text-[#787B86] hover:text-slate-800 dark:text-[#D1D4DC] hover:bg-slate-100 dark:hover:bg-slate-100 dark:bg-[#2A2E39]'
                }`}
            >
              {tf}
            </button>
          ))}
        </div>

        <div className="h-4 w-[1px] bg-slate-100 dark:bg-[#2A2E39] mx-1" />

        {/* Chart Style Selector */}
        <div className="relative">
          <button
            onClick={() => setStyleDropdownOpen((prev) => !prev)}
            className="flex items-center gap-1.5 px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-100 dark:bg-[#2A2E39] text-slate-800 dark:text-[#D1D4DC] transition-colors cursor-pointer"
            title="Chart type"
          >
            {chartStyle === 'candles' && <BarChart2 className="w-3.5 h-3.5 text-[#089981]" />}
            {chartStyle === 'hollow' && <BarChart2 className="w-3.5 h-3.5 text-[#2962FF]" />}
            {chartStyle === 'line' && <LineChart className="w-3.5 h-3.5 text-[#2962FF]" />}
            {chartStyle === 'area' && <Activity className="w-3.5 h-3.5 text-[#2962FF]" />}
            <span className="capitalize hidden md:inline text-[11px]">{chartStyle}</span>
            <ChevronDown className="w-3 h-3 text-slate-500 dark:text-[#787B86]" />
          </button>

          {styleDropdownOpen && (
            <div className="absolute top-full left-0 mt-1 w-36 bg-slate-50 dark:bg-[#1E222D] border border-slate-200 dark:border-[#2A2E39] rounded shadow-2xl py-1 z-50 animate-fadeIn">
              {[
                { id: 'candles', label: 'Candlesticks' },
                { id: 'hollow', label: 'Hollow Candles' },
                { id: 'line', label: 'Line' },
                { id: 'area', label: 'Area' },
              ].map((style) => (
                <button
                  key={style.id}
                  onClick={() => {
                    onChangeChartStyle(style.id as ChartStyleType);
                    setStyleDropdownOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-100 dark:bg-[#2A2E39] transition-colors ${chartStyle === style.id ? 'text-[#2962FF] font-bold bg-slate-100 dark:bg-[#2A2E39]/40' : 'text-slate-800 dark:text-[#D1D4DC]'
                    }`}
                >
                  <span>{style.label}</span>
                  {chartStyle === style.id && <Check className="w-3.5 h-3.5" />}
                </button>//this button works basically for chatstyle
              ))}
            </div>
          )}
        </div>

        <div className="h-4 w-[1px] bg-slate-100 dark:bg-[#2A2E39] mx-1" />

        {/* Indicators Modal Trigger */}
        <button
          onClick={() => setIndicatorsModalOpen(true)}
          className="flex items-center gap-1.5 px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-100 dark:bg-[#2A2E39] text-slate-800 dark:text-[#D1D4DC] hover:text-white transition-colors cursor-pointer"
          title="Indicators & Strategies"
        >
          <span className="font-serif italic font-bold text-[#2962FF]">fx</span>
          <span className="font-medium text-[11px] hidden sm:inline">Indicators</span>
        </button>
      </div>

      {/* Right section: Undo/Redo + Settings + Camera + Fullscreen + Live indicator */}
      <div className="flex items-center gap-1">
        {/* Undo / Redo */}
        <button
          onClick={onUndo}
          disabled={!canUndo}
          className={`p-1.5 rounded transition-colors ${canUndo ? 'text-slate-800 dark:text-[#D1D4DC] hover:bg-slate-100 dark:hover:bg-slate-100 dark:bg-[#2A2E39] cursor-pointer' : 'text-[#434651] cursor-not-allowed'
            }`}
          title="Undo drawing (Ctrl+Z)"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={onRedo}
          disabled={!canRedo}
          className={`p-1.5 rounded transition-colors ${canRedo ? 'text-slate-800 dark:text-[#D1D4DC] hover:bg-slate-100 dark:hover:bg-slate-100 dark:bg-[#2A2E39] cursor-pointer' : 'text-[#434651] cursor-not-allowed'
            }`}
          title="Redo drawing (Ctrl+Y)"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>

        <div className="h-4 w-[1px] bg-slate-100 dark:bg-[#2A2E39] mx-1" />

        {/* Theme Toggle - clicks */}
        <button
          onClick={() => {
            const nextDark = !document.documentElement.classList.contains('dark');
            document.documentElement.classList.toggle('dark', nextDark);
            localStorage.setItem('pesaflip_theme', nextDark ? 'dark' : 'light');
          }}
          className="p-1.5 rounded text-slate-800 dark:text-[#D1D4DC] hover:bg-slate-100 dark:hover:bg-[#2A2E39] transition-colors cursor-pointer"
          title="Toggle Light/Dark Theme"
        >
          <Sun className="w-3.5 h-3.5 hidden dark:block" />
          <Moon className="w-3.5 h-3.5 block dark:hidden" />
        </button>

        {/* Settings button - this where the user should slick if they want to change anything on the web app */}
        <button
          onClick={() => setSettingsModalOpen(true)}
          className="p-1.5 rounded text-slate-800 dark:text-[#D1D4DC] hover:bg-slate-100 dark:hover:bg-slate-100 dark:bg-[#2A2E39] transition-colors cursor-pointer"
          title="Chart Settings"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>

        {/* Screenshot capture  - capture chat analysis on the canvas*/}
        <button
          onClick={onTakeScreenshot}
          className="p-1.5 rounded text-slate-800 dark:text-[#D1D4DC] hover:bg-slate-100 dark:hover:bg-slate-100 dark:bg-[#2A2E39] transition-colors cursor-pointer"
          title="Take a snapshot (PNG)"
        >
          <Camera className="w-3.5 h-3.5" />
        </button>

        {/* Fullscreen Toggle -> this makes sure that when clicked the whole interface shows up */}
        <button
          onClick={onToggleFullscreen}
          className="p-1.5 rounded text-slate-800 dark:text-[#D1D4DC] hover:bg-slate-100 dark:hover:bg-slate-100 dark:bg-[#2A2E39] transition-colors cursor-pointer"
          title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>

        {/* Live Status Pill */}
        <div className="hidden lg:flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#089981]/10 border border-[#089981]/20 ml-1">
          <span className={`w-1.5 h-1.5 rounded-full bg-[#089981] ${isLiveActive ? 'animate-ping' : ''}`} />
          <span className="text-[10px] font-mono text-[#089981] font-semibold">Live Feed</span>
        </div>

        {/* Exit Superchart / Return to Intelligence Dashboard Button */}
        {onExit && (
          <>
            <div className="h-4 w-[1px] bg-slate-100 dark:bg-[#2A2E39] mx-1" />
            <button
              onClick={onExit}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 dark:bg-[#2A2E39]/80 hover:bg-[#F23645]/20 text-slate-800 dark:text-[#D1D4DC] hover:text-[#F23645] border border-transparent hover:border-[#F23645]/30 text-xs font-semibold transition-all cursor-pointer"
              title="Exit Superchart Terminal"
            >
              <X className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Exit</span>
            </button>
          </>
        )}
      </div>

      {/* SYMBOL SEARCH MODAL */}
      {searchModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start justify-center pt-20 animate-fadeIn">
          <div className="w-full max-w-lg bg-slate-50 dark:bg-[#1E222D] border border-slate-200 dark:border-[#2A2E39] rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[70vh]">
            <div className="p-3 border-b border-slate-200 dark:border-[#2A2E39] flex items-center gap-2">
              <Search className="w-4 h-4 text-slate-500 dark:text-[#787B86]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search symbol (e.g. BTCUSD, AAPL, EURUSD)..."
                className="bg-transparent border-none outline-none text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-[#787B86] flex-1 font-mono"
                autoFocus
              />
              <button
                onClick={() => setSearchModalOpen(false)}
                className="p-1 text-slate-500 dark:text-[#787B86] hover:text-slate-900 dark:hover:text-white rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-2 divide-y divide-slate-200 dark:divide-[#2A2E39]/30">
              {(() => {
                const q = searchQuery.trim().toLowerCase();
                const combined = [
                  ...filteredSymbols,
                  ...allBinancePairs.filter(
                    (b) =>
                      !filteredSymbols.some((f) => f.symbol === b.symbol) &&
                      (!q || b.symbol.toLowerCase().includes(q) || b.name.toLowerCase().includes(q))
                  ),
                  ...finnhubResults,
                ];
                return combined.length > 0 ? (
                  combined.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => {
                        onSelectSymbol(item.symbol);
                        setSearchModalOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-slate-100 dark:hover:bg-[#2A2E39] rounded flex items-center justify-between text-xs transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold font-mono text-slate-900 dark:text-white text-sm">{item.symbol}</span>
                        <span className="text-slate-500 dark:text-[#787B86] truncate max-w-[200px]">{item.name}</span>
                      </div>
                      <span className="px-1.5 py-0.5 rounded text-[10px] uppercase font-mono bg-slate-100 dark:bg-[#2A2E39] text-slate-500 dark:text-[#787B86]">
                        {item.category || 'Asset'}
                      </span>
                    </button>
                  ))
                ) : (
                  <div className="py-8 text-center text-xs text-slate-500 dark:text-[#787B86]">No symbols found for "{searchQuery}"</div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* INDICATORS OVERLAY MODAL */}
      {indicatorsModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center animate-fadeIn">
          <div className="w-full max-w-md bg-slate-50 dark:bg-[#1E222D] border border-slate-200 dark:border-[#2A2E39] rounded-lg shadow-2xl p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#2A2E39] pb-3">
              <div className="flex items-center gap-2">
                <span className="font-serif italic font-bold text-[#2962FF] text-lg">fx</span>
                <h3 className="text-sm font-bold text-white">Indicators & Overlays</h3>
              </div>
              <button onClick={() => setIndicatorsModalOpen(false)} className="text-slate-500 dark:text-[#787B86] hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {/* EMA 20 */}
              <div className="flex items-center justify-between p-2.5 rounded bg-white dark:bg-[#131722] border border-slate-200 dark:border-[#2A2E39]">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: indicators.ema20.color }} />
                  <div>
                    <span className="text-xs font-bold text-white block">EMA (Exponential Moving Average)</span>
                    <span className="text-[10px] text-slate-500 dark:text-[#787B86]">Period: {indicators.ema20.period}</span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={indicators.ema20.enabled}
                  onChange={(e) =>
                    onUpdateIndicators((prev) => ({
                      ...prev,
                      ema20: { ...prev.ema20, enabled: e.target.checked },
                    }))
                  }
                  className="w-4 h-4 accent-[#2962FF] cursor-pointer"
                />
              </div>

              {/* SMA 50 */}
              <div className="flex items-center justify-between p-2.5 rounded bg-white dark:bg-[#131722] border border-slate-200 dark:border-[#2A2E39]">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: indicators.sma50.color }} />
                  <div>
                    <span className="text-xs font-bold text-white block">SMA (Simple Moving Average)</span>
                    <span className="text-[10px] text-slate-500 dark:text-[#787B86]">Period: {indicators.sma50.period}</span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={indicators.sma50.enabled}
                  onChange={(e) =>
                    onUpdateIndicators((prev) => ({
                      ...prev,
                      sma50: { ...prev.sma50, enabled: e.target.checked },
                    }))
                  }
                  className="w-4 h-4 accent-[#2962FF] cursor-pointer"
                />
              </div>

              {/* Bollinger Bands - check the flex activities available */}
              <div className="flex items-center justify-between p-2.5 rounded bg-white dark:bg-[#131722] border border-slate-200 dark:border-[#2A2E39]">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: indicators.bollinger.color }} />
                  <div>
                    <span className="text-xs font-bold text-white block">Bollinger Bands</span>
                    <span className="text-[10px] text-slate-500 dark:text-[#787B86]">
                      Period: {indicators.bollinger.period}, StdDev: {indicators.bollinger.stdDev}
                    </span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={indicators.bollinger.enabled}//bolinger enabled
                  onChange={(e) =>
                    onUpdateIndicators((prev) => ({
                      ...prev,
                      bollinger: { ...prev.bollinger, enabled: e.target.checked },
                    }))
                  }
                  className="w-4 h-4 accent-[#2962FF] cursor-pointer"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setIndicatorsModalOpen(false)}
                className="px-4 py-1.5 bg-[#2962FF] hover:bg-[#1E4BD8] text-white font-bold rounded text-xs transition-colors cursor-pointer"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CHART SETTINGS MODAL -  chat settings */}
      {settingsModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center animate-fadeIn">
          <div className="w-full max-w-sm bg-slate-50 dark:bg-[#1E222D] border border-slate-200 dark:border-[#2A2E39] rounded-lg shadow-2xl p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#2A2E39] pb-3">
              <h3 className="text-sm font-bold text-white">Chart Settings</h3>
              <button onClick={() => setSettingsModalOpen(false)} className="text-slate-500 dark:text-[#787B86] hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="flex items-center justify-between text-xs text-slate-800 dark:text-[#D1D4DC] cursor-pointer">
                <span>Display Background Gridlines</span>
                <input
                  type="checkbox"
                  checked={gridlinesVisible}
                  onChange={onToggleGridlines}
                  className="w-4 h-4 accent-[#2962FF] cursor-pointer"
                />
              </label>
              <div className="text-[11px] text-slate-500 dark:text-[#787B86] pt-1">
                Colors and themes default to TradingView Dark (#131722 with #089981 Bullish / #F23645 Bearish).
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSettingsModalOpen(false)}
                className="px-4 py-1.5 bg-[#2962FF] text-white font-bold rounded text-xs"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
