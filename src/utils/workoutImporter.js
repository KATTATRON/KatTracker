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

const parseLocaleNumber = (val) => {
  if (typeof val === 'number') return Number.isNaN(val) ? 0 : val;
  if (val == null || val === '') return 0;
  const cleaned = String(val).trim().replace(/\s+/g, '').replace(',', '.');
  const n = parseFloat(cleaned);
  return Number.isNaN(n) ? 0 : n;
};

const roundKg = (val) => Math.round((Number(val) || 0) * 10) / 10;
const roundLbs = (val) => Math.round((Number(val) || 0) * 10) / 10;

export const convertWeightUnit = (weight, fromUnit = 'kg', targetUnit = 'kg') => {
  const n = parseLocaleNumber(weight);
  if (Number.isNaN(n) || n <= 0) return 0;
  const from = String(fromUnit || 'kg').toLowerCase().startsWith('lb') ? 'lbs' : 'kg';
  const to = String(targetUnit || 'kg').toLowerCase().startsWith('lb') ? 'lbs' : 'kg';
  if (from === to) return roundKg(n);
  if (from === 'lbs' && to === 'kg') return roundKg(n * LBS_TO_KG);
  return roundLbs(n / LBS_TO_KG);
};

// Maps common Hevy, Liftoff, and German/English gym names onto KatTracker's built-in dictionary names
const CANONICAL_EXERCISE_ALIASES = {
  // --- CHEST ---
  benchpressbarbell: ['Flat Bench Press (Barbell)', 'Bench Press'],
  barbellbenchpress: ['Flat Bench Press (Barbell)', 'Bench Press'],
  flatbarbellbenchpress: ['Flat Bench Press (Barbell)'],
  flatbenchpressbarbell: ['Flat Bench Press (Barbell)'],
  bankdrucken: ['Flat Bench Press (Barbell)'],
  flachbankdrucken: ['Flat Bench Press (Barbell)'],
  flachbankdruckenlanghantel: ['Flat Bench Press (Barbell)'],
  benchpressdumbbell: ['Dumbbell Bench Press', 'Chest Press'],
  dumbbellbenchpress: ['Dumbbell Bench Press', 'Chest Press'],
  kurzhantelbankdrucken: ['Dumbbell Bench Press', 'Chest Press'],
  benchpresssmithmachine: ['Smith Machine Bench Press', 'Flat Bench Press (Barbell)'],
  inclinebenchpressbarbell: ['Incline Barbell Press', 'Incline Press'],
  inclinebarbellbenchpress: ['Incline Barbell Press', 'Incline Press'],
  schragbankdrucken: ['Incline Barbell Press', 'Incline Press'],
  schragbankdruckenlanghantel: ['Incline Barbell Press'],
  inclinebenchpressdumbbell: ['Incline Dumbbell Press'],
  inclinedumbbellbenchpress: ['Incline Dumbbell Press'],
  kurzhantelschragbankdrucken: ['Incline Dumbbell Press'],
  inclinebenchpresssmithmachine: ['Smith Machine Incline Press', 'Incline Smith'],
  inclinechestpressmachine: ['Incline Press', 'Machine Chest Press'],
  declinebenchpressbarbell: ['Decline Barbell Press'],
  declinebenchpressdumbbell: ['Decline Dumbbell Press'],
  closegripbenchpressbarbell: ['Close Grip Bench'],
  closegripbenchpress: ['Close Grip Bench'],
  floorpressbarbell: ['Floor Press (Barbell)'],
  chestflydumbbell: ['Dumbbell Chest Flys'],
  dumbbellfly: ['Dumbbell Chest Flys'],
  inclinechestflydumbbell: ['Incline Dumbbell Flys'],
  chestflycable: ['Cable Crossover Flys'],
  cablefly: ['Cable Crossover Flys'],
  cablecrossover: ['Cable Crossover Flys'],
  butterflypecdeck: ['Pec Deck Flys'],
  butterfly: ['Pec Deck Flys'],
  pecdeck: ['Pec Deck Flys'],
  chestpressmachine: ['Machine Chest Press', 'Chest Press (Machine)'],
  machinechestpress: ['Machine Chest Press', 'Chest Press (Machine)'],
  isolateralchestpress: ['Iso-Lateral Chest Press', 'Machine Chest Press'],
  chestdip: ['Dips (Chest Focus)'],
  chestdipweighted: ['Dips (Chest Focus)'],
  tricepsdip: ['Dips (Triceps Focus)'],
  tricepsdipweighted: ['Dips (Triceps Focus)'],
  assisteddip: ['Assisted Dips'],
  pushup: ['Push-ups (Standard / Deficit)'],
  liegestutze: ['Push-ups (Standard / Deficit)'],

  // --- LEGS ---
  squatbarbell: ['Back Squat (Barbell)', 'Squat'],
  barbellsquat: ['Back Squat (Barbell)', 'Squat'],
  backsquat: ['Back Squat (Barbell)', 'Squat'],
  kniebeuge: ['Back Squat (Barbell)', 'Squat'],
  kniebeugen: ['Back Squat (Barbell)', 'Squat'],
  squatsmithmachine: ['Smith Machine Squat'],
  hacksquatmachine: ['Hack Squat'],
  hacksquat: ['Hack Squat'],
  pendulumsquat: ['Pendulum Squat'],
  beltsquat: ['Belt Squat'],
  frontsquatbarbell: ['Front Squat'],
  frontsquat: ['Front Squat'],
  gobletsquatkettlebell: ['Goblet Squat'],
  gobletsquatdumbbell: ['Goblet Squat'],
  legpressmachine: ['Leg Press'],
  legpresshorizontalmachine: ['Leg Press'],
  beinpresse: ['Leg Press'],
  singlelegpressmachine: ['Single Leg Press'],
  singlelegpress: ['Single Leg Press'],
  einbeinigebeinpresse: ['Single Leg Press'],
  romaniandeadliftbarbell: ['Romanian Deadlift (Barbell / Dumbbell)'],
  romaniandeadliftdumbbell: ['Romanian Deadlift (Barbell / Dumbbell)'],
  stifflegdeadliftbarbell: ['Stiff-Leg Deadlift', 'Romanian Deadlift (Barbell / Dumbbell)'],
  goodmorningbarbell: ['Good Morning (Barbell)'],
  legextensionmachine: ['Leg Extensions (Machine)'],
  legextension: ['Leg Extensions (Machine)'],
  beinstrecker: ['Leg Extensions (Machine)'],
  singlelegextensionmachine: ['Single Leg Extension'],
  singlelegextension: ['Single Leg Extension'],
  seatedlegcurlmachine: ['Seated Leg Curl'],
  seatedlegcurl: ['Seated Leg Curl'],
  lyinglegcurlmachine: ['Lying Leg Curl'],
  lyinglegcurl: ['Lying Leg Curl'],
  beinbeuger: ['Seated Leg Curl', 'Leg Curl'],
  singlelegcurlmachine: ['Single Leg Curl'],
  singlelegcurl: ['Single Leg Curl'],
  standingcalfraisebarbell: ['Standing Calf Raises'],
  standingcalfraisemachine: ['Standing Calf Raises'],
  standingcalfraise: ['Standing Calf Raises'],
  seatedcalfraise: ['Seated Calf Raise'],
  calfraisemachine: ['Standing Calf Raises', 'Calf Raises'],
  calfpressonlegpress: ['Standing Calf Raises', 'Calf Raises'],
  wadenheben: ['Standing Calf Raises', 'Calf Raises'],
  hipthrustbarbell: ['Hip Thrusts (Barbell)'],
  hipthrustmachine: ['Hip Thrusts (Barbell)'],
  hipabductionmachine: ['Hip Abduction (Machine)'],
  hipadductionmachine: ['Hip Adduction (Machine)'],
  glutekickbackcable: ['Glute Kickback (Cable)'],
  bulgariansplitsquat: ['Bulgarian Split Squats'],
  bulgariansplitsquatdumbbell: ['Bulgarian Split Squats'],
  walkinglungedumbbell: ['Walking Lunges'],
  lungedumbbell: ['Walking Lunges'],
  stepupdumbbell: ['Step-ups'],

  // --- BACK ---
  deadliftbarbell: ['Conventional Deadlift'],
  barbelldeadlift: ['Conventional Deadlift'],
  deadlift: ['Conventional Deadlift'],
  kreuzheben: ['Conventional Deadlift'],
  sumodeadliftbarbell: ['Sumo Deadlift'],
  trapbardeadlift: ['Trap Bar Deadlift'],
  latpulldowncable: ['Lat Pulldown (Wide Grip)'],
  latpulldownwidegripcable: ['Lat Pulldown (Wide Grip)'],
  latpulldownclosegripcable: ['Lat Pulldown (Close Grip)'],
  latpulldownunderhandcable: ['Lat Pulldown (Underhand)'],
  latzug: ['Lat Pulldown (Wide Grip)'],
  singleleglatpulldown: ['Single Arm Lat Pulldown'],
  singlearmlatpulldown: ['Single Arm Lat Pulldown'],
  einarmigeslatziehen: ['Single Arm Lat Pulldown'],
  bentoverrowbarbell: ['Barbell Rows'],
  barbellrow: ['Barbell Rows'],
  pendlayrowbarbell: ['Pendlay Row'],
  chestsupportedrowmachine: ['Chest Supported Row'],
  chestsupportedinclinero: ['Chest Supported Row'],
  isolateralrowmachine: ['Iso-Lateral Row'],
  bentoveronedumbbellrow: ['One-Arm Dumbbell Rows'],
  bentoverrowdumbbell: ['One-Arm Dumbbell Rows'],
  dumbbellrow: ['One-Arm Dumbbell Rows'],
  meadowsrowlandmine: ['Meadows Row'],
  seatedcablerowbar: ['Seated Cable Rows (Close Grip)'],
  seatedrowcable: ['Seated Cable Rows (Close Grip)'],
  seatedrowmachine: ['Seated Machine Row Close Grip'],
  rudern: ['Seated Cable Rows (Close Grip)', 'Barbell Rows'],
  kabelrudern: ['Seated Cable Rows (Close Grip)'],
  tbarrow: ['T-Bar Rows'],
  pullup: ['Pull-ups (Bodyweight / Weighted)'],
  pullupweighted: ['Pull-ups (Bodyweight / Weighted)'],
  klimmzuge: ['Pull-ups (Bodyweight / Weighted)'],
  assistedpullup: ['Assisted Pull-ups'],
  chinup: ['Chin-ups (Bodyweight / Weighted)'],
  rackpullbarbell: ['Rack Pulls'],
  straightarmpulldowncable: ['Straight-Arm Cable Pulldowns'],
  pulloverdumbbell: ['Lat Pullovers'],
  pullovercable: ['Cable Pullover'],
  backextensionhyperextension: ['Hyperextensions (Back Extensions)'],
  backextensionweightedhyperextension: ['Back Extension (Weighted)', 'Hyperextensions (Back Extensions)'],

  // --- SHOULDERS ---
  overheadpressbarbell: ['Overhead Press (Barbell)'],
  overheadpresssmithmachine: ['Smith Machine Overhead Press'],
  shoulderpressbarbell: ['Overhead Press (Barbell)', 'Shoulder Press'],
  shoulderpressdumbbell: ['Seated Dumbbell Shoulder Press'],
  seatedshoulderpressdumbbell: ['Seated Dumbbell Shoulder Press'],
  shoulderpressmachine: ['Machine Shoulder Press'],
  schulterdrucken: ['Overhead Press (Barbell)', 'Seated Dumbbell Shoulder Press'],
  lateralraisedumbbell: ['Lateral Raises (Dumbbell)'],
  lateralraise: ['Lateral Raises (Dumbbell)'],
  seitheben: ['Lateral Raises (Dumbbell)'],
  seithebenkurzhantel: ['Lateral Raises (Dumbbell)'],
  lateralraisecable: ['Lateral Raises (Cable)'],
  cablelateralraise: ['Lateral Raises (Cable)'],
  cablesidelateral: ['Lateral Raises (Cable)'],
  sidelateral: ['Lateral Raises (Dumbbell)'],
  singlearmlateralraisecable: ['Single Arm Cable Lateral Raise'],
  singlearmcablelateralraise: ['Single Arm Cable Lateral Raise'],
  seithebenkabel: ['Lateral Raises (Cable)'],
  lateralraisemachine: ['Lateral Raises (Machine)'],
  frontraisedumbbell: ['Front Raises (Dumbbell / Cable)'],
  frontraisecable: ['Cable Front Raise'],
  frontheben: ['Front Raises (Dumbbell / Cable)'],
  reardeltreverseflymachine: ['Rear Delt Flys (Pec Deck)', 'Reverse Flys'],
  reardeltreverseflycable: ['Reverse Cable Flys'],
  reardeltreverseflydumbbell: ['Bent Over Rear Delt Flys'],
  reverseflymachine: ['Reverse Flys'],
  reversebutterfly: ['Reverse Flys'],
  arnoldpressdumbbell: ['Arnold Press'],
  shrugdumbbell: ['Dumbbell Shrugs'],
  shrugbarbell: ['Barbell Shrugs'],
  uprightrowbarbell: ['Upright Rows (Barbell / Cable)'],
  facepullcable: ['Face Pulls (Rope)'],
  facepull: ['Face Pulls (Rope)'],
  pushpressbarbell: ['Push Press'],

  // --- BICEPS ---
  bicepcurlbarbell: ['Barbell Curls'],
  barbellcurl: ['Barbell Curls'],
  bicepcurlezbar: ['EZ Bar Curls'],
  ezbarcurl: ['EZ Bar Curls'],
  bicepcurldumbbell: ['Dumbbell Curls'],
  dumbbellcurl: ['Dumbbell Curls'],
  bizepscurls: ['Dumbbell Curls'],
  bicepcurlcable: ['Cable Curls (Rope / Straight Bar)'],
  cablecurl: ['Cable Curls (Rope / Straight Bar)'],
  hammercurldumbbell: ['Hammer Curls (Dumbbell)', 'Hammer Curls'],
  hammercurl: ['Hammer Curls (Dumbbell)', 'Hammer Curls'],
  hammercurlcable: ['Cable Hammer Curls (Rope)', 'Hammer Curls Cable'],
  preachercurlbarbell: ['Preacher Curls (EZ Bar)', 'Preacher Curls'],
  preachercurlezbar: ['Preacher Curls (EZ Bar)'],
  preachercurldumbbell: ['Preacher Curls (Dumbbell)'],
  preachercurlmachine: ['Preacher Curls (Machine)'],
  concentrationcurldumbbell: ['Concentration Curls'],
  inclinecurldumbbell: ['Incline Dumbbell Curls'],
  spidercurlbarbell: ['Spider Curls'],
  zottmancurldumbbell: ['Zottman Curls'],
  reversecurlezbar: ['Reverse Easybar Curl'],
  bayesiancurlcable: ['Bayesian Curls'],
  singlearmcablecurl: ['Single arm Cable Curls'],

  // --- TRICEPS ---
  tricepsropepushdown: ['Tricep Rope Pushdowns'],
  tricepropepushdown: ['Tricep Rope Pushdowns'],
  triceppushdowncable: ['Cable V-Bar Pushdowns', 'Tricep Rope Pushdowns'],
  tricepspushdown: ['Tricep Rope Pushdowns'],
  trizepsdrucken: ['Tricep Rope Pushdowns'],
  singlearmtricepspushdowncable: ['Single arm Tricep pushdowns'],
  tricepsextensiondumbbell: ['Overhead Tricep Extension (Dumbbell)'],
  overheadtricepsextensiondumbbell: ['Overhead Tricep Extension (Dumbbell)'],
  overheadtricepsextensioncable: ['Overhead Cable Tricep Extension'],
  tricepsextensioncable: ['Overhead Cable Tricep Extension'],
  tricepsextensionezbar: ['EZ Bar Tricep Extension', 'Skull Crushers (EZ Bar)'],
  skullcrusherbarbell: ['Skull Crushers (EZ Bar)'],
  skullcrusherezbar: ['Skull Crushers (EZ Bar)'],
  tricepkickbackdumbbell: ['Tricep Dumbbell Kickbacks'],
  jmpressbarbell: ['JM-Press'],
  benchdip: ['Bench Dips'],

  // --- CORE ---
  plank: ['Plank (Standard / Weighted)'],
  crunch: ['Abdominal Crunches'],
  crunchmachine: ['Abdominal Crunches'],
  cablecrunch: ['Cable Crunch'],
  crunchcable: ['Cable Crunch'],
  declinesitup: ['Decline Sit-ups'],
  hanginglegraise: ['Hanging Leg Raises'],
  hangingkneeraise: ['Hanging Knee Raises'],
  captainschairlegraise: ["Captain's Chair Leg Raise"],
  russiantwist: ['Russian Twists'],
  abwheel: ['Ab Wheel Rollouts'],
  cabletwistwoodchopper: ['Cable Woodchoppers'],
  torsorotationmachine: ['Torso Rotation (Machine)'],
  pallofpresscable: ['Pallof Press'],
  deadbug: ['Dead Bug'],
};

