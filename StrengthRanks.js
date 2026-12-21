import React, { useMemo, useState } from 'react';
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
import Svg, { Defs, LinearGradient, Path, Polygon, Stop } from 'react-native-svg';
import { FONT_DISPLAY, TABULAR_NUMS, THEME, withAlpha } from './theme';

export const RANK_TIERS = [
  {
    tier: 0,
    key: 'bronze',
    name: 'Bronze',
    short: 'BRONZE',
    color: '#E08B4F',
    shieldTop: '#D98245',
    shieldBottom: '#6B3410',
    rim: '#F5B07E',
    glow: 'rgba(224, 139, 79, 0.20)',
  },
  {
    tier: 1,
    key: 'silver',
    name: 'Silver',
    short: 'SILVER',
    color: '#CBD5E1',
    shieldTop: '#E2E8F0',
    shieldBottom: '#5B677A',
    rim: '#F8FAFC',
    glow: 'rgba(203, 213, 225, 0.20)',
  },
  {
    tier: 2,
    key: 'gold',
    name: 'Gold',
    short: 'GOLD',
    color: '#FACC15',
    shieldTop: '#FDE047',
    shieldBottom: '#926008',
    rim: '#FEF08A',
    glow: 'rgba(250, 204, 21, 0.24)',
  },
  {
    tier: 3,
    key: 'platinum',
    name: 'Platinum',
    short: 'PLAT',
    color: '#2DD4BF',
    shieldTop: '#5EEAD4',
    shieldBottom: '#0F5C54',
    rim: '#CCFBF1',
    glow: 'rgba(45, 212, 191, 0.26)',
  },
  {
    tier: 4,
    key: 'diamond',
    name: 'Diamond',
    short: 'DIAMOND',
    color: '#60A5FA',
    shieldTop: '#93C5FD',
    shieldBottom: '#1D4ED8',
    rim: '#DBEAFE',
    glow: 'rgba(96, 165, 250, 0.30)',
  },
  {
    tier: 5,
    key: 'mythic',
    name: 'Mythic',
    short: 'MYTHIC',
    color: '#E879F9',
    shieldTop: '#F0ABFC',
    shieldBottom: '#7E22CE',
    rim: '#FAE8FF',
    glow: 'rgba(232, 121, 249, 0.34)',
  },
];

export const UNRANKED_TIER = {
  tier: -1,
  key: 'unranked',
  name: 'Unranked',
  short: 'UNRANKED',
  color: '#64748B',
  shieldTop: '#475569',
  shieldBottom: '#1E293B',
  rim: '#94A3B8',
  glow: 'rgba(100, 116, 139, 0.14)',
};

export const getTierMeta = (tier) =>
  tier >= 0 && tier < RANK_TIERS.length ? RANK_TIERS[tier] : UNRANKED_TIER;

export const normalizeRankKey = (name = '') =>
  String(name).toLowerCase().replace(/[^a-z0-9]/g, '');

export const fmtRankKg = (n) => {
  const val = Math.round((Number(n) || 0) * 10) / 10;
  return Number.isInteger(val) ? `${val}` : `${val.toFixed(1)}`;
};

