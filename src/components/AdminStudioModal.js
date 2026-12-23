import React, { useState } from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT_DISPLAY, TABULAR_NUMS, THEME, withAlpha } from '../../theme';

const MOOD_CHOICES = [
  { id: null, label: 'Auto' },
  { id: 'excited', label: 'Excited' },
  { id: 'happy', label: 'Happy' },
  { id: 'sleepy', label: 'Sleepy' },
  { id: 'grumpy', label: 'Grumpy' },
];

export const SHOWCASE_BOTS = [
  { username: 'alexlifts', password: 'AlexLifts2026!', note: 'Push/Pull/Legs · Lv 14' },
  { username: 'jonah.pr', password: 'JonahPR2026!', note: 'Strength & Ranks · Lv 18' },
];

export function AdminStudioModal({
  visible,
  onClose,
  profile,
  cat,
  monsterState,
  currentBalance = 0,
  adminOverrides = {},
  onUpdateOverrides,
  onClearOverrides,
  onAddCoins,
  onSetExactCoins,
  onAddRewardPacks,
  onToggleInfinitePacks,
  onOpenPackNow,
  onUnlockAllMonsters,
  onClearMonsters,
  onUnlockAllKatGear,
  onRenameKat,
  onToggleFedToday,
  todayStr,
  onSetMoodOverride,
  currentMoodOverride,
  onQuickSetPr,
  onApplyPrPreset,
  onPreviewPrBanner,
  onPreviewCompleteModal,
  onQuickLogWorkout,
  onSimulateLiveStatus,
  onAddBotFriend,
  onForceSync,
  onLockAdmin,
}) {
  const [levelInput, setLevelInput] = useState(
    adminOverrides?.level != null ? String(adminOverrides.level) : String(profile?.level || 1)
  );
  const [streakInput, setStreakInput] = useState(
    adminOverrides?.streak != null ? String(adminOverrides.streak) : String(profile?.currentStreak || 0)
  );
  const [coinsInput, setCoinsInput] = useState('');
  const [katNameInput, setKatNameInput] = useState(cat?.name || '');
  const [prExInput, setPrExInput] = useState('Flat Bench Press (Barbell)');
  const [prWeightInput, setPrWeightInput] = useState('120');
  const [simTitleInput, setSimTitleInput] = useState('Push Day');
  const [simMinsInput, setSimMinsInput] = useState('34');
  const [quickWorkoutTitle, setQuickWorkoutTitle] = useState('Push Day');
  const [quickExName, setQuickExName] = useState('Flat Bench Press (Barbell)');
  const [quickWeight, setQuickWeight] = useState('100');
  const [quickReps, setQuickReps] = useState('6');
  const [quickSets, setQuickSets] = useState('3');
  const [quickDurMins, setQuickDurMins] = useState('42');
  const [feedback, setFeedback] = useState('');

  if (!visible) return null;

  const flash = (msg) => setFeedback(msg);
  const isFedToday = cat?.lastCheckInDate === todayStr;

  const copyText = (text, label) => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    flash(`Copied ${label}: ${text}`);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={st.overlay}>
        <View style={st.sheet}>
          <View style={st.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <View style={st.badge}>
                <Ionicons name="construct" size={14} color="#FFF" />
                <Text style={st.badgeText}>ADMIN</Text>
              </View>
              <Text style={st.title}>Admin Studio</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={st.closeBtn} accessibilityLabel="Close Admin Studio">
              <Ionicons name="close" size={22} color={THEME.text} />
            </TouchableOpacity>
          </View>

          {feedback ? (
            <View style={st.toast}>
              <Ionicons name="checkmark-circle" size={15} color={THEME.success} />
              <Text style={st.toastText}>{feedback}</Text>
            </View>
          ) : null}

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
            {/* 1. Level, XP & Streak */}
            <View style={st.section}>
              <Text style={st.sectionTitle}>Level, XP & Streak</Text>
              <Text style={st.sub}>
                Current: Lv {profile?.level || 1} · {profile?.xp || 0} XP · {profile?.currentStreak || 0}d streak
              </Text>

              <View style={st.inputRow}>
                <View style={{ flex: 1 }}>
                  <Text style={st.label}>Set Level (1–99)</Text>
                  <TextInput
                    value={levelInput}
                    onChangeText={setLevelInput}
                    keyboardType="numeric"
                    style={st.input}
                    placeholder="24"
                    placeholderTextColor={THEME.textDim}
                  />
                </View>
                <TouchableOpacity
                  style={st.applyBtn}
                  onPress={() => {
                    const lv = Math.max(1, Math.min(99, parseInt(levelInput, 10) || 1));
                    onUpdateOverrides?.({ level: lv });
                    flash(`Level set to Lv ${lv}`);
                  }}
                >
                  <Text style={st.applyBtnText}>Set Lv</Text>
                </TouchableOpacity>
              </View>

              <View style={st.inputRow}>
                <View style={{ flex: 1 }}>
                  <Text style={st.label}>Set Streak (days)</Text>
                  <TextInput
                    value={streakInput}
                    onChangeText={setStreakInput}
                    keyboardType="numeric"
                    style={st.input}
                    placeholder="14"
                    placeholderTextColor={THEME.textDim}
                  />
                </View>
                <TouchableOpacity
                  style={st.applyBtn}
                  onPress={() => {
                    const d = Math.max(0, Math.min(3650, parseInt(streakInput, 10) || 0));
                    onUpdateOverrides?.({ streak: d });
                    flash(`Streak set to ${d}d`);
                  }}
                >
                  <Text style={st.applyBtnText}>Set Streak</Text>
                </TouchableOpacity>
              </View>

              <View style={st.chipRow}>
                {[
                  { label: '+1,000 XP', fn: () => { onUpdateOverrides?.({ bonusXp: (adminOverrides?.bonusXp || 0) + 1000 }); flash('+1,000 bonus XP added'); } },
                  { label: '+10,000 XP', fn: () => { onUpdateOverrides?.({ bonusXp: (adminOverrides?.bonusXp || 0) + 10000 }); flash('+10,000 bonus XP added'); } },
                  { label: 'Reset Overrides', danger: true, fn: () => { onClearOverrides?.(); flash('Level/XP/Streak restored to real data'); } },
                ].map((b) => (
                  <TouchableOpacity
                    key={b.label}
                    style={[st.chipBtn, b.danger && st.chipBtnDanger]}
                    onPress={b.fn}
                  >
                    <Text style={[st.chipBtnText, b.danger && { color: '#EF4444' }]}>{b.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* 2. Coins & Monster TCG */}
            <View style={st.section}>
              <Text style={st.sectionTitle}>Coins & Monster TCG</Text>
              <Text style={st.sub}>
                Balance: {currentBalance.toLocaleString()} coins · Reward Packs: {monsterState?.rewardPacks || 0} · Infinite: {monsterState?.cosmoUnlocked ? 'ON' : 'OFF'}
              </Text>

              <View style={st.chipRow}>
                <TouchableOpacity style={st.chipBtn} onPress={() => { onAddCoins?.(500); flash('+500 coins'); }}>
                  <Text style={st.chipBtnText}>+500 Coins</Text>
                </TouchableOpacity>
                <TouchableOpacity style={st.chipBtn} onPress={() => { onAddCoins?.(10000); flash('+10,000 coins'); }}>
                  <Text style={st.chipBtnText}>+10k Coins</Text>
                </TouchableOpacity>
                <TouchableOpacity style={st.chipBtn} onPress={() => { onAddRewardPacks?.(1); flash('+1 Monster Pack'); }}>
                  <Text style={st.chipBtnText}>+1 Pack</Text>
                </TouchableOpacity>
                <TouchableOpacity style={st.chipBtn} onPress={() => { onAddRewardPacks?.(10); flash('+10 Monster Packs'); }}>
                  <Text style={st.chipBtnText}>+10 Packs</Text>
                </TouchableOpacity>
              </View>

              <View style={st.inputRow}>
                <View style={{ flex: 1 }}>
                  <TextInput
                    value={coinsInput}
                    onChangeText={setCoinsInput}
                    keyboardType="numeric"
                    style={st.input}
                    placeholder="Exact coin balance (e.g. 2500)"
                    placeholderTextColor={THEME.textDim}
                  />
                </View>
                <TouchableOpacity
                  style={st.applyBtn}
                  onPress={() => {
                    const target = Math.max(0, parseInt(coinsInput, 10) || 0);
                    onSetExactCoins?.(target);
                    flash(`Coin balance set to ${target.toLocaleString()}`);
                  }}
                >
                  <Text style={st.applyBtnText}>Set Coins</Text>
                </TouchableOpacity>
              </View>

              <View style={st.chipRow}>
                <TouchableOpacity
                  style={[st.chipBtn, monsterState?.cosmoUnlocked && st.chipBtnActive]}
                  onPress={() => { onToggleInfinitePacks?.(); flash('Toggled infinite packs'); }}
                >
                  <Text style={[st.chipBtnText, monsterState?.cosmoUnlocked && { color: THEME.accent }]}>
                    Infinite Packs: {monsterState?.cosmoUnlocked ? 'ON' : 'OFF'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={st.chipBtn}
                  onPress={() => {
                    onClose?.();
                    onOpenPackNow?.();
                  }}
                >
                  <Text style={st.chipBtnText}>Open Pack Anim</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={st.chipBtn}
                  onPress={() => { onUnlockAllMonsters?.(); flash('Unlocked ALL Monster cards + Holos!'); }}
                >
                  <Text style={st.chipBtnText}>Unlock All Cards</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[st.chipBtn, st.chipBtnDanger]}
                  onPress={() => { onClearMonsters?.(); flash('Cleared Monster collection'); }}
                >
                  <Text style={[st.chipBtnText, { color: '#EF4444' }]}>Clear Cards</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* 3. Kat Avatar & Mood */}
            <View style={st.section}>
              <Text style={st.sectionTitle}>Kat Avatar & Mood</Text>
              <View style={st.inputRow}>
                <View style={{ flex: 1 }}>
                  <TextInput
                    value={katNameInput}
                    onChangeText={setKatNameInput}
                    style={st.input}
                    placeholder="Kat name"
                    placeholderTextColor={THEME.textDim}
                    maxLength={16}
                  />
                </View>
                <TouchableOpacity
                  style={st.applyBtn}
                  onPress={() => {
                    onRenameKat?.(katNameInput.trim().slice(0, 16));
                    flash(`Kat named "${katNameInput.trim()}"`);
                  }}
                >
                  <Text style={st.applyBtnText}>Rename</Text>
                </TouchableOpacity>
              </View>

              <View style={st.chipRow}>
                <TouchableOpacity
                  style={st.chipBtn}
                  onPress={() => { onUnlockAllKatGear?.(); flash('Unlocked all Kat skins, hats & backgrounds!'); }}
                >
                  <Text style={st.chipBtnText}>Unlock All Kat Gear</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[st.chipBtn, isFedToday && st.chipBtnActive]}
                  onPress={() => { onToggleFedToday?.(); flash(isFedToday ? 'Unmarked fed today' : 'Marked Kat fed today'); }}
                >
                  <Text style={[st.chipBtnText, isFedToday && { color: THEME.accent }]}>
                    {isFedToday ? 'Fed Today ✓' : 'Mark Fed Today'}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={st.chipRow}>
                {MOOD_CHOICES.map((m) => {
                  const active = (currentMoodOverride || null) === m.id;
                  return (
                    <TouchableOpacity
                      key={m.label}
                      style={[st.chipBtn, active && st.chipBtnActive]}
                      onPress={() => { onSetMoodOverride?.(m.id); flash(`Kat mood: ${m.label}`); }}
                    >
                      <Text style={[st.chipBtnText, active && { color: THEME.accent }]}>{m.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* 4. PRs, Ranks & Video Animations */}
            <View style={st.section}>
              <Text style={st.sectionTitle}>PRs, Strength Ranks & Celebrations</Text>
              <View style={st.inputRow}>
                <View style={{ flex: 2 }}>
                  <Text style={st.label}>Exercise</Text>
                  <TextInput
                    value={prExInput}
                    onChangeText={setPrExInput}
                    style={st.input}
                    placeholder="Exercise name"
                    placeholderTextColor={THEME.textDim}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={st.label}>KG</Text>
                  <TextInput
                    value={prWeightInput}
                    onChangeText={setPrWeightInput}
                    keyboardType="decimal-pad"
                    style={st.input}
                    placeholder="120"
                    placeholderTextColor={THEME.textDim}
                  />
                </View>
                <TouchableOpacity
                  style={st.applyBtn}
                  onPress={() => {
                    onQuickSetPr?.(prExInput, prWeightInput);
                    flash(`PR saved: ${prExInput} · ${prWeightInput} kg`);
                  }}
                >
                  <Text style={st.applyBtnText}>Set PR</Text>
                </TouchableOpacity>
              </View>

              <View style={st.chipRow}>
                <TouchableOpacity
                  style={st.chipBtn}
                  onPress={() => { onApplyPrPreset?.('pro'); flash('Applied Pro Lifter Big 3 PRs'); }}
                >
                  <Text style={st.chipBtnText}>Pro PRs Preset</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={st.chipBtn}
                  onPress={() => { onApplyPrPreset?.('mythic'); flash('Applied Mythic PRs Preset'); }}
                >
                  <Text style={st.chipBtnText}>Mythic PRs Preset</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={st.chipBtn}
                  onPress={() => { onPreviewPrBanner?.(prExInput, prWeightInput); flash('Triggered PR banner!'); }}
                >
                  <Text style={st.chipBtnText}>Test PR Banner</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={st.chipBtn}
                  onPress={() => {
                    onClose?.();
                    onPreviewCompleteModal?.();
                  }}
                >
                  <Text style={st.chipBtnText}>Test Level-Up Modal</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* 5. Quick Log Workout & Live Friends Simulator */}
            <View style={st.section}>
              <Text style={st.sectionTitle}>Workout & Live Friends Simulator</Text>

              <Text style={st.label}>Simulate Live Training Status on Friends Tab</Text>
              <View style={st.inputRow}>
                <View style={{ flex: 2 }}>
                  <TextInput
                    value={simTitleInput}
                    onChangeText={setSimTitleInput}
                    style={st.input}
                    placeholder="Workout name (e.g. Push Day)"
                    placeholderTextColor={THEME.textDim}
                  />
                </View>
                <View style={{ width: 64 }}>
                  <TextInput
                    value={simMinsInput}
                    onChangeText={setSimMinsInput}
                    keyboardType="numeric"
                    style={st.input}
                    placeholder="34"
                    placeholderTextColor={THEME.textDim}
                  />
                </View>
                <TouchableOpacity
                  style={[st.applyBtn, { backgroundColor: '#16A34A' }]}
                  onPress={() => {
                    onSimulateLiveStatus?.(true, simTitleInput, parseInt(simMinsInput, 10) || 0);
                    flash(`Live status ON: Training: ${simTitleInput} · ${parseInt(simMinsInput, 10) || 0}m`);
                  }}
                >
                  <Text style={st.applyBtnText}>Go Live</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                style={[st.chipBtn, { alignSelf: 'flex-start', marginBottom: 12 }]}
                onPress={() => {
                  onSimulateLiveStatus?.(false);
                  flash('Live status reset to normal');
                }}
              >
                <Text style={st.chipBtnText}>Clear Live Simulation</Text>
              </TouchableOpacity>

              <Text style={st.label}>Quick-Log Completed Workout to History + Cloud</Text>
              <View style={st.inputRow}>
                <View style={{ flex: 1 }}>
                  <TextInput
                    value={quickWorkoutTitle}
                    onChangeText={setQuickWorkoutTitle}
                    style={st.input}
                    placeholder="Title (Push Day)"
                    placeholderTextColor={THEME.textDim}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <TextInput
                    value={quickExName}
                    onChangeText={setQuickExName}
                    style={st.input}
                    placeholder="Exercise"
                    placeholderTextColor={THEME.textDim}
                  />
                </View>
              </View>
              <View style={st.inputRow}>
                <View style={{ flex: 1 }}>
                  <Text style={st.label}>Sets</Text>
                  <TextInput value={quickSets} onChangeText={setQuickSets} keyboardType="numeric" style={st.input} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={st.label}>KG</Text>
                  <TextInput value={quickWeight} onChangeText={setQuickWeight} keyboardType="decimal-pad" style={st.input} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={st.label}>Reps</Text>
                  <TextInput value={quickReps} onChangeText={setQuickReps} keyboardType="decimal-pad" style={st.input} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={st.label}>Min</Text>
                  <TextInput value={quickDurMins} onChangeText={setQuickDurMins} keyboardType="numeric" style={st.input} />
                </View>
              </View>
              <TouchableOpacity
                style={[st.applyBtn, { alignSelf: 'stretch', marginTop: 4 }]}
                onPress={() => {
                  onQuickLogWorkout?.({
                    title: quickWorkoutTitle,
                    exercise: quickExName,
                    sets: quickSets,
                    weight: quickWeight,
                    reps: quickReps,
                    durationMins: quickDurMins,
                  });
                  flash(`Logged ${quickWorkoutTitle} (${quickWeight}kg × ${quickReps})`);
                }}
              >
                <Text style={st.applyBtnText}>Log Showcase Workout</Text>
              </TouchableOpacity>
            </View>

            {/* 6. Hidden Showcase Bots */}
            <View style={st.section}>
              <Text style={st.sectionTitle}>Hidden Showcase Accounts (For Vids & Testing)</Text>
              <Text style={st.sub}>
                Normal users cannot search or add these two accounts. In Admin Mode you can add them or log into them on a 2nd device.
              </Text>
              {SHOWCASE_BOTS.map((bot) => (
                <View key={bot.username} style={st.botRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={st.botName}>@{bot.username}</Text>
                    <Text style={st.sub}>{bot.note} · PW: {bot.password}</Text>
                  </View>
                  <TouchableOpacity
                    style={[st.chipBtn, { marginRight: 6 }]}
                    onPress={() => copyText(bot.password, `${bot.username} password`)}
                  >
                    <Text style={st.chipBtnText}>Copy PW</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={st.applyBtn}
                    onPress={async () => {
                      const msg = await onAddBotFriend?.(bot.username);
                      flash(msg || `Sent friend request to ${bot.username}`);
                    }}
                  >
                    <Text style={st.applyBtnText}>Add</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>

            {/* 7. Sync & Lock */}
            <View style={[st.chipRow, { marginTop: 4 }]}>
              <TouchableOpacity
                style={[st.chipBtn, { flex: 1, alignItems: 'center' }]}
                onPress={() => { onForceSync?.(); flash('Synced all changes to Supabase!'); }}
              >
                <Text style={st.chipBtnText}>Force Sync Now</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[st.chipBtn, st.chipBtnDanger, { flex: 1, alignItems: 'center' }]}
                onPress={() => {
                  onLockAdmin?.();
                  onClose?.();
                }}
              >
                <Text style={[st.chipBtnText, { color: '#EF4444' }]}>Hide / Lock Admin</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: THEME.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    maxHeight: '92%',
    borderTopWidth: 1,
    borderColor: THEME.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.accent,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
  },
  badgeText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  title: {
    color: THEME.text,
    fontSize: 18,
    fontWeight: '900',
    fontFamily: FONT_DISPLAY,
  },
  closeBtn: {
    padding: 6,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: withAlpha(THEME.success, 0.14),
    borderWidth: 1,
    borderColor: withAlpha(THEME.success, 0.4),
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  toastText: {
    color: THEME.text,
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  section: {
    backgroundColor: THEME.bg,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  sectionTitle: {
    color: THEME.text,
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 4,
  },
  sub: {
    color: THEME.textMuted,
    fontSize: 11.5,
    marginBottom: 8,
    ...TABULAR_NUMS,
  },
  label: {
    color: THEME.textMuted,
    fontSize: 10.5,
    fontWeight: '700',
    marginBottom: 4,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    marginBottom: 8,
  },
  input: {
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: THEME.text,
    fontSize: 13,
    fontWeight: '700',
  },
  applyBtn: {
    backgroundColor: THEME.accent,
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '800',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 4,
  },
  chipBtn: {
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  chipBtnActive: {
    borderColor: THEME.accent,
    backgroundColor: withAlpha(THEME.accent, 0.14),
  },
  chipBtnDanger: {
    borderColor: 'rgba(239, 68, 68, 0.45)',
    backgroundColor: 'rgba(239, 68, 68, 0.10)',
  },
  chipBtnText: {
    color: THEME.text,
    fontSize: 11.5,
    fontWeight: '700',
  },
  botRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.surfaceLight,
    borderRadius: 10,
    padding: 10,
    marginTop: 6,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  botName: {
    color: THEME.text,
    fontSize: 13,
    fontWeight: '800',
  },
});