const MONTH_MAP = {
  jan: 0, january: 0, jänner: 0, janner: 0, januar: 0,
  feb: 1, february: 1, februar: 1,
  mar: 2, march: 2, mär: 2, märz: 2, maerz: 2, mrz: 2,
  apr: 3, april: 3,
  may: 4, mai: 4,
  jun: 5, june: 5, juni: 5,
  jul: 6, july: 6, juli: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9, okt: 9, oktober: 9,
  nov: 10, november: 10,
  dec: 11, december: 11, dez: 11, dezember: 11,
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
 * Parses Hevy ("20 Dec 2026, 14:30"), German/European ("20.12.2026 14:30" or "20. Dez 2026, 14:30"),
 * ISO ("2026-12-20T14:30:00Z"), "YYYY-MM-DD HH:MM", "MM/DD/YYYY HH:MM", or epoch timestamps cleanly.
 */
export function parseFlexibleDate(raw) {
  if (raw == null || raw === '') return null;
  if (raw instanceof Date) {
    return Number.isNaN(raw.getTime()) ? null : raw;
  }
  if (typeof raw === 'number' && !Number.isNaN(raw)) {
    const ms = raw < 1e12 ? raw * 1000 : raw;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const s = String(raw).trim();
  if (!s) return null;

  if (/^\d{10,13}$/.test(s)) {
    const num = Number(s);
    const ms = s.length <= 10 ? num * 1000 : num;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // Hevy / European text date: "20 Dec 2026, 14:30" or "20. Dez. 2026 14:30"
  const hevyMatch = s.match(
    /^(\d{1,2})\.?\s+([A-Za-zäöüÄÖÜ]+)\.?\s+(\d{4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*(AM|PM))?)?$/i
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

  // European dotted numeric date: "DD.MM.YYYY" or "DD.MM.YYYY, HH:MM(:SS)"
  const euNumeric = s.match(
    /^(\d{1,2})\.(\d{1,2})\.(\d{2,4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/
  );
  if (euNumeric) {
    const day = parseInt(euNumeric[1], 10);
    const mon = parseInt(euNumeric[2], 10) - 1;
    let year = parseInt(euNumeric[3], 10);
    if (year < 100) year += 2000;
    const hour = euNumeric[4] != null ? parseInt(euNumeric[4], 10) : 12;
    const min = euNumeric[5] != null ? parseInt(euNumeric[5], 10) : 0;
    const sec = euNumeric[6] != null ? parseInt(euNumeric[6], 10) : 0;
    const d = new Date(year, mon, day, hour, min, sec, 0);
    if (!Number.isNaN(d.getTime())) return d;
  }

  // "YYYY-MM-DD" (local noon so negative TZ offsets don't shift day)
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
  if (/^\d+([.,]\d+)?$/.test(s)) return Math.max(0, Math.round(parseLocaleNumber(s)));
  let total = 0;
  const h = s.match(/(\d+(?:[.,]\d+)?)\s*h/);
  const m = s.match(/(\d+(?:[.,]\d+)?)\s*m(?!s)/);
  const sec = s.match(/(\d+(?:[.,]\d+)?)\s*s/);
  if (h) total += parseLocaleNumber(h[1]) * 3600;
  if (m) total += parseLocaleNumber(m[1]) * 60;
  if (sec) total += parseLocaleNumber(sec[1]);
  if (total > 0) return Math.round(total);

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
  if (t === 'w' || t === 'warmup' || t === 'warm-up' || t === 'warm_up' || t === 'warm up' || t === 'aufwärmen') {
    return { warmup: true, setType: 'warmup' };
  }
  if (t === 'f' || t === 'failure' || t === 'fail' || t === 'amrap' || t === 'muskelversagen') {
    return { warmup: false, setType: 'failure' };
  }
  if (t === 'd' || t === 'drop' || t === 'dropset' || t === 'drop_set' || t === 'drop-set' || t === 'reduktionssatz') {
    return { warmup: false, setType: 'dropset' };
  }
  return { warmup: false, setType: 'normal' };
}

export function inferExerciseMuscleCategory(name = '') {
  const n = String(name).toLowerCase();
  if (/incline.*(bench|press|smith|fly)|schrägbank|schragbank/.test(n)) return ['Upper Chest'];
  if (/bench|chest|pec|fly|crossover|push-?up|bankdrück|bankdruck|brust|liegestütz/.test(n)) return ['Middle Chest'];
  if (/lat pulldown|pull-?up|chin-?up|pullover|latzug|latzieh|klimmzug/.test(n)) return ['Lats'];
  if (/row|t-bar|rudern/.test(n)) return ['Lats', 'Rhomboids'];
  if (/deadlift|hyperextension|back extension|rack pull|good morning|kreuzheben|rückenstrecker/.test(n)) return ['Lower Back'];
  if (/lateral raise|side raise|side lateral|seitheben/.test(n)) return ['Side Delt'];
  if (/rear delt|reverse fly|reverse butterfly|face pull/.test(n)) return ['Rear Delt'];
  if (/overhead press|shoulder press|military press|arnold|front raise|push press|schulterdrück|schulterdruck|frontheben/.test(n)) return ['Front Delt'];
  if (/shrug|upright row|nacken/.test(n)) return ['Traps'];
  if (/curl|bizeps|bicep/.test(n)) return ['Biceps'];
  if (/tricep|trizeps|pushdown|pressdown|skull|dip|kickback|jm-?press/.test(n)) return ['Triceps'];
  if (/wrist|forearm|farmer|unterarm/.test(n)) return ['Forearms'];
  if (/leg curl|rdl|romanian|stiff|beinbeuger/.test(n)) return ['Hamstrings'];
  if (/hip thrust|glute|abduction|abduktor|kickback.*cable/.test(n)) return ['Glutes'];
  if (/adduction|adduktor/.test(n)) return ['Adductors'];
  if (/calf|waden/.test(n)) return ['Calves'];
  if (/squat|leg press|leg extension|lunge|step-?up|kniebeuge|beinpresse|beinstrecker/.test(n)) return ['Quads'];
  if (/plank|crunch|sit-?up|leg raise|knee raise|twist|ab wheel|woodchopper|rotation|pallof|dead bug|bauch/.test(n)) return ['Core'];
  return [];
}

// Normalizes equipment tags + plural suffixes so "Cable Lateral Raise" / "Lateral Raises (Cable)" match cleanly
const stripEquipmentAndPlurals = (name = '') => {
  const withoutParens = String(name)
    .toLowerCase()
    .replace(/\((barbell|dumbbell|cable|machine|smith machine|smith|ez bar|kettlebell|band|bodyweight|weighted|plate loaded|rope|assisted)\)/gi, ' ')
    .replace(/\b(barbell|dumbbell|cable|machine|smith|ez[\s-]?bar|kettlebell|band|bodyweight|weighted|plate[\s-]?loaded)\b/gi, ' ');
  const tokens = withoutParens
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => {
      if (t === 'flies' || t === 'flyes' || t === 'flys') return 'fly';
      if (t === 'extentions') return 'extension';
      if (t.endsWith('s') && t.length > 3 && !t.endsWith('ss')) return t.slice(0, -1);
      return t;
    });
  return tokens.join('');
};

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

  // 3. Common Hevy/Liftoff/German -> KatTracker dictionary bridge
  const aliasCandidates = CANONICAL_EXERCISE_ALIASES[norm];
  if (aliasCandidates) {
    for (const candidate of aliasCandidates) {
      const hit = existingExercises.find(
        (ex) => normalizeImportExerciseKey(ex) === normalizeImportExerciseKey(candidate)
      );
      if (hit) return { name: hit, isNew: false };
    }
  }

  // 4. Equipment-stripped & plural-insensitive match when unambiguous (e.g., "Lateral Raise (Dumbbell)" <-> "Lateral Raises (Dumbbell)")
  const cleanStripped = stripEquipmentAndPlurals(clean);
  if (cleanStripped.length >= 6) {
    const strippedMatches = existingExercises.filter(
      (ex) => stripEquipmentAndPlurals(ex) === cleanStripped
    );
    if (strippedMatches.length === 1) {
      return { name: strippedMatches[0], isNew: false };
    }
    if (strippedMatches.length > 1) {
      // Pick the one whose equipment keyword matches best if present
      const eqMatch = strippedMatches.find((m) => {
        const ml = m.toLowerCase();
        return (
          (lower.includes('dumbbell') && ml.includes('dumbbell')) ||
          (lower.includes('barbell') && ml.includes('barbell')) ||
          (lower.includes('cable') && ml.includes('cable')) ||
          (lower.includes('machine') && ml.includes('machine')) ||
          (lower.includes('smith') && ml.includes('smith'))
        );
      });
      if (eqMatch) return { name: eqMatch, isNew: false };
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

function extractNameValue(val) {
  if (!val) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'object') {
    return String(val.name || val.title || val.exerciseName || val.exercise_name || val.label || '').trim();
  }
  return String(val).trim();
}

function detectCsvHeadersSource(headers = []) {
  const normHeaders = new Set(headers.map((h) => String(h || '').trim().toLowerCase()));

  const isHevy =
    normHeaders.has('exercise_title') ||
    (normHeaders.has('title') &&
      normHeaders.has('start_time') &&
      normHeaders.has('set_index') &&
      normHeaders.has('set_type'));
  if (isHevy) return 'hevy';

  const hasWorkoutCol =
    normHeaders.has('workout_name') ||
    normHeaders.has('workout_title') ||
    normHeaders.has('workout') ||
    normHeaders.has('session') ||
    normHeaders.has('session_name') ||
    normHeaders.has('title') ||
    normHeaders.has('routine') ||
    normHeaders.has('training');
  const hasExerciseCol =
    normHeaders.has('exercise') ||
    normHeaders.has('exercise_name') ||
    normHeaders.has('exercise_title') ||
    normHeaders.has('exercisename') ||
    normHeaders.has('lift') ||
    normHeaders.has('movement') ||
    normHeaders.has('übung') ||
    normHeaders.has('ubung');
  const hasDateCol =
    normHeaders.has('date') ||
    normHeaders.has('start_time') ||
    normHeaders.has('started_at') ||
    normHeaders.has('starttime') ||
    normHeaders.has('timestamp') ||
    normHeaders.has('logged_at') ||
    normHeaders.has('created_at') ||
    normHeaders.has('datum');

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
  const kgVal = getRowVal(row, ['weight_kg', 'weightKg', 'kg', 'gewicht_kg']);
  if (kgVal !== undefined) {
    return { rawWeight: parseLocaleNumber(kgVal), unit: 'kg' };
  }
  const lbsVal = getRowVal(row, ['weight_lbs', 'weight_lb', 'weightLbs', 'lbs', 'lb']);
  if (lbsVal !== undefined) {
    return { rawWeight: parseLocaleNumber(lbsVal), unit: 'lbs' };
  }
  const genericWeight = getRowVal(row, ['weight', 'added_weight', 'addedWeight', 'load', 'value', 'gewicht']);
  const explicitUnit = getRowVal(row, ['weight_unit', 'weightUnit', 'unit', 'units']);
  const resolvedUnit = explicitUnit
    ? String(explicitUnit).toLowerCase().includes('lb')
      ? 'lbs'
      : 'kg'
    : fallbackUnit;
  return {
    rawWeight: genericWeight !== undefined ? parseLocaleNumber(genericWeight) : 0,
    unit: resolvedUnit,
  };
}

function extractRir(row) {
  const rirRaw = getRowVal(row, ['rir', 'RIR']);
  if (rirRaw !== undefined) {
    const r = parseLocaleNumber(rirRaw);
    if (!Number.isNaN(r) && r >= 0 && r <= 10) return Math.round(r);
  }
  const rpeRaw = getRowVal(row, ['rpe', 'RPE']);
  if (rpeRaw !== undefined) {
    const rpe = parseLocaleNumber(rpeRaw);
    if (!Number.isNaN(rpe) && rpe >= 5 && rpe <= 10) {
      return Math.max(0, Math.round(10 - rpe));
    }
  }
  return null;
}

function buildDedupSets(existingHistory = {}) {
  const timestampKeys = new Set();
  const titleDateKeys = new Set();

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
    else if (Array.isArray(parsed.entries)) items = parsed.entries;
    else if (parsed.history && typeof parsed.history === 'object') {
      items = Object.entries(parsed.history).flatMap(([dateKey, entry]) => {
        const list = Array.isArray(entry) ? entry : [entry];
        return list.map((w) => ({ ...w, date: w.date || w.start_time || dateKey }));
      });
    }
  }

  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('No workouts found inside this JSON file.');
  }

  const looksNested = items.some(
    (w) => w && (Array.isArray(w.exercises) || Array.isArray(w.movements) || Array.isArray(w.lifts))
  );
  if (looksNested) {
    const workouts = [];
    items.forEach((w) => {
      if (!w) return;
      const rawExList = w.exercises || w.movements || w.lifts;
      if (!Array.isArray(rawExList)) return;

      const startRaw =
        w.start_time ??
        w.startTime ??
        w.startedAt ??
        w.performedAt ??
        w.loggedAt ??
        w.date ??
        w.timestamp ??
        w.createdAt ??
        w.created_at;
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

      const exercises = rawExList.map((ex) => {
        const exName =
          extractNameValue(ex.name) ||
          extractNameValue(ex.exerciseName) ||
          extractNameValue(ex.exercise_name) ||
          extractNameValue(ex.movementName) ||
          extractNameValue(ex.exercise) ||
          extractNameValue(ex.movement) ||
          extractNameValue(ex.title) ||
          extractNameValue(ex.lift);

        const exUnit =
          ex.unit || ex.weightUnit || ex.weight_unit
            ? String(ex.unit || ex.weightUnit || ex.weight_unit).toLowerCase().includes('lb')
              ? 'lbs'
              : 'kg'
            : wUnit;
        const rawSets = Array.isArray(ex.sets) ? ex.sets : [];
        const mappedSets = rawSets.map((st) => {
          const { rawWeight, unit } = extractWeightAndUnit(st, exUnit);
          const repsParsed = parseLocaleNumber(getRowVal(st, ['reps', 'rep', 'repsCount', 'count']));
          const reps = Number.isNaN(repsParsed) ? 0 : Math.round(repsParsed * 100) / 100;
          const setDuration = parseDurationSeconds(getRowVal(st, ['duration_seconds', 'durationSeconds', 'duration', 'time']));
          const distance = parseLocaleNumber(getRowVal(st, ['distance_km', 'distance_miles', 'distance']));
          const { warmup, setType } = mapSetType(
            getRowVal(st, ['set_type', 'setType', 'type']),
            getRowVal(st, ['warmup', 'is_warmup', 'isWarmup'])
          );
          const rir = extractRir(st);
          return {
            rawWeight,
            unit,
            reps,
            setDuration,
            distance,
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

  return groupFlatRowsToWorkouts(items, 'liftoff', rootUnit);
}

function groupFlatRowsToWorkouts(rows, source, fallbackUnit = 'kg') {
  const groups = new Map();

  rows.forEach((row) => {
    if (!row || typeof row !== 'object') return;
    const rawExercise = extractNameValue(
      getRowVal(row, [
        'exercise_title',
        'exercise_name',
        'exerciseName',
        'exerciseTitle',
        'movementName',
        'exercise',
        'lift',
        'movement',
        'übung',
        'ubung',
      ])
    );
    if (!rawExercise) return;

    const startRaw = getRowVal(row, [
      'start_time',
      'startTime',
      'started_at',
      'startedAt',
      'performed_at',
      'performedAt',
      'date',
      'logged_at',
      'loggedAt',
      'timestamp',
      'created_at',
      'datum',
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
        'training',
      ]) || (source === 'hevy' ? 'Hevy Workout' : 'Liftoff Workout')
    ).trim();

    const workoutId = getRowVal(row, ['workout_id', 'workoutId', 'session_id', 'sessionId']);
    const groupKey = workoutId
      ? `id:${workoutId}`
      : `${dateStr}|${Math.floor(startedAt / 60000)}|${rawTitle.toLowerCase()}`;

    if (!groups.has(groupKey)) {
      let durationSeconds = parseDurationSeconds(
        getRowVal(row, ['workout_duration', 'workoutDuration'])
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
    const repsParsed = parseLocaleNumber(getRowVal(row, ['reps', 'rep', 'reps_completed', 'repsCount', 'wiederholungen']));
    const reps = Number.isNaN(repsParsed) ? 0 : Math.round(repsParsed * 100) / 100;
    const setDuration = parseDurationSeconds(getRowVal(row, ['duration_seconds', 'durationSeconds', 'time', 'dauer']));
    const distance = parseLocaleNumber(getRowVal(row, ['distance_km', 'distance_miles', 'distance']));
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
      setDuration,
      distance,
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
      delimitersToGuess: [',', ';', '\t', '|'],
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
  const newCustomMap = new Map();
  const matchedExistingSet = new Set();
  const detectedUnitsSet = new Set();

  const newWorkouts = [];
  const previewWorkouts = [];
  let duplicateCount = 0;
  let totalSets = 0;
  let totalSetsInFile = 0;
  let workingSets = 0;
  let warmupSets = 0;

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
        const rNum = parseLocaleNumber(st.reps);
        let reps = Number.isNaN(rNum) ? 0 : Math.round(rNum * 100) / 100;
        const hasDurationOrDistance = (st.setDuration || 0) > 0 || (st.distance || 0) > 0;
        if (convertedWeight <= 0 && reps <= 0 && !hasDurationOrDistance) return;
        // Preserve timed/distance sets (e.g., Plank 60s) with 1 rep marker so the exercise is kept
        if (convertedWeight <= 0 && reps <= 0 && hasDurationOrDistance) {
          reps = 1;
        }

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
      } else {
        matchedExistingSet.add(normalizeImportExerciseKey(matched.name));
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
    throw new Error('No weighted, rep-logged, or timed sets were found in this file.');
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
    matchedExercisesCount: matchedExistingSet.size,
    newCustomExercises: Array.from(newCustomMap.values()),
    previewWorkouts,
  };
}
