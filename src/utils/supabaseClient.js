import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

export const DUMMY_EMAIL_DOMAIN = 'kattracker.local';
export const USERNAME_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

// Public (anon) project config baked in as a last-resort fallback so every deployment
// (home-screen PWAs, preview URLs, builds without env vars) can still reach the cloud.
// The anon key is safe to ship: all data access is protected by Row Level Security.
const PUBLIC_FALLBACK_SUPABASE_URL = "https://mbiamooxyyxerqczmqgu.supabase.co";
const PUBLIC_FALLBACK_SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1iaWFtb294eXl4ZXJxY3ptcWd1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc4NTY3OTksImV4cCI6MjExMzQzMjc5OX0.-hotifdM5JG4YxDSJLGLmLFuQ6-dv_BC62UmBQ2kU4A";

const runtimeEnv =
  typeof window !== 'undefined' && window.__KAT_ENV__ ? window.__KAT_ENV__ : {};

const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  runtimeEnv.SUPABASE_URL ||
  PUBLIC_FALLBACK_SUPABASE_URL;

const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  runtimeEnv.SUPABASE_ANON_KEY ||
  PUBLIC_FALLBACK_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

const webStorageAdapter = {
  getItem: (key) => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return Promise.resolve(window.localStorage.getItem(key));
      }
    } catch (e) { /* ignore */ }
    return AsyncStorage.getItem(key);
  },
  setItem: (key, value) => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
        return Promise.resolve();
      }
    } catch (e) { /* ignore */ }
    return AsyncStorage.setItem(key, value);
  },
  removeItem: (key) => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
        return Promise.resolve();
      }
    } catch (e) { /* ignore */ }
    return AsyncStorage.removeItem(key);
  },
};

export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        storage: Platform.OS === 'web' ? webStorageAdapter : AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

export function normalizeUsername(username = '') {
  return String(username || '').trim();
}

export function validateUsernameFormat(username = '') {
  const clean = normalizeUsername(username);
  if (clean.length < 3) {
    return 'Username must be at least 3 characters.';
  }
  if (clean.length > 20) {
    return 'Username must be 20 characters or fewer.';
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(clean)) {
    return 'Use only letters, numbers, dots, underscores, or hyphens.';
  }
  return null;
}

export function usernameToDummyEmail(username = '') {
  const slug = normalizeUsername(username).toLowerCase().replace(/[^a-z0-9._-]/g, '');
  return `${slug}@${DUMMY_EMAIL_DOMAIN}`;
}

export async function checkUsernameAvailable(username) {
  if (!supabase) throw new Error('Cloud sync is not configured.');
  const clean = normalizeUsername(username);
  const { data, error } = await supabase.rpc('is_username_available', { p_username: clean });
  if (error) throw error;
  return !!data;
}

export async function signUpWithUsername({ username, password }) {
  if (!supabase) throw new Error('Cloud sync is not configured.');
  const clean = normalizeUsername(username);
  const errMsg = validateUsernameFormat(clean);
  if (errMsg) throw new Error(errMsg);
  if (!password || password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const available = await checkUsernameAvailable(clean);
  if (!available) {
    throw new Error('That username is already taken.');
  }

  const email = usernameToDummyEmail(clean);
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { username: clean } },
  });
  if (error) {
    if (/already registered/i.test(error.message || '')) {
      throw new Error('That username is already taken.');
    }
    throw error;
  }
  return { user: data.user, session: data.session, username: clean };
}

export async function signInWithUsername({ username, password }) {
  if (!supabase) throw new Error('Cloud sync is not configured.');
  const clean = normalizeUsername(username);
  if (!clean || !password) {
    throw new Error('Enter your username and password.');
  }

  let loginEmail = usernameToDummyEmail(clean);
  try {
    const { data: resolved } = await supabase.rpc('resolve_login_email', { p_username: clean });
    if (resolved && typeof resolved === 'string') {
      loginEmail = resolved;
    }
  } catch (e) {
    // fallback to canonical dummy email
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: loginEmail,
    password,
  });
  if (error) {
    if (/invalid login credentials/i.test(error.message || '')) {
      throw new Error('Incorrect username or password.');
    }
    throw error;
  }
  return { user: data.user, session: data.session, username: clean };
}

