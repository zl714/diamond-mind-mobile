/* DiamondMeter — the app-wide flat percentile capsule, ported from web
   ui.diamondMeter: a track capsule filled with the Savant gradient up to pct,
   capped by a 45°-rotated square "diamond" thumb in the percentile's Savant
   color with a 2px white ring. The gradient spans the FULL track (like the web
   background-size trick) so the visible fill's colors always match position.
   Rings are reserved for hero moments — every table/list row uses this. */
import { useId, useState } from 'react';
import { View } from 'react-native';
import Svg, { ClipPath, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import derive from '@/lib/derive';

const savantColor: (pct: number) => string = derive.savantColor;
import { color } from '@/lib/theme';

const COLD = '#3D6FB4';
const MID = '#98A2AE';
const HOT = '#D22D49';

export function DiamondMeter({
  pct,
  small,
  label,
}: {
  pct: number;
  small?: boolean;
  label?: string;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [w, setW] = useState(0);
  const p = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  const h = small ? 6 : 8;
  const thumb = small ? 8 : 10;
  const box = thumb * 1.6; // room for the rotated square + white ring
  const fill = savantColor(p);

  return (
    <View
      style={{ flex: 1, height: box, justifyContent: 'center' }}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      accessibilityRole="progressbar"
      accessibilityLabel={label || `${p}th percentile`}
      accessibilityValue={{ min: 0, max: 100, now: p }}>
      {w > 0 ? (
        <Svg width={w} height={box}>
          <Defs>
            <LinearGradient id={`sav${id}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={COLD} />
              <Stop offset="0.5" stopColor={MID} />
              <Stop offset="1" stopColor={HOT} />
            </LinearGradient>
            <ClipPath id={`clip${id}`}>
              <Rect x={0} y={(box - h) / 2} width={(w * p) / 100} height={h} rx={h / 2} />
            </ClipPath>
          </Defs>
          {/* track */}
          <Rect x={0} y={(box - h) / 2} width={w} height={h} rx={h / 2} fill={color.track} />
          {/* Savant fill, gradient sized to the full track */}
          <Rect x={0} y={(box - h) / 2} width={w} height={h} fill={`url(#sav${id})`} clipPath={`url(#clip${id})`} />
          {/* 45° diamond thumb w/ 2px white ring */}
          <Rect
            x={-thumb / 2}
            y={-thumb / 2}
            width={thumb}
            height={thumb}
            fill={fill}
            stroke="#FFFFFF"
            strokeWidth={2}
            transform={`translate(${Math.max(thumb / 2, Math.min(w - thumb / 2, (w * p) / 100))}, ${box / 2}) rotate(45)`}
          />
        </Svg>
      ) : null}
    </View>
  );
}
