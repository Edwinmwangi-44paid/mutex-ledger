import React, { useState, useEffect } from 'react';
import {
  Bookmark,
  Bell,
  Layers,
  FileText,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  X,
  Sparkles,
  Trash2,
  Search,
  Check,
} from 'lucide-react';
import { DrawingItem } from './types';

interface WatchlistRow {
  symbol: string;
  name: string;
  last: number;
  change: number;
  changePct: number;
  category?: string;
  high24h?: number;
  low24h?: number;
  volume?: number;
}

interface RightWatchlistProps {
  currentSymbol: string;
  onSelectSymbol: (symbol: string) => void;
  watchlist: WatchlistRow[];
  onAddToWatchlist: (symbol: string) => void;
  selectedAssetDetails: WatchlistRow | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  drawings?: DrawingItem[];
  onDeleteDrawing?: (id: string) => void;
}

export const RightWatchlist: React.FC<RightWatchlistProps> = ({// reac watch prop character purposes
  currentSymbol,
  onSelectSymbol,
  watchlist,
  onAddToWatchlist,
  selectedAssetDetails,
  collapsed,
  onToggleCollapse,
  drawings = [],
  onDeleteDrawing,
}) => {
  const [activeTab, setActiveTab] = useState<'watchlist' | 'alerts' | 'objects' | 'data'>('watchlist');
  const [orderSide, setOrderSide] = useState<'BUY' | 'SELL' | null>(null);
  const [orderQty, setOrderQty] = useState<string>('1');
  const [orderToast, setOrderToast] = useState<string | null>(null);
  const [alerts, setAlerts] = useState<Array<{ id: string; symbol: string; target: number; direction: 'above' | 'below' }>>(() => {
    try {
      const saved = localStorage.getItem('pesaflip_tv_alerts');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [alertTarget, setAlertTarget] = useState<string>('');
  const [showAlertForm, setShowAlertForm] = useState(false);

  const handlePlaceOrder = () => {// handles all the placeorders necessary
    if (!orderSide || !selectedAssetDetails) return;
    const qty = parseFloat(orderQty);
    if (!qty || qty <= 0) return;
    const total = (qty * selectedAssetDetails.last).toLocaleString(undefined, { maximumFractionDigits: 2 });
    const existing = (() => {
      try {
        return JSON.parse(localStorage.getItem('pesaflip_tv_orders') || '[]');
      } catch {
        return [];
      }
    })();
    existing.unshift({
      id: Date.now().toString(),
      symbol: currentSymbol,
      side: orderSide,
      qty,
      price: selectedAssetDetails.last,
      createdAt: new Date().toISOString(),
    });
    localStorage.setItem('pesaflip_tv_orders', JSON.stringify(existing.slice(0, 50)));
    setOrderToast(`${orderSide} ${qty} ${currentSymbol} @ $${selectedAssetDetails.last.toLocaleString()} ($${total})`);
    setOrderSide(null);
    setTimeout(() => setOrderToast(null), 3500);
  };

  const handleAddAlert = () => {
    const target = parseFloat(alertTarget);
    if (!target || target <= 0) return;
    const currentPrice = selectedAssetDetails?.last || target;
    const next = [
      {
        id: Date.now().toString(),
        symbol: currentSymbol,
        target,
        direction: (target >= currentPrice ? 'above' : 'below') as 'above' | 'below',
      },
      ...alerts,
    ];
    setAlerts(next);// for all local storage alerts
    localStorage.setItem('pesaflip_tv_alerts', JSON.stringify(next));
    setShowAlertForm(false);
    setAlertTarget('');
  };

  const handleDeleteAlert = (id: string) => {
    const next = alerts.filter((a) => a.id !== id);
    setAlerts(next);
    localStorage.setItem('pesaflip_tv_alerts', JSON.stringify(next));
  };
  const [addTickerInput, setAddTickerInput] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [symbolCategory, setSymbolCategory] = useState<'All' | 'Crypto' | 'Forex' | 'Stocks' | 'Commodities' | 'Indices'>('All');
  const [finnhubResults, setFinnhubResults] = useState<Array<{ symbol: string; name: string; type: string; exchange: string }>>([]);
  const [isSearchingFinnhub, setIsSearchingFinnhub] = useState(false);
  const [allBinancePairs, setAllBinancePairs] = useState<Array<{ symbol: string; name: string; type: string; exchange: string }>>([]);

  useEffect(() => {
    if (!showAddModal || allBinancePairs.length > 0) return;
    fetch('https://api.binance.com/api/v3/ticker/24hr')
      .then((res) => (res.ok ? res.json() : []))
      .then((data: any[]) => {
        const usdtPairs = data
          .filter((d) => typeof d.symbol === 'string' && d.symbol.endsWith('USDT'))
          .sort((a, b) => parseFloat(b.quoteVolume || '0') - parseFloat(a.quoteVolume || '0'))
          .slice(0, 200)
          .map((d) => ({
            symbol: d.symbol,
            name: `${d.symbol.replace('USDT', '')} / TetherUS`,
            type: 'Crypto',
            exchange: 'BINANCE',
          }));
        setAllBinancePairs(usdtPairs);
      })
      .catch(() => {});
  }, [showAddModal, allBinancePairs.length]);

  useEffect(() => {
    const q = addTickerInput.trim();
    const apiKey = import.meta.env.VITE_FINNHUB_API_KEY;
    if (!showAddModal || q.length < 2 || !apiKey) {
      setFinnhubResults([]);
      return;
    }

    const timer = window.setTimeout(async () => {
      setIsSearchingFinnhub(true);
      try {
        const res = await fetch(
          `https://finnhub.io/api/v1/search?q=${encodeURIComponent(q)}&token=${apiKey}`
        );
        if (res.ok) {
          const data = await res.json();
          const mapped = (data.result || []).slice(0, 20).map((r: any) => ({
            symbol: r.displaySymbol || r.symbol,
            name: r.description || r.symbol,
            type: r.type || 'Stocks',
            exchange: r.symbol?.includes(':') ? r.symbol.split(':')[0] : 'FINNHUB',
          }));
          setFinnhubResults(mapped);
        }
      } catch {
        /* ignore */
      } finally {
        setIsSearchingFinnhub(false);
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [addTickerInput, showAddModal]);

  const tabs: Array<{ id: 'watchlist' | 'alerts' | 'objects' | 'data'; icon: React.FC<{ className?: string }>; title: string }> = [
    { id: 'watchlist', icon: Bookmark, title: 'Watchlist, details and news' },
    { id: 'alerts', icon: Bell, title: 'Alerts' },
    { id: 'objects', icon: Layers, title: 'Object Tree' },
    { id: 'data', icon: FileText, title: 'Data Window' },
  ];

  return (
    <div className="flex h-full select-none shrink-0 z-20">
      {/* 280px Content Panel */}
      {!collapsed && (
        <div className="w-[280px] bg-white dark:bg-[#131722] border-l border-slate-200 dark:border-[#2A2E39] flex flex-col h-full overflow-hidden text-xs text-slate-800 dark:text-[#D1D4DC]">
          {activeTab === 'watchlist' ? (
            <>
              {/* TOP HALF: WATCHLIST TABLE */}
              <div className="flex-1 flex flex-col min-h-0 border-b border-slate-200 dark:border-[#2A2E39]">
                <div className="h-9 px-3 flex items-center justify-between border-b border-slate-200 dark:border-[#2A2E39] bg-slate-50 dark:bg-[#1E222D]/60 shrink-0">
                  <span className="font-bold uppercase tracking-wider text-[11px] text-slate-500 dark:text-[#787B86]">Watchlist</span>
                  <button
                    onClick={() => setShowAddModal(true)}
                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-100 dark:bg-[#2A2E39] text-slate-500 dark:text-[#787B86] hover:text-white transition-colors cursor-pointer"
                    title="Add symbol"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Table Header - this for most tables */}
                <div className="grid grid-cols-12 px-3 py-1.5 text-[10px] uppercase font-mono text-slate-500 dark:text-[#787B86] border-b border-slate-200 dark:border-[#2A2E39]/40 bg-white dark:bg-[#131722]">
                  <span className="col-span-5">Symbol</span>
                  <span className="col-span-4 text-right">Last</span>
                  <span className="col-span-3 text-right">Chg%</span>
                </div>

                {/* Ticker Rows */}
                <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-[#2A2E39]/20">
                  {watchlist.map((item) => {
                    const isSelected = item.symbol === currentSymbol;
                    const isPositive = item.changePct >= 0;
                    return (
                      <div
                        key={item.symbol}
                        onClick={() => onSelectSymbol(item.symbol)}
                        className={`grid grid-cols-12 px-3 py-2 items-center cursor-pointer transition-colors text-xs font-mono tabular-nums ${isSelected ? 'bg-slate-200 dark:bg-[#2A2E39] text-slate-900 dark:text-white font-bold' : 'hover:bg-slate-100 dark:hover:bg-[#1E222D]'
                          }`}
                      >
                        <div className="col-span-5 truncate flex flex-col">
                          <span className="text-slate-900 dark:text-white font-bold">{item.symbol}</span>
                          <span className="text-[10px] text-slate-500 dark:text-[#787B86] truncate font-sans">{item.name}</span>
                        </div>
                        <div className="col-span-4 text-right text-slate-900 dark:text-white">
                          ${item.last.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                        </div>
                        <div
                          className={`col-span-3 text-right font-bold flex items-center justify-end ${isPositive ? 'text-[#089981]' : 'text-[#F23645]'
                            }`}
                        >
                          {isPositive ? '+' : ''}
                          {item.changePct.toFixed(2)}%
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* BOTTOM HALF: ASSET INSPECTOR */}
              {selectedAssetDetails && (
                <div className="h-[210px] p-3 flex flex-col justify-between shrink-0 bg-white dark:bg-[#131722] overflow-hidden">
                  <div>
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-sm text-white font-mono">{selectedAssetDetails.symbol}</h4>
                      <span className="text-[10px] px-1.5 py-0.5 rounded uppercase font-mono bg-slate-100 dark:bg-[#2A2E39] text-slate-500 dark:text-[#787B86]">
                        {selectedAssetDetails.category || 'Asset'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-[#787B86] truncate">{selectedAssetDetails.name}</div>

                    {/* Large Live Price */}
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="text-xl font-bold font-mono text-white tabular-nums">
                        ${selectedAssetDetails.last.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                      </span>
                      <span
                        className={`text-xs font-bold font-mono flex items-center ${selectedAssetDetails.changePct >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
                          }`}
                      >
                        {selectedAssetDetails.changePct >= 0 ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                        {selectedAssetDetails.changePct.toFixed(2)}%
                      </span>
                    </div>

                    {/* 24h High/Low range */}
                    <div className="mt-2.5 space-y-1">
                      <div className="flex justify-between text-[10px] font-mono text-slate-500 dark:text-[#787B86]">
                        <span>Low: ${selectedAssetDetails.low24h?.toLocaleString() ?? (selectedAssetDetails.last * 0.98).toFixed(2)}</span>
                        <span>High: ${selectedAssetDetails.high24h?.toLocaleString() ?? (selectedAssetDetails.last * 1.02).toFixed(2)}</span>
                      </div>
                      <div className="h-1 bg-slate-100 dark:bg-[#2A2E39] rounded-full overflow-hidden">
                        <div className="h-full bg-[#2962FF] rounded-full" style={{ width: '60%' }} />
                      </div>
                    </div>
                  </div>

                  {/* Paper Trade / Buy Sell Buttons */}
                  {orderToast && (
                    <div className="px-2 py-1 rounded bg-[#089981]/15 border border-[#089981]/30 text-[#089981] text-[10px] font-mono truncate">
                      {orderToast}
                    </div>
                  )}
                  {orderSide ? (
                    <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-[#2A2E39]">
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className={orderSide === 'BUY' ? 'text-[#089981] font-bold' : 'text-[#F23645] font-bold'}>
                          {orderSide} {currentSymbol}
                        </span>
                        <button onClick={() => setOrderSide(null)} className="text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer">
                          Cancel
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min="0.01"
                          step="any"
                          value={orderQty}
                          onChange={(e) => setOrderQty(e.target.value)}
                          placeholder="Qty"
                          className="w-20 px-2 py-1 rounded text-xs font-mono bg-slate-100 dark:bg-[#1E222D] border border-slate-200 dark:border-[#2A2E39] text-slate-900 dark:text-white outline-none"
                        />
                        <button
                          onClick={handlePlaceOrder}
                          className={`flex-1 py-1 rounded text-white font-bold text-xs cursor-pointer ${orderSide === 'BUY' ? 'bg-[#089981] hover:bg-[#07806C]' : 'bg-[#F23645] hover:bg-[#D42B39]'
                            }`}
                        >
                          Confirm {orderSide}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-[#2A2E39]">
                      <button
                        onClick={() => setOrderSide('BUY')}
                        className="py-1.5 rounded bg-[#089981] hover:bg-[#07806C] text-white font-bold text-xs transition-colors cursor-pointer flex items-center justify-center gap-1 shadow-sm"
                      >
                        Buy
                      </button>
                      <button
                        onClick={() => setOrderSide('SELL')}
                        className="py-1.5 rounded bg-[#F23645] hover:bg-[#D42B39] text-white font-bold text-xs transition-colors cursor-pointer flex items-center justify-center gap-1 shadow-sm"
                      >
                        Sell
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : activeTab === 'alerts' ? (
            <div className="p-4 space-y-3 overflow-y-auto flex-1">
              <span className="font-bold text-slate-900 dark:text-white text-sm">Active Price Alerts</span>
              <p className="text-slate-500 dark:text-[#787B86] text-xs leading-relaxed">
                Set price triggers for {currentSymbol}. When market price crosses target, instant notification is dispatched.
              </p>
              {showAlertForm ? (
                <div className="space-y-2 p-2.5 rounded bg-slate-100 dark:bg-[#1E222D] border border-slate-200 dark:border-[#2A2E39]">
                  <input
                    type="number"
                    step="any"
                    value={alertTarget}
                    onChange={(e) => setAlertTarget(e.target.value)}
                    placeholder={`Target price (${selectedAssetDetails?.last ?? ''})`}
                    className="w-full px-2 py-1.5 rounded text-xs font-mono bg-white dark:bg-[#131722] border border-slate-200 dark:border-[#2A2E39] text-slate-900 dark:text-white outline-none"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={handleAddAlert}
                      className="flex-1 py-1.5 bg-[#2962FF] text-white font-bold rounded text-xs cursor-pointer"
                    >
                      Save Alert
                    </button>
                    <button
                      onClick={() => setShowAlertForm(false)}
                      className="px-2.5 py-1.5 rounded text-xs text-slate-600 dark:text-[#787B86] hover:bg-slate-200 dark:hover:bg-[#2A2E39] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => {
                    setAlertTarget(selectedAssetDetails ? String(selectedAssetDetails.last) : '');
                    setShowAlertForm(true);
                  }}
                  className="w-full py-2 bg-[#2962FF] hover:bg-[#1E53E5] text-white font-bold rounded text-xs cursor-pointer transition-colors"
                >
                  Create Alert on {currentSymbol}
                </button>
              )}
              {alerts.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-[#2A2E39]">
                  {alerts.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded bg-slate-100 dark:bg-[#1E222D] text-xs font-mono"
                    >
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white">{a.symbol}</span>{' '}
                        <span className="text-slate-500 dark:text-[#787B86]">{a.direction}</span>{' '}
                        <span className="text-[#2962FF] font-semibold">${a.target.toLocaleString()}</span>
                      </div>
                      <button
                        onClick={() => handleDeleteAlert(a.id)}
                        className="text-slate-400 hover:text-[#F23645] cursor-pointer"
                        title="Delete alert"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : activeTab === 'objects' ? (
            <div className="p-4 space-y-3 overflow-y-auto flex-1">
              <span className="font-bold text-slate-900 dark:text-white text-sm">Object Tree</span>
              <p className="text-slate-500 dark:text-[#787B86] text-xs">
                Active series and overlays on {currentSymbol}.
              </p>
              <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-[#2A2E39] text-xs font-mono">
                <div className="flex items-center justify-between px-2.5 py-2 rounded bg-slate-100 dark:bg-[#1E222D]">
                  <span className="font-semibold text-slate-900 dark:text-white">{currentSymbol} Price Series</span>
                  <span className="text-[10px] text-[#089981]">ACTIVE</span>
                </div>
                <div className="flex items-center justify-between px-2.5 py-2 rounded bg-slate-100 dark:bg-[#1E222D]">
                  <span className="font-semibold text-slate-900 dark:text-white">Volume Histogram</span>
                  <span className="text-[10px] text-[#089981]">ACTIVE</span>
                </div>
                <div className="flex items-center justify-between px-2.5 py-2 rounded bg-slate-100 dark:bg-[#1E222D]">
                  <span className="font-semibold text-slate-900 dark:text-white">Price Alerts</span>
                  <span className="text-[10px] text-[#2962FF]">{alerts.length}</span>
                </div>
              </div>
              {drawings.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-[#2A2E39]">
                  <span className="text-[10px] uppercase font-mono text-slate-500 dark:text-[#787B86]">
                    Drawings ({drawings.length})
                  </span>
                  {drawings.map((d, idx) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded bg-slate-100 dark:bg-[#1E222D] text-xs font-mono"
                    >
                      <span className="text-slate-900 dark:text-white capitalize truncate">
                        {d.tool.replace('_', ' ')} #{idx + 1}
                      </span>
                      {onDeleteDrawing && (
                        <button
                          onClick={() => onDeleteDrawing(d.id)}
                          className="text-slate-400 hover:text-[#F23645] cursor-pointer p-0.5"
                          title="Delete drawing"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 space-y-3 font-mono text-xs">
              <span className="font-bold text-white text-sm">Data Window</span>
              <div className="space-y-1.5 text-slate-500 dark:text-[#787B86] pt-2">
                <div>Symbol: <span className="text-white">{currentSymbol}</span></div>
                <div>Source: <span className="text-white">Binance & Finnhub Live</span></div>
                <div>Status: <span className="text-[#089981]">ONLINE</span></div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 40px Far-Right Vertical Strip of Icons */}
      <div className="w-[40px] bg-white dark:bg-[#131722] border-l border-slate-200 dark:border-[#2A2E39] flex flex-col items-center py-2 justify-between text-slate-500 dark:text-[#787B86]">
        <div className="flex flex-col items-center gap-1.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isTabActive = activeTab === tab.id && !collapsed;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  if (activeTab === tab.id && !collapsed) {
                    onToggleCollapse();
                  } else {
                    setActiveTab(tab.id);
                    if (collapsed) onToggleCollapse();
                  }
                }}
                className={`w-8 h-8 rounded flex items-center justify-center transition-all cursor-pointer relative group ${isTabActive ? 'bg-slate-100 dark:bg-[#2A2E39] text-[#2962FF]' : 'hover:bg-slate-100 dark:hover:bg-slate-100 dark:bg-[#2A2E39] hover:text-slate-800 dark:text-[#D1D4DC]'
                  }`}
                title={tab.title}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        </div>

        {/* Bottom strip toggle button */}
        <button
          onClick={onToggleCollapse}
          className="w-8 h-8 rounded flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-100 dark:bg-[#2A2E39] text-slate-500 dark:text-[#787B86] hover:text-white transition-colors cursor-pointer"
          title={collapsed ? 'Expand panel' : 'Collapse panel'}
        >
          <Sparkles className="w-4 h-4" />
        </button>
      </div>

      {/* TRADINGVIEW-STYLE SYMBOL SEARCH MODAL */}
      {showAddModal && (
        <div
          onClick={() => setShowAddModal(false)}
          className="fixed inset-0 z-[150] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white dark:bg-[#1E222D] border border-slate-200 dark:border-[#2A2E39] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
          >
            {/* Search Input Header */}
            <div className="px-4 py-3 border-b border-slate-200 dark:border-[#2A2E39] flex items-center gap-3">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={addTickerInput}
                onChange={(e) => setAddTickerInput(e.target.value.toUpperCase())}
                placeholder="Search symbol, pair, or company (e.g. WLDUSDT, XRPUSD, EURUSD, AAPL)..."
                className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none font-medium"
                autoFocus
              />
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#2A2E39] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Category Filter Pills */}
            <div className="px-4 py-2.5 border-b border-slate-100 dark:border-[#2A2E39] flex items-center gap-1.5 overflow-x-auto">
              {(['All', 'Crypto', 'Forex', 'Stocks', 'Commodities', 'Indices'] as const).map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSymbolCategory(cat)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                    symbolCategory === cat
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-[#131722] text-slate-600 dark:text-[#787B86] hover:bg-slate-200 dark:hover:bg-[#2A2E39]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Symbol Results List */}
            <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-[#2A2E39]/50 flex-1">
              {[
                { symbol: 'BTCUSD', name: 'Bitcoin / US Dollar', type: 'Crypto', exchange: 'BINANCE' },
                { symbol: 'ETHUSD', name: 'Ethereum / US Dollar', type: 'Crypto', exchange: 'BINANCE' },
                { symbol: 'SOLUSD', name: 'Solana / US Dollar', type: 'Crypto', exchange: 'BINANCE' },
                { symbol: 'WLDUSDT', name: 'WLD / TetherUS', type: 'Crypto', exchange: 'BINANCE' },
                { symbol: 'XRPUSD', name: 'Ripple / US Dollar', type: 'Crypto', exchange: 'BINANCE' },
                { symbol: 'BNBUSD', name: 'BNB / US Dollar', type: 'Crypto', exchange: 'BINANCE' },
                { symbol: 'DOGEUSD', name: 'Dogecoin / US Dollar', type: 'Crypto', exchange: 'BINANCE' },
                { symbol: 'ADAUSD', name: 'Cardano / US Dollar', type: 'Crypto', exchange: 'BINANCE' },
                { symbol: 'AVAXUSD', name: 'Avalanche / US Dollar', type: 'Crypto', exchange: 'BINANCE' },
                { symbol: 'LINKUSDT', name: 'Chainlink / TetherUS', type: 'Crypto', exchange: 'BINANCE' },
                { symbol: 'EURUSD', name: 'Euro / US Dollar', type: 'Forex', exchange: 'OANDA' },
                { symbol: 'GBPUSD', name: 'British Pound / US Dollar', type: 'Forex', exchange: 'OANDA' },
                { symbol: 'USDJPY', name: 'US Dollar / Japanese Yen', type: 'Forex', exchange: 'FX' },
                { symbol: 'AUDUSD', name: 'Australian Dollar / US Dollar', type: 'Forex', exchange: 'OANDA' },
                { symbol: 'XAUUSD', name: 'Gold Bullion / US Dollar', type: 'Commodities', exchange: 'OANDA' },
                { symbol: 'US30', name: 'US30 Index (Cash)', type: 'Indices', exchange: 'BLACKBULL' },
                { symbol: 'AAPL', name: 'Apple Inc.', type: 'Stocks', exchange: 'NASDAQ' },
                { symbol: 'NVDA', name: 'NVIDIA Corporation', type: 'Stocks', exchange: 'NASDAQ' },
                { symbol: 'TSLA', name: 'Tesla Inc.', type: 'Stocks', exchange: 'NASDAQ' },
                { symbol: 'MSFT', name: 'Microsoft Corporation', type: 'Stocks', exchange: 'NASDAQ' },
                ...allBinancePairs,
              ]
                .filter((item) => symbolCategory === 'All' || item.type === symbolCategory)
                .filter(
                  (item) =>
                    !addTickerInput.trim() ||
                    item.symbol.includes(addTickerInput.trim()) ||
                    item.name.toUpperCase().includes(addTickerInput.trim())
                )
                .map((item) => {
                  const alreadyAdded = watchlist.some((w) => w.symbol === item.symbol);
                  return (
                    <div
                      key={item.symbol}
                      onClick={() => {
                        if (!alreadyAdded) onAddToWatchlist(item.symbol);
                        onSelectSymbol(item.symbol);
                        setAddTickerInput('');
                        setShowAddModal(false);
                      }}
                      className="px-4 py-2.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-[#131722] cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-[#2A2E39] flex items-center justify-center text-[10px] font-bold text-slate-700 dark:text-white shrink-0">
                          {item.symbol.slice(0, 3)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 dark:text-white">{item.symbol}</div>
                          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#787B86] truncate">
                            <span>{item.name}</span>
                            <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-[#2A2E39] text-[9px] uppercase font-mono">
                              {item.type}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-[11px] font-mono text-slate-400 dark:text-[#787B86]">
                          {item.exchange}
                        </span>
                        {alreadyAdded ? (
                          <Check className="w-4 h-4 text-[#089981]" />
                        ) : (
                          <Plus className="w-4 h-4 text-slate-500 dark:text-[#787B86]" />
                        )}
                      </div>
                    </div>
                  );
                })}

              {isSearchingFinnhub && (
                <div className="px-4 py-2 text-xs text-slate-400 font-mono">
                  Searching Finnhub global symbols...
                </div>
              )}

              {finnhubResults.map((item) => {
                const alreadyAdded = watchlist.some((w) => w.symbol === item.symbol);
                return (
                  <div
                    key={`fh-${item.symbol}-${item.name}`}
                    onClick={() => {
                      if (!alreadyAdded) onAddToWatchlist(item.symbol);
                      onSelectSymbol(item.symbol);
                      setAddTickerInput('');
                      setShowAddModal(false);
                    }}
                    className="px-4 py-2.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-[#131722] cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-[#2962FF]/10 flex items-center justify-center text-[10px] font-bold text-[#2962FF] shrink-0">
                        {item.symbol.slice(0, 3)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 dark:text-white">{item.symbol}</div>
                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#787B86] truncate">
                          <span>{item.name}</span>
                          <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-[#2A2E39] text-[9px] uppercase font-mono">
                            {item.type}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-[11px] font-mono text-slate-400 dark:text-[#787B86]">
                        {item.exchange}
                      </span>
                      {alreadyAdded ? (
                        <Check className="w-4 h-4 text-[#089981]" />
                      ) : (
                        <Plus className="w-4 h-4 text-slate-500 dark:text-[#787B86]" />
                      )}
                    </div>
                  </div>
                );
              })}

              {addTickerInput.trim() && (
                <div
                  onClick={() => {
                    onAddToWatchlist(addTickerInput.trim());
                    onSelectSymbol(addTickerInput.trim());
                    setAddTickerInput('');
                    setShowAddModal(false);
                  }}
                  className="px-4 py-3 flex items-center justify-between bg-[#2962FF]/5 hover:bg-[#2962FF]/10 cursor-pointer"
                >
                  <span className="text-xs font-semibold text-[#2962FF]">
                    Add &amp; open custom symbol &ldquo;{addTickerInput.trim()}&rdquo;
                  </span>
                  <Plus className="w-4 h-4 text-[#2962FF]" />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