export async function signOutCloud() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export function getUsernameChangeCooldown(usernameLastChangedAt) {
  if (!usernameLastChangedAt) return { allowed: true, remainingMs: 0, label: '' };
  const lastMs = new Date(usernameLastChangedAt).getTime();
  if (!Number.isFinite(lastMs)) return { allowed: true, remainingMs: 0, label: '' };
  const elapsed = Date.now() - lastMs;
  if (elapsed >= USERNAME_COOLDOWN_MS) return { allowed: true, remainingMs: 0, label: '' };
  const rem = USERNAME_COOLDOWN_MS - elapsed;
  const days = Math.floor(rem / 86400000);
  const hours = Math.ceil((rem % 86400000) / 3600000);
  const label = days > 0 ? `${days}d ${hours}h` : `${Math.max(1, hours)}h`;
  return { allowed: false, remainingMs: rem, label };
}

export async function changeUsernameInCloud({ userId, newUsername, currentLastChangedAt }) {
  if (!supabase || !userId) throw new Error('Not signed in.');
  const clean = normalizeUsername(newUsername);
  const errMsg = validateUsernameFormat(clean);
  if (errMsg) throw new Error(errMsg);

  const cd = getUsernameChangeCooldown(currentLastChangedAt);
  if (!cd.allowed) {
    throw new Error(`You can change your username again in ${cd.label} (1x per week limit).`);
  }

  const available = await checkUsernameAvailable(clean);
  if (!available) {
    throw new Error('That username is already taken.');
  }

  const nextEmail = usernameToDummyEmail(clean);
  const nowIso = new Date().toISOString();

  // Update Auth dummy email & metadata first; trigger enforces 7-day cooldown on profiles update
  const { error: authErr } = await supabase.auth.updateUser({
    email: nextEmail,
    data: { username: clean },
  });
  if (authErr && !/same email/i.test(authErr.message || '')) {
    throw new Error(authErr.message || 'Could not update account credentials.');
  }

  const { data, error } = await supabase
    .from('profiles')
    .update({
      username: clean,
      username_last_changed_at: nowIso,
      updated_at: nowIso,
    })
    .eq('id', userId)
    .select('*')
    .single();

  if (error) {
    if ((error.message || '').includes('USERNAME_COOLDOWN')) {
      throw new Error('Username can only be changed once every 7 days.');
    }
    throw error;
  }
  return data;
}

export async function changePasswordInCloud(newPassword) {
  if (!supabase) throw new Error('Cloud sync is not configured.');
  if (!newPassword || newPassword.length < 6) {
    throw new Error('New password must be at least 6 characters.');
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw error;
  return true;
}

export async function fetchCloudBundle(userId) {
  if (!supabase || !userId) return null;
  const [profRes, dataRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('user_data').select('state, updated_at').eq('user_id', userId).maybeSingle(),
  ]);
  if (profRes.error) throw profRes.error;
  if (dataRes.error) throw dataRes.error;
  return {
    profileRow: profRes.data || null,
    userDataRow: dataRes.data || null,
  };
}

// Helper: safely strip huge inline photo base64 blobs if cloud payload would become oversized
export function prepareStateForCloud(rawState = {}) {
  const photos = rawState.monthlyPhotos || {};
  const trimmedPhotos = {};
  Object.keys(photos).forEach((monthKey) => {
    const entry = photos[monthKey];
    if (!entry) return;
    const list = Array.isArray(entry.photos) ? entry.photos : [];
    trimmedPhotos[monthKey] = {
      ...entry,
      photos: list.map((p) => {
        const uri = String(p?.uri || '');
        if (uri.length > 220000) {
          return { ...p, uri: '', strippedLargeBlob: true };
        }
        return p;
      }),
    };
  });
  return {
    ...rawState,
    monthlyPhotos: trimmedPhotos,
  };
}

