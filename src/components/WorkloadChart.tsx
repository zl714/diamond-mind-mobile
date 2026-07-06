/* WorkloadChart — hand-rolled SVG stacked workload chart (armsafety.js
   buildChartSpec/drawChart parity, adapted from Chart.js to react-native-svg).
   Stacked bars = pitches by session type (game/bullpen/other); a translucent
   danger-tinted full-height column marks Pitch Smart required-rest days;
   an amber line overlays ACWR on a secondary 0-2 scale (gaps where the ratio
   is still 'building' — never fabricated). Horizontally scrollable — never
   forces the page itself to scroll sideways. */
import { Fragment } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { color, font, radius, space } from '@/lib/theme';

export type WorkloadPoint = {
  date: string;
  label: string;
  game: number;
  bullpen: number;
  other: number;
  total: number;
  rest: boolean;
  acwr: number | null;
};

const COLORS = {
  game: color.accent.brand,
  bullpen: 'rgba(0,174,239,0.45)',
  other: 'rgba(100,116,139,0.45)',
  rest: 'rgba(220,38,38,0.10)',
  acwr: color.warn.text,
};

export function WorkloadChart({ points, yMax, height = 160 }: { points: WorkloadPoint[]; yMax: number; height?: number }) {
  if (!points.length) return null;
  const barW = 18;
  const gap = 8;
  const pad = { top: 12, bottom: 24, left: 4, right: 4 };
  const innerH = height - pad.top - pad.bottom;
  const w = pad.left + pad.right + points.length * (barW + gap);
  const maxV = Math.max(1, yMax);

  const acwrMax = 2;
  const yA = (v: number) => pad.top + innerH - (Math.min(v, acwrMax) / acwrMax) * innerH;
  const acwrPts = points
    .map((p, i) => (p.acwr == null ? null : `${pad.left + i * (barW + gap) + barW / 2},${yA(p.acwr)}`))
    .filter((s): s is string => s != null);

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator style={{ backgroundColor: color.bg.sunken, borderRadius: radius.control }}>
      <View style={{ paddingVertical: space.x2 }}>
        <Svg width={w} height={height}>
          <Line x1={0} y1={pad.top + innerH} x2={w} y2={pad.top + innerH} stroke={color.border.default} strokeWidth={1} />
          {points.map((p, i) => {
            const x = pad.left + i * (barW + gap);
            let cursor = 0;
            const segs = [
              { v: p.game, c: COLORS.game },
              { v: p.bullpen, c: COLORS.bullpen },
              { v: p.other, c: COLORS.other },
            ];
            return (
              <Fragment key={p.date}>
                {p.rest ? <Rect x={x} y={pad.top} width={barW} height={innerH} fill={COLORS.rest} /> : null}
                {segs.map((seg, si) => {
                  if (seg.v <= 0) return null;
                  const segH = (seg.v / maxV) * innerH;
                  const segY = pad.top + innerH - cursor - segH;
                  cursor += segH;
                  return <Rect key={si} x={x} y={segY} width={barW} height={Math.max(1, segH)} fill={seg.c} />;
                })}
              </Fragment>
            );
          })}
          {acwrPts.length > 1 ? <Path d={`M ${acwrPts.join(' L ')}`} stroke={COLORS.acwr} strokeWidth={2} fill="none" /> : null}
          {points.map((p, i) =>
            p.acwr != null ? (
              <Circle
                key={`a${p.date}`}
                cx={pad.left + i * (barW + gap) + barW / 2}
                cy={yA(p.acwr)}
                r={2.5}
                fill={COLORS.acwr}
              />
            ) : null,
          )}
        </Svg>
        <View style={{ flexDirection: 'row', paddingHorizontal: pad.left }}>
          {points.map((p, i) => (
            <Text
              key={p.date}
              style={{
                width: barW + gap,
                fontFamily: font.mono,
                fontSize: 8,
                color: color.ink.muted,
                textAlign: 'center',
              }}
              numberOfLines={1}>
              {i % 3 === 0 ? p.label.slice(0, 5) : ''}
            </Text>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

export function WorkloadLegend() {
  const items: { label: string; c: string }[] = [
    { label: 'Game', c: COLORS.game },
    { label: 'Bullpen', c: COLORS.bullpen },
    { label: 'Other', c: COLORS.other },
    { label: 'ACWR', c: COLORS.acwr },
  ];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.x3, marginTop: space.x2 }}>
      {items.map((it) => (
        <View key={it.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: it.c }} />
          <Text style={{ fontFamily: font.mono, fontSize: 10, color: color.ink.secondary }}>{it.label}</Text>
        </View>
      ))}
    </View>
  );
}