// Exercise-specific weight thresholds (kg) for [Bronze, Silver, Gold, Platinum, Diamond, Mythic]
const RAW_EXERCISE_THRESHOLDS = {
  // --- CHEST ---
  'Flat Bench Press (Barbell)': [40, 60, 85, 110, 140, 175],
  'Bench Press': [40, 60, 85, 110, 140, 175],
  'Barbell Bench Press': [40, 60, 85, 110, 140, 175],
  'Floor Press (Barbell)': [35, 55, 80, 105, 132.5, 165],
  'Close Grip Bench': [35, 55, 75, 97.5, 125, 155],
  'Close Grip Bench Press': [35, 55, 75, 97.5, 125, 155],
  'Incline Barbell Press': [35, 55, 75, 100, 125, 155],
  'Incline Bench Press': [35, 55, 75, 100, 125, 155],
  'Incline Press': [35, 55, 75, 100, 125, 155],
  'Incline Smith': [35, 55, 75, 100, 125, 155],
  'Smith Machine Bench Press': [35, 55, 80, 105, 132.5, 165],
  'Smith Machine Incline Press': [32.5, 50, 72.5, 95, 120, 150],
  'Decline Barbell Press': [45, 65, 90, 115, 145, 180],
  'Incline Dumbbell Press': [14, 20, 28, 36, 45, 55],
  'Dumbbell Bench Press': [16, 24, 32, 42, 52, 62],
  'Decline Dumbbell Press': [14, 22, 30, 40, 50, 60],
  'Machine Chest Press': [35, 55, 77.5, 102.5, 130, 160],
  'Chest Press (Machine)': [35, 55, 77.5, 102.5, 130, 160],
  'Chest Press': [35, 55, 77.5, 102.5, 130, 160],
  'Iso-Lateral Chest Press': [30, 47.5, 67.5, 90, 115, 142.5],
  'Chest Press (Plate Loaded)': [35, 55, 77.5, 102.5, 130, 160],
  'Dumbbell Chest Flys': [8, 12, 16, 22, 28, 36],
  'Incline Dumbbell Flys': [7, 11, 15, 20, 26, 34],
  'Cable Crossover Flys': [7.5, 12.5, 17.5, 25, 32.5, 42.5],
  'Pec Deck Flys': [20, 35, 50, 67.5, 85, 105],
  'Dips (Chest Focus)': [5, 15, 27.5, 42.5, 57.5, 75],
  'Dips (Triceps Focus)': [5, 15, 27.5, 42.5, 57.5, 75],
  'Dips': [5, 15, 27.5, 42.5, 57.5, 75],
  'Push-ups (Standard / Deficit)': [5, 12.5, 22.5, 35, 47.5, 65],

  // --- BACK ---
  'Conventional Deadlift': [60, 100, 140, 180, 220, 260],
  'Deadlift': [60, 100, 140, 180, 220, 260],
  'Sumo Deadlift': [60, 100, 140, 180, 220, 260],
  'Trap Bar Deadlift': [65, 105, 145, 185, 230, 275],
  'Rack Pulls': [80, 120, 160, 200, 250, 300],
  'Barbell Rows': [40, 60, 80, 100, 125, 150],
  'Barbell Row': [40, 60, 80, 100, 125, 150],
  'Pendlay Row': [40, 60, 80, 100, 125, 150],
  'Chest Supported Row': [30, 47.5, 67.5, 90, 112.5, 137.5],
  'Iso-Lateral Row': [30, 47.5, 67.5, 90, 112.5, 137.5],
  'T-Bar Rows': [35, 55, 75, 100, 125, 155],
  'One-Arm Dumbbell Rows': [16, 24, 34, 44, 56, 70],
  'Meadows Row': [15, 25, 35, 47.5, 60, 75],
  'Lat Pulldown (Wide Grip)': [35, 52.5, 70, 90, 112.5, 135],
  'Lat Pulldown (Close Grip)': [35, 52.5, 70, 90, 112.5, 135],
  'Lat Pulldown (Underhand)': [35, 52.5, 70, 90, 112.5, 135],
  'Lat Pulldown': [35, 52.5, 70, 90, 112.5, 135],
  'Single Arm Lat Pulldown': [17.5, 25, 35, 45, 55, 67.5],
  'Lat Pullovers': [20, 30, 42.5, 57.5, 72.5, 90],
  'Cable Pullover': [17.5, 27.5, 37.5, 50, 62.5, 77.5],
  'Seated Cable Rows (Close Grip)': [35, 52.5, 72.5, 92.5, 115, 140],
  'Seated Row (Wide Grip)': [35, 52.5, 72.5, 92.5, 115, 140],
  'Seated Machine Row Close Grip': [35, 52.5, 72.5, 92.5, 115, 140],
  'Seated Machine Row (close Grip)': [35, 52.5, 72.5, 92.5, 115, 140],
  'Seated Machine Rows (Close Grip)': [35, 52.5, 72.5, 92.5, 115, 140],
  'Machine Row Flared elbows': [32.5, 50, 67.5, 87.5, 110, 135],
  'Machine Row Flared elbow': [32.5, 50, 67.5, 87.5, 110, 135],
  'High-to-Low Cable Row': [30, 47.5, 67.5, 87.5, 110, 135],
  'High-to-Low Row': [30, 47.5, 67.5, 87.5, 110, 135],
  'Straight-Arm Cable Pulldowns': [15, 22.5, 32.5, 42.5, 55, 67.5],
  'Pull-ups (Bodyweight / Weighted)': [5, 12.5, 22.5, 35, 47.5, 62.5],
  'Pull-ups': [5, 12.5, 22.5, 35, 47.5, 62.5],
  'Assisted Pull-ups': [5, 15, 25, 35, 45, 60],
  'Hyperextensions (Back Extensions)': [10, 20, 32.5, 45, 60, 77.5],
  'Back Extension (Weighted)': [10, 20, 32.5, 45, 60, 77.5],

  // --- SHOULDERS ---
  'Overhead Press (Barbell)': [25, 40, 55, 72.5, 90, 110],
  'Overhead Press': [25, 40, 55, 72.5, 90, 110],
  'Shoulder Press': [25, 40, 55, 72.5, 90, 110],
  'Smith Machine Overhead Press': [25, 40, 55, 72.5, 90, 110],
  'Machine Shoulder Press': [25, 40, 57.5, 77.5, 97.5, 120],
  'Push Press': [35, 50, 70, 90, 115, 140],
  'Seated Dumbbell Shoulder Press': [12, 18, 26, 34, 42, 52],
  'Arnold Press': [10, 16, 22, 30, 38, 48],
  'Lateral Raises (Dumbbell)': [5, 7.5, 10, 14, 18, 24],
  'Single Arm Dumbbell Lateral Raise': [5, 7.5, 10, 14, 18, 24],
  'Lateral Raise': [5, 7.5, 10, 14, 18, 24],
  'Lateral Raises (Cable)': [5, 7.5, 10, 13.5, 17.5, 22],
  'Single Arm Cable Lateral Raise': [5, 7.5, 10, 13.5, 17.5, 22],
  'Lateral Raises (Machine)': [12.5, 20, 27.5, 37.5, 47.5, 60],
  'Front Raises (Dumbbell / Cable)': [5, 8, 12, 16, 20, 26],
  'Cable Front Raise': [5, 7.5, 11, 15, 19, 24],
  'Rear Delt Flys (Pec Deck)': [15, 25, 37.5, 50, 62.5, 77.5],
  'Reverse Flys': [15, 25, 37.5, 50, 62.5, 77.5],
  'Reverse Cable Flys': [5, 7.5, 10, 14, 18, 22.5],
  'Bent Over Rear Delt Flys': [6, 9, 13, 18, 23, 28],
  'Face Pulls (Rope)': [10, 17.5, 25, 35, 45, 57.5],
  'Dumbbell Shrugs': [20, 30, 42, 55, 70, 90],
  'Barbell Shrugs': [50, 80, 110, 145, 180, 220],
  'Upright Rows (Barbell / Cable)': [17.5, 27.5, 40, 52.5, 67.5, 82.5],

  // --- BICEPS ---
  'Barbell Curls': [17.5, 27.5, 37.5, 50, 62.5, 77.5],
  'EZ Bar Curls': [17.5, 27.5, 37.5, 50, 62.5, 77.5],
  'Chin-ups (Bodyweight / Weighted)': [5, 12.5, 22.5, 35, 47.5, 62.5],
  'Dumbbell Curls': [8, 12, 16, 20, 26, 32],
  'Hammer Curls (Dumbbell)': [9, 13, 18, 24, 30, 38],
  'Bicep Curl': [8, 12, 16, 20, 26, 32],
  'Seated Dumbbell Curls': [8, 12, 16, 20, 26, 32],
  'Incline Dumbbell Curls': [7, 10, 14, 18, 24, 30],
  'Hammer Curls': [9, 13, 18, 24, 30, 38],
  'Concentration Curls': [8, 12, 16, 20, 26, 32],
  'Zottman Curls': [7, 11, 15, 19, 24, 30],
  'UWU Curls': [8, 12, 16, 20, 26, 32],
  'Single arm UWU curl': [6, 10, 15, 20, 25, 32.5],
  'Single arm Cable Curls': [6, 10, 15, 20, 25, 32.5],
  'Bayesian Curls': [6, 10, 15, 20, 25, 32.5],
  'Preacher Curls (Dumbbell)': [8, 12, 16, 21, 26, 32],
  'Single Arm Preacher Curl': [8, 12, 16, 21, 26, 32],
  'Hammer Curls Cable': [12.5, 20, 30, 40, 52.5, 65],
  'Cable Hammer Curls (Rope)': [12.5, 20, 30, 40, 52.5, 65],
  'Cable Curls (Rope / Straight Bar)': [12.5, 20, 30, 40, 52.5, 65],
  'Preacher Curls (EZ Bar)': [15, 25, 35, 45, 57.5, 70],
  'Preacher Curls': [15, 25, 35, 45, 57.5, 70],
  'Precher Curls': [15, 25, 35, 45, 57.5, 70],
  'Spider Curls': [12.5, 20, 30, 40, 50, 62.5],
  'Reverse Easybar Curl': [12.5, 20, 27.5, 37.5, 47.5, 60],
  'Preacher Curls (Machine)': [17.5, 27.5, 37.5, 50, 65, 80],

  // --- TRICEPS ---
  'Skull Crushers (EZ Bar)': [17.5, 27.5, 37.5, 50, 62.5, 77.5],
  'EZ Bar Tricep Extension': [17.5, 27.5, 37.5, 50, 62.5, 77.5],
  'JM-Press': [25, 40, 55, 72.5, 90, 110],
  'Tricep Rope Pushdowns': [15, 25, 35, 47.5, 60, 75],
  'Cable V-Bar Pushdowns': [17.5, 27.5, 40, 55, 70, 87.5],
  'Overhead Cable Tricep Extension': [15, 22.5, 32.5, 45, 57.5, 72.5],
  'Single arm Tricep pushdowns': [6, 10, 15, 20, 26, 32.5],
  'Single arm Tricep pushdown': [6, 10, 15, 20, 26, 32.5],
  'Machine Tricep Pressdown': [25, 42.5, 60, 82.5, 105, 132.5],
  'Machine Dips': [30, 50, 72.5, 97.5, 125, 155],
  'Dip Machine': [30, 50, 72.5, 97.5, 125, 155],
  'Assisted Dips': [5, 15, 25, 35, 45, 60],
  'Overhead Tricep Extension (Dumbbell)': [12, 18, 26, 34, 44, 54],
  'Overhead Tricep Extension': [12, 18, 26, 34, 44, 54],
  'Tricep Dumbbell Kickbacks': [5, 8, 12, 16, 20, 26],
  'Bench Dips': [5, 15, 27.5, 40, 55, 72.5],
  'Diamond Push-ups': [5, 12.5, 22.5, 35, 47.5, 65],
  'Close Grip Push-ups': [5, 12.5, 22.5, 35, 47.5, 65],

  // --- LEGS ---
  'Back Squat (Barbell)': [40, 65, 95, 125, 160, 195],
  'Squat': [40, 65, 95, 125, 160, 195],
  'Smith Machine Squat': [35, 57.5, 82.5, 110, 140, 175],
  'Hack Squat': [35, 60, 87.5, 117.5, 150, 185],
  'Pendulum Squat': [10, 17.5, 27.5, 37.5, 47.5, 60],
  'Belt Squat': [35, 60, 87.5, 117.5, 150, 185],
  'Front Squat': [32.5, 52.5, 75, 100, 127.5, 157.5],
  'Goblet Squat': [12, 18, 26, 34, 44, 54],
  'Leg Press': [55, 90, 130, 175, 225, 280],
  'Single Leg Press': [27.5, 45, 65, 87.5, 112.5, 140],
  'Romanian Deadlift (Barbell / Dumbbell)': [37.5, 60, 85, 115, 145, 180],
  'Romanian Deadlift': [37.5, 60, 85, 115, 145, 180],
  'Stiff-Leg Deadlift': [37.5, 60, 85, 115, 145, 180],
  'Good Morning (Barbell)': [25, 40, 57.5, 77.5, 100, 125],
  'Hip Thrusts (Barbell)': [40, 67.5, 100, 135, 175, 215],
  'Walking Lunges': [8, 14, 20, 28, 36, 46],
  'Bulgarian Split Squats': [8, 14, 20, 28, 36, 46],
  'Step-ups': [7, 12, 18, 25, 32, 40],
  'Leg Extensions (Machine)': [20, 35, 50, 67.5, 87.5, 110],
  'Leg Extentions': [20, 35, 50, 67.5, 87.5, 110],
  'Single Leg Extension': [10, 17.5, 25, 35, 45, 55],
  'Seated Leg Curl': [17.5, 30, 45, 60, 77.5, 97.5],
  'Lying Leg Curl': [15, 27.5, 40, 55, 70, 87.5],
  'Leg Curl': [17.5, 30, 45, 60, 77.5, 97.5],
  'Single Leg Curl': [10, 15, 22.5, 30, 37.5, 47.5],
  'Standing Calf Raises': [30, 52.5, 77.5, 102.5, 130, 160],
  'Seated Calf Raise': [20, 35, 55, 75, 97.5, 120],
  'Donkey Calf Raise': [35, 60, 87.5, 117.5, 150, 185],
  'Calf Press on Leg Press': [45, 75, 110, 150, 190, 235],
  'Calf Raises': [30, 52.5, 77.5, 102.5, 130, 160],
  'Hip Abduction (Machine)': [25, 45, 65, 90, 115, 145],
  'Hip Adduction (Machine)': [30, 52.5, 77.5, 102.5, 130, 160],
  'Glute Kickback (Cable)': [7.5, 12.5, 17.5, 25, 32.5, 42.5],

  // --- CORE ---
  'Plank (Standard / Weighted)': [5, 12.5, 22.5, 35, 47.5, 65],
  'Abdominal Crunches': [15, 25, 37.5, 52.5, 67.5, 85],
  'Ab chrunches': [15, 25, 37.5, 52.5, 67.5, 85],
  'Ab crunches': [15, 25, 37.5, 52.5, 67.5, 85],
  'Cable Crunch': [20, 32.5, 47.5, 65, 82.5, 102.5],
  'Decline Sit-ups': [5, 12.5, 20, 30, 40, 52.5],
  'Hanging Leg Raises': [5, 10, 17.5, 27.5, 37.5, 50],
  'Hanging Knee Raises': [5, 10, 17.5, 27.5, 37.5, 50],
  "Captain's Chair Leg Raise": [5, 10, 17.5, 27.5, 37.5, 50],
  'Russian Twists': [8, 14, 20, 28, 36, 46],
  'Ab Wheel Rollouts': [5, 10, 17.5, 27.5, 37.5, 50],
  'Reverse Crunches': [5, 10, 17.5, 27.5, 37.5, 50],
  'Cable Woodchoppers': [12.5, 20, 30, 42.5, 55, 70],
  'Torso Rotation (Machine)': [25, 40, 57.5, 77.5, 97.5, 120],
  'Pallof Press': [7.5, 12.5, 17.5, 25, 32.5, 42.5],
  'Bicycle Crunches': [5, 10, 17.5, 27.5, 37.5, 50],
  'Bird Dog': [5, 10, 15, 22.5, 30, 40],
  'Dead Bug': [5, 10, 15, 22.5, 30, 40],
};

