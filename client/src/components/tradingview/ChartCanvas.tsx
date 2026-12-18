import React, { useEffect, useRef, useState, useImperativeHandle, forwardRef } from 'react';
import {
  createChart,
  IChartApi,
  ISeriesApi,
  CandlestickData,
  LineData,
  Time,
  ColorType,
  CandlestickSeries,
  LineSeries,
  HistogramSeries,
  AreaSeries,
  PriceScaleMode,
} from 'lightweight-charts';
import { Eye, EyeOff, Settings, X, Copy, Lock, Trash2 } from 'lucide-react';
import { ChartStyleType, DrawingItem, DrawingToolId, IndicatorSettings, OHLCData, Point } from './types';
import { useMarketData } from '../../hooks/useMarketData';
// for all marketdata analysis
export interface ChartCanvasHandle {
  getChartCanvas: () => HTMLCanvasElement | null;
  setVisibleRange: (fromLogical: number, toLogical: number) => void;
  resetLogicalRange: () => void;
  timeScale: () => any;
  chartApi: () => IChartApi | null;
}

interface ChartCanvasProps {
  candles: any[];
  chartStyle: ChartStyleType;
  indicators: IndicatorSettings;
  onUpdateIndicators: (updater: (prev: IndicatorSettings) => IndicatorSettings) => void;
  activeDrawingTool: DrawingToolId;
  onDrawingComplete: (drawing: DrawingItem) => void;
  onDeleteDrawing?: (id: string) => void;
  onUpdateDrawing?: (drawing: DrawingItem) => void;
  onCloneDrawing?: (drawing: DrawingItem) => void;
  drawings: DrawingItem[];
  drawingsHidden: boolean;
  drawingsLocked: boolean;
  gridlinesVisible: boolean;
  percentScale: boolean;
  logScale: boolean;
  autoScale: boolean;
  currentSymbol: string;
  timeframe: string;
}

