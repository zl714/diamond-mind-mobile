/* LineChart — hand-rolled SVG trend chart (charts.js line() parity for the
   mobile spec): brand-cyan series with soft area fill, optional dashed
   age-band median in chart.median gray, endpoint dots, min/max y labels and
   first/last x labels in tabular figures. Sits in a sunken well per the token
   system. No interaction in v1 (tooltips land with the season screens). */
import { Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Polyline } from 'react-native-svg';
import { useState } from 'react';

import { color, font, radius, space } from '@/lib/theme';

export type LinePoint = { label: string; value: number };

export function LineChart({
  data,
  median,
  height = 140,
  unit,
}: {
  data: LinePoint[];
  median?: number | null;
  height?: number;
  unit?: string;
}) {
  const [w, setW] = useState(0);
  if (!data.length) return null;

  const pad = { top: 10, bottom: 22, left: 8, right: 8 };
  const values = data.map((d) => d.value);
  let lo = Math.min(...values, median != null ? median : Infinity);
  let hi = Math.max(...values, median != null ? median : -Infinity);
  if (hi === lo) {
    hi += 1;
    lo -= 1;
  }
  // 15% grace keeps the dashed median visible inside the plot (web parity).
  const grace = (hi - lo) * 0.15;
  lo -= grace;
  hi += grace;

  const iw = Math.max(0, w - pad.left - pad.right);
  const ih = height - pad.top - pad.bottom;
  const x = (i: number) => pad.left + (data.length === 1 ? iw / 2 : (i / (data.length - 1)) * iw);
  const y = (v: number) => pad.top + ih - ((v - lo) / (hi - lo)) * ih;

  const pts = data.map((d, i) => `${x(i)},${y(d.value)}`).join(' ');
  const area =
    `M ${x(0)} ${y(data[0].value)} ` +
    data.map((d, i) => `L ${x(i)} ${y(d.value)}`).join(' ') +
    ` L ${x(data.length - 1)} ${pad.top + ih} L ${x(0)} ${pad.top + ih} Z`;

  const fmt = (v: number) => `${Math.round(v * 10) / 10}${unit ? ` ${unit}` : ''}`;

  return (
    <View
      style={{
        backgroundColor: color.bg.sunken,
        borderRadius: radius.control,
        paddingVertical: space.x2,
      }}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 ? (
        <Svg width={w} height={height}>
          {/* grid: floor + ceiling only (calm) */}
          <Line x1={pad.left} y1={pad.top} x2={w - pad.right} y2={pad.top} stroke={color.border.subtle} strokeWidth={1} />
          <Line x1={pad.left} y1={pad.top + ih} x2={w - pad.right} y2={pad.top + ih} stroke={color.border.default} strokeWidth={1} />
          {median != null ? (
            <Line
              x1={pad.left}
              y1={y(median)}
              x2={w - pad.right}
              y2={y(median)}
              stroke={color.chart.median}
              strokeWidth={1.5}
              strokeDasharray="6 4"
            />
          ) : null}
          <Path d={area} fill="rgba(0,174,239,0.10)" />
          <Polyline points={pts} fill="none" stroke={color.accent.brand} strokeWidth={2} strokeLinejoin="round" />
          {data.map((d, i) => (
            <Circle key={i} cx={x(i)} cy={y(d.value)} r={data.length > 12 ? 2.5 : 4} fill={color.accent.brand} />
          ))}
        </Svg>
      ) : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.x3 }}>
        <Text style={lbl}>{data[0].label}</Text>
        <Text style={lbl}>
          {fmt(values[values.length - 1])} · {data[data.length - 1].label}
        </Text>
      </View>
      {median != null ? (
        <Text style={[lbl, { paddingHorizontal: space.x3, marginTop: 2 }]}>- - age-band median {fmt(median)}</Text>
      ) : null}
    </View>
  );
}

const lbl = {
  fontFamily: font.mono,
  fontSize: 10,
  color: color.ink.secondary,
  fontVariant: ['tabular-nums'] as any,
};