const EXERCISE_THRESHOLD_MAP = Object.entries(RAW_EXERCISE_THRESHOLDS).reduce(
  (acc, [name, std]) => {
    acc[normalizeRankKey(name)] = std;
    return acc;
  },
  {}
);

// Carefully calibrated per-muscle fallbacks when custom/unlisted exercises are ranked by muscle group
const CATEGORY_FALLBACK_THRESHOLDS = {
  Legs: [25, 42.5, 62.5, 85, 110, 137.5],
  Quads: [25, 42.5, 62.5, 85, 110, 137.5],
  Glutes: [27.5, 45, 67.5, 92.5, 120, 150],
  Hamstrings: [17.5, 30, 45, 62.5, 80, 100],
  Calves: [30, 52.5, 77.5, 102.5, 130, 160],
  Adductors: [30, 52.5, 77.5, 102.5, 130, 160],
  Back: [30, 50, 70, 95, 120, 145],
  Lats: [30, 50, 70, 90, 112.5, 137.5],
  Traps: [22.5, 37.5, 55, 75, 97.5, 122.5],
  Rhomboids: [25, 42.5, 60, 80, 102.5, 125],
  'Lower Back': [35, 60, 85, 115, 145, 180],
  Chest: [27.5, 45, 65, 90, 115, 145],
  'Upper Chest': [25, 40, 60, 80, 102.5, 127.5],
  'Middle Chest': [27.5, 45, 65, 90, 115, 145],
  Shoulders: [10, 17.5, 25, 35, 45, 57.5],
  'Front Delt': [12.5, 20, 30, 42.5, 55, 70],
  'Side Delt': [5, 7.5, 10, 14, 18, 22.5],
  'Rear Delt': [7.5, 12.5, 17.5, 22.5, 30, 37.5],
  Biceps: [10, 15, 22.5, 30, 37.5, 47.5],
  Triceps: [12.5, 20, 27.5, 37.5, 50, 62.5],
  Forearms: [10, 15, 22.5, 30, 37.5, 47.5],
  Core: [7.5, 15, 22.5, 32.5, 45, 60],
};

const DEFAULT_FALLBACK_THRESHOLDS = [20, 35, 50, 70, 90, 115];

// Muscle groups whose default standards are already realistic per-arm/hand (don't halve down to ~2.5 kg)
const ALREADY_SMALL_OR_PER_LIMB_GROUPS = new Set(['Side Delt', 'Rear Delt']);

const roundRankStep = (val) => {
  if (val <= 15) return Math.max(1, Math.round(val * 2) / 2);
  if (val <= 35) return Math.round(val);
  return Math.round(val / 2.5) * 2.5;
};

export const scaleThresholds = (thresholds, factor = 0.5) =>
  thresholds.map((t) => roundRankStep(t * factor));