export const ChartCanvas = forwardRef<ChartCanvasHandle, ChartCanvasProps>(
  (
    {
      candles,
      chartStyle,
      indicators,
      onUpdateIndicators,
      activeDrawingTool,
      onDrawingComplete,
      onDeleteDrawing,
      onUpdateDrawing,
      onCloneDrawing,
      drawings,
      drawingsHidden,
      drawingsLocked,
      gridlinesVisible,
      percentScale,
      logScale,
      autoScale,
      currentSymbol,
      timeframe,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const overlayCanvasRef = useRef<HTMLCanvasElement>(null);

    const chartRef = useRef<IChartApi | null>(null);
    const mainSeriesRef = useRef<ISeriesApi<any> | null>(null);
    const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
    const ema20SeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
    const sma50SeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
    const bbUpperSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
    const bbLowerSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);

    const [hoveredOHLC, setHoveredOHLC] = useState<OHLCData | null>(null);
    const [latestOHLC, setLatestOHLC] = useState<OHLCData | null>(null);
    const [currentEmaVal, setCurrentEmaVal] = useState<number | null>(null);
    const [currentSmaVal, setCurrentSmaVal] = useState<number | null>(null);

    const { candles: liveCandles, volumes: liveVolumes, ema20: liveEma20, loadMoreHistory } = useMarketData(currentSymbol, timeframe);
    const hasFitRef = useRef(false);
    const prevLengthRef = useRef(0);

    useEffect(() => {
      hasFitRef.current = false;
      prevLengthRef.current = 0;
    }, [currentSymbol, timeframe]);// all symbols and timeframe purposes

    useEffect(() => {
      if (!chartRef.current || !mainSeriesRef.current || liveCandles.length === 0) return;

      const formatted = liveCandles.map((c) => ({
        time: c.time as Time,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }));

      const prevLen = prevLengthRef.current;
      const prevRange = hasFitRef.current ? chartRef.current.timeScale().getVisibleLogicalRange() : null;

      if (chartStyle === 'candles' || chartStyle === 'hollow') {
        (mainSeriesRef.current as ISeriesApi<'Candlestick'>).setData(formatted);// all the formatted candlestick file basiaccly
      } else {
        (mainSeriesRef.current as ISeriesApi<'Line' | 'Area'>).setData(
          formatted.map((c) => ({ time: c.time, value: c.close }))
        );
      }

      if (volumeSeriesRef.current) {
        volumeSeriesRef.current.setData(
          liveVolumes.map((v) => ({ time: v.time as Time, value: v.value, color: v.color }))
        );
      }

      if (ema20SeriesRef.current) {
        ema20SeriesRef.current.setData(
          liveEma20.map((e) => ({ time: e.time as Time, value: e.value }))
        );
      }

      const last = liveCandles[liveCandles.length - 1];
      if (last) {
        const change = last.close - last.open;
        const changePercent = last.open > 0 ? (change / last.open) * 100 : 0;
        setLatestOHLC({
          open: last.open,
          high: last.high,
          low: last.low,
          close: last.close,
          change,
          changePercent,
        });
      }
      if (liveEma20.length > 0) {
        setCurrentEmaVal(liveEma20[liveEma20.length - 1].value);
      }

      if (!hasFitRef.current) {
        const total = liveCandles.length;
        chartRef.current.timeScale().setVisibleLogicalRange({
          from: Math.max(0, total - 100),
          to: total + 5,
        });
        hasFitRef.current = true;
      } else if (prevLen > 0 && liveCandles.length - prevLen > 1 && prevRange) {
        // Preserve exact scroll/zoom position when older historical candles are prepended
        const delta = liveCandles.length - prevLen;
        chartRef.current.timeScale().setVisibleLogicalRange({
          from: prevRange.from + delta,
          to: prevRange.to + delta,
        });
      }
      prevLengthRef.current = liveCandles.length;
    }, [liveCandles, liveVolumes, liveEma20, chartStyle]);

    useEffect(() => {
      const chart = chartRef.current;
      if (!chart) return;
      const handler = (range: { from: number; to: number } | null) => {
        if (range && range.from < 10) {
          loadMoreHistory();
        }
      };
      chart.timeScale().subscribeVisibleLogicalRangeChange(handler);
      return () => {
        chart.timeScale().unsubscribeVisibleLogicalRangeChange(handler);
      };
    }, [loadMoreHistory]);

    // In-progress drawing state for the app neccessary drawing
    const [isDrawing, setIsDrawing] = useState<boolean>(false);
    const [currentDrawingPoints, setCurrentDrawingPoints] = useState<Point[]>([]);
    const [contextMenu, setContextMenu] = useState<{
      x: number;
      y: number;
      drawing: DrawingItem;
    } | null>(null);
    const [textInput, setTextInput] = useState<{
      x: number;
      y: number;
      value: string;
    } | null>(null);
    const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);
    const [propertiesDrawingId, setPropertiesDrawingId] = useState<string | null>(null);
    const [draggingHandle, setDraggingHandle] = useState<{
      drawingId: string;
      pointIndex: number;
    } | null>(null);
    const [draggingDrawing, setDraggingDrawing] = useState<{
      drawingId: string;
      startX: number;
      startY: number;
      origPoints: Array<{ x: number; y: number }>;
    } | null>(null);

    const findDrawingAtPoint = (x: number, y: number): DrawingItem | null => {
      const threshold = 14;
      for (let i = drawings.length - 1; i >= 0; i--) {
        const d = drawings[i];
        const pts = d.points?.map(resolvePoint);
        if (!pts || pts.length === 0) continue;
        if (d.tool === 'vertical_line' && Math.abs(x - pts[0].x) <= threshold) return d;
        if (d.tool === 'ray' && Math.abs(y - pts[0].y) <= threshold) return d;
        if (pts.some((p) => Math.hypot(p.x - x, p.y - y) <= threshold)) return d;
        if (pts.length >= 2) {
          const minX = Math.min(pts[0].x, pts[1].x) - threshold;
          const maxX = Math.max(pts[0].x, pts[1].x) + threshold;
          const minY = Math.min(pts[0].y, pts[1].y) - threshold;
          const maxY = Math.max(pts[0].y, pts[1].y) + threshold;
          if (x >= minX && x <= maxX && y >= minY && y <= maxY) return d;
        }
      }
      return null;
    };

    const handleCanvasContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const hit = findDrawingAtPoint(x, y);
      if (hit) {
        e.preventDefault();
        setContextMenu({ x, y, drawing: hit });
      } else {
        setContextMenu(null);
      }
    };

    useImperativeHandle(ref, () => ({
      getChartCanvas: () => {
        if (!containerRef.current) return null;
        return containerRef.current.querySelector('canvas');
      },
      setVisibleRange: (fromLogical: number, toLogical: number) => {
        if (!chartRef.current) return;
        chartRef.current.timeScale().setVisibleLogicalRange({
          from: fromLogical,
          to: toLogical,
        });
      },
      resetLogicalRange: () => {
        if (!chartRef.current) return;
        chartRef.current.timeScale().resetTimeScale();
      },
      timeScale: () => chartRef.current?.timeScale(),
      chartApi: () => chartRef.current,
    }));

    // 1. INITIALIZE CHART INSTANCE WITH NO WATERMARK
    useEffect(() => {
      if (!containerRef.current) return;

      // Clean up previous instance
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }

      const container = containerRef.current;
      const chart = createChart(container, {
        width: container.clientWidth,
        height: container.clientHeight,
        layout: {
          background: { type: ColorType.Solid, color: document.documentElement.classList.contains('dark') ? '#131722' : '#FFFFFF' },
          textColor: document.documentElement.classList.contains('dark') ? '#787B86' : '#475569',
          fontSize: 11,
          fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
          attributionLogo: false, // CRITICAL: COMPLETELY REMOVES BOTTOM-LEFT "TV" LOGO - meant for tv logos and basiccaly all the attribute behind that
        },
        grid: {
          vertLines: {
            color: document.documentElement.classList.contains('dark') ? 'rgba(255, 255, 255, 0.04)' : 'rgba(15, 23, 42, 0.06)',
            style: 1,//  this lines fall through the grid
          },
          horzLines: {
            color: document.documentElement.classList.contains('dark') ? 'rgba(255, 255, 255, 0.04)' : 'rgba(15, 23, 42, 0.06)',
            style: 1,
          },
        },
        crosshair: {
          mode: 1, // Magnet crosshair
          vertLine: {
            color: '#758696',
            width: 1,
            style: 2, // Dashed
            labelBackgroundColor: document.documentElement.classList.contains('dark') ? '#2A2E39' : '#334155',
          },
          horzLine: {
            color: '#758696',
            width: 1,
            style: 2, // for the dashed style only
            labelBackgroundColor: document.documentElement.classList.contains('dark') ? '#2A2E39' : '#334155',
          },
        },
        rightPriceScale: {
          borderColor: document.documentElement.classList.contains('dark') ? '#2A2E39' : '#E2E8F0',
          textColor: document.documentElement.classList.contains('dark') ? '#94A3B8' : '#475569',
          autoScale: autoScale,
          mode: percentScale
            ? PriceScaleMode.Percentage
            : logScale
              ? PriceScaleMode.Logarithmic
              : PriceScaleMode.Normal,
        },
        timeScale: {
          borderColor: document.documentElement.classList.contains('dark') ? '#2A2E39' : '#E2E8F0',
          timeVisible: true,
          secondsVisible: false,
        },
      });

      chartRef.current = chart;

      const themeObserver = new MutationObserver(() => {//  this are custom themes for the obscer
        const dark = document.documentElement.classList.contains('dark');
        chart.applyOptions({
          layout: {
            background: { type: ColorType.Solid, color: dark ? '#131722' : '#FFFFFF' },
            textColor: dark ? '#787B86' : '#475569',
          },
          grid: {
            vertLines: {
              color: dark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(15, 23, 42, 0.06)',
              style: 1,
            },
            horzLines: {
              color: dark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(15, 23, 42, 0.06)',
              style: 1,
            },
          },
          crosshair: {
            vertLine: { labelBackgroundColor: dark ? '#2A2E39' : '#334155' },
            horzLine: { labelBackgroundColor: dark ? '#2A2E39' : '#334155' },
          },
          rightPriceScale: {
            borderColor: dark ? '#2A2E39' : '#E2E8F0',
            textColor: dark ? '#94A3B8' : '#475569',
          },
          timeScale: {
            borderColor: dark ? '#2A2E39' : '#E2E8F0',
          },
        });
      });
      themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

      // Volume Histogram on bottom 20% this tha volume on the trading chart basically
      const volumeSeries = chart.addSeries(HistogramSeries, {
        priceFormat: { type: 'volume' },
        priceScaleId: 'volume',
      });
      chart.priceScale('volume').applyOptions({
        scaleMargins: { top: 0.8, bottom: 0 },
      });
      volumeSeriesRef.current = volumeSeries;

      // EMA 20
      const ema20 = chart.addSeries(LineSeries, {
        color: indicators.ema20.color,
        lineWidth: 1,
        visible: indicators.ema20.enabled && indicators.ema20.visible,
      });
      ema20SeriesRef.current = ema20;

      // SMA 50
      const sma50 = chart.addSeries(LineSeries, {
        color: indicators.sma50.color,
        lineWidth: 1,
        visible: indicators.sma50.enabled && indicators.sma50.visible,
      });
      sma50SeriesRef.current = sma50;

      // Bollinger Bands Upper & Lower
      const bbUpper = chart.addSeries(LineSeries, {
        color: indicators.bollinger.color,
        lineWidth: 1,
        lineStyle: 2,
        visible: indicators.bollinger.enabled && indicators.bollinger.visible,
      });
      bbUpperSeriesRef.current = bbUpper;

      const bbLower = chart.addSeries(LineSeries, {
        color: indicators.bollinger.color,
        lineWidth: 1,
        lineStyle: 2,
        visible: indicators.bollinger.enabled && indicators.bollinger.visible,
      });
      bbLowerSeriesRef.current = bbLower;

      // Crosshair move listener for dynamic live OHLC legend
      chart.subscribeCrosshairMove((param) => {
        if (!param || !param.time || !param.seriesData || !mainSeriesRef.current) {
          setHoveredOHLC(null);
          return;
        }

        const data: any = param.seriesData.get(mainSeriesRef.current);
        if (data) {
          const o = data.open ?? data.value;
          const h = data.high ?? data.value;
          const l = data.low ?? data.value;
          const c = data.close ?? data.value;
          const change = c - o;
          const changePercent = o > 0 ? (change / o) * 100 : 0;// for percent

          setHoveredOHLC({
            time: Number(param.time),
            open: o,
            high: h,
            low: l,
            close: c,
            volume: 0,
            change,
            changePercent,
          });

          // Check indicator values at hovered bar
          if (ema20SeriesRef.current) {
            const emaData: any = param.seriesData.get(ema20SeriesRef.current);
            if (emaData && emaData.value) setCurrentEmaVal(emaData.value);
          }
          if (sma50SeriesRef.current) {
            const smaData: any = param.seriesData.get(sma50SeriesRef.current);
            if (smaData && smaData.value) setCurrentSmaVal(smaData.value);
          }
        } else {
          setHoveredOHLC(null);
        }
      });

      // Resize observer this  for observer on the chart basically
      const resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          if (entry.contentRect.width > 0 && entry.contentRect.height > 0) {
            chart.applyOptions({
              width: entry.contentRect.width,
              height: entry.contentRect.height,
            });
            drawOverlay();
          }
        }
      });
      resizeObserver.observe(container);

      // Create initial main series
      createMainSeries(chart, chartStyle);

      return () => {
        resizeObserver.disconnect();
        try {
          chart.remove();
        } catch (e) {
          console.warn('Error removing chart:', e);
        }
        chartRef.current = null;
        mainSeriesRef.current = null;
        volumeSeriesRef.current = null;
        ema20SeriesRef.current = null;
        sma50SeriesRef.current = null;
        bbUpperSeriesRef.current = null;
        bbLowerSeriesRef.current = null;
      };
    }, []);

    // Helper to create main series
    const createMainSeries = (chart: IChartApi, style: ChartStyleType) => {
      if (mainSeriesRef.current) {
        try {
          chart.removeSeries(mainSeriesRef.current);
        } catch (e) {
          console.warn('Error removing mainSeries:', e);
        }
        mainSeriesRef.current = null;
      }

      if (style === 'candles') {
        const series = chart.addSeries(CandlestickSeries, {
          upColor: '#089981',
          downColor: '#F23645',
          borderVisible: false,
          wickUpColor: '#089981',
          wickDownColor: '#F23645',
        });
        mainSeriesRef.current = series;
      } else if (style === 'hollow') {
        const series = chart.addSeries(CandlestickSeries, {
          upColor: 'transparent',
          downColor: '#F23645',
          borderVisible: true,
          borderColor: '#089981',
          borderUpColor: '#089981',
          borderDownColor: '#F23645',
          wickUpColor: '#089981',
          wickDownColor: '#F23645',
        });
        mainSeriesRef.current = series;
      } else if (style === 'line') {
        const series = chart.addSeries(LineSeries, {
          color: '#2962FF',
          lineWidth: 2,
        });
        mainSeriesRef.current = series;
      } else if (style === 'area') {
        const series = chart.addSeries(AreaSeries, {
          topColor: 'rgba(41, 98, 255, 0.4)',
          bottomColor: 'rgba(41, 98, 255, 0.0)',
          lineColor: '#2962FF',
          lineWidth: 2,
        });
        mainSeriesRef.current = series;
      }

      if (candles && candles.length > 0) {
        applyCandlesData(candles);
      }
    };

    // 2. TOGGLE OR RECREATE MAIN SERIES WHEN CHART STYLE CHANGES
    const isFirstMountRef = useRef(true);
    useEffect(() => {
      if (isFirstMountRef.current) {
        isFirstMountRef.current = false;
        return;
      }
      if (!chartRef.current) return;
      createMainSeries(chartRef.current, chartStyle);
    }, [chartStyle]);

    // 3. APPLY DATA & COMPUTE TECHNICAL INDICATORS
    const applyCandlesData = (rawCandles: any[]) => {
      if (!mainSeriesRef.current || !rawCandles || rawCandles.length === 0) return;

      const formattedCandles: CandlestickData<Time>[] = [];
      const lineData: LineData<Time>[] = [];
      const volumeData: any[] = [];// this voulume depending on what is being traded be it the new or upcoming trading events

      rawCandles.forEach((c) => {
        const t = (c.time ?? Math.floor(new Date(c.timestamp).getTime() / 1000)) as Time;
        const o = Number(c.open);
        const h = Number(c.high);
        const l = Number(c.low);
        const cl = Number(c.close);
        const vol = Number(c.volume || 1000);

        formattedCandles.push({
          time: t,
          open: o,
          high: h,
          low: l,
          close: cl,
        });

        lineData.push({
          time: t,
          value: cl,
        });

        volumeData.push({
          time: t,
          value: vol,
          color: cl >= o ? 'rgba(8, 153, 129, 0.25)' : 'rgba(242, 54, 69, 0.25)',
        });
      });

      const prevLen = prevLengthRef.current;
      const prevRange = hasFitRef.current ? chartRef.current.timeScale().getVisibleLogicalRange() : null;

      if (chartStyle === 'candles' || chartStyle === 'hollow') {
        (mainSeriesRef.current as ISeriesApi<'Candlestick'>).setData(formattedCandles);
      } else {
        (mainSeriesRef.current as ISeriesApi<'Line' | 'Area'>).setData(lineData);
      }

      if (volumeSeriesRef.current) {
        volumeSeriesRef.current.setData(volumeData);
      }

      chartRef.current?.timeScale().fitContent();

      // Update Latest OHLC in Legend
      const last = rawCandles[rawCandles.length - 1];
      if (last) {
        const o = Number(last.open);
        const h = Number(last.high);
        const l = Number(last.low);
        const cl = Number(last.close);
        const change = cl - o;
        const changePercent = o > 0 ? (change / o) * 100 : 0;
        setLatestOHLC({
          time: Number(last.time ?? 0),
          open: o,
          high: h,
          low: l,
          close: cl,
          volume: Number(last.volume || 0),
          change,
          changePercent,
        });
      }

      // Compute EMA 20
      if (ema20SeriesRef.current && indicators.ema20.enabled) {
        const k = 2 / (indicators.ema20.period + 1);
        let ema = lineData[0]?.value || 0;
        const emaData: LineData<Time>[] = [];

        lineData.forEach((pt, idx) => {
          if (idx === 0) {
            ema = pt.value;
          } else {
            ema = pt.value * k + ema * (1 - k);
          }
          emaData.push({ time: pt.time, value: round(ema, 4) });
        });
        ema20SeriesRef.current.setData(emaData);
        if (emaData.length > 0) setCurrentEmaVal(emaData[emaData.length - 1].value);
      }

      // Compute SMA 50
      if (sma50SeriesRef.current && indicators.sma50.enabled) {
        const p = indicators.sma50.period;
        const smaData: LineData<Time>[] = [];
        for (let i = 0; i < lineData.length; i++) {
          if (i >= p - 1) {
            const sum = lineData.slice(i - p + 1, i + 1).reduce((acc, curr) => acc + curr.value, 0);
            smaData.push({ time: lineData[i].time, value: round(sum / p, 4) });
          }
        }
        sma50SeriesRef.current.setData(smaData);
        if (smaData.length > 0) setCurrentSmaVal(smaData[smaData.length - 1].value);
      }

      // Compute Bollinger Bands (20, 2)
      if (bbUpperSeriesRef.current && bbLowerSeriesRef.current && indicators.bollinger.enabled) {
        const p = indicators.bollinger.period;
        const mul = indicators.bollinger.stdDev;
        const upperData: LineData<Time>[] = [];
        const lowerData: LineData<Time>[] = [];

        for (let i = 0; i < lineData.length; i++) {
          if (i >= p - 1) {
            const slice = lineData.slice(i - p + 1, i + 1);
            const mean = slice.reduce((acc, curr) => acc + curr.value, 0) / p;
            const variance = slice.reduce((acc, curr) => acc + Math.pow(curr.value - mean, 2), 0) / p;
            const std = Math.sqrt(variance);
            upperData.push({ time: lineData[i].time, value: round(mean + std * mul, 4) });
            lowerData.push({ time: lineData[i].time, value: round(mean - std * mul, 4) });
          }
        }
        bbUpperSeriesRef.current.setData(upperData);
        bbLowerSeriesRef.current.setData(lowerData);
      }
    };

    const round = (num: number, dec: number) => {
      const f = Math.pow(10, dec);
      return Math.round(num * f) / f;
    };

    useEffect(() => {
      applyCandlesData(candles);
    }, [candles, indicators]);

    // Update indicator visibility
    useEffect(() => {
      ema20SeriesRef.current?.applyOptions({
        visible: indicators.ema20.enabled && indicators.ema20.visible,
      });
      sma50SeriesRef.current?.applyOptions({
        visible: indicators.sma50.enabled && indicators.sma50.visible,
      });
      bbUpperSeriesRef.current?.applyOptions({
        visible: indicators.bollinger.enabled && indicators.bollinger.visible,
      });
      bbLowerSeriesRef.current?.applyOptions({
        visible: indicators.bollinger.enabled && indicators.bollinger.visible,
      });
    }, [indicators]);

    // Update gridlines & scales
    useEffect(() => {
      if (!chartRef.current) return;
      chartRef.current.applyOptions({
        grid: {
          vertLines: { color: gridlinesVisible ? '#2A2E39' : 'transparent' },
          horzLines: { color: gridlinesVisible ? '#2A2E39' : 'transparent' },
        },
        rightPriceScale: {
          autoScale: autoScale,
          mode: percentScale
            ? PriceScaleMode.Percentage
            : logScale
              ? PriceScaleMode.Logarithmic
              : PriceScaleMode.Normal,
        },
      });
    }, [gridlinesVisible, percentScale, logScale, autoScale]);

    // 4. DRAWING CANVAS OVERLAY RENDERING
    const drawOverlay = () => {
      const canvas = overlayCanvasRef.current;
      if (!canvas || !containerRef.current) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const rect = containerRef.current.getBoundingClientRect();
      canvas.width = rect.width;
      canvas.height = rect.height;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (drawingsHidden) return;

      // Render finished drawings
      drawings.forEach((item) => {
        renderDrawingItem(ctx, item);
      });

      // Render in-progress drawing
      if (isDrawing && currentDrawingPoints.length > 0) {
        renderDrawingItem(ctx, {
          id: 'temp',
          tool: activeDrawingTool,
          points: currentDrawingPoints,
          completed: false,
        });
      }
    };

    const toChartPoint = (x: number, y: number): Point => {
      const timeVal = chartRef.current?.timeScale().coordinateToTime(x);
      const logicalVal = chartRef.current?.timeScale().coordinateToLogical(x);
      const priceVal = mainSeriesRef.current?.coordinateToPrice(y);
      return {
        x,
        y,
        time: typeof timeVal === 'number' ? timeVal : undefined,
        logical: typeof logicalVal === 'number' ? logicalVal : undefined,
        price: typeof priceVal === 'number' ? priceVal : undefined,
      };
    };

    const resolvePoint = (p: Point): { x: number; y: number } => {
      const rxFromLogical =
        p.logical !== undefined
          ? chartRef.current?.timeScale().logicalToCoordinate(p.logical as any)
          : null;
      const rxFromTime =
        rxFromLogical === null && p.time !== undefined
          ? chartRef.current?.timeScale().timeToCoordinate(p.time as Time)
          : null;
      const rx = rxFromLogical ?? rxFromTime;
      const ry =
        p.price !== undefined
          ? mainSeriesRef.current?.priceToCoordinate(p.price)
          : null;
      return {
        x: typeof rx === 'number' ? rx : p.x,
        y: typeof ry === 'number' ? ry : p.y,
      };
    };

    const renderDrawingItem = (ctx: CanvasRenderingContext2D, item: DrawingItem) => {
      const pts = item.points?.map(resolvePoint);
      if (!pts || pts.length === 0) return;

      ctx.save();
      ctx.lineWidth = 1.5;

      if (item.tool === 'trendline' && pts.length >= 2) {
        ctx.strokeStyle = '#2962FF';
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.stroke();
      } else if (item.tool === 'vertical_line' && pts.length >= 1) {
        ctx.strokeStyle = '#2962FF';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(pts[0].x, 0);
        ctx.lineTo(pts[0].x, ctx.canvas.height);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (item.tool === 'rectangle' && pts.length >= 2) {
        const x = Math.min(pts[0].x, pts[1].x);
        const y = Math.min(pts[0].y, pts[1].y);
        const w = Math.abs(pts[1].x - pts[0].x);
        const h = Math.abs(pts[1].y - pts[0].y);
        const baseColor = item.color || '#2962FF';
        ctx.fillStyle = `${baseColor}24`;
        ctx.strokeStyle = baseColor;
        ctx.fillRect(x, y, w, h);
        ctx.strokeRect(x, y, w, h);
      } else if (item.tool === 'arrow' && pts.length >= 2) {
        const [p1, p2] = pts;
        const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        const headLen = 10;
        ctx.strokeStyle = '#F59E0B';
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(p2.x, p2.y);
        ctx.lineTo(p2.x - headLen * Math.cos(angle - Math.PI / 6), p2.y - headLen * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(p2.x - headLen * Math.cos(angle + Math.PI / 6), p2.y - headLen * Math.sin(angle + Math.PI / 6));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Draw anchor handle circles
        [pts[0], pts[1]].forEach((p) => {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (item.tool === 'ray' && pts.length >= 2) {
        ctx.strokeStyle = '#089981';
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        // Extend to canvas right boundary
        ctx.lineTo(ctx.canvas.width, pts[0].y);
        ctx.stroke();
      } else if (item.tool === 'fibonacci' && pts.length >= 2) {
        const y0 = pts[0].y;
        const y1 = pts[1].y;//y1
        const span = y1 - y0;
        const leftX = Math.min(pts[0].x, pts[1].x);
        const rawRightX = Math.max(pts[0].x, pts[1].x);
        const rightX = Math.max(rawRightX, leftX + 120);//depends on the complexity of the Maths

        const levels = [
          { label: '0', pct: 0, color: '#787B86', fill: 'rgba(120, 123, 134, 0.08)' },
          { label: '0.236', pct: 0.236, color: '#F23645', fill: 'rgba(242, 54, 69, 0.08)' },
          { label: '0.382', pct: 0.382, color: '#FF9800', fill: 'rgba(255, 152, 0, 0.08)' },
          { label: '0.5', pct: 0.5, color: '#089981', fill: 'rgba(8, 153, 129, 0.08)' },
          { label: '0.618', pct: 0.618, color: '#00BCD4', fill: 'rgba(0, 188, 212, 0.08)' },
          { label: '0.786', pct: 0.786, color: '#2962FF', fill: 'rgba(41, 98, 255, 0.08)' },
          { label: '1', pct: 1.0, color: '#787B86', fill: 'rgba(120, 123, 134, 0.08)' },
        ];

        // Shaded bands between consecutive levels
        for (let i = 0; i < levels.length - 1; i++) {
          const yA = y0 + span * levels[i].pct;
          const yB = y0 + span * levels[i + 1].pct;
          ctx.fillStyle = levels[i + 1].fill;
          ctx.fillRect(leftX, Math.min(yA, yB), rightX - leftX, Math.abs(yB - yA));
        }

        // Diagonal dashed anchor line between start and end points
        ctx.strokeStyle = '#787B86';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Horizontal Fib levels + price labels price range for out fibonnacci
        levels.forEach((lvl) => {
          const y = y0 + span * lvl.pct;
          ctx.strokeStyle = lvl.color;
          ctx.beginPath();
          ctx.moveTo(leftX, y);
          ctx.lineTo(rightX, y);
          ctx.stroke();

          const price = mainSeriesRef.current?.coordinateToPrice(y);
          const priceText = typeof price === 'number' ? ` (${price.toFixed(2)})` : '';
          ctx.fillStyle = lvl.color;
          ctx.font = '10px monospace';
          ctx.fillText(`${lvl.label}${priceText}`, leftX + 4, y - 3);//maths analsyis for out fib
        });
      } else if (item.tool === 'brush') {
        ctx.strokeStyle = '#FF9800';
        ctx.beginPath();
        pts.forEach((p, i) => {
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
      } else if (item.tool === 'text' && pts.length >= 1) {
        ctx.fillStyle = document.documentElement.classList.contains('dark') ? '#ffffff' : '#0f172a';
        ctx.font = '12px sans-serif';
        ctx.fillText(item.text || 'Annotation Note', pts[0].x, pts[0].y);
      } else if ((item.tool === 'long_position' || item.tool === 'short_position') && pts.length >= 2) {
        const isLong = item.tool === 'long_position';
        const leftX = Math.min(pts[0].x, pts[1].x);
        const w = Math.max(140, Math.abs(pts[1].x - pts[0].x));
        const entryY = pts[0].y;
        const targetY = pts[1].y;
        const stopY = entryY + (entryY - targetY) * 0.5;

        // Profit box (green) & Stop box (red)
        ctx.fillStyle = 'rgba(8, 153, 129, 0.22)';
        ctx.fillRect(leftX, Math.min(entryY, targetY), w, Math.abs(targetY - entryY));
        ctx.strokeStyle = '#089981';
        ctx.strokeRect(leftX, Math.min(entryY, targetY), w, Math.abs(targetY - entryY));

        ctx.fillStyle = 'rgba(242, 54, 69, 0.22)';
        ctx.fillRect(leftX, Math.min(entryY, stopY), w, Math.abs(stopY - entryY));
        ctx.strokeStyle = '#F23645';
        ctx.strokeRect(leftX, Math.min(entryY, stopY), w, Math.abs(stopY - entryY));

        const entryPrice = mainSeriesRef.current?.coordinateToPrice(entryY) ?? 0;
        const targetPrice = mainSeriesRef.current?.coordinateToPrice(targetY) ?? 0;
        const stopPrice = mainSeriesRef.current?.coordinateToPrice(stopY) ?? 0;
        const pipSize = entryPrice > 0 && entryPrice < 20 ? 0.0001 : 0.1;
        const rewardDiff = Math.abs(targetPrice - entryPrice);
        const riskDiff = Math.abs(entryPrice - stopPrice);
        const rewardPips = Math.round(rewardDiff / pipSize);
        const riskPips = Math.round(riskDiff / pipSize);
        const rewardPct = entryPrice > 0 ? ((rewardDiff / entryPrice) * 100).toFixed(2) : '0.00';
        const riskPct = entryPrice > 0 ? ((riskDiff / entryPrice) * 100).toFixed(2) : '0.00';
        const rr = riskPips > 0 ? (rewardPips / riskPips).toFixed(2) : '0.00';

        const drawPill = (text: string, x: number, y: number, bg: string) => {
          ctx.font = 'bold 11px sans-serif';
          const padX = 8;
          const tw = ctx.measureText(text).width + padX * 2;
          const th = 20;
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.roundRect(x, y, tw, th, 4);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(text, x + padX, y + 14);
        };

        const tpTopY = isLong ? Math.min(entryY, targetY) - 24 : Math.max(entryY, targetY) + 4;
        const slBottomY = isLong ? Math.max(entryY, stopY) + 4 : Math.min(entryY, stopY) - 24;

        drawPill(
          `Target: ${rewardDiff.toFixed(2)} (${rewardPct}%) ${rewardPips.toLocaleString()} pips`,
          leftX,
          tpTopY,
          '#089981'
        );
        drawPill(
          `Risk/Reward Ratio: 1 : ${rr}`,
          leftX + 4,
          entryY - 10,
          '#1E222D'
        );
        drawPill(
          `Stop: ${riskDiff.toFixed(2)} (${riskPct}%) ${riskPips.toLocaleString()} pips`,
          leftX,
          slBottomY,
          '#F23645'
        );
      } else if (item.tool === 'ruler' && pts.length >= 2) {
        ctx.strokeStyle = '#2962FF';
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(pts[0].x, pts[0].y, pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(41, 98, 255, 0.15)';
        ctx.fillRect(pts[0].x, pts[0].y, pts[1].x - pts[0].x, pts[1].y - pts[0].y);

        const deltaY = Math.abs(pts[1].y - pts[0].y);
        ctx.fillStyle = '#ffffff';
        ctx.font = '10px monospace';
        ctx.fillText(`Δ: ${deltaY.toFixed(1)}px`, pts[1].x + 5, pts[1].y);
      }

      ctx.restore();

      // Render resize anchor handles when this drawing is selected
      if (item.id === selectedDrawingId && pts.length >= 1) {
        ctx.save();
        pts.forEach((p) => {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#2962FF';
          ctx.stroke();
        });
        ctx.restore();
      }
    };

    useEffect(() => {
      drawOverlay();
    }, [drawings, currentDrawingPoints, isDrawing, drawingsHidden, liveCandles, selectedDrawingId]);

    useEffect(() => {
      const chart = chartRef.current;
      if (!chart) return;
      const onRangeChange = () => {
        requestAnimationFrame(() => drawOverlay());
      };
      chart.timeScale().subscribeVisibleLogicalRangeChange(onRangeChange);
      return () => {
        chart.timeScale().unsubscribeVisibleLogicalRangeChange(onRangeChange);
      };
    }, [drawings, drawingsHidden]);

    // 5. DRAWING TOOL MOUSE HANDLERS
    const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (drawingsLocked) return;

      const rect = overlayCanvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      // Check if user grabbed a resize anchor handle on the selected drawing
      if (activeDrawingTool === 'cursor' && selectedDrawingId) {
        const selected = drawings.find((d) => d.id === selectedDrawingId);
        if (selected) {
          const resolved = selected.points.map(resolvePoint);
          const idx = resolved.findIndex((p) => Math.hypot(p.x - x, p.y - y) <= 10);
          if (idx !== -1) {
            setDraggingHandle({ drawingId: selected.id, pointIndex: idx });
            return;
          }
        }
        const hit = findDrawingAtPoint(x, y);
        if (hit) {
          setSelectedDrawingId(hit.id);
          setDraggingDrawing({
            drawingId: hit.id,
            startX: x,
            startY: y,
            origPoints: hit.points.map(resolvePoint),
          });
        } else {
          setSelectedDrawingId(null);
        }
        return;
      }

      if (activeDrawingTool === 'cursor') return;

      if (activeDrawingTool === 'text') {
        setTextInput({ x, y, value: '' });
        return;
      }

      if (!isDrawing) {
        setIsDrawing(true);
        setCurrentDrawingPoints([toChartPoint(x, y)]);
      } else {
        // Complete two-point tools
        const updated = [...currentDrawingPoints, toChartPoint(x, y)];
        const newId = `draw-${Date.now()}`;
        setIsDrawing(false);
        setCurrentDrawingPoints([]);
        onDrawingComplete({
          id: newId,
          tool: activeDrawingTool,
          points: updated,
          completed: true,
        });
        setSelectedDrawingId(newId);
      }
    };

    const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (drawingsLocked) return;
      const rect = overlayCanvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      if (draggingHandle && onUpdateDrawing) {
        const target = drawings.find((d) => d.id === draggingHandle.drawingId);
        if (target) {
          const nextPoints = target.points.map((pt, i) =>
            i === draggingHandle.pointIndex ? toChartPoint(x, y) : pt
          );
          onUpdateDrawing({ ...target, points: nextPoints });
        }
        return;
      }

      if (draggingDrawing && onUpdateDrawing) {
        const target = drawings.find((d) => d.id === draggingDrawing.drawingId);
        if (target) {
          const dx = x - draggingDrawing.startX;
          const dy = y - draggingDrawing.startY;
          const nextPoints = draggingDrawing.origPoints.map((orig) =>
            toChartPoint(orig.x + dx, orig.y + dy)
          );
          onUpdateDrawing({ ...target, points: nextPoints });//this basically make sure  that the drawing are actually moving
        }
        return;
      }

      if (!isDrawing) return;//this for all purpose drawing

      if (activeDrawingTool === 'brush') {
        setCurrentDrawingPoints((prev) => [...prev, toChartPoint(x, y)]);
      } else {
        setCurrentDrawingPoints([currentDrawingPoints[0], toChartPoint(x, y)]);
      }
    };

    const handleCanvasMouseUp = () => {
      if (draggingHandle) {
        setDraggingHandle(null);
        return;
      }
      if (draggingDrawing) {
        setDraggingDrawing(null);
        return;
      }
      if (activeDrawingTool === 'brush' && isDrawing) {
        setIsDrawing(false);
        onDrawingComplete({
          id: `draw-${Date.now()}`,
          tool: 'brush',
          points: currentDrawingPoints,
          completed: true,
        });
        setCurrentDrawingPoints([]);
      }
    };

    const activeOHLC = hoveredOHLC || latestOHLC;

    return (
      <div
        onContextMenu={handleCanvasContextMenu}
        onClick={(e) => {
          if (contextMenu) setContextMenu(null);
          if (activeDrawingTool === 'cursor') {
            const rect = e.currentTarget.getBoundingClientRect();
            const hit = findDrawingAtPoint(e.clientX - rect.left, e.clientY - rect.top);
            setSelectedDrawingId(hit ? hit.id : null);
          }
        }}
        className="flex-1 w-full h-full relative overflow-hidden bg-white dark:bg-[#131722] select-none"
      >
        {/* Dynamic Live Top-Left OHLC Legend Header */}
        <div className="absolute top-2 left-3 z-20 pointer-events-none flex flex-col gap-1 font-mono text-[11px]">
          {/* Symbol + OHLC */}
          <div className="flex flex-wrap items-center gap-2.5 text-[#D1D4DC]">
            <span className="font-bold text-white text-xs">{currentSymbol}</span>
            {activeOHLC && (
              <>
                <span>
                  O <strong className="text-slate-900 dark:text-white">${activeOHLC.open.toFixed(2)}</strong>
                </span>
                <span>
                  H <strong className="text-[#089981]">${activeOHLC.high.toFixed(2)}</strong>
                </span>
                <span>
                  L <strong className="text-[#F23645]">${activeOHLC.low.toFixed(2)}</strong>
                </span>
                <span>
                  C <strong className="text-slate-900 dark:text-white">${activeOHLC.close.toFixed(2)}</strong>
                </span>
                <span
                  className={`font-bold ${(activeOHLC.change ?? 0) >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
                    }`}
                >
                  {(activeOHLC.change ?? 0) >= 0 ? '+' : ''}
                  {activeOHLC.change?.toFixed(2)} (
                  {(activeOHLC.changePercent ?? 0) >= 0 ? '+' : ''}
                  {activeOHLC.changePercent?.toFixed(2)}%)
                </span>
              </>
            )}
          </div>

          {/* Active Indicator Hover Rows - this basically for rows on time */}
          {indicators.ema20.enabled && (
            <div className="flex items-center gap-1.5 text-[10px] text-[#787B86] pointer-events-auto group">
              <span style={{ color: indicators.ema20.color }} className="font-bold">
                EMA ({indicators.ema20.period}) {currentEmaVal ? currentEmaVal.toFixed(2) : ''}
              </span>
              <div className="hidden group-hover:flex items-center gap-1">
                <button
                  onClick={() =>
                    onUpdateIndicators((prev) => ({
                      ...prev,
                      ema20: { ...prev.ema20, visible: !prev.ema20.visible },
                    }))
                  }
                  className="hover:text-white"
                  title="Toggle visibility"
                >
                  {indicators.ema20.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                </button>
                <button
                  onClick={() => {
                    const newP = prompt('EMA Period:', String(indicators.ema20.period));
                    if (newP && !isNaN(Number(newP))) {
                      onUpdateIndicators((prev) => ({
                        ...prev,
                        ema20: { ...prev.ema20, period: Number(newP) },
                      }));
                    }
                  }}
                  className="hover:text-white"
                  title="Edit period"
                >
                  <Settings className="w-3 h-3" />
                </button>
                <button
                  onClick={() =>
                    onUpdateIndicators((prev) => ({
                      ...prev,
                      ema20: { ...prev.ema20, enabled: false },
                    }))
                  }
                  className="hover:text-white"
                  title="Remove"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>
          )}

          {indicators.sma50.enabled && (
            <div className="flex items-center gap-1.5 text-[10px] text-[#787B86] pointer-events-auto group">
              <span style={{ color: indicators.sma50.color }} className="font-bold">
                SMA ({indicators.sma50.period}) {currentSmaVal ? currentSmaVal.toFixed(2) : ''}
              </span>
              <div className="hidden group-hover:flex items-center gap-1">
                <button
                  onClick={() =>
                    onUpdateIndicators((prev) => ({
                      ...prev,
                      sma50: { ...prev.sma50, visible: !prev.sma50.visible },
                    }))
                  }
                  className="hover:text-white"
                >
                  {indicators.sma50.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                </button>
                <button
                  onClick={() =>
                    onUpdateIndicators((prev) => ({
                      ...prev,
                      sma50: { ...prev.sma50, enabled: false },
                    }))
                  }
                  className="hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Underlying Lightweight-Charts DOM Container */}
        <div ref={containerRef} className="w-full h-full" />

        {/* HTML5 Canvas Drawing Overlay Layer */}
        <canvas
          ref={overlayCanvasRef}
          onMouseDown={handleCanvasMouseDown}
          onMouseMove={handleCanvasMouseMove}
          onMouseUp={handleCanvasMouseUp}
          className={`absolute inset-0 z-10 ${
            activeDrawingTool === 'cursor' && !selectedDrawingId
              ? 'pointer-events-none'
              : activeDrawingTool === 'cursor'
              ? 'cursor-grab'
              : 'cursor-crosshair'
          }`}
        />

        {/* Inline Text Note Input */}
        {textInput && (
          <div
            style={{ left: textInput.x, top: textInput.y }}
            onClick={(e) => e.stopPropagation()}
            className="absolute z-50 flex items-center gap-1.5 p-1.5 rounded-lg bg-white dark:bg-[#1E222D] border border-[#2962FF] shadow-xl"
          >
            <input
              type="text"
              autoFocus
              value={textInput.value}
              onChange={(e) => setTextInput({ ...textInput, value: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && textInput.value.trim()) {
                  onDrawingComplete({
                    id: `draw-${Date.now()}`,
                    tool: 'text',
                    points: [toChartPoint(textInput.x, textInput.y)],
                    completed: true,
                    text: textInput.value.trim(),
                  });
                  setTextInput(null);
                } else if (e.key === 'Escape') {
                  setTextInput(null);
                }
              }}
              placeholder="Type note & press Enter..."
              className="w-44 px-2 py-1 text-xs bg-slate-50 dark:bg-[#131722] border border-slate-200 dark:border-[#2A2E39] rounded text-slate-900 dark:text-white outline-none"
            />
            <button
              onClick={() => {// this button helps for drawing puposes
                if (textInput.value.trim()) {
                  onDrawingComplete({
                    id: `draw-${Date.now()}`,
                    tool: 'text',
                    points: [toChartPoint(textInput.x, textInput.y)],//this points to chart bases coordinates
                    completed: true,
                    text: textInput.value.trim(),
                  });
                }
                setTextInput(null);
              }}
              className="px-2 py-1 rounded bg-[#2962FF] text-white text-xs font-semibold cursor-pointer"
            >
              Add
            </button>
          </div>
        )}

        {/* Floating Drawing Shortcut Toolbar */}
        {(() => {
          const selectedDrawing = drawings.find((d) => d.id === selectedDrawingId);
          if (!selectedDrawing) return null;
          return (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute top-3 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/95 dark:bg-[#1E222D]/95 border border-slate-200 dark:border-[#2A2E39] shadow-xl backdrop-blur-md text-slate-700 dark:text-[#D1D4DC]"
            >
              <span className="text-[10px] font-mono uppercase text-slate-400 dark:text-[#787B86] pr-1.5 border-r border-slate-200 dark:border-[#2A2E39]">
                {selectedDrawing.tool.replace('_', ' ')}
              </span>
              {onUpdateDrawing && (
                <div className="flex items-center gap-1 px-1.5 border-r border-slate-200 dark:border-[#2A2E39]">
                  {['#2962FF', '#089981', '#F23645', '#F59E0B', '#8B5CF6', '#64748B'].map((c) => (
                    <button
                      key={c}
                      onClick={() => onUpdateDrawing({ ...selectedDrawing, color: c })}
                      style={{ backgroundColor: c }}
                      className={`w-3.5 h-3.5 rounded-full cursor-pointer transition-transform hover:scale-110 ${
                        (selectedDrawing.color || '#2962FF') === c ? 'ring-2 ring-offset-1 ring-slate-400' : ''
                      }`}
                      title={`Color ${c}`}
                    />
                  ))}
                </div>
              )}
              {onUpdateDrawing && (
                <button
                  onClick={() => setPropertiesDrawingId(selectedDrawing.id)}
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-[#2A2E39] transition-colors cursor-pointer"
                  title="Drawing properties"
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
              )}
              {onCloneDrawing && (
                <button
                  onClick={() => onCloneDrawing(selectedDrawing)}
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-[#2A2E39] transition-colors cursor-pointer"
                  title="Clone drawing"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              )}
              {onDeleteDrawing && (
                <button
                  onClick={() => {
                    onDeleteDrawing(selectedDrawing.id);
                    setSelectedDrawingId(null);
                  }}
                  className="p-1.5 rounded hover:bg-rose-50 dark:hover:bg-[#F23645]/15 text-[#F23645] transition-colors cursor-pointer"
                  title="Delete drawing"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                onClick={() => setSelectedDrawingId(null)}
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-[#2A2E39] text-slate-400 transition-colors cursor-pointer"
                title="Close toolbar"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })()}

        {/* Drawing Properties Modal */}
        {(() => {
          const propDrawing = drawings.find((d) => d.id === propertiesDrawingId);
          if (!propDrawing || !onUpdateDrawing) return null;
          return (
            <div
              onClick={() => setPropertiesDrawingId(null)}
              className="fixed inset-0 z-[160] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#1E222D] border border-slate-200 dark:border-[#2A2E39] shadow-2xl overflow-hidden text-xs text-slate-800 dark:text-[#D1D4DC]"
              >
                <div className="px-4 py-3 border-b border-slate-200 dark:border-[#2A2E39] flex items-center justify-between">
                  <span className="font-bold text-sm text-slate-900 dark:text-white capitalize">
                    {propDrawing.tool.replace('_', ' ')} Properties
                  </span>
                  <button
                    onClick={() => setPropertiesDrawingId(null)}
                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-[#2A2E39] text-slate-400 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-4 space-y-4">
                  {/* Line / Fill Color */}
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-500 dark:text-[#787B86] uppercase text-[11px]">
                      Color
                    </span>
                    <div className="flex items-center gap-1.5">
                      {['#2962FF', '#089981', '#F23645', '#F59E0B', '#8B5CF6', '#64748B'].map((c) => (
                        <button
                          key={c}
                          onClick={() => onUpdateDrawing({ ...propDrawing, color: c })}
                          style={{ backgroundColor: c }}
                          className={`w-5 h-5 rounded-full cursor-pointer ${
                            (propDrawing.color || '#2962FF') === c ? 'ring-2 ring-offset-1 ring-slate-400' : ''
                          }`}
                        />
                      ))}
                      <input
                        type="color"
                        value={propDrawing.color || '#2962FF'}
                        onChange={(e) => onUpdateDrawing({ ...propDrawing, color: e.target.value })}
                        className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                        title="Custom color"
                      />
                    </div>
                  </div>

                  {/* Text / Label */}
                  <div className="space-y-1.5">
                    <label className="block font-semibold text-slate-500 dark:text-[#787B86] uppercase text-[11px]">
                      Text / Label
                    </label>
                    <input
                      type="text"
                      value={propDrawing.text || ''}
                      onChange={(e) => onUpdateDrawing({ ...propDrawing, text: e.target.value })}
                      placeholder="Add label text..."
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#131722] border border-slate-200 dark:border-[#2A2E39] text-slate-900 dark:text-white outline-none focus:border-[#2962FF]"
                    />
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-slate-200 dark:border-[#2A2E39] flex items-center justify-between">
                  <button
                    onClick={() =>
                      onUpdateDrawing({ ...propDrawing, color: '#2962FF', text: '' })
                    }
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2A2E39] hover:bg-slate-100 dark:hover:bg-[#2A2E39] text-slate-600 dark:text-[#D1D4DC] font-semibold cursor-pointer"
                  >
                    Reset Defaults
                  </button>
                  <button
                    onClick={() => setPropertiesDrawingId(null)}
                    className="px-4 py-1.5 rounded-lg bg-[#2962FF] hover:bg-[#1E53E5] text-white font-bold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Right-Click Context Menu for Drawings */}
        {contextMenu && (
          <div
            style={{ left: contextMenu.x, top: contextMenu.y }}
            onClick={(e) => e.stopPropagation()}
            className="absolute z-50 w-52 rounded-lg bg-white dark:bg-[#1E222D] border border-slate-200 dark:border-[#2A2E39] shadow-2xl py-1.5 text-xs text-slate-800 dark:text-[#D1D4DC]"
          >
            <div className="px-3 py-1 text-[10px] uppercase font-mono text-slate-400 dark:text-[#787B86] border-b border-slate-100 dark:border-[#2A2E39] mb-1">
              {contextMenu.drawing.tool.replace('_', ' ')}
            </div>
            {onCloneDrawing && (
              <button
                onClick={() => {
                  onCloneDrawing(contextMenu.drawing);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-slate-100 dark:hover:bg-[#2A2E39] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Copy className="w-3.5 h-3.5" /> Clone
                </span>
                <span className="text-[10px] text-slate-400 font-mono">Ctrl+Drag</span>
              </button>
            )}
            <div className="my-1 border-t border-slate-100 dark:border-[#2A2E39]" />
            <div className="px-3 py-1.5 flex items-center gap-2 text-slate-400 dark:text-[#787B86]">
              <Lock className="w-3.5 h-3.5" /> {drawingsLocked ? 'Locked' : 'Unlocked'}
            </div>
            <div className="px-3 py-1.5 flex items-center gap-2 text-slate-400 dark:text-[#787B86]">
              <Eye className="w-3.5 h-3.5" /> {drawingsHidden ? 'Hidden' : 'Visible'}
            </div>
            <div className="my-1 border-t border-slate-100 dark:border-[#2A2E39]" />
            {onDeleteDrawing && (
              <button
                onClick={() => {
                  onDeleteDrawing(contextMenu.drawing.id);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center justify-between text-[#F23645] hover:bg-rose-50 dark:hover:bg-[#F23645]/10 transition-colors cursor-pointer font-medium"
              >
                <span className="flex items-center gap-2">
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </span>
                <span className="text-[10px] font-mono">Del</span>
              </button>
            )}
          </div>
        )}
      </div>
    );
  }
);
