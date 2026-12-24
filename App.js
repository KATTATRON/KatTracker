import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  StatusBar,
  Platform,
  Vibration,
  Image,
  Animated,
  Dimensions,
  useWindowDimensions
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { THEME, withAlpha, applyTheme, FONT_DISPLAY, FONT_BODY, FONT_MONO, TABULAR_NUMS } from './theme';
import { computeProfile, applyAdminProfileOverrides, rebuildProfileStyles, LevelPill, StreakBadge, MuscleMap, ExerciseMuscleMap, KatSidebarCard, ProfileView, WorkoutCompleteModal, buildSessionSummary, streakMultiplier } from './Profile';
import { StrengthRanksCard, StrengthRanksModal, rebuildStrengthRankStyles, isUnilateralExerciseName } from './StrengthRanks';
import { rebuildImportStyles } from './src/components/WorkoutImportCard';
import { normalizeImportExerciseKey } from './src/utils/workoutImporter';
import { parseDecimal, sanitizeDecimalInput, formatCommaDecimal, getWorkingSideLabel, roundDecimal } from './src/utils/numberFormat';
import { AuthScreen } from './src/components/AuthScreen';
import { AdminStudioModal } from './src/components/AdminStudioModal';
import {
  supabase,
  isSupabaseConfigured,
  signOutCloud,
  fetchCloudBundle,
  syncFullStateToCloud,
  buildWorkoutRowsForCloud,
  updateLiveWorkoutStatusInCloud,
  mergeLocalAndCloudStates,
  hasSubstantialLocalData,
  fetchFriendsAndRequests,
  searchUserByExactUsername,
  sendFriendRequestToUser,
  unlockAdminModeInCloud,
} from './src/utils/supabaseClient';
import { defaultCat, sanitizeCat, coinsForLevel, totalCoinsEarned, coinsSpent, getAutoKatMood, CatMini, CATALOG as CAT_CATALOG, keyOf as catItemKey } from './Cat';
import { MONSTER_PACK_COST, MONSTER_CARDS, cardSellPrice, defaultMonsterState, sanitizeMonsterState, MonsterPackModal } from './Monster';

// Prefer Expo/community safe-area insets — RN SafeAreaView often draws a white top hairline on iOS
let useSafeAreaInsets = () => ({
  top: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) : (Platform.OS === 'web' ? 12 : 47),
  bottom: Platform.OS === 'ios' ? 20 : 0,
  left: 0,
  right: 0
});
try {
  const safeAreaMod = require('react-native-safe-area-context');
  if (safeAreaMod?.useSafeAreaInsets) {
    useSafeAreaInsets = safeAreaMod.useSafeAreaInsets;
  }
} catch (e) {
  // fallback insets above
}

let ImagePicker = null;
try {
  ImagePicker = require('expo-image-picker');
} catch (e) {
  ImagePicker = null;
}

let FileSystem = null;
try {
  FileSystem = require('expo-file-system/legacy');
} catch (e) {
  try {
    FileSystem = require('expo-file-system');
  } catch (e2) {
    FileSystem = null;
  }
}

// --- CONSTANTS & CONFIG ---

const SHADOW_CARD = Platform.select({
  web: { boxShadow: '0 2px 8px rgba(0,0,0,0.28)' },
  default: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 2,
  },
});

// Subtle elevation without neon blur
const glowShadow = () => Platform.select({
  web: { boxShadow: '0 2px 8px rgba(0,0,0,0.32)' },
  default: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.28,
    shadowRadius: 6,
    elevation: 3,
  },
});

const ROUTINE_COLORS = {
  Blue: '#3B82F6',
  Red: '#EF4444',
  Green: '#10B981',
  Purple: '#8B5CF6',
  Yellow: '#F59E0B',
  Gray: '#6B7280',
};

const TIMER_PRESETS = [60, 90, 120, 180, 240];
const DEFAULT_SETS = 2;
const RECOVERY_CATEGORIES = ['Chest', 'Back', 'Lower Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms', 'Legs', 'Core'];
const MUSCLE_SUBGROUPS = {
  Chest: ['Upper Chest', 'Middle Chest'],
  Back: ['Lats', 'Traps', 'Rhomboids'],
  Shoulders: ['Front Delt', 'Side Delt', 'Rear Delt'],
  Legs: ['Quads', 'Glutes', 'Adductors', 'Hamstrings', 'Calves'],
};
const GENERIC_PARENT_GROUPS = Object.keys(MUSCLE_SUBGROUPS);
const needsSubgroupTagging = (categories = []) =>
  !Array.isArray(categories) || categories.length === 0 || categories.some((c) => GENERIC_PARENT_GROUPS.includes(c));
const DEFAULT_RECOVERY_HOURS = RECOVERY_CATEGORIES.reduce((acc, item) => {
  acc[item] = 36;
  return acc;
}, {});

// Suggestion pool for supplement name autocomplete (ideas only — list starts empty)
const SUPPLEMENT_DICTIONARY = [
  { name: 'Omega-3 Fish Oil', doseMg: 1000 },
  { name: 'Ashwagandha', doseMg: 600 },
  { name: 'Zinc Picolinate', doseMg: 15 },
  { name: 'Magnesium Citrate', doseMg: 400 },
  { name: 'Caffeine (Anhydrous)', doseMg: 200 },
  { name: 'Creatine Monohydrate', doseMg: 5000 },
  { name: 'Vitamin D3', doseMg: 0.05 }, // 50µg
  { name: 'Vitamin C', doseMg: 1000 },
  { name: 'Multivitamin', doseMg: 1 },
  { name: 'Whey Protein', doseMg: 25000 },
  { name: 'Casein Protein', doseMg: 25000 },
  { name: 'Beta-Alanine', doseMg: 3200 },
  { name: 'Citrulline Malate', doseMg: 6000 },
  { name: 'BCAAs', doseMg: 5000 },
  { name: 'L-Carnitine', doseMg: 1000 },
  { name: 'Fish Oil', doseMg: 1000 },
  { name: 'Collagen Peptides', doseMg: 10000 },
  { name: 'Electrolytes', doseMg: 1000 },
  { name: 'Iron', doseMg: 18 },
  { name: 'Calcium', doseMg: 500 },
  { name: 'Potassium', doseMg: 300 },
  { name: 'Vitamin B12', doseMg: 1 },
  { name: 'Vitamin B Complex', doseMg: 1 },
  { name: 'Probiotics', doseMg: 1 },
  { name: 'Turmeric / Curcumin', doseMg: 500 },
  { name: 'Melatonin', doseMg: 3 },
  { name: 'Glutamine', doseMg: 5000 },
  { name: 'Pre-Workout', doseMg: 1 },
  { name: 'NAC', doseMg: 600 },
  { name: 'CoQ10', doseMg: 100 },
];

const EXERCISE_DICTIONARY = [
  // CHEST
  { name: 'Close Grip Bench', category: 'Chest' },
  { name: 'Dips (Chest Focus)', category: 'Chest' },
  { name: 'Dips (Triceps Focus)', category: 'Triceps' },
  { name: 'Flat Bench Press (Barbell)', category: 'Chest' },
  { name: 'Dumbbell Bench Press', category: 'Chest' },
  { name: 'Floor Press (Barbell)', category: 'Chest' },
  { name: 'Incline Dumbbell Press', category: 'Chest' },
  { name: 'Decline Barbell Press', category: 'Chest' },
  { name: 'Decline Dumbbell Press', category: 'Chest' },
  { name: 'Dumbbell Chest Flys', category: 'Chest' },
  { name: 'Incline Dumbbell Flys', category: 'Chest' },
  { name: 'Cable Crossover Flys', category: 'Chest' },
  { name: 'Push-ups (Standard / Deficit)', category: 'Chest' },
  { name: 'Machine Chest Press', category: 'Chest' },
  { name: 'Iso-Lateral Chest Press', category: 'Chest' },
  { name: 'Chest Press (Plate Loaded)', category: 'Chest' },
  { name: 'Pec Deck Flys', category: 'Chest' },
  { name: 'Incline Barbell Press', category: 'Chest' },
  { name: 'Smith Machine Bench Press', category: 'Chest' },
  { name: 'Smith Machine Incline Press', category: 'Chest' },
  { name: 'Chest Press', category: 'Chest' },
  { name: 'Incline Smith', category: 'Chest' },

  // BACK
  { name: 'Lat Pulldown (Wide Grip)', category: 'Back' },
  { name: 'Lat Pulldown (Close Grip)', category: 'Back' },
  { name: 'Lat Pulldown (Underhand)', category: 'Back' },
  { name: 'Single Arm Lat Pulldown', category: 'Back' },
  { name: 'Lat Pullovers', category: 'Back' },
  { name: 'Cable Pullover', category: 'Back' },
  { name: 'Barbell Rows', category: 'Back' },
  { name: 'Pendlay Row', category: 'Back' },
  { name: 'Chest Supported Row', category: 'Back' },
  { name: 'Iso-Lateral Row', category: 'Back' },
  { name: 'One-Arm Dumbbell Rows', category: 'Back' },
  { name: 'Meadows Row', category: 'Back' },
  { name: 'Seated Cable Rows (Close Grip)', category: 'Back' },
  { name: 'High-to-Low Cable Row', category: 'Back' },
  { name: 'High-to-Low Row', category: 'Back' },
  { name: 'T-Bar Rows', category: 'Back' },
  { name: 'Conventional Deadlift', category: 'Back' },
  { name: 'Sumo Deadlift', category: 'Back' },
  { name: 'Trap Bar Deadlift', category: 'Back' },
  { name: 'Hyperextensions (Back Extensions)', category: 'Back' },
  { name: 'Back Extension (Weighted)', category: 'Back' },
  { name: 'Rack Pulls', category: 'Back' },
  { name: 'Straight-Arm Cable Pulldowns', category: 'Back' },
  { name: 'Seated Row (Wide Grip)', category: 'Back' },
  { name: 'Machine Row Flared elbows', category: 'Back' },
  { name: 'Seated Machine Row Close Grip', category: 'Back' },
  { name: 'Pull-ups (Bodyweight / Weighted)', category: 'Back' },
  { name: 'Assisted Pull-ups', category: 'Back' },

  // SHOULDERS
  { name: 'Overhead Press (Barbell)', category: 'Shoulders' },
  { name: 'Smith Machine Overhead Press', category: 'Shoulders' },
  { name: 'Machine Shoulder Press', category: 'Shoulders' },
  { name: 'Seated Dumbbell Shoulder Press', category: 'Shoulders' },
  { name: 'Lateral Raises (Dumbbell)', category: 'Side Delt' },
  { name: 'Single Arm Dumbbell Lateral Raise', category: 'Side Delt' },
  { name: 'Lateral Raises (Machine)', category: 'Side Delt' },
  { name: 'Lateral Raises (Cable)', category: 'Side Delt' },
  { name: 'Single Arm Cable Lateral Raise', category: 'Side Delt' },
  { name: 'Front Raises (Dumbbell / Cable)', category: 'Front Delt' },
  { name: 'Cable Front Raise', category: 'Front Delt' },
  { name: 'Rear Delt Flys (Pec Deck)', category: 'Rear Delt' },
  { name: 'Reverse Cable Flys', category: 'Rear Delt' },
  { name: 'Bent Over Rear Delt Flys', category: 'Rear Delt' },
  { name: 'Arnold Press', category: 'Shoulders' },
  { name: 'Dumbbell Shrugs', category: 'Back' },
  { name: 'Barbell Shrugs', category: 'Back' },
  { name: 'Upright Rows (Barbell / Cable)', category: 'Shoulders' },
  { name: 'Face Pulls (Rope)', category: 'Rear Delt' },
  { name: 'Push Press', category: 'Shoulders' },
  { name: 'Shoulder Press', category: 'Shoulders' },

  // BICEPS
  { name: 'Barbell Curls', category: 'Biceps' },
  { name: 'EZ Bar Curls', category: 'Biceps' },
  { name: 'Chin-ups (Bodyweight / Weighted)', category: 'Biceps' },
  { name: 'Dumbbell Curls', category: 'Biceps' },
  { name: 'Seated Dumbbell Curls', category: 'Biceps' },
  { name: 'Hammer Curls', category: 'Biceps' },
  { name: 'Hammer Curls (Dumbbell)', category: 'Biceps' },
  { name: 'Hammer Curls Cable', category: 'Biceps' },
  { name: 'Cable Hammer Curls (Rope)', category: 'Biceps' },
  { name: 'Preacher Curls (EZ Bar)', category: 'Biceps' },
  { name: 'Preacher Curls (Dumbbell)', category: 'Biceps' },
  { name: 'Single Arm Preacher Curl', category: 'Biceps' },
  { name: 'Preacher Curls (Machine)', category: 'Biceps' },
  { name: 'Concentration Curls', category: 'Biceps' },
  { name: 'Incline Dumbbell Curls', category: 'Biceps' },
  { name: 'Cable Curls (Rope / Straight Bar)', category: 'Biceps' },
  { name: 'Spider Curls', category: 'Biceps' },
  { name: 'Bayesian Curls', category: 'Biceps' },
  { name: 'Zottman Curls', category: 'Biceps' },
  { name: 'Preacher Curls', category: 'Biceps' },
  { name: 'Single arm Cable Curls', category: 'Biceps' },

  // TRICEPS
  { name: 'Overhead Tricep Extension (Dumbbell)', category: 'Triceps' },
  { name: 'Overhead Cable Tricep Extension', category: 'Triceps' },
  { name: 'Overhead Tricep Extension', category: 'Triceps' },
  { name: 'EZ Bar Tricep Extension', category: 'Triceps' },
  { name: 'Tricep Rope Pushdowns', category: 'Triceps' },
  { name: 'Single arm Tricep pushdowns', category: 'Triceps' },
  { name: 'Skull Crushers (EZ Bar)', category: 'Triceps' },
  { name: 'JM-Press', category: 'Triceps' },
  { name: 'Diamond Push-ups', category: 'Triceps' },
  { name: 'Close Grip Push-ups', category: 'Triceps' },
  { name: 'Cable V-Bar Pushdowns', category: 'Triceps' },
  { name: 'Tricep Dumbbell Kickbacks', category: 'Triceps' },
  { name: 'Bench Dips', category: 'Triceps' },
  { name: 'Assisted Dips', category: 'Triceps' },
  { name: 'Machine Tricep Pressdown', category: 'Triceps' },
  { name: 'Machine Dips', category: 'Triceps' },
  { name: 'Dip Machine', category: 'Triceps' },
  { name: 'Close Grip Bench', category: 'Triceps' },

  // LEGS
  { name: 'Back Squat (Barbell)', category: 'Legs' },
  { name: 'Front Squat', category: 'Legs' },
  { name: 'Smith Machine Squat', category: 'Legs' },
  { name: 'Hack Squat', category: 'Legs' },
  { name: 'Pendulum Squat', category: 'Legs' },
  { name: 'Belt Squat', category: 'Legs' },
  { name: 'Goblet Squat', category: 'Legs' },
  { name: 'Leg Press', category: 'Legs' },
  { name: 'Single Leg Press', category: 'Legs' },
  { name: 'Romanian Deadlift (Barbell / Dumbbell)', category: 'Legs' },
  { name: 'Stiff-Leg Deadlift', category: 'Legs' },
  { name: 'Good Morning (Barbell)', category: 'Legs' },
  { name: 'Leg Extensions (Machine)', category: 'Legs' },
  { name: 'Single Leg Extension', category: 'Legs' },
  { name: 'Seated Leg Curl', category: 'Legs' },
  { name: 'Lying Leg Curl', category: 'Legs' },
  { name: 'Single Leg Curl', category: 'Legs' },
  { name: 'Walking Lunges', category: 'Legs' },
  { name: 'Bulgarian Split Squats', category: 'Legs' },
  { name: 'Step-ups', category: 'Legs' },
  { name: 'Standing Calf Raises', category: 'Legs' },
  { name: 'Seated Calf Raise', category: 'Legs' },
  { name: 'Donkey Calf Raise', category: 'Legs' },
  { name: 'Hip Thrusts (Barbell)', category: 'Legs' },
  { name: 'Hip Abduction (Machine)', category: 'Glutes' },
  { name: 'Hip Adduction (Machine)', category: 'Adductors' },
  { name: 'Glute Kickback (Cable)', category: 'Glutes' },

  // ABS / CORE
  { name: 'Plank (Standard / Weighted)', category: 'Core' },
  { name: 'Abdominal Crunches', category: 'Core' },
  { name: 'Cable Crunch', category: 'Core' },
  { name: 'Decline Sit-ups', category: 'Core' },
  { name: 'Hanging Leg Raises', category: 'Core' },
  { name: 'Captain\'s Chair Leg Raise', category: 'Core' },
  { name: 'Russian Twists', category: 'Core' },
  { name: 'Ab Wheel Rollouts', category: 'Core' },
  { name: 'Reverse Crunches', category: 'Core' },
  { name: 'Cable Woodchoppers', category: 'Core' },
  { name: 'Torso Rotation (Machine)', category: 'Core' },
  { name: 'Pallof Press', category: 'Core' },
  { name: 'Hanging Knee Raises', category: 'Core' },
  { name: 'Bicycle Crunches', category: 'Core' },
  { name: 'Bird Dog', category: 'Core' },
  { name: 'Dead Bug', category: 'Core' },

  // --- User routine variants / aliases (pics) ---
  { name: 'Incline press', category: 'Chest' },
  { name: 'Incline Press', category: 'Chest' },
  { name: 'Chest Press (Machine)', category: 'Chest' },
  { name: 'Reverse Flys', category: 'Rear Delt' },
  { name: 'Seated Machine Row (close Grip)', category: 'Back' },
  { name: 'Seated Machine Rows (Close Grip)', category: 'Back' },
  { name: 'Machine Row Flared elbow', category: 'Back' },
  { name: 'Single arm Tricep pushdown', category: 'Triceps' },
  { name: 'Precher Curls', category: 'Biceps' },
  { name: 'Reverse Easybar Curl', category: 'Biceps' },
  { name: 'UWU Curls', category: 'Biceps' },
  { name: 'Single arm UWU curl', category: 'Biceps' },
  { name: 'Leg Extentions', category: 'Legs' },
  { name: 'Leg Curl', category: 'Legs' },
  { name: 'Calf Raises', category: 'Legs' },
  { name: 'Squat', category: 'Legs' },
  { name: 'Ab chrunches', category: 'Core' },
  { name: 'Ab crunches', category: 'Core' }
];

const normalizeExerciseKey = (name = '') =>
  String(name).toLowerCase().replace(/[^a-z0-9]/g, '');

const resolveExerciseCategories = (exerciseName, customMuscles = {}) => {
  if (!exerciseName) return [];
  const key = normalizeExerciseKey(exerciseName);
  const custom = customMuscles && customMuscles[key];
  if (custom) {
    if (Array.isArray(custom)) return custom.filter(Boolean);
    if (typeof custom === 'string') return [custom];
  }

  const exact = EXERCISE_DICTIONARY.find(
    d => d.name.toLowerCase() === exerciseName.toLowerCase()
  );
  if (exact) return [exact.category];

  const fuzzy = EXERCISE_DICTIONARY.find(d => normalizeExerciseKey(d.name) === key);
  if (fuzzy) return [fuzzy.category];

  // Extra loose aliases for common typos / short names
  const ALIASES = {
    inclinepress: 'Chest',
    machinechestpress: 'Chest',
    chestpressmachine: 'Chest',
    pecdeckflys: 'Chest',
    latpulldownwidegrip: 'Back',
    latpullovers: 'Back',
    tbarrows: 'Back',
    seatedmachinerowclosegrip: 'Back',
    seatedmachinerowsclosegrip: 'Back',
    machinerowflaredelbow: 'Back',
    machinerowflaredelbows: 'Back',
    reverseflys: 'Shoulders',
    lateralraisesmachine: 'Shoulders',
    lateralraisescable: 'Shoulders',
    seateddumbbellshoulderpress: 'Shoulders',
    prechercurls: 'Biceps',
    preachercurls: 'Biceps',
    dumbbellcurls: 'Biceps',
    hammercurls: 'Biceps',
    reverseeasybarcurl: 'Biceps',
    uwucurls: 'Biceps',
    singlearmuwucurl: 'Biceps',
    cablecurlsropestraightbar: 'Biceps',
    singlearmtriceppushdown: 'Triceps',
    singlearmtriceppushdowns: 'Triceps',
    machinetriceppressdown: 'Triceps',
    machinedips: 'Triceps',
    legextensionsmachine: 'Legs',
    legextentions: 'Legs',
    seatedlegcurl: 'Legs',
    legcurl: 'Legs',
    legpress: 'Legs',
    standingcalfraises: 'Legs',
    calfraises: 'Legs',
    squat: 'Legs',
    abchrunches: 'Core',
    abcrunches: 'Core',
    abdominalcrunches: 'Core'
  };

  return ALIASES[key] ? [ALIASES[key]] : [];
};

const resolveExerciseCategory = (exerciseName, customMuscles = {}) =>
  resolveExerciseCategories(exerciseName, customMuscles)[0] || null;

const getWeekStartDate = (date = new Date()) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const dayOfWeek = d.getDay();
  const daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  d.setDate(d.getDate() - daysToMonday);
  return d;
};

const BASE_EXERCISE_POOL = EXERCISE_DICTIONARY.map(e => e.name);
const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const emptyWeekSchedule = () => ({
  Monday: null, Tuesday: null, Wednesday: null, Thursday: null, Friday: null, Saturday: null, Sunday: null
});

const STORAGE_KEYS = {
  ROUTINES: '@kat_tracker_routines_v3',
  SCHEDULE: '@kat_tracker_schedule_v3',
  HISTORY: '@kat_tracker_history_v3',
  CUSTOM_EX_POOL: '@kat_tracker_custom_pool_v3',
  CUSTOM_EX_MUSCLES: '@kat_tracker_custom_muscles_v1',
  PRS: '@kat_tracker_prs_v3',
  RECOVERY_WINDOWS: '@kat_tracker_recovery_windows_v1',
  SUPPLEMENTS: '@kat_tracker_supplements_v1',
  SUPPLEMENT_LOG: '@kat_tracker_supplement_log_v1',
  SLEEP_LOG: '@kat_tracker_sleep_log_v1',
  WEIGHT_LOG: '@kat_tracker_weight_log_v1',
  PROTEIN_GOAL: '@kat_tracker_protein_goal_v1',
  PROTEIN_LOG: '@kat_tracker_protein_log_v1',
  MONTHLY_PHOTOS: '@kat_tracker_monthly_photos_v1',
  PHOTO_PROMPT_MONTH: '@kat_tracker_photo_prompt_month_v1',
  CAT: '@kat_tracker_cat_v1',
  MONSTER: '@kat_tracker_monster_v1',
  PR_COINS: '@kat_tracker_pr_coins_v1',
  UPDATE_LOG_VERSION: '@kat_tracker_update_version_v1',
  IMPORT_META: '@kat_tracker_import_meta_v1',
  ADMIN_OVERRIDES: '@kat_tracker_admin_overrides_v1',
  WORKOUT_VIEW_MODE: '@kat_tracker_workout_view_mode_v1'
};

const IMPORT_POPUP_VERSION = '2026-12-20-importer-ranks-v2';

const CURRENT_UPDATE = {
  id: '2026-12-24-patch-2.2-workout-view-modes',
  version: '2.2',
  badge: 'PATCH 2.2',
  title: 'Patch 2.2 – Workout View Modes',
  items: [
    { icon: 'layers-outline', text: 'New Workout Layout Switcher (Profile): Choose between the classic Step-by-Step view or the new All-in-One Scroll view where all exercises appear on one page.' },
    { icon: 'people-outline', text: 'Live Friends Workout Status & Timer: See which exact workout your friends are doing and how long they\'ve been training live.' },
    { icon: 'checkmark-done-outline', text: 'Workout Logging Fix: Fixed a bug where weights or reps could occasionally save as 0.' }
  ]
};

const PATCH_2_1_2_UPDATE = {
  id: '2026-12-23-patch-2.1.2-live-workout-fix',
  version: '2.1.2',
  badge: 'PATCH 2.1.2',
  title: 'Live Friend Training Fix',
  items: [
    { icon: 'pulse-outline', text: 'Fixed live status sync after login/hydration so friends immediately see Training: <Workout Name> · <Duration> instead of "Working out now"' },
    { icon: 'create-outline', text: 'Live Friends refresh when opening Friends tab + tap-to-rename Spontaneous workouts mid-session' }
  ]
};

const PATCH_2_1_UPDATE = {
  id: '2026-12-23-patch-2.1-live-workout-and-save-fix',
  version: '2.1',
  badge: 'PATCH 2.1',
  title: 'Live Friend Training & Set Save Fix',
  items: [
    { icon: 'pulse-outline', text: 'Live Friend Status: see which workout your friends are doing and how long they have been training (e.g. Training: Push Day · 34m)' },
    { icon: 'shield-checkmark-outline', text: 'Fixed Set Saving Bug: weight & reps never drop to 0 on fast finishes or comma decimals (e.g. 45,5 kg × 5,5 reps)' }
  ]
};

const PATCH_2_0_6_UPDATE = {
  id: '2026-12-21-patch-2.0.6-friend-search-banner',
  version: '2.0.6',
  badge: 'PATCH 2.0.6',
  title: 'Friend Search & Request Banner',
  items: [
    { icon: 'search-outline', text: 'Alphabetical Friend Suggestions: typing any letter (like "a") recommends registered users in A–Z order so you can add friends fast' },
    { icon: 'notifications-outline', text: 'Top Friend Request Banner: shows "You have 1 / 2 friend requests" at the top of the main page when someone adds you' }
  ]
};

const PATCH_2_0_5_UPDATE = {
  id: '2026-12-21-patch-2.0.5-history-rounddecimal',
  version: '2.0.5',
  badge: 'PATCH 2.0.5',
  title: 'History Viewer Verified Fix',
  items: [
    { icon: 'checkmark-circle-outline', text: 'Confirmed roundDecimal import in production bundle so History workout comparisons & diff tags never crash' }
  ]
};

const PATCH_2_0_4_UPDATE = {
  id: '2026-12-21-patch-2.0.4-sw-refresh',
  version: '2.0.4',
  badge: 'PATCH 2.0.4',
  title: 'Instant Update & Cache Fix',
  items: [
    { icon: 'refresh-outline', text: 'Updated service worker cache so home-screen installs pull Patch 2.0.3+ fixes immediately' },
    { icon: 'checkmark-circle-outline', text: 'Confirmed History workout viewer, diff tags & 1L/1R labels work cleanly' }
  ]
};

const PATCH_2_0_3_UPDATE = {
  id: '2026-12-21-patch-2.0.3-rounddecimal-fix',
  version: '2.0.3',
  badge: 'PATCH 2.0.3',
  title: 'History Diff Crash Fix',
  items: [
    { icon: 'checkmark-circle-outline', text: 'Fixed "Can\'t find variable: roundDecimal" when viewing workouts in History that compare against previous sessions' }
  ]
};

const PATCH_2_0_2_UPDATE = {
  id: '2026-12-21-patch-2.0.2-history-viewer-fix',
  version: '2.0.2',
  badge: 'PATCH 2.0.2',
  title: 'History Workout Viewer Fix',
  items: [
    { icon: 'bug-outline', text: 'Fixed a crash / black screen when opening saved or imported workouts in History' },
    { icon: 'repeat-outline', text: 'Fixed 1L/1R unilateral set labels inside History workout details and added crash recovery guard' }
  ]
};

const PATCH_2_0_1_UPDATE = {
  id: '2026-12-21-patch-2.0.1-cloud-login-fix',
  version: '2.0.1',
  badge: 'PATCH 2.0.1',
  title: 'Cloud Login Fix',
  items: [
    { icon: 'log-in-outline', text: 'Cloud now connects on every install, so the Sign Up / Log In screen appears for everyone' },
    { icon: 'shield-checkmark-outline', text: 'Existing progress (workouts, PRs, ranks, Kat, Monsters, level) is moved to your new account automatically + a local safety backup is kept' }
  ]
};

const PATCH_2_0_UPDATE = {
  id: '2026-12-21-patch-2.0-friends-cloud',
  version: '2.0',
  badge: 'PATCH 2.0',
  title: 'Patch 2.0 – Friends & Cloud',
  items: [
    { icon: 'cloud-done-outline', text: 'Cloud Accounts & Zero-Data-Loss Migration: sign up with username & password only, keep all existing progress, and sync across devices' },
    { icon: 'people-outline', text: 'Profile Hub (Profile · Kat · Friends): add friends by username, see live "Working out now" status, and inspect friends\' Kat, Monster Binder, PRs, Strength Ranks & workouts' },
    { icon: 'barbell-outline', text: 'Half-Reps & Auto-Complete Sets: decimal reps (e.g. 5,5) everywhere, instant auto-completion on valid weight + reps, and mid-workout "Switch?" exercise picker' },
    { icon: 'repeat-outline', text: 'Unilateral 1L/1R Mode & Scrollable Patch Log: auto-detected or toggled 1L/1R sets synced directly with Strength Ranks' }
  ]
};

const UPDATE_HISTORY = [
  CURRENT_UPDATE,
  PATCH_2_1_2_UPDATE,
  PATCH_2_1_UPDATE,
  PATCH_2_0_6_UPDATE,
  PATCH_2_0_5_UPDATE,
  PATCH_2_0_4_UPDATE,
  PATCH_2_0_3_UPDATE,
  PATCH_2_0_2_UPDATE,
  PATCH_2_0_1_UPDATE,
  PATCH_2_0_UPDATE,
  {
    id: '1.12',
    version: '1.12',
    badge: 'PATCH 1.12',
    title: 'Leg, Calf & Adductor Rank Rebalance',
    items: [
      { icon: 'barbell-outline', text: 'Tuned Pendulum Squat (Mythic 60 kg), Adductors (160 kg), and Calf variations (120–235 kg) + expanded German einbeinig/einseitig scaling' }
    ]
  },
  {
    id: '1.11',
    version: '1.11',
    badge: 'PATCH 1.11',
    title: 'Calibrated Ranks & Smarter Import',
    items: [
      { icon: 'layers-outline', text: 'Expanded exercise library (+50 lifts), EU Hevy/Liftoff decimal/date matching, Side Delt calibration & import startup summary popup' }
    ]
  },
  {
    id: '1.10',
    version: '1.10',
    badge: 'PATCH 1.10',
    title: 'Monster Pack Economy Update',
    items: [
      { icon: 'flash-outline', text: 'Set Monster Pack cost to 50 coins and rebalanced duplicate sell prices' }
    ]
  },
  {
    id: '1.9',
    version: '1.9',
    badge: 'PATCH 1.9',
    title: 'Hevy & Liftoff Workout Importer',
    items: [
      { icon: 'cloud-upload-outline', text: 'Import CSV & JSON workout history with automatic deduplication, custom exercise detection & PR recalculation' }
    ]
  },
  {
    id: '1.8',
    version: '1.8',
    badge: 'PATCH 1.8',
    title: 'Liftoff-Style Strength Ranks',
    items: [
      { icon: 'shield-outline', text: 'Added Top 3 Strength Ranks preview in Today → Stats plus full tier modal (Bronze to Mythic)' }
    ]
  },
  {
    id: '1.7',
    version: '1.7',
    badge: 'PATCH 1.7',
    title: 'Obsidian UI & Anatomical Muscle Map',
    items: [
      { icon: 'color-palette-outline', text: 'Layered obsidian surfaces, thumb-first workout controls, and green/gray anatomical front & back muscle maps' }
    ]
  },
  {
    id: '1.6',
    version: '1.6',
    badge: 'PATCH 1.6',
    title: 'Live Workout Clock & Exercise Heatmap',
    items: [
      { icon: 'time-outline', text: 'Added live workout duration timer while logging and per-exercise target muscle maps below sets' }
    ]
  },
  {
    id: '1.5',
    version: '1.5',
    badge: 'PATCH 1.5',
    title: 'Achievement Coin Buff',
    items: [
      { icon: 'trophy-outline', text: 'Increased achievement coin rewards (25 to 250 coins) and upgraded volume milestone tiers' }
    ]
  },
  {
    id: '1.4',
    version: '1.4',
    badge: 'PATCH 1.4',
    title: 'Art Rare Monster Cards',
    items: [
      { icon: 'sparkles-outline', text: 'Added 6 Art Rare full-art cards, buffed Session Pack pull odds, and added The Full Art achievement' }
    ]
  },
  {
    id: '1.3',
    version: '1.3',
    badge: 'PATCH 1.3',
    title: 'Monster Pull Rate Rebalance',
    items: [
      { icon: 'options-outline', text: 'Tuned Epic (1/10) and Legendary (1/20) pull odds plus added repeatable 100 coin code' }
    ]
  },
  {
    id: '1.2',
    version: '1.2',
    badge: 'PATCH 1.2',
    title: 'Monster TCG 2.0',
    items: [
      { icon: 'albums-outline', text: '3-card packs, Holofoils, 3 Secret Rare Titans, Series 1/2 binder, and Secret tier achievements' }
    ]
  },
  {
    id: '1.1',
    version: '1.1',
    badge: 'PATCH 1.1',
    title: 'Kat Navigation & Feeding',
    items: [
      { icon: 'paw-outline', text: 'Moved companion shortcut into bottom bar with Kat training reactions, daily check-in, and hourly feeding' }
    ]
  },
  {
    id: '1.0',
    version: '1.0',
    badge: 'PATCH 1.0',
    title: 'Update Log & Monster Collection Badges',
    items: [
      { icon: 'newspaper-outline', text: 'Introduced Update Log modal and the first 7 Monster Collection achievements' }
    ]
  }
];

// In-progress (unsaved) workout draft. Written on every change so a reload,
// tab discard, or app restart never loses typed sets/reps.
const ACTIVE_WORKOUT_DRAFT_KEY = 'active_workout_draft';
const ACTIVE_WORKOUT_DRAFT_VERSION = 1;

const getWebStorage = () => {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch (e) {
    // localStorage can throw (e.g. privacy mode) — fall back to AsyncStorage
  }
  return null;
};

// Synchronous on web (localStorage) so nothing is lost if the page is killed right after a change.
const writeActiveWorkoutDraft = (draft) => {
  const web = getWebStorage();
  try {
    if (draft) {
      const json = JSON.stringify(draft);
      if (web) web.setItem(ACTIVE_WORKOUT_DRAFT_KEY, json);
      else AsyncStorage.setItem(ACTIVE_WORKOUT_DRAFT_KEY, json).catch(() => {});
    } else if (web) {
      web.removeItem(ACTIVE_WORKOUT_DRAFT_KEY);
    } else {
      AsyncStorage.removeItem(ACTIVE_WORKOUT_DRAFT_KEY).catch(() => {});
    }
  } catch (e) {
    // ignore quota / serialization errors — the draft is best-effort
  }
};

const readActiveWorkoutDraft = async () => {
  try {
    const web = getWebStorage();
    const raw = web
      ? web.getItem(ACTIVE_WORKOUT_DRAFT_KEY)
      : await AsyncStorage.getItem(ACTIVE_WORKOUT_DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw);
    if (!draft || typeof draft !== 'object' || draft.v !== ACTIVE_WORKOUT_DRAFT_VERSION) return null;
    return draft;
  } catch (e) {
    return null;
  }
};

const SLEEP_TARGET_HOURS = 8;
const DEFAULT_PROTEIN_GOAL = 150;
const MAX_MONTHLY_PHOTOS = 4;
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const getMonthKey = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
};

const getPreviousMonthKey = (monthKey) => {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 2, 1);
  return getMonthKey(d);
};

const formatMonthLabel = (monthKey) => {
  if (!monthKey) return '';
  const [y, m] = monthKey.split('-').map(Number);
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${names[(m || 1) - 1]} ${y}`;
};

// --- UTILITY FUNCTIONS ---
const getLocalDateString = (date = new Date()) => {
  const offset = date.getTimezoneOffset();
  const localDate = new Date(date.getTime() - (offset * 60 * 1000));
  return localDate.toISOString().split('T')[0];
};

const getTodayDayName = () => {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return days[new Date().getDay()];
};

const parseTimeToMinutes = (raw) => {
  if (!raw || !String(raw).trim()) return null;
  const cleaned = String(raw).trim().replace('.', ':').replace(',', ':');
  const match = cleaned.match(/^(\d{1,2}):(\d{1,2})$/);
  if (!match) return null;
  const h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (Number.isNaN(h) || Number.isNaN(m) || h > 23 || m > 59) return null;
  return h * 60 + m;
};

const formatMinutesAsTime = (totalMins) => {
  if (totalMins == null || Number.isNaN(totalMins)) return '--:--';
  let mins = Math.round(totalMins) % (24 * 60);
  if (mins < 0) mins += 24 * 60;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

const formatDurationHours = (hours) => {
  if (hours == null || Number.isNaN(hours)) return '--';
  const totalMins = Math.round(hours * 60);
  const h = Math.floor(totalMins / 60);
  const m = Math.abs(totalMins % 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
};

const calcSleepHours = (bedMin, wakeMin) => {
  if (bedMin == null || wakeMin == null) return null;
  let diff = wakeMin - bedMin;
  if (diff <= 0) diff += 24 * 60;
  return diff / 60;
};

const getLastNDateStrings = (n = 7) => {
  const dates = [];
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  for (let i = n - 1; i >= 0; i -= 1) {
    const copy = new Date(d);
    copy.setDate(d.getDate() - i);
    dates.push(getLocalDateString(copy));
  }
  return dates;
};

const sleepBarColor = (hours) => {
  if (hours == null) return '#2C2C38';
  if (hours >= SLEEP_TARGET_HOURS) return '#F59E0B';
  if (hours >= 6) return '#F97316';
  return '#EF4444';
};

const generateHeatmapDates = () => {
  const weeks = [];
  const today = new Date();
  const dayOfWeek = today.getDay();
  const daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

  const currentMonday = new Date(today);
  currentMonday.setDate(today.getDate() - daysToMonday);

  const startDate = new Date(currentMonday);
  startDate.setDate(currentMonday.getDate() - 14 * 7);

  let runnerDate = new Date(startDate);
  for (let w = 0; w < 15; w++) {
    const weekDays = [];
    for (let d = 0; d < 7; d++) {
      weekDays.push(getLocalDateString(runnerDate));
      runnerDate.setDate(runnerDate.getDate() + 1);
    }
    weeks.push(weekDays);
  }
  return weeks;
};

const HEATMAP_MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const HEATMAP_DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const formatShortDateHeader = (dateStr) => {
  if (!dateStr || typeof dateStr !== 'string') return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const d = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
  return `${HEATMAP_DAY_NAMES[d.getDay()]}, ${HEATMAP_MONTH_NAMES[d.getMonth()]} ${d.getDate()}`;
};

const getSessionWorkingSetsAndVolume = (session) => {
  let sets = 0;
  let volume = 0;
  (session?.exercises || []).forEach((ex) => {
    getWorkingPerformedSets(ex.sets).forEach((s) => {
      sets += 1;
      const w = parseDecimal(s.weight, 0);
      const r = parseDecimal(s.reps, 0);
      volume += w * r;
    });
  });
  return { sets, volume: Math.round(volume) };
};

const sessionIsRest = (session) => session?.type === 'rest' || !!session?.isRest;
const sessionCountsForStreak = (session) => sessionHasPerformedWork(session) || sessionIsRest(session);

const getGymDayStreak = (historyObj = {}) => {
  const hasWorkout = (dateStr) =>
    getSessionsForDate(historyObj, dateStr).some(sessionCountsForStreak);
  const cursor = new Date();
  const todayStr = getLocalDateString(cursor);
  if (!hasWorkout(todayStr)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  let streak = 0;
  // Cap lookback so empty history doesn't loop forever conceptually
  for (let i = 0; i < 400; i += 1) {
    const key = getLocalDateString(cursor);
    if (!hasWorkout(key)) break;
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
};

const getBestGymWeek = (historyObj = {}) => {
  let best = { count: 0, start: null, end: null };
  const today = new Date();
  today.setHours(12, 0, 0, 0);

  for (let weeksAgo = 0; weeksAgo < 12; weeksAgo += 1) {
    const end = new Date(today);
    end.setDate(today.getDate() - weeksAgo * 7);
    const start = new Date(end);
    start.setDate(end.getDate() - 6);
    let count = 0;
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const key = getLocalDateString(d);
      if (getSessionsForDate(historyObj, key).some(sessionHasPerformedWork)) count += 1;
    }
    if (count > best.count) {
      best = {
        count,
        start: getLocalDateString(start),
        end: getLocalDateString(end)
      };
    }
  }
  return best;
};

const emptySet = (weight = '', reps = '') => ({ weight, reps, done: false, warmup: false, rir: null });

const buildEmptySets = (count) =>
  Array.from({ length: Math.max(1, count || 1) }, () => emptySet());

/** Only sets with entered weight > 0 and/or reps > 0 count as work done */
const isSetPerformed = (set) => {
  if (!set) return false;
  const weight = parseDecimal(set.weight, NaN);
  const reps = parseDecimal(set.reps, NaN);
  const hasWeight = !Number.isNaN(weight) && weight > 0;
  const hasReps = !Number.isNaN(reps) && reps > 0;
  return hasWeight || hasReps;
};

const getPerformedSets = (sets) =>
  (Array.isArray(sets) ? sets : []).filter(isSetPerformed);

const getWorkingPerformedSets = (sets) =>
  getPerformedSets(sets).filter((s) => !s?.warmup);

const exerciseWasPerformed = (ex) => getPerformedSets(ex?.sets).length > 0;

const sessionHasPerformedWork = (session) =>
  (session?.exercises || []).some(exerciseWasPerformed);

const formatTimerString = (totalSeconds) => {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
};

const formatWorkoutClock = (totalSeconds) => {
  const secs = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hours = Math.floor(secs / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  const rem = secs % 60;
  if (hours > 0) {
    return `${hours}:${mins < 10 ? '0' : ''}${mins}:${rem < 10 ? '0' : ''}${rem}`;
  }
  return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
};

const formatWorkoutDurationLabel = (totalSeconds) => {
  if (totalSeconds == null || Number.isNaN(Number(totalSeconds))) return null;
  const secs = Math.max(0, Math.floor(Number(totalSeconds)));
  if (secs <= 0) return null;
  const hours = Math.floor(secs / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  if (hours > 0) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  if (mins > 0) return `${mins} min`;
  return `${secs}s`;
};

const getSessionsForDate = (historyObj, dateStr) => {
  const dayEntry = historyObj?.[dateStr];
  if (!dayEntry) return [];
  return Array.isArray(dayEntry) ? dayEntry : [dayEntry];
};

const getBestSetFromSets = (sets) => {
  const performed = getPerformedSets(sets);
  if (performed.length === 0) return null;
  let best = null;
  performed.forEach((set) => {
    const weight = parseDecimal(set.weight, 0);
    const reps = parseDecimal(set.reps, 0);
    if (!best) {
      best = { weight, reps };
      return;
    }
    if (weight > best.weight || (weight === best.weight && reps > best.reps)) {
      best = { weight, reps };
    }
  });
  return best;
};

const buildExerciseProgressSeries = (historyObj, exerciseName, limit = 12) => {
  if (!exerciseName) return [];
  const key = exerciseName.toLowerCase();
  const points = [];

  Object.keys(historyObj || {})
    .sort((a, b) => (a < b ? -1 : 1))
    .forEach((dateStr) => {
      getSessionsForDate(historyObj, dateStr).forEach((session, sessionIdx) => {
        const match = (session.exercises || []).find(
          (ex) => (ex.name || '').toLowerCase() === key
        );
        if (!match || !exerciseWasPerformed(match)) return;
        const workingSets = getWorkingPerformedSets(match.sets);
        const performedSets = workingSets.length > 0 ? workingSets : getPerformedSets(match.sets);
        const best = getBestSetFromSets(performedSets);
        if (!best) return;
        const volume = performedSets.reduce(
          (sum, s) => sum + (parseDecimal(s.weight, 0) * parseDecimal(s.reps, 0)),
          0
        );
        points.push({
          id: `${dateStr}-${sessionIdx}`,
          dateStr,
          sessionIdx,
          routineName: session.routineName || 'Workout',
          maxWeight: best.weight,
          bestReps: best.reps,
          volume,
          e1rm: Math.max(...performedSets.map((x) => calcE1RM(x.weight, x.reps))),
          setCount: performedSets.length
        });
      });
    });

  return points.slice(-Math.max(1, limit));
};


// --- HAPTICS / PR / OVERLOAD / WEEKLY HELPERS ---
const haptic = (pattern = 10) => {
  try { Vibration.vibrate(pattern); } catch (e) { /* ignore */ }
};

// Epley estimated one-rep max
const calcE1RM = (weight, reps) => {
  const w = parseDecimal(weight, 0);
  const r = parseDecimal(reps, 0);
  if (w <= 0 || r <= 0) return 0;
  return r === 1 ? w : w * (1 + r / 30);
};

const roundTo = (n, step = 0.5) => Math.round(n / step) * step;
const fmtKg = (n) => formatCommaDecimal(n, 2);

// Best weight + best e1RM ever logged for an exercise (null when no history)
const getExerciseRecords = (historyObj, exerciseName) => {
  if (!exerciseName) return null;
  const key = exerciseName.toLowerCase();
  let maxWeight = 0;
  let e1rm = 0;
  Object.keys(historyObj || {}).forEach((dateStr) => {
    getSessionsForDate(historyObj, dateStr).forEach((session) => {
      (session.exercises || []).forEach((ex) => {
        if ((ex.name || '').toLowerCase() !== key) return;
        getWorkingPerformedSets(ex.sets).forEach((set) => {
          const w = parseDecimal(set.weight, 0);
          maxWeight = Math.max(maxWeight, w);
          e1rm = Math.max(e1rm, calcE1RM(set.weight, set.reps));
        });
      });
    });
  });
  if (maxWeight <= 0 && e1rm <= 0) return null;
  return { maxWeight, e1rm };
};

const matchBig3Lift = (name = '') => {
  const n = String(name || '').toLowerCase().trim();
  if ((/bench press/.test(n) || /^bench$/.test(n)) && !/incline|decline|dumbbell|machine|close|smith/.test(n)) return 'bench';
  if (/\bsquat/.test(n) && !/split|bulgarian|hack|front|goblet|overhead|machine/.test(n)) return 'squat';
  if (/deadlift/.test(n) && !/romanian|stiff|rdl|trap|single/.test(n)) return 'deadlift';
  return null;
};

const isNewRecord = (set, records) => {
  if (!records || set?.warmup) return false;
  const w = parseDecimal(set?.weight, 0);
  const r = parseDecimal(set?.reps, 0);
  if (w <= 0 || r <= 0) return false;
  return w > records.maxWeight || calcE1RM(w, r) > records.e1rm + 0.01;
};

// Progressive overload: per-set target based on the matching set from last session
const getOverloadSuggestion = (pastSets, workingIndex = 0) => {
  const working = (pastSets || []).filter(
    (s) => !s?.warmup && ((parseDecimal(s?.weight, 0) > 0) || (parseDecimal(s?.reps, 0) > 0))
  );
  if (working.length === 0) return null;
  const ref = working[workingIndex] || working[working.length - 1];
  const weight = parseDecimal(ref.weight, 0);
  const reps = parseDecimal(ref.reps, 0);
  if (weight <= 0 || reps <= 0) return null;
  if (reps >= 10) {
    const inc = weight >= 20 ? 2.5 : 1;
    return { weight: weight + inc, reps: 8, kind: 'weight' };
  }
  return { weight, reps: Math.round((reps + 1) * 10) / 10, kind: 'reps' };
};

const getWeeklyStats = (historyObj, weeks = 8) => {
  const thisWeek = getWeekStartDate();
  const buckets = [];
  for (let i = weeks - 1; i >= 0; i -= 1) {
    const start = new Date(thisWeek);
    start.setDate(start.getDate() - i * 7);
    buckets.push({ start, volume: 0, days: 0, label: `${start.getMonth() + 1}/${start.getDate()}` });
  }
  Object.keys(historyObj || {}).forEach((dateStr) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y) return;
    const date = new Date(y, (m || 1) - 1, d || 1);
    const idx = Math.floor((getWeekStartDate(date) - buckets[0].start) / (7 * 86400000) + 0.01);
    if (idx < 0 || idx >= weeks) return;
    const sessions = getSessionsForDate(historyObj, dateStr).filter(sessionHasPerformedWork);
    if (!sessions.length) return;
    buckets[idx].days += 1;
    sessions.forEach((session) => {
      (session.exercises || []).forEach((ex) => {
        getPerformedSets(ex.sets).forEach((set) => {
          buckets[idx].volume += parseDecimal(set.weight, 0) * parseDecimal(set.reps, 0);
        });
      });
    });
  });
  return buckets;
};

// Isolated 1-second clock text so ticking doesn't re-render the whole App
function LiveWorkoutClock({ startedAt, pausedSeconds = 0, prefix = '', style }) {
  const [secs, setSecs] = useState(() =>
    startedAt ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000)) : Math.max(0, Math.floor(pausedSeconds || 0))
  );

  useEffect(() => {
    if (!startedAt) {
      setSecs(Math.max(0, Math.floor(pausedSeconds || 0)));
      return undefined;
    }
    const tick = () => setSecs(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [startedAt, pausedSeconds]);

  return <Text style={style}>{prefix}{formatWorkoutClock(secs)}</Text>;
}

// Spring "pop" when a set gets checked off
function PopIcon({ active, children }) {
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!active) return;
    scale.setValue(0.5);
    Animated.spring(scale, { toValue: 1, friction: 3, tension: 200, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [active]);
  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>;
}

// Slide-in banner for PRs
function PRBanner({ banner }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!banner) { anim.setValue(0); return; }
    anim.setValue(0);
    Animated.spring(anim, { toValue: 1, friction: 6, tension: 90, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [banner]);
  if (!banner) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.prBanner,
        { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }, { scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }] }
      ]}
    >
      <View style={styles.prBannerIconWrap}>
        <Ionicons name="trophy" size={20} color={THEME.accentAlt} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.prBannerTitle}>{banner.title}</Text>
        {banner.sub ? <Text style={styles.prBannerSub}>{banner.sub}</Text> : null}
      </View>
    </Animated.View>
  );
}

// Segmented progress ring built from rotated ticks (no SVG needed)
function GoalRing({ value, goal, size = 150 }) {
  const TICKS = 40;
  const pct = goal > 0 ? Math.min(1, value / goal) : 0;
  const filled = Math.round(pct * TICKS);
  const done = value >= goal && goal > 0;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {Array.from({ length: TICKS }).map((_, i) => (
        <View
          key={i}
          style={{
            position: 'absolute', width: size, height: size, alignItems: 'center',
            transform: [{ rotate: `${(360 / TICKS) * i}deg` }]
          }}
        >
          <View
            style={{
              width: 5, height: 15, borderRadius: 3,
              backgroundColor: i < filled ? (done ? THEME.success : THEME.accent) : THEME.surfaceRaised,
              opacity: i < filled ? 0.55 + 0.45 * ((i + 1) / Math.max(1, filled)) : 1
            }}
          />
        </View>
      ))}
      <Text style={styles.ringValue}>{value}<Text style={styles.ringGoal}>/{goal}</Text></Text>
      <Text style={styles.ringLabel}>{done ? 'GOAL SMASHED' : 'THIS WEEK'}</Text>
    </View>
  );
}

// Shared set logger (same look as before, used by scheduled + spontaneous)
function ExerciseSetLogger({
  exercise,
  sets,
  pastSets,
  isUnilateral = false,
  onToggleUnilateral,
  onSwitchExercise,
  onUpdateCell,
  onToggleDone,
  onToggleWarmup,
  onOpenRir,
  onAddSet,
  onRemoveSet,
  onTriggerTimer,
  records,
  onPR,
  customExerciseMuscles,
  isWide,
  renderRestBar
}) {
  const rowCount = sets?.length || 0;

  // Next open, unfilled working set (advances as each set is filled or checked off)
  const targetSet = useMemo(() => {
    let wPos = 0;
    for (let i = 0; i < (sets || []).length; i += 1) {
      const st = sets[i];
      if (!st || st.warmup) continue;
      const hasBoth = String(st.weight ?? '').trim() !== '' && String(st.reps ?? '').trim() !== '';
      if (!st.done && !hasBoth) {
        return { index: i, workingPos: wPos };
      }
      wPos += 1;
    }
    return null;
  }, [sets]);

  const suggestion = useMemo(
    () => (targetSet ? getOverloadSuggestion(pastSets, targetSet.workingPos) : null),
    [pastSets, targetSet]
  );

  const rawMuscles = useMemo(
    () => resolveExerciseCategories(exercise?.name, customExerciseMuscles),
    [exercise?.name, customExerciseMuscles]
  );
  const parentMuscles = useMemo(() => {
    const out = new Set();
    rawMuscles.forEach((m) => {
      const parent = GENERIC_PARENT_GROUPS.find((pg) => MUSCLE_SUBGROUPS[pg].includes(m));
      out.add(parent || m);
    });
    return Array.from(out);
  }, [rawMuscles]);

  const applySuggestion = () => {
    if (!suggestion || !targetSet) return;
    haptic(15);
    onUpdateCell(exercise.id, targetSet.index, 'weight', fmtKg(suggestion.weight));
    onUpdateCell(exercise.id, targetSet.index, 'reps', formatCommaDecimal(suggestion.reps, 2));
  };

  const handleToggle = (setIndex) => {
    const st = sets?.[setIndex];
    if (st && !st.done) {
      if (!st.warmup && isNewRecord(st, records)) {
        haptic([0, 60, 40, 140]);
        onPR && onPR(exercise.name, st);
      } else {
        haptic(12);
      }
    }
    onToggleDone(exercise.id, setIndex);
  };

  let workingSetIdx = 0;

  return (
    <View style={styles.exerciseLogBlock}>
      {/* Exercise Header + Unilateral 1L/1R Toggle */}
      <View style={styles.exHeaderBlock}>
        <View style={{ flex: 1, marginRight: 8 }}>
          <Text style={styles.exerciseLogName}>{exercise.name}</Text>
          {rawMuscles.length > 0 ? (
            <View style={styles.exMuscleTagRow}>
              {rawMuscles.slice(0, 3).map((m) => (
                <View key={m} style={styles.exMuscleTagPill}>
                  <Text style={styles.exMuscleTagText}>{m}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        {onToggleUnilateral ? (
          <TouchableOpacity
            onPress={() => {
              haptic(8);
              onToggleUnilateral(exercise.id, !isUnilateral);
            }}
            activeOpacity={0.8}
            style={[styles.uniTogglePill, isUnilateral && styles.uniTogglePillActive]}
            accessibilityLabel="Toggle unilateral 1L/1R mode"
          >
            <Ionicons
              name="repeat-outline"
              size={13}
              color={isUnilateral ? '#FFF' : THEME.textMuted}
              style={{ marginRight: 4 }}
            />
            <Text style={[styles.uniToggleText, isUnilateral && styles.uniToggleTextActive]}>
              1L/1R
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {pastSets ? (
        <Text style={styles.prevHint}>
          Last session:{' '}
          {pastSets
            .map((s) => `${s.warmup ? 'W ' : s.sideLabel ? `${s.sideLabel} ` : ''}${formatCommaDecimal(s.weight || 0, 2)}×${formatCommaDecimal(s.reps || 0, 2)}${s.rir != null ? ` (${s.rir} RIR)` : ''}`)
            .join(' · ')}
        </Text>
      ) : (
        <Text style={styles.prevHint}>
          {isUnilateral
            ? 'Unilateral 1L/1R active — log weight & reps per side (half-reps supported)'
            : 'First time logging — enter weight & reps (auto-completes set)'}
        </Text>
      )}

      {suggestion && targetSet ? (
        <TouchableOpacity style={styles.overloadChip} onPress={applySuggestion} activeOpacity={0.8}>
          <Ionicons name="trending-up" size={14} color={THEME.accentAlt} />
          <Text style={styles.overloadChipText}>
            {suggestion.kind === 'weight'
              ? `Set ${getWorkingSideLabel(targetSet.workingPos, isUnilateral)} · Level up: ${fmtKg(suggestion.weight)} kg × ${formatCommaDecimal(suggestion.reps, 2)}`
              : `Set ${getWorkingSideLabel(targetSet.workingPos, isUnilateral)} · Beat last time: ${fmtKg(suggestion.weight)} kg × ${formatCommaDecimal(suggestion.reps, 2)}`}
          </Text>
          <Text style={styles.overloadChipAction}>TAP TO FILL</Text>
        </TouchableOpacity>
      ) : null}

      {/* Rest timer bar directly above set table */}
      {renderRestBar ? renderRestBar() : null}

      {/* Column headers */}
      {isWide ? (
        <View style={styles.desktopTableHeader}>
          <Text style={[styles.columnLabel, { width: 48, textAlign: 'left' }]}>SET</Text>
          <Text style={[styles.columnLabel, { width: 76, textAlign: 'left' }]}>TYPE</Text>
          <Text style={[styles.columnLabel, { width: 96, textAlign: 'left' }]}>PREVIOUS</Text>
          <Text style={[styles.columnLabel, { flex: 1, marginRight: 8 }]}>KG</Text>
          <Text style={[styles.columnLabel, { flex: 1, marginRight: 8 }]}>REPS</Text>
          <Text style={[styles.columnLabel, { width: 54, marginRight: 8 }]}>RIR</Text>
          <Text style={[styles.columnLabel, { width: 42 }]}>DONE</Text>
        </View>
      ) : (
        <View style={[styles.logMetricsRowHeader, { marginBottom: 8, marginTop: 12, paddingHorizontal: 4 }]}>
          <Text style={[styles.columnLabel, { width: 44, textAlign: 'center' }]}>SET</Text>
          <Text style={[styles.columnLabel, { flex: 1, marginHorizontal: 6 }]}>KG</Text>
          <Text style={[styles.columnLabel, { flex: 1, marginRight: 6 }]}>REPS</Text>
          <Text style={[styles.columnLabel, { width: 44, marginRight: 6 }]}>RIR</Text>
          <Text style={[styles.columnLabel, { width: 42 }]}>DONE</Text>
        </View>
      )}

      {/* Set Rows */}
      {Array.from({ length: rowCount }).map((_, setIndex) => {
        const st = sets?.[setIndex] || {};
        const isSetDone = !!st.done;
        const isWarmup = !!st.warmup;
        const rirVal = st.rir;
        const currentWorkingIdx = workingSetIdx;
        if (!isWarmup) workingSetIdx += 1;
        const setBadgeLabel = isWarmup ? 'W' : getWorkingSideLabel(currentWorkingIdx, isUnilateral);
        const past = pastSets?.[setIndex];
        const kgPlaceholder = past?.weight != null && String(past.weight) !== '' ? fmtKg(past.weight) : '0,0';
        const repsPlaceholder = past?.reps != null && String(past.reps) !== '' ? formatCommaDecimal(past.reps, 2) : '0';
        const isPR = isSetDone && !isWarmup && isNewRecord(st, records);

        if (isWide) {
          return (
            <View
              key={setIndex}
              style={[
                styles.desktopSetRow,
                isSetDone && styles.setRowCompleted
              ]}
            >
              <View style={{ width: 48, justifyContent: 'center' }}>
                <View style={[styles.setNumBadge, isWarmup && styles.setNumBadgeWarmup, isSetDone && styles.setNumBadgeDone]}>
                  <Text style={[styles.setNumText, isWarmup && { color: THEME.warning }, isSetDone && { color: THEME.success }]}>
                    {setBadgeLabel}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.typePill, isWarmup && styles.typePillWarmup, { width: 70, marginRight: 6 }]}
                onPress={() => { haptic(8); onToggleWarmup && onToggleWarmup(exercise.id, setIndex); }}
                activeOpacity={0.75}
              >
                <Text style={[styles.typePillText, isWarmup && styles.typePillTextWarmup]}>
                  {isWarmup ? 'Warmup' : 'Working'}
                </Text>
              </TouchableOpacity>

              <View style={{ width: 96, justifyContent: 'center', paddingRight: 6 }}>
                <Text style={styles.desktopPrevColText} numberOfLines={1}>
                  {past ? `${fmtKg(past.weight)}×${formatCommaDecimal(past.reps || 0, 2)}` : '—'}
                </Text>
              </View>

              <View style={{ flex: 1, marginRight: 8 }}>
                <TextInput
                  style={[styles.logInputCompact, isSetDone && styles.logInputCompletedTint]}
                  placeholder={kgPlaceholder}
                  placeholderTextColor={THEME.textDim}
                  keyboardType="decimal-pad"
                  inputMode="decimal"
                  editable
                  value={st.weight != null ? String(st.weight) : ''}
                  onChangeText={(val) => onUpdateCell(exercise.id, setIndex, 'weight', val)}
                />
              </View>

              <View style={{ flex: 1, marginRight: 8 }}>
                <TextInput
                  style={[styles.logInputCompact, isSetDone && styles.logInputCompletedTint]}
                  placeholder={repsPlaceholder}
                  placeholderTextColor={THEME.textDim}
                  keyboardType="decimal-pad"
                  inputMode="decimal"
                  editable
                  value={st.reps != null ? String(st.reps) : ''}
                  onChangeText={(val) => onUpdateCell(exercise.id, setIndex, 'reps', val)}
                />
              </View>

              <TouchableOpacity
                style={[styles.rirBtn, { width: 54, marginRight: 8 }, rirVal != null && styles.rirBtnActive]}
                onPress={() => { haptic(8); onOpenRir && onOpenRir(exercise.id, setIndex, exercise.name, rirVal); }}
                activeOpacity={0.75}
              >
                <Text style={[styles.rirBtnText, rirVal != null && styles.rirBtnTextActive]}>
                  {rirVal != null ? `${rirVal}` : 'RIR'}
                </Text>
              </TouchableOpacity>

              <View style={{ width: 42, alignItems: 'center', justifyContent: 'center' }}>
                <TouchableOpacity
                  style={[
                    styles.doneCircleBtn,
                    isSetDone && styles.doneCircleBtnActive
                  ]}
                  onPress={() => handleToggle(setIndex)}
                  activeOpacity={0.75}
                  accessibilityLabel={isSetDone ? `Uncheck set ${setBadgeLabel}` : `Complete set ${setBadgeLabel}`}
                >
                  {isSetDone ? (
                    <PopIcon active={isSetDone}>
                      <Ionicons name="checkmark-sharp" size={18} color="#FFFFFF" />
                    </PopIcon>
                  ) : (
                    <Ionicons name="checkmark-sharp" size={17} color={THEME.textMuted} />
                  )}
                </TouchableOpacity>
                {isPR ? <View style={styles.prTinyBadge}><Text style={styles.prBadgeText}>PR</Text></View> : null}
              </View>
            </View>
          );
        }

        // Mobile thumb-first set card
        return (
          <View key={setIndex} style={[styles.mobileSetCard, isSetDone && styles.setRowCompleted]}>
            <View style={styles.logMetricsRowHeader}>
              <TouchableOpacity
                style={[
                  styles.mobileSetBadge,
                  isWarmup && styles.mobileSetBadgeWarmup,
                  isSetDone && styles.mobileSetBadgeDone
                ]}
                onPress={() => { haptic(8); onToggleWarmup && onToggleWarmup(exercise.id, setIndex); }}
                activeOpacity={0.75}
                accessibilityLabel={`Toggle warmup for set ${setBadgeLabel}`}
              >
                <Text style={[
                  styles.mobileSetBadgeText,
                  isWarmup && { color: THEME.warning },
                  isSetDone && { color: THEME.success }
                ]}>
                  {setBadgeLabel}
                </Text>
              </TouchableOpacity>

              <View style={{ flex: 1, marginLeft: 8, marginRight: 6 }}>
                <TextInput
                  style={[styles.logInputCompact, isSetDone && styles.logInputCompletedTint]}
                  placeholder={kgPlaceholder}
                  placeholderTextColor={THEME.textDim}
                  keyboardType="decimal-pad"
                  inputMode="decimal"
                  editable
                  value={st.weight != null ? String(st.weight) : ''}
                  onChangeText={(val) => onUpdateCell(exercise.id, setIndex, 'weight', val)}
                />
              </View>

              <View style={{ flex: 1, marginRight: 6 }}>
                <TextInput
                  style={[styles.logInputCompact, isSetDone && styles.logInputCompletedTint]}
                  placeholder={repsPlaceholder}
                  placeholderTextColor={THEME.textDim}
                  keyboardType="decimal-pad"
                  inputMode="decimal"
                  editable
                  value={st.reps != null ? String(st.reps) : ''}
                  onChangeText={(val) => onUpdateCell(exercise.id, setIndex, 'reps', val)}
                />
              </View>

              <TouchableOpacity
                style={[styles.rirBtn, { width: 44, marginRight: 6 }, rirVal != null && styles.rirBtnActive]}
                onPress={() => { haptic(8); onOpenRir && onOpenRir(exercise.id, setIndex, exercise.name, rirVal); }}
                activeOpacity={0.75}
              >
                <Text style={[styles.rirBtnText, rirVal != null && styles.rirBtnTextActive]}>
                  {rirVal != null ? `${rirVal}` : 'RIR'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.doneCircleBtn, isSetDone && styles.doneCircleBtnActive]}
                onPress={() => handleToggle(setIndex)}
                activeOpacity={0.75}
                accessibilityLabel={isSetDone ? `Uncheck set ${setBadgeLabel}` : `Complete set ${setBadgeLabel}`}
              >
                {isSetDone ? (
                  <PopIcon active={isSetDone}>
                    <Ionicons name="checkmark-sharp" size={18} color="#FFFFFF" />
                  </PopIcon>
                ) : (
                  <Ionicons name="checkmark-sharp" size={17} color={THEME.textMuted} />
                )}
              </TouchableOpacity>
            </View>

            {(past || isPR || isWarmup) ? (
              <View style={styles.mobileSetSubRow}>
                <Text style={styles.prevSetLine}>
                  {past ? `Prev: ${fmtKg(past.weight)} kg × ${formatCommaDecimal(past.reps || 0, 2)}` : ''}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  {isPR ? <View style={[styles.prBadge, { marginRight: 6 }]}><Text style={styles.prBadgeText}>PR</Text></View> : null}
                  {isWarmup ? <Text style={styles.warmupSubTag}>Warmup · tap {setBadgeLabel} to toggle</Text> : null}
                </View>
              </View>
            ) : null}
          </View>
        );
      })}

      {/* Full-width dashed + Add Set button + optional remove last set */}
      <View style={styles.addSetFooterRow}>
        <TouchableOpacity
          style={styles.dashedAddSetBtn}
          onPress={() => { haptic(8); onAddSet(exercise.id); }}
          activeOpacity={0.75}
        >
          <Ionicons name="add" size={16} color={THEME.textMuted} style={{ marginRight: 6 }} />
          <Text style={styles.dashedAddSetText}>Add Set</Text>
        </TouchableOpacity>
        {rowCount > 1 ? (
          <TouchableOpacity
            style={styles.removeLastSetBtn}
            onPress={() => { haptic(8); onRemoveSet(exercise.id); }}
            activeOpacity={0.75}
            accessibilityLabel="Remove last set"
          >
            <Ionicons name="remove-outline" size={16} color={THEME.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Mid-workout Switch Exercise button directly below tracking sets */}
      {onSwitchExercise ? (
        <TouchableOpacity
          style={styles.switchExBtn}
          onPress={() => { haptic(8); onSwitchExercise(exercise); }}
          activeOpacity={0.8}
          accessibilityLabel={`Switch ${exercise.name}`}
        >
          <Ionicons name="swap-horizontal-outline" size={15} color={THEME.accent} style={{ marginRight: 6 }} />
          <Text style={styles.switchExBtnText}>Switch?</Text>
        </TouchableOpacity>
      ) : null}

      {!isWide ? (
        <ExerciseMuscleMap compact muscles={parentMuscles} labels={rawMuscles} accentColor={THEME.success} />
      ) : null}
    </View>
  );
}

// Left-to-right swipeable exercise carousel with a final Finish / Add Exercise slide
function HorizontalExercisePager({
  exercises,
  activeWorkoutLogs,
  customExerciseMuscles,
  workoutNote,
  onChangeNote,
  onAddExercise,
  onSaveWorkout,
  saveLabel,
  onCancel,
  cancelLabel,
  renderExercise,
  pagerRef,
  isWide,
  onActiveIndexChange,
  viewMode = 'step'
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const swipeStartRef = useRef(null);
  const isScrollMode = viewMode === 'scroll';

  const totalPages = exercises.length + 1;

  const goToPage = useCallback((idx) => {
    const clamped = Math.max(0, Math.min(totalPages - 1, idx));
    setActiveIndex(clamped);
    if (onActiveIndexChange) onActiveIndexChange(clamped);
  }, [totalPages, onActiveIndexChange]);

  useEffect(() => {
    if (pagerRef) {
      pagerRef.current = { goToPage };
    }
  }, [pagerRef, goToPage]);

  useEffect(() => {
    if (onActiveIndexChange) onActiveIndexChange(activeIndex);
  }, [activeIndex, onActiveIndexChange]);

  useEffect(() => {
    if (activeIndex > totalPages - 1) {
      goToPage(Math.max(0, totalPages - 1));
    }
  }, [totalPages, activeIndex, goToPage]);

  const completedSets = exercises.reduce((sum, ex) => {
    const sets = activeWorkoutLogs?.[ex.id] || [];
    return sum + sets.filter((s) => s && s.done).length;
  }, 0);
  const totalSets = exercises.reduce((sum, ex) => sum + (activeWorkoutLogs?.[ex.id]?.length || 0), 0);

  if (isScrollMode) {
    return (
      <View style={styles.pagerWrap}>
        <View style={styles.scrollAllHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <View style={styles.pagerIndexPill}>
              <Ionicons name="layers-outline" size={12} color={THEME.accent} style={{ marginRight: 5 }} />
              <Text style={styles.pagerCounterText}>
                All-in-One · {exercises.length} exercise{exercises.length === 1 ? '' : 's'}
              </Text>
            </View>
          </View>
          <View style={[styles.scrollExSetCount, totalSets > 0 && completedSets === totalSets && styles.scrollExSetCountDone]}>
            <Text style={[styles.scrollExSetCountText, totalSets > 0 && completedSets === totalSets && { color: THEME.success }]}>
              {completedSets}/{totalSets} sets
            </Text>
          </View>
        </View>

        {exercises.map((ex, idx) => {
          const exSets = activeWorkoutLogs?.[ex.id] || [];
          const exDone = exSets.filter((s) => s && s.done).length;
          const exAllDone = exSets.length > 0 && exDone === exSets.length;
          const exMuscles = resolveExerciseCategories(ex.name, customExerciseMuscles);
          return (
            <View key={ex.id || idx} style={[styles.scrollExCard, exAllDone && styles.scrollExCardDone]}>
              <View style={styles.scrollExCardHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, flexWrap: 'wrap' }}>
                  <View style={styles.pagerIndexPill}>
                    <Text style={styles.pagerCounterText}>Exercise {idx + 1} / {exercises.length}</Text>
                  </View>
                  {exMuscles.length > 0 ? (
                    <View style={styles.pagerMuscleBadge}>
                      <Text style={styles.pagerMuscleText}>{exMuscles.slice(0, 2).join(' · ')}</Text>
                    </View>
                  ) : null}
                </View>
                <View style={[styles.scrollExSetCount, exAllDone && styles.scrollExSetCountDone]}>
                  {exAllDone ? (
                    <Ionicons name="checkmark-circle" size={12} color={THEME.success} style={{ marginRight: 4 }} />
                  ) : null}
                  <Text style={[styles.scrollExSetCountText, exAllDone && { color: THEME.success }]}>
                    {exDone}/{exSets.length}
                  </Text>
                </View>
              </View>
              {renderExercise(ex, idx)}
            </View>
          );
        })}

        <View style={[styles.pagerEndSlide, exercises.length > 0 && { marginTop: 12 }]}>
          <View style={styles.pagerEndHeader}>
            <Ionicons name={exercises.length > 0 ? 'flag-outline' : 'barbell-outline'} size={22} color={THEME.accent} />
            <Text style={styles.pagerEndTitle}>
              {exercises.length > 0 ? 'Finish Workout' : 'Start Adding Exercises'}
            </Text>
          </View>
          <Text style={styles.pagerEndSub}>
            {exercises.length > 0
              ? `${exercises.length} exercise${exercises.length === 1 ? '' : 's'} · ${completedSets}/${totalSets} sets checked`
              : 'Add your first exercise or jump back to pick a routine.'}
          </Text>

          {exercises.length > 0 ? (
            <>
              <Text style={styles.noteLabel}>Note (optional)</Text>
              <TextInput
                style={styles.noteInput}
                placeholder="How did the session feel?"
                placeholderTextColor={THEME.textMuted}
                multiline
                value={workoutNote}
                onChangeText={onChangeNote}
              />
              <TouchableOpacity style={[styles.primaryButton, { marginTop: 12 }]} onPress={onSaveWorkout}>
                <Text style={styles.primaryButtonText}>{saveLabel}</Text>
              </TouchableOpacity>
            </>
          ) : null}

          <TouchableOpacity
            style={[styles.pagerAddExBtn, { marginTop: 10 }]}
            onPress={onAddExercise}
          >
            <Ionicons name="add-circle-outline" size={18} color={THEME.text} style={{ marginRight: 6 }} />
            <Text style={styles.pagerAddExBtnText}>Add New Exercise</Text>
          </TouchableOpacity>

          {onCancel ? (
            <TouchableOpacity style={[styles.clearImpromptuBtn, { marginTop: 12, alignSelf: 'center' }]} onPress={onCancel}>
              <Text style={{ color: THEME.danger, fontSize: 12, fontWeight: '600' }}>{cancelLabel || 'Cancel'}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    );
  }

  const isFinishSlide = activeIndex >= exercises.length;
  const currentEx = !isFinishSlide ? exercises[activeIndex] : null;
  const nextEx = activeIndex + 1 < exercises.length ? exercises[activeIndex + 1] : null;
  const currentMuscles = currentEx ? resolveExerciseCategories(currentEx.name, customExerciseMuscles) : [];

  return (
    <View
      style={styles.pagerWrap}
      onTouchStart={(e) => {
        const t = e.nativeEvent?.touches?.[0];
        if (t) swipeStartRef.current = { x: t.pageX, y: t.pageY };
      }}
      onTouchEnd={(e) => {
        const start = swipeStartRef.current;
        const t = e.nativeEvent?.changedTouches?.[0];
        swipeStartRef.current = null;
        if (!start || !t) return;
        const dx = t.pageX - start.x;
        const dy = t.pageY - start.y;
        if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.6) {
          if (dx < 0 && activeIndex < totalPages - 1) goToPage(activeIndex + 1);
          else if (dx > 0 && activeIndex > 0) goToPage(activeIndex - 1);
        }
      }}
    >
      <View style={styles.pagerTopBar}>
        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, flexWrap: 'wrap' }}>
          <View style={styles.pagerIndexPill}>
            <Text style={styles.pagerCounterText}>
              {exercises.length === 0
                ? 'No exercises yet'
                : isFinishSlide
                  ? 'Wrap Up'
                  : `Exercise ${activeIndex + 1} / ${exercises.length}`}
            </Text>
          </View>
          {currentMuscles.length > 0 ? (
            <View style={styles.pagerMuscleBadge}>
              <Text style={styles.pagerMuscleText}>{currentMuscles.slice(0, 2).join(' · ')}</Text>
            </View>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <TouchableOpacity
            style={[styles.pagerNavBtn, activeIndex <= 0 && styles.pagerNavBtnDisabled]}
            disabled={activeIndex <= 0}
            onPress={() => goToPage(activeIndex - 1)}
          >
            <Ionicons name="chevron-back" size={16} color={activeIndex <= 0 ? THEME.textDim : THEME.text} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.pagerNavBtn, { marginLeft: 6 }, activeIndex >= totalPages - 1 && styles.pagerNavBtnDisabled]}
            disabled={activeIndex >= totalPages - 1}
            onPress={() => goToPage(activeIndex + 1)}
          >
            <Ionicons name="chevron-forward" size={16} color={activeIndex >= totalPages - 1 ? THEME.textDim : THEME.text} />
          </TouchableOpacity>
        </View>
      </View>

      {totalPages > 1 ? (
        <View style={styles.pagerDotsRow}>
          {exercises.map((ex, i) => {
            const sets = activeWorkoutLogs?.[ex.id] || [];
            const allDone = sets.length > 0 && sets.every((s) => s.done);
            const active = i === activeIndex;
            return (
              <TouchableOpacity
                key={ex.id || i}
                style={[
                  styles.pagerDotPill,
                  allDone && styles.pagerDotPillDone,
                  active && styles.pagerDotPillActive
                ]}
                onPress={() => goToPage(i)}
              >
                <Text style={[styles.pagerDotText, active && styles.pagerDotTextActive]}>{i + 1}</Text>
              </TouchableOpacity>
            );
          })}
          <TouchableOpacity
            style={[
              styles.pagerDotPill,
              styles.pagerDotFinish,
              isFinishSlide && styles.pagerDotPillActive
            ]}
            onPress={() => goToPage(exercises.length)}
          >
            <Ionicons name="checkmark-done" size={12} color={isFinishSlide ? '#FFF' : THEME.textMuted} />
          </TouchableOpacity>
        </View>
      ) : null}

      {!isFinishSlide && currentEx ? (
        <View>
          {renderExercise(currentEx, activeIndex)}
          <View style={styles.pagerFooterRow}>
            <TouchableOpacity
              style={[styles.pagerFooterBtn, activeIndex <= 0 && styles.pagerNavBtnDisabled]}
              disabled={activeIndex <= 0}
              onPress={() => goToPage(activeIndex - 1)}
            >
              <Ionicons name="arrow-back" size={14} color={activeIndex <= 0 ? THEME.textDim : THEME.textMuted} />
              <Text style={[styles.pagerFooterBtnText, activeIndex <= 0 && { color: THEME.textDim }]}>Previous</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.pagerFooterNextBtn}
              onPress={() => goToPage(activeIndex + 1)}
            >
              <Text style={styles.pagerFooterNextText} numberOfLines={1}>
                {nextEx ? `Next: ${nextEx.name}` : 'Finish & Save'}
              </Text>
              <Ionicons name="arrow-forward" size={14} color={THEME.accent} />
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View style={styles.pagerEndSlide}>
          <View style={styles.pagerEndHeader}>
            <Ionicons name={exercises.length > 0 ? 'flag-outline' : 'barbell-outline'} size={22} color={THEME.accent} />
            <Text style={styles.pagerEndTitle}>
              {exercises.length > 0 ? 'End of Workout' : 'Start Adding Exercises'}
            </Text>
          </View>
          <Text style={styles.pagerEndSub}>
            {exercises.length > 0
              ? `${exercises.length} exercise${exercises.length === 1 ? '' : 's'} · ${completedSets}/${totalSets} sets checked`
              : 'Add your first exercise or jump back to pick a routine.'}
          </Text>

          {exercises.length > 0 ? (
            <>
              <Text style={styles.noteLabel}>Note (optional)</Text>
              <TextInput
                style={styles.noteInput}
                placeholder="How did the session feel?"
                placeholderTextColor={THEME.textMuted}
                multiline
                value={workoutNote}
                onChangeText={onChangeNote}
              />
              <TouchableOpacity style={[styles.primaryButton, { marginTop: 12 }]} onPress={onSaveWorkout}>
                <Text style={styles.primaryButtonText}>{saveLabel}</Text>
              </TouchableOpacity>
            </>
          ) : null}

          <TouchableOpacity
            style={[styles.pagerAddExBtn, { marginTop: 10 }]}
            onPress={onAddExercise}
          >
            <Ionicons name="add-circle-outline" size={18} color={THEME.text} style={{ marginRight: 6 }} />
            <Text style={styles.pagerAddExBtnText}>Add New Exercise</Text>
          </TouchableOpacity>

          {onCancel ? (
            <TouchableOpacity style={[styles.clearImpromptuBtn, { marginTop: 12, alignSelf: 'center' }]} onPress={onCancel}>
              <Text style={{ color: THEME.danger, fontSize: 12, fontWeight: '600' }}>{cancelLabel || 'Cancel'}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )}
    </View>
  );
}

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error?.message || 'Unexpected render error' };
  }
  handleHardReload = async () => {
    try {
      if (typeof window !== 'undefined') {
        if ('caches' in window) {
          const keys = await window.caches.keys();
          await Promise.all(keys.map((k) => window.caches.delete(k)));
        }
        if (navigator?.serviceWorker?.getRegistrations) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.update().catch(() => {})));
        }
        window.location.reload();
        return;
      }
    } catch {}
    this.setState({ hasError: false, errorMessage: '' });
  };
  render() {
    if (this.state.hasError) {
      return (
        <View style={{ flex: 1, backgroundColor: THEME.bg, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <Text style={{ color: THEME.text, fontSize: 18, fontWeight: '800', marginBottom: 8 }}>Something went wrong</Text>
          <Text style={{ color: THEME.textMuted, fontSize: 13, textAlign: 'center', marginBottom: 18 }}>
            {this.state.errorMessage}
          </Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity
              style={{ backgroundColor: THEME.accent, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 10 }}
              onPress={this.handleHardReload}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Reload Update</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{ backgroundColor: THEME.surfaceLight, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: THEME.border }}
              onPress={() => this.setState({ hasError: false, errorMessage: '' })}
            >
              <Text style={{ color: THEME.text, fontWeight: '700' }}>Recover</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }
    return this.props.children;
  }
}

function KatTrackerApp() {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isWide = windowWidth >= 960;
  const isMedium = windowWidth >= 680 && windowWidth < 960;
  const [currentTab, setCurrentTab] = useState('today');
  const [todayPane, setTodayPane] = useState('workout'); // 'workout' | 'stats'
  const [historyPane, setHistoryPane] = useState('log'); // 'log' | 'prs'
  const [hoveredHeatmapDate, setHoveredHeatmapDate] = useState(null);
  const [routines, setRoutines] = useState([]);
  const [schedule, setSchedule] = useState(emptyWeekSchedule);
  const [scheduleWeekStart, setScheduleWeekStart] = useState(() => getLocalDateString(getWeekStartDate()));
  const [history, setHistory] = useState({});
  const [customExercisePool, setCustomExercisePool] = useState([]);
  const [customExerciseMuscles, setCustomExerciseMuscles] = useState({});
  const [prs, setPrs] = useState([]);
  const [loading, setLoading] = useState(true);

  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerActive, setTimerActive] = useState(false);
  const [timerDuration, setTimerDuration] = useState(180);

  const [isGymDayChecked, setIsGymDayChecked] = useState(false);
  const [activeWorkoutLogs, _setActiveWorkoutLogs] = useState({});
  const activeWorkoutLogsRef = useRef({});
  const setActiveWorkoutLogs = useCallback((updater) => {
    _setActiveWorkoutLogs((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      activeWorkoutLogsRef.current = next || {};
      return next;
    });
  }, []);
  const [impromptuRoutine, setImpromptuRoutine] = useState(null);
  const [isEditingSavedWorkout, setIsEditingSavedWorkout] = useState(false);
  const [editingSessionIndex, setEditingSessionIndex] = useState(null);
  const [editingHistoryDate, setEditingHistoryDate] = useState(null);
  const [workoutNote, setWorkoutNote] = useState('');
  const [sessionExtraExercises, setSessionExtraExercises] = useState([]);
  const [workoutStartedAt, setWorkoutStartedAt] = useState(null);
  const [workoutElapsedSeconds, setWorkoutElapsedSeconds] = useState(0);
  // Routine id the active logs were last initialized for (lets a restored draft survive the init effect)
  const routineInitIdRef = useRef(null);
  const workoutPagerRef = useRef(null);
  const [activePagerIndex, setActivePagerIndex] = useState(0);

  const [isSpontaneousMode, setIsSpontaneousMode] = useState(false);
  const [spontaneousTitle, setSpontaneousTitle] = useState('Spontaneous Session');
  const [spontaneousExercises, setSpontaneousExercises] = useState([]);
  const [spontaneousExInput, setSpontaneousExInput] = useState('');
  const [spontaneousSetsInput, setSpontaneousSetsInput] = useState(String(DEFAULT_SETS));
  const [showSpontaneousSuggestions, setShowSpontaneousSuggestions] = useState(false);
  const [addWorkoutExModalVisible, setAddWorkoutExModalVisible] = useState(false);
  const [musclePickerTarget, setMusclePickerTarget] = useState(null);
  const [musclePickerSelected, setMusclePickerSelected] = useState([]);
  const [musclePickerExpanded, setMusclePickerExpanded] = useState(null);
  const [rirPickerTarget, setRirPickerTarget] = useState(null);
  const [expandedRecoveryGroups, setExpandedRecoveryGroups] = useState({});
  const [expandedWeeklyGroups, setExpandedWeeklyGroups] = useState({});

  const [prModalVisible, setPrModalVisible] = useState(false);
  const [newPrExName, setNewPrExName] = useState('');
  const [newPrWeight, setNewPrWeight] = useState('');
  const [showPrSuggestions, setShowPrSuggestions] = useState(false);
  const [prSearchQuery, setPrSearchQuery] = useState('');

  const [routineModalVisible, setRoutineModalVisible] = useState(false);
  const [editingRoutineId, setEditingRoutineId] = useState(null);
  const [newRoutineName, setNewRoutineName] = useState('');
  const [newRoutineColor, setNewRoutineColor] = useState('Blue');
  const [newRoutineExercises, setNewRoutineExercises] = useState([]);

  const [exInput, setExInput] = useState('');
  const [exSetsInput, setExSetsInput] = useState(String(DEFAULT_SETS));
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [schedulerModalVisible, setSchedulerModalVisible] = useState(false);
  const [selectedScheduleDay, setSelectedScheduleDay] = useState(null);

  const [historyModalVisible, setHistoryModalVisible] = useState(false);
  const [selectedHistoryDate, setSelectedHistoryDate] = useState(null);
  const [historyNoteEdits, setHistoryNoteEdits] = useState({});
  const [exerciseChartVisible, setExerciseChartVisible] = useState(false);
  const [selectedExerciseChartName, setSelectedExerciseChartName] = useState(null);

  const [recoveryWindows, setRecoveryWindows] = useState(DEFAULT_RECOVERY_HOURS);
  const [recoverySettingsVisible, setRecoverySettingsVisible] = useState(false);

  const [supplements, setSupplements] = useState([]); // empty by default
  const [supplementLog, setSupplementLog] = useState({}); // { date: { suppId: true } }
  const [suppModalVisible, setSuppModalVisible] = useState(false);
  const [editingSuppId, setEditingSuppId] = useState(null);
  const [suppNameInput, setSuppNameInput] = useState('');
  const [suppDoseInput, setSuppDoseInput] = useState('');
  const [showSuppSuggestions, setShowSuppSuggestions] = useState(false);

  const [sleepLog, setSleepLog] = useState({}); // { date: { bed: '23:30', wake: '07:00' } }
  const [weightLog, setWeightLog] = useState({}); // { date: number }
  const [sleepBedInput, setSleepBedInput] = useState('');
  const [sleepWakeInput, setSleepWakeInput] = useState('');
  const [weightInput, setWeightInput] = useState('');
  const [proteinGoal, setProteinGoal] = useState(DEFAULT_PROTEIN_GOAL);
  const [proteinLog, setProteinLog] = useState({}); // { date: grams }
  const [proteinInput, setProteinInput] = useState('');

  const [monthlyPhotos, setMonthlyPhotos] = useState({}); // { 'YYYY-MM': { photos: [{id, uri}], savedAt } }
  const [photoPromptMonth, setPhotoPromptMonth] = useState(null);
  const [monthlyCompareVisible, setMonthlyCompareVisible] = useState(false);
  const [monthlyCaptureVisible, setMonthlyCaptureVisible] = useState(false);
  const [weeklyReportVisible, setWeeklyReportVisible] = useState(false);
  const [albumVisible, setAlbumVisible] = useState(false);
  const [compareMonthKey, setCompareMonthKey] = useState(null); // previous month being compared
  const [captureMonthKey, setCaptureMonthKey] = useState(null);
  const [photoPicking, setPhotoPicking] = useState(false);
  const [prBanner, setPrBanner] = useState(null);
  const [profileVisible, setProfileVisible] = useState(false);
  const [strengthRanksModalVisible, setStrengthRanksModalVisible] = useState(false);
  const [lastImportBanner, setLastImportBanner] = useState('');
  const [importMeta, setImportMeta] = useState(null);
  const [importWelcomeVisible, setImportWelcomeVisible] = useState(false);
  const [importWelcomeData, setImportWelcomeData] = useState(null);
  const pendingImportWelcomeRef = useRef(false);
  const [restConfirmVisible, setRestConfirmVisible] = useState(false);
  const [updateLogVisible, setUpdateLogVisible] = useState(false);
  const [cat, setCat] = useState(defaultCat());
  const [monsterState, setMonsterState] = useState(defaultMonsterState());
  const [prCoinBank, setPrCoinBank] = useState({ best: { bench: 0, squat: 0, deadlift: 0 }, coins: 0 });
  const [monsterPackVisible, setMonsterPackVisible] = useState(false);

  const [monsterPackIsReward, setMonsterPackIsReward] = useState(false);
  const [, setThemeVersion] = useState(0);
  const [logLimit, setLogLimit] = useState(25);
  const [completeData, setCompleteData] = useState(null);
  const [weeklyGoal, setWeeklyGoal] = useState(4);

  // Patch 2.0: Cloud Auth, Sync, Profile/Kat/Friends & Live Workout Mode state
  const [authUser, setAuthUser] = useState(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [cloudProfile, setCloudProfile] = useState(null);
  const [cloudHydrated, setCloudHydrated] = useState(false);
  const [syncStatus, setSyncStatus] = useState('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [profileSubTab, setProfileSubTab] = useState('profile');
  const [friends, setFriends] = useState([]);
  const [incomingRequests, setIncomingRequests] = useState([]);
  const [outgoingRequests, setOutgoingRequests] = useState([]);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [adminOverrides, setAdminOverrides] = useState({});
  const [adminStudioVisible, setAdminStudioVisible] = useState(false);
  const [adminMoodOverride, setAdminMoodOverride] = useState(null);
  const [workoutViewMode, setWorkoutViewMode] = useState('step');

  const [unilateralOverrides, setUnilateralOverrides] = useState({});
  const [sessionExerciseSwaps, setSessionExerciseSwaps] = useState({});
  const [switchExModalVisible, setSwitchExModalVisible] = useState(false);
  const [switchExTarget, setSwitchExTarget] = useState(null);
  const [switchExSearch, setSwitchExSearch] = useState('');

  const cloudHydratedRef = useRef(false);
  const lastLoadedUserIdRef = useRef(null);
  const syncTimerRef = useRef(null);
  const lastLiveStatusRef = useRef(null);
  const liveWorkoutAnchorRef = useRef(null);

  // Rest timer
  useEffect(() => {
    if (!timerActive) return undefined;

    if (timerSeconds <= 0) {
      setTimerActive(false);
      try {
        if (Platform.OS !== 'web') {
          Vibration.vibrate([0, 400, 200, 400]);
        }
      } catch (e) {
        // ignore vibration failures
      }
      Alert.alert('Rest over', 'Time for your next set.');
      return undefined;
    }

    const id = setTimeout(() => {
      setTimerSeconds((prev) => prev - 1);
    }, 1000);
    return () => clearTimeout(id);
  }, [timerActive, timerSeconds]);

  const getLiveWorkoutSeconds = () => (
    workoutStartedAt
      ? Math.max(0, Math.floor((Date.now() - workoutStartedAt) / 1000))
      : workoutElapsedSeconds
  );

  useEffect(() => {
    loadData();
    AsyncStorage.getItem('@kat_tracker_weekly_goal_v1')
      .then((v) => { const n = parseInt(v, 10); if (n >= 1 && n <= 7) setWeeklyGoal(n); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthReady(true);
      return undefined;
    }
    let mounted = true;
    supabase.auth.getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setAuthUser(data?.session?.user || null);
        setAuthReady(true);
      })
      .catch(() => {
        if (mounted) setAuthReady(true);
      });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const nextUser = session?.user || null;
      setAuthUser(nextUser);
      if (!nextUser) {
        cloudHydratedRef.current = false;
        lastLoadedUserIdRef.current = null;
        setCloudProfile(null);
        setFriends([]);
        setIncomingRequests([]);
        setOutgoingRequests([]);
      }
    });
    return () => {
      mounted = false;
      sub?.subscription?.unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (!prBanner) return undefined;
    const id = setTimeout(() => setPrBanner(null), 3800);
    return () => clearTimeout(id);
  }, [prBanner]);

  const changeWeeklyGoal = (delta) => {
    const next = Math.min(7, Math.max(1, weeklyGoal + delta));
    setWeeklyGoal(next);
    haptic(8);
    AsyncStorage.setItem('@kat_tracker_weekly_goal_v1', String(next)).catch(() => {});
  };

  const weeklyStats = useMemo(() => getWeeklyStats(history, 8), [history]);
  const weeklyMaxVolume = Math.max(1, ...weeklyStats.map((w) => w.volume));
  const daysThisWeek = weeklyStats[weeklyStats.length - 1]?.days || 0;

  const recordsCache = useMemo(() => ({}), [history]);
  const getRecords = (name) => {
    const k = (name || '').toLowerCase();
    if (!(k in recordsCache)) recordsCache[k] = getExerciseRecords(history, name);
    return recordsCache[k];
  };

  const handleThemeChange = (key) => {
    if (!applyTheme(key)) return;
    Object.assign(styles, buildStyles());
    rebuildProfileStyles();
    rebuildStrengthRankStyles();
    rebuildImportStyles();
    setThemeVersion((v) => v + 1);
  };

  const handleChangeWorkoutViewMode = (mode) => {
    const normalized = mode === 'scroll' ? 'scroll' : 'step';
    setWorkoutViewMode(normalized);
    saveData(STORAGE_KEYS.WORKOUT_VIEW_MODE, normalized);
  };
  const handlePR = (name, set) => {
    setPrBanner({
      id: Date.now(),
      title: 'NEW PR!',
      sub: `${name} · ${formatCommaDecimal(set.weight, 2)} kg × ${formatCommaDecimal(set.reps, 2)} (est. 1RM ${fmtKg(calcE1RM(set.weight, set.reps))} kg)`
    });
  };

  const loadData = async () => {
    try {
      const [
        storedRoutines,
        storedSchedule,
        storedHistory,
        storedCustomEx,
        storedCustomMuscles,
        storedPrs,
        storedRecoveryWindows,
        storedSupplements,
        storedSupplementLog,
        storedSleepLog,
        storedWeightLog,
        storedProteinGoal,
        storedProteinLog,
        storedMonthlyPhotos,
        storedPhotoPromptMonth,
        storedCat,
        storedMonster,
        storedPrCoins,
        storedUpdateVer,
        storedImportMeta,
        draft
      ] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.ROUTINES),
        AsyncStorage.getItem(STORAGE_KEYS.SCHEDULE),
        AsyncStorage.getItem(STORAGE_KEYS.HISTORY),
        AsyncStorage.getItem(STORAGE_KEYS.CUSTOM_EX_POOL),
        AsyncStorage.getItem(STORAGE_KEYS.CUSTOM_EX_MUSCLES),
        AsyncStorage.getItem(STORAGE_KEYS.PRS),
        AsyncStorage.getItem(STORAGE_KEYS.RECOVERY_WINDOWS),
        AsyncStorage.getItem(STORAGE_KEYS.SUPPLEMENTS),
        AsyncStorage.getItem(STORAGE_KEYS.SUPPLEMENT_LOG),
        AsyncStorage.getItem(STORAGE_KEYS.SLEEP_LOG),
        AsyncStorage.getItem(STORAGE_KEYS.WEIGHT_LOG),
        AsyncStorage.getItem(STORAGE_KEYS.PROTEIN_GOAL),
        AsyncStorage.getItem(STORAGE_KEYS.PROTEIN_LOG),
        AsyncStorage.getItem(STORAGE_KEYS.MONTHLY_PHOTOS),
        AsyncStorage.getItem(STORAGE_KEYS.PHOTO_PROMPT_MONTH),
        AsyncStorage.getItem(STORAGE_KEYS.CAT),
        AsyncStorage.getItem(STORAGE_KEYS.MONSTER),
        AsyncStorage.getItem(STORAGE_KEYS.PR_COINS),
        AsyncStorage.getItem(STORAGE_KEYS.UPDATE_LOG_VERSION),
        AsyncStorage.getItem(STORAGE_KEYS.IMPORT_META),
        readActiveWorkoutDraft()
      ]);

      if (storedRoutines) setRoutines(JSON.parse(storedRoutines));
      const currentWeekKey = getLocalDateString(getWeekStartDate());
      if (storedSchedule) {
        const parsedSched = JSON.parse(storedSchedule);
        if (parsedSched && parsedSched.weekStart === currentWeekKey && parsedSched.days) {
          setSchedule({ ...emptyWeekSchedule(), ...parsedSched.days });
          setScheduleWeekStart(currentWeekKey);
        } else {
          const fresh = emptyWeekSchedule();
          setSchedule(fresh);
          setScheduleWeekStart(currentWeekKey);
          saveData(STORAGE_KEYS.SCHEDULE, { weekStart: currentWeekKey, days: fresh });
        }
      }
      const parsedHistoryObj = storedHistory ? JSON.parse(storedHistory) : {};
      if (storedHistory) setHistory(parsedHistoryObj);
      if (storedCustomEx) setCustomExercisePool(JSON.parse(storedCustomEx));
      if (storedCustomMuscles) setCustomExerciseMuscles(JSON.parse(storedCustomMuscles));
      const parsedPrs = storedPrs ? JSON.parse(storedPrs) : [];
      if (storedPrs) setPrs(parsedPrs);
      if (storedPrCoins) {
        const parsedBank = JSON.parse(storedPrCoins);
        setPrCoinBank({
          best: { bench: 0, squat: 0, deadlift: 0, ...(parsedBank?.best || {}) },
          coins: Math.max(0, parseInt(parsedBank?.coins, 10) || 0)
        });
      } else {
        const best = { bench: 0, squat: 0, deadlift: 0 };
        parsedPrs.forEach((pr) => {
          const lift = matchBig3Lift(pr.exercise);
          const w = parseDecimal(pr.weight, 0);
          if (lift && w > best[lift]) best[lift] = w;
        });
        const initialCoins = Math.floor(best.bench) + Math.floor(best.squat) + Math.floor(best.deadlift);
        const seededBank = { best, coins: initialCoins };
        setPrCoinBank(seededBank);
        saveData(STORAGE_KEYS.PR_COINS, seededBank);
      }
      if (storedRecoveryWindows) {
        setRecoveryWindows({ ...DEFAULT_RECOVERY_HOURS, ...JSON.parse(storedRecoveryWindows) });
      }
      if (storedSupplements) setSupplements(JSON.parse(storedSupplements));
      if (storedSupplementLog) setSupplementLog(JSON.parse(storedSupplementLog));
      if (storedSleepLog) {
        const parsedSleep = JSON.parse(storedSleepLog);
        setSleepLog(parsedSleep);
        const todaySleep = parsedSleep[getLocalDateString()];
        if (todaySleep) {
          setSleepBedInput(todaySleep.bed || '');
          setSleepWakeInput(todaySleep.wake || '');
        }
      }
      if (storedWeightLog) {
        const parsedWeight = JSON.parse(storedWeightLog);
        setWeightLog(parsedWeight);
        const todayWeight = parsedWeight[getLocalDateString()];
        if (todayWeight != null) setWeightInput(String(todayWeight).replace('.', ','));
      }
      if (storedProteinGoal) {
        const g = parseInt(JSON.parse(storedProteinGoal), 10);
        if (!Number.isNaN(g) && g > 0) setProteinGoal(g);
      }
      if (storedProteinLog) {
        const parsedProtein = JSON.parse(storedProteinLog);
        setProteinLog(parsedProtein);
        const todayProtein = parsedProtein[getLocalDateString()];
        if (todayProtein != null) setProteinInput(String(todayProtein));
      }
      if (storedMonthlyPhotos) setMonthlyPhotos(JSON.parse(storedMonthlyPhotos));
      if (storedPhotoPromptMonth) setPhotoPromptMonth(JSON.parse(storedPhotoPromptMonth));
      if (storedCat) setCat(sanitizeCat(JSON.parse(storedCat)));
      if (storedMonster) setMonsterState(sanitizeMonsterState(JSON.parse(storedMonster)));
      try {
        const storedAdminOv = await AsyncStorage.getItem(STORAGE_KEYS.ADMIN_OVERRIDES);
        if (storedAdminOv) setAdminOverrides(JSON.parse(storedAdminOv) || {});
      } catch {}
      try {
        const storedViewMode = await AsyncStorage.getItem(STORAGE_KEYS.WORKOUT_VIEW_MODE);
        if (storedViewMode) {
          const parsedViewMode = JSON.parse(storedViewMode);
          if (parsedViewMode === 'scroll' || parsedViewMode === 'step') {
            setWorkoutViewMode(parsedViewMode);
          }
        }
      } catch {}

      const parsedUpdateVer = storedUpdateVer ? JSON.parse(storedUpdateVer) : null;
      const hasExistingUser = !!(storedRoutines || storedHistory || storedPrs || storedCat || storedMonster || parsedUpdateVer);
      let showingUpdateModal = false;
      if (!hasExistingUser) {
        saveData(STORAGE_KEYS.UPDATE_LOG_VERSION, CURRENT_UPDATE.id);
      } else if (parsedUpdateVer !== CURRENT_UPDATE.id) {
        setUpdateLogVisible(true);
        showingUpdateModal = true;
      }

      // Check for imported workout data so returning importers see a clean startup summary popup
      const parsedImportMeta = storedImportMeta ? JSON.parse(storedImportMeta) : null;
      if (parsedImportMeta) setImportMeta(parsedImportMeta);

      let importedWorkouts = 0;
      let importedSets = 0;
      const importedSources = new Set();
      const importedExerciseSet = new Set();
      Object.keys(parsedHistoryObj || {}).forEach((dStr) => {
        const dayEntry = parsedHistoryObj[dStr];
        const sessList = !dayEntry ? [] : (Array.isArray(dayEntry) ? dayEntry : [dayEntry]);
        sessList.forEach((sess) => {
          if (!sess || !sess.importedFrom) return;
          importedWorkouts += 1;
          importedSources.add(String(sess.importedFrom).toUpperCase());
          (sess.exercises || []).forEach((ex) => {
            if (ex?.name) importedExerciseSet.add(ex.name);
            (ex?.sets || []).forEach((st) => {
              if ((parseDecimal(st?.weight, 0) > 0) || (parseDecimal(st?.reps, 0) > 0)) {
                importedSets += 1;
              }
            });
          });
        });
      });

      const hasImportedData = importedWorkouts > 0 || (parsedImportMeta?.workoutsCount || 0) > 0;
      const shouldShowImportPopup =
        hasImportedData &&
        (parsedImportMeta?.popupPending === true ||
          parsedImportMeta?.popupVersion !== IMPORT_POPUP_VERSION);

      if (shouldShowImportPopup) {
        setImportWelcomeData({
          importedWorkouts: importedWorkouts || parsedImportMeta?.workoutsCount || 0,
          importedSets: importedSets || parsedImportMeta?.totalSets || 0,
          uniqueExercises: importedExerciseSet.size,
          sourcesLabel:
            importedSources.size > 0
              ? Array.from(importedSources).join(' & ')
              : (parsedImportMeta?.sourceLabel || 'Hevy / Liftoff'),
          lastAddedExercises: parsedImportMeta?.addedExercises || 0,
        });
        if (showingUpdateModal) {
          pendingImportWelcomeRef.current = true;
        } else {
          setImportWelcomeVisible(true);
        }
      }

      if (draft) {
        // Tell the routine-init effect this routine's logs are already populated
        routineInitIdRef.current = draft.routineId ?? null;
        setActiveWorkoutLogs(draft.activeWorkoutLogs || {});
        setImpromptuRoutine(draft.impromptuRoutine || null);
        setIsGymDayChecked(!!draft.isGymDayChecked);
        setIsSpontaneousMode(!!draft.isSpontaneousMode);
        setSpontaneousExercises(Array.isArray(draft.spontaneousExercises) ? draft.spontaneousExercises : []);
        setSessionExtraExercises(Array.isArray(draft.sessionExtraExercises) ? draft.sessionExtraExercises : []);
        setIsEditingSavedWorkout(!!draft.isEditingSavedWorkout);
        setEditingSessionIndex(draft.editingSessionIndex ?? null);
        setEditingHistoryDate(draft.editingHistoryDate ?? null);
        setWorkoutNote(draft.workoutNote || '');
        setUnilateralOverrides(draft.unilateralOverrides && typeof draft.unilateralOverrides === 'object' ? draft.unilateralOverrides : {});
        setSessionExerciseSwaps(draft.sessionExerciseSwaps && typeof draft.sessionExerciseSwaps === 'object' ? draft.sessionExerciseSwaps : {});
        if (draft.workoutStartedAt) {
          // Clock is timestamp-based, so it resumes with the real elapsed time
          setWorkoutStartedAt(draft.workoutStartedAt);
        } else {
          setWorkoutElapsedSeconds(parseInt(draft.workoutElapsedSeconds, 10) || 0);
        }
      }
    } catch (e) {
      Alert.alert('Error', 'Could not load your saved data.');
    } finally {
      setLoading(false);
    }
  };

  const saveData = async (key, data) => {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(data));
    } catch (e) {
      Alert.alert('Save Error', 'Could not save. Please try again.');
    }
  };

  const buildFullStateSnapshot = () => ({
    routines,
    schedule,
    scheduleWeekStart,
    history,
    customExercisePool,
    customExerciseMuscles,
    prs,
    recoveryWindows,
    supplements,
    supplementLog,
    sleepLog,
    weightLog,
    proteinGoal,
    proteinLog,
    monthlyPhotos,
    photoPromptMonth,
    cat,
    monsterState,
    prCoinBank,
    weeklyGoal,
    importMeta,
    adminOverrides,
    workoutViewMode,
  });

  const applyFullStateSnapshot = async (snap) => {
    if (!snap || typeof snap !== 'object') return;
    if (Array.isArray(snap.routines)) {
      setRoutines(snap.routines);
      await saveData(STORAGE_KEYS.ROUTINES, snap.routines);
    }
    if (snap.schedule) {
      const wk = snap.scheduleWeekStart || getLocalDateString(getWeekStartDate());
      const mergedSched = { ...emptyWeekSchedule(), ...snap.schedule };
      setSchedule(mergedSched);
      setScheduleWeekStart(wk);
      await saveData(STORAGE_KEYS.SCHEDULE, { weekStart: wk, days: mergedSched });
    }
    if (snap.history) {
      setHistory(snap.history);
      await saveData(STORAGE_KEYS.HISTORY, snap.history);
    }
    if (Array.isArray(snap.customExercisePool)) {
      setCustomExercisePool(snap.customExercisePool);
      await saveData(STORAGE_KEYS.CUSTOM_EX_POOL, snap.customExercisePool);
    }
    if (snap.customExerciseMuscles) {
      setCustomExerciseMuscles(snap.customExerciseMuscles);
      await saveData(STORAGE_KEYS.CUSTOM_EX_MUSCLES, snap.customExerciseMuscles);
    }
    if (Array.isArray(snap.prs)) {
      setPrs(snap.prs);
      await saveData(STORAGE_KEYS.PRS, snap.prs);
    }
    if (snap.recoveryWindows) {
      const rw = { ...DEFAULT_RECOVERY_HOURS, ...snap.recoveryWindows };
      setRecoveryWindows(rw);
      await saveData(STORAGE_KEYS.RECOVERY_WINDOWS, rw);
    }
    if (Array.isArray(snap.supplements)) {
      setSupplements(snap.supplements);
      await saveData(STORAGE_KEYS.SUPPLEMENTS, snap.supplements);
    }
    if (snap.supplementLog) {
      setSupplementLog(snap.supplementLog);
      await saveData(STORAGE_KEYS.SUPPLEMENT_LOG, snap.supplementLog);
    }
    if (snap.sleepLog) {
      setSleepLog(snap.sleepLog);
      await saveData(STORAGE_KEYS.SLEEP_LOG, snap.sleepLog);
    }
    if (snap.weightLog) {
      setWeightLog(snap.weightLog);
      await saveData(STORAGE_KEYS.WEIGHT_LOG, snap.weightLog);
    }
    if (snap.proteinGoal) {
      setProteinGoal(snap.proteinGoal);
      await saveData(STORAGE_KEYS.PROTEIN_GOAL, snap.proteinGoal);
    }
    if (snap.proteinLog) {
      setProteinLog(snap.proteinLog);
      await saveData(STORAGE_KEYS.PROTEIN_LOG, snap.proteinLog);
    }
    if (snap.monthlyPhotos) {
      setMonthlyPhotos(snap.monthlyPhotos);
      await saveData(STORAGE_KEYS.MONTHLY_PHOTOS, snap.monthlyPhotos);
    }
    if (snap.photoPromptMonth) {
      setPhotoPromptMonth(snap.photoPromptMonth);
      await saveData(STORAGE_KEYS.PHOTO_PROMPT_MONTH, snap.photoPromptMonth);
    }
    if (snap.cat) {
      const cleanCat = sanitizeCat(snap.cat);
      setCat(cleanCat);
      await saveData(STORAGE_KEYS.CAT, cleanCat);
    }
    if (snap.monsterState) {
      const cleanMonster = sanitizeMonsterState(snap.monsterState);
      setMonsterState(cleanMonster);
      await saveData(STORAGE_KEYS.MONSTER, cleanMonster);
    }
    if (snap.prCoinBank) {
      setPrCoinBank(snap.prCoinBank);
      await saveData(STORAGE_KEYS.PR_COINS, snap.prCoinBank);
    }
    if (snap.weeklyGoal >= 1 && snap.weeklyGoal <= 7) {
      setWeeklyGoal(snap.weeklyGoal);
      AsyncStorage.setItem('@kat_tracker_weekly_goal_v1', String(snap.weeklyGoal)).catch(() => {});
    }
    if (snap.importMeta) {
      setImportMeta(snap.importMeta);
      await saveData(STORAGE_KEYS.IMPORT_META, snap.importMeta);
    }
    if (snap.adminOverrides && typeof snap.adminOverrides === 'object') {
      setAdminOverrides(snap.adminOverrides);
      await saveData(STORAGE_KEYS.ADMIN_OVERRIDES, snap.adminOverrides);
    }
    if (snap.workoutViewMode === 'scroll' || snap.workoutViewMode === 'step') {
      setWorkoutViewMode(snap.workoutViewMode);
      await saveData(STORAGE_KEYS.WORKOUT_VIEW_MODE, snap.workoutViewMode);
    }
  };

  const getLatestWorkoutIso = (historyObj = {}) => {
    let latestMs = 0;
    Object.keys(historyObj || {}).forEach((dStr) => {
      getSessionsForDate(historyObj, dStr).forEach((s) => {
        if (!s || sessionIsRest(s)) return;
        const ts = s.startedAt || s.timestamp || Date.parse(`${dStr}T12:00:00Z`) || 0;
        if (ts > latestMs) latestMs = ts;
      });
    });
    return latestMs > 0 ? new Date(latestMs).toISOString() : null;
  };

  const refreshFriendsState = useCallback(async () => {
    if (!isSupabaseConfigured || !authUser?.id) return;
    setLoadingFriends(true);
    try {
      const res = await fetchFriendsAndRequests(authUser.id);
      setFriends(res.friends || []);
      setIncomingRequests(res.incoming || []);
      setOutgoingRequests(res.outgoing || []);
    } catch (e) {
      // ignore transient network errors
    } finally {
      setLoadingFriends(false);
    }
  }, [authUser?.id]);

  const currentActiveRoutine = useMemo(() => {
    if (impromptuRoutine) {
      return routines.find(r => r.id === impromptuRoutine.id) || impromptuRoutine;
    }
    const day = getTodayDayName();
    const scheduledId = schedule[day];
    return routines.find(r => r.id === scheduledId) || null;
  }, [schedule, routines, impromptuRoutine]);

  const isCurrentlyWorkingOut = !isEditingSavedWorkout && (isGymDayChecked || isSpontaneousMode || !!workoutStartedAt);
  const activeWorkoutTitle = isCurrentlyWorkingOut
    ? (isSpontaneousMode
        ? (String(spontaneousTitle || '').trim() || 'Spontaneous Session')
        : (String(currentActiveRoutine?.name || '').trim() || 'Workout'))
    : null;

  if (isCurrentlyWorkingOut) {
    if (workoutStartedAt) {
      liveWorkoutAnchorRef.current = workoutStartedAt;
    } else if (!liveWorkoutAnchorRef.current) {
      liveWorkoutAnchorRef.current = workoutElapsedSeconds > 0
        ? (Date.now() - (workoutElapsedSeconds * 1000))
        : Date.now();
    }
  } else {
    liveWorkoutAnchorRef.current = null;
  }

  const runCloudSyncWithState = async (userObj, usernameVal, stateSnap) => {
    if (!isSupabaseConfigured || !userObj?.id) return;
    setSyncStatus('syncing');
    try {
      const snapWeights = Object.values(stateSnap.weightLog || {});
      const latestBW = snapWeights.length ? snapWeights[snapWeights.length - 1] : null;
      const baseProf = computeProfile(stateSnap.history, {
        sleepLog: stateSnap.sleepLog,
        weightLog: stateSnap.weightLog,
        proteinLog: stateSnap.proteinLog,
        bodyWeight: latestBW,
        catNamed: !!stateSnap.cat?.name,
        catItems: (stateSnap.cat?.owned || []).length,
        monsterCollection: stateSnap.monsterState?.collection,
        monsterHoloCollection: stateSnap.monsterState?.holoCollection,
        prs: stateSnap.prs,
        customExerciseMuscles: stateSnap.customExerciseMuscles,
        resolveExerciseCategory: resolveExerciseCategories,
      });
      const computedProf = applyAdminProfileOverrides(baseProf, stateSnap.adminOverrides);
      const workoutRows = buildWorkoutRowsForCloud(userObj.id, stateSnap.history);
      const anchorMs = isCurrentlyWorkingOut ? (workoutStartedAt || liveWorkoutAnchorRef.current || Date.now()) : null;
      await syncFullStateToCloud({
        userId: userObj.id,
        username: usernameVal,
        fullState: stateSnap,
        profileSummary: computedProf,
        workoutRows,
        liveStatus: {
          isWorkingOut: isCurrentlyWorkingOut,
          currentWorkoutName: activeWorkoutTitle,
          lastWorkoutAt: getLatestWorkoutIso(stateSnap.history),
          currentWorkoutStartedAt: anchorMs ? new Date(anchorMs).toISOString() : null,
        },
      });
      setSyncStatus('synced');
      setLastSyncedAt(Date.now());
    } catch (e) {
      setSyncStatus('error');
    }
  };

  useEffect(() => {
    if (!isSupabaseConfigured || !authReady || loading || !authUser?.id) return;
    if (lastLoadedUserIdRef.current === authUser.id) return;
    lastLoadedUserIdRef.current = authUser.id;

    let cancelled = false;
    (async () => {
      try {
        const localSnap = buildFullStateSnapshot();
        const bundle = await fetchCloudBundle(authUser.id);
        if (cancelled) return;

        const cloudProf = bundle?.profileRow || null;
        if (cloudProf) setCloudProfile(cloudProf);

        const resolvedUsername =
          cloudProf?.username ||
          authUser.user_metadata?.username ||
          String(authUser.email || '').split('@')[0] ||
          'lifter';

        const ownerKey = '@kat_tracker_owner_user_id';
        const storedOwnerId = await AsyncStorage.getItem(ownerKey);
        const migratedFlagKey = `@kat_tracker_cloud_migrated_${authUser.id}`;

        const cloudState = bundle?.userDataRow?.state || null;
        const isDifferentUserCache = Boolean(storedOwnerId && storedOwnerId !== authUser.id);

        // Safety net: keep a full copy of this device's pre-cloud data that is never overwritten.
        try {
          const hasLocalProgress =
            Object.keys(localSnap.history || {}).length > 0 ||
            (localSnap.routines || []).length > 0 ||
            (localSnap.prs || []).length > 0;
          if (hasLocalProgress) {
            const backupKey = storedOwnerId
              ? `@kat_tracker_local_backup_${storedOwnerId}`
              : '@kat_tracker_pre_cloud_backup_v1';
            const existingBackup = await AsyncStorage.getItem(backupKey);
            if (!existingBackup || isDifferentUserCache) {
              await AsyncStorage.setItem(
                backupKey,
                JSON.stringify({ savedAt: Date.now(), snapshot: { ...localSnap, monthlyPhotos: {} } })
              );
            }
          }
        } catch (backupErr) { /* backup is best-effort */ }
        let finalSnap = isDifferentUserCache ? {
          routines: [],
          schedule: emptyWeekSchedule(),
          scheduleWeekStart: getLocalDateString(getWeekStartDate()),
          history: {},
          customExercisePool: [],
          customExerciseMuscles: {},
          prs: [],
          recoveryWindows: DEFAULT_RECOVERY_HOURS,
          supplements: [],
          supplementLog: {},
          sleepLog: {},
          weightLog: {},
          proteinGoal: DEFAULT_PROTEIN_GOAL,
          proteinLog: {},
          monthlyPhotos: {},
          photoPromptMonth: null,
          cat: defaultCat(),
          monsterState: defaultMonsterState(),
          prCoinBank: { best: { bench: 0, squat: 0, deadlift: 0 }, coins: 0 },
          weeklyGoal: 4,
          importMeta: null,
        } : localSnap;

        if (cloudState && Object.keys(cloudState).length > 0) {
          if (isDifferentUserCache) {
            finalSnap = cloudState;
            await applyFullStateSnapshot(cloudState);
          } else {
            const { merged } = mergeLocalAndCloudStates(localSnap, cloudState);
            finalSnap = merged;
            await applyFullStateSnapshot(merged);
          }
        } else if (isDifferentUserCache) {
          await applyFullStateSnapshot(finalSnap);
        }

        await runCloudSyncWithState(authUser, resolvedUsername, finalSnap);
        await AsyncStorage.setItem(ownerKey, authUser.id);
        await AsyncStorage.setItem(migratedFlagKey, '1');
        if (!cancelled) {
          cloudHydratedRef.current = true;
          setCloudHydrated(true);
          const freshBundle = await fetchCloudBundle(authUser.id);
          if (!cancelled && freshBundle?.profileRow) {
            setCloudProfile(freshBundle.profileRow);
          }
          refreshFriendsState();
        }
      } catch (e) {
        cloudHydratedRef.current = true;
        if (!cancelled) setCloudHydrated(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [loading, authReady, authUser?.id]);

  // Periodically refresh friends & incoming request count while signed in
  useEffect(() => {
    if (!isSupabaseConfigured || !authUser?.id) return undefined;
    const intervalId = setInterval(() => {
      refreshFriendsState();
    }, 45000);
    return () => clearInterval(intervalId);
  }, [authUser?.id, refreshFriendsState]);

  // Immediately refresh & poll faster while viewing Profile -> Friends
  useEffect(() => {
    if (!isSupabaseConfigured || !authUser?.id) return undefined;
    if (currentTab !== 'profile' || profileSubTab !== 'friends') return undefined;
    refreshFriendsState();
    const fastId = setInterval(() => {
      refreshFriendsState();
    }, 15000);
    return () => clearInterval(fastId);
  }, [authUser?.id, currentTab, profileSubTab, refreshFriendsState]);

  // Debounced auto-sync to Supabase whenever user data changes while signed in
  useEffect(() => {
    if (!isSupabaseConfigured || !authUser?.id || !cloudHydratedRef.current) return undefined;
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => {
      const uname =
        cloudProfile?.username ||
        authUser.user_metadata?.username ||
        String(authUser.email || '').split('@')[0] ||
        'lifter';
      runCloudSyncWithState(authUser, uname, buildFullStateSnapshot());
    }, 1500);
    return () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, [
    authUser?.id,
    history,
    routines,
    schedule,
    prs,
    cat,
    monsterState,
    prCoinBank,
    customExercisePool,
    customExerciseMuscles,
    recoveryWindows,
    supplements,
    supplementLog,
    sleepLog,
    weightLog,
    proteinGoal,
    proteinLog,
    weeklyGoal,
    adminOverrides,
    workoutViewMode,
  ]);

  // Live "Training: <Workout> · <Duration>" / "last_workout_at" status sync
  useEffect(() => {
    if (!isSupabaseConfigured || !authUser?.id || !cloudHydrated) return;
    const anchorMs = isCurrentlyWorkingOut ? (workoutStartedAt || liveWorkoutAnchorRef.current || Date.now()) : 0;
    const statusKey = `${authUser.id}::${isCurrentlyWorkingOut ? '1' : '0'}::${anchorMs}::${activeWorkoutTitle || ''}`;
    if (lastLiveStatusRef.current === statusKey) return;
    lastLiveStatusRef.current = statusKey;
    updateLiveWorkoutStatusInCloud({
      userId: authUser.id,
      isWorkingOut: isCurrentlyWorkingOut,
      workoutName: activeWorkoutTitle,
      startedAtMs: anchorMs || null,
      lastWorkoutAtIso: !isCurrentlyWorkingOut ? getLatestWorkoutIso(history) : undefined,
    }).catch(() => {});
  }, [authUser?.id, cloudHydrated, isCurrentlyWorkingOut, workoutStartedAt, activeWorkoutTitle]);

  const handleCloudLogout = async () => {
    try {
      if (authUser?.id) {
        await updateLiveWorkoutStatusInCloud({
          userId: authUser.id,
          isWorkingOut: false,
          lastWorkoutAtIso: getLatestWorkoutIso(history),
        }).catch(() => {});
      }
      await signOutCloud();
      setAuthUser(null);
      setCloudProfile(null);
      cloudHydratedRef.current = false;
      setCloudHydrated(false);
      lastLiveStatusRef.current = null;
      lastLoadedUserIdRef.current = null;
    } catch (e) {
      Alert.alert('Error', 'Could not log out.');
    }
  };

  const combinedExercisePool = useMemo(() => {
    return [...new Set([...BASE_EXERCISE_POOL, ...customExercisePool])];
  }, [customExercisePool]);

  const todayStr = getLocalDateString();
  const todayHistorySessions = useMemo(() => getSessionsForDate(history, todayStr), [history, todayStr]);
  const todayHistoryEntry = todayHistorySessions[todayHistorySessions.length - 1] || null;

  const isTodayCompleted = useMemo(() => {
    return todayHistorySessions.some(sessionHasPerformedWork) && !isEditingSavedWorkout;
  }, [todayHistorySessions, isEditingSavedWorkout]);

  const isTodayRestLogged = useMemo(() => {
    return todayHistorySessions.some(sessionIsRest);
  }, [todayHistorySessions]);

  const dismissUpdateLog = () => {
    setUpdateLogVisible(false);
    saveData(STORAGE_KEYS.UPDATE_LOG_VERSION, CURRENT_UPDATE.id);
    if (pendingImportWelcomeRef.current) {
      pendingImportWelcomeRef.current = false;
      setImportWelcomeVisible(true);
    }
  };

  const dismissImportWelcome = (navigateTo = null) => {
    setImportWelcomeVisible(false);
    const nextMeta = {
      ...(importMeta || {}),
      popupPending: false,
      popupVersion: IMPORT_POPUP_VERSION,
      lastSeenAt: Date.now()
    };
    setImportMeta(nextMeta);
    saveData(STORAGE_KEYS.IMPORT_META, nextMeta);
    if (navigateTo === 'stats') {
      setCurrentTab('workout');
      setTodayPane('stats');
    } else if (navigateTo === 'profile') {
      setCurrentTab('profile');
    }
  };

  const handleConfirmRestDay = () => {
    const existing = getSessionsForDate(history, todayStr);
    const restEntry = {
      type: 'rest',
      isRest: true,
      routineName: 'Rest Day',
      timestamp: Date.now(),
      exercises: []
    };
    const updatedHistory = {
      ...history,
      [todayStr]: [...existing, restEntry]
    };
    setHistory(updatedHistory);
    saveData(STORAGE_KEYS.HISTORY, updatedHistory);
    setRestConfirmVisible(false);
    haptic(10);
  };

  const gymStreak = useMemo(() => getGymDayStreak(history), [history]);

  const daysSinceLastSession = useMemo(() => {
    const dates = Object.keys(history || {}).filter((d) =>
      getSessionsForDate(history, d).some(sessionCountsForStreak)
    ).sort();
    if (!dates.length) return null;
    const last = dates[dates.length - 1];
    const [ly, lm, ld] = last.split('-').map(Number);
    const [ty, tm, td] = todayStr.split('-').map(Number);
    const d1 = Date.UTC(ly, (lm || 1) - 1, ld || 1);
    const d2 = Date.UTC(ty, (tm || 1) - 1, td || 1);
    return Math.max(0, Math.round((d2 - d1) / 86400000));
  }, [history, todayStr]);
  const bestGymWeek = useMemo(() => getBestGymWeek(history), [history]);
  const todayProtein = proteinLog[todayStr] != null ? Number(proteinLog[todayStr]) : 0;
  const proteinProgress = Math.max(0, Math.min(1, todayProtein / Math.max(1, proteinGoal)));

  const recoveryMatrix = useMemo(() => {
    const now = Date.now();
    const latestCategoryTimestamp = {};
    RECOVERY_CATEGORIES.forEach((cat) => {
      latestCategoryTimestamp[cat] = null;
      (MUSCLE_SUBGROUPS[cat] || []).forEach((sub) => {
        latestCategoryTimestamp[sub] = null;
      });
    });

    Object.values(history).forEach((dayEntry) => {
      const daySessions = Array.isArray(dayEntry) ? dayEntry : [dayEntry];
      daySessions.forEach((entry) => {
        const sessionTimestamp = entry.timestamp || 0;
        (entry.exercises || []).forEach((ex) => {
          if (getWorkingPerformedSets(ex.sets).length === 0) return;
          resolveExerciseCategories(ex.name, customExerciseMuscles).forEach((category) => {
            if (!Object.prototype.hasOwnProperty.call(latestCategoryTimestamp, category)) return;
            const current = latestCategoryTimestamp[category];
            if (!current || sessionTimestamp > current) {
              latestCategoryTimestamp[category] = sessionTimestamp;
            }
          });
        });
      });
    });

    const buildRecoveryEntry = (label, lastHitTimestamp, targetHours) => {
      const hoursSince = lastHitTimestamp ? (now - lastHitTimestamp) / (1000 * 60 * 60) : Number.POSITIVE_INFINITY;
      const hoursLeft = Math.max(0, targetHours - hoursSince);
      const progress = Math.max(0, Math.min(1, hoursSince / targetHours));

      let status = 'Ready';
      let color = '#22C55E';
      if (hoursLeft > 0 && progress < 0.5) {
        status = 'Fatigued';
        color = '#EF4444';
      } else if (hoursLeft > 0) {
        status = 'Recovering';
        color = '#F59E0B';
      }

      return { category: label, status, color, progress, hoursLeft, targetHours };
    };

    return RECOVERY_CATEGORIES.map((category) => {
      const targetHours = Math.max(1, parseInt(recoveryWindows[category], 10) || 36);
      const subs = MUSCLE_SUBGROUPS[category] || [];
      const subItems = subs.map((sub) =>
        buildRecoveryEntry(sub, latestCategoryTimestamp[sub], targetHours)
      );

      // Parent reflects the most recently hit timestamp across itself and all its sub-groups
      let parentLastHit = latestCategoryTimestamp[category];
      subs.forEach((sub) => {
        const ts = latestCategoryTimestamp[sub];
        if (ts && (!parentLastHit || ts > parentLastHit)) {
          parentLastHit = ts;
        }
      });

      return {
        ...buildRecoveryEntry(category, parentLastHit, targetHours),
        subItems,
      };
    });
  }, [history, recoveryWindows, customExerciseMuscles]);

  const latestBodyWeight = useMemo(() => {
    const keys = Object.keys(weightLog || {}).filter((k) => Number(weightLog[k]) > 0).sort();
    return keys.length ? Number(weightLog[keys[keys.length - 1]]) : null;
  }, [weightLog]);

  const profile = useMemo(
    () => applyAdminProfileOverrides(
      computeProfile(history, {
        sleepLog, weightLog, proteinLog, bodyWeight: latestBodyWeight,
        catNamed: !!cat.name, catItems: cat.owned.length,
        monsterCollection: monsterState?.collection,
        monsterHoloCollection: monsterState?.holoCollection,
        prs,
        customExerciseMuscles,
        resolveExerciseCategory: resolveExerciseCategories
      }),
      adminOverrides
    ),
    [history, sleepLog, weightLog, proteinLog, latestBodyWeight, cat, monsterState, prs, customExerciseMuscles, adminOverrides]
  );

  const handleCatChange = (next) => {
    const clean = sanitizeCat(next);
    setCat(clean);
    saveData(STORAGE_KEYS.CAT, clean);
  };

  const katAutoMood = useMemo(
    () => getAutoKatMood({ profile, isTodayCompleted, isTodayRestLogged, daysSinceLastSession }),
    [profile, isTodayCompleted, isTodayRestLogged, daysSinceLastSession]
  );

  const isKatFedToday = useMemo(() => {
    if (!cat?.lastFedAt) return false;
    return getLocalDateString(new Date(cat.lastFedAt)) === todayStr;
  }, [cat?.lastFedAt, todayStr]);

  const dailyKatCheckInText = useMemo(() => {
    const name = cat?.name ? cat.name : 'Your Kat';
    const msgs = [
      `Check in on ${cat?.name || 'your Kat'} today!`,
      `${name} misses you — tap to visit`,
      `${name} is waiting for a snack!`,
      `Say hi to ${cat?.name || 'your Kat'} before you lift`,
      `${name} wants to see today's gains!`
    ];
    const daySeed = Number(todayStr.replace(/-/g, '')) || 0;
    return msgs[daySeed % msgs.length];
  }, [cat?.name, todayStr]);

  const handleFeedKat = () => {
    const name = cat?.name ? cat.name : 'Your Kat';
    const now = Date.now();
    const diff = now - (cat?.lastFedAt || 0);
    const cooldown = 60 * 60 * 1000;
    if (diff < cooldown) {
      const minsLeft = Math.max(1, Math.ceil((cooldown - diff) / 60000));
      const fullMsgs = [
        `${name} isn't hungry right now (${minsLeft}m left)`,
        `${name} doesn't want food yet (${minsLeft}m)`,
        `Still full from earlier! Try in ${minsLeft}m`,
        `No thanks, ${cat?.name || 'your Kat'} is stuffed (${minsLeft}m left)`,
        `${name} nudges the bowl away (${minsLeft}m left)`
      ];
      return { ok: false, msg: fullMsgs[Math.floor(Math.random() * fullMsgs.length)] };
    }
    const fedMsgs = [
      `Yum! ${name} loved that snack!`,
      `Purrr... ${name} is full & happy!`,
      `${name} devours the treat!`,
      `Happy Kat! See you in an hour`
    ];
    handleCatChange({ ...cat, lastFedAt: now, lastCheckInDate: todayStr });
    haptic(10);
    return { ok: true, msg: fedMsgs[Math.floor(Math.random() * fedMsgs.length)] };
  };

  const weeklySetsMatrix = useMemo(() => {
    const weekStart = getWeekStartDate();
    const weekStartStr = getLocalDateString(weekStart);
    const parentCounts = {};
    const subCounts = {};
    RECOVERY_CATEGORIES.forEach((cat) => {
      parentCounts[cat] = 0;
      (MUSCLE_SUBGROUPS[cat] || []).forEach((sub) => {
        subCounts[sub] = 0;
      });
    });

    Object.keys(history).forEach((dateStr) => {
      if (dateStr < weekStartStr) return;
      const sessions = getSessionsForDate(history, dateStr);
      sessions.forEach((entry) => {
        (entry.exercises || []).forEach((ex) => {
          if (!exerciseWasPerformed(ex)) return;
          const setCount = getWorkingPerformedSets(ex.sets).length;
          const hitParents = new Set();
          resolveExerciseCategories(ex.name, customExerciseMuscles).forEach((category) => {
            if (Object.prototype.hasOwnProperty.call(subCounts, category)) {
              subCounts[category] += setCount;
              const parent = GENERIC_PARENT_GROUPS.find((p) => MUSCLE_SUBGROUPS[p].includes(category));
              if (parent) hitParents.add(parent);
            } else if (Object.prototype.hasOwnProperty.call(parentCounts, category)) {
              hitParents.add(category);
            }
          });
          hitParents.forEach((parent) => {
            parentCounts[parent] += setCount;
          });
        });
      });
    });

    const maxCount = Math.max(1, ...Object.values(parentCounts));
    const maxSubCount = Math.max(1, ...Object.values(subCounts));

    const colorFor = (count, ratio) => {
      if (count <= 0) return THEME.surfaceRaised;
      return ratio < 0.35 ? '#F59E0B' : '#22C55E';
    };

    return RECOVERY_CATEGORIES.map((category) => {
      const count = parentCounts[category] || 0;
      const ratio = count / maxCount;
      const subs = MUSCLE_SUBGROUPS[category] || [];
      const subItems = subs.map((sub) => {
        const sc = subCounts[sub] || 0;
        const sr = sc / maxSubCount;
        return {
          category: sub,
          count: sc,
          barWidth: Math.max(sc > 0 ? 0.08 : 0, sr),
          color: colorFor(sc, sr),
        };
      });

      return {
        category,
        count,
        barWidth: Math.max(count > 0 ? 0.08 : 0, ratio),
        color: colorFor(count, ratio),
        subItems,
      };
    });
  }, [history, customExerciseMuscles]);

  const sleepStats = useMemo(() => {
    const dates = getLastNDateStrings(7);
    const nights = dates.map((dateStr) => {
      const entry = sleepLog[dateStr];
      const bedMin = entry ? parseTimeToMinutes(entry.bed) : null;
      const wakeMin = entry ? parseTimeToMinutes(entry.wake) : null;
      const hours = calcSleepHours(bedMin, wakeMin);
      const day = new Date(`${dateStr}T12:00:00`);
      return {
        dateStr,
        label: DAY_SHORT[day.getDay()],
        bedMin,
        wakeMin,
        hours,
        color: sleepBarColor(hours)
      };
    });

    const logged = nights.filter(n => n.hours != null);
    const avgHours = logged.length
      ? logged.reduce((sum, n) => sum + n.hours, 0) / logged.length
      : null;
    const avgBed = logged.length
      ? logged.reduce((sum, n) => sum + n.bedMin, 0) / logged.length
      : null;
    const avgWake = logged.length
      ? logged.reduce((sum, n) => sum + n.wakeMin, 0) / logged.length
      : null;
    const onTarget = logged.filter(n => n.hours >= SLEEP_TARGET_HOURS).length;
    const sleepDebtHours = logged.reduce((sum, n) => sum + (n.hours - SLEEP_TARGET_HOURS), 0);
    const longest = logged.length ? Math.max(...logged.map(n => n.hours)) : null;
    const lastLogged = [...nights].reverse().find(n => n.hours != null) || null;

    return {
      nights,
      avgHours,
      avgBed,
      avgWake,
      onTarget,
      loggedCount: logged.length,
      sleepDebtHours,
      longest,
      lastLogged
    };
  }, [sleepLog]);

  const weightStats = useMemo(() => {
    const dates = getLastNDateStrings(7);
    const points = dates.map((dateStr) => {
      const value = weightLog[dateStr];
      const day = new Date(`${dateStr}T12:00:00`);
      return {
        dateStr,
        label: DAY_SHORT[day.getDay()],
        value: value != null ? Number(value) : null
      };
    });
    const logged = points.filter(p => p.value != null);
    const latest = logged.length ? logged[logged.length - 1].value : null;
    const first = logged.length ? logged[0].value : null;
    const delta = latest != null && first != null ? latest - first : null;
    const maxVal = logged.length ? Math.max(...logged.map(p => p.value)) : 1;
    const minVal = logged.length ? Math.min(...logged.map(p => p.value)) : 0;
    const range = Math.max(1, maxVal - minVal);

    return { points, logged, latest, first, delta, maxVal, minVal, range };
  }, [weightLog]);

  const weeklyReport = useMemo(() => {
    const weekStart = getWeekStartDate();
    const weekStartStr = getLocalDateString(weekStart);
    const dates = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      dates.push(getLocalDateString(d));
    }

    const setsByMuscle = RECOVERY_CATEGORIES.reduce((acc, c) => {
      acc[c] = 0;
      return acc;
    }, {});
    let workoutDays = 0;
    let totalSessions = 0;
    let totalExercises = 0;
    let totalWorkoutSeconds = 0;

    dates.forEach((dateStr) => {
      const sessions = getSessionsForDate(history, dateStr);
      const performedSessions = sessions.filter(sessionHasPerformedWork);
      if (performedSessions.length > 0) workoutDays += 1;
      totalSessions += performedSessions.length;
      performedSessions.forEach((session) => {
        totalWorkoutSeconds += Math.max(0, parseInt(session.durationSeconds, 10) || 0);
        (session.exercises || []).forEach((ex) => {
          if (!exerciseWasPerformed(ex)) return;
          totalExercises += 1;
          const setCount = getWorkingPerformedSets(ex.sets).length;
          const hitParents = new Set();
          resolveExerciseCategories(ex.name, customExerciseMuscles).forEach((category) => {
            const parent = GENERIC_PARENT_GROUPS.find((p) => MUSCLE_SUBGROUPS[p].includes(category));
            const target = parent || category;
            if (Object.prototype.hasOwnProperty.call(setsByMuscle, target)) {
              hitParents.add(target);
            }
          });
          hitParents.forEach((target) => {
            setsByMuscle[target] += setCount;
          });
        });
      });
    });

    const totalSets = Object.values(setsByMuscle).reduce((a, b) => a + b, 0);

    const sleepHours = dates.map((dateStr) => {
      const entry = sleepLog[dateStr];
      if (!entry) return null;
      return calcSleepHours(parseTimeToMinutes(entry.bed), parseTimeToMinutes(entry.wake));
    }).filter((h) => h != null);
    const avgSleep = sleepHours.length
      ? sleepHours.reduce((a, b) => a + b, 0) / sleepHours.length
      : null;

    const proteinDays = dates
      .map((d) => (proteinLog[d] != null ? Number(proteinLog[d]) : null))
      .filter((v) => v != null);
    const avgProtein = proteinDays.length
      ? proteinDays.reduce((a, b) => a + b, 0) / proteinDays.length
      : null;
    const proteinGoalHits = proteinDays.filter((v) => v >= proteinGoal).length;

    const weights = dates
      .map((d) => (weightLog[d] != null ? Number(weightLog[d]) : null))
      .filter((v) => v != null);
    const weightDelta = weights.length >= 2 ? weights[weights.length - 1] - weights[0] : null;

    const weekEnd = dates[dates.length - 1];

    return {
      weekStartStr,
      weekEnd,
      workoutDays,
      totalSessions,
      totalExercises,
      totalSets,
      totalWorkoutSeconds,
      setsByMuscle,
      avgSleep,
      sleepNights: sleepHours.length,
      avgProtein,
      proteinGoalHits,
      proteinDays: proteinDays.length,
      weightDelta,
      weightLogs: weights.length
    };
  }, [history, sleepLog, proteinLog, proteinGoal, weightLog, customExerciseMuscles]);

  const prevPerfCache = useMemo(() => ({}), [history]);
  const getPreviousPerformance = useCallback((exerciseName, currentDateStr) => {
    const targetName = typeof exerciseName === 'string' ? exerciseName.trim().toLowerCase() : '';
    if (!targetName || !currentDateStr) return null;
    const cacheKey = `${targetName}::${currentDateStr}`;
    if (cacheKey in prevPerfCache) return prevPerfCache[cacheKey];

    const sortedDates = Object.keys(history || {})
      .filter(d => d < currentDateStr)
      .sort((a, b) => (a < b ? 1 : -1));

    let result = null;
    for (const d of sortedDates) {
      const sessions = getSessionsForDate(history, d);
      for (let i = sessions.length - 1; i >= 0; i -= 1) {
        const pastEntry = sessions[i];
        const foundEx = Array.isArray(pastEntry?.exercises)
          ? pastEntry.exercises.find(
              e => typeof e?.name === 'string' && e.name.trim().toLowerCase() === targetName
            )
          : null;
        if (foundEx && exerciseWasPerformed(foundEx)) {
          result = getPerformedSets(foundEx.sets);
          break;
        }
      }
      if (result) break;
    }
    prevPerfCache[cacheKey] = result;
    return result;
  }, [history, prevPerfCache]);

  const handleMoveExerciseInCreator = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= newRoutineExercises.length) return;
    const updated = [...newRoutineExercises];
    const [movedItem] = updated.splice(index, 1);
    updated.splice(targetIndex, 0, movedItem);
    setNewRoutineExercises(updated);
  };

  const handleUpdateExerciseSetsInCreator = (index, newSets) => {
    const setsVal = parseInt(newSets, 10) || 1;
    const updated = [...newRoutineExercises];
    updated[index].defaultSets = setsVal;
    setNewRoutineExercises(updated);
  };

  const handleCreateOrUpdateRoutine = () => {
    if (!newRoutineName.trim()) return Alert.alert('Invalid Input', 'Please enter a routine name.');

    let updatedRoutines;
    if (editingRoutineId) {
      updatedRoutines = routines.map(r => r.id === editingRoutineId ? {
        ...r,
        name: newRoutineName,
        color: ROUTINE_COLORS[newRoutineColor],
        colorName: newRoutineColor,
        exercises: newRoutineExercises
      } : r);
    } else {
      const newRoutine = {
        id: Date.now().toString(),
        name: newRoutineName,
        color: ROUTINE_COLORS[newRoutineColor],
        colorName: newRoutineColor,
        exercises: newRoutineExercises
      };
      updatedRoutines = [...routines, newRoutine];
    }

    setRoutines(updatedRoutines);
    saveData(STORAGE_KEYS.ROUTINES, updatedRoutines);
    handleCloseRoutineModal();
  };

  const handleStartEditRoutine = (routine) => {
    setEditingRoutineId(routine.id);
    setNewRoutineName(routine.name);
    setNewRoutineColor(routine.colorName || 'Blue');
    setNewRoutineExercises(routine.exercises);
    setRoutineModalVisible(true);
  };

  const handleCloseRoutineModal = () => {
    setNewRoutineName('');
    setNewRoutineColor('Blue');
    setNewRoutineExercises([]);
    setEditingRoutineId(null);
    setExInput('');
    setExSetsInput(String(DEFAULT_SETS));
    setRoutineModalVisible(false);
  };

  const handleDeleteRoutine = (id) => {
    const performDelete = () => {
      const updatedRoutines = routines.filter(r => r.id !== id);
      setRoutines(updatedRoutines);
      saveData(STORAGE_KEYS.ROUTINES, updatedRoutines);

      const updatedSchedule = { ...schedule };
      DAYS_OF_WEEK.forEach(day => {
        if (updatedSchedule[day] === id) updatedSchedule[day] = null;
      });
      setSchedule(updatedSchedule);
      const weekKey = getLocalDateString(getWeekStartDate());
      setScheduleWeekStart(weekKey);
      saveData(STORAGE_KEYS.SCHEDULE, { weekStart: weekKey, days: updatedSchedule });
      if (impromptuRoutine?.id === id) setImpromptuRoutine(null);
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Delete this routine?')) performDelete();
    } else {
      Alert.alert('Delete Routine', 'This will also remove it from your weekly schedule.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: performDelete }
      ]);
    }
  };

  const saveCustomExerciseMuscle = (exerciseName, categories) => {
    const key = normalizeExerciseKey(exerciseName);
    const list = Array.isArray(categories) ? categories.filter(Boolean) : (categories ? [categories] : []);
    if (!key || list.length === 0) return;
    const updated = { ...customExerciseMuscles, [key]: list };
    setCustomExerciseMuscles(updated);
    saveData(STORAGE_KEYS.CUSTOM_EX_MUSCLES, updated);
  };

  const openMusclePicker = (target) => {
    const existing = resolveExerciseCategories(target?.name, customExerciseMuscles);
    const specific = existing.filter((c) => !GENERIC_PARENT_GROUPS.includes(c));
    const firstGeneric = existing.find((c) => GENERIC_PARENT_GROUPS.includes(c));
    const firstSubParent = specific
      .map((s) => GENERIC_PARENT_GROUPS.find((p) => MUSCLE_SUBGROUPS[p].includes(s)))
      .find(Boolean);
    setMusclePickerSelected(specific);
    setMusclePickerExpanded(firstGeneric || firstSubParent || null);
    setMusclePickerTarget(target);
  };

  const toggleMusclePickerCategory = (cat) => {
    setMusclePickerSelected((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const commitExerciseToCreator = (exerciseName, setsCount) => {
    const newEx = {
      id: Date.now().toString() + Math.random().toString(),
      name: exerciseName,
      defaultSets: setsCount
    };

    const itemExists = combinedExercisePool.some(item => item.toLowerCase() === exerciseName.toLowerCase());
    if (!itemExists) {
      const updatedCustomPool = [...customExercisePool, exerciseName];
      setCustomExercisePool(updatedCustomPool);
      saveData(STORAGE_KEYS.CUSTOM_EX_POOL, updatedCustomPool);
    }

    setNewRoutineExercises(prev => [...prev, newEx]);
    setExInput('');
    setExSetsInput(String(DEFAULT_SETS));
    setShowSuggestions(false);
  };

  const handleAddExerciseToCreator = () => {
    const exerciseName = exInput.trim();
    if (!exerciseName) return;

    const setsCount = parseInt(exSetsInput, 10) || DEFAULT_SETS;
    if (needsSubgroupTagging(resolveExerciseCategories(exerciseName, customExerciseMuscles))) {
      setShowSuggestions(false);
      openMusclePicker({ name: exerciseName, mode: 'creator', pendingSets: setsCount });
      return;
    }
    commitExerciseToCreator(exerciseName, setsCount);
  };

  const beginWorkoutClock = (resumeFrom = 0) => {
    const base = Math.max(0, Math.floor(Number(resumeFrom) || 0));
    setWorkoutElapsedSeconds(base);
    setWorkoutStartedAt(Date.now() - (base * 1000));
  };

  const haltWorkoutClock = (reset = true) => {
    if (reset) {
      setWorkoutElapsedSeconds(0);
    } else {
      setWorkoutElapsedSeconds(getLiveWorkoutSeconds());
    }
    setWorkoutStartedAt(null);
  };

  const resetLiveSessionExtras = () => {
    setSessionExtraExercises([]);
    setSpontaneousExInput('');
    setSpontaneousSetsInput(String(DEFAULT_SETS));
    setShowSpontaneousSuggestions(false);
    setUnilateralOverrides({});
    setSessionExerciseSwaps({});
  };

  const isExerciseUnilateral = useCallback((ex) => {
    if (!ex) return false;
    if (Object.prototype.hasOwnProperty.call(unilateralOverrides, ex.id)) {
      return !!unilateralOverrides[ex.id];
    }
    return !!ex.isUnilateral || isUnilateralExerciseName(ex.name);
  }, [unilateralOverrides]);

  const getResolvedRoutineExercises = useCallback((routine) => {
    if (!routine) return [];
    const base = (routine.exercises || []).map((ex) => (
      sessionExerciseSwaps[ex.id] ? { ...ex, name: sessionExerciseSwaps[ex.id] } : ex
    ));
    const extras = (sessionExtraExercises || []).map((ex) => (
      sessionExerciseSwaps[ex.id] ? { ...ex, name: sessionExerciseSwaps[ex.id] } : ex
    ));
    return [...base, ...extras];
  }, [sessionExerciseSwaps, sessionExtraExercises]);

  const handleToggleExerciseUnilateral = (exId, nextVal) => {
    setUnilateralOverrides((prev) => ({ ...prev, [exId]: !!nextVal }));
    if (nextVal) {
      setActiveWorkoutLogs((prev) => {
        const cur = prev?.[exId] || [];
        if (cur.length === 1) {
          return { ...prev, [exId]: [...cur, emptySet()] };
        }
        return prev;
      });
    }
  };

  const handleOpenSwitchExercise = (exercise) => {
    setSwitchExTarget(exercise);
    setSwitchExSearch('');
    setSwitchExModalVisible(true);
  };

  const commitSwitchExercise = (targetEx, nextName) => {
    const cleanName = String(nextName || '').trim();
    if (!targetEx || !cleanName) return;

    const itemExists = combinedExercisePool.some((item) => item.toLowerCase() === cleanName.toLowerCase());
    if (!itemExists) {
      const updatedCustomPool = [...customExercisePool, cleanName];
      setCustomExercisePool(updatedCustomPool);
      saveData(STORAGE_KEYS.CUSTOM_EX_POOL, updatedCustomPool);
    }

    if (isSpontaneousMode) {
      setSpontaneousExercises((prev) =>
        prev.map((ex) => (ex.id === targetEx.id ? { ...ex, name: cleanName, isUnilateral: isUnilateralExerciseName(cleanName) } : ex))
      );
    } else {
      setSessionExerciseSwaps((prev) => ({ ...prev, [targetEx.id]: cleanName }));
    }

    setUnilateralOverrides((prev) => {
      const copy = { ...prev };
      delete copy[targetEx.id];
      return copy;
    });

    setSwitchExModalVisible(false);
    setSwitchExTarget(null);
    setSwitchExSearch('');
    haptic(10);
  };

  const handleSelectSwitchExercise = (nameInput) => {
    const nextName = String(nameInput || '').trim();
    if (!nextName || !switchExTarget) return;
    if (needsSubgroupTagging(resolveExerciseCategories(nextName, customExerciseMuscles))) {
      const target = switchExTarget;
      setSwitchExModalVisible(false);
      openMusclePicker({ name: nextName, mode: 'switch', switchTarget: target });
      return;
    }
    commitSwitchExercise(switchExTarget, nextName);
  };

  const handleStartSpontaneousSession = () => {
    setIsEditingSavedWorkout(false);
    setEditingSessionIndex(null);
    setEditingHistoryDate(null);
    setImpromptuRoutine(null);
    setIsSpontaneousMode(true);
    setSpontaneousTitle('Spontaneous Session');
    setSpontaneousExercises([]);
    setActiveWorkoutLogs({});
    setWorkoutNote('');
    resetLiveSessionExtras();
    setIsGymDayChecked(true);
    beginWorkoutClock(0);
    setCurrentTab('today');
    setTodayPane('workout');
  };

  const handleStartExtraRoutine = (routine) => {
    setIsEditingSavedWorkout(false);
    setEditingSessionIndex(null);
    setEditingHistoryDate(null);
    setIsSpontaneousMode(false);
    setSpontaneousExercises([]);
    setWorkoutNote('');
    setActiveWorkoutLogs({});
    resetLiveSessionExtras();
    setImpromptuRoutine(routine);
    setIsGymDayChecked(true);
    beginWorkoutClock(0);
    setTodayPane('workout');
    setCurrentTab('today');
  };

  const commitExerciseToActiveWorkout = (exName, setsCount) => {
    const newExId = Date.now().toString() + Math.random().toString();
    const isUniAuto = isUnilateralExerciseName(exName);
    const effectiveSetsCount = isUniAuto && setsCount < 2 ? 2 : setsCount;
    const newEx = {
      id: newExId,
      name: exName,
      defaultSets: effectiveSetsCount,
      isUnilateral: isUniAuto
    };

    const itemExists = combinedExercisePool.some(item => item.toLowerCase() === exName.toLowerCase());
    if (!itemExists) {
      const updatedCustomPool = [...customExercisePool, exName];
      setCustomExercisePool(updatedCustomPool);
      saveData(STORAGE_KEYS.CUSTOM_EX_POOL, updatedCustomPool);
    }

    const nextIdx = isSpontaneousMode
      ? spontaneousExercises.length
      : (currentActiveRoutine?.exercises?.length || 0) + sessionExtraExercises.length;

    if (isSpontaneousMode) {
      setSpontaneousExercises(prev => [...prev, newEx]);
    } else {
      setSessionExtraExercises(prev => [...prev, newEx]);
    }

    setActiveWorkoutLogs(prev => ({
      ...prev,
      [newExId]: buildEmptySets(effectiveSetsCount)
    }));

    setSpontaneousExInput('');
    setSpontaneousSetsInput(String(DEFAULT_SETS));
    setShowSpontaneousSuggestions(false);
    setAddWorkoutExModalVisible(false);

    setTimeout(() => {
      workoutPagerRef.current?.goToPage?.(nextIdx);
    }, 60);
  };

  const handleAddExerciseToActiveWorkout = (nameOverride) => {
    const exName = (typeof nameOverride === 'string' ? nameOverride : spontaneousExInput).trim();
    if (!exName) return;

    const setsCount = parseInt(spontaneousSetsInput, 10) || DEFAULT_SETS;
    if (needsSubgroupTagging(resolveExerciseCategories(exName, customExerciseMuscles))) {
      setShowSpontaneousSuggestions(false);
      setAddWorkoutExModalVisible(false);
      openMusclePicker({ name: exName, mode: 'workout', pendingSets: setsCount });
      return;
    }
    commitExerciseToActiveWorkout(exName, setsCount);
  };

  const handleConfirmMusclePicker = () => {
    if (!musclePickerTarget || musclePickerSelected.length === 0) return;
    const { name, mode, pendingSets, switchTarget } = musclePickerTarget;
    saveCustomExerciseMuscle(name, musclePickerSelected);
    setMusclePickerTarget(null);
    setMusclePickerSelected([]);
    if (mode === 'creator') {
      commitExerciseToCreator(name, pendingSets || DEFAULT_SETS);
    } else if (mode === 'workout') {
      commitExerciseToActiveWorkout(name, pendingSets || DEFAULT_SETS);
    } else if (mode === 'switch' && switchTarget) {
      commitSwitchExercise(switchTarget, name);
    }
  };

  const persistWorkoutToHistory = (routineName, color, exercisesList) => {
    const latestLogs = activeWorkoutLogsRef.current || activeWorkoutLogs;
    const structuredExercises = exercisesList
      .map(ex => {
        const setsFilled = latestLogs[ex.id] || [];
        const exUni = isExerciseUnilateral(ex);
        let workingCounter = 0;
        const performedSets = getPerformedSets(setsFilled).map(s => {
          const isWarm = !!s.warmup;
          const sideLabel = !isWarm && exUni ? getWorkingSideLabel(workingCounter, true) : undefined;
          if (!isWarm) workingCounter += 1;
          return {
            weight: parseDecimal(s.weight, 0),
            reps: parseDecimal(s.reps, 0),
            done: !!s.done,
            ...(isWarm ? { warmup: true } : {}),
            ...(s.rir != null ? { rir: s.rir } : {}),
            ...(sideLabel ? { sideLabel } : {})
          };
        });
        return {
          name: ex.name,
          ...(exUni ? { isUnilateral: true } : {}),
          sets: performedSets
        };
      })
      .filter(ex => ex.sets.length > 0);

    if (structuredExercises.length === 0) {
      return Alert.alert(
        'Nothing to save',
        'Enter weight or reps on at least one set. Empty exercises are ignored.'
      );
    }

    const targetDate = (isEditingSavedWorkout && editingHistoryDate) ? editingHistoryDate : todayStr;
    const existingSessions = getSessionsForDate(history, targetDate);
    const existingForEdit = (isEditingSavedWorkout && editingSessionIndex !== null)
      ? existingSessions[editingSessionIndex]
      : null;

    const liveSecs = getLiveWorkoutSeconds();
    const newSession = {
      routineName,
      color,
      exercises: structuredExercises,
      timestamp: Date.now(),
      note: workoutNote.trim(),
      durationSeconds: isEditingSavedWorkout
        ? (existingForEdit?.durationSeconds ?? liveSecs)
        : liveSecs,
      startedAt: isEditingSavedWorkout
        ? existingForEdit?.startedAt
        : (workoutStartedAt || (Date.now() - (liveSecs * 1000)))
    };

    let nextSessions;
    if (isEditingSavedWorkout && editingSessionIndex !== null && existingSessions[editingSessionIndex]) {
      nextSessions = existingSessions.map((session, idx) => (
        idx === editingSessionIndex
          ? { ...session, ...newSession, timestamp: session.timestamp || newSession.timestamp }
          : session
      ));
    } else {
      nextSessions = [...existingSessions, newSession];
    }

    const updatedHistory = {
      ...history,
      [targetDate]: nextSessions
    };

    const prCount = structuredExercises.filter((ex) => {
      const rec = getExerciseRecords(history, ex.name);
      return ex.sets.some((st) => isNewRecord(st, rec));
    }).length;

    if (!isEditingSavedWorkout) {
      const before = profile;
      const after = computeProfile(updatedHistory, { sleepLog, weightLog, proteinLog, bodyWeight: latestBodyWeight, catNamed: !!cat.name, catItems: cat.owned.length, monsterCollection: monsterState?.collection, monsterHoloCollection: monsterState?.holoCollection, prs, customExerciseMuscles, resolveExerciseCategory: resolveExerciseCategories });
      let coinsGained = 0;
      for (let lv = before.level + 1; lv <= after.level; lv += 1) coinsGained += coinsForLevel(lv);
      const nextBest = { ...(prCoinBank?.best || { bench: 0, squat: 0, deadlift: 0 }) };
      let prLiftCoins = 0;
      const sessionLiftMax = {};
      structuredExercises.forEach((ex) => {
        const lift = matchBig3Lift(ex.name);
        if (!lift) return;
        getWorkingPerformedSets(ex.sets).forEach((st) => {
          const w = parseDecimal(st.weight, 0);
          if (w > (sessionLiftMax[lift] || 0)) sessionLiftMax[lift] = w;
        });
      });
      Object.keys(sessionLiftMax).forEach((lift) => {
        const w = sessionLiftMax[lift];
        if (w > (nextBest[lift] || 0)) {
          prLiftCoins += Math.floor(w);
          nextBest[lift] = w;
        }
      });
      if (prLiftCoins > 0) {
        const nextBank = { best: nextBest, coins: (prCoinBank?.coins || 0) + prLiftCoins };
        setPrCoinBank(nextBank);
        saveData(STORAGE_KEYS.PR_COINS, nextBank);
        coinsGained += prLiftCoins;
      }
      const nextMonsterReward = sanitizeMonsterState({
        ...monsterState,
        rewardPacks: (monsterState?.rewardPacks || 0) + 1
      });
      setMonsterState(nextMonsterReward);
      saveData(STORAGE_KEYS.MONSTER, nextMonsterReward);
      setCompleteData({
        summary: buildSessionSummary(newSession, targetDate, prCount),
        xpGained: Math.max(0, after.xp - before.xp),
        leveledUp: after.level > before.level,
        level: after.level,
        title: after.title,
        multiplier: streakMultiplier(after.currentStreak),
        coinsGained,
        rewardPack: true
      });
    }

    setHistory(updatedHistory);
    saveData(STORAGE_KEYS.HISTORY, updatedHistory);
    haptic(prCount > 0 ? [0, 80, 50, 80, 50, 200] : [0, 40, 30, 40]);
    if (prCount > 0) {
      setPrBanner({ id: Date.now(), title: `${prCount} new PR${prCount === 1 ? '' : 's'} this workout`, sub: 'New personal record logged.' });
    }
    setIsEditingSavedWorkout(false);
    setEditingSessionIndex(null);
    setEditingHistoryDate(null);
    setIsGymDayChecked(false);
    setImpromptuRoutine(null);
    setIsSpontaneousMode(false);
    setSpontaneousTitle('Spontaneous Session');
    setSpontaneousExercises([]);
    setActiveWorkoutLogs({});
    setWorkoutNote('');
    resetLiveSessionExtras();
    haltWorkoutClock(true);
    setTimerSeconds(0);
    setTimerActive(false);
    Alert.alert('Saved', 'Workout saved to history.');
    setCurrentTab('history');
    setHistoryPane('log');
  };

  const handleSaveSpontaneousSession = () => {
    if (spontaneousExercises.length === 0) {
      return Alert.alert('Empty Session', 'Add at least one exercise before saving.');
    }

    const targetDate = editingHistoryDate || todayStr;
    const sessions = getSessionsForDate(history, targetDate);
    const editingEntry = (isEditingSavedWorkout && editingSessionIndex !== null)
      ? sessions[editingSessionIndex]
      : null;

    persistWorkoutToHistory(
      editingEntry?.routineName || String(spontaneousTitle || '').trim() || 'Spontaneous Session',
      editingEntry?.color || THEME.accent,
      spontaneousExercises
    );
  };

  const handleEditSavedWorkout = (dateStr, sessionIdx) => {
    const sessions = getSessionsForDate(history, dateStr);
    const entry = sessions[sessionIdx];
    if (!entry) return;

    const exercises = (entry.exercises || []).map((ex, i) => ({
      id: `edit-${Date.now()}-${i}`,
      name: ex.name,
      defaultSets: ex.sets?.length || DEFAULT_SETS,
      isUnilateral: !!ex.isUnilateral || (ex.sets || []).some((s) => !!s?.sideLabel)
    }));

    const logs = {};
    const uniMap = {};
    exercises.forEach((ex, i) => {
      if (ex.isUnilateral) uniMap[ex.id] = true;
      const savedSets = entry.exercises[i]?.sets || [];
      logs[ex.id] = savedSets.length
        ? savedSets.map(s => ({
          weight: s.weight != null ? formatCommaDecimal(s.weight, 2) : '',
          reps: s.reps != null ? formatCommaDecimal(s.reps, 2) : '',
          done: !!s.done,
          warmup: !!s.warmup,
          rir: s.rir != null ? s.rir : null
        }))
        : [emptySet()];
    });

    setSpontaneousExercises(exercises);
    setActiveWorkoutLogs(logs);
    setWorkoutNote(entry.note || '');
    setIsSpontaneousMode(true);
    setIsEditingSavedWorkout(true);
    setEditingHistoryDate(dateStr);
    setEditingSessionIndex(sessionIdx);
    setIsGymDayChecked(true);
    resetLiveSessionExtras();
    if (Object.keys(uniMap).length > 0) setUnilateralOverrides(uniMap);
    haltWorkoutClock(true);
    setWorkoutElapsedSeconds(parseInt(entry.durationSeconds, 10) || 0);
    setHistoryModalVisible(false);
    setTodayPane('workout');
    setCurrentTab('today');
  };

  const handleEditTodayWorkout = () => {
    if (!todayHistorySessions.length) return;
    handleEditSavedWorkout(todayStr, todayHistorySessions.length - 1);
  };

  const cancelEditingSession = () => {
    setIsSpontaneousMode(false);
    setIsEditingSavedWorkout(false);
    setEditingSessionIndex(null);
    setEditingHistoryDate(null);
    setSpontaneousExercises([]);
    setActiveWorkoutLogs({});
    setWorkoutNote('');
    setIsGymDayChecked(false);
    resetLiveSessionExtras();
    haltWorkoutClock(true);
  };

  const openHistoryDay = (dateKey) => {
    const sessions = getSessionsForDate(history, dateKey);
    const drafts = {};
    sessions.forEach((s, i) => {
      drafts[i] = s.note || '';
    });
    setHistoryNoteEdits(drafts);
    setSelectedHistoryDate(dateKey);
    setHistoryModalVisible(true);
  };

  const openExerciseChart = (exerciseName) => {
    if (!exerciseName) return;
    setSelectedExerciseChartName(exerciseName);
    setExerciseChartVisible(true);
  };

  const exerciseProgressSeries = useMemo(
    () => buildExerciseProgressSeries(history, selectedExerciseChartName, 12),
    [history, selectedExerciseChartName]
  );

  const exerciseProgressStats = useMemo(() => {
    if (!exerciseProgressSeries.length) {
      return { maxWeight: null, latest: null, first: null, delta: null, maxVolume: 1 };
    }
    const weights = exerciseProgressSeries.map((p) => p.maxWeight);
    const maxWeight = Math.max(...weights);
    const latest = exerciseProgressSeries[exerciseProgressSeries.length - 1];
    const first = exerciseProgressSeries[0];
    const delta = latest.maxWeight - first.maxWeight;
    const maxVolume = Math.max(1, ...exerciseProgressSeries.map((p) => p.volume || 0));
    return { maxWeight, latest, first, delta, maxVolume };
  }, [exerciseProgressSeries]);

  const handleSaveHistoryNote = (sessionIdx) => {
    if (!selectedHistoryDate) return;
    const sessions = getSessionsForDate(history, selectedHistoryDate);
    if (!sessions[sessionIdx]) return;

    const noteText = (historyNoteEdits[sessionIdx] || '').trim();
    const updatedSessions = sessions.map((session, idx) => (
      idx === sessionIdx ? { ...session, note: noteText } : session
    ));

    const updatedHistory = {
      ...history,
      [selectedHistoryDate]: updatedSessions
    };
    setHistory(updatedHistory);
    saveData(STORAGE_KEYS.HISTORY, updatedHistory);
    Alert.alert('Saved', noteText ? 'Note saved.' : 'Note cleared.');
  };

  const handleSavePR = () => {
    if (!newPrExName.trim() || !newPrWeight.trim()) {
      return Alert.alert('Invalid Input', 'Enter an exercise name and weight.');
    }

    const newPr = {
      id: Date.now().toString(),
      exercise: newPrExName.trim(),
      weight: parseDecimal(newPrWeight, 0),
      date: getLocalDateString()
    };

    const updated = [newPr, ...prs];
    setPrs(updated);
    saveData(STORAGE_KEYS.PRS, updated);

    let earnedCoins = 0;
    const lift = matchBig3Lift(newPr.exercise);
    if (lift && newPr.weight > (prCoinBank?.best?.[lift] || 0)) {
      earnedCoins = Math.floor(newPr.weight);
      const nextBank = {
        best: { ...(prCoinBank?.best || { bench: 0, squat: 0, deadlift: 0 }), [lift]: newPr.weight },
        coins: (prCoinBank?.coins || 0) + earnedCoins
      };
      setPrCoinBank(nextBank);
      saveData(STORAGE_KEYS.PR_COINS, nextBank);
    }

    setNewPrExName('');
    setNewPrWeight('');
    Alert.alert(
      'PR Saved',
      earnedCoins > 0
        ? `Personal record saved! +${earnedCoins} coins for your Kat!`
        : 'Personal record saved.'
    );
  };

  const handleDeletePR = (id) => {
    const updated = prs.filter(p => p.id !== id);
    setPrs(updated);
    saveData(STORAGE_KEYS.PRS, updated);
  };

  const handleConfirmWorkoutImport = async (preview) => {
    if (!preview || !Array.isArray(preview.newWorkouts) || preview.newWorkouts.length === 0) {
      return null;
    }

    // 1. Merge new sessions into history chronologically
    const nextHistory = { ...history };
    preview.newWorkouts.forEach(({ dateStr, session }) => {
      const existing = getSessionsForDate(nextHistory, dateStr);
      const merged = [...existing, session].sort(
        (a, b) => (a.startedAt || a.timestamp || 0) - (b.startedAt || b.timestamp || 0)
      );
      nextHistory[dateStr] = merged;
    });

    // 2. Register new custom exercises & inferred muscle categories
    let nextCustomPool = [...customExercisePool];
    let customPoolChanged = false;
    let nextCustomMuscles = { ...customExerciseMuscles };
    let customMusclesChanged = false;

    (preview.newCustomExercises || []).forEach(({ name, inferredCategories }) => {
      const clean = String(name || '').trim();
      if (!clean) return;
      const existsInPool =
        BASE_EXERCISE_POOL.some((e) => e.toLowerCase() === clean.toLowerCase()) ||
        nextCustomPool.some((e) => e.toLowerCase() === clean.toLowerCase());
      if (!existsInPool) {
        nextCustomPool.push(clean);
        customPoolChanged = true;
      }
      const key = normalizeImportExerciseKey(clean);
      if (key && !nextCustomMuscles[key] && Array.isArray(inferredCategories) && inferredCategories.length > 0) {
        nextCustomMuscles[key] = inferredCategories;
        customMusclesChanged = true;
      }
    });

    // 3. Recalculate & update PR Vault + Big-3 PR coin bank
    const importedPeaks = {}; // normalizedKey -> { exercise, weight, date }
    const importedBig3 = {};
    preview.newWorkouts.forEach(({ dateStr, session }) => {
      (session.exercises || []).forEach((ex) => {
        const key = normalizeImportExerciseKey(ex.name);
        if (!key) return;
        const lift = matchBig3Lift(ex.name);
        getWorkingPerformedSets(ex.sets).forEach((st) => {
          const w = parseDecimal(st.weight, 0);
          if (w <= 0) return;
          if (!importedPeaks[key] || w > importedPeaks[key].weight) {
            importedPeaks[key] = { exercise: ex.name, weight: w, date: dateStr };
          }
          if (lift && w > (importedBig3[lift] || 0)) {
            importedBig3[lift] = w;
          }
        });
      });
    });

    const existingPrMaxByKey = {};
    prs.forEach((p) => {
      const key = normalizeImportExerciseKey(p.exercise);
      const w = parseDecimal(p.weight, 0);
      if (key && w > (existingPrMaxByKey[key] || 0)) existingPrMaxByKey[key] = w;
    });

    let nextPrs = [...prs];
    let newPrsCount = 0;
    Object.entries(importedPeaks).forEach(([key, peak]) => {
      if (peak.weight > (existingPrMaxByKey[key] || 0)) {
        nextPrs = nextPrs.filter((p) => normalizeImportExerciseKey(p.exercise) !== key);
        nextPrs.unshift({
          id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          exercise: peak.exercise,
          weight: peak.weight,
          date: peak.date,
        });
        newPrsCount += 1;
      }
    });

    const nextBest = { ...(prCoinBank?.best || { bench: 0, squat: 0, deadlift: 0 }) };
    let prLiftCoins = 0;
    Object.keys(importedBig3).forEach((lift) => {
      const w = importedBig3[lift];
      if (w > (nextBest[lift] || 0)) {
        prLiftCoins += Math.floor(w);
        nextBest[lift] = w;
      }
    });

    // Persist & trigger React state recalculations (heatmaps, weekly stats, strength ranks, XP/levels)
    setHistory(nextHistory);
    await saveData(STORAGE_KEYS.HISTORY, nextHistory);

    if (customPoolChanged) {
      setCustomExercisePool(nextCustomPool);
      await saveData(STORAGE_KEYS.CUSTOM_EX_POOL, nextCustomPool);
    }
    if (customMusclesChanged) {
      setCustomExerciseMuscles(nextCustomMuscles);
      await saveData(STORAGE_KEYS.CUSTOM_EX_MUSCLES, nextCustomMuscles);
    }
    if (newPrsCount > 0) {
      setPrs(nextPrs);
      await saveData(STORAGE_KEYS.PRS, nextPrs);
    }
    if (prLiftCoins > 0) {
      const nextBank = { best: nextBest, coins: (prCoinBank?.coins || 0) + prLiftCoins };
      setPrCoinBank(nextBank);
      await saveData(STORAGE_KEYS.PR_COINS, nextBank);
    }

    const nextImportMeta = {
      lastImportedAt: Date.now(),
      sourceLabel: preview.sourceLabel,
      workoutsCount: preview.newWorkouts.length,
      totalSets: preview.totalSets,
      addedExercises: preview.newCustomExercises.length,
      popupPending: true,
      popupVersion: IMPORT_POPUP_VERSION
    };
    setImportMeta(nextImportMeta);
    await saveData(STORAGE_KEYS.IMPORT_META, nextImportMeta);

    const bannerMsg = `Imported ${preview.newWorkouts.length} workout${preview.newWorkouts.length === 1 ? '' : 's'} (${preview.totalSets} sets) from ${preview.sourceLabel}. PRs, ranks & heatmaps updated!`;
    setLastImportBanner(bannerMsg);
    haptic([0, 40, 30, 40]);

    return {
      sourceLabel: preview.sourceLabel,
      importedWorkouts: preview.newWorkouts.length,
      importedSets: preview.totalSets,
      skippedDuplicates: preview.duplicateCount,
      addedExercises: preview.newCustomExercises.length,
      newPrsCount,
    };
  };

  useEffect(() => {
    if (loading) return;
    const currentWeekKey = getLocalDateString(getWeekStartDate());
    if (scheduleWeekStart !== currentWeekKey) {
      const fresh = emptyWeekSchedule();
      setSchedule(fresh);
      setScheduleWeekStart(currentWeekKey);
      saveData(STORAGE_KEYS.SCHEDULE, { weekStart: currentWeekKey, days: fresh });
    }
  }, [loading, todayStr, scheduleWeekStart]);

  const handleAssignSchedule = (routineId) => {
    if (!selectedScheduleDay) return;
    const weekKey = getLocalDateString(getWeekStartDate());
    const updated = { ...schedule, [selectedScheduleDay]: routineId };
    setSchedule(updated);
    setScheduleWeekStart(weekKey);
    saveData(STORAGE_KEYS.SCHEDULE, { weekStart: weekKey, days: updated });
    setSchedulerModalVisible(false);
    setSelectedScheduleDay(null);
  };

  // Init logs for scheduled/impromptu routine without wiping in-progress sets
  useEffect(() => {
    if (!currentActiveRoutine || isSpontaneousMode || isEditingSavedWorkout) return;

    // First init after restoring a draft for this same routine: keep extras + their logs
    const restoringDraft = routineInitIdRef.current != null && routineInitIdRef.current === currentActiveRoutine.id;
    routineInitIdRef.current = null;

    if (!restoringDraft) setSessionExtraExercises([]);
    setActiveWorkoutLogs((prev) => {
      const next = restoringDraft ? { ...prev } : {};
      currentActiveRoutine.exercises.forEach((ex) => {
        if (prev[ex.id]?.length) {
          next[ex.id] = prev[ex.id];
        } else {
          next[ex.id] = buildEmptySets(ex.defaultSets || DEFAULT_SETS);
        }
      });
      return next;
    });
  }, [currentActiveRoutine?.id, isSpontaneousMode, isEditingSavedWorkout]);

  // Auto-save the in-progress workout draft on every change. When nothing is in progress
  // (after Save/Finish, Cancel, or Clear Selection) the draft is removed.
  const draftElapsedSeconds = workoutStartedAt ? null : workoutElapsedSeconds; // running clock is derived from startedAt
  useEffect(() => {
    if (loading) return; // don't overwrite a stored draft before it has been restored

    const hasLoggedValues = Object.values(activeWorkoutLogs || {}).some((sets) => (
      Array.isArray(sets) && sets.some((s) => s && (String(s.weight ?? '').trim() || String(s.reps ?? '').trim() || s.done))
    ));
    const inProgress = isGymDayChecked || isSpontaneousMode || isEditingSavedWorkout || !!impromptuRoutine
      || !!workoutStartedAt || hasLoggedValues || !!workoutNote.trim()
      || spontaneousExercises.length > 0 || sessionExtraExercises.length > 0;

    if (!inProgress) {
      writeActiveWorkoutDraft(null);
      return;
    }

    writeActiveWorkoutDraft({
      v: ACTIVE_WORKOUT_DRAFT_VERSION,
      savedAt: Date.now(),
      routineId: currentActiveRoutine?.id ?? null,
      activeWorkoutLogs,
      impromptuRoutine,
      isGymDayChecked,
      isSpontaneousMode,
      spontaneousTitle,
      spontaneousExercises,
      sessionExtraExercises,
      unilateralOverrides,
      sessionExerciseSwaps,
      isEditingSavedWorkout,
      editingSessionIndex,
      editingHistoryDate,
      workoutNote,
      workoutStartedAt,
      workoutElapsedSeconds: draftElapsedSeconds
    });
  }, [
    loading, activeWorkoutLogs, impromptuRoutine, isGymDayChecked, isSpontaneousMode,
    spontaneousTitle, spontaneousExercises, sessionExtraExercises, unilateralOverrides, sessionExerciseSwaps,
    isEditingSavedWorkout, editingSessionIndex, editingHistoryDate, workoutNote,
    workoutStartedAt, draftElapsedSeconds, currentActiveRoutine?.id
  ]);

  const handleUpdateLogCell = (exId, setIndex, field, value) => {
    const cleanValue = (field === 'weight' || field === 'reps')
      ? sanitizeDecimalInput(value)
      : value;
    const prevSet = activeWorkoutLogsRef.current?.[exId]?.[setIndex] || emptySet();
    const previewSet = { ...prevSet, [field]: cleanValue };
    const wNum = parseDecimal(previewSet.weight, NaN);
    const rNum = parseDecimal(previewSet.reps, NaN);
    const hasValidWeight = String(previewSet.weight ?? '').trim() !== '' && Number.isFinite(wNum) && wNum > 0;
    const hasValidReps = String(previewSet.reps ?? '').trim() !== '' && Number.isFinite(rNum) && rNum > 0;
    const willAutoComplete = hasValidWeight && hasValidReps && !prevSet.manuallyUnchecked;
    const shouldStartTimer = !prevSet.done && willAutoComplete;

    setActiveWorkoutLogs((prev) => {
      const updated = { ...prev };
      const row = [...(updated[exId] || [])];
      if (!row[setIndex]) row[setIndex] = emptySet();
      const current = row[setIndex];
      const next = { ...current, [field]: cleanValue };
      const nextW = parseDecimal(next.weight, NaN);
      const nextR = parseDecimal(next.reps, NaN);
      const validW = String(next.weight ?? '').trim() !== '' && Number.isFinite(nextW) && nextW > 0;
      const validR = String(next.reps ?? '').trim() !== '' && Number.isFinite(nextR) && nextR > 0;
      if (validW && validR) {
        if (!current.manuallyUnchecked) {
          next.done = true;
        }
      } else {
        next.done = false;
        next.manuallyUnchecked = false;
      }
      row[setIndex] = next;
      updated[exId] = row;
      activeWorkoutLogsRef.current = updated;
      return updated;
    });

    if (shouldStartTimer) {
      haptic(8);
      setTimerSeconds(timerDuration);
      setTimerActive(true);
    }
  };

  const handleToggleSetComplete = (exId, setIndex) => {
    const wasDone = !!(activeWorkoutLogs?.[exId]?.[setIndex]?.done);
    haptic(wasDone ? 4 : 8);
    setActiveWorkoutLogs((prev) => {
      const updated = { ...prev };
      const row = [...(updated[exId] || [])];
      if (!row[setIndex]) row[setIndex] = emptySet();
      row[setIndex] = {
        ...row[setIndex],
        done: !wasDone,
        manuallyUnchecked: wasDone
      };
      updated[exId] = row;
      return updated;
    });
    if (!wasDone) {
      setTimerSeconds(timerDuration);
      setTimerActive(true);
    }
  };

  const handleToggleSetWarmup = (exId, setIndex) => {
    setActiveWorkoutLogs((prev) => {
      const updated = { ...prev };
      const row = [...(updated[exId] || [])];
      if (!row[setIndex]) row[setIndex] = emptySet();
      row[setIndex] = { ...row[setIndex], warmup: !row[setIndex].warmup };
      updated[exId] = row;
      return updated;
    });
  };

  const handleSelectRir = (value) => {
    if (!rirPickerTarget) return;
    const { exId, setIndex } = rirPickerTarget;
    setActiveWorkoutLogs((prev) => {
      const updated = { ...prev };
      const row = [...(updated[exId] || [])];
      if (!row[setIndex]) row[setIndex] = emptySet();
      row[setIndex] = { ...row[setIndex], rir: value };
      updated[exId] = row;
      return updated;
    });
    setRirPickerTarget(null);
  };

  const handleAddSet = (exId) => {
    setActiveWorkoutLogs((prev) => ({
      ...prev,
      [exId]: [...(prev[exId] || []), emptySet()]
    }));
  };

  const handleRemoveSet = (exId) => {
    setActiveWorkoutLogs((prev) => {
      const row = [...(prev[exId] || [])];
      if (row.length <= 1) return prev;
      row.pop();
      return { ...prev, [exId]: row };
    });
  };

  const handleTriggerTimer = () => {
    setTimerSeconds(timerDuration);
    setTimerActive(true);
  };

  const adjustTimerSeconds = (delta) => {
    haptic(6);
    setTimerSeconds((prev) => {
      const base = prev > 0 ? prev : timerDuration;
      return Math.max(5, base + delta);
    });
  };

  const handleSaveWorkoutSession = () => {
    if (!currentActiveRoutine) return;
    persistWorkoutToHistory(
      currentActiveRoutine.name,
      currentActiveRoutine.color,
      getResolvedRoutineExercises(currentActiveRoutine)
    );
  };

  const handleUpdateRecoveryWindow = (category, nextHoursRaw) => {
    const parsed = parseInt(nextHoursRaw, 10);
    const safeHours = Number.isNaN(parsed) ? 36 : Math.max(1, parsed);
    const updated = { ...recoveryWindows, [category]: safeHours };
    setRecoveryWindows(updated);
    saveData(STORAGE_KEYS.RECOVERY_WINDOWS, updated);
  };

  const filteredSuppSuggestions = useMemo(() => {
    if (!suppNameInput.trim()) return [];
    const q = suppNameInput.toLowerCase();
    return SUPPLEMENT_DICTIONARY.filter(item => item.name.toLowerCase().includes(q)).slice(0, 8);
  }, [suppNameInput]);

  const openAddSupplementModal = () => {
    setEditingSuppId(null);
    setSuppNameInput('');
    setSuppDoseInput('');
    setShowSuppSuggestions(false);
    setSuppModalVisible(true);
  };

  const openEditSupplementModal = (supp) => {
    setEditingSuppId(supp.id);
    setSuppNameInput(supp.name);
    setSuppDoseInput(String(supp.doseMg ?? ''));
    setShowSuppSuggestions(false);
    setSuppModalVisible(true);
  };

  const closeSuppModal = () => {
    setSuppModalVisible(false);
    setEditingSuppId(null);
    setSuppNameInput('');
    setSuppDoseInput('');
    setShowSuppSuggestions(false);
  };

  const parseDoseMg = (raw) => {
    if (raw == null) return NaN;
    const normalized = String(raw).trim().replace(/\s/g, '').replace(',', '.');
    if (!normalized) return NaN;
    return parseFloat(normalized);
  };

  const handleSaveSupplement = () => {
    const name = suppNameInput.trim();
    if (!name) return Alert.alert('Invalid Input', 'Enter a supplement name.');

    const doseMg = parseDoseMg(suppDoseInput);
    if (Number.isNaN(doseMg) || doseMg < 0) {
      return Alert.alert('Invalid Input', 'Enter a dose in mg (e.g. 0,025 or 0.025).');
    }

    let updated;
    if (editingSuppId) {
      updated = supplements.map(s => s.id === editingSuppId ? { ...s, name, doseMg } : s);
    } else {
      updated = [
        ...supplements,
        { id: Date.now().toString() + Math.random().toString(), name, doseMg }
      ];
    }

    setSupplements(updated);
    saveData(STORAGE_KEYS.SUPPLEMENTS, updated);
    closeSuppModal();
  };

  const handleDeleteSupplement = (id) => {
    const performDelete = () => {
      const updated = supplements.filter(s => s.id !== id);
      setSupplements(updated);
      saveData(STORAGE_KEYS.SUPPLEMENTS, updated);

      const logCopy = { ...supplementLog };
      Object.keys(logCopy).forEach((dateKey) => {
        if (logCopy[dateKey]?.[id]) {
          const day = { ...logCopy[dateKey] };
          delete day[id];
          logCopy[dateKey] = day;
        }
      });
      setSupplementLog(logCopy);
      saveData(STORAGE_KEYS.SUPPLEMENT_LOG, logCopy);
      closeSuppModal();
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Delete this supplement?')) performDelete();
    } else {
      Alert.alert('Delete Supplement', 'Remove this supplement from your list?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: performDelete }
      ]);
    }
  };

  const handleToggleSupplementTaken = (id) => {
    const dayLog = { ...(supplementLog[todayStr] || {}) };
    if (dayLog[id]) {
      delete dayLog[id];
    } else {
      dayLog[id] = true;
    }
    const updated = { ...supplementLog, [todayStr]: dayLog };
    setSupplementLog(updated);
    saveData(STORAGE_KEYS.SUPPLEMENT_LOG, updated);
  };

  const handleSaveSleepToday = () => {
    const bedMin = parseTimeToMinutes(sleepBedInput);
    const wakeMin = parseTimeToMinutes(sleepWakeInput);
    if (bedMin == null || wakeMin == null) {
      return Alert.alert('Invalid Time', 'Use times like 23:30 and 07:00.');
    }
    const updated = {
      ...sleepLog,
      [todayStr]: {
        bed: formatMinutesAsTime(bedMin),
        wake: formatMinutesAsTime(wakeMin)
      }
    };
    setSleepLog(updated);
    setSleepBedInput(formatMinutesAsTime(bedMin));
    setSleepWakeInput(formatMinutesAsTime(wakeMin));
    saveData(STORAGE_KEYS.SLEEP_LOG, updated);
    Alert.alert('Saved', `Sleep logged: ${formatDurationHours(calcSleepHours(bedMin, wakeMin))}`);
  };

  const handleSaveWeightToday = () => {
    const parsed = parseFloat(String(weightInput).trim().replace(',', '.'));
    if (Number.isNaN(parsed) || parsed <= 0) {
      return Alert.alert('Invalid Weight', 'Enter a weight like 82,5.');
    }
    const updated = { ...weightLog, [todayStr]: parsed };
    setWeightLog(updated);
    setWeightInput(String(parsed).replace('.', ','));
    saveData(STORAGE_KEYS.WEIGHT_LOG, updated);
    Alert.alert('Saved', `Weight logged: ${parsed} kg`);
  };

  const handleAdjustProteinGoal = (delta) => {
    const next = Math.max(10, Math.min(400, (parseInt(proteinGoal, 10) || DEFAULT_PROTEIN_GOAL) + delta));
    setProteinGoal(next);
    saveData(STORAGE_KEYS.PROTEIN_GOAL, next);
  };

  const handleSetProteinGoal = (raw) => {
    const parsed = parseInt(String(raw).replace(/[^\d]/g, ''), 10);
    if (Number.isNaN(parsed)) {
      setProteinGoal(DEFAULT_PROTEIN_GOAL);
      return;
    }
    const next = Math.max(10, Math.min(400, parsed));
    setProteinGoal(next);
    saveData(STORAGE_KEYS.PROTEIN_GOAL, next);
  };

  const handleSaveProteinToday = () => {
    const parsed = parseFloat(String(proteinInput).trim().replace(',', '.'));
    if (Number.isNaN(parsed) || parsed < 0) {
      return Alert.alert('Invalid Protein', 'Enter grams like 140 or 35,5.');
    }
    const updated = { ...proteinLog, [todayStr]: parsed };
    setProteinLog(updated);
    setProteinInput(String(parsed).replace('.', ','));
    saveData(STORAGE_KEYS.PROTEIN_LOG, updated);
    Alert.alert('Saved', `Protein logged: ${parsed}g`);
  };

  const handleAddProteinQuick = (amount) => {
    const current = proteinLog[todayStr] != null ? Number(proteinLog[todayStr]) : 0;
    const next = Math.round((current + amount) * 10) / 10;
    const updated = { ...proteinLog, [todayStr]: next };
    setProteinLog(updated);
    setProteinInput(String(next).replace('.', ','));
    saveData(STORAGE_KEYS.PROTEIN_LOG, updated);
  };

  const markPhotoPromptSeen = async (monthKey) => {
    setPhotoPromptMonth(monthKey);
    saveData(STORAGE_KEYS.PHOTO_PROMPT_MONTH, monthKey);
  };

  const openMonthlyCapture = (monthKey = getMonthKey()) => {
    setCaptureMonthKey(monthKey);
    setMonthlyCaptureVisible(true);
  };

  const openMonthlyCompare = (prevKey) => {
    setCompareMonthKey(prevKey);
    setMonthlyCompareVisible(true);
  };

  const saveMonthlyPhotoAsset = async (monthKey, asset) => {
    let storedUri = asset.uri;

    if (Platform.OS !== 'web' && FileSystem?.documentDirectory && FileSystem?.copyAsync) {
      try {
        const dir = `${FileSystem.documentDirectory}kat_monthly_photos/`;
        const dirInfo = await FileSystem.getInfoAsync(dir);
        if (!dirInfo.exists) {
          await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
        }
        const dest = `${dir}${Date.now()}_${Math.floor(Math.random() * 100000)}.jpg`;
        await FileSystem.copyAsync({ from: asset.uri, to: dest });
        storedUri = dest;
      } catch (copyErr) {
        storedUri = asset.uri;
      }
    } else if (asset.base64) {
      storedUri = `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`;
    }

    const photo = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      uri: storedUri
    };

    const existing = monthlyPhotos[monthKey]?.photos || [];
    if (existing.length >= MAX_MONTHLY_PHOTOS) {
      Alert.alert('Limit reached', `Max ${MAX_MONTHLY_PHOTOS} photos per month.`);
      return;
    }

    const updated = {
      ...monthlyPhotos,
      [monthKey]: {
        photos: [...existing, photo],
        savedAt: Date.now()
      }
    };

    setMonthlyPhotos(updated);
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.MONTHLY_PHOTOS, JSON.stringify(updated));
    } catch (saveErr) {
      Alert.alert('Save failed', 'Could not save photo. Try a smaller image.');
    }
  };

  const handleOpenRewardPack = () => {
    setCompleteData(null);
    setMonsterPackIsReward(true);
    setMonsterPackVisible(true);
  };

  const handleBuyMonsterPack = (currentBalance) => {
    if (!monsterState?.cosmoUnlocked && (currentBalance || 0) < MONSTER_PACK_COST) {
      Alert.alert('Not enough coins', `You need ${MONSTER_PACK_COST} coins to buy a Monster Pack.`);
      return;
    }
    setMonsterPackIsReward(false);
    setMonsterPackVisible(true);
  };

  const handlePackOpened = () => {
    if (monsterPackIsReward) {
      const nextMonster = sanitizeMonsterState({
        ...monsterState,
        rewardPacks: Math.max(0, (monsterState?.rewardPacks || 0) - 1)
      });
      setMonsterState(nextMonster);
      saveData(STORAGE_KEYS.MONSTER, nextMonster);
      return;
    }
    if (monsterState?.cosmoUnlocked) return;
    const nextMonster = sanitizeMonsterState({
      ...monsterState,
      packsSpent: (monsterState?.packsSpent || 0) + MONSTER_PACK_COST
    });
    setMonsterState(nextMonster);
    saveData(STORAGE_KEYS.MONSTER, nextMonster);
  };

  const handleRedeemCode = (rawCode) => {
    const code = String(rawCode || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (code === '100') {
      const nextMonster = sanitizeMonsterState({
        ...monsterState,
        bonusCoins: (monsterState?.bonusCoins || 0) + 100
      });
      setMonsterState(nextMonster);
      saveData(STORAGE_KEYS.MONSTER, nextMonster);
      return { ok: true, msg: '+100 coins added!' };
    }
    if (code !== 'kat likes feet') {
      return { ok: false, msg: 'Invalid code' };
    }
    const alreadyInfinite = !!monsterState?.cosmoUnlocked;
    const nextMonster = sanitizeMonsterState({
      ...monsterState,
      cosmoUnlocked: true,
      adminUnlocked: true,
      bonusCoins: alreadyInfinite ? (monsterState?.bonusCoins || 0) : (monsterState?.bonusCoins || 0) + 100000000
    });
    setMonsterState(nextMonster);
    saveData(STORAGE_KEYS.MONSTER, nextMonster);
    if (authUser?.id) {
      unlockAdminModeInCloud(code).then((ok) => {
        if (ok) {
          setCloudProfile((prev) => (prev ? { ...prev, is_admin: true } : prev));
        }
      });
    }
    setAdminStudioVisible(true);
    return { ok: true, msg: 'Admin Studio unlocked! Infinite packs & full edit mode active.' };
  };

  const currentCoinBalance = Math.max(
    0,
    totalCoinsEarned(profile.level) +
      (profile.achievementCoins || 0) +
      (prCoinBank?.coins || 0) +
      (monsterState?.soldCoins || 0) +
      (monsterState?.bonusCoins || 0) -
      coinsSpent(cat) -
      (monsterState?.packsSpent || 0)
  );

  const handleAdminUpdateOverrides = (patch) => {
    const next = { ...(adminOverrides || {}), ...(patch || {}) };
    setAdminOverrides(next);
    saveData(STORAGE_KEYS.ADMIN_OVERRIDES, next);
  };

  const handleAdminClearOverrides = () => {
    setAdminOverrides({});
    setAdminMoodOverride(null);
    saveData(STORAGE_KEYS.ADMIN_OVERRIDES, {});
  };

  const handleAdminAddCoins = (delta) => {
    const nextMonster = sanitizeMonsterState({
      ...monsterState,
      bonusCoins: Math.max(0, (monsterState?.bonusCoins || 0) + (parseInt(delta, 10) || 0))
    });
    setMonsterState(nextMonster);
    saveData(STORAGE_KEYS.MONSTER, nextMonster);
  };

  const handleAdminSetExactCoins = (targetBalance) => {
    const target = Math.max(0, parseInt(targetBalance, 10) || 0);
    const baseNonBonus =
      totalCoinsEarned(profile.level) +
      (profile.achievementCoins || 0) +
      (prCoinBank?.coins || 0) +
      (monsterState?.soldCoins || 0) -
      coinsSpent(cat) -
      (monsterState?.packsSpent || 0);
    const neededBonus = Math.max(0, target - baseNonBonus);
    const nextMonster = sanitizeMonsterState({
      ...monsterState,
      bonusCoins: neededBonus
    });
    setMonsterState(nextMonster);
    saveData(STORAGE_KEYS.MONSTER, nextMonster);
  };

  const handleAdminAddRewardPacks = (delta) => {
    const nextMonster = sanitizeMonsterState({
      ...monsterState,
      rewardPacks: Math.max(0, (monsterState?.rewardPacks || 0) + (parseInt(delta, 10) || 0))
    });
    setMonsterState(nextMonster);
    saveData(STORAGE_KEYS.MONSTER, nextMonster);
  };

  const handleAdminToggleInfinitePacks = () => {
    const nextMonster = sanitizeMonsterState({
      ...monsterState,
      cosmoUnlocked: !monsterState?.cosmoUnlocked
    });
    setMonsterState(nextMonster);
    saveData(STORAGE_KEYS.MONSTER, nextMonster);
  };

  const handleAdminUnlockAllMonsters = () => {
    const nextCol = { ...(monsterState?.collection || {}) };
    const nextHolo = { ...(monsterState?.holoCollection || {}) };
    MONSTER_CARDS.forEach((c) => {
      nextCol[c.id] = Math.max(1, nextCol[c.id] || 0);
      if (c.rarity !== 'secret' && c.rarity !== 'artrare') {
        nextHolo[c.id] = Math.max(1, nextHolo[c.id] || 0);
      }
    });
    const nextMonster = sanitizeMonsterState({
      ...monsterState,
      collection: nextCol,
      holoCollection: nextHolo
    });
    setMonsterState(nextMonster);
    saveData(STORAGE_KEYS.MONSTER, nextMonster);
  };

  const handleAdminClearMonsters = () => {
    const nextMonster = sanitizeMonsterState({
      ...monsterState,
      collection: {},
      holoCollection: {}
    });
    setMonsterState(nextMonster);
    saveData(STORAGE_KEYS.MONSTER, nextMonster);
  };

  const handleAdminUnlockAllKatGear = () => {
    const allKeys = [...new Set([...(cat?.owned || []), ...CAT_CATALOG.map((it) => catItemKey(it.slot, it.id))])];
    handleCatChange({ ...cat, owned: allKeys });
  };

  const handleAdminQuickSetPr = (exName, weightVal) => {
    const cleanName = String(exName || '').trim();
    const w = parseDecimal(weightVal, 0);
    if (!cleanName || w <= 0) return;
    const filtered = (prs || []).filter((p) => String(p.exercise || '').toLowerCase() !== cleanName.toLowerCase());
    const nextPrs = [{ exercise: cleanName, weight: w, date: todayStr }, ...filtered];
    setPrs(nextPrs);
    saveData(STORAGE_KEYS.PRS, nextPrs);
  };

  const handleAdminApplyPrPreset = (preset) => {
    const list = preset === 'mythic'
      ? [
          { exercise: 'Flat Bench Press (Barbell)', weight: 160, date: todayStr },
          { exercise: 'Barbell Squat', weight: 220, date: todayStr },
          { exercise: 'Deadlift (Barbell)', weight: 270, date: todayStr },
          { exercise: 'Pendulum Squat', weight: 75, date: todayStr },
        ]
      : [
          { exercise: 'Flat Bench Press (Barbell)', weight: 120, date: todayStr },
          { exercise: 'Barbell Squat', weight: 160, date: todayStr },
          { exercise: 'Deadlift (Barbell)', weight: 200, date: todayStr },
        ];
    const map = new Map();
    (prs || []).forEach((p) => map.set(String(p.exercise || '').toLowerCase(), p));
    list.forEach((p) => map.set(p.exercise.toLowerCase(), p));
    const nextPrs = Array.from(map.values());
    setPrs(nextPrs);
    saveData(STORAGE_KEYS.PRS, nextPrs);
  };

  const handleAdminQuickLogWorkout = ({ title, exercise, sets, weight, reps, durationMins }) => {
    const exName = String(exercise || '').trim() || 'Flat Bench Press (Barbell)';
    const w = Math.max(0, parseDecimal(weight, 100));
    const r = Math.max(1, parseDecimal(reps, 8));
    const count = Math.max(1, Math.min(12, parseInt(sets, 10) || 3));
    const durSecs = Math.max(60, (parseInt(durationMins, 10) || 40) * 60);
    const exSets = Array.from({ length: count }).map(() => ({ weight: w, reps: r, done: true }));
    const existing = getSessionsForDate(history, todayStr);
    const nextSess = {
      routineName: String(title || '').trim() || 'Push Day',
      color: THEME.accent,
      exercises: [{ name: exName, sets: exSets }],
      timestamp: Date.now(),
      startedAt: Date.now() - durSecs * 1000,
      durationSeconds: durSecs,
      note: '',
    };
    const updatedHistory = { ...history, [todayStr]: [...existing, nextSess] };
    setHistory(updatedHistory);
    saveData(STORAGE_KEYS.HISTORY, updatedHistory);
  };

  const handleAdminSimulateLiveStatus = async (isLive, title = 'Push Day', minsAgo = 30) => {
    if (!authUser?.id) return;
    const startedMs = isLive ? Date.now() - (Math.max(0, minsAgo) * 60000) : null;
    await updateLiveWorkoutStatusInCloud({
      userId: authUser.id,
      isWorkingOut: !!isLive,
      workoutName: isLive ? (String(title || '').trim() || 'Push Day') : null,
      startedAtMs: startedMs,
      lastWorkoutAtIso: !isLive ? getLatestWorkoutIso(history) : undefined,
    }).catch(() => {});
  };

  const handleAdminAddBotFriend = async (botUsername) => {
    if (!authUser?.id) return 'Log in first.';
    try {
      await unlockAdminModeInCloud('kat likes feet');
      const target = await searchUserByExactUsername(botUsername);
      if (!target?.id) return `Could not find ${botUsername}`;
      await sendFriendRequestToUser(authUser.id, target.id);
      await refreshFriendsState();
      return `Sent friend request to @${target.username}!`;
    } catch (e) {
      return e?.message || 'Could not add bot.';
    }
  };

  const handleAdminLock = () => {
    const nextMonster = sanitizeMonsterState({
      ...monsterState,
      adminUnlocked: false
    });
    setMonsterState(nextMonster);
    saveData(STORAGE_KEYS.MONSTER, nextMonster);
    setAdminStudioVisible(false);
  };

  const handleAddMonsterCards = (items = []) => {
    if (!items.length) return;
    const nextCol = { ...(monsterState?.collection || {}) };
    const nextHolo = { ...(monsterState?.holoCollection || {}) };
    items.forEach(({ card, isHolo }) => {
      if (!card) return;
      if (isHolo && card.rarity !== 'secret' && card.rarity !== 'artrare') {
        nextHolo[card.id] = (nextHolo[card.id] || 0) + 1;
      } else {
        nextCol[card.id] = (nextCol[card.id] || 0) + 1;
      }
    });
    const nextMonster = sanitizeMonsterState({
      ...monsterState,
      collection: nextCol,
      holoCollection: nextHolo
    });
    setMonsterState(nextMonster);
    saveData(STORAGE_KEYS.MONSTER, nextMonster);
  };

  const handleSellMonsterCards = (items = []) => {
    if (!items.length) return;
    const gained = items.reduce((sum, it) => sum + (it.sellPrice || cardSellPrice(it.card, it.isHolo)), 0);
    const nextMonster = sanitizeMonsterState({
      ...monsterState,
      soldCoins: (monsterState?.soldCoins || 0) + gained
    });
    setMonsterState(nextMonster);
    saveData(STORAGE_KEYS.MONSTER, nextMonster);
  };

  const pickMonthlyPhoto = async (fromCamera, monthKeyOverride) => {
    const monthKey = monthKeyOverride || captureMonthKey || getMonthKey();
    const existing = monthlyPhotos[monthKey]?.photos || [];
    if (existing.length >= MAX_MONTHLY_PHOTOS) {
      Alert.alert('Limit reached', `Max ${MAX_MONTHLY_PHOTOS} photos per month.`);
      return;
    }

    if (photoPicking) return;
    setPhotoPicking(true);
    const unlockTimer = setTimeout(() => setPhotoPicking(false), 20000);

    try {
      setMonthlyCaptureVisible(false);
      setAlbumVisible(false);
      setMonthlyCompareVisible(false);

      // Browser / Expo web: native ImagePicker is flaky — use a real file input
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const asset = await new Promise((resolve) => {
          const input = document.createElement('input');
          input.type = 'file';
          input.accept = 'image/*';
          input.style.display = 'none';
          let settled = false;
          const finish = (value) => {
            if (settled) return;
            settled = true;
            try { document.body.removeChild(input); } catch (e) {}
            resolve(value);
          };
          input.onchange = () => {
            const file = input.files && input.files[0];
            if (!file) return finish(null);
            const uri = URL.createObjectURL(file);
            const reader = new FileReader();
            reader.onload = () => {
              finish({
                uri,
                base64: typeof reader.result === 'string' ? reader.result.split(',')[1] : null,
                mimeType: file.type || 'image/jpeg'
              });
            };
            reader.onerror = () => finish({ uri, base64: null, mimeType: file.type || 'image/jpeg' });
            reader.readAsDataURL(file);
          };
          input.oncancel = () => finish(null);
          document.body.appendChild(input);
          input.click();
          // If user dismisses without oncancel support
          setTimeout(() => {
            if (!settled && (!input.files || input.files.length === 0)) {
              // don't auto-cancel too early; wait for change
            }
          }, 0);
        });

        if (!asset?.uri) return;
        await saveMonthlyPhotoAsset(monthKey, asset);
        return;
      }

      if (!ImagePicker?.launchImageLibraryAsync || !ImagePicker?.launchCameraAsync) {
        Alert.alert(
          'Photos unavailable',
          'expo-image-picker is missing.\n\nIn the Expo project folder run:\nnpx expo install expo-image-picker\n\nThen restart:\nnpx expo start -c\n\nUse Expo Go on your phone (camera/gallery need a real device).'
        );
        return;
      }

      if (fromCamera) {
        const camPerm = await ImagePicker.requestCameraPermissionsAsync();
        if (!camPerm.granted) {
          Alert.alert('Permission needed', 'Allow camera access in phone settings, then try again.');
          return;
        }
      } else if (Platform.OS === 'ios') {
        const libPerm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!libPerm.granted) {
          Alert.alert('Permission needed', 'Allow photo library access in phone settings, then try again.');
          return;
        }
      }

      const mediaTypes =
        ImagePicker.MediaTypeOptions?.Images ??
        ImagePicker.MediaType?.Images ??
        'images';

      const pickerOptions = {
        mediaTypes,
        quality: 0.7,
        allowsEditing: false,
        exif: false,
        base64: false,
      };

      const result = fromCamera
        ? await ImagePicker.launchCameraAsync(pickerOptions)
        : await ImagePicker.launchImageLibraryAsync(pickerOptions);

      if (result?.canceled) return;
      const asset = result?.assets?.[0];
      if (!asset?.uri) {
        Alert.alert('Error', 'No image was returned. Try Gallery again.');
        return;
      }

      await saveMonthlyPhotoAsset(monthKey, asset);
    } catch (e) {
      Alert.alert(
        'Photo error',
        e?.message || 'Could not open camera/gallery. Use Expo Go on your phone (not only a browser preview).'
      );
    } finally {
      clearTimeout(unlockTimer);
      setPhotoPicking(false);
    }
  };

  const promptAddMonthlyPhoto = (monthKey = getMonthKey()) => {
    setCaptureMonthKey(monthKey);
    if (photoPicking) return;

    if (Platform.OS === 'web') {
      // Keep user gesture for browser file picker
      pickMonthlyPhoto(false, monthKey);
      return;
    }

    Alert.alert(
      'Add progress photo',
      formatMonthLabel(monthKey),
      [
        { text: 'Camera', onPress: () => { pickMonthlyPhoto(true, monthKey); } },
        { text: 'Gallery', onPress: () => { pickMonthlyPhoto(false, monthKey); } },
        { text: 'Cancel', style: 'cancel' }
      ]
    );
  };

  const removeMonthlyPhoto = (monthKey, photoId) => {
    const entry = monthlyPhotos[monthKey];
    if (!entry) return;
    const photos = (entry.photos || []).filter(p => p.id !== photoId);
    const updated = { ...monthlyPhotos };
    if (photos.length === 0) {
      delete updated[monthKey];
    } else {
      updated[monthKey] = { ...entry, photos };
    }
    setMonthlyPhotos(updated);
    saveData(STORAGE_KEYS.MONTHLY_PHOTOS, updated);
  };

  const runFirstOfMonthPhotoFlow = () => {
    const now = new Date();
    if (now.getDate() !== 1) return;

    const thisMonth = getMonthKey(now);
    if (photoPromptMonth === thisMonth) return;

    const prevMonth = getPreviousMonthKey(thisMonth);
    const hasPrev = (monthlyPhotos[prevMonth]?.photos || []).length > 0;
    const hasThis = (monthlyPhotos[thisMonth]?.photos || []).length > 0;

    markPhotoPromptSeen(thisMonth);

    if (hasPrev) {
      openMonthlyCompare(prevMonth);
      Alert.alert(
        'Monthly check-in',
        hasThis
          ? 'Compare last month, or add more photos for this month.'
          : 'Compare last month, then take this month\'s progress photos.',
        [
          { text: 'Later', style: 'cancel' },
          ...(!hasThis ? [{ text: 'Take photos', onPress: () => promptAddMonthlyPhoto(thisMonth) }] : [])
        ]
      );
    } else if (!hasThis) {
      Alert.alert(
        'Monthly progress photos',
        'It\'s the 1st — take a few progress pics to compare next month.',
        [
          { text: 'Later', style: 'cancel' },
          { text: 'Take photos', onPress: () => promptAddMonthlyPhoto(thisMonth) }
        ]
      );
    }
  };

  useEffect(() => {
    if (loading) return undefined;
    const t = setTimeout(() => runFirstOfMonthPhotoFlow(), 600);
    return () => clearTimeout(t);
  }, [loading, photoPromptMonth, monthlyPhotos]);

  const formatSuppDose = (doseMg) => {
    if (doseMg == null || Number.isNaN(doseMg)) return '';
    if (doseMg > 0 && doseMg < 1) {
      const ug = doseMg * 1000;
      const ugText = Number.isInteger(ug) ? String(ug) : String(Math.round(ug * 1000) / 1000);
      return `${ugText}µg`;
    }
    const n = Number(doseMg);
    const text = Number.isInteger(n) ? String(n) : String(n).replace('.', ',');
    return `${text}mg`;
  };

  const filteredSuggestions = useMemo(() => {
    if (!exInput.trim()) return [];
    return combinedExercisePool.filter(item =>
      item.toLowerCase().includes(exInput.toLowerCase()) &&
      !newRoutineExercises.some(e => e.name.toLowerCase() === item.toLowerCase())
    );
  }, [exInput, newRoutineExercises, combinedExercisePool]);

  const liveSessionExerciseNames = useMemo(() => {
    if (isSpontaneousMode) {
      return spontaneousExercises.map(e => e.name.toLowerCase());
    }
    const fromRoutine = currentActiveRoutine?.exercises?.map(e => e.name.toLowerCase()) || [];
    const extras = sessionExtraExercises.map(e => e.name.toLowerCase());
    return [...fromRoutine, ...extras];
  }, [isSpontaneousMode, spontaneousExercises, currentActiveRoutine, sessionExtraExercises]);

  const filteredSpontaneousSuggestions = useMemo(() => {
    if (!spontaneousExInput.trim()) return [];
    return combinedExercisePool.filter(item =>
      item.toLowerCase().includes(spontaneousExInput.toLowerCase()) &&
      !liveSessionExerciseNames.includes(item.toLowerCase())
    );
  }, [spontaneousExInput, combinedExercisePool, liveSessionExerciseNames]);

  const filteredPrSuggestions = useMemo(() => {
    if (!newPrExName.trim()) return [];
    return combinedExercisePool.filter(item =>
      item.toLowerCase().includes(newPrExName.toLowerCase())
    );
  }, [newPrExName, combinedExercisePool]);

  const renderWorkoutClock = () => {
    const isLive = !!workoutStartedAt;
    const durationLabel = formatWorkoutDurationLabel(workoutElapsedSeconds);
    return (
      <View style={styles.workoutClockCard}>
        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
          <Ionicons name="time-outline" size={20} color={THEME.accent} style={{ marginRight: 8 }} />
          <View>
            <Text style={styles.workoutClockLabel}>
              {isEditingSavedWorkout ? 'Saved duration' : 'Workout time'}
            </Text>
            <LiveWorkoutClock startedAt={workoutStartedAt} pausedSeconds={workoutElapsedSeconds} style={styles.workoutClockValue} />
          </View>
        </View>
        {isLive ? (
          <View style={styles.workoutLivePill}>
            <View style={styles.workoutLiveDot} />
            <Text style={styles.workoutLiveText}>LIVE</Text>
          </View>
        ) : durationLabel ? (
          <Text style={styles.workoutClockHint}>{durationLabel}</Text>
        ) : (
          <Text style={styles.workoutClockHint}>Starts with session</Text>
        )}
      </View>
    );
  };

  const renderSessionExerciseAdder = () => (
    <View style={styles.sessionAddBlock}>
      <Text style={styles.sessionAddLabel}>Add exercise</Text>
      <View style={styles.picAppendRow}>
        <View style={{ flex: 1, marginRight: 8 }}>
          <TextInput
            style={styles.picSearchInput}
            placeholder="Search exercise..."
            placeholderTextColor="#666"
            value={spontaneousExInput}
            onChangeText={(val) => { setSpontaneousExInput(val); setShowSpontaneousSuggestions(true); }}
            onSubmitEditing={handleAddExerciseToActiveWorkout}
            returnKeyType="done"
          />
        </View>
        <TextInput
          style={styles.picSetsInput}
          placeholder="2"
          placeholderTextColor="#666"
          keyboardType="numeric"
          value={spontaneousSetsInput}
          onChangeText={setSpontaneousSetsInput}
        />
        <TouchableOpacity style={styles.picAddBtn} onPress={handleAddExerciseToActiveWorkout}>
          <Ionicons name="add" size={20} color="#FFF" />
        </TouchableOpacity>
      </View>

      {showSpontaneousSuggestions && filteredSpontaneousSuggestions.length > 0 && (
        <View style={styles.suggestionsContainer}>
          <ScrollView style={{ maxHeight: 120 }} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
            {filteredSpontaneousSuggestions.map((item, idx) => (
              <TouchableOpacity
                key={`${item}-${idx}`}
                style={styles.suggestionItem}
                onPress={() => {
                  setSpontaneousExInput(item);
                  setShowSpontaneousSuggestions(false);
                }}
              >
                <Text style={{ color: THEME.text, fontSize: 13 }}>{item}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );

  const timerProgressRatio = timerDuration > 0 && timerSeconds > 0
    ? Math.min(1, Math.max(0, timerSeconds / timerDuration))
    : 0;

  const renderInlineRestBar = () => (
    <View style={styles.inlineRestWrap}>
      <View style={styles.inlineRestTopRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
          <Ionicons name="stopwatch-outline" size={14} color={THEME.textMuted} style={{ marginRight: 6 }} />
          <Text style={styles.inlineRestLabel}>REST</Text>
          {TIMER_PRESETS.map((sec) => (
            <TouchableOpacity
              key={sec}
              style={[
                styles.timerPresetBtn,
                timerDuration === sec && styles.timerPresetBtnActive
              ]}
              onPress={() => {
                haptic(6);
                setTimerDuration(sec);
                setTimerSeconds(sec);
                setTimerActive(true);
              }}
            >
              <Text style={[
                styles.timerPresetText,
                timerDuration === sec && styles.timerPresetTextActive
              ]}>
                {sec < 60 ? `${sec}s` : `${sec / 60}m`}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {timerSeconds > 0 ? (
          isWide ? (
            <View style={styles.inlineRestControls}>
              <TouchableOpacity style={styles.inlineRestStepBtn} onPress={() => adjustTimerSeconds(-15)}>
                <Text style={styles.inlineRestStepText}>-15s</Text>
              </TouchableOpacity>
              <Text style={styles.inlineRestClock}>{formatTimerString(timerSeconds)}</Text>
              <TouchableOpacity style={styles.inlineRestStepBtn} onPress={() => adjustTimerSeconds(15)}>
                <Text style={styles.inlineRestStepText}>+15s</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.inlineRestSkipBtn} onPress={() => { setTimerSeconds(0); setTimerActive(false); }}>
                <Text style={styles.inlineRestSkipText}>Skip</Text>
              </TouchableOpacity>
            </View>
          ) : null
        ) : (
          <TouchableOpacity
            style={styles.inlineRestStartBtn}
            onPress={() => { haptic(8); handleTriggerTimer(); }}
          >
            <Ionicons name="play" size={11} color={THEME.accent} style={{ marginRight: 4 }} />
            <Text style={styles.inlineRestStartText}>{formatTimerString(timerDuration)}</Text>
          </TouchableOpacity>
        )}
      </View>

      {isWide && timerSeconds > 0 ? (
        <View style={styles.inlineRestTrack}>
          <View style={[styles.inlineRestFill, { width: `${Math.round(timerProgressRatio * 100)}%` }]} />
        </View>
      ) : null}
    </View>
  );

  const loggerProps = {
    customExerciseMuscles,
    isWide,
    renderRestBar: renderInlineRestBar,
    onToggleUnilateral: handleToggleExerciseUnilateral,
    onSwitchExercise: handleOpenSwitchExercise,
    onUpdateCell: handleUpdateLogCell,
    onToggleDone: handleToggleSetComplete,
    onToggleWarmup: handleToggleSetWarmup,
    onOpenRir: (exId, setIndex, exName, current) => setRirPickerTarget({ exId, setIndex, exName, current }),
    onAddSet: handleAddSet,
    onRemoveSet: handleRemoveSet,
    onTriggerTimer: handleTriggerTimer,
    onPR: handlePR
  };

  if (loading || !authReady) {
    return (
      <View style={[styles.rootShell, styles.center]}>
        <StatusBar barStyle="light-content" backgroundColor={THEME.background} translucent />
        <View style={[styles.statusBarFill, { height: Math.max(insets.top, 0) }]} />
        <Text style={{ color: THEME.text, fontSize: 18, fontWeight: '600' }}>Loading KatTracker...</Text>
      </View>
    );
  }

  if (isSupabaseConfigured && !authUser) {
    const localWorkoutsCount = Object.values(history || {}).reduce((acc, day) => {
      if (Array.isArray(day)) return acc + day.length;
      return acc + (day ? 1 : 0);
    }, 0);
    const hasLocal =
      localWorkoutsCount > 0 ||
      routines.length > 0 ||
      prs.length > 0 ||
      Object.keys(monsterState?.collection || {}).length > 0 ||
      (cat?.unlocked?.length > 0);
    return (
      <View style={styles.rootShell}>
        <StatusBar barStyle="light-content" backgroundColor={THEME.background} translucent />
        <View style={[styles.statusBarFill, { height: Math.max(insets.top, 0) }]} />
        <AuthScreen
          hasLocalData={hasLocal}
          localWorkoutsCount={localWorkoutsCount}
          localCat={cat}
          onAuthSuccess={(user) => {
            if (user) {
              setAuthUser(user);
              setAuthReady(true);
            }
          }}
        />
      </View>
    );
  }

  return (
    <View style={[styles.rootShell, isWide && styles.rootShellWide, isMedium && styles.rootShellMedium]}>
      <StatusBar barStyle="light-content" backgroundColor={THEME.background} translucent />
      {/* Solid fill behind status bar — covers the iOS white hairline SafeAreaView caused */}
      <View
        style={[
          styles.statusBarFill,
          {
            height: Math.max(insets.top, 0) + 2,
            marginBottom: -2
          }
        ]}
      />

      <View style={styles.container}>

      {isWide ? (
        <View style={styles.desktopTopBar}>
          <View style={styles.desktopTopLeft}>
            <View style={styles.brandMarkBox}>
              <Ionicons name="flash" size={15} color={THEME.accent} />
            </View>
            <Text style={styles.headerTitle}>KatTracker</Text>
            <LevelPill profile={profile} onPress={() => { haptic(8); setCurrentTab('profile'); }} />
            <StreakBadge profile={profile} onPress={() => { haptic(8); setCurrentTab('profile'); }} />
            {currentActiveRoutine ? (
              <View style={styles.topSplitBadge}>
                <Text style={styles.topSplitBadgeText}>{currentActiveRoutine.name}</Text>
              </View>
            ) : isSpontaneousMode ? (
              <View style={styles.topSplitBadge}>
                <Text style={styles.topSplitBadgeText}>Spontaneous</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.desktopTopTabs}>
            {[
              { id: 'today', label: 'Workout', icon: 'barbell-outline' },
              { id: 'routines', label: 'Routines', icon: 'layers-outline' },
              { id: 'schedule', label: 'Schedule', icon: 'calendar-outline' },
              { id: 'history', label: 'History', icon: 'stats-chart-outline' },
              { id: 'profile', label: 'Profile', isKat: true },
            ].map((nav) => {
              const active = currentTab === nav.id;
              return (
                <TouchableOpacity
                  key={nav.id}
                  style={[styles.desktopTopTabBtn, active && styles.desktopTopTabBtnActive]}
                  onPress={() => {
                    setCurrentTab(nav.id);
                    if (nav.id === 'history') setHistoryPane('log');
                  }}
                >
                  {nav.isKat ? (
                    <View style={{ position: 'relative' }}>
                      <CatMini size={16} equipped={cat.equipped} mood={katAutoMood} active={active} />
                      {incomingRequests.length > 0 ? (
                        <View style={[styles.tabRequestBadge, { top: -5, left: -7 }]}>
                          <Text style={styles.tabRequestBadgeText}>{incomingRequests.length}</Text>
                        </View>
                      ) : null}
                    </View>
                  ) : (
                    <Ionicons name={nav.icon} size={14} color={active ? '#FFF' : THEME.textMuted} />
                  )}
                  <Text style={[styles.desktopTopTabText, active && styles.desktopTopTabTextActive]}>{nav.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.desktopTopRight}>
            <TouchableOpacity
              style={[styles.topUpdatePill, { marginRight: 8 }]}
              onPress={() => { haptic(8); setUpdateLogVisible(true); }}
              activeOpacity={0.8}
              accessibilityLabel="Open update log"
            >
              <Ionicons name="sparkles-outline" size={12} color={THEME.accent} />
              <Text style={styles.topUpdatePillText}>Patch 2.2</Text>
            </TouchableOpacity>

            {(workoutStartedAt || isSpontaneousMode || isGymDayChecked) ? (
              <View style={styles.topLivePill}>
                <View style={styles.workoutLiveDot} />
                <LiveWorkoutClock
                  startedAt={workoutStartedAt}
                  pausedSeconds={workoutElapsedSeconds}
                  style={styles.topLiveClockText}
                />
                <Text style={styles.topLiveWord}>LIVE</Text>
              </View>
            ) : (
              <Text style={styles.headerSubtitle}>{todayStr}</Text>
            )}

            {(impromptuRoutine || isSpontaneousMode || isGymDayChecked) ? (
              <TouchableOpacity
                style={styles.topSwitchBtn}
                onPress={() => {
                  if (isSpontaneousMode) {
                    cancelEditingSession();
                  } else if (impromptuRoutine) {
                    setImpromptuRoutine(null);
                    setActiveWorkoutLogs({});
                    resetLiveSessionExtras();
                    haltWorkoutClock(true);
                    setIsGymDayChecked(false);
                  } else {
                    setIsGymDayChecked(false);
                    haltWorkoutClock(false);
                  }
                }}
              >
                <Text style={styles.topSwitchBtnText}>{isSpontaneousMode ? 'Cancel' : 'Switch'}</Text>
              </TouchableOpacity>
            ) : null}

            {(!isKatFedToday && cat?.lastCheckInDate !== todayStr) ? (
              <TouchableOpacity
                style={styles.topKatSnackBtn}
                onPress={() => {
                  haptic(8);
                  handleCatChange({ ...cat, lastCheckInDate: todayStr });
                  setProfileSubTab('kat');
                  setCurrentTab('profile');
                }}
              >
                <CatMini size={18} equipped={cat.equipped} mood={katAutoMood} active />
                <Text style={styles.topKatSnackText}>Feed Kat →</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      ) : (
        <View style={styles.mobileHeader}>
          <TouchableOpacity
            style={styles.mobileHeaderKatGroup}
            onPress={() => { haptic(8); setCurrentTab('profile'); }}
            activeOpacity={0.8}
          >
            <View style={styles.mobileAvatarRing}>
              <CatMini size={26} equipped={cat.equipped} mood={katAutoMood} active />
            </View>
            <View style={{ marginLeft: 8 }}>
              <Text style={styles.mobileHeaderKatName} numberOfLines={1}>
                {cloudProfile?.username ? `@${cloudProfile.username}` : (cat?.name?.trim() || 'Kat')}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={styles.mobileHeaderLvText}>LV {profile.level}</Text>
                {profile.streak >= 3 ? (
                  <Text style={styles.mobileHeaderMultText}> · {streakMultiplier(profile.streak).toFixed(2).replace(/\.00$/, '')}x</Text>
                ) : null}
              </View>
            </View>
          </TouchableOpacity>

          <View style={styles.mobileHeaderCenter}>
            <Text style={styles.mobileHeaderTitle} numberOfLines={1}>
              {currentActiveRoutine
                ? currentActiveRoutine.name
                : isSpontaneousMode
                  ? (isEditingSavedWorkout ? 'Edit Workout' : 'Spontaneous')
                  : 'KatTracker'}
            </Text>
            {(currentActiveRoutine || isSpontaneousMode) && (workoutStartedAt || isGymDayChecked || isSpontaneousMode) ? (
              <View style={styles.mobileSessionBadge}>
                <Text style={styles.mobileSessionBadgeText}>Session Active</Text>
              </View>
            ) : (
              <Text style={styles.headerSubtitle}>{todayStr}</Text>
            )}
          </View>

          <View style={styles.mobileHeaderRight}>
            <TouchableOpacity
              style={[styles.topUpdatePill, { marginRight: 6 }]}
              onPress={() => { haptic(8); setUpdateLogVisible(true); }}
              activeOpacity={0.8}
              accessibilityLabel="Open update log"
            >
              <Ionicons name="sparkles-outline" size={11} color={THEME.accent} />
              <Text style={[styles.topUpdatePillText, { fontSize: 10 }]}>v2.2</Text>
            </TouchableOpacity>

            {(workoutStartedAt || ((isSpontaneousMode || isGymDayChecked) && workoutElapsedSeconds > 0)) ? (
              <View style={styles.mobileLiveTimerGroup}>
                <View style={styles.mobileClockBox}>
                  <LiveWorkoutClock
                    startedAt={workoutStartedAt}
                    pausedSeconds={workoutElapsedSeconds}
                    style={styles.mobileClockText}
                  />
                </View>
                {workoutStartedAt ? (
                  <View style={styles.mobileLiveBadge}>
                    <View style={styles.mobileLiveDot} />
                    <Text style={styles.mobileLiveText}>LIVE</Text>
                  </View>
                ) : null}
              </View>
            ) : (
              <StreakBadge profile={profile} onPress={() => { haptic(8); setCurrentTab('profile'); }} />
            )}
          </View>
        </View>
      )}

      {incomingRequests.length > 0 ? (
        <TouchableOpacity
          style={styles.friendReqTopBanner}
          activeOpacity={0.85}
          onPress={() => {
            haptic(8);
            setProfileSubTab('friends');
            setCurrentTab('profile');
          }}
        >
          <View style={styles.friendReqTopBannerIcon}>
            <Ionicons name="person-add" size={14} color="#FFF" />
          </View>
          <Text style={styles.friendReqTopBannerText}>
            {incomingRequests.length === 1
              ? 'You have 1 friend request'
              : `You have ${incomingRequests.length} friend requests`}
          </Text>
          <Text style={styles.friendReqTopBannerAction}>View →</Text>
        </TouchableOpacity>
      ) : null}

      <PRBanner banner={prBanner} />
      <View style={[styles.workspaceBody, isWide && styles.workspaceBodyWide]}>
      <ScrollView
        style={styles.mainScroll}
        contentContainerStyle={[styles.scrollContainer, isWide && styles.scrollContainerWide]}
        keyboardShouldPersistTaps="handled"
      >

        {currentTab === 'today' && (
          <View>
            {!(isWide && (isSpontaneousMode || (currentActiveRoutine && isGymDayChecked))) ? (
              <View style={styles.todayTopTitleRow}>
                <Text style={[styles.viewTitle, { marginBottom: 0 }]}>
                  {isSpontaneousMode
                    ? (isEditingSavedWorkout ? 'Editing Workout' : 'Spontaneous Session')
                    : (currentActiveRoutine && isGymDayChecked)
                      ? currentActiveRoutine.name
                      : "Today's Workout"}
                </Text>
                {(impromptuRoutine && !isWide) ? (
                  <TouchableOpacity
                    style={styles.mobileClearChip}
                    onPress={() => {
                      setImpromptuRoutine(null);
                      setActiveWorkoutLogs({});
                      resetLiveSessionExtras();
                      haltWorkoutClock(true);
                      setIsGymDayChecked(false);
                    }}
                  >
                    <Text style={styles.mobileClearChipText}>Switch</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}

            {(!isWide && !isKatFedToday && cat?.lastCheckInDate !== todayStr) ? (
              <TouchableOpacity
                style={styles.katCheckInBanner}
                activeOpacity={0.85}
                onPress={() => {
                  haptic(8);
                  handleCatChange({ ...cat, lastCheckInDate: todayStr });
                  setProfileSubTab('kat');
                  setCurrentTab('profile');
                }}
              >
                <CatMini size={34} equipped={cat.equipped} mood={katAutoMood} active />
                <View style={{ flex: 1, marginLeft: 12, marginRight: 8 }}>
                  <Text style={styles.katCheckInTitle}>{dailyKatCheckInText}</Text>
                  <Text style={styles.katCheckInSub}>Tap to visit & feed your Kat</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={THEME.accent} />
              </TouchableOpacity>
            ) : null}

            <View style={styles.todayPaneRow}>
              <TouchableOpacity
                style={[styles.todayPaneBtn, todayPane === 'workout' && styles.todayPaneBtnActive]}
                onPress={() => setTodayPane('workout')}
              >
                <Text style={[styles.todayPaneBtnText, todayPane === 'workout' && styles.todayPaneBtnTextActive]}>Workout</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.todayPaneBtn, todayPane === 'stats' && styles.todayPaneBtnActive]}
                onPress={() => setTodayPane('stats')}
              >
                <Text style={[styles.todayPaneBtnText, todayPane === 'stats' && styles.todayPaneBtnTextActive]}>Stats</Text>
              </TouchableOpacity>
            </View>

            {todayPane === 'stats' ? (
              <>
                <StrengthRanksCard
                  rankedExercises={profile.ranks || []}
                  onSeeAll={() => setStrengthRanksModalVisible(true)}
                />

                <View style={styles.motivationCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.motivationTitle}>Weekly Goal</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <TouchableOpacity style={styles.proteinGoalBtn} onPress={() => changeWeeklyGoal(-1)}>
                        <Text style={styles.proteinGoalBtnText}>−</Text>
                      </TouchableOpacity>
                      <Text style={styles.goalDaysText}>{weeklyGoal} days</Text>
                      <TouchableOpacity style={styles.proteinGoalBtn} onPress={() => changeWeeklyGoal(1)}>
                        <Text style={styles.proteinGoalBtnText}>+</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                  <View style={{ alignItems: 'center', marginTop: 6 }}>
                    <GoalRing value={daysThisWeek} goal={weeklyGoal} />
                    <Text style={styles.ringHint}>
                      {daysThisWeek >= weeklyGoal
                        ? 'Goal hit. Rest up or go for extra credit.'
                        : `${weeklyGoal - daysThisWeek} more gym day${weeklyGoal - daysThisWeek === 1 ? '' : 's'} to go`}
                    </Text>
                  </View>
                </View>

                <View style={styles.motivationCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.motivationTitle}>Weekly Volume</Text>
                    <Text style={styles.cardMutedText}>kg lifted · last 8 wks</Text>
                  </View>
                  <View style={styles.volRow}>
                    {weeklyStats.map((w, i) => {
                      const isNow = i === weeklyStats.length - 1;
                      return (
                        <View key={w.label} style={styles.volCol}>
                          <Text style={styles.volValue}>{w.volume > 0 ? (w.volume >= 1000 ? `${(w.volume / 1000).toFixed(1)}k` : Math.round(w.volume)) : ''}</Text>
                          <View style={styles.volTrack}>
                            <View style={[styles.volFill, { height: `${Math.max(w.volume > 0 ? 6 : 0, (w.volume / weeklyMaxVolume) * 100)}%`, backgroundColor: isNow ? THEME.accent : THEME.accentAlt, opacity: isNow ? 1 : 0.55 }]} />
                          </View>
                          <Text style={[styles.volLabel, isNow && { color: THEME.text }]}>{w.label}</Text>
                        </View>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.motivationCard}>
                  <Text style={styles.motivationTitle}>Streak</Text>
                  <View style={styles.motivationRow}>
                    <View style={[styles.motivationPill, { marginRight: 0 }]}>
                      <Ionicons name="flame" size={18} color="#F59E0B" style={{ marginRight: 8 }} />
                      <View>
                        <Text style={styles.motivationPillLabel}>Gym streak</Text>
                        <Text style={styles.motivationPillValue}>
                          {gymStreak} day{gymStreak === 1 ? '' : 's'}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>

                <View style={styles.reportCard}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.reportCardTitle}>Weekly Report</Text>
                      <Text style={styles.reportCardHint}>
                        {weeklyReport.weekStartStr} → {weeklyReport.weekEnd}
                      </Text>
                    </View>
                    <TouchableOpacity style={styles.smallAccentBtn} onPress={() => setWeeklyReportVisible(true)}>
                      <Text style={styles.smallAccentBtnText}>Open</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.reportPreviewLine}>
                    {weeklyReport.workoutDays} gym days · {weeklyReport.totalSets} sets · {formatWorkoutDurationLabel(weeklyReport.totalWorkoutSeconds) || '0 min'} gym time
                  </Text>
                </View>

                <View style={styles.reportCard}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.reportCardTitle}>Monthly Photos</Text>
                      <Text style={styles.reportCardHint}>
                        {formatMonthLabel(getMonthKey())}: {(monthlyPhotos[getMonthKey()]?.photos || []).length}/{MAX_MONTHLY_PHOTOS} pics
                      </Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', marginTop: 10 }}>
                    <TouchableOpacity
                      style={[styles.primaryButton, { flex: 1, marginRight: 8, opacity: photoPicking ? 0.6 : 1 }]}
                      disabled={photoPicking}
                      onPress={() => pickMonthlyPhoto(true, getMonthKey())}
                    >
                      <Text style={styles.primaryButtonText}>{photoPicking ? 'Opening…' : 'Camera'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.primaryButton, { flex: 1, backgroundColor: THEME.surfaceLight, opacity: photoPicking ? 0.6 : 1 }]}
                      disabled={photoPicking}
                      onPress={() => pickMonthlyPhoto(false, getMonthKey())}
                    >
                      <Text style={[styles.primaryButtonText, { color: THEME.text }]}>
                        {photoPicking ? 'Opening…' : 'Gallery'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
                    {(monthlyPhotos[getMonthKey()]?.photos || []).map((photo) => (
                      <View key={photo.id} style={styles.photoThumbWrap}>
                        <Image source={{ uri: photo.uri }} style={styles.photoThumb} />
                        <TouchableOpacity
                          style={styles.photoDeleteBtn}
                          onPress={() => removeMonthlyPhoto(getMonthKey(), photo.id)}
                        >
                          <Ionicons name="trash" size={14} color="#FFF" />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </ScrollView>

                  <View style={{ flexDirection: 'row', marginTop: 8 }}>
                    <TouchableOpacity style={[styles.proteinQuickBtn, { marginRight: 8 }]} onPress={() => setAlbumVisible(true)}>
                      <Text style={styles.proteinQuickBtnText}>Album</Text>
                    </TouchableOpacity>
                    {(monthlyPhotos[getPreviousMonthKey(getMonthKey())]?.photos || []).length > 0 ? (
                      <TouchableOpacity
                        style={styles.proteinQuickBtn}
                        onPress={() => openMonthlyCompare(getPreviousMonthKey(getMonthKey()))}
                      >
                        <Text style={styles.proteinQuickBtnText}>Compare</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>

                <View style={styles.recoveryPanelCard}>
                  <Text style={styles.recoveryPanelTitle}>Body Map</Text>
                  <Text style={[styles.recoveryDetailsLink, { color: THEME.textMuted, marginBottom: 12 }]}>Live recovery status of every muscle group</Text>
                  <MuscleMap recovery={recoveryMatrix} />
                </View>

                <View style={styles.recoveryPanelCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.recoveryPanelTitle}>Recovery</Text>
                    <TouchableOpacity onPress={() => setRecoverySettingsVisible(true)}>
                      <Text style={styles.recoveryDetailsLink}>Details</Text>
                    </TouchableOpacity>
                  </View>

                  {recoveryMatrix.map((item) => {
                    const hasSubs = item.subItems && item.subItems.length > 0;
                    const expanded = !!expandedRecoveryGroups[item.category];
                    return (
                      <View key={item.category}>
                        <TouchableOpacity
                          activeOpacity={hasSubs ? 0.7 : 1}
                          disabled={!hasSubs}
                          onPress={() => hasSubs && setExpandedRecoveryGroups((prev) => ({
                            ...prev,
                            [item.category]: !prev[item.category]
                          }))}
                          style={styles.recoveryLineRow}
                        >
                          <View style={[styles.recoveryLineCategoryWrap]}>
                            <Text style={styles.recoveryLineCategory}>{item.category}</Text>
                            {hasSubs ? (
                              <Ionicons
                                name={expanded ? 'chevron-down' : 'chevron-forward'}
                                size={13}
                                color={THEME.textMuted}
                                style={{ marginLeft: 3 }}
                              />
                            ) : null}
                          </View>
                          <View style={styles.recoveryLineBarTrack}>
                            <View style={[styles.recoveryLineBarFill, { width: `${item.progress * 100}%`, backgroundColor: item.color }]} />
                          </View>
                          <View style={styles.recoveryLineRightCol}>
                            <Text style={[styles.recoveryLineStatus, { color: item.color }]}>{item.status}</Text>
                            <Text style={styles.recoveryLineTime}>
                              {item.hoursLeft <= 0 ? '0h left' : `${Math.ceil(item.hoursLeft)}h left`}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        {hasSubs && expanded ? (
                          <View style={styles.subGroupContainer}>
                            {item.subItems.map((sub) => (
                              <View key={sub.category} style={styles.subRecoveryRow}>
                                <Text style={styles.subCategoryText}>{sub.category}</Text>
                                <View style={styles.recoveryLineBarTrack}>
                                  <View style={[styles.recoveryLineBarFill, { width: `${sub.progress * 100}%`, backgroundColor: sub.color }]} />
                                </View>
                                <View style={styles.recoveryLineRightCol}>
                                  <Text style={[styles.recoveryLineStatus, { color: sub.color, fontSize: 12 }]}>{sub.status}</Text>
                                  <Text style={styles.recoveryLineTime}>
                                    {sub.hoursLeft <= 0 ? '0h left' : `${Math.ceil(sub.hoursLeft)}h left`}
                                  </Text>
                                </View>
                              </View>
                            ))}
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </View>

                <View style={styles.weeklySetsCard}>
                  <Text style={styles.weeklySetsTitle}>Weighted sets this week</Text>
                  <Text style={styles.weeklySetsHint}>Resets every Monday · Tap a group with › to expand</Text>

                  {weeklySetsMatrix.map((item) => {
                    const hasSubs = item.subItems && item.subItems.length > 0;
                    const expanded = !!expandedWeeklyGroups[item.category];
                    return (
                      <View key={item.category}>
                        <TouchableOpacity
                          activeOpacity={hasSubs ? 0.7 : 1}
                          disabled={!hasSubs}
                          onPress={() => hasSubs && setExpandedWeeklyGroups((prev) => ({
                            ...prev,
                            [item.category]: !prev[item.category]
                          }))}
                          style={styles.weeklySetsRow}
                        >
                          <View style={styles.recoveryLineCategoryWrap}>
                            <Text style={styles.weeklySetsCategory}>{item.category}</Text>
                            {hasSubs ? (
                              <Ionicons
                                name={expanded ? 'chevron-down' : 'chevron-forward'}
                                size={13}
                                color={THEME.textMuted}
                                style={{ marginLeft: 3 }}
                              />
                            ) : null}
                          </View>
                          <View style={styles.weeklySetsBarTrack}>
                            <View
                              style={[
                                styles.weeklySetsBarFill,
                                {
                                  width: `${item.barWidth * 100}%`,
                                  backgroundColor: item.count > 0 ? item.color : 'transparent'
                                }
                              ]}
                            />
                          </View>
                          <Text style={styles.weeklySetsCount}>{item.count}</Text>
                        </TouchableOpacity>

                        {hasSubs && expanded ? (
                          <View style={styles.subGroupContainer}>
                            {item.subItems.map((sub) => (
                              <View key={sub.category} style={styles.subWeeklyRow}>
                                <Text style={styles.subCategoryText}>{sub.category}</Text>
                                <View style={styles.weeklySetsBarTrack}>
                                  <View
                                    style={[
                                      styles.weeklySetsBarFill,
                                      {
                                        width: `${sub.barWidth * 100}%`,
                                        backgroundColor: sub.count > 0 ? sub.color : 'transparent'
                                      }
                                    ]}
                                  />
                                </View>
                                <Text style={[styles.weeklySetsCount, { fontSize: 13 }]}>{sub.count}</Text>
                              </View>
                            ))}
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              </>
            ) : isSpontaneousMode ? (
              <View style={styles.activeSessionCard}>
                <HorizontalExercisePager
                  pagerRef={workoutPagerRef}
                  isWide={isWide}
                  viewMode={workoutViewMode}
                  onActiveIndexChange={setActivePagerIndex}
                  exercises={spontaneousExercises}
                  activeWorkoutLogs={activeWorkoutLogs}
                  customExerciseMuscles={customExerciseMuscles}
                  workoutNote={workoutNote}
                  onChangeNote={setWorkoutNote}
                  onAddExercise={() => setAddWorkoutExModalVisible(true)}
                  onSaveWorkout={handleSaveSpontaneousSession}
                  saveLabel={isEditingSavedWorkout ? 'Save Changes' : 'Finish & Save Workout'}
                  onCancel={cancelEditingSession}
                  cancelLabel={isEditingSavedWorkout ? 'Cancel Edit' : 'Cancel Session'}
                  renderExercise={(ex) => (
                    <ExerciseSetLogger
                      key={ex.id}
                      exercise={ex}
                      sets={activeWorkoutLogs[ex.id]}
                      pastSets={getPreviousPerformance(ex.name, editingHistoryDate || todayStr)}
                      records={getRecords(ex.name)}
                      isUnilateral={isExerciseUnilateral(ex)}
                      {...loggerProps}
                    />
                  )}
                />
              </View>
            ) : (isTodayCompleted && !impromptuRoutine) ? (
              <>
                <View style={styles.completedBannerCard}>
                  <Ionicons name="checkmark-circle" size={44} color={THEME.success} style={{ marginBottom: 10 }} />
                  <Text style={styles.completedBannerTitle}>Workout Saved</Text>
                  <Text style={styles.completedBannerMuted}>
                    {todayHistoryEntry?.routineName || 'Today'} is saved in history. You can still edit it or start another session.
                  </Text>
                  <TouchableOpacity
                    style={[styles.primaryButton, { marginTop: 16 }]}
                    onPress={handleEditTodayWorkout}
                  >
                    <Text style={styles.primaryButtonText}>Edit Today's Workout</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.primaryButton, { marginTop: 10, backgroundColor: THEME.surfaceLight }]}
                    onPress={() => setCurrentTab('history')}
                  >
                    <Text style={[styles.primaryButtonText, { color: THEME.text, fontSize: 13 }]}>View History</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Start Another Workout</Text>
                  <Text style={styles.cardMutedText}>Do a second session today:</Text>

                  <TouchableOpacity
                    style={[styles.spontaneousLaunchBtn, { marginTop: 12 }]}
                    onPress={handleStartSpontaneousSession}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="flash-sharp" size={18} color="#FFF" style={{ marginRight: 8 }} />
                    <Text style={styles.spontaneousLaunchBtnText}>Start Spontaneous Session</Text>
                  </TouchableOpacity>

                  {routines.length === 0 ? (
                    <Text style={{ color: THEME.textMuted, marginTop: 10, textAlign: 'center' }}>
                      No routines yet. Create one in Routines.
                    </Text>
                  ) : (
                    <View style={{ marginTop: 8 }}>
                      {routines.map(r => (
                        <TouchableOpacity
                          key={r.id}
                          style={styles.flexibleRoutineItem}
                          onPress={() => handleStartExtraRoutine(r)}
                        >
                          <Text style={{ color: THEME.text, fontWeight: '600' }}>Start {r.name}</Text>
                          <Ionicons name="play-circle" size={20} color={r.color} />
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              </>
            ) : (
              <>
                {currentActiveRoutine && !isGymDayChecked ? (
                  <View style={styles.card}>
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1, marginRight: 8 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <View style={[styles.routineColorDot, { backgroundColor: currentActiveRoutine.color || THEME.accent }]} />
                          <Text style={styles.cardTitle}>{currentActiveRoutine.name}</Text>
                        </View>
                        <Text style={styles.cardMutedText}>
                          {impromptuRoutine
                            ? (isTodayCompleted ? 'Extra session for today' : 'Loaded for today')
                            : `Scheduled for ${getTodayDayName()}`}
                        </Text>
                      </View>
                      <View style={[styles.badge, { backgroundColor: THEME.surfaceLight, borderWidth: 1, borderColor: THEME.border }]}>
                        <Text style={{ color: THEME.text, fontWeight: '700', fontSize: 12, ...TABULAR_NUMS }}>
                          {currentActiveRoutine.exercises.length + sessionExtraExercises.length} Exercises
                        </Text>
                      </View>
                    </View>
                    {impromptuRoutine && (
                      <TouchableOpacity
                        style={styles.clearImpromptuBtn}
                        onPress={() => {
                          setImpromptuRoutine(null);
                          setActiveWorkoutLogs({});
                          resetLiveSessionExtras();
                          haltWorkoutClock(true);
                          setIsGymDayChecked(false);
                        }}
                      >
                        <Text style={{ color: THEME.textMuted, fontSize: 12, fontWeight: '600' }}>Switch Routine</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ) : currentActiveRoutine && isGymDayChecked ? null : (
                  <View style={styles.card}>
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1, marginRight: 10 }}>
                        <Text style={styles.cardTitle}>Rest / Flexible Day</Text>
                        <Text style={styles.cardMutedText}>Nothing scheduled for {getTodayDayName()}. Pick a routine or recover:</Text>
                      </View>
                      <View style={styles.restDayBadge}>
                        <Text style={styles.restDayBadgeText}>OPEN</Text>
                      </View>
                    </View>

                    <View style={{ marginTop: 14 }}>
                      {routines.map(r => (
                        <TouchableOpacity
                          key={r.id}
                          style={styles.flexibleRoutineItem}
                          onPress={() => setImpromptuRoutine(r)}
                        >
                          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <Text style={{ color: THEME.text, fontWeight: '600', fontSize: 14 }}>Start {r.name}</Text>
                            <Text style={[styles.tabularText, { color: THEME.textMuted, fontSize: 11, marginLeft: 8 }]}>
                              {r.exercises?.length || 0} ex
                            </Text>
                          </View>
                          <Ionicons name="play-circle" size={20} color={r.color} />
                        </TouchableOpacity>
                      ))}
                      <TouchableOpacity style={styles.secondaryOutlineBtn} onPress={() => setCurrentTab('routines')}>
                        <Ionicons name="layers-outline" size={16} color={THEME.text} style={{ marginRight: 7 }} />
                        <Text style={styles.secondaryOutlineBtnText}>Manage Routines</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {!currentActiveRoutine && !isTodayCompleted && (
                  isTodayRestLogged ? (
                    <View style={[styles.toggleCard, { borderColor: withAlpha(THEME.success, 0.45) }]}>
                      <View style={styles.toggleCenterBtn}>
                        <Ionicons name="checkmark-circle" size={18} color={THEME.success} style={{ marginRight: 7 }} />
                        <Text style={[styles.toggleText, { color: THEME.success }]}>Rest day logged · Streak protected</Text>
                      </View>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={styles.toggleCard}
                      activeOpacity={0.8}
                      onPress={() => { haptic(8); setRestConfirmVisible(true); }}
                    >
                      <View style={styles.toggleCenterBtn}>
                        <Ionicons name="moon-outline" size={16} color={THEME.accent} style={{ marginRight: 7 }} />
                        <Text style={styles.toggleText}>Ready to log rest day?</Text>
                      </View>
                    </TouchableOpacity>
                  )
                )}

                {currentActiveRoutine && (
                  isGymDayChecked ? (
                    <View style={styles.activeSessionCard}>
                      <HorizontalExercisePager
                        pagerRef={workoutPagerRef}
                        isWide={isWide}
                        viewMode={workoutViewMode}
                        onActiveIndexChange={setActivePagerIndex}
                        exercises={getResolvedRoutineExercises(currentActiveRoutine)}
                        activeWorkoutLogs={activeWorkoutLogs}
                        customExerciseMuscles={customExerciseMuscles}
                        workoutNote={workoutNote}
                        onChangeNote={setWorkoutNote}
                        onAddExercise={() => setAddWorkoutExModalVisible(true)}
                        onSaveWorkout={handleSaveWorkoutSession}
                        saveLabel="Finish & Save Session"
                        onCancel={() => {
                          setIsGymDayChecked(false);
                          haltWorkoutClock(false);
                        }}
                        cancelLabel="Pause Session"
                        renderExercise={(ex) => (
                          <ExerciseSetLogger
                            key={ex.id}
                            exercise={ex}
                            sets={activeWorkoutLogs[ex.id]}
                            pastSets={getPreviousPerformance(ex.name, todayStr)}
                            records={getRecords(ex.name)}
                            isUnilateral={isExerciseUnilateral(ex)}
                            {...loggerProps}
                          />
                        )}
                      />
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={styles.startSessionHeroBtn}
                      activeOpacity={0.85}
                      onPress={() => {
                        haptic(12);
                        setIsGymDayChecked(true);
                        beginWorkoutClock(workoutElapsedSeconds);
                      }}
                    >
                      <Ionicons name="play" size={16} color="#FFFFFF" style={{ marginRight: 8 }} />
                      <Text style={styles.startSessionHeroText}>Start {currentActiveRoutine.name}</Text>
                    </TouchableOpacity>
                  )
                )}

                {!isGymDayChecked && (
                  <TouchableOpacity
                    style={styles.spontaneousLaunchBtn}
                    onPress={handleStartSpontaneousSession}
                    activeOpacity={0.75}
                  >
                    <View style={styles.spontaneousLaunchLeft}>
                      <View style={styles.spontaneousLaunchIconBox}>
                        <Ionicons name="flash-sharp" size={16} color={THEME.accent} />
                      </View>
                      <View>
                        <Text style={styles.spontaneousLaunchBtnText}>Start Spontaneous Session</Text>
                        <Text style={styles.spontaneousLaunchSub}>Freestyle workout · Add exercises as you go</Text>
                      </View>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={THEME.textMuted} />
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>
        )}

        {currentTab === 'profile' && (
          <View>
            <Text style={styles.viewTitle}>Profile</Text>
            <ProfileView
              profile={profile}
              onThemeChange={handleThemeChange}
              cat={cat}
              onCatChange={handleCatChange}
              extraCoins={(prCoinBank?.coins || 0) + (monsterState?.soldCoins || 0) + (monsterState?.bonusCoins || 0)}
              monsterState={monsterState}
              todayDateStr={todayStr}
              onScanMonster={handleBuyMonsterPack}
              onRedeemCode={handleRedeemCode}
              onOpenRewardPack={handleOpenRewardPack}
              autoMood={katAutoMood}
              onFeedKat={handleFeedKat}
              history={history}
              exercisePool={combinedExercisePool}
              onImportWorkouts={handleConfirmWorkoutImport}
              lastImportBanner={lastImportBanner}
              activeSubTab={profileSubTab}
              onSubTabChange={setProfileSubTab}
              authUser={authUser}
              cloudProfile={cloudProfile}
              onCloudProfileUpdated={setCloudProfile}
              onLogout={handleCloudLogout}
              syncStatus={syncStatus}
              lastSyncedAt={lastSyncedAt}
              onManualSync={() => {
                if (!authUser?.id) return;
                const uname =
                  cloudProfile?.username ||
                  authUser.user_metadata?.username ||
                  String(authUser.email || '').split('@')[0] ||
                  'lifter';
                runCloudSyncWithState(authUser, uname, buildFullStateSnapshot());
                refreshFriendsState();
              }}
              friends={friends}
              incomingRequests={incomingRequests}
              outgoingRequests={outgoingRequests}
              loadingFriends={loadingFriends}
              onRefreshFriends={refreshFriendsState}
              adminUnlocked={!!monsterState?.adminUnlocked}
              onOpenAdminStudio={() => setAdminStudioVisible(true)}
              adminMoodOverride={adminMoodOverride}
              workoutViewMode={workoutViewMode}
              onChangeWorkoutViewMode={handleChangeWorkoutViewMode}
            />
          </View>
        )}

        {currentTab === 'routines' && (
          <View>
            <View style={styles.rowBetween}>
              <Text style={styles.viewTitle}>Routines</Text>
              <TouchableOpacity style={styles.smallAccentBtn} onPress={() => setRoutineModalVisible(true)}>
                <Ionicons name="add-sharp" size={16} color={THEME.accent} />
                <Text style={styles.smallAccentBtnText}>New Routine</Text>
              </TouchableOpacity>
            </View>

            {routines.length === 0 ? (
              <View style={styles.card}>
                <Text style={{ color: THEME.textMuted, textAlign: 'center' }}>No routines yet. Create one to get started.</Text>
              </View>
            ) : (
              routines.map(r => (
                <View key={r.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                      <View style={[styles.routineColorDot, { backgroundColor: r.color || THEME.accent }]} />
                      <Text style={styles.cardTitle}>{r.name}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <TouchableOpacity onPress={() => handleStartEditRoutine(r)} style={{ marginRight: 12 }}>
                        <Ionicons name="pencil" size={18} color={THEME.textMuted} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDeleteRoutine(r.id)}>
                        <Ionicons name="trash-outline" size={18} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={{ marginTop: 10 }}>
                    {r.exercises.map((ex, idx) => {
                      const muscles = resolveExerciseCategories(ex.name, customExerciseMuscles);
                      const needsTag = needsSubgroupTagging(muscles);
                      return (
                        <View key={ex.id || idx} style={styles.routineExRow}>
                          <Text style={[styles.routineExText, { flex: 1 }]}>
                            • {ex.name} ({ex.defaultSets} sets)
                          </Text>
                          {needsTag ? (
                            <TouchableOpacity
                              style={styles.unknownMuscleBtn}
                              onPress={() => openMusclePicker({ name: ex.name, mode: 'tag' })}
                              activeOpacity={0.75}
                            >
                              <Text style={styles.unknownMuscleBtnText}>!</Text>
                            </TouchableOpacity>
                          ) : (
                            <TouchableOpacity
                              onPress={() => openMusclePicker({ name: ex.name, mode: 'tag' })}
                              activeOpacity={0.75}
                            >
                              <Text style={styles.routineExMuscleTag}>{muscles.join(' · ')}</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      );
                    })}
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {currentTab === 'schedule' && (
          <View>
            <Text style={[styles.viewTitle, { marginBottom: 4 }]}>This Week</Text>
            <Text style={[styles.cardMutedText, { marginBottom: 14 }]}>
              Week of {scheduleWeekStart} · Resets every Monday
            </Text>
            {DAYS_OF_WEEK.map(day => {
              const assignedRoutineId = schedule[day];
              const routine = routines.find(r => r.id === assignedRoutineId);
              const isToday = day === getTodayDayName();
              return (
                <View key={day} style={[styles.scheduleRowCard, isToday && { borderColor: THEME.accent }]}>
                  <View>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Text style={styles.dayText}>{day}</Text>
                      {isToday ? (
                        <Text style={{ color: THEME.accent, fontSize: 10, fontWeight: '800', marginLeft: 8, letterSpacing: 0.6 }}>
                          TODAY
                        </Text>
                      ) : null}
                    </View>
                    <Text style={{ color: routine ? routine.color : THEME.textMuted, fontSize: 13, fontWeight: '600', marginTop: 2 }}>
                      {routine ? routine.name : 'Rest / Unassigned'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.assignBtn}
                    onPress={() => {
                      setSelectedScheduleDay(day);
                      setSchedulerModalVisible(true);
                    }}
                  >
                    <Text style={{ color: THEME.text, fontSize: 12, fontWeight: '600' }}>Assign</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}

        {currentTab === 'history' && (
          <View>
            <View style={styles.rowBetween}>
              <Text style={styles.viewTitle}>History</Text>
              <Text style={styles.sectionMetaBadge}>
                {Object.keys(history).length} {Object.keys(history).length === 1 ? 'DAY' : 'DAYS'}
              </Text>
            </View>

            <View style={styles.historyPaneRow}>
              <TouchableOpacity
                style={[styles.historyPaneBtn, historyPane === 'log' && styles.historyPaneBtnActive]}
                onPress={() => setHistoryPane('log')}
              >
                <Ionicons name="stats-chart" size={15} color={historyPane === 'log' ? THEME.accent : THEME.textMuted} />
                <Text style={[styles.historyPaneBtnText, historyPane === 'log' && styles.historyPaneBtnTextActive]}>
                  Workouts
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.historyPaneBtn, historyPane === 'prs' && styles.historyPaneBtnActive]}
                onPress={() => setHistoryPane('prs')}
              >
                <Ionicons name="trophy" size={15} color={historyPane === 'prs' ? THEME.accent : THEME.textMuted} />
                <Text style={[styles.historyPaneBtnText, historyPane === 'prs' && styles.historyPaneBtnTextActive]}>
                  PRs {prs.length > 0 ? `(${prs.length})` : ''}
                </Text>
              </TouchableOpacity>
            </View>

            {historyPane === 'log' ? (
              <>
                {(() => {
                  const totalSessionsCount = Object.keys(history).reduce(
                    (sum, d) => sum + getSessionsForDate(history, d).filter(sessionHasPerformedWork).length,
                    0
                  );
                  const heatmapWeeks = generateHeatmapDates();
                  let loggedInWindow = 0;
                  let totalSetsInWindow = 0;
                  heatmapWeeks.forEach((wk) => {
                    wk.forEach((d) => {
                      const ds = getSessionsForDate(history, d).filter(sessionHasPerformedWork);
                      if (ds.length > 0) {
                        loggedInWindow += 1;
                        ds.forEach((s) => {
                          totalSetsInWindow += getSessionWorkingSetsAndVolume(s).sets;
                        });
                      }
                    });
                  });

                  const monthLabels = heatmapWeeks.map((wk, idx) => {
                    const hasFirstOfMonth = wk.find((d) => d.endsWith('-01'));
                    if (hasFirstOfMonth) {
                      const m = parseInt(hasFirstOfMonth.split('-')[1], 10) - 1;
                      return HEATMAP_MONTH_NAMES[m];
                    }
                    if (idx === 0) {
                      const nextHasFirst = heatmapWeeks[1]?.some((d) => d.endsWith('-01'));
                      if (!nextHasFirst) {
                        const m = parseInt(wk[0].split('-')[1], 10) - 1;
                        return HEATMAP_MONTH_NAMES[m];
                      }
                    }
                    return '';
                  });

                  const inspectedDate = hoveredHeatmapDate || todayStr;
                  const inspectedSessions = getSessionsForDate(history, inspectedDate).filter(sessionHasPerformedWork);
                  const inspectedLatest = inspectedSessions[inspectedSessions.length - 1];
                  const inspectedStats = inspectedSessions.reduce(
                    (acc, s) => {
                      const m = getSessionWorkingSetsAndVolume(s);
                      return { sets: acc.sets + m.sets, volume: acc.volume + m.volume };
                    },
                    { sets: 0, volume: 0 }
                  );

                  return (
                    <>
                      <View style={styles.historyKpiRow}>
                        <View style={styles.historyKpiCard}>
                          <Text style={styles.historyKpiVal}>{totalSessionsCount}</Text>
                          <Text style={styles.historyKpiLabel}>SESSIONS</Text>
                        </View>
                        <View style={styles.historyKpiCard}>
                          <Text style={styles.historyKpiVal}>{gymStreak}d</Text>
                          <Text style={styles.historyKpiLabel}>STREAK</Text>
                        </View>
                        <View style={[styles.historyKpiCard, { marginRight: 0 }]}>
                          <Text style={styles.historyKpiVal}>{daysThisWeek}/{weeklyGoal}</Text>
                          <Text style={styles.historyKpiLabel}>THIS WEEK</Text>
                        </View>
                      </View>

                      <View style={styles.card}>
                        <View style={styles.rowBetween}>
                          <View>
                            <Text style={styles.cardTitle}>Training Heatmap</Text>
                            <Text style={styles.cardMutedText}>
                              15 weeks · {loggedInWindow} days · {totalSetsInWindow} sets
                            </Text>
                          </View>
                          <View style={styles.heatmapCountBadge}>
                            <Text style={styles.heatmapCountText}>{loggedInWindow} / 105d</Text>
                          </View>
                        </View>

                        <View style={styles.heatmapGridWrap}>
                          <View style={styles.heatmapDayAxis}>
                            <Text style={styles.heatmapMonthSpacer} />
                            <Text style={styles.heatmapDayAxisText}>M</Text>
                            <Text style={styles.heatmapDayAxisText} />
                            <Text style={styles.heatmapDayAxisText}>W</Text>
                            <Text style={styles.heatmapDayAxisText} />
                            <Text style={styles.heatmapDayAxisText}>F</Text>
                            <Text style={styles.heatmapDayAxisText} />
                            <Text style={styles.heatmapDayAxisText} />
                          </View>
                          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
                            <View>
                              <View style={{ position: 'relative', height: 16, marginBottom: 4 }}>
                                {monthLabels.map((lbl, idx) =>
                                  lbl ? (
                                    <Text key={idx} style={[styles.heatmapMonthText, { left: idx * 19 }]}>
                                      {lbl}
                                    </Text>
                                  ) : null
                                )}
                              </View>
                              <View style={{ flexDirection: 'row' }}>
                                {heatmapWeeks.map((week, wIdx) => (
                                  <View key={wIdx} style={{ marginRight: 5 }}>
                                    {week.map((dateStr) => {
                                      const isFuture = dateStr > todayStr;
                                      const daySessions = isFuture
                                        ? []
                                        : getSessionsForDate(history, dateStr).filter(sessionHasPerformedWork);
                                      const isLogged = daySessions.length > 0;
                                      const daySets = daySessions.reduce(
                                        (sum, s) => sum + getSessionWorkingSetsAndVolume(s).sets,
                                        0
                                      );
                                      const isToday = dateStr === todayStr;
                                      const isInspected = inspectedDate === dateStr;

                                      let cellColor = THEME.surfaceLight;
                                      if (isLogged) {
                                        if (daySets >= 17 || daySessions.length > 1) {
                                          cellColor = THEME.accent;
                                        } else if (daySets >= 9) {
                                          cellColor = withAlpha(THEME.accent, 0.68);
                                        } else {
                                          cellColor = withAlpha(THEME.accent, 0.36);
                                        }
                                      }

                                      const webHoverProps = Platform.OS === 'web'
                                        ? { onMouseEnter: () => !isFuture && setHoveredHeatmapDate(dateStr) }
                                        : {};
                                      return (
                                        <TouchableOpacity
                                          key={dateStr}
                                          disabled={isFuture}
                                          {...webHoverProps}
                                          style={[
                                            styles.heatmapCell,
                                            { backgroundColor: cellColor },
                                            !isLogged && !isFuture && styles.heatmapCellEmpty,
                                            isFuture && styles.heatmapCellFuture,
                                            isToday && styles.heatmapCellToday,
                                            isInspected && !isFuture && styles.heatmapCellSelected,
                                          ]}
                                          onPress={() => {
                                            if (isFuture) return;
                                            setHoveredHeatmapDate(dateStr);
                                            if (isLogged) openHistoryDay(dateStr);
                                          }}
                                        />
                                      );
                                    })}
                                  </View>
                                ))}
                              </View>
                            </View>
                          </ScrollView>
                        </View>

                        <View style={styles.heatmapInspector}>
                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                              <Text style={styles.heatmapInspectorDate}>{formatShortDateHeader(inspectedDate)}</Text>
                              <Text style={styles.heatmapInspectorIso}>{inspectedDate}</Text>
                            </View>
                            <Text style={styles.heatmapInspectorDetail}>
                              {inspectedLatest
                                ? `${inspectedLatest.routineName}${inspectedSessions.length > 1 ? ` (+${inspectedSessions.length - 1})` : ''} · ${inspectedStats.sets} sets · ${inspectedStats.volume.toLocaleString()} kg${formatWorkoutDurationLabel(inspectedLatest.durationSeconds) ? ` · ${formatWorkoutDurationLabel(inspectedLatest.durationSeconds)}` : ''}`
                                : 'Rest day · No workout logged'}
                            </Text>
                          </View>
                          {inspectedLatest ? (
                            <TouchableOpacity style={styles.heatmapInspectorBtn} onPress={() => openHistoryDay(inspectedDate)}>
                              <Text style={styles.heatmapInspectorBtnText}>Open</Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>

                        <View style={styles.heatmapLegendRow}>
                          <Text style={[styles.heatmapLegendText, { marginRight: 6 }]}>Less</Text>
                          <View style={[styles.heatmapLegendSwatch, { backgroundColor: THEME.surfaceLight, borderColor: THEME.border, borderWidth: 1 }]} />
                          <View style={[styles.heatmapLegendSwatch, { backgroundColor: withAlpha(THEME.accent, 0.36) }]} />
                          <View style={[styles.heatmapLegendSwatch, { backgroundColor: withAlpha(THEME.accent, 0.68) }]} />
                          <View style={[styles.heatmapLegendSwatch, { backgroundColor: THEME.accent }]} />
                          <Text style={[styles.heatmapLegendText, { marginLeft: 4 }]}>More</Text>
                          <View style={styles.heatmapLegendDivider} />
                          <View style={[styles.heatmapLegendSwatch, { backgroundColor: THEME.surfaceLight, borderColor: THEME.accent, borderWidth: 1.5, marginLeft: 0 }]} />
                          <Text style={styles.heatmapLegendText}>Today</Text>
                        </View>
                      </View>
                    </>
                  );
                })()}

                <View style={[styles.rowBetween, { marginTop: 14, marginBottom: 10 }]}>
                  <Text style={styles.cardTitle}>Workout Log</Text>
                  {Object.keys(history).length > 0 ? (
                    <Text style={styles.cardMutedText}>Tap card for details</Text>
                  ) : null}
                </View>

                {Object.keys(history).length === 0 ? (
                  <View style={styles.emptyStateCard}>
                    <View style={styles.emptyStateIconWrap}>
                      <Ionicons name="barbell-outline" size={24} color={THEME.accent} />
                    </View>
                    <Text style={styles.emptyStateTitle}>No workouts logged yet</Text>
                    <Text style={styles.emptyStateDesc}>
                      Log your first workout to populate the intensity heatmap, track weekly sets, and unlock session history.
                    </Text>
                    <View style={styles.emptyActionRow}>
                      <TouchableOpacity
                        style={[styles.emptyActionBtn, styles.emptyActionBtnPrimary]}
                        onPress={() => {
                          setCurrentTab('today');
                          setTodayPane('workout');
                        }}
                      >
                        <Text style={styles.emptyActionBtnPrimaryText}>Go to Today</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.emptyActionBtn}
                        onPress={() => {
                          setCurrentTab('today');
                          setTodayPane('workout');
                          handleStartSpontaneousSession();
                        }}
                      >
                        <Text style={styles.emptyActionBtnText}>Spontaneous</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  Object.keys(history).sort((a, b) => (a < b ? 1 : -1)).slice(0, logLimit).flatMap(dateKey => {
                    const daySessions = getSessionsForDate(history, dateKey);
                    return daySessions.map((item, sessionIdx) => {
                      const { sets, volume } = getSessionWorkingSetsAndVolume(item);
                      const durLabel = formatWorkoutDurationLabel(item.durationSeconds);
                      const exCount = item.exercises ? item.exercises.length : 0;
                      const accentColor = item.color || THEME.accent;
                      return (
                        <TouchableOpacity
                          key={`${dateKey}-${sessionIdx}`}
                          activeOpacity={0.82}
                          onPress={() => openHistoryDay(dateKey)}
                          style={[styles.logCard, { borderLeftColor: accentColor }]}
                        >
                          <View style={styles.rowBetween}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                              <Text style={styles.logCardDate}>{formatShortDateHeader(dateKey)}</Text>
                              <Text style={styles.logCardIso}>{dateKey}</Text>
                            </View>
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                              <View style={[styles.badge, { backgroundColor: withAlpha(accentColor, 0.14), marginRight: 8 }]}>
                                <Text style={{ color: accentColor, fontWeight: '700', fontSize: 11 }}>
                                  {daySessions.length > 1 ? `${item.routineName} (${sessionIdx + 1}/${daySessions.length})` : item.routineName}
                                </Text>
                              </View>
                              <TouchableOpacity
                                style={styles.logEditIconBtn}
                                onPress={() => handleEditSavedWorkout(dateKey, sessionIdx)}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              >
                                <Ionicons name="pencil-outline" size={14} color={THEME.textMuted} />
                              </TouchableOpacity>
                            </View>
                          </View>

                          <View style={styles.logStatChipRow}>
                            <View style={styles.logStatChip}>
                              <Text style={styles.logStatChipText}>{exCount} ex</Text>
                            </View>
                            <View style={styles.logStatChip}>
                              <Text style={styles.logStatChipText}>{sets} sets</Text>
                            </View>
                            <View style={styles.logStatChip}>
                              <Text style={styles.logStatChipText}>{volume.toLocaleString()} kg</Text>
                            </View>
                            {durLabel ? (
                              <View style={styles.logStatChip}>
                                <Ionicons name="time-outline" size={11} color={THEME.textMuted} style={{ marginRight: 3 }} />
                                <Text style={styles.logStatChipText}>{durLabel}</Text>
                              </View>
                            ) : null}
                          </View>

                          {!!(item.note && String(item.note).trim()) && (
                            <Text style={styles.logNoteSnippet} numberOfLines={1}>
                              “{String(item.note).trim()}”
                            </Text>
                          )}
                        </TouchableOpacity>
                      );
                    });
                  })
                )}
                {Object.keys(history).length > logLimit ? (
                  <TouchableOpacity
                    style={[styles.assignBtn, { alignItems: 'center', paddingVertical: 12, marginTop: 4 }]}
                    onPress={() => setLogLimit((n) => n + 25)}
                  >
                    <Text style={[styles.tabularText, { color: THEME.text, fontWeight: '700' }]}>
                      Show older workouts ({Object.keys(history).length - logLimit} more)
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </>
            ) : (
              <>
                {(() => {
                  const sortedPrs = [...prs].sort((a, b) => parseDecimal(b?.weight, 0) - parseDecimal(a?.weight, 0));
                  const heaviestPr = sortedPrs[0];
                  const latestPr = [...prs].sort((a, b) => (a.date < b.date ? 1 : -1))[0];
                  const q = prSearchQuery.trim().toLowerCase();
                  const filteredPrs = q
                    ? sortedPrs.filter((p) => (p.exercise || '').toLowerCase().includes(q))
                    : sortedPrs;

                  return (
                    <>
                      <View style={[styles.rowBetween, { marginBottom: 12 }]}>
                        <View>
                          <Text style={styles.cardTitle}>PR Vault</Text>
                          <Text style={styles.cardMutedText}>All-time heaviest lifts & milestones</Text>
                        </View>
                        <TouchableOpacity style={styles.smallAccentBtn} onPress={() => setPrModalVisible(true)}>
                          <Ionicons name="add-sharp" size={16} color={THEME.accent} />
                          <Text style={styles.smallAccentBtnText}>Add PR</Text>
                        </TouchableOpacity>
                      </View>

                      {prs.length > 0 && (
                        <View style={styles.historyKpiRow}>
                          <View style={styles.historyKpiCard}>
                            <Text style={styles.historyKpiVal}>{prs.length}</Text>
                            <Text style={styles.historyKpiLabel}>RECORDS</Text>
                          </View>
                          <View style={styles.historyKpiCard}>
                            <Text style={[styles.historyKpiVal, { color: THEME.accent }]}>
                              {heaviestPr ? `${heaviestPr.weight}` : '0'}
                              <Text style={styles.historyKpiUnit}> kg</Text>
                            </Text>
                            <Text style={styles.historyKpiLabel}>HEAVIEST</Text>
                          </View>
                          <View style={[styles.historyKpiCard, { marginRight: 0 }]}>
                            <Text style={[styles.historyKpiVal, { fontSize: 13, marginTop: 2 }]} numberOfLines={1}>
                              {latestPr ? latestPr.date : '--'}
                            </Text>
                            <Text style={styles.historyKpiLabel}>LATEST</Text>
                          </View>
                        </View>
                      )}

                      {prs.length >= 4 && (
                        <View style={styles.prSearchWrap}>
                          <Ionicons name="search" size={15} color={THEME.textMuted} style={{ marginRight: 8 }} />
                          <TextInput
                            style={styles.prSearchInput}
                            placeholder="Filter PRs by exercise..."
                            placeholderTextColor={THEME.textMuted}
                            value={prSearchQuery}
                            onChangeText={setPrSearchQuery}
                          />
                          {prSearchQuery ? (
                            <TouchableOpacity onPress={() => setPrSearchQuery('')}>
                              <Ionicons name="close-circle" size={16} color={THEME.textMuted} />
                            </TouchableOpacity>
                          ) : null}
                        </View>
                      )}

                      {prs.length === 0 ? (
                        <View style={styles.emptyStateCard}>
                          <View style={styles.prVaultIconWrap}>
                            <Ionicons name="trophy" size={24} color={THEME.warning} />
                          </View>
                          <Text style={styles.emptyStateTitle}>Your PR Vault is empty</Text>
                          <Text style={styles.emptyStateDesc}>
                            Claim your benchmark lifts or hit a new max during any workout to lock it in here.
                          </Text>

                          <View style={styles.prVaultSlotList}>
                            {['Bench Press', 'Back Squat', 'Deadlift'].map((lift) => (
                              <View key={lift} style={styles.prVaultSlotRow}>
                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                  <View style={styles.prVaultSlotDot} />
                                  <Text style={styles.prVaultSlotName}>{lift}</Text>
                                </View>
                                <Text style={styles.prVaultSlotVal}>-- KG</Text>
                              </View>
                            ))}
                          </View>

                          <TouchableOpacity
                            style={[styles.emptyActionBtn, styles.emptyActionBtnPrimary, { alignSelf: 'stretch' }]}
                            onPress={() => setPrModalVisible(true)}
                          >
                            <Text style={styles.emptyActionBtnPrimaryText}>Log First PR</Text>
                          </TouchableOpacity>
                        </View>
                      ) : filteredPrs.length === 0 ? (
                        <View style={styles.card}>
                          <Text style={{ color: THEME.textMuted, textAlign: 'center' }}>
                            No PRs matching “{prSearchQuery}”.
                          </Text>
                        </View>
                      ) : (
                        filteredPrs.map((pr, idx) => {
                          const isTop = idx === 0 && !q;
                          const muscles = resolveExerciseCategories(pr.exercise, customExerciseMuscles);
                          const muscleTag = muscles && muscles.length > 0 ? muscles[0] : null;
                          return (
                            <View key={pr.id} style={[styles.prRankCard, isTop && styles.prRankCardTop]}>
                              <View style={[styles.prRankBadge, isTop && styles.prRankBadgeTop]}>
                                {isTop ? (
                                  <Ionicons name="trophy" size={16} color={THEME.warning} />
                                ) : (
                                  <Text style={styles.prRankNum}>#{idx + 1}</Text>
                                )}
                              </View>
                              <View style={{ flex: 1, marginRight: 10 }}>
                                <Text style={styles.prRankExName} numberOfLines={1}>{pr.exercise}</Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4, flexWrap: 'wrap' }}>
                                  {muscleTag ? (
                                    <View style={styles.prMuscleTag}>
                                      <Text style={styles.prMuscleTagText}>{muscleTag}</Text>
                                    </View>
                                  ) : null}
                                  <Text style={styles.prRankDate}>{pr.date}</Text>
                                </View>
                              </View>
                              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                <View style={{ alignItems: 'flex-end', marginRight: 12 }}>
                                  <Text style={[styles.prRankWeight, isTop && { color: THEME.warning }]}>
                                    {formatCommaDecimal(pr.weight, 2)}
                                    <Text style={styles.prRankUnit}> KG</Text>
                                  </Text>
                                </View>
                                <TouchableOpacity
                                  style={styles.logEditIconBtn}
                                  onPress={() => handleDeletePR(pr.id)}
                                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                >
                                  <Ionicons name="trash-outline" size={15} color={THEME.textMuted} />
                                </TouchableOpacity>
                              </View>
                            </View>
                          );
                        })
                      )}
                    </>
                  );
                })()}
              </>
            )}
          </View>
        )}

      </ScrollView>

        {isWide && (() => {
          const activeExercisesList = isSpontaneousMode
            ? spontaneousExercises
            : getResolvedRoutineExercises(currentActiveRoutine);
          const focusedEx = activeExercisesList[activePagerIndex] || activeExercisesList[0] || null;
          const focusedRawMuscles = focusedEx ? resolveExerciseCategories(focusedEx.name, customExerciseMuscles) : [];
          const focusedParentMuscles = Array.from(new Set(
            focusedRawMuscles.map((m) => GENERIC_PARENT_GROUPS.find((pg) => MUSCLE_SUBGROUPS[pg].includes(m)) || m)
          ));
          return (
          <ScrollView style={styles.desktopSummaryRail} contentContainerStyle={styles.desktopSummaryContent} showsVerticalScrollIndicator={false}>
            <KatSidebarCard
              profile={profile}
              cat={cat}
              autoMood={katAutoMood}
              onFeedKat={handleFeedKat}
              onOpenProfile={() => { haptic(8); setCurrentTab('profile'); }}
            />

            <View style={styles.railCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.railCardLabel}>TARGET MUSCLES</Text>
                <Text style={styles.railCardMono} numberOfLines={1}>
                  {focusedEx ? focusedEx.name : 'STANDBY'}
                </Text>
              </View>
              {focusedEx && focusedParentMuscles.length > 0 ? (
                <ExerciseMuscleMap
                  sidebar
                  muscles={focusedParentMuscles}
                  labels={focusedRawMuscles}
                  accentColor={THEME.success}
                />
              ) : (
                <Text style={styles.railCardMuted}>
                  Select a routine or exercise to preview targeted front & back anatomy.
                </Text>
              )}
            </View>

            <View style={styles.railCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.railCardLabel}>SESSION & RECOVERY</Text>
                <Text style={styles.railCardMono}>{daysThisWeek}/{weeklyGoal} DAYS</Text>
              </View>
              <View style={styles.railProgressTrack}>
                <View
                  style={[
                    styles.railProgressFill,
                    {
                      width: `${Math.min(100, (daysThisWeek / Math.max(1, weeklyGoal)) * 100)}%`,
                      backgroundColor: daysThisWeek >= weeklyGoal ? THEME.success : THEME.accent,
                    },
                  ]}
                />
              </View>
              <View style={styles.railMetricRow}>
                <View style={styles.railMetricCell}>
                  <Text style={styles.railMetricValue}>{gymStreak}</Text>
                  <Text style={styles.railMetricLabel}>Streak</Text>
                </View>
                <View style={styles.railMetricDivider} />
                <View style={styles.railMetricCell}>
                  <Text style={styles.railMetricValue}>{Object.keys(history).length}</Text>
                  <Text style={styles.railMetricLabel}>Workouts</Text>
                </View>
                <View style={styles.railMetricDivider} />
                <View style={styles.railMetricCell}>
                  <Text style={styles.railMetricValue}>{weeklyReport.totalSets}</Text>
                  <Text style={styles.railMetricLabel}>Wk Sets</Text>
                </View>
              </View>
            </View>

            <View style={styles.railCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.railCardLabel}>SESSION STATUS</Text>
                <View style={[styles.railStatusDot, { backgroundColor: currentActiveRoutine ? (currentActiveRoutine.color || THEME.accent) : THEME.textMuted }]} />
              </View>
              {currentActiveRoutine ? (
                <>
                  <Text style={styles.railCardTitle}>{currentActiveRoutine.name}</Text>
                  <Text style={styles.railCardMuted}>
                    {currentActiveRoutine.exercises.length + sessionExtraExercises.length} exercises queued
                  </Text>
                  <TouchableOpacity
                    style={styles.railGhostBtn}
                    onPress={() => {
                      setCurrentTab('today');
                      setTodayPane('workout');
                    }}
                  >
                    <Text style={styles.railGhostBtnText}>Open Active View</Text>
                    <Ionicons name="arrow-forward" size={14} color={THEME.accent} />
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <Text style={styles.railCardTitle}>Rest / Flexible Day</Text>
                  <Text style={styles.railCardMuted}>
                    {routines.length > 0
                      ? `${routines.length} routine${routines.length === 1 ? '' : 's'} ready on standby`
                      : 'Create a routine or run a freestyle session'}
                  </Text>
                  <TouchableOpacity
                    style={styles.railGhostBtn}
                    onPress={() => {
                      setCurrentTab('routines');
                    }}
                  >
                    <Text style={styles.railGhostBtnText}>Manage Routines</Text>
                    <Ionicons name="arrow-forward" size={14} color={THEME.accent} />
                  </TouchableOpacity>
                </>
              )}
            </View>

            <View style={styles.railCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.railCardLabel}>RECOVERY SNAPSHOT</Text>
                <TouchableOpacity
                  onPress={() => {
                    setCurrentTab('today');
                    setTodayPane('stats');
                  }}
                >
                  <Text style={styles.railLinkText}>Details</Text>
                </TouchableOpacity>
              </View>
              <View style={{ marginTop: 10 }}>
                {recoveryMatrix.slice(0, 4).map((item) => (
                  <View key={item.category} style={styles.railRecoveryRow}>
                    <Text style={styles.railRecoveryName} numberOfLines={1}>{item.category}</Text>
                    <View style={styles.railRecoveryTrack}>
                      <View style={[styles.railRecoveryFill, { width: `${item.progress * 100}%`, backgroundColor: item.color }]} />
                    </View>
                    <Text style={[styles.railRecoveryStatus, { color: item.color }]}>{item.status}</Text>
                  </View>
                ))}
              </View>
            </View>

            {Object.keys(history).length > 0 ? (() => {
              const latestDate = Object.keys(history).sort((a, b) => (a < b ? 1 : -1))[0];
              const latestSessions = getSessionsForDate(history, latestDate);
              const latest = latestSessions[latestSessions.length - 1];
              if (!latest) return null;
              return (
                <TouchableOpacity
                  style={styles.railCard}
                  activeOpacity={0.8}
                  onPress={() => openHistoryDay(latestDate)}
                >
                  <View style={styles.rowBetween}>
                    <Text style={styles.railCardLabel}>LATEST SESSION</Text>
                    <Text style={styles.railCardMono}>{latestDate}</Text>
                  </View>
                  <Text style={styles.railCardTitle}>{latest.routineName}</Text>
                  <Text style={styles.railCardMuted}>
                    {(latest.exercises || []).length} exercises
                    {formatWorkoutDurationLabel(latest.durationSeconds) ? ` · ${formatWorkoutDurationLabel(latest.durationSeconds)}` : ''}
                  </Text>
                  {latest.note ? (
                    <Text style={styles.railNotePreview} numberOfLines={2}>
                      “{String(latest.note).trim()}”
                    </Text>
                  ) : null}
                </TouchableOpacity>
              );
            })() : null}
          </ScrollView>
          );
        })()}
      </View>

      <Modal visible={recoverySettingsVisible} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Recovery Settings</Text>
              <TouchableOpacity onPress={() => setRecoverySettingsVisible(false)}>
                <Ionicons name="close" size={22} color={THEME.text} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.cardMutedText, { marginBottom: 10 }]}>
              Set recovery hours per muscle group (default is 36h).
            </Text>

            {RECOVERY_CATEGORIES.map((category) => (
              <View key={category} style={styles.recoverySettingRow}>
                <Text style={styles.recoverySettingName}>{category}</Text>
                <TextInput
                  style={styles.recoverySettingInput}
                  keyboardType="numeric"
                  value={String(recoveryWindows[category] ?? 36)}
                  onChangeText={(val) => handleUpdateRecoveryWindow(category, val)}
                />
                <Text style={styles.recoverySettingSuffix}>h</Text>
              </View>
            ))}

            <TouchableOpacity
              style={[styles.modalBtn, { backgroundColor: THEME.surfaceLight, marginTop: 12 }]}
              onPress={() => setRecoverySettingsVisible(false)}
            >
              <Text style={{ color: THEME.text, textAlign: 'center' }}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={suppModalVisible} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>{editingSuppId ? 'Edit Supplement' : 'Add Supplement'}</Text>
              <TouchableOpacity onPress={closeSuppModal}>
                <Ionicons name="close" size={22} color={THEME.text} />
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Name:</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Creatine Monohydrate"
              placeholderTextColor="#666"
              value={suppNameInput}
              onChangeText={(val) => {
                setSuppNameInput(val);
                setShowSuppSuggestions(true);
              }}
            />

            {showSuppSuggestions && filteredSuppSuggestions.length > 0 && (
              <View style={styles.suggestionsContainer}>
                <ScrollView style={{ maxHeight: 140 }}>
                  {filteredSuppSuggestions.map((item) => (
                    <TouchableOpacity
                      key={item.name}
                      style={styles.suggestionItem}
                      onPress={() => {
                        setSuppNameInput(item.name);
                        if (!suppDoseInput.trim() && item.doseMg != null) {
                          setSuppDoseInput(String(item.doseMg));
                        }
                        setShowSuppSuggestions(false);
                      }}
                    >
                      <Text style={{ color: THEME.text, fontSize: 13 }}>{item.name}</Text>
                      <Text style={{ color: THEME.textMuted, fontSize: 11, marginTop: 2 }}>
                        Suggested: {formatSuppDose(item.doseMg)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            <Text style={styles.inputLabel}>Dose (mg):</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. 5000 or 0,025"
              placeholderTextColor="#666"
              keyboardType="decimal-pad"
              value={suppDoseInput}
              onChangeText={(val) => {
                // Allow digits, one decimal separator ("," or "."), and optional leading zeros
                const cleaned = val.replace(/[^\d.,]/g, '');
                const parts = cleaned.split(/[.,]/);
                if (parts.length <= 1) {
                  setSuppDoseInput(cleaned);
                  return;
                }
                const sep = cleaned.includes(',') ? ',' : '.';
                setSuppDoseInput(`${parts[0]}${sep}${parts.slice(1).join('')}`);
              }}
            />

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12 }}>
              {editingSuppId ? (
                <TouchableOpacity
                  style={[styles.modalBtn, { backgroundColor: 'rgba(239,68,68,0.2)', marginRight: 'auto' }]}
                  onPress={() => handleDeleteSupplement(editingSuppId)}
                >
                  <Text style={{ color: '#EF4444', fontWeight: '700' }}>Delete</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: THEME.surfaceLight }]} onPress={closeSuppModal}>
                <Text style={{ color: THEME.text }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: THEME.accent, marginLeft: 8 }]} onPress={handleSaveSupplement}>
                <Text style={{ color: THEME.text, fontWeight: '700' }}>{editingSuppId ? 'Save' : 'Add'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Routine creator / editor */}
      <Modal visible={routineModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { maxHeight: '85%' }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>{editingRoutineId ? 'Edit Routine' : 'Create Routine'}</Text>
              <TouchableOpacity onPress={handleCloseRoutineModal}>
                <Ionicons name="close" size={22} color={THEME.text} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <TextInput
                style={styles.picInput}
                placeholder="Routine name (e.g. Push Day)"
                placeholderTextColor="#666"
                value={newRoutineName}
                onChangeText={setNewRoutineName}
              />

              <Text style={styles.picSectionLabel}>Color</Text>
              <View style={styles.picColorRow}>
                {Object.keys(ROUTINE_COLORS).map(cName => (
                  <TouchableOpacity
                    key={cName}
                    style={[
                      styles.picColorDot,
                      { backgroundColor: ROUTINE_COLORS[cName] },
                      newRoutineColor === cName && styles.picColorDotSelected
                    ]}
                    onPress={() => setNewRoutineColor(cName)}
                  />
                ))}
              </View>

              <Text style={styles.picSectionLabel}>Exercises</Text>
              <View style={styles.picAppendRow}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <TextInput
                    style={styles.picSearchInput}
                    placeholder="Search exercise..."
                    placeholderTextColor="#666"
                    value={exInput}
                    onChangeText={(val) => { setExInput(val); setShowSuggestions(true); }}
                  />
                </View>
                <TextInput
                  style={styles.picSetsInput}
                  placeholder="2"
                  placeholderTextColor="#666"
                  keyboardType="numeric"
                  value={exSetsInput}
                  onChangeText={setExSetsInput}
                />
                <TouchableOpacity style={styles.picAddBtn} onPress={handleAddExerciseToCreator}>
                  <Ionicons name="add" size={20} color="#FFF" />
                </TouchableOpacity>
              </View>

              {showSuggestions && filteredSuggestions.length > 0 && (
                <View style={styles.suggestionsContainer}>
                  <ScrollView style={{ maxHeight: 120 }}>
                    {filteredSuggestions.map((item, idx) => (
                      <TouchableOpacity
                        key={idx}
                        style={styles.suggestionItem}
                        onPress={() => {
                          setExInput(item);
                          setShowSuggestions(false);
                        }}
                      >
                        <Text style={{ color: THEME.text, fontSize: 13 }}>{item}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}

              <View style={{ marginTop: 6 }}>
                {newRoutineExercises.map((ex, idx) => (
                  <View key={ex.id || idx} style={styles.picExerciseCard}>
                    <View style={styles.picExerciseCardControls}>
                      <TouchableOpacity onPress={() => handleMoveExerciseInCreator(idx, -1)}>
                        <Ionicons name="chevron-up" size={14} color={THEME.textMuted} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleMoveExerciseInCreator(idx, 1)} style={{ marginTop: 2 }}>
                        <Ionicons name="chevron-down" size={14} color={THEME.textMuted} />
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.picExerciseTitleText} numberOfLines={1}>
                      {idx + 1}. {ex.name}
                    </Text>
                    <View style={styles.picExerciseSetsWrapper}>
                      <Text style={styles.picSetsLabelText}>Sets:</Text>
                      <TextInput
                        style={styles.picExerciseSetsInput}
                        keyboardType="numeric"
                        value={String(ex.defaultSets)}
                        onChangeText={(val) => handleUpdateExerciseSetsInCreator(idx, val)}
                      />
                    </View>
                    <TouchableOpacity onPress={() => setNewRoutineExercises(newRoutineExercises.filter((_, i) => i !== idx))} style={{ padding: 4 }}>
                      <Ionicons name="trash-outline" size={16} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>

              <TouchableOpacity style={[styles.primaryButton, { marginTop: 16, marginBottom: 20 }]} onPress={handleCreateOrUpdateRoutine}>
                <Text style={styles.primaryButtonText}>Save Routine</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={prModalVisible} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Record Personal Record</Text>

            <Text style={styles.inputLabel}>Exercise:</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Back Squat"
              placeholderTextColor="#666"
              value={newPrExName}
              onChangeText={(val) => {
                setNewPrExName(val);
                setShowPrSuggestions(true);
              }}
            />

            {showPrSuggestions && filteredPrSuggestions.length > 0 && (
              <View style={styles.suggestionsContainer}>
                <ScrollView style={{ maxHeight: 120 }}>
                  {filteredPrSuggestions.map((item, idx) => (
                    <TouchableOpacity
                      key={idx}
                      style={styles.suggestionItem}
                      onPress={() => {
                        setNewPrExName(item);
                        setShowPrSuggestions(false);
                      }}
                    >
                      <Text style={{ color: THEME.text, fontSize: 13 }}>{item}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            <Text style={styles.inputLabel}>Max Weight (KG):</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. 140"
              placeholderTextColor="#666"
              keyboardType="decimal-pad"
              value={newPrWeight}
              onChangeText={setNewPrWeight}
            />

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 16 }}>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: THEME.surfaceLight }]} onPress={() => setPrModalVisible(false)}>
                <Text style={{ color: THEME.text }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: THEME.accent, marginLeft: 8 }]} onPress={() => { handleSavePR(); setPrModalVisible(false); }}>
                <Text style={{ color: THEME.text, fontWeight: '700' }}>Save PR</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={schedulerModalVisible} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Assign for {selectedScheduleDay}</Text>

            <TouchableOpacity style={styles.flexibleRoutineItem} onPress={() => handleAssignSchedule(null)}>
              <Text style={{ color: '#EF4444', fontWeight: '600' }}>None (Rest Day)</Text>
            </TouchableOpacity>

            {routines.map(r => (
              <TouchableOpacity key={r.id} style={styles.flexibleRoutineItem} onPress={() => handleAssignSchedule(r.id)}>
                <Text style={{ color: THEME.text, fontWeight: '600' }}>{r.name}</Text>
              </TouchableOpacity>
            ))}

            <TouchableOpacity style={[styles.modalBtn, { backgroundColor: THEME.surfaceLight, marginTop: 12 }]} onPress={() => setSchedulerModalVisible(false)}>
              <Text style={{ color: THEME.text, textAlign: 'center' }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={historyModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { maxHeight: '80%' }]}>
            <Text style={styles.modalTitle}>{selectedHistoryDate}</Text>

            {selectedHistoryDate && history?.[selectedHistoryDate] ? (
              <ScrollView>
                {getSessionsForDate(history, selectedHistoryDate).map((session, sessionIdx, sessionArr) => {
                  const sessionExercises = Array.isArray(session?.exercises) ? session.exercises.filter(Boolean) : [];
                  return (
                  <View key={`${selectedHistoryDate}-${sessionIdx}`} style={{ marginBottom: 14 }}>
                    <View style={styles.rowBetween}>
                      <Text style={{ color: session?.color || THEME.accent, fontWeight: '700', fontSize: 16, flex: 1, marginRight: 8, marginBottom: 10 }}>
                        {sessionArr.length > 1 ? `Session ${sessionIdx + 1}: ${session?.routineName || 'Workout'}` : (session?.routineName || 'Workout')}
                      </Text>
                      <TouchableOpacity
                        style={[styles.smallAccentBtn, { paddingVertical: 5 }]}
                        onPress={() => handleEditSavedWorkout(selectedHistoryDate, sessionIdx)}
                      >
                        <Ionicons name="pencil" size={14} color="#FFF" />
                        <Text style={styles.smallAccentBtnText}>Edit</Text>
                      </TouchableOpacity>
                    </View>

                    {formatWorkoutDurationLabel(session?.durationSeconds) ? (
                      <View style={styles.historyDurationRow}>
                        <Ionicons name="time-outline" size={16} color={THEME.accent} style={{ marginRight: 6 }} />
                        <Text style={styles.historyDurationText}>
                          Duration {formatWorkoutDurationLabel(session.durationSeconds)}
                          {` (${formatWorkoutClock(session.durationSeconds)})`}
                        </Text>
                      </View>
                    ) : null}

                    {sessionExercises.map((ex, exIdx) => {
                      const exName = typeof ex?.name === 'string' && ex.name.trim() ? ex.name : 'Exercise';
                      const pastSets = getPreviousPerformance(exName, selectedHistoryDate);
                      const exSets = Array.isArray(ex?.sets) ? ex.sets.filter(Boolean) : [];

                      return (
                        <View key={exIdx} style={{ marginBottom: 16, padding: 10, backgroundColor: THEME.surfaceLight, borderRadius: 8 }}>
                          <TouchableOpacity
                            style={styles.historyExerciseTitleRow}
                            onPress={() => openExerciseChart(exName)}
                            activeOpacity={0.7}
                          >
                            <Text style={{ color: THEME.text, fontWeight: '700', flex: 1, marginRight: 8 }}>{exName}</Text>
                            <View style={styles.historyExerciseChartHint}>
                              <Ionicons name="stats-chart" size={14} color={THEME.accent} />
                              <Text style={styles.historyExerciseChartHintText}>Chart</Text>
                            </View>
                          </TouchableOpacity>

                          {(() => {
                            let workingNum = 0;
                            const exUni = !!ex?.isUnilateral || isUnilateralExerciseName(exName);
                            return exSets.map((set, sIdx) => {
                              const isWarm = !!set.warmup || set.type === 'warmup';
                              if (!isWarm) workingNum += 1;
                              let setLabel = 'Warmup';
                              if (!isWarm) {
                                if (set.sideLabel) {
                                  setLabel = set.sideLabel;
                                } else if (exUni) {
                                  setLabel = getWorkingSideLabel(workingNum - 1, true);
                                } else {
                                  setLabel = `Set ${workingNum}`;
                                }
                              }

                              let diffTag = null;
                              if (pastSets && pastSets[sIdx]) {
                                const prevSet = pastSets[sIdx];
                                const weightDiff = roundDecimal((parseDecimal(set.weight, 0)) - (parseDecimal(prevSet.weight, 0)), 2);
                                const repsDiff = roundDecimal((parseDecimal(set.reps, 0)) - (parseDecimal(prevSet.reps, 0)), 2);

                                const diffTexts = [];
                                if (weightDiff !== 0) {
                                  diffTexts.push(`${weightDiff > 0 ? '+' : ''}${formatCommaDecimal(weightDiff, 2)} kg`);
                                }
                                if (repsDiff !== 0) {
                                  diffTexts.push(`${repsDiff > 0 ? '+' : ''}${formatCommaDecimal(repsDiff, 2)} reps`);
                                }

                                if (diffTexts.length > 0) {
                                  const isPositive = weightDiff >= 0 && repsDiff >= 0;
                                  diffTag = (
                                    <View style={[styles.diffTag, { backgroundColor: isPositive ? THEME.successMuted : 'rgba(239, 68, 68, 0.15)' }]}>
                                      <Text style={[styles.diffTagText, { color: isPositive ? THEME.success : '#EF4444' }]}>
                                        {diffTexts.join(', ')}
                                      </Text>
                                    </View>
                                  );
                                }
                              }

                              return (
                                <View key={sIdx} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 2 }}>
                                  <Text style={{ color: isWarm ? '#F5A524' : THEME.textMuted, fontSize: 13 }}>
                                    {setLabel}: {formatCommaDecimal(set.weight, 2)}kg for {formatCommaDecimal(set.reps, 2)} reps{set.rir != null ? ` · ${set.rir} RIR` : ''}
                                  </Text>
                                  {diffTag}
                                </View>
                              );
                            });
                          })()}
                        </View>
                      );
                    })}

                    <Text style={styles.noteLabel}>Note</Text>
                    <TextInput
                      style={styles.noteInput}
                      placeholder="Add a note for this workout..."
                      placeholderTextColor="#666"
                      multiline
                      value={historyNoteEdits?.[sessionIdx] ?? session?.note ?? ''}
                      onChangeText={(val) => setHistoryNoteEdits(prev => ({ ...prev, [sessionIdx]: val }))}
                    />
                    <TouchableOpacity
                      style={[styles.primaryButton, { marginTop: 8, marginBottom: 8, paddingVertical: 10 }]}
                      onPress={() => handleSaveHistoryNote(sessionIdx)}
                    >
                      <Text style={styles.primaryButtonText}>Save Note</Text>
                    </TouchableOpacity>
                  </View>
                  );
                })}
              </ScrollView>
            ) : (
              <Text style={{ color: THEME.textMuted }}>No workout on this date.</Text>
            )}

            <TouchableOpacity style={[styles.modalBtn, { backgroundColor: THEME.surfaceLight, marginTop: 12 }]} onPress={() => setHistoryModalVisible(false)}>
              <Text style={{ color: THEME.text, textAlign: 'center' }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={exerciseChartVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { maxHeight: '88%' }]}>
            <View style={styles.modalHeaderRow}>
              <View style={{ flex: 1, marginRight: 10 }}>
                <Text style={styles.modalTitle} numberOfLines={2}>{selectedExerciseChartName || 'Exercise'}</Text>
                <Text style={styles.cardMutedText}>Top-set weight over recent sessions</Text>
              </View>
              <TouchableOpacity onPress={() => setExerciseChartVisible(false)}>
                <Ionicons name="close" size={22} color={THEME.text} />
              </TouchableOpacity>
            </View>

            {exerciseProgressSeries.length === 0 ? (
              <Text style={{ color: THEME.textMuted, marginTop: 16 }}>No logged sets found for this exercise yet.</Text>
            ) : (
              <ScrollView style={{ marginTop: 10 }} showsVerticalScrollIndicator={false}>
                <View style={styles.exChartStatRow}>
                  <View style={styles.exChartStatCell}>
                    <Text style={styles.exChartStatLabel}>Best</Text>
                    <Text style={styles.exChartStatValue}>
                      {exerciseProgressStats.maxWeight != null ? `${exerciseProgressStats.maxWeight} kg` : '--'}
                    </Text>
                  </View>
                  <View style={styles.exChartStatCell}>
                    <Text style={styles.exChartStatLabel}>Latest</Text>
                    <Text style={styles.exChartStatValue}>
                      {exerciseProgressStats.latest
                        ? `${exerciseProgressStats.latest.maxWeight} kg × ${exerciseProgressStats.latest.bestReps}`
                        : '--'}
                    </Text>
                  </View>
                  <View style={[styles.exChartStatCell, styles.exChartStatCellLast]}>
                    <Text style={styles.exChartStatLabel}>Change</Text>
                    <Text style={[
                      styles.exChartStatValue,
                      {
                        color: exerciseProgressStats.delta == null
                          ? THEME.text
                          : exerciseProgressStats.delta >= 0 ? THEME.success : '#EF4444'
                      }
                    ]}>
                      {exerciseProgressStats.delta == null
                        ? '--'
                        : `${exerciseProgressStats.delta > 0 ? '+' : ''}${exerciseProgressStats.delta} kg`}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.chartSectionLabel, { marginTop: 8 }]}>WEIGHT TREND</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                  <View style={styles.exChartBarsRow}>
                    {exerciseProgressSeries.map((point) => {
                      const maxW = Math.max(1, exerciseProgressStats.maxWeight || 1);
                      const heightPct = Math.max(8, Math.min(100, (point.maxWeight / maxW) * 100));
                      return (
                        <View key={point.id} style={styles.exChartBarCol}>
                          <Text style={styles.exChartBarValue}>{point.maxWeight}</Text>
                          <View style={styles.exChartBarTrack}>
                            <View
                              style={[
                                styles.exChartBarFill,
                                { height: `${heightPct}%` }
                              ]}
                            />
                          </View>
                          <Text style={styles.exChartBarDate}>{point.dateStr.slice(5)}</Text>
                          <Text style={styles.exChartBarReps}>{point.bestReps} reps</Text>
                        </View>
                      );
                    })}
                  </View>
                </ScrollView>

                <Text style={[styles.chartSectionLabel, { marginTop: 18 }]}>ESTIMATED 1RM</Text>
                <Text style={styles.cardMutedText}>
                  Best ever: {fmtKg(Math.max(...exerciseProgressSeries.map((pt) => pt.e1rm || 0)))} kg (Epley formula)
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                  <View style={styles.exChartBarsRow}>
                    {exerciseProgressSeries.map((point) => {
                      const maxE = Math.max(1, ...exerciseProgressSeries.map((pt) => pt.e1rm || 0));
                      const pct = Math.max(8, Math.min(100, ((point.e1rm || 0) / maxE) * 100));
                      const isBest = (point.e1rm || 0) >= maxE - 0.01;
                      return (
                        <View key={`e-${point.id}`} style={styles.exChartBarCol}>
                          <Text style={styles.exChartBarValue}>{fmtKg(point.e1rm || 0)}</Text>
                          <View style={styles.exChartBarTrack}>
                            <View style={[styles.exChartBarFill, { height: `${pct}%`, backgroundColor: isBest ? THEME.success : THEME.accentAlt }]} />
                          </View>
                          <Text style={styles.exChartBarDate}>{point.dateStr.slice(5)}</Text>
                          {isBest ? <Text style={[styles.exChartBarReps, { color: THEME.success }]}>🏆 PR</Text> : null}
                        </View>
                      );
                    })}
                  </View>
                </ScrollView>

                <Text style={[styles.chartSectionLabel, { marginTop: 18 }]}>SESSIONS</Text>
                {exerciseProgressSeries.slice().reverse().map((point) => (
                  <View key={`list-${point.id}`} style={styles.exChartSessionRow}>
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Text style={styles.exChartSessionDate}>{point.dateStr}</Text>
                      <Text style={styles.exChartSessionMeta}>{point.routineName} · {point.setCount} sets</Text>
                    </View>
                    <Text style={styles.exChartSessionWeight}>
                      {point.maxWeight} kg × {point.bestReps}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            )}

            <TouchableOpacity
              style={[styles.modalBtn, { backgroundColor: THEME.surfaceLight, marginTop: 12 }]}
              onPress={() => setExerciseChartVisible(false)}
            >
              <Text style={{ color: THEME.text, textAlign: 'center' }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Add Exercise to Active Workout modal (opened from end of horizontal scroller) */}
      <Modal
        visible={addWorkoutExModalVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setAddWorkoutExModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Add Exercise</Text>
              <TouchableOpacity onPress={() => setAddWorkoutExModalVisible(false)}>
                <Ionicons name="close" size={22} color={THEME.text} />
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Exercise name</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Incline Dumbbell Press"
              placeholderTextColor={THEME.textMuted}
              value={spontaneousExInput}
              onChangeText={(val) => {
                setSpontaneousExInput(val);
                setShowSpontaneousSuggestions(true);
              }}
              onSubmitEditing={() => handleAddExerciseToActiveWorkout()}
              returnKeyType="done"
              autoFocus
            />

            {showSpontaneousSuggestions && filteredSpontaneousSuggestions.length > 0 && (
              <View style={styles.suggestionsContainer}>
                <ScrollView style={{ maxHeight: 140 }} keyboardShouldPersistTaps="handled">
                  {filteredSpontaneousSuggestions.map((item, idx) => (
                    <TouchableOpacity
                      key={`${item}-${idx}`}
                      style={styles.suggestionItem}
                      onPress={() => {
                        setSpontaneousExInput(item);
                        setShowSpontaneousSuggestions(false);
                      }}
                    >
                      <Text style={{ color: THEME.text, fontSize: 13 }}>{item}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            <Text style={styles.inputLabel}>Number of sets</Text>
            <View style={styles.stepperRow}>
              <TouchableOpacity
                style={styles.stepperBtn}
                onPress={() => {
                  const cur = parseInt(spontaneousSetsInput, 10) || DEFAULT_SETS;
                  setSpontaneousSetsInput(String(Math.max(1, cur - 1)));
                }}
              >
                <Ionicons name="remove" size={18} color={THEME.text} />
              </TouchableOpacity>
              <TextInput
                style={styles.stepperInput}
                keyboardType="numeric"
                value={spontaneousSetsInput}
                onChangeText={setSpontaneousSetsInput}
              />
              <TouchableOpacity
                style={styles.stepperBtn}
                onPress={() => {
                  const cur = parseInt(spontaneousSetsInput, 10) || DEFAULT_SETS;
                  setSpontaneousSetsInput(String(Math.min(20, cur + 1)));
                }}
              >
                <Ionicons name="add" size={18} color={THEME.text} />
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 16 }}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: THEME.surfaceLight }]}
                onPress={() => setAddWorkoutExModalVisible(false)}
              >
                <Text style={{ color: THEME.text }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: THEME.accent, marginLeft: 8 }]}
                onPress={() => handleAddExerciseToActiveWorkout()}
              >
                <Text style={{ color: '#FFF', fontWeight: '700' }}>Add Exercise</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Muscle group picker (supports sub-groups for Chest/Back/Legs and multiple selections) */}
      <Modal
        visible={!!musclePickerTarget}
        animationType="fade"
        transparent
        onRequestClose={() => { setMusclePickerTarget(null); setMusclePickerSelected([]); setMusclePickerExpanded(null); }}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { maxHeight: '86%' }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Tag Muscle Groups</Text>
              <TouchableOpacity onPress={() => { setMusclePickerTarget(null); setMusclePickerSelected([]); setMusclePickerExpanded(null); }}>
                <Ionicons name="close" size={22} color={THEME.text} />
              </TouchableOpacity>
            </View>
            <Text style={styles.cardMutedText}>
              Select one or more muscles that{' '}
              <Text style={{ color: THEME.text, fontWeight: '700' }}>{musclePickerTarget?.name}</Text>
              {' '}trains:
            </Text>

            <ScrollView style={{ marginTop: 10 }} showsVerticalScrollIndicator={false}>
              <View style={styles.muscleChipGrid}>
                {RECOVERY_CATEGORIES.map((cat) => {
                  const subs = MUSCLE_SUBGROUPS[cat];
                  if (subs) {
                    const subSelectedCount = subs.filter((s) => musclePickerSelected.includes(s)).length;
                    const isExpanded = musclePickerExpanded === cat;
                    const hasAny = subSelectedCount > 0;
                    return (
                      <TouchableOpacity
                        key={cat}
                        style={[
                          styles.muscleChipBtn,
                          hasAny && styles.muscleChipBtnHasSubs,
                          isExpanded && styles.muscleChipBtnExpanded
                        ]}
                        onPress={() => setMusclePickerExpanded(isExpanded ? null : cat)}
                        activeOpacity={0.75}
                      >
                        <Text style={[styles.muscleChipText, (hasAny || isExpanded) && { color: THEME.text }]}>
                          {cat}{subSelectedCount > 0 ? ` (${subSelectedCount})` : ''}
                        </Text>
                        <Ionicons
                          name={isExpanded ? 'chevron-down' : 'chevron-forward'}
                          size={14}
                          color={isExpanded ? THEME.accent : THEME.textMuted}
                          style={{ marginLeft: 5 }}
                        />
                      </TouchableOpacity>
                    );
                  }

                  const selected = musclePickerSelected.includes(cat);
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.muscleChipBtn, selected && styles.muscleChipBtnSelected]}
                      onPress={() => toggleMusclePickerCategory(cat)}
                      activeOpacity={0.75}
                    >
                      {selected ? (
                        <Ionicons name="checkmark" size={14} color="#FFF" style={{ marginRight: 5 }} />
                      ) : null}
                      <Text style={[styles.muscleChipText, selected && styles.muscleChipTextSelected]}>{cat}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {musclePickerExpanded && MUSCLE_SUBGROUPS[musclePickerExpanded] ? (
                <View style={styles.subMusclePanel}>
                  <Text style={styles.subMusclePanelTitle}>
                    {musclePickerExpanded} — pick 1 or more:
                  </Text>
                  <View style={[styles.muscleChipGrid, { marginTop: 6 }]}>
                    {MUSCLE_SUBGROUPS[musclePickerExpanded].map((sub) => {
                      const selected = musclePickerSelected.includes(sub);
                      return (
                        <TouchableOpacity
                          key={sub}
                          style={[styles.muscleChipBtn, selected && styles.muscleChipBtnSelected]}
                          onPress={() => toggleMusclePickerCategory(sub)}
                          activeOpacity={0.75}
                        >
                          {selected ? (
                            <Ionicons name="checkmark" size={14} color="#FFF" style={{ marginRight: 5 }} />
                          ) : null}
                          <Text style={[styles.muscleChipText, selected && styles.muscleChipTextSelected]}>{sub}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {musclePickerSelected.length > 0 ? (
                <View style={styles.selectedSummaryBox}>
                  <Text style={styles.selectedSummaryLabel}>Selected:</Text>
                  <Text style={styles.selectedSummaryText}>{musclePickerSelected.join(' · ')}</Text>
                </View>
              ) : null}
            </ScrollView>

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 14 }}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: THEME.surfaceLight }]}
                onPress={() => { setMusclePickerTarget(null); setMusclePickerSelected([]); setMusclePickerExpanded(null); }}
              >
                <Text style={{ color: THEME.text }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalBtn,
                  { backgroundColor: THEME.accent, marginLeft: 8, opacity: musclePickerSelected.length === 0 ? 0.45 : 1 }
                ]}
                disabled={musclePickerSelected.length === 0}
                onPress={handleConfirmMusclePicker}
              >
                <Text style={{ color: '#FFF', fontWeight: '700' }}>
                  Save{musclePickerSelected.length > 0 ? ` (${musclePickerSelected.length})` : ''}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Compact RIR (Reps in Reserve) picker */}
      <Modal
        visible={!!rirPickerTarget}
        animationType="fade"
        transparent
        onRequestClose={() => setRirPickerTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Reps in Reserve (RIR)</Text>
              <TouchableOpacity onPress={() => setRirPickerTarget(null)}>
                <Ionicons name="close" size={22} color={THEME.text} />
              </TouchableOpacity>
            </View>
            <Text style={styles.cardMutedText}>
              {rirPickerTarget?.exName} · Set {(rirPickerTarget?.setIndex ?? 0) + 1}
            </Text>

            <View style={styles.rirOptionRow}>
              {[1, 2, 3].map((val) => {
                const active = rirPickerTarget?.current === val;
                return (
                  <TouchableOpacity
                    key={val}
                    style={[styles.rirOptionBtn, active && styles.rirOptionBtnActive]}
                    onPress={() => handleSelectRir(val)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.rirOptionNum, active && { color: '#FFF' }]}>{val}</Text>
                    <Text style={[styles.rirOptionSub, active && { color: '#FFF' }]}>
                      {val === 1 ? '1 left' : `${val} left`}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 14 }}>
              {rirPickerTarget?.current != null ? (
                <TouchableOpacity
                  style={[styles.modalBtn, { backgroundColor: THEME.surfaceLight, marginRight: 'auto' }]}
                  onPress={() => handleSelectRir(null)}
                >
                  <Text style={{ color: THEME.danger, fontWeight: '700' }}>Clear</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: THEME.surfaceLight }]}
                onPress={() => setRirPickerTarget(null)}
              >
                <Text style={{ color: THEME.text }}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <StrengthRanksModal
        visible={strengthRanksModalVisible}
        onClose={() => setStrengthRanksModalVisible(false)}
        rankedExercises={profile.ranks || []}
      />

      <Modal visible={updateLogVisible} animationType="fade" transparent onRequestClose={dismissUpdateLog}>
        <View style={styles.modalOverlay}>
          <View
            style={{
              backgroundColor: THEME.surface,
              borderRadius: 18,
              padding: 20,
              borderWidth: 1,
              borderColor: THEME.borderStrong,
              maxWidth: 420,
              maxHeight: '82%',
              alignSelf: 'center',
              width: '100%'
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ backgroundColor: THEME.accentMuted, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: THEME.accent }}>
                  <Text style={{ color: THEME.accent, fontSize: 10, fontWeight: '900', letterSpacing: 1 }}>UPDATE LOG</Text>
                </View>
                <Text style={{ color: THEME.textMuted, fontSize: 12, fontWeight: '700', marginLeft: 8 }}>
                  v2.2 · Scroll history
                </Text>
              </View>
              <TouchableOpacity onPress={dismissUpdateLog} style={{ padding: 4 }} accessibilityLabel="Close update log">
                <Ionicons name="close" size={22} color={THEME.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 460 }} showsVerticalScrollIndicator>
              {UPDATE_HISTORY.map((entry, eIdx) => {
                const isLatest = eIdx === 0;
                return (
                  <View
                    key={entry.id || entry.version}
                    style={{
                      backgroundColor: isLatest ? withAlpha(THEME.accent, 0.07) : THEME.surfaceLight,
                      borderRadius: 14,
                      padding: 14,
                      borderWidth: 1,
                      borderColor: isLatest ? withAlpha(THEME.accent, 0.4) : THEME.border,
                      marginBottom: eIdx === UPDATE_HISTORY.length - 1 ? 4 : 12,
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                      <View
                        style={{
                          backgroundColor: isLatest ? THEME.accentMuted : THEME.surface,
                          borderRadius: 999,
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderWidth: 1,
                          borderColor: isLatest ? THEME.accent : THEME.border,
                        }}
                      >
                        <Text style={{ color: isLatest ? THEME.accent : THEME.textMuted, fontSize: 10, fontWeight: '900', letterSpacing: 0.8 }}>
                          {entry.badge}
                        </Text>
                      </View>
                      <Text style={{ color: THEME.textMuted, fontSize: 11, fontWeight: '700', ...TABULAR_NUMS }}>
                        v{entry.version}
                      </Text>
                    </View>
                    <Text style={{ color: THEME.text, fontSize: 15, fontWeight: '800', marginBottom: 10 }}>
                      {entry.title}
                    </Text>
                    {entry.items.map((item, idx) => (
                      <View
                        key={idx}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'flex-start',
                          marginBottom: idx === entry.items.length - 1 ? 0 : 9,
                        }}
                      >
                        <View
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: 7,
                            backgroundColor: THEME.surface,
                            borderWidth: 1,
                            borderColor: THEME.border,
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginRight: 9,
                            marginTop: 1,
                          }}
                        >
                          <Ionicons name={item.icon} size={13} color={isLatest ? THEME.accent : THEME.textMuted} />
                        </View>
                        <Text style={{ color: THEME.text, fontSize: 12.5, lineHeight: 18, flex: 1 }}>
                          {item.text}
                        </Text>
                      </View>
                    ))}
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={switchExModalVisible}
        animationType="fade"
        transparent
        onRequestClose={() => {
          setSwitchExModalVisible(false);
          setSwitchExTarget(null);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { maxWidth: 420 }]}>
            <View style={styles.modalHeaderRow}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={styles.modalTitle}>Switch Exercise</Text>
                {switchExTarget?.name ? (
                  <Text style={{ color: THEME.textMuted, fontSize: 12, marginTop: 2 }} numberOfLines={1}>
                    Replacing: {switchExTarget.name}
                  </Text>
                ) : null}
              </View>
              <TouchableOpacity
                onPress={() => {
                  setSwitchExModalVisible(false);
                  setSwitchExTarget(null);
                }}
              >
                <Ionicons name="close" size={22} color={THEME.text} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.input}
              placeholder="Search or enter replacement exercise..."
              placeholderTextColor={THEME.textMuted}
              value={switchExSearch}
              onChangeText={setSwitchExSearch}
              autoFocus
            />

            {(() => {
              const q = switchExSearch.trim().toLowerCase();
              const currentLower = String(switchExTarget?.name || '').trim().toLowerCase();
              const filtered = combinedExercisePool
                .filter((name) => {
                  const nl = name.toLowerCase();
                  if (nl === currentLower) return false;
                  return !q || nl.includes(q);
                })
                .slice(0, 60);
              const exactMatch = q && combinedExercisePool.some((n) => n.toLowerCase() === q);
              return (
                <ScrollView style={{ maxHeight: 280, marginTop: 8 }} keyboardShouldPersistTaps="handled">
                  {q && !exactMatch && q !== currentLower ? (
                    <TouchableOpacity
                      style={[styles.suggestionItem, { borderBottomColor: THEME.border, backgroundColor: THEME.accentMuted, borderRadius: 8, marginBottom: 4, paddingHorizontal: 10 }]}
                      onPress={() => handleSelectSwitchExercise(switchExSearch.trim())}
                    >
                      <Text style={{ color: THEME.accent, fontSize: 13, fontWeight: '700' }}>
                        Switch to "{switchExSearch.trim()}"
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                  {filtered.map((item, idx) => (
                    <TouchableOpacity
                      key={`${item}-${idx}`}
                      style={styles.suggestionItem}
                      onPress={() => handleSelectSwitchExercise(item)}
                    >
                      <Text style={{ color: THEME.text, fontSize: 13 }}>{item}</Text>
                    </TouchableOpacity>
                  ))}
                  {filtered.length === 0 && !q ? (
                    <Text style={{ color: THEME.textMuted, fontSize: 12, textAlign: 'center', paddingVertical: 14 }}>
                      No exercises available.
                    </Text>
                  ) : null}
                </ScrollView>
              );
            })()}
          </View>
        </View>
      </Modal>

      <Modal visible={importWelcomeVisible} animationType="fade" transparent onRequestClose={() => dismissImportWelcome(null)}>
        <View style={styles.modalOverlay}>
          <View
            style={{
              backgroundColor: THEME.surface,
              borderRadius: 20,
              padding: 20,
              borderWidth: 1,
              borderColor: THEME.borderStrong,
              maxWidth: 380,
              alignSelf: 'center',
              width: '100%',
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View
                style={{
                  backgroundColor: THEME.accentMuted,
                  borderRadius: 999,
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderWidth: 1,
                  borderColor: withAlpha(THEME.accent, 0.45),
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <Ionicons name="cloud-done-outline" size={12} color={THEME.accent} />
                <Text style={{ color: THEME.accent, fontSize: 10, fontWeight: '900', letterSpacing: 0.9 }}>
                  IMPORTED DATA SYNCED
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => dismissImportWelcome(null)}
                style={{ padding: 4 }}
                accessibilityLabel="Close imported history popup"
              >
                <Ionicons name="close" size={22} color={THEME.text} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.modalTitle, { marginTop: 12, fontFamily: FONT_DISPLAY }]}>
              Your Training History Is Ready
            </Text>
            <Text style={[styles.cardMutedText, { marginTop: 4, fontSize: 12.5, lineHeight: 18 }]}>
              {importWelcomeData?.sourcesLabel
                ? `Synced from ${importWelcomeData.sourcesLabel}. `
                : 'Your imported workouts are loaded. '}
              Unilateral & muscle-group Strength Ranks and exercise matching are calibrated for your lifts.
            </Text>

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
              <View
                style={{
                  flex: 1,
                  backgroundColor: THEME.surfaceLight,
                  borderRadius: 12,
                  paddingVertical: 10,
                  paddingHorizontal: 8,
                  borderWidth: 1,
                  borderColor: THEME.border,
                  alignItems: 'center',
                }}
              >
                <Text style={[{ color: THEME.text, fontSize: 17, fontWeight: '900', fontFamily: FONT_DISPLAY }, TABULAR_NUMS]}>
                  {importWelcomeData?.importedWorkouts ?? 0}
                </Text>
                <Text style={{ color: THEME.textMuted, fontSize: 10, fontWeight: '700', marginTop: 2, letterSpacing: 0.4 }}>
                  WORKOUTS
                </Text>
              </View>
              <View
                style={{
                  flex: 1,
                  backgroundColor: THEME.surfaceLight,
                  borderRadius: 12,
                  paddingVertical: 10,
                  paddingHorizontal: 8,
                  borderWidth: 1,
                  borderColor: THEME.border,
                  alignItems: 'center',
                }}
              >
                <Text style={[{ color: THEME.text, fontSize: 17, fontWeight: '900', fontFamily: FONT_DISPLAY }, TABULAR_NUMS]}>
                  {importWelcomeData?.importedSets ?? 0}
                </Text>
                <Text style={{ color: THEME.textMuted, fontSize: 10, fontWeight: '700', marginTop: 2, letterSpacing: 0.4 }}>
                  SETS
                </Text>
              </View>
              <View
                style={{
                  flex: 1,
                  backgroundColor: THEME.surfaceLight,
                  borderRadius: 12,
                  paddingVertical: 10,
                  paddingHorizontal: 8,
                  borderWidth: 1,
                  borderColor: THEME.border,
                  alignItems: 'center',
                }}
              >
                <Text style={[{ color: THEME.text, fontSize: 17, fontWeight: '900', fontFamily: FONT_DISPLAY }, TABULAR_NUMS]}>
                  {importWelcomeData?.uniqueExercises ?? 0}
                </Text>
                <Text style={{ color: THEME.textMuted, fontSize: 10, fontWeight: '700', marginTop: 2, letterSpacing: 0.4 }}>
                  EXERCISES
                </Text>
              </View>
            </View>

            {profile?.ranks?.[0] ? (
              <View
                style={{
                  marginTop: 12,
                  backgroundColor: THEME.surfaceLight,
                  borderRadius: 12,
                  padding: 12,
                  borderWidth: 1,
                  borderColor: withAlpha(profile.ranks[0].tier?.accent || THEME.accent, 0.35),
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={{ color: THEME.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: 0.6 }}>
                    PEAK STRENGTH RANK
                  </Text>
                  <Text style={{ color: THEME.text, fontSize: 13.5, fontWeight: '800', marginTop: 2 }} numberOfLines={1}>
                    {profile.ranks[0].name}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text
                    style={{
                      color: profile.ranks[0].tier?.accent || THEME.accent,
                      fontSize: 12,
                      fontWeight: '900',
                      letterSpacing: 0.5,
                    }}
                  >
                    {profile.ranks[0].tier?.name || 'Ranked'}
                  </Text>
                  <Text style={[{ color: THEME.textSecondary, fontSize: 11, fontWeight: '700', marginTop: 2 }, TABULAR_NUMS]}>
                    {profile.ranks[0].bestWeight} kg
                  </Text>
                </View>
              </View>
            ) : null}

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
              <TouchableOpacity
                onPress={() => dismissImportWelcome('stats')}
                style={[styles.secondaryOutlineBtn, { flex: 1, paddingVertical: 11, alignItems: 'center' }]}
              >
                <Text style={styles.secondaryOutlineBtnText}>View Ranks</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => dismissImportWelcome(null)}
                style={[styles.primaryButton, { flex: 1, marginTop: 0, paddingVertical: 11, alignItems: 'center' }]}
              >
                <Text style={styles.primaryButtonText}>Continue</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={restConfirmVisible} animationType="fade" transparent onRequestClose={() => setRestConfirmVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={{ backgroundColor: THEME.surface, borderRadius: 16, padding: 20, borderWidth: 1, borderColor: THEME.borderStrong, maxWidth: 340, alignSelf: 'center', width: '100%' }}>
            <Text style={styles.modalTitle}>Log Rest Day?</Text>
            <Text style={[styles.cardMutedText, { marginTop: 6, lineHeight: 20 }]}>
              Are you sure you want to log a rest day for today? This keeps your streak alive.
            </Text>
            <View style={{ flexDirection: 'row', marginTop: 18 }}>
              <TouchableOpacity
                style={[styles.secondaryOutlineBtn, { flex: 1, marginTop: 0, marginRight: 10 }]}
                onPress={() => setRestConfirmVisible(false)}
              >
                <Text style={styles.secondaryOutlineBtnText}>No</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryButton, { flex: 1, marginTop: 0 }]}
                onPress={handleConfirmRestDay}
              >
                <Text style={styles.primaryButtonText}>Yes</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>


      <WorkoutCompleteModal data={completeData} onClose={() => setCompleteData(null)} onOpenRewardPack={handleOpenRewardPack} />
      <MonsterPackModal
        visible={monsterPackVisible}
        onClose={() => { setMonsterPackVisible(false); setMonsterPackIsReward(false); }}
        monsterState={monsterState}
        isRewardPack={monsterPackIsReward}
        onPackOpened={handlePackOpened}
        onAddCards={handleAddMonsterCards}
        onSellCards={handleSellMonsterCards}
      />

      <Modal visible={weeklyReportVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { maxHeight: '85%' }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Weekly Report</Text>
              <TouchableOpacity onPress={() => setWeeklyReportVisible(false)}>
                <Ionicons name="close" size={22} color={THEME.text} />
              </TouchableOpacity>
            </View>
            <Text style={styles.cardMutedText}>
              {weeklyReport.weekStartStr} → {weeklyReport.weekEnd}
            </Text>

            <ScrollView style={{ marginTop: 12 }}>
              <View style={styles.reportStatGrid}>
                <View style={styles.reportStatCell}>
                  <Text style={styles.reportStatLabel}>Gym days</Text>
                  <Text style={styles.reportStatValue}>{weeklyReport.workoutDays}/7</Text>
                </View>
                <View style={styles.reportStatCell}>
                  <Text style={styles.reportStatLabel}>Sessions</Text>
                  <Text style={styles.reportStatValue}>{weeklyReport.totalSessions}</Text>
                </View>
                <View style={styles.reportStatCell}>
                  <Text style={styles.reportStatLabel}>Total sets</Text>
                  <Text style={styles.reportStatValue}>{weeklyReport.totalSets}</Text>
                </View>
                <View style={styles.reportStatCell}>
                  <Text style={styles.reportStatLabel}>Gym time</Text>
                  <Text style={styles.reportStatValue}>
                    {formatWorkoutDurationLabel(weeklyReport.totalWorkoutSeconds) || '--'}
                  </Text>
                </View>
                <View style={styles.reportStatCell}>
                  <Text style={styles.reportStatLabel}>Exercises</Text>
                  <Text style={styles.reportStatValue}>{weeklyReport.totalExercises}</Text>
                </View>
              </View>

              <Text style={[styles.chartSectionLabel, { marginTop: 8 }]}>SETS BY MUSCLE</Text>
              {RECOVERY_CATEGORIES.map((cat) => {
                const count = weeklyReport.setsByMuscle[cat] || 0;
                const max = Math.max(1, weeklyReport.totalSets);
                return (
                  <View key={cat} style={styles.weeklySetsRow}>
                    <Text style={styles.weeklySetsCategory}>{cat}</Text>
                    <View style={styles.weeklySetsBarTrack}>
                      <View
                        style={[
                          styles.weeklySetsBarFill,
                          {
                            width: `${(count / max) * 100}%`,
                            backgroundColor: count > 0 ? '#22C55E' : 'transparent'
                          }
                        ]}
                      />
                    </View>
                    <Text style={styles.weeklySetsCount}>{count}</Text>
                  </View>
                );
              })}
            </ScrollView>

            <TouchableOpacity
              style={[styles.modalBtn, { backgroundColor: THEME.surfaceLight, marginTop: 12 }]}
              onPress={() => setWeeklyReportVisible(false)}
            >
              <Text style={{ color: THEME.text, textAlign: 'center' }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={monthlyCaptureVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { maxHeight: '85%' }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>
                Photos · {formatMonthLabel(captureMonthKey || getMonthKey())}
              </Text>
              <TouchableOpacity onPress={() => setMonthlyCaptureVisible(false)}>
                <Ionicons name="close" size={22} color={THEME.text} />
              </TouchableOpacity>
            </View>
            <Text style={styles.cardMutedText}>
              Take up to {MAX_MONTHLY_PHOTOS} progress pics. Next month on the 1st you'll compare.
            </Text>

            <View style={{ flexDirection: 'row', marginTop: 12, marginBottom: 10 }}>
              <TouchableOpacity
                style={[styles.primaryButton, { flex: 1, marginRight: 8, opacity: photoPicking ? 0.6 : 1 }]}
                disabled={photoPicking}
                onPress={() => pickMonthlyPhoto(true, captureMonthKey || getMonthKey())}
              >
                <Text style={styles.primaryButtonText}>{photoPicking ? 'Opening…' : 'Camera'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryButton, { flex: 1, backgroundColor: THEME.surfaceLight, opacity: photoPicking ? 0.6 : 1 }]}
                disabled={photoPicking}
                onPress={() => pickMonthlyPhoto(false, captureMonthKey || getMonthKey())}
              >
                <Text style={[styles.primaryButtonText, { color: THEME.text }]}>
                  {photoPicking ? 'Opening…' : 'Gallery'}
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {(monthlyPhotos[captureMonthKey || getMonthKey()]?.photos || []).map((photo) => (
                <View key={photo.id} style={styles.photoThumbWrap}>
                  <Image source={{ uri: photo.uri }} style={styles.photoThumb} />
                  <TouchableOpacity
                    style={styles.photoDeleteBtn}
                    onPress={() => removeMonthlyPhoto(captureMonthKey || getMonthKey(), photo.id)}
                  >
                    <Ionicons name="trash" size={14} color="#FFF" />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>

            <TouchableOpacity
              style={[styles.modalBtn, { backgroundColor: THEME.accent, marginTop: 12 }]}
              onPress={() => setMonthlyCaptureVisible(false)}
            >
              <Text style={{ color: '#FFF', textAlign: 'center', fontWeight: '700' }}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={monthlyCompareVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { maxHeight: '90%' }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Compare</Text>
              <TouchableOpacity onPress={() => setMonthlyCompareVisible(false)}>
                <Ionicons name="close" size={22} color={THEME.text} />
              </TouchableOpacity>
            </View>

            <ScrollView>
              <Text style={styles.chartSectionLabel}>
                LAST MONTH · {formatMonthLabel(compareMonthKey)}
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 8 }}>
                {(monthlyPhotos[compareMonthKey]?.photos || []).map((photo) => (
                  <Image key={photo.id} source={{ uri: photo.uri }} style={styles.photoCompare} />
                ))}
                {(monthlyPhotos[compareMonthKey]?.photos || []).length === 0 ? (
                  <Text style={{ color: THEME.textMuted }}>No photos</Text>
                ) : null}
              </ScrollView>

              <Text style={styles.chartSectionLabel}>
                THIS MONTH · {formatMonthLabel(getMonthKey())}
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 8 }}>
                {(monthlyPhotos[getMonthKey()]?.photos || []).map((photo) => (
                  <Image key={photo.id} source={{ uri: photo.uri }} style={styles.photoCompare} />
                ))}
                {(monthlyPhotos[getMonthKey()]?.photos || []).length === 0 ? (
                  <Text style={{ color: THEME.textMuted }}>No photos yet — tap Take photos</Text>
                ) : null}
              </ScrollView>
            </ScrollView>

            <View style={{ flexDirection: 'row', marginTop: 8 }}>
              <TouchableOpacity
                style={[styles.primaryButton, { flex: 1, marginRight: 8, backgroundColor: THEME.surfaceLight }]}
                onPress={() => setMonthlyCompareVisible(false)}
              >
                <Text style={[styles.primaryButtonText, { color: THEME.text }]}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryButton, { flex: 1 }]}
                onPress={() => {
                  setMonthlyCompareVisible(false);
                  promptAddMonthlyPhoto(getMonthKey());
                }}
              >
                <Text style={styles.primaryButtonText}>Take photos</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={albumVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { maxHeight: '85%' }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Photo Album</Text>
              <TouchableOpacity onPress={() => setAlbumVisible(false)}>
                <Ionicons name="close" size={22} color={THEME.text} />
              </TouchableOpacity>
            </View>
            <ScrollView>
              {Object.keys(monthlyPhotos).sort((a, b) => (a < b ? 1 : -1)).length === 0 ? (
                <Text style={{ color: THEME.textMuted }}>No months saved yet.</Text>
              ) : (
                Object.keys(monthlyPhotos).sort((a, b) => (a < b ? 1 : -1)).map((monthKey) => (
                  <View key={monthKey} style={{ marginBottom: 16 }}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.cardTitle}>{formatMonthLabel(monthKey)}</Text>
                      <TouchableOpacity onPress={() => promptAddMonthlyPhoto(monthKey)}>
                        <Text style={{ color: THEME.accent, fontWeight: '700' }}>Add</Text>
                      </TouchableOpacity>
                    </View>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                      {(monthlyPhotos[monthKey]?.photos || []).map((photo) => (
                        <Image key={photo.id} source={{ uri: photo.uri }} style={styles.photoThumb} />
                      ))}
                    </ScrollView>
                  </View>
                ))
              )}
            </ScrollView>
            <TouchableOpacity
              style={[styles.modalBtn, { backgroundColor: THEME.surfaceLight, marginTop: 12 }]}
              onPress={() => setAlbumVisible(false)}
            >
              <Text style={{ color: THEME.text, textAlign: 'center' }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <AdminStudioModal
        visible={adminStudioVisible}
        onClose={() => setAdminStudioVisible(false)}
        profile={profile}
        cat={cat}
        monsterState={monsterState}
        currentBalance={currentCoinBalance}
        adminOverrides={adminOverrides}
        onUpdateOverrides={handleAdminUpdateOverrides}
        onClearOverrides={handleAdminClearOverrides}
        onAddCoins={handleAdminAddCoins}
        onSetExactCoins={handleAdminSetExactCoins}
        onAddRewardPacks={handleAdminAddRewardPacks}
        onToggleInfinitePacks={handleAdminToggleInfinitePacks}
        onOpenPackNow={() => {
          setMonsterPackIsReward(true);
          setMonsterPackVisible(true);
        }}
        onUnlockAllMonsters={handleAdminUnlockAllMonsters}
        onClearMonsters={handleAdminClearMonsters}
        onUnlockAllKatGear={handleAdminUnlockAllKatGear}
        onRenameKat={(name) => handleCatChange({ ...cat, name })}
        onToggleFedToday={() => {
          const isFed = cat?.lastCheckInDate === todayStr;
          handleCatChange({
            ...cat,
            lastCheckInDate: isFed ? null : todayStr,
            lastFedAt: isFed ? null : Date.now(),
          });
        }}
        todayStr={todayStr}
        onSetMoodOverride={setAdminMoodOverride}
        currentMoodOverride={adminMoodOverride}
        onQuickSetPr={handleAdminQuickSetPr}
        onApplyPrPreset={handleAdminApplyPrPreset}
        onPreviewPrBanner={(exName, weightVal) => handlePR(exName || 'Flat Bench Press (Barbell)', { weight: parseDecimal(weightVal, 120), reps: 5 })}
        onPreviewCompleteModal={() => {
          const prevLv = Math.max(1, (profile?.level || 1) - 1);
          setCompleteData({
            xpBefore: profile.xp - 180,
            xpAfter: profile.xp,
            levelBefore: prevLv,
            levelAfter: profile.level,
            xpGained: 180,
            coinsGained: coinsForLevel(profile.level),
            streak: Math.max(1, profile.currentStreak || 1),
            multiplier: profile.multiplier || 1,
            sessionVolume: 3420,
            sessionSets: 12,
            sessionDurationSeconds: 2520,
            prCount: 2,
            newAchievements: [],
            rewardPackEarned: true,
          });
        }}
        onQuickLogWorkout={handleAdminQuickLogWorkout}
        onSimulateLiveStatus={handleAdminSimulateLiveStatus}
        onAddBotFriend={handleAdminAddBotFriend}
        onForceSync={() => {
          if (!authUser?.id) return;
          const uname =
            cloudProfile?.username ||
            authUser.user_metadata?.username ||
            String(authUser.email || '').split('@')[0] ||
            'lifter';
          runCloudSyncWithState(authUser, uname, buildFullStateSnapshot());
          refreshFriendsState();
        }}
        onLockAdmin={handleAdminLock}
      />

      {!isWide && (timerSeconds > 0 || timerActive) ? (
        <View style={[styles.floatingTimerDock, { bottom: Math.max(insets.bottom, Platform.OS === 'web' ? 18 : 12) + 64 }]}>
          <View style={styles.floatingTimerPill}>
            <View style={styles.floatingTimerTop}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="stopwatch" size={16} color={THEME.accent} style={{ marginRight: 6 }} />
                <Text style={styles.floatingTimerClock}>{formatTimerString(timerSeconds)}</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <TouchableOpacity style={styles.floatingTimerStepBtn} onPress={() => adjustTimerSeconds(-15)}>
                  <Text style={styles.floatingTimerStepText}>-15s</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.floatingTimerStepBtn} onPress={() => adjustTimerSeconds(15)}>
                  <Text style={styles.floatingTimerStepText}>+15s</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.floatingTimerSkipBtn}
                  onPress={() => { haptic(6); setTimerSeconds(0); setTimerActive(false); }}
                >
                  <Text style={styles.floatingTimerSkipText}>Skip</Text>
                </TouchableOpacity>
              </View>
            </View>
            <View style={styles.floatingTimerTrack}>
              <View style={[styles.floatingTimerFill, { width: `${Math.round(timerProgressRatio * 100)}%` }]} />
            </View>
          </View>
        </View>
      ) : null}

      {!isWide && (
        <View style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, Platform.OS === 'web' ? 18 : 12) }]}>
          <TouchableOpacity style={styles.tabItem} onPress={() => setCurrentTab('today')}>
            <Ionicons name={currentTab === 'today' ? 'barbell' : 'barbell-outline'} size={20} color={currentTab === 'today' ? THEME.accent : THEME.textMuted} />
            <Text style={[styles.tabLabel, currentTab === 'today' && styles.tabLabelActive]}>Workout</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.tabItem} onPress={() => setCurrentTab('routines')}>
            <Ionicons name={currentTab === 'routines' ? 'layers' : 'layers-outline'} size={20} color={currentTab === 'routines' ? THEME.accent : THEME.textMuted} />
            <Text style={[styles.tabLabel, currentTab === 'routines' && styles.tabLabelActive]}>Routines</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.tabItem} onPress={() => { haptic(6); setCurrentTab('profile'); }} accessibilityLabel="Profile">
            <View style={styles.tabKatWrap}>
              <CatMini size={22} equipped={cat.equipped} mood={katAutoMood} active={currentTab === 'profile'} />
              {incomingRequests.length > 0 ? (
                <View style={styles.tabRequestBadge}>
                  <Text style={styles.tabRequestBadgeText}>{incomingRequests.length}</Text>
                </View>
              ) : null}
              <View style={styles.tabLvBadge}>
                <Text style={styles.tabLvBadgeText}>LV {profile.level}</Text>
              </View>
            </View>
            <Text style={[styles.tabLabel, currentTab === 'profile' && styles.tabLabelActive]}>Profile</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.tabItem} onPress={() => setCurrentTab('schedule')}>
            <Ionicons name={currentTab === 'schedule' ? 'calendar' : 'calendar-outline'} size={20} color={currentTab === 'schedule' ? THEME.accent : THEME.textMuted} />
            <Text style={[styles.tabLabel, currentTab === 'schedule' && styles.tabLabelActive]}>Schedule</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tabItem}
            onPress={() => {
              setCurrentTab('history');
              setHistoryPane('log');
            }}
          >
            <Ionicons name={currentTab === 'history' ? 'stats-chart' : 'stats-chart-outline'} size={20} color={currentTab === 'history' ? THEME.accent : THEME.textMuted} />
            <Text style={[styles.tabLabel, currentTab === 'history' && styles.tabLabelActive]}>History</Text>
          </TouchableOpacity>
        </View>
      )}

    </View>
    </View>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <KatTrackerApp />
    </AppErrorBoundary>
  );
}

const buildStyles = () => StyleSheet.create({
  rootShell: {
    flex: 1,
    width: '100%',
    maxWidth: 560,
    marginHorizontal: 'auto',
    backgroundColor: THEME.background,
  },
  rootShellMedium: {
    maxWidth: 720,
  },
  rootShellWide: {
    maxWidth: 1280,
  },
  statusBarFill: {
    width: '100%',
    backgroundColor: THEME.background,
    zIndex: 10,
  },
  container: {
    flex: 1,
    backgroundColor: THEME.background,
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    backgroundColor: THEME.surface,
    paddingVertical: 13,
    borderBottomColor: THEME.border,
  },
  headerWide: {
    paddingHorizontal: 22,
  },
  brandMarkBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: THEME.accentMuted,
    borderWidth: 1,
    borderColor: withAlpha(THEME.accent, 0.35),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },
  headerTitle: {
    color: THEME.text,
    fontFamily: FONT_DISPLAY,
    fontWeight: '800',
    fontSize: 20,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    color: THEME.textMuted,
    fontSize: 12,
    fontWeight: '600',
    ...TABULAR_NUMS,
  },
  headerWorkoutTime: {
    color: THEME.accent,
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
    ...TABULAR_NUMS,
  },
  workspaceBody: {
    flex: 1,
  },
  workspaceBodyWide: {
    flexDirection: 'row',
  },
  desktopNavRail: {
    width: 216,
    borderRightWidth: 1,
    borderRightColor: THEME.border,
    backgroundColor: THEME.surface,
    paddingHorizontal: 12,
    paddingTop: 18,
    paddingBottom: 20,
  },
  railSectionLabel: {
    color: THEME.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  desktopNavItem: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  desktopNavItemActive: {
    backgroundColor: THEME.surfaceLight,
    borderColor: THEME.borderStrong,
  },
  desktopNavActiveBar: {
    position: 'absolute',
    left: 0,
    top: 8,
    bottom: 8,
    width: 3,
    borderRadius: 2,
    backgroundColor: THEME.accent,
  },
  desktopNavLabel: {
    color: THEME.textMuted,
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 10,
  },
  desktopNavLabelActive: {
    color: THEME.text,
    fontWeight: '700',
  },
  railDivider: {
    height: 1,
    backgroundColor: THEME.border,
    marginVertical: 14,
  },
  desktopRailAction: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 8,
    marginBottom: 2,
  },
  desktopRailActionText: {
    color: THEME.textMuted,
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 9,
  },
  mainScroll: {
    flex: 1,
    minWidth: 0,
  },
  scrollContainerWide: {
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 48,
  },
  desktopSummaryRail: {
    width: 380,
    maxWidth: 400,
    borderLeftWidth: 1,
    borderLeftColor: THEME.border,
    backgroundColor: THEME.background,
  },
  desktopSummaryContent: {
    padding: 16,
    paddingBottom: 36,
  },
  railCard: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  railCardLabel: {
    color: THEME.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.0,
  },
  railCardMono: {
    color: THEME.text,
    fontSize: 11,
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
  railProgressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: THEME.surfaceRaised,
    overflow: 'hidden',
    marginTop: 10,
    marginBottom: 12,
  },
  railProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
  railMetricRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  railMetricCell: {
    flex: 1,
    alignItems: 'center',
  },
  railMetricValue: {
    color: THEME.text,
    fontSize: 18,
    fontWeight: '800',
    ...TABULAR_NUMS,
  },
  railMetricLabel: {
    color: THEME.textMuted,
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
  },
  railMetricDivider: {
    width: 1,
    height: 24,
    backgroundColor: THEME.border,
  },
  railStatusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  railCardTitle: {
    color: THEME.text,
    fontSize: 15,
    fontWeight: '800',
    marginTop: 8,
  },
  railCardMuted: {
    color: THEME.textMuted,
    fontSize: 12,
    marginTop: 3,
    lineHeight: 17,
  },
  railGhostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingVertical: 9,
    paddingHorizontal: 11,
    borderRadius: 8,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
  },
  railGhostBtnText: {
    color: THEME.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  railLinkText: {
    color: THEME.accent,
    fontSize: 11,
    fontWeight: '700',
  },
  railRecoveryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  railRecoveryName: {
    width: 72,
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  railRecoveryTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: THEME.surfaceRaised,
    overflow: 'hidden',
    marginHorizontal: 8,
  },
  railRecoveryFill: {
    height: '100%',
    borderRadius: 3,
  },
  railRecoveryStatus: {
    width: 56,
    textAlign: 'right',
    fontSize: 11,
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
  railNotePreview: {
    color: THEME.textMuted,
    fontSize: 12,
    fontStyle: 'italic',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
  },
  tabularText: {
    ...TABULAR_NUMS,
  },
  sectionMetaBadge: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    overflow: 'hidden',
    ...TABULAR_NUMS,
  },
  restDayBadge: {
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  restDayBadgeText: {
    color: THEME.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  secondaryOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
  },
  secondaryOutlineBtnText: {
    color: THEME.text,
    fontWeight: '700',
    fontSize: 13,
  },
  spontaneousLaunchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: withAlpha(THEME.accent, 0.42),
    marginBottom: 12,
    marginTop: 4,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  spontaneousLaunchLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  spontaneousLaunchIconBox: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: THEME.accentMuted,
    borderWidth: 1,
    borderColor: withAlpha(THEME.accent, 0.3),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  spontaneousLaunchBtnText: {
    color: THEME.text,
    fontWeight: '700',
    fontSize: 14,
  },
  spontaneousLaunchSub: {
    color: THEME.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  historyPaneRow: {
    flexDirection: 'row',
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
  },
  historyPaneBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  historyPaneBtnActive: {
    backgroundColor: THEME.surfaceRaised,
    borderColor: withAlpha(THEME.accent, 0.4),
  },
  historyPaneBtnText: {
    color: THEME.textMuted,
    fontWeight: '600',
    fontSize: 13,
    marginLeft: 6,
  },
  historyPaneBtnTextActive: {
    color: THEME.text,
    fontWeight: '700',
  },
  todayPaneRow: {
    flexDirection: 'row',
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
  },
  todayPaneBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  todayPaneBtnActive: {
    backgroundColor: THEME.surfaceRaised,
    borderColor: withAlpha(THEME.accent, 0.4),
  },
  todayPaneBtnText: {
    color: THEME.textMuted,
    fontWeight: '600',
    fontSize: 13,
  },
  todayPaneBtnTextActive: {
    color: THEME.text,
    fontWeight: '700',
  },
  heatmapCountBadge: {
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  heatmapCountText: {
    color: THEME.text,
    fontSize: 11,
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
  heatmapGridWrap: {
    flexDirection: 'row',
    marginTop: 14,
    alignItems: 'flex-start',
  },
  heatmapDayAxis: {
    width: 16,
    marginRight: 6,
  },
  heatmapDayAxisText: {
    color: THEME.textMuted,
    fontSize: 9,
    fontWeight: '700',
    height: 14,
    lineHeight: 14,
    marginBottom: 4,
  },
  heatmapCellEmpty: {
    borderWidth: 1,
    borderColor: THEME.border,
  },
  heatmapCellToday: {
    borderWidth: 1.5,
    borderColor: THEME.accent,
  },
  heatmapCellSelected: {
    borderWidth: 1.5,
    borderColor: THEME.text,
  },
  heatmapInspector: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 9,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  heatmapInspectorDate: {
    color: THEME.text,
    fontSize: 12,
    fontWeight: '800',
    ...TABULAR_NUMS,
  },
  heatmapInspectorDetail: {
    color: THEME.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  heatmapInspectorBtn: {
    backgroundColor: THEME.accentMuted,
    borderWidth: 1,
    borderColor: withAlpha(THEME.accent, 0.35),
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 7,
    marginLeft: 10,
  },
  heatmapInspectorBtnText: {
    color: THEME.accent,
    fontSize: 11,
    fontWeight: '700',
  },
  heatmapLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 10,
  },
  heatmapLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 12,
  },
  heatmapLegendSwatch: {
    width: 10,
    height: 10,
    borderRadius: 3,
    marginRight: 5,
  },
  heatmapLegendText: {
    color: THEME.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  heatmapLegendDivider: {
    width: 1,
    height: 10,
    backgroundColor: THEME.borderStrong,
    marginHorizontal: 10,
  },
  heatmapMonthSpacer: {
    height: 16,
    marginBottom: 4,
  },
  heatmapMonthCol: {
    width: 14,
    marginRight: 5,
    height: 16,
    justifyContent: 'center',
    overflow: 'visible',
    position: 'relative',
  },
  heatmapMonthText: {
    position: 'absolute',
    left: 0,
    color: THEME.textMuted,
    fontSize: 10,
    fontWeight: '700',
    width: 32,
  },
  heatmapCellFuture: {
    opacity: 0.22,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  heatmapInspectorIso: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '600',
    marginLeft: 8,
    ...TABULAR_NUMS,
  },
  historyKpiRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  historyKpiCard: {
    flex: 1,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 10,
    alignItems: 'center',
    marginRight: 8,
  },
  historyKpiVal: {
    color: THEME.text,
    fontFamily: FONT_DISPLAY,
    fontSize: 19,
    fontWeight: '800',
    ...TABULAR_NUMS,
  },
  historyKpiUnit: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.textMuted,
  },
  historyKpiLabel: {
    color: THEME.textMuted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: 3,
  },
  logCard: {
    backgroundColor: THEME.surface,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    borderLeftWidth: 3,
    borderRadius: 12,
  },
  logCardDate: {
    color: THEME.text,
    fontSize: 14,
    fontWeight: '800',
  },
  logCardIso: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '600',
    marginLeft: 8,
    ...TABULAR_NUMS,
  },
  logEditIconBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logStatChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 10,
  },
  logStatChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginRight: 6,
    marginBottom: 4,
  },
  logStatChipText: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
  logNoteSnippet: {
    color: THEME.textMuted,
    fontSize: 12,
    fontStyle: 'italic',
    marginTop: 6,
  },
  prSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
  },
  prSearchInput: {
    flex: 1,
    color: THEME.text,
    fontSize: 13,
    paddingVertical: 2,
  },
  prVaultIconWrap: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: withAlpha(THEME.warning, 0.12),
    borderWidth: 1,
    borderColor: withAlpha(THEME.warning, 0.32),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  prVaultSlotList: {
    alignSelf: 'stretch',
    marginTop: 14,
    marginBottom: 16,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    overflow: 'hidden',
  },
  prVaultSlotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  prVaultSlotDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: THEME.borderStrong,
    marginRight: 10,
  },
  prVaultSlotName: {
    color: THEME.text,
    fontSize: 13,
    fontWeight: '600',
  },
  prVaultSlotVal: {
    color: THEME.textMuted,
    fontSize: 12,
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
  prRankCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    padding: 13,
    marginBottom: 10,
  },
  prRankCardTop: {
    borderColor: withAlpha(THEME.warning, 0.4),
    backgroundColor: THEME.surface,
  },
  prRankBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  prRankBadgeTop: {
    backgroundColor: withAlpha(THEME.warning, 0.14),
    borderColor: withAlpha(THEME.warning, 0.4),
  },
  prRankNum: {
    color: THEME.textMuted,
    fontSize: 12,
    fontWeight: '800',
    ...TABULAR_NUMS,
  },
  prRankExName: {
    color: THEME.text,
    fontFamily: FONT_DISPLAY,
    fontSize: 15,
    fontWeight: '800',
  },
  prMuscleTag: {
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginRight: 8,
  },
  prMuscleTagText: {
    color: THEME.textMuted,
    fontSize: 10,
    fontWeight: '700',
  },
  prRankDate: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '600',
    ...TABULAR_NUMS,
  },
  prRankWeight: {
    color: THEME.accent,
    fontFamily: FONT_DISPLAY,
    fontSize: 20,
    fontWeight: '900',
    ...TABULAR_NUMS,
  },
  prRankUnit: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.textMuted,
  },
  emptyStateCard: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
  },
  emptyStateIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyStateTitle: {
    color: THEME.text,
    fontSize: 16,
    fontWeight: '800',
  },
  emptyStateDesc: {
    color: THEME.textMuted,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 6,
    maxWidth: 360,
  },
  emptyPreviewBox: {
    alignSelf: 'stretch',
    marginTop: 14,
    padding: 12,
    borderRadius: 10,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    opacity: 0.72,
  },
  emptyPreviewDate: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
  emptyPreviewTag: {
    color: THEME.accent,
    fontSize: 11,
    fontWeight: '700',
  },
  emptyPreviewMeta: {
    color: THEME.textMuted,
    fontSize: 11,
    marginTop: 4,
    ...TABULAR_NUMS,
  },
  emptyActionRow: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    marginTop: 14,
  },
  emptyActionBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    marginHorizontal: 4,
  },
  emptyActionBtnPrimary: {
    backgroundColor: THEME.accent,
    borderColor: THEME.accent,
  },
  emptyActionBtnText: {
    color: THEME.text,
    fontSize: 13,
    fontWeight: '700',
  },
  emptyActionBtnPrimaryText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700',
  },
  emptyPrSampleRow: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    marginTop: 14,
    marginBottom: 14,
  },
  emptyPrSampleChip: {
    flex: 1,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    padding: 10,
    marginHorizontal: 4,
    opacity: 0.75,
  },
  emptyPrSampleName: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  emptyPrSampleVal: {
    color: THEME.text,
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
    ...TABULAR_NUMS,
  },
  historyDateText: {
    color: THEME.text,
    fontWeight: '700',
    fontSize: 14,
    ...TABULAR_NUMS,
  },
  historyMetaText: {
    color: THEME.textMuted,
    fontSize: 12,
    marginTop: 5,
    ...TABULAR_NUMS,
  },
  recoveryPanelCard: {
    backgroundColor: THEME.surface,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 14,
    ...SHADOW_CARD,
  },
  recoveryPanelTitle: {
    color: THEME.text,
    fontSize: 18,
    fontWeight: '800',
  },
  recoveryDetailsLink: {
    color: THEME.accentAlt,
    fontSize: 15,
    fontWeight: '700',
  },
  recoveryLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
  },
  recoveryLineCategoryWrap: {
    width: 96,
    flexDirection: 'row',
    alignItems: 'center',
  },
  recoveryLineCategory: {
    color: THEME.text,
    fontSize: 12,
    fontWeight: '600',
  },
  recoveryLineBarTrack: {
    flex: 1,
    height: 12,
    borderRadius: 6,
    backgroundColor: THEME.surfaceRaised,
    overflow: 'hidden',
    marginHorizontal: 10,
  },
  recoveryLineBarFill: {
    height: '100%',
    borderRadius: 6,
  },
  recoveryLineRightCol: {
    width: 90,
    alignItems: 'flex-end',
  },
  recoveryLineStatus: {
    fontSize: 13,
    fontWeight: '700',
  },
  recoveryLineTime: {
    color: THEME.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  recoverySettingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    backgroundColor: THEME.surfaceLight,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  recoverySettingName: {
    flex: 1,
    color: THEME.text,
    fontWeight: '600',
  },
  recoverySettingInput: {
    width: 54,
    backgroundColor: THEME.background,
    color: THEME.text,
    borderRadius: 6,
    textAlign: 'center',
    paddingVertical: 6,
    marginRight: 6,
  },
  recoverySettingSuffix: {
    color: THEME.textMuted,
    width: 12,
  },
  weeklySetsCard: {
    backgroundColor: THEME.surface,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 14,
    ...SHADOW_CARD,
  },
  weeklySetsTitle: {
    color: THEME.text,
    fontSize: 18,
    fontWeight: '800',
  },
  weeklySetsHint: {
    color: THEME.textMuted,
    fontSize: 12,
    marginTop: 2,
    marginBottom: 4,
  },
  weeklySetsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  weeklySetsCategory: {
    color: THEME.text,
    fontSize: 12,
    fontWeight: '600',
  },
  subGroupContainer: {
    marginTop: 8,
    marginLeft: 10,
    paddingLeft: 10,
    borderLeftWidth: 2,
    borderLeftColor: THEME.border,
  },
  subRecoveryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 5,
  },
  subWeeklyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 5,
  },
  subCategoryText: {
    width: 84,
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  weeklySetsBarTrack: {
    flex: 1,
    height: 12,
    borderRadius: 6,
    backgroundColor: THEME.surfaceRaised,
    overflow: 'hidden',
    marginHorizontal: 10,
  },
  weeklySetsBarFill: {
    height: '100%',
    borderRadius: 6,
  },
  weeklySetsCount: {
    width: 28,
    textAlign: 'right',
    color: THEME.text,
    fontSize: 14,
    fontWeight: '700',
  },
  healthCard: {
    backgroundColor: THEME.surface,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 14,
    ...SHADOW_CARD,
  },
  motivationCard: {
    backgroundColor: THEME.surface,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 14,
    ...SHADOW_CARD,
  },
  reportCard: {
    backgroundColor: THEME.surface,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 14,
    ...SHADOW_CARD,
  },
  reportCardTitle: {
    color: THEME.text,
    fontSize: 16,
    fontWeight: '800',
  },
  reportCardHint: {
    color: THEME.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  reportPreviewLine: {
    color: THEME.textMuted,
    fontSize: 12,
    marginTop: 10,
  },
  reportStatGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 8,
  },
  reportStatCell: {
    width: '50%',
    marginBottom: 12,
    paddingRight: 8,
  },
  reportStatLabel: {
    color: THEME.textMuted,
    fontSize: 11,
  },
  reportStatValue: {
    color: THEME.text,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 2,
  },
  photoThumbWrap: {
    marginRight: 10,
    position: 'relative',
  },
  photoThumb: {
    width: 92,
    height: 122,
    borderRadius: 10,
    backgroundColor: THEME.surfaceLight,
    marginRight: 8,
  },
  photoCompare: {
    width: 140,
    height: 190,
    borderRadius: 12,
    backgroundColor: THEME.surfaceLight,
    marginRight: 10,
  },
  photoDeleteBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: 'rgba(0,0,0,0.65)',
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  motivationTitle: {
    color: THEME.text,
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 10,
  },
  motivationRow: {
    flexDirection: 'row',
  },
  motivationPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.surfaceLight,
    borderRadius: 12,
    padding: 10,
    marginRight: 8,
  },
  motivationPillLabel: {
    color: THEME.textMuted,
    fontSize: 11,
  },
  motivationPillValue: {
    color: THEME.text,
    fontSize: 15,
    fontWeight: '800',
  },
  motivationPillSub: {
    color: THEME.textMuted,
    fontSize: 10,
    marginTop: 2,
  },
  proteinGoalLabel: {
    color: THEME.text,
    fontWeight: '600',
    fontSize: 13,
  },
  proteinGoalControls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  proteinGoalBtn: {
    backgroundColor: THEME.surfaceLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
  },
  proteinGoalBtnText: {
    color: THEME.text,
    fontWeight: '700',
    fontSize: 12,
  },
  proteinGoalInput: {
    width: 58,
    marginHorizontal: 8,
    backgroundColor: THEME.background,
    color: THEME.text,
    borderRadius: 8,
    textAlign: 'center',
    paddingVertical: 6,
    fontWeight: '700',
  },
  proteinGoalUnit: {
    color: THEME.textMuted,
    marginRight: 8,
    fontWeight: '600',
  },
  proteinProgressTrack: {
    height: 10,
    borderRadius: 5,
    backgroundColor: THEME.surfaceRaised,
    overflow: 'hidden',
    marginTop: 12,
  },
  proteinProgressFill: {
    height: '100%',
    borderRadius: 5,
  },
  proteinProgressText: {
    color: THEME.textMuted,
    fontSize: 12,
    marginTop: 6,
    marginBottom: 4,
  },
  proteinQuickRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  proteinQuickBtn: {
    flex: 1,
    backgroundColor: THEME.surfaceLight,
    paddingVertical: 8,
    alignItems: 'center',
    marginRight: 8,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
  },
  proteinQuickBtnText: {
    color: THEME.text,
    fontWeight: '700',
    fontSize: 12,
  },
  habitStreakBoard: {
    backgroundColor: THEME.surface,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 14,
    ...SHADOW_CARD,
  },
  habitStreakBoardTitle: {
    color: THEME.text,
    fontSize: 16,
    fontWeight: '800',
  },
  habitStreakEmpty: {
    color: THEME.textMuted,
    fontSize: 12,
    marginTop: 10,
  },
  habitStreakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  habitStreakDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  habitStreakName: {
    flex: 1,
    color: THEME.text,
    fontSize: 13,
    fontWeight: '600',
  },
  habitStreakValue: {
    color: '#F59E0B',
    fontWeight: '800',
    fontSize: 13,
  },
  healthCardTitle: {
    color: THEME.text,
    fontSize: 18,
    fontWeight: '800',
  },
  healthCardHint: {
    color: THEME.textMuted,
    fontSize: 12,
    marginTop: 2,
    marginBottom: 10,
  },
  lastNightRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  lastNightLabel: {
    color: THEME.accentAlt,
    fontSize: 12,
    fontWeight: '600',
  },
  lastNightHours: {
    color: '#F59E0B',
    fontSize: 28,
    fontWeight: '800',
    marginTop: 2,
  },
  lastNightRange: {
    color: THEME.text,
    fontSize: 13,
    marginTop: 2,
  },
  lastNightDate: {
    color: THEME.textMuted,
    fontSize: 11,
  },
  healthInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  chartHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 10,
  },
  chartSectionLabel: {
    color: THEME.accentAlt,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  chartSectionMeta: {
    color: THEME.textMuted,
    fontSize: 12,
  },
  sleepChartArea: {
    flexDirection: 'row',
    height: 160,
  },
  sleepYAxis: {
    width: 28,
    justifyContent: 'space-between',
    paddingBottom: 18,
  },
  sleepYLabel: {
    color: THEME.textMuted,
    fontSize: 10,
  },
  sleepBarsWrap: {
    flex: 1,
    position: 'relative',
  },
  sleepTargetLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 2,
  },
  sleepTargetDash: {
    flex: 1,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#22C55E',
  },
  sleepTargetText: {
    color: '#22C55E',
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 4,
  },
  sleepBarsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingBottom: 18,
  },
  sleepBarCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
  },
  sleepBarTrack: {
    width: 14,
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'transparent',
  },
  sleepBarFill: {
    width: '100%',
    minHeight: 2,
    borderRadius: 8,
  },
  sleepBarLabel: {
    color: THEME.textMuted,
    fontSize: 10,
    marginTop: 4,
  },
  rhythmGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
  },
  rhythmCell: {
    width: '50%',
    marginBottom: 12,
    paddingRight: 8,
  },
  rhythmLabel: {
    color: THEME.textMuted,
    fontSize: 11,
  },
  rhythmValue: {
    color: THEME.text,
    fontSize: 20,
    fontWeight: '800',
    marginTop: 2,
  },
  rhythmSub: {
    color: THEME.textMuted,
    fontSize: 10,
    marginTop: 2,
  },
  weightBarsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 140,
    marginTop: 4,
  },
  weightBarCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
  },
  weightBarValue: {
    color: THEME.textMuted,
    fontSize: 9,
    marginBottom: 4,
    height: 12,
  },
  weightBarTrack: {
    width: 14,
    flex: 1,
    justifyContent: 'flex-end',
  },
  weightBarFill: {
    width: '100%',
    minHeight: 2,
    borderRadius: 8,
  },
  noteLabel: {
    color: THEME.textMuted,
    fontSize: 12,
    marginTop: 10,
    marginBottom: 6,
  },
  noteInput: {
    backgroundColor: THEME.surfaceLight,
    color: THEME.text,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    minHeight: 50,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: THEME.border,
  },
  historyEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  supplementsCard: {
    backgroundColor: THEME.surface,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 14,
    ...SHADOW_CARD,
  },
  supplementsTitle: {
    color: THEME.text,
    fontSize: 18,
    fontWeight: '800',
  },
  suppAddBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(34, 211, 238, 0.15)',
  },
  suppEmptyText: {
    color: THEME.textMuted,
    fontSize: 13,
    marginTop: 14,
    textAlign: 'center',
  },
  suppRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
  },
  suppCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: THEME.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  suppCheckTaken: {
    backgroundColor: THEME.accentAlt,
    borderColor: THEME.accentAlt,
  },
  suppTextCol: {
    flex: 1,
  },
  suppName: {
    color: THEME.text,
    fontSize: 15,
    fontWeight: '700',
  },
  suppDose: {
    color: THEME.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  scrollContainer: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 156,
  },
  viewTitle: {
    color: THEME.text,
    fontFamily: FONT_DISPLAY,
    marginBottom: 14,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  card: {
    backgroundColor: THEME.surface,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 14,
  },
  cardTitle: {
    color: THEME.text,
    fontFamily: FONT_DISPLAY,
    fontSize: 16,
    fontWeight: '800',
  },
  cardMutedText: {
    color: THEME.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  flexibleRoutineItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: THEME.surfaceLight,
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  routineColorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  clearImpromptuBtn: {
    marginTop: 10,
    alignSelf: 'flex-start',
  },
  toggleCard: {
    backgroundColor: THEME.surface,
    borderRadius: 14,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  katCheckInBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.surface,
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: withAlpha(THEME.accent, 0.45),
  },
  katCheckInTitle: {
    color: THEME.text,
    fontSize: 13,
    fontWeight: '800',
  },
  katCheckInSub: {
    color: THEME.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  toggleCenterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 3,
    width: '100%',
  },
  toggleText: {
    color: THEME.text,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: THEME.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: THEME.accent,
  },
  completedBannerCard: {
    backgroundColor: THEME.surface,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: withAlpha(THEME.success, 0.45),
    borderRadius: 14,
    ...SHADOW_CARD,
  },
  completedBannerTitle: {
    color: THEME.text,
    fontSize: 18,
    fontWeight: '700',
  },
  completedBannerMuted: {
    color: THEME.textMuted,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
  },
  primaryButton: {
    backgroundColor: THEME.accent,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: withAlpha('#FFFFFF', 0.12),
  },
  primaryButtonText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 14,
  },
  smallAccentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.accentMuted,
    borderWidth: 1,
    borderColor: withAlpha(THEME.accent, 0.38),
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  smallAccentBtnText: {
    color: THEME.accent,
    fontWeight: '700',
    fontSize: 12,
    marginLeft: 4,
  },
  scheduleRowCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: THEME.surface,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 14,
  },
  dayText: {
    color: THEME.text,
    fontWeight: '700',
    fontSize: 15,
  },
  assignBtn: {
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  heatmapCell: {
    width: 14,
    height: 14,
    borderRadius: 3.5,
    marginBottom: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(5,5,12,0.8)',
    justifyContent: 'center',
    padding: 16,
  },
  modalContainer: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 18,
    padding: 20,
    ...SHADOW_CARD,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  modalTitle: {
    color: THEME.text,
    fontSize: 20,
    fontWeight: '800',
  },
  inputLabel: {
    color: THEME.textMuted,
    fontSize: 12,
    marginBottom: 6,
    marginTop: 6,
  },
  input: {
    backgroundColor: THEME.surfaceLight,
    color: THEME.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  colorDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    marginRight: 10,
  },
  colorDotSelected: {
    borderWidth: 2,
    borderColor: '#FFF',
  },
  picInput: {
    backgroundColor: THEME.surfaceLight,
    color: THEME.text,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 12,
  },
  picSectionLabel: {
    color: THEME.textMuted,
    fontSize: 12,
    marginBottom: 8,
  },
  picColorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  picColorDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  picColorDotSelected: {
    borderWidth: 2,
    borderColor: '#FFF',
  },
  picAppendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  picSearchInput: {
    backgroundColor: THEME.surfaceLight,
    color: THEME.text,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  picSetsInput: {
    backgroundColor: THEME.surfaceLight,
    color: THEME.text,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontSize: 13,
    width: 45,
    textAlign: 'center',
    marginRight: 8,
  },
  picAddBtn: {
    backgroundColor: THEME.accent,
    width: 42,
    height: 42,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  picExerciseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.surfaceLight,
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  picExerciseCardControls: {
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  picExerciseTitleText: {
    color: THEME.text,
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
    marginRight: 8,
  },
  picExerciseSetsWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.background,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginRight: 8,
  },
  picSetsLabelText: {
    color: THEME.textMuted,
    fontSize: 11,
    marginRight: 4,
  },
  picExerciseSetsInput: {
    color: THEME.text,
    fontSize: 12,
    fontWeight: '700',
    width: 20,
    textAlign: 'center',
  },
  suggestionsContainer: {
    backgroundColor: THEME.surfaceLight,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
  },
  suggestionItem: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  modalBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
  },
  exerciseLogBlock: {
    marginBottom: 8,
  },
  exerciseLogName: {
    color: THEME.text,
    fontWeight: '800',
    fontSize: 18,
    marginBottom: 8,
  },
  prevHint: {
    color: THEME.textMuted,
    fontSize: 12,
    marginTop: 4,
  },
  prevSetLine: {
    color: THEME.textMuted,
    fontSize: 11,
    ...TABULAR_NUMS,
  },
  setAdjustBtn: {
    width: 32,
    height: 32,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.surfaceLight,
    borderRadius: 8,
  },
  logMetricsRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  columnLabel: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  rowCompletedHighlight: {
    opacity: 0.6,
  },
  setCheckBtn: {
    width: 36,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 6,
  },
  setCheckBtnWarmup: {
    borderColor: '#F5A524',
    backgroundColor: withAlpha('#F5A524', 0.12),
  },
  setCheckBtnActive: {
    backgroundColor: THEME.success,
    borderColor: THEME.success,
  },
  setCheckText: {
    color: THEME.textMuted,
    fontSize: 14,
    fontWeight: '700',
  },
  warmupToggleBtn: {
    width: 26,
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 6,
  },
  warmupToggleBtnActive: {
    borderColor: '#F5A524',
    backgroundColor: withAlpha('#F5A524', 0.18),
  },
  warmupToggleText: {
    color: THEME.textMuted,
    fontSize: 12,
    fontWeight: '800',
  },
  warmupToggleTextActive: {
    color: '#F5A524',
  },
  rirBtn: {
    width: 42,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 6,
  },
  rirBtnActive: {
    borderColor: THEME.accent,
    backgroundColor: THEME.accentMuted,
  },
  rirBtnText: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '800',
  },
  rirBtnTextActive: {
    color: THEME.accent,
    fontSize: 15,
  },
  rirOptionRow: {
    flexDirection: 'row',
    marginTop: 14,
    marginHorizontal: -4,
  },
  rirOptionBtn: {
    flex: 1,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  rirOptionBtnActive: {
    backgroundColor: THEME.accent,
    borderColor: THEME.accent,
  },
  rirOptionNum: {
    color: THEME.text,
    fontSize: 22,
    fontWeight: '900',
  },
  rirOptionSub: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  logInputCompact: {
    backgroundColor: THEME.surfaceLight,
    color: THEME.text,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    height: 44,
    paddingHorizontal: 8,
    paddingVertical: 8,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
    ...TABULAR_NUMS,
  },
  logInputDisabled: {
    backgroundColor: THEME.surfaceRaised,
  },
  timerTriggerBtn: {
    width: 34,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timerPresetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 12,
    marginBottom: 8,
  },
  timerPresetBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    backgroundColor: THEME.surfaceLight,
    marginRight: 5,
    marginVertical: 2,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 8,
  },
  timerPresetBtnActive: {
    backgroundColor: THEME.accentMuted,
    borderColor: THEME.accent,
  },
  timerPresetText: {
    color: THEME.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  timerPresetTextActive: {
    color: THEME.accent,
  },
  timerBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: THEME.accentMuted,
    padding: 10,
    borderRadius: 8,
    marginBottom: 16,
  },
  timerBannerText: {
    color: THEME.text,
    fontSize: 13,
    fontWeight: '600',
  },
  workoutClockCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 12,
    marginBottom: 8,
  },
  workoutClockLabel: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  workoutClockValue: {
    color: THEME.text,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.4,
    marginTop: 1,
  },
  workoutClockHint: {
    color: THEME.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  workoutLivePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.accentMuted,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  workoutLiveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: THEME.accent,
    marginRight: 5,
  },
  workoutLiveText: {
    color: THEME.accent,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  sessionAddBlock: {
    marginTop: 8,
    marginBottom: 8,
  },
  sessionAddLabel: {
    color: THEME.textMuted,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  historyDurationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    marginTop: -4,
  },
  historyDurationText: {
    color: THEME.text,
    fontSize: 13,
    fontWeight: '700',
  },
  historyExerciseTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  historyExerciseChartHint: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.accentMuted,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  historyExerciseChartHintText: {
    color: THEME.accent,
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 4,
  },
  exChartStatRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  exChartStatCell: {
    flex: 1,
    backgroundColor: THEME.surfaceLight,
    borderRadius: 10,
    padding: 10,
    marginRight: 8,
  },
  exChartStatCellLast: {
    marginRight: 0,
  },
  exChartStatLabel: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  exChartStatValue: {
    color: THEME.text,
    fontSize: 14,
    fontWeight: '800',
    marginTop: 4,
  },
  exChartBarsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingRight: 8,
    minHeight: 170,
  },
  exChartBarCol: {
    width: 52,
    alignItems: 'center',
    marginRight: 8,
    height: 170,
    justifyContent: 'flex-end',
  },
  exChartBarValue: {
    color: THEME.text,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  exChartBarTrack: {
    width: 22,
    height: 110,
    justifyContent: 'flex-end',
    backgroundColor: THEME.background,
    borderRadius: 8,
    overflow: 'hidden',
  },
  exChartBarFill: {
    width: '100%',
    backgroundColor: THEME.accent,
    minHeight: 4,
    borderRadius: 8,
  },
  exChartBarDate: {
    color: THEME.textMuted,
    fontSize: 10,
    marginTop: 6,
    fontWeight: '600',
  },
  exChartBarReps: {
    color: THEME.textMuted,
    fontSize: 9,
    marginTop: 1,
  },
  exChartSessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.surfaceLight,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    marginTop: 8,
  },
  exChartSessionDate: {
    color: THEME.text,
    fontSize: 13,
    fontWeight: '700',
  },
  exChartSessionMeta: {
    color: THEME.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  exChartSessionWeight: {
    color: THEME.accent,
    fontSize: 13,
    fontWeight: '800',
  },
  timerCancelBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  cleanDayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 12,
  },
  recoveryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  recoveryBadge: {
    width: '48%',
    backgroundColor: THEME.surfaceLight,
    padding: 8,
    borderRadius: 8,
    marginBottom: 8,
  },
  recoveryCategory: {
    color: THEME.text,
    fontWeight: '700',
    fontSize: 12,
  },
  recoveryStatus: {
    fontWeight: '700',
    fontSize: 11,
    marginTop: 2,
  },
  recoveryVolume: {
    color: THEME.textMuted,
    fontSize: 10,
    marginTop: 2,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  diffTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  diffTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  tabBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    position: 'absolute',
    backgroundColor: Platform.OS === 'web' ? 'rgba(9,10,15,0.9)' : THEME.surface,
    ...(Platform.OS === 'web' ? { backdropFilter: 'blur(16px)' } : {}),
    borderTopWidth: 1,
    borderTopColor: THEME.border,
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 9,
  },
  tabKatWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLvBadge: {
    position: 'absolute',
    top: -4,
    right: -18,
    backgroundColor: THEME.accent,
    borderRadius: 999,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderWidth: 1,
    borderColor: THEME.background,
  },
  tabLvBadgeText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '900',
    ...TABULAR_NUMS,
  },
  floatingTimerDock: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 40,
  },
  floatingTimerPill: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: withAlpha(THEME.accent, 0.4),
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 9,
    ...SHADOW_CARD,
  },
  floatingTimerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  floatingTimerClock: {
    color: THEME.text,
    fontFamily: FONT_DISPLAY,
    fontSize: 18,
    fontWeight: '800',
    ...TABULAR_NUMS,
  },
  floatingTimerStepBtn: {
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
    marginRight: 6,
  },
  floatingTimerStepText: {
    color: THEME.text,
    fontSize: 11,
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
  floatingTimerSkipBtn: {
    backgroundColor: withAlpha('#EF4444', 0.14),
    borderWidth: 1,
    borderColor: withAlpha('#EF4444', 0.35),
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  floatingTimerSkipText: {
    color: '#F87171',
    fontSize: 11,
    fontWeight: '800',
  },
  floatingTimerTrack: {
    height: 3,
    borderRadius: 2,
    backgroundColor: THEME.surfaceLight,
    overflow: 'hidden',
  },
  floatingTimerFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: THEME.accent,
  },
  tabItem: {
    alignItems: 'center',
    flex: 1,
  },
  tabLabel: {
    color: THEME.textMuted,
    marginTop: 3,
    fontSize: 11,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: THEME.accent,
    fontWeight: '700',
  },

  prBanner: {
    position: 'absolute',
    top: 64,
    left: 16,
    right: 16,
    zIndex: 100,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.bannerBg,
    borderWidth: 1,
    borderColor: THEME.accent,
    borderRadius: 12,
    padding: 12,
    ...SHADOW_CARD,
  },
  prBannerIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: THEME.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  prBannerTitle: { color: THEME.text, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  prBannerSub: { color: THEME.textMuted, fontSize: 12, marginTop: 2, fontWeight: '600' },
  prBadge: {
    width: 28,
    height: 22,
    borderRadius: 6,
    backgroundColor: THEME.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prBadgeText: { color: '#FFF', fontSize: 11, fontWeight: '900' },
  overloadChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: withAlpha(THEME.accentAlt, 0.10),
    borderWidth: 1,
    borderColor: withAlpha(THEME.accentAlt, 0.30),
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginTop: 8,
  },
  overloadChipText: { color: THEME.text, fontSize: 12, fontWeight: '700', marginLeft: 6, flex: 1 },
  overloadChipAction: { color: THEME.accentAlt, fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  ringValue: { color: THEME.text, fontSize: 38, fontWeight: '900' },
  ringGoal: { color: THEME.textMuted, fontSize: 20, fontWeight: '700' },
  ringLabel: { color: THEME.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: 1.4, marginTop: 2 },
  ringHint: { color: THEME.textMuted, fontSize: 12, marginTop: 10, fontWeight: '600' },
  goalDaysText: { color: THEME.text, fontWeight: '800', fontSize: 12, marginHorizontal: 8, ...TABULAR_NUMS },
  volRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 14 },
  volCol: { flex: 1, alignItems: 'center' },
  volValue: { color: THEME.textMuted, fontSize: 9, fontWeight: '700', height: 14, ...TABULAR_NUMS },
  volTrack: { width: 18, height: 90, justifyContent: 'flex-end', backgroundColor: THEME.surfaceLight, borderRadius: 6, overflow: 'hidden' },
  volFill: { width: '100%', borderRadius: 6 },
  volLabel: { color: THEME.textMuted, fontSize: 9, fontWeight: '600', marginTop: 6 },

  // Routines unknown muscle exclamation badge
  routineExRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  routineExText: {
    color: THEME.textMuted,
    fontSize: 13,
    marginRight: 8,
  },
  routineExMuscleTag: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '600',
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  unknownMuscleBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: withAlpha('#F5A524', 0.16),
    borderWidth: 1,
    borderColor: '#F5A524',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unknownMuscleBtnText: {
    color: '#F5A524',
    fontSize: 12,
    fontWeight: '900',
    lineHeight: 14,
  },

  // Horizontal workout pager
  pagerWrap: {
    marginTop: 8,
  },
  pagerTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  pagerCounterText: {
    color: THEME.textMuted,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  pagerMuscleBadge: {
    marginLeft: 8,
    backgroundColor: THEME.accentMuted,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  pagerMuscleText: {
    color: THEME.accent,
    fontSize: 11,
    fontWeight: '700',
  },
  pagerNavBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pagerNavBtnDisabled: {
    opacity: 0.4,
  },
  pagerDotsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginBottom: 8,
  },
  pagerDotPill: {
    minWidth: 28,
    height: 26,
    borderRadius: 7,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    marginRight: 6,
    marginBottom: 6,
  },
  pagerDotPillDone: {
    borderColor: THEME.success,
    backgroundColor: THEME.successMuted,
  },
  pagerDotPillActive: {
    backgroundColor: THEME.accent,
    borderColor: THEME.accent,
  },
  pagerDotFinish: {
    paddingHorizontal: 9,
  },
  pagerDotText: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  pagerDotTextActive: {
    color: '#FFF',
  },
  pagerSlide: {
    paddingRight: 2,
  },
  pagerEndSlide: {
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
  },
  pagerEndHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  pagerEndTitle: {
    color: THEME.text,
    fontSize: 16,
    fontWeight: '800',
    marginLeft: 8,
  },
  pagerEndSub: {
    color: THEME.textMuted,
    fontSize: 12,
    marginBottom: 6,
  },
  pagerAddExBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    paddingVertical: 12,
  },
  pagerAddExBtnText: {
    color: THEME.text,
    fontSize: 13,
    fontWeight: '700',
  },

  // Stepper & Muscle picker modals
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  stepperBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperInput: {
    width: 64,
    height: 40,
    marginHorizontal: 10,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    color: THEME.text,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  muscleChipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 14,
    marginHorizontal: -4,
  },
  muscleChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    margin: 4,
  },
  muscleChipBtnSelected: {
    backgroundColor: THEME.accent,
    borderColor: THEME.accent,
  },
  muscleChipBtnHasSubs: {
    borderColor: THEME.accent,
    backgroundColor: THEME.accentMuted,
  },
  muscleChipBtnExpanded: {
    borderColor: THEME.accent,
  },
  muscleChipText: {
    color: THEME.text,
    fontSize: 13,
    fontWeight: '700',
  },
  muscleChipTextSelected: {
    color: '#FFF',
  },
  subMusclePanel: {
    marginTop: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: THEME.background,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  subMusclePanelTitle: {
    color: THEME.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  selectedSummaryBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  selectedSummaryLabel: {
    color: THEME.textMuted,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  selectedSummaryText: {
    color: THEME.text,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 3,
  },
  desktopTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingVertical: 11,
    backgroundColor: THEME.surface,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  desktopTopLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  topSplitBadge: {
    marginLeft: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  topSplitBadgeText: {
    color: THEME.text,
    fontSize: 12,
    fontWeight: '700',
  },
  desktopTopTabs: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.background,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 11,
    padding: 3,
  },
  desktopTopTabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  desktopTopTabBtnActive: {
    backgroundColor: THEME.accent,
  },
  desktopTopTabText: {
    color: THEME.textMuted,
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 6,
  },
  desktopTopTabTextActive: {
    color: '#FFFFFF',
  },
  desktopTopRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  topLivePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: withAlpha(THEME.accent, 0.35),
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  topLiveClockText: {
    color: THEME.text,
    fontSize: 13,
    fontWeight: '800',
    ...TABULAR_NUMS,
  },
  topLiveWord: {
    color: THEME.accent,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.6,
    marginLeft: 6,
  },
  topSwitchBtn: {
    marginLeft: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  topSwitchBtnText: {
    color: THEME.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  topKatSnackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: THEME.accentMuted,
    borderWidth: 1,
    borderColor: withAlpha(THEME.accent, 0.35),
  },
  topKatSnackText: {
    color: THEME.accent,
    fontSize: 11,
    fontWeight: '800',
    marginLeft: 6,
  },
  mobileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: THEME.surface,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  mobileHeaderKatGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 92,
  },
  mobileAvatarRing: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1.5,
    borderColor: THEME.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileHeaderKatName: {
    color: THEME.text,
    fontFamily: FONT_DISPLAY,
    fontSize: 13,
    fontWeight: '800',
    maxWidth: 74,
  },
  mobileHeaderLvText: {
    color: THEME.accent,
    fontSize: 10,
    fontWeight: '800',
    ...TABULAR_NUMS,
  },
  mobileHeaderMultText: {
    color: THEME.textMuted,
    fontSize: 10,
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
  mobileHeaderCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  mobileHeaderTitle: {
    color: THEME.text,
    fontFamily: FONT_DISPLAY,
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  mobileSessionBadge: {
    marginTop: 2,
    paddingHorizontal: 8,
    paddingVertical: 1.5,
    borderRadius: 999,
    backgroundColor: THEME.accentMuted,
    borderWidth: 1,
    borderColor: withAlpha(THEME.accent, 0.35),
  },
  mobileSessionBadgeText: {
    color: THEME.accent,
    fontSize: 10,
    fontWeight: '800',
  },
  mobileHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  mobileLiveTimerGroup: {
    alignItems: 'flex-end',
  },
  mobileClockBox: {
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  mobileClockText: {
    color: THEME.text,
    fontSize: 13,
    fontWeight: '800',
    ...TABULAR_NUMS,
  },
  mobileLiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.accentMuted,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
    marginTop: -6,
    borderWidth: 1,
    borderColor: THEME.background,
  },
  mobileLiveDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: THEME.accent,
    marginRight: 4,
  },
  mobileLiveText: {
    color: THEME.accent,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  todayTopTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  mobileClearChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  mobileClearChipText: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  activeSessionCard: {
    backgroundColor: THEME.surface,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 16,
  },
  startSessionHeroBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.accent,
    borderRadius: 14,
    paddingVertical: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: withAlpha('#FFFFFF', 0.14),
  },
  startSessionHeroText: {
    color: '#FFFFFF',
    fontFamily: FONT_DISPLAY,
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  exHeaderBlock: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  exMuscleTagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 6,
  },
  exMuscleTagPill: {
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    marginRight: 6,
    marginBottom: 4,
  },
  exMuscleTagText: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  inlineRestWrap: {
    marginTop: 12,
    marginBottom: 6,
    padding: 10,
    borderRadius: 12,
    backgroundColor: THEME.background,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  inlineRestTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  inlineRestLabel: {
    color: THEME.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
    marginRight: 8,
  },
  inlineRestControls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  inlineRestStepBtn: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 7,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  inlineRestStepText: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
  inlineRestClock: {
    color: THEME.accent,
    fontSize: 14,
    fontWeight: '800',
    marginHorizontal: 8,
    ...TABULAR_NUMS,
  },
  inlineRestSkipBtn: {
    marginLeft: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
    backgroundColor: withAlpha('#EF4444', 0.14),
  },
  inlineRestSkipText: {
    color: '#F87171',
    fontSize: 11,
    fontWeight: '700',
  },
  inlineRestStartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  inlineRestStartText: {
    color: THEME.text,
    fontSize: 11,
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
  inlineRestTrack: {
    height: 3,
    borderRadius: 2,
    backgroundColor: THEME.surfaceLight,
    overflow: 'hidden',
    marginTop: 8,
  },
  inlineRestFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: THEME.accent,
  },
  desktopTableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingTop: 10,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
    marginBottom: 6,
  },
  desktopSetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'transparent',
    marginBottom: 6,
  },
  mobileSetCard: {
    backgroundColor: THEME.background,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 13,
    padding: 8,
    marginBottom: 8,
  },
  setRowCompleted: {
    backgroundColor: withAlpha(THEME.success, 0.12),
    borderColor: withAlpha(THEME.success, 0.28),
  },
  setNumBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setNumBadgeWarmup: {
    backgroundColor: withAlpha('#F59E0B', 0.12),
    borderColor: withAlpha('#F59E0B', 0.4),
  },
  setNumBadgeDone: {
    backgroundColor: withAlpha(THEME.success, 0.18),
    borderColor: THEME.success,
  },
  setNumText: {
    color: THEME.text,
    fontSize: 13,
    fontWeight: '800',
    ...TABULAR_NUMS,
  },
  typePill: {
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
  },
  typePillWarmup: {
    backgroundColor: withAlpha('#F59E0B', 0.14),
    borderColor: withAlpha('#F59E0B', 0.4),
  },
  typePillText: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  typePillTextWarmup: {
    color: '#F59E0B',
  },
  desktopPrevColText: {
    color: THEME.textMuted,
    fontSize: 12,
    fontWeight: '600',
    ...TABULAR_NUMS,
  },
  mobileSetBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: THEME.accentMuted,
    borderWidth: 1,
    borderColor: withAlpha(THEME.accent, 0.35),
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileSetBadgeWarmup: {
    backgroundColor: withAlpha('#F59E0B', 0.14),
    borderColor: withAlpha('#F59E0B', 0.45),
  },
  mobileSetBadgeDone: {
    backgroundColor: withAlpha(THEME.success, 0.18),
    borderColor: THEME.success,
  },
  mobileSetBadgeText: {
    color: THEME.accent,
    fontSize: 14,
    fontWeight: '800',
    ...TABULAR_NUMS,
  },
  doneCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneCircleBtnActive: {
    backgroundColor: THEME.success,
    borderColor: THEME.success,
  },
  prTinyBadge: {
    marginTop: 2,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: THEME.accent,
  },
  mobileSetSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 5,
    paddingLeft: 48,
    paddingRight: 2,
  },
  warmupSubTag: {
    color: THEME.warning,
    fontSize: 10,
    fontWeight: '700',
  },
  addSetFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 12,
  },
  dashedAddSetBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 11,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: THEME.borderStrong,
    backgroundColor: THEME.background,
  },
  dashedAddSetText: {
    color: THEME.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  removeLastSetBtn: {
    width: 42,
    height: 42,
    marginLeft: 8,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pagerIndexPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 7,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  pagerFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
  },
  pagerFooterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  pagerFooterBtnText: {
    color: THEME.text,
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 6,
  },
  pagerFooterNextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '62%',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: THEME.accentMuted,
    borderWidth: 1,
    borderColor: withAlpha(THEME.accent, 0.35),
  },
  pagerFooterNextText: {
    color: THEME.accent,
    fontSize: 12,
    fontWeight: '800',
    marginRight: 6,
  },
  logInputCompletedTint: {
    borderColor: withAlpha(THEME.success, 0.4),
    backgroundColor: withAlpha(THEME.success, 0.08),
    color: THEME.success,
  },
  uniTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  uniTogglePillActive: {
    backgroundColor: THEME.accentMuted,
    borderColor: withAlpha(THEME.accent, 0.5),
  },
  uniToggleText: {
    fontSize: 11,
    fontWeight: '800',
    color: THEME.textMuted,
    letterSpacing: 0.4,
  },
  uniToggleTextActive: {
    color: THEME.accent,
  },
  switchExBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  switchExBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.accent,
  },
  topUpdatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
  },
  topUpdatePillText: {
    fontSize: 11,
    fontWeight: '800',
    color: THEME.text,
    marginLeft: 4,
    ...TABULAR_NUMS,
  },
  tabRequestBadge: {
    position: 'absolute',
    top: -4,
    left: -6,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: THEME.background,
  },
  tabRequestBadgeText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '900',
    ...TABULAR_NUMS,
  },
  friendReqTopBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 14,
    marginTop: 8,
    marginBottom: 2,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 107, 44, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 44, 0.42)',
  },
  friendReqTopBannerIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: THEME.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },
  friendReqTopBannerText: {
    flex: 1,
    color: THEME.text,
    fontSize: 13,
    fontWeight: '800',
  },
  friendReqTopBannerAction: {
    color: THEME.accent,
    fontSize: 12,
    fontWeight: '800',
    marginLeft: 8,
  },
  scrollAllHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  scrollExCard: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    marginBottom: 12,
  },
  scrollExCardDone: {
    borderColor: 'rgba(16, 185, 129, 0.42)',
  },
  scrollExCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  scrollExSetCount: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  scrollExSetCountDone: {
    backgroundColor: THEME.successMuted,
    borderColor: 'rgba(16, 185, 129, 0.45)',
  },
  scrollExSetCountText: {
    fontSize: 11,
    fontWeight: '800',
    color: THEME.textMuted,
    ...TABULAR_NUMS,
  },
});

const styles = buildStyles();
