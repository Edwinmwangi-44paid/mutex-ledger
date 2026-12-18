import React from 'react';
import {
  MousePointer2,
  TrendingUp,
  Minus,
  Sliders,
  Paintbrush,
  Type,
  TrendingDown,
  Ruler,
  Magnet,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Trash2,
  Square,
  ArrowUpRight,
  SeparatorVertical,
} from 'lucide-react';
import { DrawingToolId } from './types';

interface DrawingSidebarProps {
  activeTool: DrawingToolId;
  onSelectTool: (tool: DrawingToolId) => void;
  magnetEnabled: boolean;
  onToggleMagnet: () => void;
  drawingsLocked: boolean;
  onToggleLock: () => void;
  drawingsHidden: boolean;
  onToggleHide: () => void;
  onClearDrawings: () => void;
  drawingsCount: number;
}

export const DrawingSidebar: React.FC<DrawingSidebarProps> = ({
  activeTool,
  onSelectTool,
  magnetEnabled,
  onToggleMagnet,
  drawingsLocked,
  onToggleLock,
  drawingsHidden,
  onToggleHide,
  onClearDrawings,
  drawingsCount,
}) => {
  const tools: Array<{ id: DrawingToolId; icon: React.FC<{ className?: string }>; title: string }> = [
    { id: 'cursor', icon: MousePointer2, title: 'Crosshair / Pointer (V)' },
    { id: 'trendline', icon: TrendingUp, title: 'Trend Line (T)' },
    { id: 'ray', icon: Minus, title: 'Horizontal Ray (H)' },
    { id: 'vertical_line', icon: SeparatorVertical, title: 'Vertical Line' },
    { id: 'rectangle', icon: Square, title: 'Supply / Demand Zone' },
    { id: 'arrow', icon: ArrowUpRight, title: 'Arrow Annotation' },
    { id: 'fibonacci', icon: Sliders, title: 'Fibonacci Retracement (F)' },
    { id: 'brush', icon: Paintbrush, title: 'Brush Freehand Annotation (B)' },
    { id: 'text', icon: Type, title: 'Text Note (N)' },
    { id: 'long_position', icon: TrendingUp, title: 'Long Position Tool' },
    { id: 'short_position', icon: TrendingDown, title: 'Short Position Tool' },
    { id: 'ruler', icon: Ruler, title: 'Measure / Ruler Tool (Shift+Click)' },
  ];

  return (
    <div className="w-[48px] bg-white dark:bg-[#131722] border-r border-slate-200 dark:border-[#2A2E39] flex flex-col items-center py-2 justify-between text-slate-500 dark:text-[#787B86] shrink-0 select-none z-20 h-full overflow-hidden">
      {/* Upper drawing tool icons - scrollable so bottom utility bar stays pinned */}
      <div className="flex flex-col items-center gap-1 w-full px-1 overflow-y-auto min-h-0 flex-1">
        {tools.map((t) => {
          const Icon = t.icon;
          const isActive = activeTool === t.id;
          return (
            <button
              key={t.id}
              onClick={() => onSelectTool(t.id)}
              className={`w-9 h-9 rounded flex items-center justify-center transition-all cursor-pointer relative group ${isActive
                  ? 'bg-[#2962FF] text-white shadow-sm'
                  : 'hover:bg-slate-100 dark:hover:bg-[#2A2E39] hover:text-slate-900 dark:hover:text-[#D1D4DC]'
                }`}
              title={t.title}
            >
              <Icon className="w-4 h-4" />
              {/* Tooltip on right */}
              <div className="absolute left-full ml-2 px-2 py-1 bg-slate-900 dark:bg-[#1E222D] text-white text-[10px] rounded shadow-lg whitespace-nowrap pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50 border border-slate-700 dark:border-[#2A2E39]">
                {t.title}
              </div>
            </button>
          );
        })}
      </div>

      {/* Bottom utility controls: Magnet, Lock, Hide, Trash big markets */}
      <div className="flex flex-col items-center gap-1 w-full px-1 border-t border-slate-200 dark:border-[#2A2E39] pt-2">
        {/* Magnet Snap to OHLC */}
        <button
          onClick={onToggleMagnet}
          className={`w-9 h-9 rounded flex items-center justify-center transition-all cursor-pointer ${magnetEnabled
              ? 'bg-[#2962FF]/20 text-[#2962FF] border border-[#2962FF]/40'
              : 'hover:bg-slate-100 dark:hover:bg-slate-100 dark:bg-[#2A2E39] hover:text-slate-800 dark:text-[#D1D4DC]'
            }`}
          title={magnetEnabled ? 'Magnet Snap: ON' : 'Magnet Snap: OFF'}
        >
          <Magnet className="w-4 h-4" />
        </button>

        {/* Lock Drawings */}
        <button
          onClick={onToggleLock}
          className={`w-9 h-9 rounded flex items-center justify-center transition-all cursor-pointer ${drawingsLocked
              ? 'bg-[#F23645]/20 text-[#F23645] border border-[#F23645]/40'// the css border colours and feature
              : 'hover:bg-slate-100 dark:hover:bg-slate-100 dark:bg-[#2A2E39] hover:text-slate-800 dark:text-[#D1D4DC]'
            }`}
          title={drawingsLocked ? 'Unlock All Drawings' : 'Lock All Drawings'}
        >
          {drawingsLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
        </button>

        {/* Hide / Show Drawings - basically all drawing in react*/}
        <button
          onClick={onToggleHide}
          className={`w-9 h-9 rounded flex items-center justify-center transition-all cursor-pointer ${drawingsHidden
              ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
              : 'hover:bg-slate-100 dark:hover:bg-slate-100 dark:bg-[#2A2E39] hover:text-slate-800 dark:text-[#D1D4DC]'
            }`}
          title={drawingsHidden ? 'Show Drawings' : 'Hide Drawings'}
        >
          {drawingsHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>

        {/* Trash / Delete Drawings -  all recycle bin features*/}
        <button
          onClick={onClearDrawings}
          disabled={drawingsCount === 0}
          className={`w-9 h-9 rounded flex items-center justify-center transition-all ${drawingsCount > 0
              ? 'hover:bg-rose-500/20 hover:text-[#F23645] cursor-pointer'
              : 'opacity-40 cursor-not-allowed'// for every drawing here on every drawing count
            }`}
          title={`Clear all drawings (${drawingsCount})`}
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
