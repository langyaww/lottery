import { useMemo } from 'react';
import type { ZoneStats } from '../domain/stats';
import { pad2 } from '../domain/format';
import { EChart, type ChartOption } from './EChart';

interface FrequencyChartProps {
  stats: ZoneStats;
}

function buildFrequencyOption(stats: ZoneStats): ChartOption {
  const { zone, drawCount, overallCounts, overallBand, expectedCountPerNumber } = stats;
  const labels = Array.from({ length: zone.max }, (_, index) => pad2(index + 1));
  const counts = overallCounts.slice(1);
  const bandLower = new Array<number>(zone.max).fill(overallBand.low);
  const bandRange = new Array<number>(zone.max).fill(overallBand.high - overallBand.low);
  const barColor = zone.tone === 'red' ? '#c95143' : '#3273a8';
  const emphasisColor = zone.tone === 'red' ? '#a93d31' : '#245a86';
  const yMax = Math.ceil(
    Math.max(stats.maxOverallCount, overallBand.high, expectedCountPerNumber) * 1.18,
  );

  return {
    animationDuration: 520,
    animationEasing: 'cubicOut',
    textStyle: {
      fontFamily: '"Segoe UI", "Microsoft YaHei", "PingFang SC", sans-serif',
    },
    aria: {
      enabled: true,
      label: {
        description:
          `${zone.label}最近 ${drawCount} 期共出现 ${stats.totalNumbers} 次。` +
          `出现最多的是 ${pad2(stats.highestOverallNumber)} 号，${stats.highestOverallCount} 次。` +
          `单号理论均值为 ${expectedCountPerNumber.toFixed(1)} 次，` +
          `纯随机下的 95% 波动区间约为 ${overallBand.low} 到 ${overallBand.high} 次。`,
      },
    },
    grid: { left: 6, right: 16, top: 30, bottom: 6, containLabel: true },
    tooltip: {
      trigger: 'item',
      confine: true,
      backgroundColor: '#16222e',
      borderWidth: 0,
      padding: [10, 13],
      textStyle: { color: '#fffaf1', fontSize: 12 },
      extraCssText: 'border-radius:12px;box-shadow:0 12px 28px rgba(19,31,43,.25);',
      formatter: (raw: unknown) => {
        const index = Number((raw as { dataIndex?: number }).dataIndex ?? 0);
        const number = index + 1;
        const count = overallCounts[number] ?? 0;
        const rate = (count / drawCount) * 100;
        const theoreticalRate = (1 / zone.max) * 100;
        return (
          `<div style="min-width:178px;line-height:1.75">` +
          `<div style="font-weight:700;font-size:13px;margin-bottom:3px">号码 ${pad2(number)}</div>` +
          `<div>出现 <b>${count}</b> 次 · ${rate.toFixed(1)}%</div>` +
          `<div style="color:rgba(255,250,241,.66)">理论均值 ${expectedCountPerNumber.toFixed(1)} 次 · ${theoreticalRate.toFixed(1)}%</div>` +
          `<div style="color:rgba(255,250,241,.66)">95% 波动区间 ${overallBand.low}–${overallBand.high} 次</div>` +
          `</div>`
        );
      },
    },
    xAxis: {
      type: 'category',
      data: labels,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: 'rgba(23,36,49,.14)' } },
      axisLabel: {
        color: '#737d87',
        fontSize: 10.5,
        interval: 'auto',
        hideOverlap: true,
        margin: 11,
      },
    },
    yAxis: {
      type: 'value',
      min: 0,
      max: yMax,
      minInterval: 1,
      splitNumber: 4,
      name: '次数',
      nameTextStyle: { color: '#8b939b', fontSize: 11, padding: [0, 0, 2, 0] },
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: '#8b939b', fontSize: 10.5 },
      splitLine: { lineStyle: { color: 'rgba(23,36,49,.075)', type: 'dashed' } },
    },
    series: [
      {
        name: '区间下沿',
        type: 'line',
        stack: 'normal-band',
        data: bandLower,
        symbol: 'none',
        silent: true,
        lineStyle: { opacity: 0 },
        areaStyle: { opacity: 0 },
        emphasis: { disabled: true },
        tooltip: { show: false },
        z: 1,
      },
      {
        name: '95% 正常波动区间',
        type: 'line',
        stack: 'normal-band',
        data: bandRange,
        symbol: 'none',
        silent: true,
        lineStyle: { opacity: 0 },
        areaStyle: { color: 'rgba(185,139,75,.14)' },
        emphasis: { disabled: true },
        tooltip: { show: false },
        z: 1,
      },
      {
        name: '出现次数',
        type: 'bar',
        data: counts,
        barMaxWidth: 18,
        itemStyle: { color: barColor, borderRadius: [5, 5, 0, 0] },
        emphasis: { itemStyle: { color: emphasisColor } },
        z: 3,
        markLine: {
          silent: true,
          symbol: 'none',
          animation: false,
          lineStyle: { color: '#7b633f', type: 'dashed', width: 1.3 },
          label: {
            show: true,
            position: 'insideEndTop',
            formatter: `理论均值 ${expectedCountPerNumber.toFixed(1)}`,
            color: '#7b633f',
            fontSize: 10.5,
            fontWeight: 600,
          },
          data: [{ yAxis: expectedCountPerNumber }],
        },
      },
    ],
  };
}

export function FrequencyChart({ stats }: FrequencyChartProps) {
  const option = useMemo(() => buildFrequencyOption(stats), [stats]);
  return <EChart option={option} height={296} ariaLabel={`${stats.zone.label}号码出现次数柱状图`} />;
}