export function buildWorkoutRowsForCloud(userId, historyObj = {}) {
  const rows = [];
  Object.keys(historyObj || {}).forEach((dateStr) => {
    const entry = historyObj[dateStr];
    const sessions = !entry ? [] : Array.isArray(entry) ? entry : [entry];
    sessions.forEach((sess, idx) => {
      if (!sess || sess.type === 'rest' || sess.isRest) return;
      const exList = (sess.exercises || []).filter(
        (ex) => Array.isArray(ex?.sets) && ex.sets.length > 0
      );
      if (exList.length === 0) return;

      let totalSets = 0;
      let totalVolume = 0;
      const cleanExercises = exList.map((ex) => {
        let workingCounter = 0;
        const cleanSets = (ex.sets || []).map((st) => {
          const w = parseFloat(String(st?.weight ?? 0).replace(',', '.')) || 0;
          const r = parseFloat(String(st?.reps ?? 0).replace(',', '.')) || 0;
          const warmup = !!st?.warmup;
          let sideLabel = st?.sideLabel || null;
          if (!warmup) {
            if (!sideLabel && ex.isUnilateral) {
              const pair = Math.floor(workingCounter / 2) + 1;
              sideLabel = `${pair}${workingCounter % 2 === 0 ? 'L' : 'R'}`;
            }
            workingCounter += 1;
            totalSets += 1;
            totalVolume += w * r;
          }
          return {
            weight: w,
            reps: r,
            done: !!st?.done,
            ...(warmup ? { warmup: true } : {}),
            ...(st?.rir != null ? { rir: st.rir } : {}),
            ...(sideLabel ? { sideLabel } : {}),
          };
        });
        return {
          name: ex.name,
          isUnilateral: !!ex.isUnilateral,
          sets: cleanSets,
        };
      });

      const ts = sess.startedAt || sess.timestamp || Date.parse(`${dateStr}T12:00:00Z`) || Date.now();
      const performedIso = new Date(ts).toISOString();
      const sessionKey = `${dateStr}::${idx}::${ts}`;
      rows.push({
        user_id: userId,
        session_key: sessionKey,
        date_str: dateStr,
        performed_at: performedIso,
        duration_seconds: Math.max(0, Math.round(Number(sess.durationSeconds) || 0)),
        title: String(sess.routineName || 'Workout'),
        color: sess.color || '#FF5C00',
        note: sess.note || '',
        exercises: cleanExercises,
        total_sets: totalSets,
        total_volume: Math.round(totalVolume * 10) / 10,
        updated_at: new Date().toISOString(),
      });
    });
  });
  return rows;
}

export async function syncFullStateToCloud({
  userId,
  username,
  fullState,
  profileSummary,
  workoutRows,
  liveStatus,
}) {
  if (!supabase || !userId) return;
  const nowIso = new Date().toISOString();
  const safeState = prepareStateForCloud(fullState);

  const profilePayload = {
    id: userId,
    username: normalizeUsername(username || 'lifter'),
    level: profileSummary?.level || 1,
    xp: profileSummary?.xp || 0,
    streak: profileSummary?.currentStreak || 0,
    total_workouts: profileSummary?.stats?.sessions || 0,
    kat_data: fullState?.cat || {},
    monster_collection: fullState?.monsterState || {},
    strength_ranks: (profileSummary?.ranks || []).slice(0, 60),
    prs_data: fullState?.prs || [],
    is_working_out: !!liveStatus?.isWorkingOut,
    last_workout_at: liveStatus?.lastWorkoutAt || null,
    current_workout_started_at: liveStatus?.currentWorkoutStartedAt || null,
    current_workout_name: liveStatus?.isWorkingOut ? (String(liveStatus?.currentWorkoutName || '').trim() || null) : null,
    updated_at: nowIso,
  };

  const { error: profErr } = await supabase
    .from('profiles')
    .upsert(profilePayload, { onConflict: 'id' });
  if (profErr) throw profErr;

  const { error: dataErr } = await supabase
    .from('user_data')
    .upsert({ user_id: userId, state: safeState, updated_at: nowIso }, { onConflict: 'user_id' });
  if (dataErr) throw dataErr;

  if (Array.isArray(workoutRows)) {
    // Upsert current rows and prune removed sessions cleanly
    if (workoutRows.length > 0) {
      const { error: wUpErr } = await supabase
        .from('workouts')
        .upsert(workoutRows, { onConflict: 'user_id,session_key' });
      if (wUpErr) throw wUpErr;
    }

    const { data: existingKeysData } = await supabase
      .from('workouts')
      .select('id, session_key')
      .eq('user_id', userId);
    if (Array.isArray(existingKeysData)) {
      const keepSet = new Set(workoutRows.map((r) => r.session_key));
      const toDeleteIds = existingKeysData
        .filter((row) => !keepSet.has(row.session_key))
        .map((row) => row.id);
      if (toDeleteIds.length > 0) {
        await supabase.from('workouts').delete().in('id', toDeleteIds);
      }
    }
  }
}