// Detects unilateral / single-limb exercises in both English & German (single, einarmig, einbeinig, einseitig, etc.)
export const isUnilateralExerciseName = (name = '') =>
  /(single[\s-]*(arm|leg|hand|side)?|one[\s-]*(arm|leg|hand)|1[\s-]*(arm|leg|hand|armig\w*|beinig\w*)|uni[\s-]?lat(eral)?|ein[\s-]?armig\w*|ein[\s-]?beinig\w*|ein[\s-]?seitig\w*|(pro|je)[\s-]*(arm|bein|seite)|(each|per)[\s-]*(arm|leg|side)|\b(s\/a|s\/l)\b)/i.test(
    String(name)
  );

// Exercises that already reflect single-hand / per-limb dumbbell weight
const isInherentlyPerLimbWeight = (name = '') =>
  /(dumbbell|db\b|kurzhantel|concentration|bayesian|kickback|bulgarian|split squat|lunge|ausfallschritt|step[\s-]?up|meadows)/i.test(
    String(name)
  );

const resolveCategoryThresholds = (categories) => {
  const list = Array.isArray(categories)
    ? categories.filter((c) => c && CATEGORY_FALLBACK_THRESHOLDS[c])
    : categories && CATEGORY_FALLBACK_THRESHOLDS[categories]
      ? [categories]
      : [];
  if (list.length === 0) return { thresholds: null, isSmallSingleGroup: false };
  if (list.length === 1) {
    return {
      thresholds: CATEGORY_FALLBACK_THRESHOLDS[list[0]],
      isSmallSingleGroup: ALREADY_SMALL_OR_PER_LIMB_GROUPS.has(list[0]),
    };
  }
  const summed = [0, 0, 0, 0, 0, 0];
  list.forEach((cat) => {
    const arr = CATEGORY_FALLBACK_THRESHOLDS[cat];
    for (let i = 0; i < 6; i += 1) summed[i] += arr[i];
  });
  return {
    thresholds: summed.map((v) => roundRankStep(v / list.length)),
    isSmallSingleGroup: list.every((c) => ALREADY_SMALL_OR_PER_LIMB_GROUPS.has(c)),
  };
};

export function getThresholdsForExercise(name = '', categoryOrList = null, options = {}) {
  const key = normalizeRankKey(name);
  const lower = String(name).toLowerCase();
  const forceUni = !!options?.forceUnilateral;
  const unilateral = forceUni || isUnilateralExerciseName(lower);
  const perLimbDumbbell = isInherentlyPerLimbWeight(lower);

  const primaryCat = Array.isArray(categoryOrList) ? categoryOrList[0] : categoryOrList;
  const isAlreadySmall =
    perLimbDumbbell ||
    ALREADY_SMALL_OR_PER_LIMB_GROUPS.has(primaryCat) ||
    /^(dips|pull-?ups|chin-?ups|push-?ups|plank|glute kickback|face pull|front raise|lateral raise)/i.test(lower);

  if (EXERCISE_THRESHOLD_MAP[key]) {
    const base = EXERCISE_THRESHOLD_MAP[key];
    if (forceUni && !isUnilateralExerciseName(lower) && !isAlreadySmall) {
      return scaleThresholds(base, 0.5);
    }
    return base;
  }

  const applyUniIfNeeded = (base, alreadySingle = false) =>
    unilateral && !alreadySingle ? scaleThresholds(base, 0.5) : base;

  // Keyword heuristics (English + German) for custom / unlisted exercises
  if (/calf|waden/.test(lower)) {
    if (/seated|sitzend/.test(lower)) {
      return applyUniIfNeeded([20, 35, 55, 75, 97.5, 120]);
    }
    if (/donkey|esel/.test(lower)) {
      return applyUniIfNeeded([35, 60, 87.5, 117.5, 150, 185]);
    }
    if (/leg press|beinpresse|sled/.test(lower)) {
      return applyUniIfNeeded([45, 75, 110, 150, 190, 235]);
    }
    if (perLimbDumbbell) return [14, 22, 32, 42, 54, 68];
    return applyUniIfNeeded([30, 52.5, 77.5, 102.5, 130, 160]);
  }
  if (/leg press|beinpresse/.test(lower)) {
    return applyUniIfNeeded([55, 90, 130, 175, 225, 280]);
  }
  if (/deadlift|rdl|kreuzheben/.test(lower)) {
    if (/romanian|rdl|stiff|gestreckt/.test(lower)) {
      if (perLimbDumbbell) return [14, 22, 30, 40, 50, 62];
      return applyUniIfNeeded([37.5, 60, 85, 115, 145, 180]);
    }
    if (perLimbDumbbell) return [16, 25, 35, 45, 57.5, 70];
    return applyUniIfNeeded([60, 100, 140, 180, 220, 260]);
  }
  if (/lunge|ausfallschritt|step[\s-]?up/.test(lower)) {
    return [8, 14, 20, 28, 36, 46];
  }
  if (/pistol|skater|shrimp/.test(lower)) {
    return [5, 10, 16, 22.5, 30, 40];
  }
  if (/pendulum/.test(lower)) {
    return applyUniIfNeeded([10, 17.5, 27.5, 37.5, 47.5, 60]);
  }
  if (/hack[\s-]?squat|hacksquat|belt[\s-]?squat/.test(lower)) {
    return applyUniIfNeeded([35, 60, 87.5, 117.5, 150, 185]);
  }
  if (/squat|kniebeuge/.test(lower)) {
    if (/split|bulgarian/.test(lower)) {
      return [8, 14, 20, 28, 36, 46];
    }
    if (/goblet/.test(lower)) {
      return [12, 18, 26, 34, 44, 54];
    }
    if (/front/.test(lower)) {
      return applyUniIfNeeded([32.5, 52.5, 75, 100, 127.5, 157.5]);
    }
    if (/smith/.test(lower)) {
      return applyUniIfNeeded([35, 57.5, 82.5, 110, 140, 175]);
    }
    return applyUniIfNeeded([40, 65, 95, 125, 160, 195]);
  }
  if (/leg extension|beinstrecker/.test(lower)) {
    return applyUniIfNeeded([20, 35, 50, 67.5, 87.5, 110]);
  }
  if (/leg curl|beinbeuger/.test(lower)) {
    if (/lying|liegend/.test(lower)) {
      return applyUniIfNeeded([15, 27.5, 40, 55, 70, 87.5]);
    }
    return applyUniIfNeeded([17.5, 30, 45, 60, 77.5, 97.5]);
  }
  if (/adduction|addukt/.test(lower)) {
    return applyUniIfNeeded([30, 52.5, 77.5, 102.5, 130, 160]);
  }
  if (/abduction|abdukt/.test(lower)) {
    return applyUniIfNeeded([25, 45, 65, 90, 115, 145]);
  }
  if (/hip thrust|glute bridge/.test(lower)) {
    return applyUniIfNeeded([40, 67.5, 100, 135, 175, 215]);
  }
  if (/glute kickback/.test(lower)) {
    return [7.5, 12.5, 17.5, 25, 32.5, 42.5];
  }
  if (/lateral raise|side raise|side lateral|seitheben/.test(lower)) {
    if (/machine|maschine/.test(lower) && !unilateral) {
      return [12.5, 20, 27.5, 37.5, 47.5, 60];
    }
    // Dumbbell & cable lateral raises are already single-hand resistance (~5–24 kg)
    return [5, 7.5, 10, 14, 18, 23];
  }
  if (/rear delt|reverse fly|reverse butterfly|face pull/.test(lower)) {
    if (/cable|kabel|dumbbell|db\b|kurzhantel/.test(lower) || unilateral) {
      return [5, 7.5, 10, 14, 18, 23];
    }
    return [15, 25, 37.5, 50, 62.5, 77.5];
  }
  if (/front raise|frontheben/.test(lower)) {
    return [5, 8, 12, 16, 20, 26];
  }
  if (/bench|chest press|bankdrücken|bankdruecken|brustpresse|brustdrücken|brustdruecken/.test(lower)) {
    if (perLimbDumbbell) return [14, 22, 30, 38, 48, 58];
    return applyUniIfNeeded([35, 55, 77.5, 102.5, 130, 160]);
  }
  if (/overhead press|shoulder press|military press|arnold|schulterdrücken|schulterdruecken|schulterpresse/.test(lower)) {
    if (perLimbDumbbell) return [12, 18, 26, 34, 42, 52];
    return applyUniIfNeeded([25, 40, 55, 72.5, 90, 110]);
  }
  if (/pulldown|latzug|latzieh|row|rudern/.test(lower)) {
    if (perLimbDumbbell) return [16, 24, 34, 44, 56, 70];
    return applyUniIfNeeded([35, 52.5, 70, 90, 112.5, 137.5]);
  }
  if (/hyperextension|back extension|rückenstrecker|rueckenstrecker/.test(lower)) {
    return [10, 20, 32.5, 45, 60, 77.5];
  }
  if (/curl/.test(lower)) {
    if (/barbell|langhantel|ez|sz|preacher|scott|cable|kabel/.test(lower)) {
      return applyUniIfNeeded([15, 25, 35, 45, 57.5, 70]);
    }
    return [8, 12, 16, 20, 26, 32];
  }
  if (/pushdown|pressdown|skull|tricep|trizeps/.test(lower)) {
    if (perLimbDumbbell) return [10, 16, 22, 30, 38, 48];
    return applyUniIfNeeded([15, 25, 35, 47.5, 60, 75]);
  }
  if (/fly|pec deck|butterfly/.test(lower)) {
    if (perLimbDumbbell) return [8, 12, 16, 22, 28, 36];
    return applyUniIfNeeded([15, 25, 37.5, 50, 65, 80]);
  }
  if (/shrug|nacken/.test(lower)) {
    if (perLimbDumbbell) return [20, 30, 42, 55, 70, 90];
    return applyUniIfNeeded([45, 70, 100, 135, 170, 210]);
  }
  if (/dip|pull.?up|chin.?up|klimmzug/.test(lower)) {
    return [5, 12.5, 22.5, 35, 47.5, 62.5];
  }
  if (/crunch|plank|sit.?up|bauch/.test(lower)) {
    return [7.5, 15, 22.5, 32.5, 45, 60];
  }

  // Muscle-group fallback (supports single category or array of muscle categories)
  const { thresholds: catThresholds, isSmallSingleGroup } = resolveCategoryThresholds(categoryOrList);
  if (catThresholds) {
    return applyUniIfNeeded(catThresholds, perLimbDumbbell || isSmallSingleGroup);
  }
  return applyUniIfNeeded(DEFAULT_FALLBACK_THRESHOLDS, perLimbDumbbell);
}

