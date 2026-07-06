/* Home — the "is everything OK?" screen (web views/dashboard.js parity).
   Bands, airy → dense: SAFETY HERO (WHOOP-posture arms-cleared card w/
   DiamondRing 96) → attention banner → TODAY program-day rows (one-tap log) →
   KPI 2×2 tiles → recent-activity feed. First-run replaces everything with the
   live 3-step onboarding checklist gated on real data (no stored wizard
   state). Derivations transliterated in lib/derive.js. */
import { router } from 'expo-router';
import { Activity, ArrowRight, Check, ClipboardCheck, Lock, NotebookPen, ShieldCheck, Sparkles, TriangleAlert, UserPlus } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DiamondRing } from '@/components/DiamondRing';
import { Avatar, Btn, Card, Eyebrow, FeedDay, FeedRow, Num, PillBadge, StatTile } from '@/components/kit';
import { EmptyState } from '@/components/kit';
import derive from '@/lib/derive';
import { useStore } from '@/lib/useStore';
import { color, font, radius, space, touch, type } from '@/lib/theme';

const TONE_BG: Record<string, { bg: string; fg: string; bd: string }> = {
  danger: { bg: color.danger.soft, fg: color.danger.text, bd: color.danger.border },
  warn: { bg: color.warn.soft, fg: color.warn.text, bd: color.warn.border },
  accent: { bg: color.accent.soft, fg: color.accent.text, bd: color.accent.soft },
};

// ---------- first-run onboarding (live checklist, no stored state) ----------
function OnboardStep({
  n,
  done,
  locked,
  title,
  sub,
  onPress,
}: {
  n: number;
  done: boolean;
  locked: boolean;
  title: string;
  sub: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      disabled={locked || done || !onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.obStep,
        { opacity: locked ? 0.55 : 1, backgroundColor: pressed ? color.surface.pressed : color.surface.card },
      ]}>
      <View style={[styles.obNum, done && { backgroundColor: color.ok.soft }]}>
        {done ? (
          <Check size={16} color={color.ok.text} strokeWidth={2.5} />
        ) : (
          <Num style={{ ...type.h4, color: color.accent.text }}>{n}</Num>
        )}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[type.h4, { color: color.ink.hi }]}>{title}</Text>
        <Text style={[type.label, { color: color.ink.secondary, marginTop: 2 }]}>{sub}</Text>
      </View>
      {done ? null : locked ? (
        <Lock size={18} color={color.ink.muted} strokeWidth={1.75} />
      ) : (
        <ArrowRight size={18} color={color.accent.text} strokeWidth={1.75} />
      )}
    </Pressable>
  );
}

function Onboarding({ ob }: { ob: { hasPlayers: boolean; hasBaseline: boolean; hasProgram: boolean } }) {
  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <Card style={{ backgroundColor: color.accent.soft, borderColor: color.accent.soft }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.x3 }}>
          <Sparkles size={24} color={color.accent.text} strokeWidth={1.75} />
          <View style={{ flex: 1 }}>
            <Text style={[type.h3, { color: color.ink.hi }]}>
              {ob.hasPlayers ? 'Almost rolling — finish setup' : 'Welcome to Diamond Mind'}
            </Text>
            <Text style={[type.sm, { color: color.ink.body, marginTop: space.x1 }]}>
              {ob.hasPlayers
                ? 'Your roster is started. Log a lesson or assessment and assign a program to unlock the full dashboard.'
                : 'Add your first player to start tracking development, lessons, games, and arm safety.'}
            </Text>
          </View>
        </View>
        {!ob.hasPlayers ? (
          <Btn label="Add a player" onPress={() => router.push('/player-form')} style={{ marginTop: space.x4 }} />
        ) : null}
      </Card>

      <View style={{ gap: space.x2 }}>
        <OnboardStep
          n={1}
          done={ob.hasPlayers}
          locked={false}
          title="Add a player"
          sub="Name, birthdate, and positions — age bands drive benchmarks and Pitch Smart limits."
          onPress={() => router.push('/player-form')}
        />
        <OnboardStep
          n={2}
          done={ob.hasBaseline}
          locked={!ob.hasPlayers}
          title="Log a lesson or run an assessment"
          sub="Baseline with an assessment — or just log your first lesson; both start the development timeline."
          onPress={() => router.push('/session-log')}
        />
        <OnboardStep
          n={3}
          done={ob.hasProgram}
          locked={!ob.hasPlayers}
          title="Assign a program"
          sub="Arm care, long toss, or strength — adherence shows up here automatically."
          onPress={() => router.push('/(tabs)/train')}
        />
      </View>
    </ScrollView>
  );
}

