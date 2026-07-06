/* DiamondRing — the hero data mark. SVG percentile ring: 8px full-circle
   track, rounded caps, progress arc in savantColor(pct) (NEVER brand cyan) or
   a semantic status color, with a 12px 45°-rotated square "diamond" at the arc
   head (2px white ring — same DNA as the DiamondMeter thumb). Center: value in
   Geist 700 tabular over an 11px uppercase eyebrow.
   Motion: ONE 800ms cubic-out sweep on mount/value-change (one of the app's
   two sanctioned sweep moments), diamond travels the arc, impactLight at
   landing. Reduced motion renders the final frame instantly. Rings appear ONLY
   at hero moments — lists use the flat DiamondMeter. */
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Text, View } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';

import derive from '@/lib/derive';

const savantColor: (pct: number) => string = derive.savantColor;
import * as haptics from '@/lib/haptics';
import { color, font, motion } from '@/lib/theme';

const SEMANTIC: Record<string, string> = {
  ok: color.ok.fill,
  warn: color.warn.fill,
  danger: color.danger.fill,
  neutral: color.ink.muted,
};

function cubicOut(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

/** Drives 0→1 with an 800ms cubic-out sweep; instant under reduced motion. */
function useSweep(target: number, onLand?: () => void) {
  const [t, setT] = useState(0);
  const raf = useRef<number | null>(null);
  const landed = useRef(false);

  useEffect(() => {
    let cancelled = false;
    landed.current = false;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((reduced) => {
        if (cancelled) return;
        if (reduced) {
          setT(1);
          return;
        }
        const start = Date.now();
        const tick = () => {
          const el = Date.now() - start;
          const x = Math.min(1, el / motion.ringSweep);
          setT(cubicOut(x));
          if (x < 1) {
            raf.current = requestAnimationFrame(tick);
          } else if (!landed.current) {
            landed.current = true;
            onLand?.();
          }
        };
        raf.current = requestAnimationFrame(tick);
      })
      .catch(() => setT(1));
    return () => {
      cancelled = true;
      if (raf.current != null) cancelAnimationFrame(raf.current);
    };
    // re-sweep ONLY when the value itself changes — never on unrelated renders
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  return t * target;
}

export function DiamondRing({
  size,
  pct,
  valueText,
  eyebrow,
  mode = 'savant',
  tone = 'neutral',
  sweep = true,
}: {
  size: 56 | 88 | 96 | 120;
  pct: number; // 0-100 arc fraction
  valueText: string;
  eyebrow?: string;
  mode?: 'savant' | 'semantic';
  tone?: 'ok' | 'warn' | 'danger' | 'neutral';
  sweep?: boolean;
}) {
  const p = Math.max(0, Math.min(100, Number(pct) || 0));
  const animated = useSweep(sweep ? p : 0, () => haptics.impactLight());
  const shown = sweep ? animated : p;

  const stroke = size >= 96 ? 8 : size >= 88 ? 7 : 6;
  const thumb = size >= 96 ? 12 : size >= 56 ? 9 : 8;
  const r = (size - Math.max(stroke, thumb * 1.5)) / 2;
  const c = size / 2;
  const circumference = 2 * Math.PI * r;
  const arcColor = mode === 'semantic' ? SEMANTIC[tone] : savantColor(p);
  // arc head position (start at 12 o'clock, clockwise)
  const angle = (shown / 100) * 2 * Math.PI - Math.PI / 2;
  const hx = c + r * Math.cos(angle);
  const hy = c + r * Math.sin(angle);

  const valueSize = size >= 120 ? 40 : size >= 88 ? 26 : 16;

  return (
    <View
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
      accessibilityRole="progressbar"
      accessibilityLabel={eyebrow ? `${eyebrow}: ${valueText}` : valueText}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(p) }}>
      <Svg width={size} height={size}>
        <Circle cx={c} cy={c} r={r} stroke={color.track} strokeWidth={stroke} fill="none" />
        {shown > 0 ? (
          <Circle
            cx={c}
            cy={c}
            r={r}
            stroke={arcColor}
            strokeWidth={stroke}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${(shown / 100) * circumference} ${circumference}`}
            transform={`rotate(-90 ${c} ${c})`}
          />
        ) : null}
        {/* the diamond at the arc head */}
        <Rect
          x={-thumb / 2}
          y={-thumb / 2}
          width={thumb}
          height={thumb}
          fill={arcColor}
          stroke="#FFFFFF"
          strokeWidth={2}
          transform={`translate(${hx}, ${hy}) rotate(45)`}
        />
      </Svg>
      <View style={{ position: 'absolute', alignItems: 'center' }}>
        <Text
          style={{
            fontFamily: font.sansBold,
            fontSize: valueSize,
            lineHeight: valueSize,
            color: color.ink.hi,
            fontVariant: ['tabular-nums'],
          }}>
          {valueText}
        </Text>
        {eyebrow && size >= 88 ? (
          <Text
            style={{
              fontFamily: font.sansSemiBold,
              fontSize: 11,
              letterSpacing: 0.8,
              textTransform: 'uppercase',
              color: color.ink.secondary,
              marginTop: 2,
            }}>
            {eyebrow}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