export async function updateLiveWorkoutStatusInCloud({
  userId,
  isWorkingOut,
  workoutName = null,
  startedAtMs = null,
  lastWorkoutAtIso = undefined,
}) {
  if (!supabase || !userId) return;
  const patch = {
    is_working_out: !!isWorkingOut,
    current_workout_started_at: isWorkingOut && startedAtMs ? new Date(startedAtMs).toISOString() : null,
    current_workout_name: isWorkingOut ? (String(workoutName || '').trim() || null) : null,
    updated_at: new Date().toISOString(),
  };
  if (lastWorkoutAtIso !== undefined) {
    patch.last_workout_at = lastWorkoutAtIso;
  }
  const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
  if (error && String(error.message || '').includes('current_workout_name')) {
    const { current_workout_name, ...fallbackPatch } = patch;
    await supabase.from('profiles').update(fallbackPatch).eq('id', userId);
  }
}

// ---------- ZERO-DATA-LOSS LOCAL <-> CLOUD MERGE ----------
function getSessionFingerprint(sess, dateStr) {
  const name = String(sess?.routineName || '').trim().toLowerCase();
  const ts = sess?.startedAt || sess?.timestamp || 0;
  const exNames = (sess?.exercises || []).map((e) => String(e?.name || '').toLowerCase()).join('|');
  return `${dateStr}::${name}::${ts ? Math.floor(ts / 60000) : exNames}`;
}

export function hasSubstantialLocalData(localState = {}) {
  const hasHistory = Object.keys(localState.history || {}).length > 0;
  const hasPrs = (localState.prs || []).length > 0;
  const hasRoutines = (localState.routines || []).length > 0;
  const hasCat = Boolean(
    localState.cat?.name ||
    (localState.cat?.owned || []).length > 1 ||
    localState.cat?.lastFedAt
  );
  const hasMonster = Boolean(
    Object.keys(localState.monsterState?.collection || {}).length > 0 ||
    Object.keys(localState.monsterState?.holoCollection || {}).length > 0 ||
    (localState.monsterState?.rewardPacks || 0) > 0 ||
    localState.monsterState?.cosmoUnlocked
  );
  return hasHistory || hasPrs || hasRoutines || hasCat || hasMonster;
}