// ---------- main dashboard ----------
export default function Home() {
  const d = useStore((CT) => {
    const players = CT.store.getPlayers();
    const fresh = derive.isFresh();
    if (fresh) return { fresh, ob: derive.onboardingState() } as any;
    const alerts = derive.buildAlerts();
    const r = derive.rollup(players);
    return {
      fresh,
      players: players.length,
      r,
      alerts: alerts.length,
      red: alerts.filter((a: any) => a.severity === 'red').length,
      hero: derive.heroStatus(r, alerts),
      today: derive.dueTodayRows(),
      events: derive.buildDashboardEvents(players).slice(0, 14),
      attention: r.attentionIds.map((id: string) => CT.store.getPlayer(id)).filter(Boolean),
    } as any;
  });

  if (d.fresh) return <Onboarding ob={d.ob} />;

  const { r, hero } = d;
  const worst = r.resting > 0 || r.pain > 0 ? 'danger' : r.caution > 0 ? 'warn' : 'ok';
  const clearedPct = r.pitchers ? (r.cleared / r.pitchers) * 100 : 100;
  const heroTone = TONE_BG[hero.tone] || TONE_BG.accent;
  const armParts = [];
  if (r.resting) armParts.push(`${r.resting} resting`);
  if (r.caution) armParts.push(`${r.caution} caution`);

  let curDay: string | null = null;

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      {/* SAFETY HERO — arm status IS the home hero */}
      <Pressable onPress={() => router.push('/armsafety')}>
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <View
            style={{
              height: 3,
              backgroundColor: worst === 'danger' ? color.danger.fill : worst === 'warn' ? color.warn.fill : color.ok.fill,
            }}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: space.x5, gap: space.x4 }}>
            <View style={{ flex: 1 }}>
              <Eyebrow>Arms cleared</Eyebrow>
              <Num style={{ fontFamily: font.sansBold, fontSize: 40, lineHeight: 44, color: color.ink.hi, marginTop: space.x1 }}>
                {`${r.cleared}/${r.pitchers}`}
              </Num>
              <View style={{ marginTop: space.x2 }}>
                <PillBadge
                  label={armParts.length ? armParts.join(' · ') : 'all healthy'}
                  tone={worst === 'danger' ? 'danger' : worst === 'warn' ? 'warn' : 'ok'}
                />
              </View>
            </View>
            <DiamondRing
              size={96}
              pct={clearedPct}
              valueText={String(r.cleared)}
              eyebrow={`of ${r.pitchers}`}
              mode="semantic"
              tone={worst as any}
            />
          </View>
        </Card>
      </Pressable>

      {/* attention banner */}
      <Pressable onPress={() => router.push('/(tabs)/roster')}>
        <View style={[styles.banner, { backgroundColor: heroTone.bg, borderColor: heroTone.bd }]}>
          {hero.tone === 'accent' ? (
            <ShieldCheck size={20} color={heroTone.fg} strokeWidth={1.75} />
          ) : (
            <TriangleAlert size={20} color={heroTone.fg} strokeWidth={1.75} />
          )}
          <View style={{ flex: 1 }}>
            <Text style={[type.h4, { color: heroTone.fg }]}>{hero.status}</Text>
            <Text style={[type.label, { color: color.ink.body, marginTop: 2 }]}>{hero.sub}</Text>
            {d.attention.length ? (
              <View style={{ flexDirection: 'row', gap: space.x2, marginTop: space.x2, flexWrap: 'wrap' }}>
                {d.attention.slice(0, 6).map((p: any) => (
                  <Pressable key={p.id} onPress={() => router.push(`/player/${p.id}`)}>
                    <Avatar name={p.name} size={28} />
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
          <ArrowRight size={18} color={heroTone.fg} strokeWidth={1.75} />
        </View>
      </Pressable>

      {/* TODAY panel */}
      {d.today.length ? (
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Eyebrow>Today</Eyebrow>
            <Text style={[type.label, { color: color.ink.muted }]}>
              {(() => {
                const due = d.today.filter((t: any) => !t.logged).length;
                return due ? `${due} program session${due === 1 ? '' : 's'} due` : 'All logged';
              })()}
            </Text>
          </View>
          <View style={{ marginTop: space.x2 }}>
            {d.today.map((t: any) => (
              <Pressable
                key={t.assignment.id}
                disabled={t.logged}
                onPress={() =>
                  router.push({
                    pathname: '/session-log',
                    params: { playerId: t.player.id, assignmentId: t.assignment.id },
                  })
                }
                style={({ pressed }) => [styles.todayRow, pressed && { backgroundColor: color.surface.pressed }]}>
                <Avatar name={t.player.name} size={32} />
                <View style={{ flex: 1 }}>
                  <Text style={[type.sm, { color: color.ink.hi, fontFamily: font.sansSemiBold }]}>{t.player.name}</Text>
                  <Text style={[type.label, { color: color.ink.secondary }]} numberOfLines={1}>
                    {t.program.name}
                  </Text>
                </View>
                <Num mono style={{ ...type.label, color: color.ink.secondary }}>
                  {`Wk ${t.week + 1}/${t.program.weeks}`}
                </Num>
                {t.logged ? (
                  <PillBadge label="Logged" tone="ok" />
                ) : (
                  <View style={styles.logBtn}>
                    <ClipboardCheck size={16} color="#FFFFFF" strokeWidth={1.75} />
                    <Text style={[type.label, { color: '#FFFFFF', fontFamily: font.sansSemiBold }]}>Log</Text>
                  </View>
                )}
              </Pressable>
            ))}
          </View>
        </Card>
      ) : null}

      {/* KPI 2×2 */}
      <View style={styles.tiles}>
        <StatTile label="Players" value={d.players} sub={`${r.pitchers} pitcher${r.pitchers === 1 ? '' : 's'}`} />
        <StatTile
          label="Arms cleared"
          value={`${r.cleared}/${r.pitchers}`}
          sub={armParts.length ? armParts.join(' · ') : 'all healthy'}
        />
      </View>
      <View style={styles.tiles}>
        <StatTile label="Active alerts" value={d.alerts} sub={`${d.red} critical`} />
        <StatTile
          label="Assessments due"
          value={r.overdue}
          sub={r.overdue ? `over ${derive.ASSESS_STALE_DAYS} days` : 'all current'}
        />
      </View>

      {/* activity feed */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.x2 }}>
        <Text style={[type.h3, { color: color.ink.hi }]}>Recent activity</Text>
        <Pressable onPress={() => router.push('/session-log')} style={styles.lessonBtn} accessibilityRole="button">
          <NotebookPen size={16} color={color.accent.text} strokeWidth={1.75} />
          <Text style={[type.label, { color: color.accent.text, fontFamily: font.sansSemiBold }]}>Log lesson</Text>
        </Pressable>
      </View>
      {d.events.length ? (
        <View>
          {d.events.map((ev: any, i: number) => {
            const header = ev.date !== curDay ? ((curDay = ev.date), <FeedDay key={`d${i}`} label={derive.dayLabel(ev.date)} />) : null;
            return (
              <View key={i}>
                {header}
                <FeedRow
                  kind={ev.kind}
                  title={ev.title}
                  outcome={ev.outcome}
                  time={derive.relShort(ev.date)}
                  onPress={ev.pid ? () => router.push(`/player/${ev.pid}`) : undefined}
                />
              </View>
            );
          })}
        </View>
      ) : (
        <EmptyState
          icon={Activity}
          title="No activity yet"
          msg="Log a session, assessment, or game to build the timeline."
        />
      )}

      <View style={{ height: space.x8 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: space.x4, gap: space.x3 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x3,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: space.x4,
  },
  tiles: { flexDirection: 'row', gap: space.x3 },
  todayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x3,
    minHeight: touch.field,
    paddingVertical: space.x2,
    borderBottomWidth: 1,
    borderBottomColor: color.border.divider,
  },
  logBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x1,
    backgroundColor: color.accent.text,
    borderRadius: radius.control,
    paddingHorizontal: space.x3,
    paddingVertical: space.x2,
  },
  lessonBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x1,
    backgroundColor: color.accent.soft,
    borderRadius: radius.pill,
    paddingHorizontal: space.x3,
    paddingVertical: space.x2,
    minHeight: touch.min - 8,
  },
  obStep: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x3,
    minHeight: touch.field + 8,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: color.border.subtle,
    paddingHorizontal: space.x4,
    paddingVertical: space.x3,
  },
  obNum: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: color.accent.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