const sessionsOf = (history, dateStr) => {
  const e = history?.[dateStr];
  if (!e) return [];
  return Array.isArray(e) ? e : [e];
};

const performedWeightedSets = (sets) =>
  (sets || []).filter((s) => !s?.warmup && (parseFloat(String(s.weight ?? 0).replace(',', '.')) || 0) > 0);

/**
 * Computes Liftoff-style ranked exercise list from workout history & saved PRs.
 * Ranked by best logged weight (in kg), sorted highest rank -> lowest rank,
 * then by progress % within the same tier.
 */
export function computeExerciseRanks(
  history,
  prs = [],
  customExerciseMuscles = {},
  resolveCategoryFn = null
) {
  const byKey = {}; // normalizedKey -> { key, name, bestWeight, bestReps, bestDate, category, categories, isUnilateral }

  const upsert = (rawName, weight, reps, dateStr, exIsUnilateral = false) => {
    const cleanName = String(rawName || '').trim();
    if (!cleanName || !(weight > 0)) return;
    const key = normalizeRankKey(cleanName);
    if (!key) return;

    const existing = byKey[key];
    if (!existing) {
      let categories = [];
      if (resolveCategoryFn) {
        const res = resolveCategoryFn(cleanName, customExerciseMuscles);
        categories = Array.isArray(res) ? res.filter(Boolean) : (res ? [res] : []);
      } else if (customExerciseMuscles && customExerciseMuscles[key]) {
        const cm = customExerciseMuscles[key];
        categories = Array.isArray(cm) ? cm.filter(Boolean) : [cm];
      }
      byKey[key] = {
        key,
        name: cleanName,
        bestWeight: weight,
        bestReps: reps || 0,
        bestDate: dateStr || null,
        categories,
        category: categories[0] || null,
        isUnilateral: !!exIsUnilateral || isUnilateralExerciseName(cleanName),
      };
      return;
    }

    if (exIsUnilateral) existing.isUnilateral = true;
    if (cleanName.length > existing.name.length && existing.name === existing.name.toLowerCase()) {
      existing.name = cleanName;
    }
    if (weight > existing.bestWeight || (weight === existing.bestWeight && (reps || 0) > existing.bestReps)) {
      existing.bestWeight = weight;
      existing.bestReps = reps || existing.bestReps;
      existing.bestDate = dateStr || existing.bestDate;
      existing.name = cleanName;
    }
  };

  Object.keys(history || {})
    .sort()
    .forEach((dateStr) => {
      sessionsOf(history, dateStr).forEach((session) => {
        (session?.exercises || []).forEach((ex) => {
          const exUni = !!ex?.isUnilateral || (ex?.sets || []).some((s) => !!s?.sideLabel);
          performedWeightedSets(ex.sets).forEach((st) => {
            const w = parseFloat(String(st.weight ?? 0).replace(',', '.')) || 0;
            const r = parseFloat(String(st.reps ?? 0).replace(',', '.')) || 0;
            if (w > 0) upsert(ex.name, w, r, dateStr, exUni);
          });
        });
      });
    });

  (prs || []).forEach((pr) => {
    const w = parseFloat(String(pr?.weight ?? 0).replace(',', '.')) || 0;
    if (w > 0) upsert(pr.exercise, w, 1, pr.date || null, !!pr?.isUnilateral);
  });

  const ranked = Object.values(byKey).map((entry) => {
    const thresholds = getThresholdsForExercise(
      entry.name,
      entry.categories?.length ? entry.categories : entry.category,
      { forceUnilateral: !!entry.isUnilateral }
    );
    let tier = -1;
    thresholds.forEach((t, idx) => {
      if (entry.bestWeight >= t) tier = idx;
    });

    const tierInfo = getTierMeta(tier);
    const nextTier = tier + 1 < RANK_TIERS.length ? RANK_TIERS[tier + 1] : null;
    const nextThreshold = nextTier ? thresholds[tier + 1] : null;
    const prevThreshold = tier >= 0 ? thresholds[tier] : 0;

    let progress = 1;
    let kgToNext = 0;
    if (nextTier && nextThreshold != null) {
      const span = Math.max(0.5, nextThreshold - prevThreshold);
      progress = Math.max(0, Math.min(1, (entry.bestWeight - prevThreshold) / span));
      kgToNext = Math.max(0, Math.round((nextThreshold - entry.bestWeight) * 10) / 10);
    }

    return {
      ...entry,
      thresholds,
      tier,
      tierInfo,
      nextTier,
      nextThreshold,
      prevThreshold,
      progress,
      progressPct: Math.round(progress * 100),
      kgToNext,
    };
  });

  ranked.sort((a, b) => {
    if (b.tier !== a.tier) return b.tier - a.tier;
    if (Math.abs(b.progress - a.progress) > 0.0001) return b.progress - a.progress;
    if (b.bestWeight !== a.bestWeight) return b.bestWeight - a.bestWeight;
    return a.name.localeCompare(b.name);
  });

  return ranked;
}