export function mergeLocalAndCloudStates(localState = {}, cloudState = null) {
  if (!cloudState || typeof cloudState !== 'object' || Object.keys(cloudState).length === 0) {
    return { merged: localState, sourceKind: 'local_only' };
  }
  if (!hasSubstantialLocalData(localState)) {
    return { merged: cloudState, sourceKind: 'cloud_restored' };
  }

  // Merge histories without duplicating sessions
  const mergedHistory = { ...(cloudState.history || {}) };
  Object.keys(localState.history || {}).forEach((dateStr) => {
    const cloudDay = mergedHistory[dateStr];
    const cloudArr = !cloudDay ? [] : Array.isArray(cloudDay) ? cloudDay : [cloudDay];
    const localDay = localState.history[dateStr];
    const localArr = !localDay ? [] : Array.isArray(localDay) ? localDay : [localDay];

    const seen = new Set(cloudArr.map((s) => getSessionFingerprint(s, dateStr)));
    const combined = [...cloudArr];
    localArr.forEach((s) => {
      const fp = getSessionFingerprint(s, dateStr);
      if (!seen.has(fp)) {
        seen.add(fp);
        combined.push(s);
      }
    });
    if (combined.length > 0) mergedHistory[dateStr] = combined;
  });

  // Merge routines by id/name
  const cloudRoutines = Array.isArray(cloudState.routines) ? cloudState.routines : [];
  const localRoutines = Array.isArray(localState.routines) ? localState.routines : [];
  const routineMap = new Map();
  cloudRoutines.forEach((r) => routineMap.set(r.id || r.name, r));
  localRoutines.forEach((r) => {
    const key = r.id || r.name;
    if (!routineMap.has(key)) routineMap.set(key, r);
  });

  // Merge PRs
  const prMap = new Map();
  [...(cloudState.prs || []), ...(localState.prs || [])].forEach((p) => {
    const k = `${String(p.exercise || '').toLowerCase()}::${p.weight}::${p.date}`;
    if (!prMap.has(k)) prMap.set(k, p);
  });

  // Merge custom exercises & muscles
  const mergedPool = Array.from(
    new Set([...(cloudState.customExercisePool || []), ...(localState.customExercisePool || [])])
  );
  const mergedMuscles = {
    ...(cloudState.customExerciseMuscles || {}),
    ...(localState.customExerciseMuscles || {}),
  };

  // Merge Kat
  const cloudCat = cloudState.cat || {};
  const localCat = localState.cat || {};
  const mergedCatOwned = Array.from(
    new Set([...(cloudCat.owned || []), ...(localCat.owned || [])])
  );
  const mergedCat = {
    ...cloudCat,
    ...localCat,
    name: localCat.name || cloudCat.name || '',
    owned: mergedCatOwned,
    equipped: (localCat.owned || []).length >= (cloudCat.owned || []).length
      ? (localCat.equipped || cloudCat.equipped)
      : (cloudCat.equipped || localCat.equipped),
    lastFedAt: Math.max(Number(cloudCat.lastFedAt) || 0, Number(localCat.lastFedAt) || 0) || null,
  };

  // Merge Monster collection taking max count per card
  const cm = cloudState.monsterState || {};
  const lm = localState.monsterState || {};
  const mergedCollection = { ...(cm.collection || {}) };
  Object.keys(lm.collection || {}).forEach((id) => {
    mergedCollection[id] = Math.max(mergedCollection[id] || 0, lm.collection[id] || 0);
  });
  const mergedHolo = { ...(cm.holoCollection || {}) };
  Object.keys(lm.holoCollection || {}).forEach((id) => {
    mergedHolo[id] = Math.max(mergedHolo[id] || 0, lm.holoCollection[id] || 0);
  });
  const mergedMonster = {
    ...cm,
    ...lm,
    collection: mergedCollection,
    holoCollection: mergedHolo,
    soldCoins: Math.max(Number(cm.soldCoins) || 0, Number(lm.soldCoins) || 0),
    bonusCoins: Math.max(Number(cm.bonusCoins) || 0, Number(lm.bonusCoins) || 0),
    packsSpent: Math.max(Number(cm.packsSpent) || 0, Number(lm.packsSpent) || 0),
    rewardPacks: Math.max(Number(cm.rewardPacks) || 0, Number(lm.rewardPacks) || 0),
    cosmoUnlocked: !!(cm.cosmoUnlocked || lm.cosmoUnlocked),
    adminUnlocked: !!(cm.adminUnlocked || lm.adminUnlocked),
  };

  // Merge PR coin bank
  const cb = cloudState.prCoinBank || {};
  const lb = localState.prCoinBank || {};
  const mergedBank = {
    best: {
      bench: Math.max(cb.best?.bench || 0, lb.best?.bench || 0),
      squat: Math.max(cb.best?.squat || 0, lb.best?.squat || 0),
      deadlift: Math.max(cb.best?.deadlift || 0, lb.best?.deadlift || 0),
    },
    coins: Math.max(cb.coins || 0, lb.coins || 0),
  };

  return {
    sourceKind: 'merged',
    merged: {
      ...cloudState,
      ...localState,
      history: mergedHistory,
      routines: Array.from(routineMap.values()),
      prs: Array.from(prMap.values()),
      customExercisePool: mergedPool,
      customExerciseMuscles: mergedMuscles,
      cat: mergedCat,
      monsterState: mergedMonster,
      prCoinBank: mergedBank,
      sleepLog: { ...(cloudState.sleepLog || {}), ...(localState.sleepLog || {}) },
      weightLog: { ...(cloudState.weightLog || {}), ...(localState.weightLog || {}) },
      proteinLog: { ...(cloudState.proteinLog || {}), ...(localState.proteinLog || {}) },
      supplementLog: { ...(cloudState.supplementLog || {}), ...(localState.supplementLog || {}) },
      workoutViewMode: localState.workoutViewMode || cloudState.workoutViewMode || 'step',
    },
  };
}

