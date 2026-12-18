export type TimeframeId = '1m' | '5m' | '15m' | '1h' | '4h' | '1D' | '1W';

export type ChartStyleType = 'candles' | 'hollow' | 'line' | 'area';

export type DrawingToolId =
  | 'cursor'
  | 'trendline'
  | 'ray'
  | 'vertical_line'
  | 'rectangle'
  | 'arrow'
  | 'fibonacci'
  | 'brush'
  | 'text'
  | 'long_position'
  | 'short_position'
  | 'ruler';

export interface Point {
  x: number;
  y: number;
  price?: number;
  time?: number;
  logical?: number;
}

export interface DrawingItem {
  id: string;
  tool: DrawingToolId;
  points: Point[];
  color?: string;
  text?: string;
  riskReward?: {
    entry: number;
    target: number;
    stop: number;
  };
  completed: boolean;
}

export interface IndicatorSettings {
  ema20: { enabled: boolean; period: number; color: string; visible: boolean };
  sma50: { enabled: boolean; period: number; color: string; visible: boolean };
  bollinger: { enabled: boolean; period: number; stdDev: number; color: string; visible: boolean };
}

export interface OHLCData {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  change?: number;
  changePercent?: number;
}