// ---------- SVG Metallic Rank Shield Badge ----------
export function RankShield({ tier = -1, size = 38 }) {
  const tierIndex = typeof tier === 'number' ? tier : (tier?.tier ?? -1);
  return <RankShieldBadge tier={tierIndex} size={size} />;
}

export function RankShieldBadge({ tier = -1, size = 38 }) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const meta = getTierMeta(tier);
  const gradId = `shield_grad_${meta.key}_${uid}`;

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.28),
        backgroundColor: meta.glow,
        borderWidth: 1,
        borderColor: withAlpha(meta.color, tier >= 0 ? 0.45 : 0.25),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Svg width={size * 0.72} height={size * 0.72} viewBox="0 0 28 28">
        <Defs>
          <LinearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={meta.shieldTop} />
            <Stop offset="100%" stopColor={meta.shieldBottom} />
          </LinearGradient>
        </Defs>
        {/* Outer shield silhouette */}
        <Path
          d="M14 2.2 L23.8 5.8 V13.2 C23.8 19.3 19.5 23.6 14 25.8 C8.5 23.6 4.2 19.3 4.2 13.2 V5.8 Z"
          fill={`url(#${gradId})`}
          stroke={meta.rim}
          strokeWidth={1.35}
          strokeLinejoin="round"
        />
        {/* Inner metallic facet */}
        <Path
          d="M14 4.8 L21.2 7.4 V13 C21.2 17.6 18 20.9 14 22.8 C10 20.9 6.8 17.6 6.8 13 V7.4 Z"
          fill="rgba(9,10,15,0.22)"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth={0.7}
        />
        {/* Tier-specific emblem */}
        {tier <= 0 ? (
          <Path
            d="M10 14.5 L14 10.5 L18 14.5"
            fill="none"
            stroke={meta.rim}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : tier === 1 ? (
          <>
            <Path
              d="M10 16 L14 12.2 L18 16"
              fill="none"
              stroke={meta.rim}
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M10 12 L14 8.2 L18 12"
              fill="none"
              stroke={meta.rim}
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        ) : tier === 2 || tier === 3 ? (
          <Polygon
            points="14,7.8 15.8,11.6 20,12.1 16.9,14.9 17.7,19 14,17 10.3,19 11.1,14.9 8,12.1 12.2,11.6"
            fill={meta.rim}
          />
        ) : tier === 4 ? (
          <Polygon
            points="14,7.5 19.2,13.5 14,19.8 8.8,13.5"
            fill={meta.rim}
            stroke="rgba(255,255,255,0.65)"
            strokeWidth={0.7}
          />
        ) : (
          <>
            <Polygon
              points="14,7 16.1,11.3 20.8,11.9 17.4,15.1 18.2,19.7 14,17.4 9.8,19.7 10.6,15.1 7.2,11.9 11.9,11.3"
              fill={meta.rim}
            />
            <Polygon
              points="14,9.8 16.2,13.6 14,17.2 11.8,13.6"
              fill={meta.shieldBottom}
            />
          </>
        )}
      </Svg>
    </View>
  );
}

// ---------- Styles ----------
const MODAL_SHADOW = Platform.select({
  web: { boxShadow: '0 14px 36px rgba(0,0,0,0.5)' },
  default: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 8,
  },
});

const buildStyles = () =>
  StyleSheet.create({
    card: {
      backgroundColor: THEME.surface,
      borderRadius: 16,
      padding: 16,
      marginBottom: 14,
      borderWidth: 1,
      borderColor: THEME.border,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      marginRight: 8,
    },
    titleIconWrap: {
      width: 30,
      height: 30,
      borderRadius: 9,
      backgroundColor: THEME.accentMuted,
      borderWidth: 1,
      borderColor: withAlpha(THEME.accent, 0.35),
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 10,
    },
    cardTitle: {
      color: THEME.text,
      fontFamily: FONT_DISPLAY,
      fontSize: 16,
      fontWeight: '800',
      letterSpacing: -0.2,
    },
    cardSub: {
      color: THEME.textMuted,
      fontSize: 11,
      fontWeight: '600',
      marginTop: 1,
    },
    seeAllBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: THEME.surfaceLight,
      borderWidth: 1,
      borderColor: THEME.borderStrong,
      borderRadius: 999,
      paddingHorizontal: 11,
      paddingVertical: 6,
    },
    seeAllText: {
      color: THEME.accent,
      fontSize: 12,
      fontWeight: '800',
      marginRight: 3,
      ...TABULAR_NUMS,
    },
    rankItem: {
      backgroundColor: THEME.surfaceLight,
      borderRadius: 13,
      padding: 12,
      borderWidth: 1,
      marginBottom: 9,
    },
    rankItemTop: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    rankMeta: {
      flex: 1,
      marginLeft: 11,
    },
    nameBadgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    nameWrap: {
      flex: 1,
      marginRight: 8,
    },
    exName: {
      color: THEME.text,
      fontFamily: FONT_DISPLAY,
      fontSize: 14,
      fontWeight: '800',
      letterSpacing: -0.1,
    },
    badgesInline: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 4,
      flexWrap: 'wrap',
    },
    tierPill: {
      borderRadius: 6,
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderWidth: 1,
      marginRight: 6,
    },
    tierPillText: {
      fontSize: 10,
      fontWeight: '900',
      letterSpacing: 0.7,
    },
    catPill: {
      backgroundColor: THEME.surfaceRaised,
      borderRadius: 6,
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    catPillText: {
      color: THEME.textMuted,
      fontSize: 10,
      fontWeight: '700',
    },
    weightCol: {
      alignItems: 'flex-end',
    },
    weightVal: {
      color: THEME.text,
      fontFamily: FONT_DISPLAY,
      fontSize: 17,
      fontWeight: '800',
      ...TABULAR_NUMS,
    },
    weightUnit: {
      fontSize: 11,
      fontWeight: '700',
      color: THEME.textMuted,
    },
    bestLbl: {
      color: THEME.textSubtle,
      fontSize: 9,
      fontWeight: '800',
      letterSpacing: 0.7,
      marginTop: 1,
    },
    progressBlock: {
      marginTop: 10,
    },
    barTrack: {
      height: 7,
      borderRadius: 4,
      backgroundColor: '#0B0D14',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.05)',
      overflow: 'hidden',
    },
    barFill: {
      height: '100%',
      borderRadius: 4,
    },
    progressFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 5,
    },
    progressPctText: {
      color: THEME.textMuted,
      fontSize: 11,
      fontWeight: '600',
      ...TABULAR_NUMS,
    },
    nextNeedText: {
      fontSize: 11,
      fontWeight: '800',
      ...TABULAR_NUMS,
    },
    ladderBox: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      marginTop: 10,
      paddingTop: 9,
      borderTopWidth: 1,
      borderTopColor: THEME.border,
    },
    ladderChip: {
      width: '33.33%',
      paddingVertical: 4,
      paddingRight: 4,
    },
    ladderTierName: {
      fontSize: 9,
      fontWeight: '900',
      letterSpacing: 0.6,
    },
    ladderWeight: {
      color: THEME.textMuted,
      fontSize: 11,
      fontWeight: '700',
      marginTop: 1,
      ...TABULAR_NUMS,
    },
    emptyBox: {
      backgroundColor: THEME.surfaceLight,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: THEME.border,
      padding: 16,
      alignItems: 'center',
    },
    emptyShieldRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 10,
    },
    emptyTitle: {
      color: THEME.text,
      fontFamily: FONT_DISPLAY,
      fontSize: 14,
      fontWeight: '800',
    },
    emptyDesc: {
      color: THEME.textMuted,
      fontSize: 12,
      textAlign: 'center',
      marginTop: 4,
      lineHeight: 17,
    },
    // Modal styles
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(5, 6, 10, 0.88)',
      justifyContent: 'center',
      padding: 12,
    },
    modalSheet: {
      backgroundColor: THEME.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: THEME.borderStrong,
      maxHeight: '90%',
      width: '100%',
      maxWidth: 580,
      alignSelf: 'center',
      overflow: 'hidden',
      ...MODAL_SHADOW,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      paddingTop: 16,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: THEME.border,
    },
    modalTitle: {
      color: THEME.text,
      fontFamily: FONT_DISPLAY,
      fontSize: 19,
      fontWeight: '800',
      letterSpacing: -0.3,
    },
    modalSub: {
      color: THEME.textMuted,
      fontSize: 12,
      fontWeight: '600',
      marginTop: 2,
      ...TABULAR_NUMS,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: THEME.surfaceLight,
      borderWidth: 1,
      borderColor: THEME.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    summaryStrip: {
      flexDirection: 'row',
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 4,
    },
    summaryPill: {
      flex: 1,
      backgroundColor: THEME.surfaceLight,
      borderWidth: 1,
      borderColor: THEME.border,
      borderRadius: 11,
      paddingVertical: 8,
      paddingHorizontal: 10,
      marginRight: 8,
      alignItems: 'center',
    },
    summaryVal: {
      color: THEME.text,
      fontFamily: FONT_DISPLAY,
      fontSize: 15,
      fontWeight: '800',
      ...TABULAR_NUMS,
    },
    summaryLbl: {
      color: THEME.textMuted,
      fontSize: 10,
      fontWeight: '700',
      marginTop: 2,
    },
    searchWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: THEME.surfaceLight,
      borderWidth: 1,
      borderColor: THEME.border,
      borderRadius: 11,
      marginHorizontal: 16,
      marginTop: 10,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    searchInput: {
      flex: 1,
      color: THEME.text,
      fontSize: 14,
      marginLeft: 8,
      paddingVertical: 0,
    },
    filterScroll: {
      paddingHorizontal: 16,
      paddingVertical: 10,
    },
    filterChip: {
      borderRadius: 999,
      paddingHorizontal: 11,
      paddingVertical: 5,
      borderWidth: 1,
      borderColor: THEME.border,
      backgroundColor: THEME.surfaceLight,
      marginRight: 7,
    },
    filterChipText: {
      fontSize: 11,
      fontWeight: '800',
      color: THEME.textMuted,
    },
    rankIndexPill: {
      minWidth: 24,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 8,
    },
    rankIndexText: {
      color: THEME.textSubtle,
      fontSize: 11,
      fontWeight: '800',
      ...TABULAR_NUMS,
    },
  });

