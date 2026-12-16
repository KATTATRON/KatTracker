// XP / level / achievements / strength ranks / muscle map / share card.
// Everything is derived from workout history, so it is retroactive and cheap to keep in sync.
import React, { useState, useMemo } from 'react';
import {
  StyleSheet, Text, View, ScrollView, TouchableOpacity, Modal, Platform, Share, Animated, Easing, TextInput
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, G, Circle, Ellipse, Line, Defs, LinearGradient, Stop } from 'react-native-svg';
import { THEME, THEMES, getActiveThemeKey, withAlpha, FONT_DISPLAY, TABULAR_NUMS } from './theme';
import {
  CatView, CatThumb, MOODS, SLOTS, CATALOG, RARITY, keyOf, isOwned, coinsSpent, defaultCat, coinsForLevel, totalCoinsEarned
} from './Cat';
import {
  MonsterBinderModal, MONSTER_CARDS, NON_SECRET_CARDS, MAIN_COLLECTION_CARDS, ART_RARE_CARDS, MONSTER_PACK_COST, defaultMonsterState
} from './Monster';

// ---------- small helpers ----------
const sessionsOf = (history, dateStr) => {
  const e = history?.[dateStr];
  if (!e) return [];
  return Array.isArray(e) ? e : [e];
};
const performedSets = (sets) =>
  (sets || []).filter((s) => !s?.warmup && ((parseFloat(s.weight) > 0) || (parseInt(s.reps, 10) > 0)));
