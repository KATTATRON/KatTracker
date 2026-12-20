import Papa from 'papaparse';

const LBS_TO_KG = 0.45359237;

const IMPORT_ROUTINE_COLORS = [
  '#3B82F6',
  '#FF5C00',
  '#10B981',
  '#8B5CF6',
  '#F59E0B',
  '#EF4444',
];

export const normalizeImportExerciseKey = (name = '') =>
  String(name).toLowerCase().replace(/[^a-z0-9]/g, '');

const roundKg = (val) => Math.round((Number(val) || 0) * 10) / 10;

const roundLbs = (val) => Math.round((Number(val) || 0) * 10) / 10;

export const convertWeightUnit = (weight, fromUnit = 'kg', targetUnit = 'kg') => {
  const n = parseFloat(weight);
  if (Number.isNaN(n) || n <= 0) return 0;
  const from = String(fromUnit || 'kg').toLowerCase().startsWith('lb') ? 'lbs' : 'kg';
  const to = String(targetUnit || 'kg').toLowerCase().startsWith('lb') ? 'lbs' : 'kg';
  if (from === to) return roundKg(n);
  if (from === 'lbs' && to === 'kg') return roundKg(n * LBS_TO_KG);
  return roundLbs(n / LBS_TO_KG);
};

// Maps common Hevy / Liftoff exercise names onto KatTracker's built-in dictionary names when present
const CANONICAL_EXERCISE_ALIASES = {
  benchpressbarbell: ['Flat Bench Press (Barbell)', 'Bench Press'],
  barbellbenchpress: ['Flat Bench Press (Barbell)'],
  flatbarbellbenchpress: ['Flat Bench Press (Barbell)'],
  benchpressdumbbell: ['Chest Press', 'Flat Bench Press (Barbell)'],
  inclinebenchpressbarbell: ['Incline Barbell Press', 'Incline Press'],
  inclinebenchpressdumbbell: ['Incline Dumbbell Press'],
  inclinechestpressmachine: ['Incline Press', 'Machine Chest Press'],
  declinebenchpressbarbell: ['Decline Barbell Press'],
  closegripbenchpressbarbell: ['Close Grip Bench'],
  chestflydumbbell: ['Dumbbell Chest Flys'],
  chestflycable: ['Cable Crossover Flys'],
  butterflypecdeck: ['Pec Deck Flys'],
  pecdeck: ['Pec Deck Flys'],
  chestpressmachine: ['Machine Chest Press', 'Chest Press (Machine)'],
  chestdip: ['Dips (Chest Focus)'],
  tricepsdip: ['Dips (Triceps Focus)'],
  pushup: ['Push-ups (Standard / Deficit)'],

  squatbarbell: ['Back Squat (Barbell)', 'Squat'],
  barbellsquat: ['Back Squat (Barbell)', 'Squat'],
  backsquat: ['Back Squat (Barbell)', 'Squat'],
  legpressmachine: ['Leg Press'],
  romaniandeadliftbarbell: ['Romanian Deadlift (Barbell / Dumbbell)'],
  romaniandeadliftdumbbell: ['Romanian Deadlift (Barbell / Dumbbell)'],
  legextensionmachine: ['Leg Extensions (Machine)'],
  seatedlegcurlmachine: ['Seated Leg Curl'],
  lyinglegcurlmachine: ['Lying Leg Curl'],
  standingcalfraisebarbell: ['Standing Calf Raises'],
  standingcalfraisemachine: ['Standing Calf Raises'],
  calfraisemachine: ['Standing Calf Raises', 'Calf Raises'],
  hipthrustbarbell: ['Hip Thrusts (Barbell)'],
  bulgariansplitsquat: ['Bulgarian Split Squats'],
  bulgariansplitsquatdumbbell: ['Bulgarian Split Squats'],
  walkinglungedumbbell: ['Walking Lunges'],

  deadliftbarbell: ['Conventional Deadlift'],
  barbelldeadlift: ['Conventional Deadlift'],
  deadlift: ['Conventional Deadlift'],
  latpulldowncable: ['Lat Pulldown (Wide Grip)'],
  latpulldownwidegripcable: ['Lat Pulldown (Wide Grip)'],
  bentoverrowbarbell: ['Barbell Rows'],
  barbellrow: ['Barbell Rows'],
  bentoveronedumbbellrow: ['One-Arm Dumbbell Rows'],
  bentoverrowdumbbell: ['One-Arm Dumbbell Rows'],
  seatedcablerowbar: ['Seated Cable Rows (Close Grip)'],
  seatedrowcable: ['Seated Cable Rows (Close Grip)'],
  tbarrow: ['T-Bar Rows'],
  pullup: ['Pull-ups (Bodyweight / Weighted)'],
  chinup: ['Chin-ups (Bodyweight / Weighted)'],
  rackpullbarbell: ['Rack Pulls'],
  straightarmpulldowncable: ['Straight-Arm Cable Pulldowns'],
  backextensionhyperextension: ['Hyperextensions (Back Extensions)'],

  overheadpressbarbell: ['Overhead Press (Barbell)'],
  shoulderpressbarbell: ['Overhead Press (Barbell)', 'Shoulder Press'],
  shoulderpressdumbbell: ['Seated Dumbbell Shoulder Press'],
  seatedshoulderpressdumbbell: ['Seated Dumbbell Shoulder Press'],
  lateralraisedumbbell: ['Lateral Raises (Dumbbell)'],
  lateralraisecable: ['Lateral Raises (Cable)'],
  lateralraisemachine: ['Lateral Raises (Machine)'],
  frontraisedumbbell: ['Front Raises (Dumbbell / Cable)'],
  reardeltreverseflymachine: ['Rear Delt Flys (Pec Deck)', 'Reverse Flys'],
  reverseflymachine: ['Reverse Flys'],
  arnoldpressdumbbell: ['Arnold Press'],
  shrugdumbbell: ['Dumbbell Shrugs'],
  uprightrowbarbell: ['Upright Rows (Barbell / Cable)'],
  facepullcable: ['Face Pulls (Rope)'],
  pushpressbarbell: ['Push Press'],

  bicepcurlbarbell: ['Barbell Curls'],
  bicepcurldumbbell: ['Dumbbell Curls'],
  bicepcurlcable: ['Cable Curls (Rope / Straight Bar)'],
  hammercurldumbbell: ['Hammer Curls'],
  hammercurlcable: ['Hammer Curls Cable'],
  preachercurlbarbell: ['Preacher Curls (EZ Bar)', 'Preacher Curls'],
  preachercurlezbar: ['Preacher Curls (EZ Bar)'],
  preachercurlmachine: ['Preacher Curls (Machine)'],
  concentrationcurldumbbell: ['Concentration Curls'],
  inclinecurldumbbell: ['Incline Dumbbell Curls'],
  spidercurlbarbell: ['Spider Curls'],
  zottmancurldumbbell: ['Zottman Curls'],

  tricepsropepushdown: ['Tricep Rope Pushdowns'],
  triceppushdowncable: ['Cable V-Bar Pushdowns', 'Tricep Rope Pushdowns'],
  tricepspushdown: ['Tricep Rope Pushdowns'],
  tricepsextensiondumbbell: ['Overhead Tricep Extension (Dumbbell)'],
  overheadtricepsextensiondumbbell: ['Overhead Tricep Extension (Dumbbell)'],
  skullcrusherbarbell: ['Skull Crushers (EZ Bar)'],
  skullcrusherezbar: ['Skull Crushers (EZ Bar)'],
  tricepkickbackdumbbell: ['Tricep Dumbbell Kickbacks'],

  plank: ['Plank (Standard / Weighted)'],
  crunch: ['Abdominal Crunches'],
  hanginglegraise: ['Hanging Leg Raises'],
  hangingkneeraise: ['Hanging Knee Raises'],
  russiantwist: ['Russian Twists'],
  abwheel: ['Ab Wheel Rollouts'],
  cabletwistwoodchopper: ['Cable Woodchoppers'],
};

