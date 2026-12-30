import { useMemo } from 'react';
import type { ZoneStats } from '../domain/stats';
import { pad2 } from '../domain/format';
import { EChart, type ChartOption } from './EChart';

interface PositionHeatmapProps {
  stats: ZoneStats;
}

function buildHeatmapOption(stats: ZoneStats): ChartOption {
  const { zone, positionCounts, theoretical, drawCount, maxPositionCount } = stats;
  const xLabels = Array.from({ length: zone.max }, (_, index) => pad2(index + 1));
  const yLabels = Array.from({ length: zone.count }, (_, index) => `第 ${index + 1} 位`);
  const data: [number, number, number][] = [];
  for (let position = 0; position < zone.count; position += 1) {
    const minNumber = position + 1;
    const maxNumber = zone.max - zone.count + position + 1;
    for (let number = minNumber; number <= maxNumber; number += 1) {
      data.push([number - 1, position, positionCounts[position]?.[number] ?? 0]);
    }
  }
  const palette =
    zone.tone === 'red'
      ? ['#fbf5ed', '#f2d8ca', '#e8b4a2', '#d98572']
      : ['#f0f5f9', '#d2e2ef', '#a8c8e1', '#78a8cc'];
  const maximum = Math.max(1, maxPositionCount);

  return {
    animationDuration: 500,
    animationEasing: 'cubicOut',
    textStyle: {
      fontFamily: '"Segoe UI", "Microsoft YaHei", "PingFang SC", sans-serif',
    },
    aria: {
      enabled: true,
      label: {
        description:
          `${zone.label}位置热力图，共 ${zone.count} 个位置、${zone.max} 个号码，` +
          `统计最近 ${drawCount} 期。格子内数字为该位置出现的次数。` +
          `空白格表示该位置不可能出现该号码；0 表示允许出现但在当前窗口内未出现。`,
      },
    },
    grid: { left: 4, right: 8, top: 45, bottom: 2, containLabel: true },
    tooltip: {
      trigger: 'item',
      confine: true,
      backgroundColor: '#16222e',
      borderWidth: 0,
      padding: [10, 13],
      textStyle: { color: '#fffaf1', fontSize: 12 },
      extraCssText: 'border-radius:12px;box-shadow:0 12px 28px rgba(19,31,43,.25);',
      formatter: (raw: unknown) => {
        const value = (raw as { value?: [number, number, number] }).value;
        if (!value) return '';
        const [xIndex, position, count] = value;
        const number = xIndex + 1;
        const prior = theoretical[position]?.[number] ?? 0;
        return (
          `<div style="min-width:188px;line-height:1.75">` +
          `<div style="font-weight:700;font-size:13px;margin-bottom:3px">第 ${position + 1} 位 · 号码 ${pad2(number)}</div>` +
          `<div>出现 <b>${count}</b> 次 · ${((count / drawCount) * 100).toFixed(1)}%</div>` +
          `<div style="color:rgba(255,250,241,.66)">理论位置概率 ${(prior * 100).toFixed(2)}%</div>` +
          `<div style="color:rgba(255,250,241,.66)">理论均值 ${(prior * drawCount).toFixed(1)} 次</div>` +
          `</div>`
        );
      },
    },
    xAxis: {
      type: 'category',
      data: xLabels,
      axisTick: { show: false },
      axisLine: { show: false },
      axisLabel: { color: '#7a848d', fontSize: 10, interval: 0, margin: 9 },
      splitArea: { show: false },
    },
    yAxis: {
      type: 'category',
      data: yLabels,
      inverse: true,
      axisTick: { show: false },
      axisLine: { show: false },
      axisLabel: { color: '#5e6a75', fontSize: 11, margin: 12 },
      splitArea: { show: false },
    },
    visualMap: {
      min: 0,
      max: maximum,
      calculable: false,
      hoverLink: false,
      orient: 'horizontal',
      right: 4,
      top: 1,
      itemWidth: 104,
      itemHeight: 8,
      text: ['多', '少'],
      textGap: 6,
      textStyle: { color: '#8a9299', fontSize: 10 },
      inRange: { color: palette },
      borderWidth: 0,
    },
    series: [
      {
        name: `${zone.label}位置次数`,
        type: 'heatmap',
        data,
        progressive: 0,
        label: {
          show: true,
          color: '#1c2b38',
          fontSize: 10,
          fontWeight: 500,
          formatter: (raw: unknown) => {
            const value = (raw as { value?: [number, number, number] }).value;
            return value ? String(value[2]) : '';
          },
        },
        itemStyle: {
          borderColor: '#fffaf3',
          borderWidth: 2,
          borderRadius: 5,
        },
        emphasis: {
          itemStyle: {
            borderColor: '#16222e',
            borderWidth: 1.5,
            shadowBlur: 10,
            shadowColor: 'rgba(22,34,46,.18)',
          },
        },
      },
    ],
  };
}

export function PositionHeatmap({ stats }: PositionHeatmapProps) {
  const chartWidth = Math.max(520, stats.zone.max * 22 + 86);
  const chartHeight = Math.max(224, 98 + stats.zone.count * 36);
  const option = useMemo(() => buildHeatmapOption(stats), [stats]);
  return (
    <EChart
      option={option}
      width={chartWidth}
      height={chartHeight}
      ariaLabel={`${stats.zone.label}各位置号码出现次数热力图`}
    />
  );
}