const e1rmOf = (w, r) => {
  const wt = parseFloat(w) || 0;
  const rp = parseInt(r, 10) || 0;
  if (wt <= 0 || rp <= 0) return 0;
  return rp === 1 ? wt : wt * (1 + rp / 30);
};
const mondayKey = (dateStr) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const dow = dt.getDay();
  dt.setDate(dt.getDate() - (dow === 0 ? 6 : dow - 1));
  return `${dt.getFullYear()}-${dt.getMonth() + 1}-${dt.getDate()}`;
};
const dayNum = (dateStr) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Math.round(Date.UTC(y, (m || 1) - 1, d || 1) / 86400000);
};
const fmtNum = (n) => {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e4) return `${Math.round(n / 1000)}k`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}k`;
  return `${Math.round(n)}`;
};
export const fmtKg = (n) => `${Math.round(n * 10) / 10}`;

// ---------- levels ----------
export const xpForLevel = (level) => 100 * (level - 1) * (level - 1); // total XP to reach level
export const levelFromXp = (xp) => Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1;
const TITLES = [
  [1, 'Rookie'], [3, 'Grinder'], [6, 'Lifter'], [10, 'Beast'], [15, 'Titan'], [22, 'Legend'], [30, 'Mythic']
];
export const titleForLevel = (level) => {
  let t = TITLES[0][1];
  TITLES.forEach(([lv, name]) => { if (level >= lv) t = name; });
  return t;
};

// ---------- strength ranks ----------
export const RANK_TIERS = [
  { name: 'Bronze', color: '#CD7F32' },
  { name: 'Silver', color: '#C0C7D1' },
  { name: 'Gold', color: '#FACC15' },
  { name: 'Platinum', color: '#5EEAD4' },
  { name: 'Diamond', color: '#60A5FA' },
  { name: 'Mythic', color: '#F472B6' }
];
// e1RM / bodyweight needed for each tier
export const LIFTS = [
  { id: 'bench', label: 'Bench Press', icon: 'barbell', std: [0.5, 0.75, 1.0, 1.25, 1.5, 2.0],
    match: (n) => /bench press/.test(n) && !/incline|decline|dumbbell|machine|close|smith/.test(n) },
  { id: 'squat', label: 'Squat', icon: 'body', std: [0.75, 1.25, 1.5, 2.0, 2.5, 3.0],
    match: (n) => /\bsquat/.test(n) && !/split|bulgarian|hack|front|goblet|overhead|machine/.test(n) },
  { id: 'deadlift', label: 'Deadlift', icon: 'download', std: [1.0, 1.5, 2.0, 2.5, 3.0, 3.5],
    match: (n) => /deadlift/.test(n) && !/romanian|stiff|rdl|trap|single/.test(n) },
  { id: 'ohp', label: 'Overhead Press', icon: 'arrow-up-circle', std: [0.35, 0.55, 0.75, 0.95, 1.15, 1.4],
    match: (n) => (/overhead press|military press/.test(n) || /^shoulder press$/.test(n)) && !/tricep|dumbbell/.test(n) }
];

// ---------- streak XP multiplier ----------
// Gym-day streak (consecutive days with a logged workout) boosts the XP of workouts done on those days.
export const STREAK_TIERS = [
  { days: 3, mult: 1.1 },
  { days: 7, mult: 1.25 },
  { days: 14, mult: 1.5 },
  { days: 30, mult: 1.75 },
  { days: 60, mult: 2 },
  { days: 100, mult: 2.5 }
];
export const streakMultiplier = (streak) => {
  let m = 1;
  STREAK_TIERS.forEach((t) => { if (streak >= t.days) m = t.mult; });
  return m;
};
export const nextStreakTier = (streak) => STREAK_TIERS.find((t) => t.days > streak) || null;
export const fmtMult = (m) => `x${Math.round(m * 100) / 100}`;

export const ACH_TIERS = {
  common: { label: 'Common', coins: 25, color: '#9CA3AF' },
  uncommon: { label: 'Uncommon', coins: 50, color: '#16A34A' },
  rare: { label: 'Rare', coins: 75, color: '#2563EB' },
  epic: { label: 'Epic', coins: 100, color: '#9333EA' },
  legendary: { label: 'Legendary', coins: 250, color: '#D97706' },
  secret: { label: 'Secret', coins: 1000, color: '#EC4899' }
};

// ---------- main computation ----------
export function computeProfile(history, extras = {}) {
  const dates = Object.keys(history || {}).sort();
  const records = {}; // exercise -> { maxWeight, e1rm }
  const liftBest = {}; // lift id -> best e1rm
  let sessions = 0; let sets = 0; let reps = 0; let volume = 0; let prs = 0;
  let earlyBird = false; let nightOwl = false; let longestMinutes = 0; let weekendSessions = 0;
  const exerciseNames = new Set();
  const gymDays = [];
  const weekDays = {};
  let bonusXp = 0;
  let runAtDay = 0; let prevDay = null;

  dates.forEach((dateStr) => {
    const daySessions = sessionsOf(history, dateStr);
    let dayHadWork = false;
    let dayHadRest = false;
    let dayBaseXp = 0;
    daySessions.forEach((session) => {
      if (session?.type === 'rest' || session?.isRest) dayHadRest = true;
      const exs = (session.exercises || []).filter((ex) => performedSets(ex.sets).length > 0);
      if (!exs.length) return;
      dayHadWork = true;
      sessions += 1;
      dayBaseXp += 50;
      const started = session.startedAt || session.timestamp;
      if (started && (session.durationSeconds || 0) > 0) {
        const h = new Date(started).getHours();
        if (h < 7) earlyBird = true;
        if (h >= 22) nightOwl = true;
      }
      longestMinutes = Math.max(longestMinutes, Math.floor((session.durationSeconds || 0) / 60));
      const [yy, mm, dd] = dateStr.split('-').map(Number);
      const dow = new Date(yy, (mm || 1) - 1, dd || 1).getDay();
      if (dow === 0 || dow === 6) weekendSessions += 1;
      const sessionRecs = {};
      exs.forEach((ex) => {
        const key = (ex.name || '').toLowerCase();
        exerciseNames.add(key);
        const prior = records[key];
        let beat = false;
        performedSets(ex.sets).forEach((s) => {
          sets += 1;
          dayBaseXp += 10;
          const w = parseFloat(s.weight) || 0;
          const r = parseInt(s.reps, 10) || 0;
          reps += r;
          volume += w * r;
          dayBaseXp += (w * r) / 100;
          const e = e1rmOf(w, r);
          if (prior && w > 0 && r > 0 && (w > prior.maxWeight || e > prior.e1rm + 0.01)) beat = true;
          const cur = sessionRecs[key] || { maxWeight: 0, e1rm: 0 };
          sessionRecs[key] = { maxWeight: Math.max(cur.maxWeight, w), e1rm: Math.max(cur.e1rm, e) };
          LIFTS.forEach((l) => { if (l.match(key)) liftBest[l.id] = Math.max(liftBest[l.id] || 0, e); });
        });
        if (beat) { prs += 1; dayBaseXp += 100; }
      });
      Object.keys(sessionRecs).forEach((k) => {
        const p = records[k] || { maxWeight: 0, e1rm: 0 };
        records[k] = { maxWeight: Math.max(p.maxWeight, sessionRecs[k].maxWeight), e1rm: Math.max(p.e1rm, sessionRecs[k].e1rm) };
      });
    });
    if (dayHadWork || dayHadRest) {
      const dn = dayNum(dateStr);
      gymDays.push(dn);
      runAtDay = prevDay !== null && dn === prevDay + 1 ? runAtDay + 1 : 1;
      prevDay = dn;
      if (dayHadWork) {
        bonusXp += dayBaseXp * (streakMultiplier(runAtDay) - 1);
        const wk = mondayKey(dateStr);
        weekDays[wk] = (weekDays[wk] || 0) + 1;
      }
    }
  });

  let bestStreak = 0; let run = 0; let prev = null;
  gymDays.sort((a, b) => a - b).forEach((d) => {
    run = prev !== null && d === prev + 1 ? run + 1 : 1;
    bestStreak = Math.max(bestStreak, run);
    prev = d;
  });
  // current streak: run ending today (or yesterday, so an unlogged morning doesn't break it)
  const now = new Date();
  const todayNum = dayNum(`${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`);
  let currentStreak = 0;
  if (gymDays.length && gymDays[gymDays.length - 1] >= todayNum - 1) {
    currentStreak = 1;
    for (let i = gymDays.length - 1; i > 0 && gymDays[i] - gymDays[i - 1] === 1; i -= 1) currentStreak += 1;
  }
  const multiplier = streakMultiplier(currentStreak);
  const bestWeekDays = Math.max(0, ...Object.values(weekDays));

  const habitDays = (extras.addictions || []).reduce((n, a) => n + Object.keys(a.history || {}).length, 0);
  const sleepDays = Object.keys(extras.sleepLog || {}).length;
  const weightDays = Object.keys(extras.weightLog || {}).length;
  const proteinDays = Object.keys(extras.proteinLog || {}).length;
  const logDays = sleepDays + weightDays + proteinDays;

  const xpBreakdown = {
    sets: sets * 10,
    workouts: sessions * 50,
    prs: prs * 100,
    volume: Math.floor(volume / 100),
    habits: habitDays * 5 + logDays * 5,
    streak: Math.floor(bonusXp)
  };
  const xp = Object.values(xpBreakdown).reduce((a, b) => a + b, 0);
  const level = levelFromXp(xp);
  const base = xpForLevel(level);
  const next = xpForLevel(level + 1);

  const bw = extras.bodyWeight || null;
  const ranks = LIFTS.map((l) => {
    const best = liftBest[l.id] || 0;
    const ratio = bw && best ? best / bw : 0;
    let tier = -1;
    l.std.forEach((r, i) => { if (ratio >= r) tier = i; });
    const nextStd = tier + 1 < l.std.length ? l.std[tier + 1] : null;
    return {
      ...l, best, ratio, tier,
      tierInfo: tier >= 0 ? RANK_TIERS[tier] : null,
      nextTier: nextStd != null ? RANK_TIERS[tier + 1] : null,
      nextTarget: nextStd != null && bw ? nextStd * bw : null,
      progress: nextStd != null && bw ? Math.min(1, ratio / nextStd) : (bw && best > 0 ? 1 : 0)
    };
  });
  const topTier = Math.max(-1, ...ranks.map((r) => r.tier));

  const mCol = extras.monsterCollection || {};
  const mHoloCol = extras.monsterHoloCollection || {};
  const mTotal = { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0, secret: 0 };
  const mOwned = { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0, secret: 0 };
  const mHoloTotal = { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0 };
  const mHoloOwned = { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0 };
  let mMainOwned = 0;
  let mArtOwned = 0;
  let mHoloTotalOwned = 0;
  MONSTER_CARDS.forEach((c) => {
    mTotal[c.rarity] = (mTotal[c.rarity] || 0) + 1;
    const has = (mCol[c.id] || 0) > 0;
    if (has) {
      mOwned[c.rarity] = (mOwned[c.rarity] || 0) + 1;
      if (c.rarity === 'artrare') mArtOwned += 1;
      else mMainOwned += 1;
    }
    if (c.rarity !== 'secret' && c.rarity !== 'artrare') {
      mHoloTotal[c.rarity] = (mHoloTotal[c.rarity] || 0) + 1;
      if ((mHoloCol[c.id] || 0) > 0) {
        mHoloOwned[c.rarity] = (mHoloOwned[c.rarity] || 0) + 1;
        mHoloTotalOwned += 1;
      }
    }
  });
  const secWhite = (mCol.s001 || 0) > 0 ? 1 : 0;
  const secGuava = (mCol.s002 || 0) > 0 ? 1 : 0;
  const secMango = (mCol.s003 || 0) > 0 ? 1 : 0;

  const A = (id, cat, tier, icon, title, desc, value, target) => {
    const t = ACH_TIERS[tier] || ACH_TIERS.common;
    return { id, cat, tier, coins: t.coins, tierInfo: t, icon, title, desc, value, target, unlocked: value >= target };
  };
  const achievements = [
    // Workouts
    A('first', 'Workouts', 'common', 'flag', 'First Blood', 'Log your first workout', sessions, 1),
    A('w5', 'Workouts', 'common', 'walk', 'Warming Up', '5 workouts logged', sessions, 5),
    A('w10', 'Workouts', 'common', 'barbell', 'Getting Serious', '10 workouts logged', sessions, 10),
    A('w25', 'Workouts', 'uncommon', 'fitness', 'Habit Forming', '25 workouts logged', sessions, 25),
    A('w50', 'Workouts', 'uncommon', 'medal', 'Iron Regular', '50 workouts logged', sessions, 50),
    A('w100', 'Workouts', 'rare', 'trophy', 'Centurion', '100 workouts logged', sessions, 100),
    A('w250', 'Workouts', 'epic', 'ribbon', 'Gym Rat', '250 workouts logged', sessions, 250),
    A('w500', 'Workouts', 'legendary', 'infinite', 'Lifer', '500 workouts logged', sessions, 500),
    A('long', 'Workouts', 'uncommon', 'hourglass', 'Marathon Session', 'Train for 90+ minutes', longestMinutes, 90),
    A('weekend', 'Workouts', 'uncommon', 'cafe', 'Weekend Warrior', '10 workouts on weekends', weekendSessions, 10),
    // Volume
    A('v10k', 'Volume', 'common', 'cube', '10k Club', 'Lift 10,000 kg total', volume, 10000),
    A('v50k', 'Volume', 'uncommon', 'layers', '50k Club', 'Lift 50,000 kg total', volume, 50000),
    A('v100k', 'Volume', 'rare', 'planet', '100k Club', 'Lift 100,000 kg total', volume, 100000),
    A('v500k', 'Volume', 'epic', 'earth', 'Half Million', 'Lift 500,000 kg total', volume, 500000),
    A('v1m', 'Volume', 'legendary', 'rocket', 'Million Kilo', 'Lift 1,000,000 kg total', volume, 1000000),
    A('v5m', 'Volume', 'secret', 'sparkles', 'Moon Mover', 'Lift 5,000,000 kg total', volume, 5000000),
    // Sets & reps
    A('sets100', 'Sets & Reps', 'uncommon', 'list', 'Century Sets', 'Complete 100 sets', sets, 100),
    A('sets500', 'Sets & Reps', 'rare', 'repeat', 'Set Machine', 'Complete 500 sets', sets, 500),
    A('sets1000', 'Sets & Reps', 'epic', 'git-network', 'Thousand Sets', 'Complete 1,000 sets', sets, 1000),
    A('sets5000', 'Sets & Reps', 'legendary', 'nuclear', 'Set Overlord', 'Complete 5,000 sets', sets, 5000),
    A('reps1k', 'Sets & Reps', 'uncommon', 'finger-print', '1k Reps', 'Perform 1,000 reps', reps, 1000),
    A('reps10k', 'Sets & Reps', 'epic', 'infinite', '10k Reps', 'Perform 10,000 reps', reps, 10000),
    A('ex10', 'Sets & Reps', 'common', 'shapes', 'Variety Pack', 'Train 10 different exercises', exerciseNames.size, 10),
    A('ex25', 'Sets & Reps', 'uncommon', 'apps', 'Exercise Encyclopedia', 'Train 25 different exercises', exerciseNames.size, 25),
    // PRs
    A('pr1', 'Records', 'common', 'ribbon', 'Record Breaker', 'Set your first PR', prs, 1),
    A('pr5', 'Records', 'common', 'thumbs-up', 'Getting Stronger', 'Set 5 PRs', prs, 5),
    A('pr10', 'Records', 'uncommon', 'star', 'PR Machine', 'Set 10 PRs', prs, 10),
    A('pr25', 'Records', 'rare', 'flash', 'Record Hunter', 'Set 25 PRs', prs, 25),
    A('pr50', 'Records', 'epic', 'sparkles', 'Unstoppable', 'Set 50 PRs', prs, 50),
    A('pr100', 'Records', 'legendary', 'diamond', 'Hall of Fame', 'Set 100 PRs', prs, 100),
    // Streaks
    A('s3', 'Streaks', 'common', 'bonfire', 'Heating Up', '3-day gym streak (x1.1 XP)', bestStreak, 3),
    A('s7', 'Streaks', 'uncommon', 'flame', 'On Fire', '7-day gym streak (x1.25 XP)', bestStreak, 7),
    A('s14', 'Streaks', 'rare', 'sunny', 'Two Weeks Strong', '14-day gym streak (x1.5 XP)', bestStreak, 14),
    A('s30', 'Streaks', 'rare', 'shield', 'Unbreakable', '30-day gym streak (x1.75 XP)', bestStreak, 30),
    A('s60', 'Streaks', 'epic', 'infinite', 'Relentless', '60-day gym streak (x2 XP)', bestStreak, 60),
    A('s100', 'Streaks', 'legendary', 'planet', 'Centurion Streak', '100-day gym streak (x2.5 XP)', bestStreak, 100),
    A('wk3', 'Streaks', 'common', 'calendar-number', 'Consistent', '3 gym days in one week', bestWeekDays, 3),
    A('wk5', 'Streaks', 'rare', 'calendar', 'Iron Week', '5 gym days in one week', bestWeekDays, 5),
    A('wk7', 'Streaks', 'epic', 'calendar-clear', 'No Days Off', '7 gym days in one week', bestWeekDays, 7),
    // Time of day
    A('early', 'Lifestyle', 'common', 'partly-sunny', 'Early Bird', 'Train before 7am', earlyBird ? 1 : 0, 1),
    A('night', 'Lifestyle', 'common', 'moon', 'Night Owl', 'Train after 10pm', nightOwl ? 1 : 0, 1),
    // Ranks & levels
    A('silver', 'Progress', 'uncommon', 'shield-half', 'Silver Lifter', 'Reach Silver rank on any lift', topTier + 1, 2),
    A('gold', 'Progress', 'rare', 'shield-checkmark', 'Gold Standard', 'Reach Gold rank on any lift', topTier + 1, 3),
    A('plat', 'Progress', 'epic', 'prism', 'Platinum Club', 'Reach Platinum rank on any lift', topTier + 1, 4),
    A('diamond', 'Progress', 'legendary', 'diamond', 'Diamond Hands', 'Reach Diamond rank on any lift', topTier + 1, 5),
    A('lv5', 'Progress', 'rare', 'trending-up', 'Level 5', 'Reach level 5', level, 5),
    A('lv10', 'Progress', 'epic', 'podium', 'Level 10', 'Reach level 10', level, 10),
    A('lv20', 'Progress', 'legendary', 'rocket', 'Level 20', 'Reach level 20', level, 20),
    // Kat
    A('catname', 'Kat', 'common', 'paw', 'Naming Ceremony', 'Give your Kat a name', extras.catNamed ? 1 : 0, 1),
    A('cat3', 'Kat', 'uncommon', 'shirt', 'Fashion Kat', 'Own 3 cosmetics', extras.catItems || 0, 3),
    A('cat10', 'Kat', 'epic', 'sparkles', 'Wardrobe Master', 'Own 10 cosmetics', extras.catItems || 0, 10),
    // Monster Collection
    A('mc_common', 'Monster', 'common', 'albums', 'Common Collector', 'Unlock every Common Monster card', mOwned.common, mTotal.common),
    A('mc_uncommon', 'Monster', 'uncommon', 'albums', 'Uncommon Hunter', 'Unlock every Uncommon Monster card', mOwned.uncommon, mTotal.uncommon),
    A('mc_rare', 'Monster', 'rare', 'albums', 'Rare Seeker', 'Unlock every Rare Monster card', mOwned.rare, mTotal.rare),
    A('mc_epic', 'Monster', 'epic', 'albums', 'Epic Vault', 'Unlock every Epic Monster card', mOwned.epic, mTotal.epic),
    A('mc_legendary', 'Monster', 'legendary', 'trophy', 'Legendary Deck', 'Unlock every Legendary Monster card', mOwned.legendary, mTotal.legendary),
    A('mc_all', 'Monster', 'secret', 'diamond', 'Master Binder', 'Unlock every Monster card in Series 1 (excl. Art Rares)', mMainOwned, MAIN_COLLECTION_CARDS.length),
    A('mc_art_all', 'Monster', 'secret', 'images', 'The Full Art', 'Unlock all 6 Art Rare cards', mArtOwned, ART_RARE_CARDS.length),
    // Monster Holofoil Collection
    A('mc_holo_common', 'Monster', 'uncommon', 'sparkles', 'Holo Common Set', 'Unlock every Common card in Holofoil', mHoloOwned.common, mHoloTotal.common),
    A('mc_holo_uncommon', 'Monster', 'rare', 'sparkles', 'Holo Uncommon Set', 'Unlock every Uncommon card in Holofoil', mHoloOwned.uncommon, mHoloTotal.uncommon),
    A('mc_holo_rare', 'Monster', 'epic', 'sparkles', 'Holo Rare Set', 'Unlock every Rare card in Holofoil', mHoloOwned.rare, mHoloTotal.rare),
    A('mc_holo_epic', 'Monster', 'legendary', 'sparkles', 'Holo Epic Set', 'Unlock every Epic card in Holofoil', mHoloOwned.epic, mHoloTotal.epic),
    A('mc_holo_legendary', 'Monster', 'legendary', 'sparkles', 'Holo Legendary Set', 'Unlock every Legendary card in Holofoil', mHoloOwned.legendary, mHoloTotal.legendary),
    A('mc_holo_all', 'Monster', 'secret', 'prism', 'Full Holo Binder', 'Unlock every Holofoil Monster card', mHoloTotalOwned, NON_SECRET_CARDS.length),
    // Monster Secret Rares
    A('mc_sec_white', 'Monster', 'secret', 'snow', 'Frost Ultra Titan', 'Pull Secret Rare Ultra White', secWhite, 1),
    A('mc_sec_guava', 'Monster', 'secret', 'flame', 'Tropical Vice Titan', 'Pull Secret Rare Ultra Vice Guava', secGuava, 1),
    A('mc_sec_mango', 'Monster', 'secret', 'bonfire', 'Inferno Mango Titan', 'Pull Secret Rare Mango Loco', secMango, 1),
    A('mc_sec_all', 'Monster', 'secret', 'ribbon', 'Titan Trinity', 'Pull all 3 Secret Rare cards', secWhite + secGuava + secMango, 3)
  ];

  const achievementCoins = achievements.reduce((sum, a) => sum + (a.unlocked ? a.coins : 0), 0);

  return {
    xp, level, xpInto: xp - base, xpSpan: next - base, title: titleForLevel(level), xpBreakdown,
    stats: { sessions, sets, volume, prs, bestStreak, bestWeekDays, reps },
    currentStreak, multiplier, nextTier: nextStreakTier(currentStreak),
    achievements, achievementCoins, ranks, bodyWeight: bw
  };
}

// ---------- styles ----------
const SHADOW = Platform.select({
  web: { boxShadow: '0 8px 24px rgba(0,0,0,0.35)' },
  default: { shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 14, elevation: 6 }
});

const buildStyles = () => StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(5,5,8,0.86)', justifyContent: 'center', padding: 12 },
  sheet: { backgroundColor: THEME.background, borderRadius: 18, borderWidth: 1, borderColor: THEME.border, maxHeight: '94%', overflow: 'hidden', ...SHADOW },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 18, paddingTop: 16, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: THEME.border },
  sheetTitle: { color: THEME.text, fontFamily: FONT_DISPLAY, fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  card: { backgroundColor: THEME.surface, borderRadius: 14, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: THEME.border },
  cardTitle: { color: THEME.text, fontFamily: FONT_DISPLAY, fontSize: 15, fontWeight: '800', letterSpacing: -0.2 },
  muted: { color: THEME.textMuted, fontSize: 12 },
  label: { color: THEME.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  // pill in header
  pill: { flexDirection: 'row', alignItems: 'center', backgroundColor: THEME.surfaceLight, borderWidth: 1, borderColor: THEME.borderStrong, borderRadius: 9, paddingVertical: 5, paddingHorizontal: 7, marginLeft: 8, overflow: 'hidden' },
  pillName: { color: THEME.text, fontSize: 11, fontWeight: '800', letterSpacing: 0.2, marginLeft: 4 },
  pillLv: { backgroundColor: THEME.accentMuted, borderRadius: 5, paddingHorizontal: 5, paddingVertical: 1, marginLeft: 6 },
  pillLvText: { color: THEME.accent, fontSize: 10, fontWeight: '900', letterSpacing: 0.3, ...TABULAR_NUMS },
  pillBar: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, backgroundColor: THEME.surfaceRaised },
  pillBarFill: { height: '100%', backgroundColor: THEME.accent },
  streakBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,154,61,0.14)', borderWidth: 1, borderColor: 'rgba(255,154,61,0.55)', borderRadius: 9, paddingVertical: 5, paddingHorizontal: 7, marginLeft: 6 },
  streakBadgeText: { color: '#FF9A3D', fontSize: 11, fontWeight: '900', marginLeft: 3, ...TABULAR_NUMS },
  sheetTall: { height: '94%' },
  coinChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(251,191,36,0.12)', borderWidth: 1, borderColor: 'rgba(251,191,36,0.4)', borderRadius: 999, paddingVertical: 4, paddingHorizontal: 10 },
  coinChipText: { color: '#FBBF24', fontWeight: '900', fontSize: 14, marginLeft: 6, ...TABULAR_NUMS },
  catName: { color: THEME.text, fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: '900', letterSpacing: -0.3 },
  nameInput: { color: THEME.text, fontSize: 18, fontWeight: '800', backgroundColor: THEME.surfaceLight, borderWidth: 1, borderColor: THEME.accent, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12, minWidth: 190, textAlign: 'center' },
  nameSave: { backgroundColor: THEME.accent, width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
  wardrobeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.accent, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14 },
  feedBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.surfaceLight, borderWidth: 1, borderColor: THEME.borderStrong, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14, marginRight: 8 },
  multBig: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: THEME.border, borderRadius: 10, paddingVertical: 6, paddingHorizontal: 10 },
  multBigText: { color: THEME.textMuted, fontWeight: '900', fontSize: 15, marginLeft: 5, ...TABULAR_NUMS },
  tierRow: { flexDirection: 'row', marginTop: 12, marginHorizontal: -3 },
  tierCell: { flex: 1, alignItems: 'center', borderWidth: 1, borderColor: THEME.border, borderRadius: 9, paddingVertical: 7, marginHorizontal: 3, backgroundColor: THEME.surfaceLight },
  tierDays: { color: THEME.textMuted, fontSize: 11, fontWeight: '800', ...TABULAR_NUMS },
  tierMult: { color: THEME.textMuted, fontSize: 10, fontWeight: '800', marginTop: 2, ...TABULAR_NUMS },
  achMini: { width: 34, height: 34, borderRadius: 10, backgroundColor: THEME.accentMuted, borderWidth: 1, borderColor: THEME.accent, alignItems: 'center', justifyContent: 'center', marginRight: 6, marginBottom: 6 },
  viewAllBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.surfaceLight, borderWidth: 1, borderColor: THEME.borderStrong, borderRadius: 12, paddingVertical: 12, marginTop: 16 },
  viewAllText: { color: THEME.text, fontWeight: '800', fontSize: 13, marginRight: 4 },
  filterChip: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: THEME.border, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12, marginRight: 6, backgroundColor: THEME.surface },
  filterChipOn: { borderColor: THEME.accent, backgroundColor: THEME.accentMuted },
  filterChipText: { color: THEME.textMuted, fontSize: 12, fontWeight: '800' },
  achTierPill: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2 },
  achTierText: { fontSize: 10, fontWeight: '900', marginLeft: 3, ...TABULAR_NUMS },
  monsterScanBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.accent, borderRadius: 12, paddingVertical: 12, marginRight: 8 },
  monsterColBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.surfaceLight, borderWidth: 1, borderColor: THEME.borderStrong, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14 },
  achRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: THEME.surface, borderWidth: 1, borderColor: THEME.border, borderRadius: 12, padding: 12, marginBottom: 8 },
  achRowOn: { borderColor: THEME.borderStrong, backgroundColor: THEME.surfaceLight },
  achIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: THEME.surfaceRaised, borderWidth: 1, borderColor: THEME.border, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  achRowTitle: { color: THEME.text, fontSize: 14, fontWeight: '800', flex: 1, marginRight: 8 },
  achRowCount: { color: THEME.textMuted, fontSize: 12, fontWeight: '800', ...TABULAR_NUMS },
  shopPreview: { alignItems: 'center', paddingVertical: 12 },
  shopGrid: { flexDirection: 'row', flexWrap: 'wrap', padding: 10, paddingTop: 12 },
  shopCellWrap: { width: '33.33%', padding: 4 },
  shopCell: { alignItems: 'center', backgroundColor: THEME.surface, borderWidth: 1.5, borderColor: THEME.border, borderRadius: 14, paddingTop: 8, paddingBottom: 10, overflow: 'hidden' },
  shopName: { color: THEME.text, fontSize: 11, fontWeight: '800', marginTop: 6, maxWidth: '92%' },
  shopPrice: { color: '#FBBF24', fontSize: 12, fontWeight: '900', marginLeft: 4, ...TABULAR_NUMS },
  shopOwned: { color: THEME.textMuted, fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  shopOn: { color: THEME.success, fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  rarityBar: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3 },
  shopBar: { flexDirection: 'row', alignItems: 'center', padding: 14, borderTopWidth: 1, borderTopColor: THEME.border, backgroundColor: THEME.surface },
  buyBtn: { backgroundColor: THEME.accent, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 18, alignItems: 'center' },
  buyBtnText: { color: '#FFF', fontWeight: '900', fontSize: 14 },
  mapSummary: { flexDirection: 'row', justifyContent: 'center', marginBottom: 12 },
  mapSummaryItem: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 10 },
  mapSummaryNum: { color: THEME.text, fontWeight: '900', fontSize: 15, marginRight: 4, ...TABULAR_NUMS },
  mapSummaryLbl: { color: THEME.textMuted, fontSize: 11, fontWeight: '700' },
  // level hero
  hero: { alignItems: 'center', paddingVertical: 16 },
  levelBadge: { width: 88, height: 88, borderRadius: 18, backgroundColor: THEME.accentMuted, borderWidth: 2, borderColor: THEME.accent, alignItems: 'center', justifyContent: 'center' },
  levelNum: { color: THEME.text, fontSize: 36, fontWeight: '900', ...TABULAR_NUMS },
  levelWord: { color: THEME.accent, fontSize: 9, fontWeight: '900', letterSpacing: 2, marginTop: -2 },
  heroTitle: { color: THEME.text, fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: '900', marginTop: 12, letterSpacing: 0.6 },
  xpTrack: { height: 8, borderRadius: 4, backgroundColor: THEME.surfaceRaised, overflow: 'hidden', width: '100%', marginTop: 14 },
  xpFill: { height: '100%', borderRadius: 4, backgroundColor: THEME.accent },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 14 },
  statCell: { width: '33.33%', marginBottom: 10 },
  statVal: { color: THEME.text, fontSize: 18, fontWeight: '900', ...TABULAR_NUMS },
  // muscle map
  mapWrap: { alignItems: 'center', marginTop: 12 },
  mapToggle: { flexDirection: 'row', backgroundColor: THEME.surfaceLight, borderRadius: 10, padding: 3, borderWidth: 1, borderColor: THEME.border },
  mapToggleBtn: { paddingVertical: 6, paddingHorizontal: 16, borderRadius: 8 },
  mapToggleActive: { backgroundColor: THEME.surfaceRaised, borderWidth: 1, borderColor: THEME.borderStrong },
  mapToggleText: { color: THEME.textMuted, fontSize: 12, fontWeight: '800' },
  mapStage: { marginTop: 10, paddingVertical: 8, paddingHorizontal: 20, borderRadius: 14, backgroundColor: THEME.background, borderWidth: 1, borderColor: THEME.border },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: 12 },
  chip: { flexDirection: 'row', alignItems: 'center', borderRadius: 8, borderWidth: 1, borderColor: THEME.border, paddingVertical: 5, paddingHorizontal: 10, margin: 3 },
  chipText: { color: THEME.textMuted, fontSize: 11, fontWeight: '700' },
  mapInfo: { width: '100%', backgroundColor: THEME.surfaceLight, borderRadius: 12, padding: 14, marginTop: 12, minHeight: 64, justifyContent: 'center', borderWidth: 1, borderColor: THEME.border },
  legendRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 8 },
  legendDot: { width: 8, height: 8, borderRadius: 4, marginRight: 5 },
  // ranks
  rankRow: { marginTop: 14 },
  rankBadge: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  rankName: { color: THEME.text, fontWeight: '800', fontSize: 14 },
  barTrack: { height: 6, borderRadius: 3, backgroundColor: THEME.surfaceRaised, overflow: 'hidden', marginTop: 6 },
  barFill: { height: '100%', borderRadius: 3 },
  // achievements
  achGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4, marginTop: 10 },
  achCell: { width: '33.33%', padding: 4 },
  achBox: { backgroundColor: THEME.surfaceLight, borderRadius: 12, padding: 10, alignItems: 'center', minHeight: 110, borderWidth: 1, borderColor: THEME.border },
  achBoxOn: { borderColor: THEME.accent, backgroundColor: THEME.accentMuted },
  achTitle: { color: THEME.text, fontSize: 11, fontWeight: '800', textAlign: 'center', marginTop: 6 },
  achDesc: { color: THEME.textMuted, fontSize: 9, textAlign: 'center', marginTop: 2 },
  // themes
  themeRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 12, marginHorizontal: -4 },
  themeBtn: { width: '50%', padding: 4 },
  themeBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: THEME.surfaceLight, borderRadius: 10, padding: 12, borderWidth: 1.5, borderColor: THEME.border },
  themeSwatch: { width: 20, height: 20, borderRadius: 6 },
  // share card
  shareCard: { backgroundColor: THEME.surface, borderRadius: 16, padding: 20, borderWidth: 1, borderColor: THEME.border, overflow: 'hidden' },
  shareBrand: { color: THEME.accent, fontSize: 12, fontWeight: '900', letterSpacing: 2.5 },
  shareTitle: { color: THEME.text, fontSize: 26, fontWeight: '900', marginTop: 6 },
  shareDate: { color: THEME.textMuted, fontSize: 12, marginTop: 2 },
  shareDivider: { borderTopWidth: 1, borderTopColor: THEME.border, borderStyle: 'dashed', marginVertical: 14 },
  shareStatRow: { flexDirection: 'row' },
  shareStat: { flex: 1 },
  shareStatVal: { color: THEME.text, fontSize: 22, fontWeight: '900' },
  shareExRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  shareExName: { color: THEME.text, fontSize: 13, fontWeight: '600', flex: 1, marginRight: 8 },
  shareExVal: { color: THEME.accentAlt, fontSize: 13, fontWeight: '800' },
  xpChip: { alignSelf: 'flex-start', backgroundColor: THEME.accentMuted, borderRadius: 8, paddingVertical: 5, paddingHorizontal: 10, marginTop: 6 },
  btn: { borderRadius: 12, paddingVertical: 14, alignItems: 'center', flex: 1 },
  btnText: { color: '#FFF', fontWeight: '800', fontSize: 14 }
});

const s = buildStyles();
export const rebuildProfileStyles = () => Object.assign(s, buildStyles());

// ---------- components ----------
export function Coin({ size = 16 }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#FBBF24', borderWidth: 1.5, borderColor: '#B7791F', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#7A4A06', fontSize: size * 0.58, fontWeight: '900', lineHeight: size * 0.7 }}>K</Text>
    </View>
  );
}

export function LevelPill({ profile, onPress }) {
  const pct = Math.min(100, (profile.xpInto / profile.xpSpan) * 100);
  return (
    <TouchableOpacity style={s.pill} onPress={onPress} activeOpacity={0.8} accessibilityLabel="Open profile">
      <Ionicons name="flash" size={12} color={THEME.accent} />
      <Text style={s.pillLvText}> LV {profile.level}</Text>
      <View style={s.pillBar}><View style={[s.pillBarFill, { width: `${pct}%` }]} /></View>
    </TouchableOpacity>
  );
}

// Shown in the header while a streak bonus is active.
export function StreakBadge({ profile, onPress }) {
  if (!profile || profile.multiplier <= 1) return null;
  return (
    <TouchableOpacity style={s.streakBadge} onPress={onPress} activeOpacity={0.8} accessibilityLabel="XP streak multiplier">
      <Ionicons name="flame" size={13} color="#FF9A3D" />
      <Text style={s.streakBadgeText}>{fmtMult(profile.multiplier)} XP</Text>
    </TouchableOpacity>
  );
}

const statusLabel = { Ready: 'Ready to train', Recovering: 'Recovering', Fatigued: 'Fatigued' };

// ---- Anatomical muscle map (SVG). The left half is drawn and mirrored for the right. ----
const SILHOUETTE = 'M100 56 L91 56 C80 58 70 60 62 66 C52 70 44 76 42 88 C40 104 38 122 36 140 C34 160 32 184 30 204 C30 212 36 216 42 214 C48 212 50 206 50 198 C52 176 54 156 58 138 C60 128 62 116 64 104 C66 118 68 140 70 160 C72 176 72 188 70 200 C68 232 66 262 70 290 C72 312 70 332 72 348 C70 360 66 364 66 368 L90 368 C92 360 92 352 92 344 C94 322 94 300 96 280 C98 250 98 220 100 196 Z';
const DELT = 'M62 66 C52 70 44 76 42 88 C42 98 46 106 52 108 C58 104 62 94 64 82 C64 76 64 70 62 66 Z';
const ARM = 'M46 106 C42 118 40 132 40 142 C46 146 52 146 56 142 C58 130 60 116 62 106 C56 108 50 108 46 104 Z';
const FOREARM = 'M40 146 C38 166 36 186 34 204 C36 212 42 212 46 208 C48 190 52 168 56 146 C52 148 44 148 40 146 Z';
const CALF = 'M72 290 C70 312 72 332 74 346 L90 346 C92 330 94 310 96 288 C90 292 78 294 72 290 Z';
const MAP = {
  front: [
    { cat: 'Shoulders', d: DELT },
    { cat: 'Chest', d: 'M98 74 L66 72 C62 82 62 94 68 102 C78 108 92 108 98 102 Z' },
    { cat: 'Core', d: 'M98 112 L78 112 C76 130 76 152 78 170 C84 176 92 178 98 180 Z', abs: true },
    { cat: 'Biceps', d: ARM },
    { cat: 'Forearms', d: FOREARM },
    { cat: 'Legs', d: 'M98 198 L72 196 C70 224 68 254 72 284 C80 290 92 288 96 282 C98 254 98 226 98 198 Z' },
    { cat: 'Legs', d: CALF }
  ],
  back: [
    { cat: 'Back', d: 'M98 58 L90 58 C80 60 72 64 66 70 C72 80 86 88 98 92 Z' },
    { cat: 'Shoulders', d: DELT },
    { cat: 'Back', d: 'M98 94 L68 80 C62 96 64 116 70 134 C80 146 92 150 98 150 Z' },
    { cat: 'Lower Back', d: 'M98 152 L74 140 C72 152 74 164 78 172 C86 176 92 178 98 180 Z' },
    { cat: 'Triceps', d: ARM },
    { cat: 'Forearms', d: FOREARM },
    { cat: 'Legs', d: 'M98 182 L72 176 C68 188 70 202 80 210 C90 214 98 210 98 208 Z' },
    { cat: 'Legs', d: 'M98 212 L74 208 C70 232 70 258 74 284 C82 290 92 288 96 282 C98 256 98 232 98 212 Z' },
    { cat: 'Legs', d: CALF }
  ]
};

const parseHex = (c) => (typeof c === 'string' && c[0] === '#' ? c : '#3A465C');

export function MuscleMap({ recovery }) {
  const [side, setSide] = useState('front');
  const [picked, setPicked] = useState(null);
  const by = {};
  (recovery || []).forEach((r) => { by[r.category] = r; });
  const parts = side === 'front' ? MAP.front : MAP.back;
  const info = picked ? by[picked] : null;
  const counts = { Ready: 0, Recovering: 0, Fatigued: 0 };
  const statusColor = { Ready: '#34D399', Recovering: '#FBBF24', Fatigued: '#F87171' };
  RECOVERY_ORDER.forEach((cat) => {
    const r = by[cat];
    if (r && counts[r.status] != null) { counts[r.status] += 1; statusColor[r.status] = parseHex(r.color); }
  });

  const renderHalf = (mirror) => (
    <G transform={mirror ? 'translate(200,0) scale(-1,1)' : undefined} key={mirror ? 'r' : 'l'}>
      {parts.map((p, i) => {
        const color = by[p.cat] ? parseHex(by[p.cat].color) : '#3A465C';
        const active = picked === p.cat;
        const dim = picked && !active;
        return (
          <G key={i} opacity={dim ? 0.38 : 1}>
            <Path
              d={p.d}
              fill={color}
              fillOpacity={0.92}
              stroke={active ? '#FFFFFF' : '#0A0D12'}
              strokeWidth={active ? 2 : 1.2}
              strokeLinejoin="round"
              onPress={() => setPicked(active ? null : p.cat)}
            />
            {p.abs ? [126, 142, 158].map((y) => (
              <Line key={y} x1="82" y1={y} x2="98" y2={y} stroke="#0A0D12" strokeOpacity="0.5" strokeWidth="1.4" />
            )) : null}
          </G>
        );
      })}
    </G>
  );

  return (
    <View style={s.mapWrap}>
      <View style={s.mapSummary}>
        {Object.keys(counts).map((k) => (
          <View key={k} style={s.mapSummaryItem}>
            <View style={[s.legendDot, { backgroundColor: statusColor[k] }]} />
            <Text style={s.mapSummaryNum}>{counts[k]}</Text>
            <Text style={s.mapSummaryLbl}>{k}</Text>
          </View>
        ))}
      </View>

      <View style={s.mapToggle}>
        {['front', 'back'].map((k) => (
          <TouchableOpacity key={k} style={[s.mapToggleBtn, side === k && s.mapToggleActive]} onPress={() => { setSide(k); setPicked(null); }}>
            <Text style={[s.mapToggleText, side === k && { color: THEME.text }]}>{k === 'front' ? 'FRONT' : 'BACK'}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={s.mapStage}>
        <Svg width={190} height={362} viewBox="20 0 160 376">
          <Defs>
            <LinearGradient id="bodyg" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#2E3A52" />
              <Stop offset="1" stopColor="#1A2232" />
            </LinearGradient>
          </Defs>
          <Ellipse cx="100" cy="26" rx="17" ry="21" fill="url(#bodyg)" stroke="#3B4A66" strokeWidth="1.5" />
          <Path d="M92 44 L92 58 L108 58 L108 44 Z" fill="url(#bodyg)" />
          {[false, true].map((m) => (
            <G key={`sil${m}`} transform={m ? 'translate(200,0) scale(-1,1)' : undefined}>
              <Path d={SILHOUETTE} fill="url(#bodyg)" stroke="#3B4A66" strokeWidth="1.5" strokeLinejoin="round" />
            </G>
          ))}
          {renderHalf(false)}
          {renderHalf(true)}
        </Svg>
      </View>

      <View style={s.chipRow}>
        {RECOVERY_ORDER.map((cat) => {
          const r = by[cat];
          if (!r) return null;
          const on = picked === cat;
          return (
            <TouchableOpacity key={cat} onPress={() => { setPicked(on ? null : cat); }} activeOpacity={0.8}
              style={[s.chip, on && { borderColor: parseHex(r.color), backgroundColor: withAlpha(parseHex(r.color), 0.15) }]}>
              <View style={[s.legendDot, { backgroundColor: parseHex(r.color) }]} />
              <Text style={[s.chipText, on && { color: THEME.text }]}>{cat}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={s.mapInfo}>
        {info ? (
          <>
            <View style={s.between}>
              <Text style={{ color: THEME.text, fontWeight: '900', fontSize: 15 }}>{picked}</Text>
              <Text style={{ color: parseHex(info.color), fontWeight: '800', fontSize: 12 }}>{statusLabel[info.status] || info.status}</Text>
            </View>
            <View style={[s.barTrack, { width: '100%', marginTop: 8 }]}>
              <View style={[s.barFill, { width: `${Math.round((info.progress || 0) * 100)}%`, backgroundColor: parseHex(info.color) }]} />
            </View>
            <Text style={[s.muted, { marginTop: 6 }]}>
              {info.hoursLeft > 0 ? `${Math.ceil(info.hoursLeft)}h until fully recovered (${info.targetHours}h window)` : 'Fully recovered, go hit it'}
            </Text>
            {info.subItems && info.subItems.length > 0 ? (
              <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: THEME.border }}>
                {info.subItems.map((sub) => (
                  <View key={sub.category} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
                    <Text style={{ color: THEME.text, fontSize: 11, fontWeight: '700', width: 88 }}>{sub.category}</Text>
                    <View style={[s.barTrack, { flex: 1, marginTop: 0, marginHorizontal: 8 }]}>
                      <View style={[s.barFill, { width: `${Math.round((sub.progress || 0) * 100)}%`, backgroundColor: parseHex(sub.color) }]} />
                    </View>
                    <Text style={{ color: parseHex(sub.color), fontSize: 11, fontWeight: '700', width: 58, textAlign: 'right' }}>
                      {sub.hoursLeft <= 0 ? 'Ready' : `${Math.ceil(sub.hoursLeft)}h`}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </>
        ) : (
          <Text style={[s.muted, { textAlign: 'center' }]}>Tap a muscle on the body or a chip to see its recovery</Text>
        )}
      </View>
    </View>
  );
}

const RECOVERY_ORDER = ['Chest', 'Back', 'Lower Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms', 'Legs', 'Core'];

export function ExerciseMuscleMap({ muscles = [], labels = [] }) {
  const activeSet = new Set(muscles || []);
  const chips = (labels && labels.length ? labels : muscles) || [];
  const renderSide = (sideKey) => {
    const parts = sideKey === 'front' ? MAP.front : MAP.back;
    const renderHalf = (mirror) => (
      <G transform={mirror ? 'translate(200,0) scale(-1,1)' : undefined} key={mirror ? 'r' : 'l'}>
        {parts.map((part, i) => {
          const hit = activeSet.has(part.cat);
          return (
            <G key={i}>
              <Path
                d={part.d}
                fill={hit ? '#22C55E' : '#3A465C'}
                fillOpacity={hit ? 0.95 : 0.48}
                stroke={hit ? '#86EFAC' : '#0A0D12'}
                strokeWidth={hit ? 1.4 : 1}
                strokeLinejoin="round"
              />
              {part.abs ? [126, 142, 158].map((y) => (
                <Line key={y} x1="82" y1={y} x2="98" y2={y} stroke="#0A0D12" strokeOpacity="0.45" strokeWidth="1.2" />
              )) : null}
            </G>
          );
        })}
      </G>
    );
    return (
      <View key={sideKey} style={{ alignItems: 'center', marginHorizontal: 6 }}>
        <Svg width={98} height={186} viewBox="20 0 160 376">
          <Ellipse cx="100" cy="26" rx="17" ry="21" fill="#1F293B" stroke="#334155" strokeWidth="1.5" />
          <Path d="M92 44 L92 58 L108 58 L108 44 Z" fill="#1F293B" />
          {[false, true].map((m) => (
            <G key={`sil${m}`} transform={m ? 'translate(200,0) scale(-1,1)' : undefined}>
              <Path d={SILHOUETTE} fill="#1A2232" stroke="#334155" strokeWidth="1.5" strokeLinejoin="round" />
            </G>
          ))}
          {renderHalf(false)}
          {renderHalf(true)}
        </Svg>
        <Text style={{ color: THEME.textMuted, fontSize: 9, fontWeight: '800', letterSpacing: 1, marginTop: 2 }}>
          {sideKey.toUpperCase()}
        </Text>
      </View>
    );
  };

  return (
    <View style={{ marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: THEME.border, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', backgroundColor: THEME.background, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, borderWidth: 1, borderColor: THEME.border }}>
        {renderSide('front')}
        {renderSide('back')}
      </View>
      {chips.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: 8 }}>
          {chips.map((m) => (
            <View key={m} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(34,197,94,0.12)', borderWidth: 1, borderColor: 'rgba(34,197,94,0.4)', borderRadius: 999, paddingVertical: 3, paddingHorizontal: 9, margin: 3 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#22C55E', marginRight: 5 }} />
              <Text style={{ color: '#4ADE80', fontSize: 10, fontWeight: '800' }}>{m}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}


// ---------- achievements window ----------
function AchievementsModal({ visible, onClose, achievements }) {
  const [cat, setCat] = useState('All');
  const [status, setStatus] = useState('All');
  const cats = ['All', ...Array.from(new Set(achievements.map((a) => a.cat)))];
  const done = achievements.filter((a) => a.unlocked).length;
  const list = achievements.filter((a) => (cat === 'All' || a.cat === cat)
    && (status === 'All' || (status === 'Unlocked' ? a.unlocked : !a.unlocked)));
  const chip = (label, on, onPress) => (
    <TouchableOpacity key={label} onPress={onPress} style={[s.filterChip, on && s.filterChipOn]} activeOpacity={0.8}>
      <Text style={[s.filterChipText, on && { color: THEME.text }]}>{label}</Text>
    </TouchableOpacity>
  );
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={s.overlay}>
        <View style={[s.sheet, s.sheetTall]}>
          <View style={s.sheetHead}>
            <View>
              <Text style={s.sheetTitle}>Achievements</Text>
              <Text style={s.muted}>{done} of {achievements.length} unlocked</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ padding: 6 }}><Ionicons name="close" size={24} color={THEME.text} /></TouchableOpacity>
          </View>
          <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
            <View style={s.xpTrack}><View style={[s.xpFill, { width: `${(done / achievements.length) * 100}%` }]} /></View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12, flexGrow: 0 }}>
              {cats.map((c) => chip(c, cat === c, () => setCat(c)))}
            </ScrollView>
            <View style={{ flexDirection: 'row', marginTop: 8 }}>
              {['All', 'Unlocked', 'Locked'].map((c) => chip(c, status === c, () => setStatus(c)))}
            </View>
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingTop: 10 }} showsVerticalScrollIndicator={false}>
            {list.length === 0 ? <Text style={[s.muted, { textAlign: 'center', marginTop: 24 }]}>Nothing here yet. Keep lifting!</Text> : null}
            {list.map((a) => {
              const pct = Math.min(1, a.value / a.target);
              return (
                <View key={a.id} style={[s.achRow, a.unlocked && s.achRowOn]}>
                  <View style={[s.achIcon, a.unlocked && { backgroundColor: THEME.accentMuted, borderColor: THEME.accent }]}>
                    <Ionicons name={a.icon} size={22} color={a.unlocked ? THEME.accent : THEME.textMuted} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={s.between}>
                      <Text style={[s.achRowTitle, !a.unlocked && { color: THEME.textMuted }]} numberOfLines={1}>{a.title}</Text>
                      <View style={s.row}>
                        <View style={[s.achTierPill, { borderColor: a.tierInfo.color, backgroundColor: withAlpha(a.tierInfo.color, 0.14) }]}>
                          <Coin size={11} />
                          <Text style={[s.achTierText, { color: a.tierInfo.color }]}>+{a.coins}</Text>
                        </View>
                        {a.unlocked
                          ? <Ionicons name="checkmark-circle" size={18} color={THEME.success} style={{ marginLeft: 6 }} />
                          : <Text style={[s.achRowCount, { marginLeft: 6 }]}>{fmtNum(Math.min(a.value, a.target))}/{fmtNum(a.target)}</Text>}
                      </View>
                    </View>
                    <Text style={s.muted}>{a.tierInfo.label} · {a.desc}</Text>
                    {!a.unlocked ? <View style={s.barTrack}><View style={[s.barFill, { width: `${pct * 100}%`, backgroundColor: THEME.accent }]} /></View> : null}
                  </View>
                </View>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ---------- wardrobe / shop ----------
function WardrobeModal({ visible, onClose, cat, onCatChange, balance }) {
  const [slot, setSlot] = useState('skin');
  const [selId, setSelId] = useState(null);
  const items = CATALOG.filter((it) => it.slot === slot);
  const sel = items.find((it) => it.id === selId) || items.find((it) => it.id === cat.equipped[slot]) || items[0];
  const preview = { ...cat.equipped, [slot]: sel ? sel.id : cat.equipped[slot] };
  const owned = sel ? isOwned(cat, sel) : false;
  const equippedNow = sel ? cat.equipped[slot] === sel.id : false;
  const rar = sel ? RARITY[sel.rarity] : RARITY.common;
  const canBuy = sel && balance >= sel.price;
  const required = slot === 'skin' || slot === 'bg';

  const act = () => {
    if (!sel) return;
    if (!owned) {
      if (!canBuy) return;
      onCatChange({ ...cat, owned: [...cat.owned, keyOf(slot, sel.id)], equipped: { ...cat.equipped, [slot]: sel.id } });
    } else if (equippedNow) {
      if (required) return;
      const eq = { ...cat.equipped }; delete eq[slot];
      onCatChange({ ...cat, equipped: eq });
    } else {
      onCatChange({ ...cat, equipped: { ...cat.equipped, [slot]: sel.id } });
    }
  };
  const label = !owned ? (canBuy ? `Buy for ${sel ? sel.price : 0}` : `Need ${sel ? sel.price - balance : 0} more coins`)
    : equippedNow ? (required ? 'Equipped' : 'Take off') : 'Equip';
  const disabled = (!owned && !canBuy) || (equippedNow && required);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={s.overlay}>
        <View style={[s.sheet, s.sheetTall]}>
          <View style={s.sheetHead}>
            <Text style={s.sheetTitle}>Wardrobe</Text>
            <View style={s.row}>
              <View style={s.coinChip}><Coin size={16} /><Text style={s.coinChipText}>{balance}</Text></View>
              <TouchableOpacity onPress={onClose} style={{ padding: 6, marginLeft: 6 }}><Ionicons name="close" size={24} color={THEME.text} /></TouchableOpacity>
            </View>
          </View>

          <View style={s.shopPreview}>
            <CatThumb size={150} equipped={preview} radius={18} />
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, paddingLeft: 12 }} contentContainerStyle={{ paddingRight: 12 }}>
            {SLOTS.map((sl) => (
              <TouchableOpacity key={sl.id} onPress={() => { setSlot(sl.id); setSelId(null); }} activeOpacity={0.8}
                style={[s.filterChip, slot === sl.id && s.filterChipOn]}>
                <Ionicons name={sl.icon} size={13} color={slot === sl.id ? THEME.text : THEME.textMuted} />
                <Text style={[s.filterChipText, { marginLeft: 5 }, slot === sl.id && { color: THEME.text }]}>{sl.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={s.shopGrid} showsVerticalScrollIndicator={false}>
            {items.map((it) => {
              const isOwn = isOwned(cat, it);
              const on = cat.equipped[slot] === it.id;
              const picked = sel && sel.id === it.id;
              const r = RARITY[it.rarity];
              return (
                <View key={it.id} style={s.shopCellWrap}>
                  <TouchableOpacity activeOpacity={0.85} onPress={() => setSelId(it.id)}
                    style={[s.shopCell, picked && { borderColor: THEME.accent }]}>
                    <CatThumb size={86} equipped={{ ...cat.equipped, [slot]: it.id }} radius={12} />
                    <Text style={s.shopName} numberOfLines={1}>{it.name}</Text>
                    <View style={[s.row, { marginTop: 3 }]}>
                      {on ? <Text style={s.shopOn}>EQUIPPED</Text>
                        : isOwn ? <Text style={s.shopOwned}>OWNED</Text>
                          : <><Coin size={12} /><Text style={s.shopPrice}>{it.price}</Text></>}
                    </View>
                    <View style={[s.rarityBar, { backgroundColor: r.color }]} />
                  </TouchableOpacity>
                </View>
              );
            })}
          </ScrollView>

          {sel ? (
            <View style={s.shopBar}>
              <View style={{ flex: 1, marginRight: 10 }}>
                <Text style={s.cardTitle} numberOfLines={1}>{sel.name}</Text>
                <Text style={{ color: rar.color, fontSize: 11, fontWeight: '800', letterSpacing: 0.6 }}>{rar.label.toUpperCase()}</Text>
              </View>
              <TouchableOpacity onPress={act} disabled={disabled} activeOpacity={0.85}
                style={[s.buyBtn, disabled && { backgroundColor: THEME.surfaceRaised }, owned && !equippedNow && { backgroundColor: THEME.success }]}>
                <Text style={[s.buyBtnText, disabled && { color: THEME.textMuted }]}>{label}</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

// ---------- profile ----------
const MOOD_REACTIONS = {
  excited: 'Fired up from your training!',
  happy: 'Happy & ready to lift!',
  sleepy: 'Getting sleepy... missing the gym',
  grumpy: 'Grumpy! Waiting for your next session'
};

export function ProfileView({
  profile, onThemeChange, cat, onCatChange,
  extraCoins = 0, monsterState, todayDateStr, onScanMonster,
  onRedeemCode, onOpenRewardPack, autoMood = 'happy', onFeedKat
}) {
  const [themeMsg, setThemeMsg] = useState('');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [moodOverride, setMoodOverride] = useState(null);
  const [feedMsg, setFeedMsg] = useState('');
  const [feedOk, setFeedOk] = useState(true);
  const [showAch, setShowAch] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const [showBinder, setShowBinder] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [codeMsg, setCodeMsg] = useState('');
  if (!profile) return null;
  const catData = cat || defaultCat();
  const activeMood = moodOverride || autoMood || 'happy';
  const mState = monsterState || defaultMonsterState();
  const cosmo = !!mState.cosmoUnlocked;
  const rewardPacks = mState.rewardPacks || 0;
  const monsterOwnedCount = Object.keys(mState.collection || {}).filter((id) => mState.collection[id] > 0).length;
  const monsterHoloCount = Object.keys(mState.holoCollection || {}).filter((id) => mState.holoCollection[id] > 0).length;
  const balance = Math.max(0, totalCoinsEarned(profile.level) + (profile.achievementCoins || 0) + (extraCoins || 0) - coinsSpent(catData) - (mState.packsSpent || 0));
  const canBuyPack = cosmo || balance >= MONSTER_PACK_COST;
  const unlockedList = profile.achievements.filter((a) => a.unlocked);
  const unlocked = unlockedList.length;
  const nextUp = profile.achievements
    .filter((a) => !a.unlocked)
    .sort((a, b) => b.value / b.target - a.value / a.target)
    .slice(0, 2);
  const pick = (key) => { onThemeChange && onThemeChange(key); setThemeMsg(''); };
  const startEdit = () => { setDraft(catData.name); setEditing(true); };
  const saveName = () => {
    const n = draft.trim().slice(0, 16);
    if (onCatChange) onCatChange({ ...catData, name: n });
    setEditing(false);
  };
  const cycleMood = () => {
    const idx = MOODS.indexOf(activeMood);
    setMoodOverride(MOODS[(idx + 1) % MOODS.length]);
  };
  const handleFeed = () => {
    if (!onFeedKat) return;
    const res = onFeedKat();
    if (res?.msg) setFeedMsg(res.msg);
    setFeedOk(!!res?.ok);
    if (res?.ok) setMoodOverride('excited');
  };
  const toNext = profile.nextTier ? profile.nextTier.days - profile.currentStreak : 0;

  return (
    <View>
            {/* Kat */}
            <View style={[s.card, { alignItems: 'center' }]}>
              <View style={[s.between, { width: '100%' }]}>
                <View style={[s.coinChip, { alignSelf: 'flex-start' }]}><Coin size={16} /><Text style={s.coinChipText}>{balance}</Text></View>
                <Text style={s.muted}>+{coinsForLevel(profile.level + 1)} coins at LV {profile.level + 1}</Text>
              </View>
              <View style={{ marginTop: 12 }}>
                <CatView size={196} equipped={catData.equipped} mood={activeMood} onPress={cycleMood} />
              </View>
              {editing ? (
                <View style={[s.row, { marginTop: 12 }]}>
                  <TextInput
                    value={draft}
                    onChangeText={setDraft}
                    autoFocus
                    maxLength={16}
                    placeholder="Name your Kat"
                    placeholderTextColor={THEME.textMuted}
                    onSubmitEditing={saveName}
                    onBlur={saveName}
                    returnKeyType="done"
                    style={s.nameInput}
                  />
                  <TouchableOpacity onPress={saveName} style={s.nameSave}><Ionicons name="checkmark" size={20} color="#FFF" /></TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity onPress={startEdit} activeOpacity={0.8} style={[s.row, { marginTop: 12 }]} accessibilityLabel="Rename your Kat">
                  <Text style={[s.catName, !catData.name && { color: THEME.textMuted }]}>{catData.name || 'Ur Kat ....'}</Text>
                  <Ionicons name="pencil" size={14} color={THEME.textMuted} style={{ marginLeft: 8 }} />
                </TouchableOpacity>
              )}
              <Text style={[s.muted, { marginTop: 4 }]}>{MOOD_REACTIONS[activeMood] || 'Tap your Kat to change its mood'}</Text>
              <View style={{ flexDirection: 'row', marginTop: 14, alignSelf: 'stretch' }}>
                <TouchableOpacity style={s.feedBtn} onPress={handleFeed} activeOpacity={0.85} accessibilityLabel="Feed Kat">
                  <Ionicons name="fish" size={16} color={THEME.accent} />
                  <Text style={[s.btnText, { color: THEME.text, marginLeft: 6 }]}>Feed</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.wardrobeBtn} onPress={() => setShowShop(true)} activeOpacity={0.85}>
                  <Ionicons name="shirt" size={16} color="#FFF" />
                  <Text style={s.btnText}>  Wardrobe & Shop</Text>
                </TouchableOpacity>
              </View>
              {feedMsg ? (
                <Text style={[s.muted, { marginTop: 8, color: feedOk ? THEME.success : THEME.accent, fontWeight: '700', textAlign: 'center' }]}>
                  {feedMsg}
                </Text>
              ) : null}
            </View>

            {/* Monster Collection */}
            <View style={s.card}>
              <View style={s.between}>
                <View>
                  <Text style={s.cardTitle}>Monster Collection</Text>
                  <Text style={s.muted}>{monsterOwnedCount}/{MONSTER_CARDS.length} normal · {monsterHoloCount}/{NON_SECRET_CARDS.length} holo</Text>
                </View>
                <View style={s.achMini}>
                  <Ionicons name="flash" size={18} color="#39E639" />
                </View>
              </View>
              <View style={[s.xpTrack, { marginTop: 10 }]}>
                <View style={[s.xpFill, { width: `${(monsterOwnedCount / MONSTER_CARDS.length) * 100}%`, backgroundColor: '#39E639' }]} />
              </View>
              {rewardPacks > 0 ? (
                <TouchableOpacity
                  style={[s.monsterScanBtn, { marginRight: 0, marginTop: 12, backgroundColor: '#16A34A' }]}
                  onPress={() => onOpenRewardPack && onOpenRewardPack()}
                  activeOpacity={0.85}
                >
                  <Ionicons name="gift" size={16} color="#FFF" />
                  <Text style={[s.btnText, { marginLeft: 6 }]}>Open Session Pack ({rewardPacks})</Text>
                </TouchableOpacity>
              ) : null}
              <View style={{ flexDirection: 'row', marginTop: rewardPacks > 0 ? 8 : 14 }}>
                <TouchableOpacity
                  style={[s.monsterScanBtn, !canBuyPack && { backgroundColor: THEME.surfaceRaised, opacity: 0.65 }]}
                  onPress={() => onScanMonster && onScanMonster(balance)}
                  disabled={!canBuyPack}
                  activeOpacity={0.85}
                >
                  <Ionicons name="flash" size={16} color={canBuyPack ? '#FFF' : THEME.textMuted} />
                  <Text style={[s.btnText, { marginLeft: 6 }, !canBuyPack && { color: THEME.textMuted }]}>
                    {cosmo ? 'Open Pack (∞)' : `Buy Pack (${MONSTER_PACK_COST})`}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={s.monsterColBtn}
                  onPress={() => setShowBinder(true)}
                  activeOpacity={0.85}
                >
                  <Ionicons name="albums" size={16} color={THEME.text} />
                  <Text style={[s.viewAllText, { marginLeft: 6, marginRight: 0 }]}>Collection</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Level */}
            <View style={s.card}>
              <View style={s.hero}>
                <View style={s.levelBadge}>
                  <Text style={s.levelNum}>{profile.level}</Text>
                  <Text style={s.levelWord}>LEVEL</Text>
                </View>
                <Text style={s.heroTitle}>{profile.title.toUpperCase()}</Text>
                <View style={s.xpTrack}><View style={[s.xpFill, { width: `${Math.min(100, (profile.xpInto / profile.xpSpan) * 100)}%` }]} /></View>
                <View style={[s.between, { width: '100%', marginTop: 6 }]}>
                  <Text style={s.muted}>{profile.xpInto} / {profile.xpSpan} XP</Text>
                  <Text style={s.muted}>{profile.xp.toLocaleString()} total XP</Text>
                </View>
              </View>
              <View style={s.statGrid}>
                {[['Workouts', profile.stats.sessions], ['Sets', profile.stats.sets], ['kg lifted', fmtNum(profile.stats.volume)],
                  ['PRs', profile.stats.prs], ['Best streak', `${profile.stats.bestStreak}d`], ['Badges', `${unlocked}/${profile.achievements.length}`]].map(([l, v]) => (
                  <View key={l} style={s.statCell}><Text style={s.statVal}>{v}</Text><Text style={s.muted}>{l}</Text></View>
                ))}
              </View>
              <Text style={[s.muted, { marginTop: 2 }]}>
                Earn XP: 10 per set · 50 per workout · 100 per PR · 1 per 100 kg · 5 per log day
              </Text>
            </View>

            {/* Streak multiplier */}
            <View style={s.card}>
              <View style={s.between}>
                <View>
                  <Text style={s.cardTitle}>Streak Bonus</Text>
                  <Text style={s.muted}>{profile.currentStreak}-day gym streak</Text>
                </View>
                <View style={[s.multBig, profile.multiplier > 1 && { borderColor: '#FF9A3D', backgroundColor: withAlpha('#FF9A3D', 0.12) }]}>
                  <Ionicons name="flame" size={16} color={profile.multiplier > 1 ? '#FF9A3D' : THEME.textMuted} />
                  <Text style={[s.multBigText, profile.multiplier > 1 && { color: '#FF9A3D' }]}>{fmtMult(profile.multiplier)} XP</Text>
                </View>
              </View>
              <View style={s.tierRow}>
                {STREAK_TIERS.map((t) => {
                  const on = profile.currentStreak >= t.days;
                  return (
                    <View key={t.days} style={[s.tierCell, on && { borderColor: '#FF9A3D', backgroundColor: withAlpha('#FF9A3D', 0.12) }]}>
                      <Text style={[s.tierDays, on && { color: THEME.text }]}>{t.days}d</Text>
                      <Text style={[s.tierMult, on && { color: '#FF9A3D' }]}>{fmtMult(t.mult)}</Text>
                    </View>
                  );
                })}
              </View>
              <Text style={[s.muted, { marginTop: 10 }]}>
                {profile.nextTier
                  ? `${toNext} more day${toNext === 1 ? '' : 's'} in a row for ${fmtMult(profile.nextTier.mult)} XP. Miss a day and it resets.`
                  : 'Max streak bonus reached. Legendary.'}
              </Text>
            </View>

            {/* Ranks */}
            <View style={s.card}>
              <View style={s.between}>
                <Text style={s.cardTitle}>Strength Ranks</Text>
                <Text style={s.muted}>{profile.bodyWeight ? `at ${fmtKg(profile.bodyWeight)} kg bodyweight` : ''}</Text>
              </View>
              {profile.ranks.map((r) => {
                const color = r.tierInfo ? r.tierInfo.color : THEME.textMuted;
                return (
                  <View key={r.id} style={s.rankRow}>
                    <View style={s.row}>
                      <View style={[s.rankBadge, { backgroundColor: withAlpha(color.startsWith('#') ? color : '#8E8EA8', 0.18) }]}>
                        <Ionicons name={r.icon} size={20} color={color} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={s.between}>
                          <Text style={s.rankName}>{r.label}</Text>
                          <Text style={{ color, fontWeight: '900', fontSize: 12, letterSpacing: 1 }}>
                            {r.tierInfo ? r.tierInfo.name.toUpperCase() : 'UNRANKED'}
                          </Text>
                        </View>
                        <Text style={s.muted}>
                          {r.best ? `Est. 1RM ${fmtKg(r.best)} kg` : 'Not logged yet'}
                          {r.nextTier && r.nextTarget ? ` · ${r.nextTier.name} at ${fmtKg(r.nextTarget)} kg` : ''}
                        </Text>
                        <View style={s.barTrack}><View style={[s.barFill, { width: `${(r.progress || 0) * 100}%`, backgroundColor: r.nextTier ? r.nextTier.color : color }]} /></View>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>

            {/* Achievements summary */}
            <View style={s.card}>
              <View style={s.between}>
                <Text style={s.cardTitle}>Achievements</Text>
                <Text style={s.muted}>{unlocked}/{profile.achievements.length} unlocked</Text>
              </View>
              <View style={[s.xpTrack, { marginTop: 10 }]}><View style={[s.xpFill, { width: `${(unlocked / profile.achievements.length) * 100}%` }]} /></View>
              <View style={[s.row, { marginTop: 12, flexWrap: 'wrap' }]}>
                {unlockedList.slice(-6).map((a) => (
                  <View key={a.id} style={s.achMini}><Ionicons name={a.icon} size={18} color={THEME.accent} /></View>
                ))}
                {unlocked === 0 ? <Text style={s.muted}>Nothing unlocked yet. Log a workout to start!</Text> : null}
              </View>
              {nextUp.map((a) => (
                <View key={a.id} style={{ marginTop: 12 }}>
                  <View style={s.between}>
                    <Text style={s.rankName}>{a.title}</Text>
                    <Text style={s.achRowCount}>{fmtNum(Math.min(a.value, a.target))}/{fmtNum(a.target)}</Text>
                  </View>
                  <Text style={s.muted}>{a.desc}</Text>
                  <View style={s.barTrack}><View style={[s.barFill, { width: `${Math.min(1, a.value / a.target) * 100}%`, backgroundColor: THEME.accent }]} /></View>
                </View>
              ))}
              <TouchableOpacity style={s.viewAllBtn} onPress={() => setShowAch(true)} activeOpacity={0.85}>
                <Text style={s.viewAllText}>View all achievements</Text>
                <Ionicons name="chevron-forward" size={16} color={THEME.text} />
              </TouchableOpacity>
            </View>

            <View style={s.card}>
              <Text style={s.cardTitle}>Theme</Text>
              <Text style={s.muted}>Accent palette</Text>
              <View style={s.themeRow}>
                {Object.keys(THEMES).map((k) => (
                  <View key={k} style={s.themeBtn}>
                    <TouchableOpacity
                      style={[s.themeBox, getActiveThemeKey() === k && { borderColor: THEMES[k].colors.accent }]}
                      onPress={() => pick(k)}
                    >
                      <View style={[s.themeSwatch, { backgroundColor: THEMES[k].colors.accent }]} />
                      <View style={[s.themeSwatch, { backgroundColor: THEMES[k].colors.accentAlt, marginLeft: -8 }]} />
                      <Text style={{ color: THEME.text, fontWeight: '700', fontSize: 12, marginLeft: 8, flex: 1 }}>{THEMES[k].name}</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
              {themeMsg ? <Text style={[s.muted, { marginTop: 8 }]}>{themeMsg}</Text> : null}
            </View>
            <View style={s.card}>
              <Text style={s.cardTitle}>Enter Code</Text>
              <Text style={s.muted}>Have a secret code? Enter it below</Text>
              <View style={[s.row, { marginTop: 10 }]}>
                <TextInput
                  value={codeInput}
                  onChangeText={(t) => { setCodeInput(t); if (codeMsg) setCodeMsg(''); }}
                  placeholder="Enter code..."
                  placeholderTextColor={THEME.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="done"
                  onSubmitEditing={() => {
                    if (!onRedeemCode) return;
                    const res = onRedeemCode(codeInput);
                    if (res?.msg) setCodeMsg(res.msg);
                    if (res?.ok) setCodeInput('');
                  }}
                  style={[s.nameInput, { flex: 1, minWidth: 0, textAlign: 'left', fontSize: 14 }]}
                />
                <TouchableOpacity
                  onPress={() => {
                    if (!onRedeemCode) return;
                    const res = onRedeemCode(codeInput);
                    if (res?.msg) setCodeMsg(res.msg);
                    if (res?.ok) setCodeInput('');
                  }}
                  style={[s.buyBtn, { marginLeft: 8, paddingVertical: 10, paddingHorizontal: 16 }]}
                  activeOpacity={0.85}
                >
                  <Text style={s.buyBtnText}>Redeem</Text>
                </TouchableOpacity>
              </View>
              {codeMsg ? <Text style={[s.muted, { marginTop: 8, color: THEME.accent }]}>{codeMsg}</Text> : null}
            </View>
      <AchievementsModal visible={showAch} onClose={() => setShowAch(false)} achievements={profile.achievements} />
      <WardrobeModal visible={showShop} onClose={() => setShowShop(false)} cat={catData} onCatChange={(c) => onCatChange && onCatChange(c)} balance={balance} />
      <MonsterBinderModal visible={showBinder} onClose={() => setShowBinder(false)} monsterState={mState} />
    </View>
  );
}

export function ProfileModal(props) {
  const { visible, onClose } = props;
  if (!props.profile) return null;
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={s.overlay}>
        <View style={s.sheet}>
          <View style={s.sheetHead}>
            <Text style={s.sheetTitle}>Profile</Text>
            <TouchableOpacity onPress={onClose} style={{ padding: 6 }}><Ionicons name="close" size={24} color={THEME.text} /></TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 12 }} showsVerticalScrollIndicator={false}>
            <ProfileView {...props} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ---------- share card ----------
export function buildSessionSummary(session, dateStr, prCount) {
  const exercises = (session.exercises || []).map((ex) => {
    const ps = performedSets(ex.sets);
    let top = null;
    ps.forEach((st) => {
      const w = parseFloat(st.weight) || 0; const r = parseInt(st.reps, 10) || 0;
      if (!top || w > top.w || (w === top.w && r > top.r)) top = { w, r };
    });
    return { name: ex.name, sets: ps.length, top };
  }).filter((e) => e.sets > 0);
  let volume = 0; let sets = 0;
  (session.exercises || []).forEach((ex) => performedSets(ex.sets).forEach((st) => {
    sets += 1; volume += (parseFloat(st.weight) || 0) * (parseInt(st.reps, 10) || 0);
  }));
  const secs = session.durationSeconds || 0;
  const duration = secs >= 3600 ? `${Math.floor(secs / 3600)}h ${Math.floor((secs % 3600) / 60)}m` : secs >= 60 ? `${Math.floor(secs / 60)} min` : '--';
  return { title: session.routineName || 'Workout', dateStr, exercises, volume, sets, duration, prCount };
}

const shareText = (d, extra) =>
  `${d.title} · ${d.dateStr}\n${d.sets} sets · ${fmtNum(d.volume)} kg · ${d.duration}${d.prCount ? ` · ${d.prCount} PR${d.prCount > 1 ? 's' : ''}` : ''}\n` +
  d.exercises.slice(0, 6).map((e) => `• ${e.name}: ${e.top ? `${fmtKg(e.top.w)}kg × ${e.top.r}` : `${e.sets} sets`}`).join('\n') +
  `\n${extra}\nTracked with KatTracker`;

// Draw the card on a canvas (web) and share / download it as a PNG
const exportCardImage = async (d, xpLine, levelLine) => {
  const W = 1080; const exRows = Math.min(d.exercises.length, 6);
  const H = 760 + exRows * 70 + 160;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#0B0B14'); grad.addColorStop(1, THEME.bannerBg || '#1a1033');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  g.strokeStyle = THEME.accent; g.lineWidth = 6; g.strokeRect(30, 30, W - 60, H - 60);
  const font = (w, sz) => { g.font = `${w} ${sz}px -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`; };
  g.fillStyle = THEME.accent; font(900, 38); g.fillText('K A T T R A C K E R', 80, 120);
  g.fillStyle = '#FFF'; font(900, 96); g.fillText(d.title.slice(0, 18), 80, 240);
  g.fillStyle = THEME.textMuted; font(500, 36); g.fillText(d.dateStr, 80, 295);
  const stats = [[`${d.sets}`, 'SETS'], [fmtNum(d.volume), 'KG LIFTED'], [d.duration, 'TIME'], [`${d.prCount || 0}`, 'PRs']];
  stats.forEach(([v, l], i) => {
    const x = 80 + i * 240;
    g.fillStyle = '#FFF'; font(900, 64); g.fillText(v, x, 430);
    g.fillStyle = THEME.textMuted; font(700, 26); g.fillText(l, x, 475);
  });
  g.setLineDash([14, 12]); g.strokeStyle = THEME.border; g.lineWidth = 3;
  g.beginPath(); g.moveTo(80, 530); g.lineTo(W - 80, 530); g.stroke(); g.setLineDash([]);
  d.exercises.slice(0, 6).forEach((e, i) => {
    const y = 610 + i * 70;
    g.fillStyle = '#E5E5F0'; font(600, 38); g.fillText(e.name.slice(0, 28), 80, y);
    g.fillStyle = THEME.accentAlt; font(800, 38); g.textAlign = 'right';
    g.fillText(e.top ? `${fmtKg(e.top.w)} kg × ${e.top.r}` : `${e.sets} sets`, W - 80, y); g.textAlign = 'left';
  });
  const by = 610 + exRows * 70 + 40;
  g.fillStyle = THEME.accent; font(900, 48); g.fillText(xpLine, 80, by + 30);
  g.fillStyle = THEME.textMuted; font(600, 34); g.fillText(levelLine, 80, by + 85);
  const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
  const file = new File([blob], 'kattracker-workout.png', { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], text: 'Tracked with KatTracker' }); return; } catch (e) { /* cancelled */ }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'kattracker-workout.png'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};

export function WorkoutCompleteModal({ data, onClose, onOpenRewardPack }) {
  const [busy, setBusy] = useState(false);
  if (!data) return null;
  const { summary, xpGained, leveledUp, level, title, multiplier, coinsGained, rewardPack } = data;
  const xpLine = `+${xpGained} XP${multiplier > 1 ? ` (x${multiplier} streak)` : ''}`;
  const levelLine = leveledUp ? `LEVEL UP! Now level ${level} · ${title}` : `Level ${level} · ${title}`;
  const doShare = async () => {
    setBusy(true);
    try {
      if (Platform.OS === 'web') await exportCardImage(summary, xpLine, levelLine);
      else await Share.share({ message: shareText(summary, `${xpLine} · ${levelLine}`) });
    } catch (e) { /* ignore */ }
    setBusy(false);
  };
  return (
    <Modal visible animationType="fade" transparent onRequestClose={onClose}>
      <View style={s.overlay}>
        <ScrollView contentContainerStyle={{ justifyContent: 'center', flexGrow: 1 }}>
          <View style={s.shareCard}>
            <Text style={s.shareBrand}>KATTRACKER</Text>
            <Text style={s.shareTitle}>{summary.title}</Text>
            <Text style={s.shareDate}>{summary.dateStr}</Text>
            <View style={s.shareDivider} />
            <View style={s.shareStatRow}>
              {[[summary.sets, 'SETS'], [fmtNum(summary.volume), 'KG'], [summary.duration, 'TIME'], [summary.prCount || 0, 'PRs']].map(([v, l]) => (
                <View key={l} style={s.shareStat}><Text style={s.shareStatVal}>{v}</Text><Text style={s.label}>{l}</Text></View>
              ))}
            </View>
            <View style={s.shareDivider} />
            {summary.exercises.slice(0, 6).map((e) => (
              <View key={e.name} style={s.shareExRow}>
                <Text style={s.shareExName} numberOfLines={1}>{e.name}</Text>
                <Text style={s.shareExVal}>{e.top ? `${fmtKg(e.top.w)} kg × ${e.top.r}` : `${e.sets} sets`}</Text>
              </View>
            ))}
            <View style={s.shareDivider} />
            <Text style={{ color: THEME.accent, fontSize: 26, fontWeight: '900' }}>{xpLine}</Text>
            <Text style={{ color: leveledUp ? THEME.success : THEME.textMuted, fontWeight: '800', marginTop: 4 }}>{levelLine}</Text>
            {coinsGained > 0 ? (
              <View style={[s.row, { marginTop: 8 }]}>
                <Coin size={16} />
                <Text style={{ color: '#FBBF24', fontWeight: '900', marginLeft: 6, ...TABULAR_NUMS }}>+{coinsGained} coins for your Kat</Text>
              </View>
            ) : null}
            {rewardPack ? (
              <View style={[s.row, { marginTop: 8 }]}>
                <Ionicons name="gift" size={16} color="#4ADE80" />
                <Text style={{ color: '#4ADE80', fontWeight: '900', marginLeft: 6 }}>+1 Monster Pack rewarded!</Text>
              </View>
            ) : null}
          </View>
          {rewardPack && onOpenRewardPack ? (
            <TouchableOpacity style={[s.btn, { flex: 0, backgroundColor: '#16A34A', marginTop: 14, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }]} onPress={onOpenRewardPack}>
              <Ionicons name="gift" size={18} color="#FFF" />
              <Text style={[s.btnText, { marginLeft: 8 }]}>Open Monster Pack</Text>
            </TouchableOpacity>
          ) : null}
          <View style={{ flexDirection: 'row', marginTop: 10 }}>
            <TouchableOpacity style={[s.btn, { backgroundColor: THEME.surfaceLight, marginRight: 10 }]} onPress={onClose}>
              <Text style={s.btnText}>Done</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.btn, { backgroundColor: THEME.accent }]} onPress={doShare} disabled={busy}>
              <Text style={s.btnText}>{busy ? '...' : Platform.OS === 'web' ? 'Save / Share Image' : 'Share'}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}