const MONTH_MAP = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

export const formatLocalDateStr = (dt) => {
  const d = dt instanceof Date ? dt : new Date(dt);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

/**
 * Parses Hevy ("20 Dec 2026, 14:30"), ISO ("2026-12-20T14:30:00Z"),
 * "YYYY-MM-DD HH:MM", "MM/DD/YYYY HH:MM", or epoch timestamps cleanly.
 */
export function parseFlexibleDate(raw) {
  if (raw == null || raw === '') return null;
  if (raw instanceof Date) {
    return Number.isNaN(raw.getTime()) ? null : raw;
  }
  if (typeof raw === 'number' && !Number.isNaN(raw)) {
    // Handle unix seconds vs ms
    const ms = raw < 1e12 ? raw * 1000 : raw;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const s = String(raw).trim();
  if (!s) return null;

  // Numeric string epoch
  if (/^\d{10,13}$/.test(s)) {
    const num = Number(s);
    const ms = s.length <= 10 ? num * 1000 : num;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // Hevy format: "20 Dec 2026, 14:30" or "20 Dec 2026 14:30"
  const hevyMatch = s.match(
    /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*(AM|PM))?)?$/i
  );
  if (hevyMatch) {
    const day = parseInt(hevyMatch[1], 10);
    const mon = MONTH_MAP[hevyMatch[2].toLowerCase()];
    const year = parseInt(hevyMatch[3], 10);
    let hour = hevyMatch[4] != null ? parseInt(hevyMatch[4], 10) : 12;
    const min = hevyMatch[5] != null ? parseInt(hevyMatch[5], 10) : 0;
    const sec = hevyMatch[6] != null ? parseInt(hevyMatch[6], 10) : 0;
    const ampm = hevyMatch[7] ? hevyMatch[7].toUpperCase() : null;
    if (ampm === 'PM' && hour < 12) hour += 12;
    if (ampm === 'AM' && hour === 12) hour = 0;
    if (mon != null) {
      const d = new Date(year, mon, day, hour, min, sec, 0);
      if (!Number.isNaN(d.getTime())) return d;
    }
  }

  // "YYYY-MM-DD" (avoid UTC midnight shifting back a day in negative timezones)
  const ymdOnly = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (ymdOnly) {
    const d = new Date(
      parseInt(ymdOnly[1], 10),
      parseInt(ymdOnly[2], 10) - 1,
      parseInt(ymdOnly[3], 10),
      12, 0, 0, 0
    );
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // "YYYY-MM-DD HH:MM(:SS)"
  const ymdTime = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})[T\s](\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (ymdTime) {
    const d = new Date(
      parseInt(ymdTime[1], 10),
      parseInt(ymdTime[2], 10) - 1,
      parseInt(ymdTime[3], 10),
      parseInt(ymdTime[4], 10),
      parseInt(ymdTime[5], 10),
      ymdTime[6] ? parseInt(ymdTime[6], 10) : 0,
      0
    );
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // Fallback native Date parser (handles full ISO-8601 with TZ & US slash dates)
  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseDurationSeconds(raw) {
  if (raw == null || raw === '') return 0;
  if (typeof raw === 'number' && !Number.isNaN(raw)) {
    return Math.max(0, Math.round(raw));
  }
  const s = String(raw).trim().toLowerCase();
  if (!s) return 0;
  if (/^\d+(\.\d+)?$/.test(s)) return Math.max(0, Math.round(Number(s)));
  let total = 0;
  const h = s.match(/(\d+(?:\.\d+)?)\s*h/);
  const m = s.match(/(\d+(?:\.\d+)?)\s*m(?!s)/);
  const sec = s.match(/(\d+(?:\.\d+)?)\s*s/);
  if (h) total += parseFloat(h[1]) * 3600;
  if (m) total += parseFloat(m[1]) * 60;
  if (sec) total += parseFloat(sec[1]);
  if (total > 0) return Math.round(total);

  // "HH:MM:SS" or "MM:SS"
  const parts = s.split(':').map(Number);
  if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2 && parts.every((n) => !Number.isNaN(n))) {
    return parts[0] * 60 + parts[1];
  }
  return 0;
}

export function mapSetType(rawType, isWarmupFlag = false) {
  if (isWarmupFlag === true || String(isWarmupFlag).toLowerCase() === 'true' || isWarmupFlag === 1) {
    return { warmup: true, setType: 'warmup' };
  }
  const t = String(rawType || '').trim().toLowerCase();
  if (t === 'w' || t === 'warmup' || t === 'warm-up' || t === 'warm_up' || t === 'warm up') {
    return { warmup: true, setType: 'warmup' };
  }
  if (t === 'f' || t === 'failure' || t === 'fail' || t === 'amrap') {
    return { warmup: false, setType: 'failure' };
  }
  if (t === 'd' || t === 'drop' || t === 'dropset' || t === 'drop_set' || t === 'drop-set') {
    return { warmup: false, setType: 'dropset' };
  }
  return { warmup: false, setType: 'normal' };
}

export function inferExerciseMuscleCategory(name = '') {
  const n = String(name).toLowerCase();
  if (/bench|chest|pec|fly|crossover|push-?up/.test(n)) return ['Middle Chest'];
  if (/incline.*(bench|press|smith)/.test(n)) return ['Upper Chest'];
  if (/lat pulldown|pull-?up|chin-?up|pullover/.test(n)) return ['Lats'];
  if (/row|t-bar/.test(n)) return ['Lats', 'Rhomboids'];
  if (/deadlift|hyperextension|back extension|rack pull/.test(n)) return ['Lower Back'];
  if (/lateral raise|side raise/.test(n)) return ['Side Delt'];
  if (/rear delt|reverse fly|face pull/.test(n)) return ['Rear Delt'];
  if (/overhead press|shoulder press|military press|arnold|front raise|push press/.test(n)) return ['Front Delt'];
  if (/shrug|upright row/.test(n)) return ['Traps'];
  if (/curl/.test(n)) return ['Biceps'];
  if (/tricep|pushdown|skull|dip|kickback|jm-?press/.test(n)) return ['Triceps'];
  if (/wrist|forearm|farmer/.test(n)) return ['Forearms'];
  if (/squat|leg press|leg extension|lunge/.test(n)) return ['Quads'];
  if (/leg curl|rdl|romanian|stiff/.test(n)) return ['Hamstrings'];
  if (/hip thrust|glute/.test(n)) return ['Glutes'];
  if (/calf/.test(n)) return ['Calves'];
  if (/plank|crunch|sit-?up|leg raise|knee raise|twist|ab wheel|woodchopper/.test(n)) return ['Core'];
  return [];
}

export function matchExerciseName(rawName, existingExercises = []) {
  const clean = String(rawName || '').trim();
  if (!clean) return { name: '', isNew: false };

  // 1. Exact case-insensitive match
  const lower = clean.toLowerCase();
  const exact = existingExercises.find((ex) => String(ex).trim().toLowerCase() === lower);
  if (exact) return { name: exact, isNew: false };

  // 2. Normalized alphanumeric match
  const norm = normalizeImportExerciseKey(clean);
  const byNorm = existingExercises.find((ex) => normalizeImportExerciseKey(ex) === norm);
  if (byNorm) return { name: byNorm, isNew: false };

  // 3. Common Hevy/Liftoff -> KatTracker dictionary bridge
  const aliasCandidates = CANONICAL_EXERCISE_ALIASES[norm];
  if (aliasCandidates) {
    for (const candidate of aliasCandidates) {
      const hit = existingExercises.find(
        (ex) => normalizeImportExerciseKey(ex) === normalizeImportExerciseKey(candidate)
      );
      if (hit) return { name: hit, isNew: false };
    }
  }

  return { name: clean, isNew: true };
}

function getRowVal(row, candidates) {
  if (!row || typeof row !== 'object') return undefined;
  const keys = Object.keys(row);
  for (const c of candidates) {
    if (row[c] !== undefined && row[c] !== null && row[c] !== '') return row[c];
  }
  const lowerMap = {};
  keys.forEach((k) => {
    lowerMap[k.trim().toLowerCase()] = row[k];
  });
  for (const c of candidates) {
    const val = lowerMap[c.toLowerCase()];
    if (val !== undefined && val !== null && val !== '') return val;
  }
  return undefined;
}

function detectCsvHeadersSource(headers = []) {
  const normHeaders = new Set(headers.map((h) => String(h || '').trim().toLowerCase()));

  // Hevy official CSV headers:
  // title, start_time, end_time, description, exercise_title, superset_id, exercise_notes, set_index, set_type, weight_kg/weight_lbs, reps...
  const isHevy =
    normHeaders.has('exercise_title') ||
    (normHeaders.has('title') &&
      normHeaders.has('start_time') &&
      normHeaders.has('set_index') &&
      normHeaders.has('set_type'));
  if (isHevy) return 'hevy';

  // Liftoff CSV / generic Liftoff export headers
  const hasWorkoutCol =
    normHeaders.has('workout_name') ||
    normHeaders.has('workout_title') ||
    normHeaders.has('workout') ||
    normHeaders.has('session') ||
    normHeaders.has('session_name') ||
    normHeaders.has('title') ||
    normHeaders.has('routine');
  const hasExerciseCol =
    normHeaders.has('exercise') ||
    normHeaders.has('exercise_name') ||
    normHeaders.has('exercise_title') ||
    normHeaders.has('lift') ||
    normHeaders.has('movement');
  const hasDateCol =
    normHeaders.has('date') ||
    normHeaders.has('start_time') ||
    normHeaders.has('started_at') ||
    normHeaders.has('timestamp') ||
    normHeaders.has('logged_at') ||
    normHeaders.has('created_at');

  if (hasExerciseCol && (hasWorkoutCol || hasDateCol)) {
    return 'liftoff';
  }
  return null;
}

function pickRoutineColor(title = '') {
  let hash = 0;
  for (let i = 0; i < title.length; i += 1) {
    hash = (hash * 31 + title.charCodeAt(i)) >>> 0;
  }
  return IMPORT_ROUTINE_COLORS[hash % IMPORT_ROUTINE_COLORS.length];
}

function extractWeightAndUnit(row, fallbackUnit = 'kg') {
  const kgVal = getRowVal(row, ['weight_kg', 'weightKg', 'kg']);
  if (kgVal !== undefined) {
    return { rawWeight: parseFloat(kgVal), unit: 'kg' };
  }
  const lbsVal = getRowVal(row, ['weight_lbs', 'weight_lb', 'weightLbs', 'lbs', 'lb']);
  if (lbsVal !== undefined) {
    return { rawWeight: parseFloat(lbsVal), unit: 'lbs' };
  }
  const genericWeight = getRowVal(row, ['weight', 'load', 'value']);
  const explicitUnit = getRowVal(row, ['weight_unit', 'weightUnit', 'unit', 'units']);
  const resolvedUnit = explicitUnit
    ? String(explicitUnit).toLowerCase().includes('lb')
      ? 'lbs'
      : 'kg'
    : fallbackUnit;
  return {
    rawWeight: genericWeight !== undefined ? parseFloat(genericWeight) : 0,
    unit: resolvedUnit,
  };
}

function extractRir(row) {
  const rirRaw = getRowVal(row, ['rir', 'RIR']);
  if (rirRaw !== undefined) {
    const r = parseFloat(rirRaw);
    if (!Number.isNaN(r) && r >= 0 && r <= 10) return Math.round(r);
  }
  const rpeRaw = getRowVal(row, ['rpe', 'RPE']);
  if (rpeRaw !== undefined) {
    const rpe = parseFloat(rpeRaw);
    if (!Number.isNaN(rpe) && rpe >= 5 && rpe <= 10) {
      return Math.max(0, Math.round(10 - rpe));
    }
  }
  return null;
}

function buildDedupSets(existingHistory = {}) {
  const timestampKeys = new Set(); // `${dateStr}|${Math.floor(ts / 60000)}`
  const titleDateKeys = new Set(); // `${dateStr}|${normalizeKey(routineName)}`

  Object.keys(existingHistory || {}).forEach((dateStr) => {
    const dayEntry = existingHistory[dateStr];
    const sessions = !dayEntry ? [] : Array.isArray(dayEntry) ? dayEntry : [dayEntry];
    sessions.forEach((sess) => {
      if (!sess || sess.type === 'rest' || sess.isRest) return;
      const titleKey = normalizeImportExerciseKey(sess.routineName || 'workout');
      titleDateKeys.add(`${dateStr}|${titleKey}`);
      const ts = sess.startedAt || sess.timestamp;
      if (ts && !Number.isNaN(Number(ts))) {
        const minBucket = Math.floor(Number(ts) / 60000);
        timestampKeys.add(`${dateStr}|${minBucket}`);
        timestampKeys.add(`${dateStr}|${minBucket - 1}`);
        timestampKeys.add(`${dateStr}|${minBucket + 1}`);
      }
    });
  });

  return { timestampKeys, titleDateKeys };
}

function parseLiftoffJsonPayload(rawText) {
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch (e) {
    throw new Error('Invalid JSON file. Please verify the file is valid JSON exported from Liftoff.');
  }

  let items = null;
  let rootUnit = 'kg';

  if (Array.isArray(parsed)) {
    items = parsed;
  } else if (parsed && typeof parsed === 'object') {
    if (parsed.unit || parsed.weightUnit || parsed.weight_unit) {
      const u = String(parsed.unit || parsed.weightUnit || parsed.weight_unit).toLowerCase();
      if (u.includes('lb')) rootUnit = 'lbs';
    }
    if (Array.isArray(parsed.workouts)) items = parsed.workouts;
    else if (Array.isArray(parsed.sessions)) items = parsed.sessions;
    else if (Array.isArray(parsed.data)) items = parsed.data;
    else if (Array.isArray(parsed.logs)) items = parsed.logs;
    else if (parsed.history && typeof parsed.history === 'object') {
      // Handle date-keyed object export
      items = Object.entries(parsed.history).flatMap(([dateKey, entry]) => {
        const list = Array.isArray(entry) ? entry : [entry];
        return list.map((w) => ({ ...w, date: w.date || w.start_time || dateKey }));
      });
    }
  }

  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('No workouts found inside this JSON file.');
  }

  // Case A: Nested Liftoff workout objects ({ title/name, exercises: [{ name, sets: [...] }] })
  const looksNested = items.some((w) => w && Array.isArray(w.exercises));
  if (looksNested) {
    const workouts = [];
    items.forEach((w) => {
      if (!w || !Array.isArray(w.exercises)) return;
      const startRaw =
        w.start_time ?? w.startTime ?? w.startedAt ?? w.date ?? w.timestamp ?? w.createdAt ?? w.created_at;
      const endRaw = w.end_time ?? w.endTime ?? w.endedAt;
      const startDt = parseFlexibleDate(startRaw);
      if (!startDt) return;
      const endDt = parseFlexibleDate(endRaw);
      const dateStr = formatLocalDateStr(startDt);
      const startedAt = startDt.getTime();
      let durationSeconds = parseDurationSeconds(
        w.durationSeconds ?? w.duration_seconds ?? w.duration ?? (w.durationMinutes ? w.durationMinutes * 60 : 0)
      );
      if (!durationSeconds && endDt && endDt.getTime() > startedAt) {
        const diff = Math.round((endDt.getTime() - startedAt) / 1000);
        if (diff <= 86400) durationSeconds = diff;
      }

      const wUnit =
        w.unit || w.weightUnit || w.weight_unit
          ? String(w.unit || w.weightUnit || w.weight_unit).toLowerCase().includes('lb')
            ? 'lbs'
            : 'kg'
          : rootUnit;

      const title = String(
        w.title || w.name || w.workout_name || w.workoutTitle || w.routineName || 'Liftoff Workout'
      ).trim();

      const exercises = w.exercises.map((ex) => {
        const exName = String(ex.name || ex.exercise || ex.exercise_name || ex.title || ex.lift || '').trim();
        const exUnit =
          ex.unit || ex.weightUnit || ex.weight_unit
            ? String(ex.unit || ex.weightUnit || ex.weight_unit).toLowerCase().includes('lb')
              ? 'lbs'
              : 'kg'
            : wUnit;
        const rawSets = Array.isArray(ex.sets) ? ex.sets : [];
        const mappedSets = rawSets.map((st) => {
          const { rawWeight, unit } = extractWeightAndUnit(st, exUnit);
          const reps = parseInt(getRowVal(st, ['reps', 'rep', 'count']) ?? 0, 10) || 0;
          const { warmup, setType } = mapSetType(
            getRowVal(st, ['set_type', 'setType', 'type']),
            getRowVal(st, ['warmup', 'is_warmup', 'isWarmup'])
          );
          const rir = extractRir(st);
          return {
            rawWeight,
            unit,
            reps,
            warmup,
            setType,
            rir,
          };
        });
        return { rawName: exName, sets: mappedSets };
      });

      workouts.push({
        title,
        dateStr,
        startedAt,
        durationSeconds,
        note: String(w.note || w.notes || w.description || '').trim(),
        exercises,
      });
    });

    if (workouts.length === 0) {
      throw new Error('Found workout objects in JSON, but none contained valid workout dates.');
    }
    return workouts;
  }

  // Case B: Flat set rows inside JSON array
  return groupFlatRowsToWorkouts(items, 'liftoff', rootUnit);
}

function groupFlatRowsToWorkouts(rows, source, fallbackUnit = 'kg') {
  const groups = new Map();

  rows.forEach((row) => {
    if (!row || typeof row !== 'object') return;
    const rawExercise = String(
      getRowVal(row, ['exercise_title', 'exercise_name', 'exercise', 'lift', 'movement']) || ''
    ).trim();
    if (!rawExercise) return;

    const startRaw = getRowVal(row, [
      'start_time',
      'startTime',
      'started_at',
      'startedAt',
      'date',
      'logged_at',
      'timestamp',
      'created_at',
    ]);
    const startDt = parseFlexibleDate(startRaw);
    if (!startDt) return;

    const endRaw = getRowVal(row, ['end_time', 'endTime', 'ended_at', 'endedAt']);
    const endDt = parseFlexibleDate(endRaw);
    const dateStr = formatLocalDateStr(startDt);
    const startedAt = startDt.getTime();

    const rawTitle = String(
      getRowVal(row, [
        'title',
        'workout_name',
        'workout_title',
        'workoutName',
        'workoutTitle',
        'workout',
        'session_name',
        'session',
        'routine',
      ]) || (source === 'hevy' ? 'Hevy Workout' : 'Liftoff Workout')
    ).trim();

    const workoutId = getRowVal(row, ['workout_id', 'workoutId', 'session_id', 'sessionId']);
    const groupKey = workoutId
      ? `id:${workoutId}`
      : `${dateStr}|${Math.floor(startedAt / 60000)}|${rawTitle.toLowerCase()}`;

    if (!groups.has(groupKey)) {
      let durationSeconds = parseDurationSeconds(
        getRowVal(row, ['duration_seconds', 'durationSeconds', 'workout_duration', 'duration'])
      );
      if (!durationSeconds && endDt && endDt.getTime() > startedAt) {
        const diff = Math.round((endDt.getTime() - startedAt) / 1000);
        if (diff <= 86400) durationSeconds = diff;
      }
      groups.set(groupKey, {
        title: rawTitle,
        dateStr,
        startedAt,
        durationSeconds,
        note: String(getRowVal(row, ['description', 'workout_notes', 'notes', 'note']) || '').trim(),
        exerciseOrder: [],
        exerciseMap: new Map(),
      });
    }

    const group = groups.get(groupKey);
    if (!group.exerciseMap.has(rawExercise)) {
      group.exerciseMap.set(rawExercise, []);
      group.exerciseOrder.push(rawExercise);
    }

    const { rawWeight, unit } = extractWeightAndUnit(row, fallbackUnit);
    const reps = parseInt(getRowVal(row, ['reps', 'rep', 'reps_completed']) ?? 0, 10) || 0;
    const { warmup, setType } = mapSetType(
      getRowVal(row, ['set_type', 'setType', 'type']),
      getRowVal(row, ['warmup', 'is_warmup', 'isWarmup'])
    );
    const rir = extractRir(row);
    const setOrderRaw = getRowVal(row, ['set_index', 'setIndex', 'set_number', 'set']);
    const setOrder = setOrderRaw != null ? parseInt(setOrderRaw, 10) : group.exerciseMap.get(rawExercise).length;

    group.exerciseMap.get(rawExercise).push({
      rawWeight,
      unit,
      reps,
      warmup,
      setType,
      rir,
      setOrder: Number.isNaN(setOrder) ? 0 : setOrder,
    });
  });

  const workouts = [];
  groups.forEach((g) => {
    const exercises = g.exerciseOrder.map((exName) => {
      const sets = g.exerciseMap
        .get(exName)
        .slice()
        .sort((a, b) => a.setOrder - b.setOrder);
      return { rawName: exName, sets };
    });
    workouts.push({
      title: g.title,
      dateStr: g.dateStr,
      startedAt: g.startedAt,
      durationSeconds: g.durationSeconds,
      note: g.note,
      exercises,
    });
  });

  return workouts;
}

/**
 * Main client-side parser & converter for Hevy (.csv) and Liftoff (.csv / .json).
 *
 * Returns a preview payload ready for confirmation + application to KatTracker state:
 * {
 *   source: 'hevy' | 'liftoff',
 *   sourceLabel: string,
 *   fileType: 'csv' | 'json',
 *   detectedUnits: string[],
 *   targetUnit: 'kg',
 *   totalWorkoutsInFile: number,
 *   newWorkouts: Array<{ dateStr, session }>,
 *   duplicateCount: number,
 *   totalSets: number,
 *   workingSets: number,
 *   warmupSets: number,
 *   newCustomExercises: Array<{ name: string, inferredCategories: string[] }>,
 *   previewWorkouts: Array<{ title, dateStr, durationSeconds, exerciseCount, setCount }>
 * }
 */
export function parseWorkoutImport({
  fileName = '',
  content = '',
  existingHistory = {},
  existingExercises = [],
  targetUnit = 'kg',
}) {
  const raw = String(content || '').replace(/^\uFEFF/, '').trim();
  if (!raw) {
    throw new Error('The selected file is empty.');
  }

  const ext = String(fileName).split('.').pop()?.toLowerCase() || '';
  const looksLikeJson = ext === 'json' || raw.startsWith('[') || raw.startsWith('{');

  let source = null;
  let fileType = looksLikeJson ? 'json' : 'csv';
  let rawWorkouts = [];

  if (looksLikeJson) {
    source = 'liftoff';
    rawWorkouts = parseLiftoffJsonPayload(raw);
  } else {
    const parsed = Papa.parse(raw, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (h) => String(h || '').trim(),
    });

    if (parsed.errors && parsed.errors.length > 0 && (!parsed.data || parsed.data.length === 0)) {
      throw new Error(`Could not parse CSV: ${parsed.errors[0].message}`);
    }

    const headers = parsed.meta?.fields || [];
    const rows = Array.isArray(parsed.data) ? parsed.data : [];
    if (rows.length === 0 || headers.length === 0) {
      throw new Error('No workout rows found in this CSV file.');
    }

    source = detectCsvHeadersSource(headers);
    if (!source) {
      throw new Error(
        'Unrecognized CSV columns. Please upload an unmodified Hevy (.csv) or Liftoff (.csv / .json) export.'
      );
    }

    rawWorkouts = groupFlatRowsToWorkouts(rows, source, 'kg');
  }

  if (!rawWorkouts || rawWorkouts.length === 0) {
    throw new Error(
      'No valid workouts with recognizable dates and exercises were found. If you opened this CSV in Excel or Google Sheets, re-export directly from the app.'
    );
  }

  const { timestampKeys, titleDateKeys } = buildDedupSets(existingHistory);
  const seenInImportTimestamps = new Set();
  const seenInImportTitleDates = new Set();

  const poolCopy = [...existingExercises];
  const newCustomMap = new Map(); // normalizedKey -> { name, inferredCategories }
  const detectedUnitsSet = new Set();

  const newWorkouts = [];
  const previewWorkouts = [];
  let duplicateCount = 0;
  let totalSets = 0;
  let totalSetsInFile = 0;
  let workingSets = 0;
  let warmupSets = 0;

  // Process chronologically
  const sortedRaw = [...rawWorkouts].sort((a, b) => a.startedAt - b.startedAt);

  sortedRaw.forEach((w) => {
    const mappedExercises = [];
    let workoutSetsCount = 0;

    (w.exercises || []).forEach((ex) => {
      if (!ex.rawName) return;
      const convertedSets = [];

      (ex.sets || []).forEach((st) => {
        const wNum = Number.isNaN(st.rawWeight) ? 0 : st.rawWeight;
        if (wNum > 0) detectedUnitsSet.add(st.unit || 'kg');
        const convertedWeight = convertWeightUnit(wNum, st.unit || 'kg', targetUnit);
        const reps = parseInt(st.reps, 10) || 0;
        if (convertedWeight <= 0 && reps <= 0) return;

        const setObj = {
          weight: convertedWeight,
          reps,
          done: true,
          ...(st.warmup ? { warmup: true } : {}),
          ...(st.setType && st.setType !== 'normal' && st.setType !== 'warmup'
            ? { setType: st.setType }
            : {}),
          ...(st.rir != null
            ? { rir: st.rir }
            : st.setType === 'failure'
              ? { rir: 0 }
              : {}),
        };
        convertedSets.push(setObj);
      });

      if (convertedSets.length === 0) return;

      const matched = matchExerciseName(ex.rawName, poolCopy);
      if (matched.isNew) {
        poolCopy.push(matched.name);
        const normKey = normalizeImportExerciseKey(matched.name);
        if (normKey && !newCustomMap.has(normKey)) {
          newCustomMap.set(normKey, {
            name: matched.name,
            inferredCategories: inferExerciseMuscleCategory(matched.name),
          });
        }
      }

      workoutSetsCount += convertedSets.length;
      mappedExercises.push({
        name: matched.name,
        sets: convertedSets,
      });
    });

    if (mappedExercises.length === 0 || workoutSetsCount === 0) return;
    totalSetsInFile += workoutSetsCount;

    const minBucket = Math.floor(w.startedAt / 60000);
    const tsKey = `${w.dateStr}|${minBucket}`;
    const tdKey = `${w.dateStr}|${normalizeImportExerciseKey(w.title || 'workout')}`;

    const isDuplicate =
      timestampKeys.has(tsKey) ||
      titleDateKeys.has(tdKey) ||
      seenInImportTimestamps.has(tsKey) ||
      seenInImportTitleDates.has(tdKey);

    if (isDuplicate) {
      duplicateCount += 1;
      return;
    }

    seenInImportTimestamps.add(tsKey);
    seenInImportTitleDates.add(tdKey);

    mappedExercises.forEach((ex) => {
      ex.sets.forEach((st) => {
        totalSets += 1;
        if (st.warmup) warmupSets += 1;
        else workingSets += 1;
      });
    });

    const session = {
      routineName: w.title || (source === 'hevy' ? 'Hevy Workout' : 'Liftoff Workout'),
      color: pickRoutineColor(w.title || source),
      exercises: mappedExercises,
      timestamp: w.startedAt,
      startedAt: w.startedAt,
      durationSeconds: w.durationSeconds || 0,
      note: w.note || '',
      importedFrom: source,
    };

    newWorkouts.push({ dateStr: w.dateStr, session });
    previewWorkouts.push({
      title: session.routineName,
      dateStr: w.dateStr,
      durationSeconds: session.durationSeconds,
      exerciseCount: mappedExercises.length,
      setCount: workoutSetsCount,
    });
  });

  if (newWorkouts.length === 0 && duplicateCount === 0) {
    throw new Error('No weighted or rep-logged sets were found in this file.');
  }

  const detectedUnits = Array.from(detectedUnitsSet);
  const sourceLabel =
    source === 'hevy'
      ? 'Hevy (CSV)'
      : fileType === 'json'
        ? 'Liftoff (JSON)'
        : 'Liftoff (CSV)';

  return {
    source,
    sourceLabel,
    fileType,
    detectedUnits: detectedUnits.length > 0 ? detectedUnits : ['kg'],
    targetUnit,
    totalWorkoutsInFile: newWorkouts.length + duplicateCount,
    totalSetsInFile,
    newWorkouts,
    duplicateCount,
    totalSets,
    workingSets,
    warmupSets,
    newCustomExercises: Array.from(newCustomMap.values()),
    previewWorkouts,
  };
}