let s = buildStyles();
export const rebuildStrengthRankStyles = () => {
  s = buildStyles();
  return s;
};

// ---------- Exercise Rank Item ----------
export function StrengthRankItem({
  item,
  index,
  showIndex = false,
  showCategory = false,
  expandable = false,
  isLast = false,
}) {
  const [expanded, setExpanded] = useState(false);
  const meta = item.tierInfo || UNRANKED_TIER;
  const barColor = item.nextTier ? item.nextTier.color : meta.color;
  const fillPct = item.nextTier ? Math.max(4, item.progressPct) : 100;

  const content = (
    <View
      style={[
        s.rankItem,
        {
          borderColor: withAlpha(meta.color, item.tier >= 0 ? 0.32 : 0.16),
          marginBottom: isLast ? 0 : 9,
        },
      ]}
    >
      <View style={s.rankItemTop}>
        {showIndex ? (
          <View style={s.rankIndexPill}>
            <Text
              style={[
                s.rankIndexText,
                index < 3 && { color: meta.color, fontSize: 12 },
              ]}
            >
              #{index + 1}
            </Text>
          </View>
        ) : null}

        <RankShieldBadge tier={item.tier} size={40} />

        <View style={s.rankMeta}>
          <View style={s.nameBadgeRow}>
            <View style={s.nameWrap}>
              <Text style={s.exName} numberOfLines={1}>
                {item.name}
              </Text>
              <View style={s.badgesInline}>
                <View
                  style={[
                    s.tierPill,
                    {
                      backgroundColor: withAlpha(meta.color, 0.15),
                      borderColor: withAlpha(meta.color, 0.45),
                    },
                  ]}
                >
                  <Text style={[s.tierPillText, { color: meta.color }]}>
                    {meta.short}
                  </Text>
                </View>
                {showCategory && item.category ? (
                  <View style={s.catPill}>
                    <Text style={s.catPillText}>{item.category}</Text>
                  </View>
                ) : null}
              </View>
            </View>

            <View style={s.weightCol}>
              <Text style={s.weightVal}>
                {fmtRankKg(item.bestWeight)}
                <Text style={s.weightUnit}> kg</Text>
              </Text>
              <Text style={s.bestLbl}>BEST LIFT</Text>
            </View>
          </View>
        </View>
      </View>

      <View style={s.progressBlock}>
        <View style={s.barTrack}>
          <View
            style={[
              s.barFill,
              {
                width: `${fillPct}%`,
                backgroundColor: barColor,
              },
            ]}
          />
        </View>
        <View style={s.progressFooter}>
          <Text style={s.progressPctText}>
            {item.nextTier
              ? `${item.progressPct}% · ${item.nextTier.name} at ${fmtRankKg(item.nextThreshold)} kg`
              : 'All thresholds cleared'}
          </Text>
          <Text
            style={[
              s.nextNeedText,
              { color: item.nextTier ? item.nextTier.color : meta.color },
            ]}
          >
            {item.nextTier
              ? `${fmtRankKg(item.kgToNext)} kg to ${item.nextTier.name}`
              : 'MAX RANK'}
          </Text>
        </View>
      </View>

      {expandable && expanded ? (
        <View style={s.ladderBox}>
          {RANK_TIERS.map((t, idx) => {
            const req = item.thresholds[idx];
            const reached = item.bestWeight >= req;
            return (
              <View key={t.key} style={s.ladderChip}>
                <Text
                  style={[
                    s.ladderTierName,
                    { color: reached ? t.color : THEME.textSubtle },
                  ]}
                >
                  {reached ? '✓ ' : ''}
                  {t.short}
                </Text>
                <Text
                  style={[
                    s.ladderWeight,
                    reached && { color: THEME.text },
                  ]}
                >
                  {fmtRankKg(req)} kg
                </Text>
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );

  if (!expandable) return content;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => setExpanded((prev) => !prev)}
    >
      {content}
    </TouchableOpacity>
  );
}

// ---------- Stats Tab Top-3 Card ----------
export function StrengthRanksCard({ rankedExercises = [], onSeeAll }) {
  const topThree = rankedExercises.slice(0, 3);
  const topTierMeta =
    topThree.length > 0 ? topThree[0].tierInfo : UNRANKED_TIER;

  return (
    <View style={s.card}>
      <View style={s.cardHeader}>
        <View style={s.titleRow}>
          <View
            style={[
              s.titleIconWrap,
              topThree.length > 0 && topThree[0].tier >= 0
                ? {
                    backgroundColor: topTierMeta.glow,
                    borderColor: withAlpha(topTierMeta.color, 0.45),
                  }
                : null,
            ]}
          >
            <Ionicons
              name="shield-checkmark"
              size={16}
              color={
                topThree.length > 0 && topThree[0].tier >= 0
                  ? topTierMeta.color
                  : THEME.accent
              }
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.cardTitle}>Strength Ranks</Text>
            <Text style={s.cardSub}>
              {rankedExercises.length > 0
                ? `Top ${topThree.length} of ${rankedExercises.length} ranked lift${rankedExercises.length === 1 ? '' : 's'}`
                : 'Exercise-specific strength tiers'}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={s.seeAllBtn}
          onPress={onSeeAll}
          activeOpacity={0.8}
          accessibilityLabel="See all strength ranks"
        >
          <Text style={s.seeAllText}>
            See All{rankedExercises.length > 0 ? ` (${rankedExercises.length})` : ''}
          </Text>
          <Ionicons name="chevron-forward" size={14} color={THEME.accent} />
        </TouchableOpacity>
      </View>

      {topThree.length === 0 ? (
        <View style={s.emptyBox}>
          <View style={s.emptyShieldRow}>
            {[0, 1, 2, 3, 4, 5].map((tier) => (
              <View key={tier} style={{ marginHorizontal: 3 }}>
                <RankShieldBadge tier={tier} size={28} />
              </View>
            ))}
          </View>
          <Text style={s.emptyTitle}>Unlock your Strength Ranks</Text>
          <Text style={s.emptyDesc}>
            Log working sets with weight or save a PR on any exercise to earn Bronze through Mythic rank badges.
          </Text>
        </View>
      ) : (
        <View>
          {topThree.map((item, idx) => (
            <StrengthRankItem
              key={item.key}
              item={item}
              index={idx}
              isLast={idx === topThree.length - 1}
            />
          ))}
        </View>
      )}
    </View>
  );
}

// ---------- Full "See All" Exercise Ranks Modal ----------
export function StrengthRanksModal({ visible, onClose, rankedExercises = [] }) {
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('all');

  const topRankItem = rankedExercises[0] || null;
  const goldPlusCount = rankedExercises.filter((r) => r.tier >= 2).length;
  const rankedCount = rankedExercises.filter((r) => r.tier >= 0).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rankedExercises.filter((item) => {
      if (tierFilter !== 'all' && item.tierInfo.key !== tierFilter) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rankedExercises, search, tierFilter]);

  const filterOptions = [
    { key: 'all', label: `All (${rankedExercises.length})`, color: THEME.accent },
    ...RANK_TIERS.slice()
      .reverse()
      .map((t) => ({
        key: t.key,
        label: t.name,
        color: t.color,
        count: rankedExercises.filter((r) => r.tier === t.tier).length,
      }))
      .filter((opt) => opt.count > 0),
    ...(rankedExercises.some((r) => r.tier === -1)
      ? [
          {
            key: 'unranked',
            label: 'Unranked',
            color: UNRANKED_TIER.color,
            count: rankedExercises.filter((r) => r.tier === -1).length,
          },
        ]
      : []),
  ];

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      <View style={s.modalOverlay}>
        <View style={s.modalSheet}>
          <View style={s.modalHeader}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={s.modalTitle}>Strength Ranks</Text>
              <Text style={s.modalSub}>
                {rankedExercises.length} weighted exercise{rankedExercises.length === 1 ? '' : 's'} · Tap any lift for tier targets
              </Text>
            </View>
            <TouchableOpacity
              style={s.closeBtn}
              onPress={onClose}
              accessibilityLabel="Close strength ranks"
            >
              <Ionicons name="close" size={20} color={THEME.text} />
            </TouchableOpacity>
          </View>

          {rankedExercises.length > 0 ? (
            <>
              <View style={s.summaryStrip}>
                <View style={s.summaryPill}>
                  <Text
                    style={[
                      s.summaryVal,
                      { color: topRankItem?.tierInfo?.color || THEME.text },
                    ]}
                  >
                    {topRankItem?.tierInfo?.name || 'Unranked'}
                  </Text>
                  <Text style={s.summaryLbl}>PEAK RANK</Text>
                </View>
                <View style={s.summaryPill}>
                  <Text style={s.summaryVal}>{rankedCount}</Text>
                  <Text style={s.summaryLbl}>RANKED LIFTS</Text>
                </View>
                <View style={[s.summaryPill, { marginRight: 0 }]}>
                  <Text style={[s.summaryVal, { color: '#FACC15' }]}>
                    {goldPlusCount}
                  </Text>
                  <Text style={s.summaryLbl}>GOLD+ LIFTS</Text>
                </View>
              </View>

              <View style={s.searchWrap}>
                <Ionicons name="search" size={16} color={THEME.textMuted} />
                <TextInput
                  style={s.searchInput}
                  placeholder="Search logged exercises..."
                  placeholderTextColor={THEME.textSubtle}
                  value={search}
                  onChangeText={setSearch}
                />
                {search ? (
                  <TouchableOpacity onPress={() => setSearch('')}>
                    <Ionicons name="close-circle" size={16} color={THEME.textMuted} />
                  </TouchableOpacity>
                ) : null}
              </View>

              <View style={{ flexShrink: 0 }}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={[s.filterScroll, { alignItems: 'center' }]}
                  style={{ flexGrow: 0, flexShrink: 0 }}
                >
                  {filterOptions.map((opt) => {
                    const active = tierFilter === opt.key;
                    return (
                      <TouchableOpacity
                        key={opt.key}
                        onPress={() => setTierFilter(opt.key)}
                        style={[
                          s.filterChip,
                          active && {
                            backgroundColor: withAlpha(opt.color, 0.18),
                            borderColor: opt.color,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            s.filterChipText,
                            active && { color: opt.color },
                          ]}
                        >
                          {opt.label}
                          {opt.count != null ? ` (${opt.count})` : ''}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            </>
          ) : null}

          <ScrollView
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 18, paddingTop: 4 }}
          >
            {filtered.length === 0 ? (
              <View style={[s.emptyBox, { marginTop: 8 }]}>
                <View style={s.emptyShieldRow}>
                  {[0, 1, 2, 3, 4, 5].map((tier) => (
                    <View key={tier} style={{ marginHorizontal: 3 }}>
                      <RankShieldBadge tier={tier} size={30} />
                    </View>
                  ))}
                </View>
                <Text style={s.emptyTitle}>
                  {rankedExercises.length === 0
                    ? 'No weighted lifts logged yet'
                    : 'No matching exercises'}
                </Text>
                <Text style={s.emptyDesc}>
                  {rankedExercises.length === 0
                    ? 'Complete sets with weight or record a PR to see your full Strength Ranks progression.'
                    : 'Try clearing your search or switching tier filters.'}
                </Text>
              </View>
            ) : (
              filtered.map((item, idx) => (
                <StrengthRankItem
                  key={item.key}
                  item={item}
                  index={idx}
                  showIndex
                  showCategory
                  expandable
                  isLast={idx === filtered.length - 1}
                />
              ))
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
