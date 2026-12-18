import React, { useState, useEffect } from 'react';

interface BottomFooterProps {
  onRangeZoom: (range: '1D' | '5D' | '1M' | '3M' | '6M' | 'YTD' | '1Y' | 'All') => void;
  percentScale: boolean;
  onTogglePercentScale: () => void;
  logScale: boolean;
  onToggleLogScale: () => void;
  autoScale: boolean;
  onToggleAutoScale: () => void;
}

export const BottomFooter: React.FC<BottomFooterProps> = ({
  onRangeZoom,
  percentScale,
  onTogglePercentScale,
  logScale,
  onToggleLogScale,
  autoScale,
  onToggleAutoScale,
}) => {
  const [activeRange, setActiveRange] = useState<string>('1M');
  const [currentTime, setCurrentTime] = useState<string>('');

  useEffect(() => {
    const updateTime = () => {
      // UTC+03:00 timezone formatting
      const now = new Date();
      const utc = now.getTime() + now.getTimezoneOffset() * 60000;
      const eatTime = new Date(utc + 3 * 3600000);
      setCurrentTime(
        eatTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
      );
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const ranges: Array<'1D' | '5D' | '1M' | '3M' | '6M' | 'YTD' | '1Y' | 'All'> = [
    '1D',
    '5D',
    '1M',
    '3M',
    '6M',
    'YTD',
    '1Y',
    'All',
  ];

  return (
    <div className="h-[32px] bg-white dark:bg-[#131722] border-t border-slate-200 dark:border-[#2A2E39] px-3 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-[#787B86] select-none z-30 shrink-0">
      {/* Left: Range Zoom buttons */}
      <div className="flex items-center gap-1">
        {ranges.map((r) => (
          <button
            key={r}
            onClick={() => {
              setActiveRange(r);
              onRangeZoom(r);
            }}
            className={`px-1.5 py-0.5 rounded transition-all cursor-pointer ${
              activeRange === r
                ? 'text-[#2962FF] font-bold bg-[#2962FF]/10'
                : 'hover:text-slate-800 dark:text-[#D1D4DC] hover:bg-slate-100 dark:hover:bg-slate-100 dark:bg-[#2A2E39]'
            }`}
          >
            {r}
          </button>
        ))}
      </div>

      {/* Right: Live UTC+03:00 clock & % / log / auto controls */}
      <div className="flex items-center gap-3">
        <span className="text-slate-800 dark:text-[#D1D4DC] font-mono">{currentTime} (UTC+03:00)</span>

        <div className="h-3 w-[1px] bg-slate-100 dark:bg-[#2A2E39]" />

        <div className="flex items-center gap-1">
          <button
            onClick={onTogglePercentScale}
            className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
              percentScale ? 'text-[#2962FF] font-bold bg-[#2962FF]/10' : 'hover:text-slate-800 dark:text-[#D1D4DC]'
            }`}
            title="Percentage Price Scale"
          >
            %
          </button>
          <button
            onClick={onToggleLogScale}
            className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
              logScale ? 'text-[#2962FF] font-bold bg-[#2962FF]/10' : 'hover:text-slate-800 dark:text-[#D1D4DC]'
            }`}
            title="Logarithmic Price Scale"
          >
            log
          </button>
          <button
            onClick={onToggleAutoScale}
            className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
              autoScale ? 'text-[#2962FF] font-bold bg-[#2962FF]/10' : 'hover:text-slate-800 dark:text-[#D1D4DC]'
            }`}
            title="Auto-fit Price Scale"
          >
            auto
          </button>
        </div>
      </div>
    </div>
  );
};