// ---------- FRIENDS SYSTEM HELPERS ----------
export async function searchUserByExactUsername(username) {
  if (!supabase) throw new Error('Cloud sync is not configured.');
  const clean = normalizeUsername(username);
  if (!clean) return null;
  const { data, error } = await supabase.rpc('find_user_by_username', { p_username: clean });
  if (error) throw error;
  return Array.isArray(data) && data.length > 0 ? data[0] : null;
}

export async function searchUsersByPrefix(query, limit = 12) {
  if (!supabase) throw new Error('Cloud sync is not configured.');
  const clean = normalizeUsername(query);
  if (!clean) return [];
  const { data, error } = await supabase.rpc('search_users_by_prefix', {
    p_query: clean,
    p_limit: limit,
  });
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

export async function fetchFriendsAndRequests(userId) {
  if (!supabase || !userId) return { friends: [], incoming: [], outgoing: [] };

  const [reqRes, shipsRes] = await Promise.all([
    supabase.rpc('list_pending_friend_requests'),
    supabase
      .from('friendships')
      .select('id, requester_id, addressee_id, status, created_at')
      .eq('status', 'accepted')
      .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`),
  ]);

  if (reqRes.error) throw reqRes.error;
  if (shipsRes.error) throw shipsRes.error;

  const pendingRows = reqRes.data || [];
  const incoming = pendingRows.filter((r) => r.direction === 'incoming');
  const outgoing = pendingRows.filter((r) => r.direction === 'outgoing');

  const acceptedRows = shipsRes.data || [];
  const friendIds = acceptedRows.map((f) =>
    f.requester_id === userId ? f.addressee_id : f.requester_id
  );

  let friends = [];
  if (friendIds.length > 0) {
    const { data: profilesData, error: pErr } = await supabase
      .from('profiles')
      .select('*')
      .in('id', friendIds);
    if (pErr) throw pErr;
    const shipByPeer = new Map();
    acceptedRows.forEach((f) => {
      const peerId = f.requester_id === userId ? f.addressee_id : f.requester_id;
      shipByPeer.set(peerId, f);
    });
    friends = (profilesData || [])
      .map((p) => ({
        ...p,
        friendship_id: shipByPeer.get(p.id)?.id,
      }))
      .sort((a, b) => {
        if (a.is_working_out !== b.is_working_out) return a.is_working_out ? -1 : 1;
        return (b.level || 1) - (a.level || 1);
      });
  }

  return { friends, incoming, outgoing };
}

export async function sendFriendRequestToUser(myUserId, targetUserId) {
  if (!supabase || !myUserId || !targetUserId) throw new Error('Invalid user.');
  if (myUserId === targetUserId) throw new Error("You can't add yourself.");

  const { data: existingRows, error: exErr } = await supabase
    .from('friendships')
    .select('*')
    .or(
      `and(requester_id.eq.${myUserId},addressee_id.eq.${targetUserId}),and(requester_id.eq.${targetUserId},addressee_id.eq.${myUserId})`
    )
    .limit(1);
  if (exErr) throw exErr;

  const existing = Array.isArray(existingRows) && existingRows.length > 0 ? existingRows[0] : null;
  if (existing) {
    if (existing.status === 'accepted') throw new Error('You are already friends!');
    if (existing.status === 'pending') {
      if (existing.addressee_id === myUserId) {
        // They already sent us a request — accept it right away!
        return respondToFriendRequest(existing.id, 'accepted');
      }
      throw new Error('Friend request already pending.');
    }
    if (existing.status === 'declined') {
      const { error: delErr } = await supabase.from('friendships').delete().eq('id', existing.id);
      if (delErr) throw delErr;
    }
  }

  const { data, error } = await supabase
    .from('friendships')
    .insert({ requester_id: myUserId, addressee_id: targetUserId, status: 'pending' })
    .select('*')
    .single();
  if (error) {
    if (error.code === '23505') {
      const { data: retryRows } = await supabase
        .from('friendships')
        .select('status, addressee_id')
        .or(
          `and(requester_id.eq.${myUserId},addressee_id.eq.${targetUserId}),and(requester_id.eq.${targetUserId},addressee_id.eq.${myUserId})`
        )
        .limit(1);
      const retryRow = Array.isArray(retryRows) ? retryRows[0] : null;
      if (retryRow?.status === 'accepted') throw new Error('You are already friends!');
      throw new Error('Friend request already pending.');
    }
    if (error.code === '23503') {
      throw new Error('User not found.');
    }
    if (error.code === '42501' || String(error.message || '').toLowerCase().includes('row-level security')) {
      throw new Error('Could not send friend request due to a permission check. Please try again.');
    }
    throw error;
  }
  return data;
}

export async function unlockAdminModeInCloud(code) {
  if (!supabase) return false;
  try {
    const { data, error } = await supabase.rpc('unlock_admin_mode', { p_code: String(code || '') });
    if (error) return false;
    return !!data;
  } catch {
    return false;
  }
}

export async function respondToFriendRequest(friendshipId, nextStatus) {
  if (!supabase || !friendshipId) return null;
  if (nextStatus === 'declined') {
    const { error } = await supabase.from('friendships').delete().eq('id', friendshipId);
    if (error) throw error;
    return { status: 'declined' };
  }
  const { data, error } = await supabase
    .from('friendships')
    .update({ status: nextStatus, updated_at: new Date().toISOString() })
    .eq('id', friendshipId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function removeFriendshipById(friendshipId) {
  if (!supabase || !friendshipId) return;
  const { error } = await supabase.from('friendships').delete().eq('id', friendshipId);
  if (error) throw error;
}

export async function fetchFriendWorkouts(friendId, limit = 40) {
  if (!supabase || !friendId) return [];
  const { data, error } = await supabase
    .from('workouts')
    .select('*')
    .eq('user_id', friendId)
    .order('performed_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export function formatTimeAgoLabel(isoOrMs) {
  if (!isoOrMs) return 'No recent sessions';
  const ms = typeof isoOrMs === 'number' ? isoOrMs : new Date(isoOrMs).getTime();
  if (!Number.isFinite(ms)) return 'No recent sessions';
  const diff = Math.max(0, Date.now() - ms);
  const mins = Math.floor(diff / 60000);
  if (mins < 5) return 'Trained just now';
  if (mins < 60) return `Trained ${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `Trained ${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `Trained ${days}d ago`;
  const months = Math.floor(days / 30);
  return `Trained ${months}mo ago`;
}
