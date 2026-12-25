import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { CatThumb, CatView, SKINS, defaultCat, sanitizeCat } from '../../Cat';
import {
  MONSTER_CARDS,
  MONSTER_RARITY,
  MonsterBinderModal,
  NON_SECRET_CARDS,
  CARD_BY_ID,
} from '../../Monster';
import { RankShield, getTierMeta, fmtRankKg } from '../../StrengthRanks';
import { formatCommaDecimal, parseDecimal } from '../utils/numberFormat';
import {
  fetchFriendWorkouts,
  formatTimeAgoLabel,
  removeFriendshipById,
  respondToFriendRequest,
  searchUserByExactUsername,
  searchUsersByPrefix,
  sendFriendRequestToUser,
} from '../utils/supabaseClient';

function confirmAction(title, message, onConfirm) {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.confirm === 'function') {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: onConfirm },
  ]);
}

function formatDurationBadge(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  if (s <= 0) return null;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
}

function formatLiveElapsed(startedAtIso, nowMs = Date.now()) {
  if (!startedAtIso) return null;
  const startMs = Date.parse(startedAtIso);
  if (!Number.isFinite(startMs) || startMs <= 0) return null;
  const totalMins = Math.max(0, Math.floor((nowMs - startMs) / 60000));
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function formatLiveWorkoutStatus(friend, nowMs = Date.now()) {
  const name = String(friend?.current_workout_name || '').trim();
  const elapsed = formatLiveElapsed(friend?.current_workout_started_at, nowMs);
  if (name && elapsed) return `Training: ${name} · ${elapsed}`;
  if (name) return `Training: ${name}`;
  if (elapsed) return `Working out now · ${elapsed}`;
  return 'Working out now';
}

export function FriendsTab({
  userId,
  friends = [],
  incomingRequests = [],
  outgoingRequests = [],
  loadingFriends = false,
  onRefreshFriends,
}) {
  const [searchText, setSearchText] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searchMessage, setSearchMessage] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [selectedFriendId, setSelectedFriendId] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const selectedFriend = friends.find((f) => f.id === selectedFriendId) || null;

  useEffect(() => {
    const anyLive = friends.some((f) => !!f?.is_working_out);
    if (!anyLive) return undefined;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(id);
  }, [friends]);

  const runUserSearch = async (rawQuery, isSubmit = false) => {
    const q = String(rawQuery || '').trim();
    if (!q) {
      setSearchResults([]);
      if (!isSubmit) setSearchMessage('');
      return;
    }
    setSearching(true);
    if (isSubmit) setSearchMessage('');
    try {
      let hits = [];
      try {
        hits = await searchUsersByPrefix(q, 15);
      } catch {
        const exact = await searchUserByExactUsername(q);
        hits = exact ? [exact] : [];
      }
      hits.sort((a, b) => String(a?.username || '').localeCompare(String(b?.username || ''), undefined, { sensitivity: 'base' }));
      setSearchResults(hits);
      if (hits.length === 0) {
        setSearchMessage(`No registered users starting with "${q}".`);
      } else {
        setSearchMessage('');
      }
    } catch (e) {
      setSearchMessage(e?.message || 'Search failed.');
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    const q = searchText.trim();
    if (!q) {
      setSearchResults([]);
      return undefined;
    }
    const timer = setTimeout(() => {
      runUserSearch(q, false);
    }, 180);
    return () => clearTimeout(timer);
  }, [searchText]);

  const handleSearch = () => runUserSearch(searchText, true);

  const handleAddFriend = async (targetUser) => {
    if (!targetUser?.id) return;
    if (targetUser.allow_friend_requests === false) {
      setSearchMessage('This user is not accepting friend requests.');
      return;
    }
    setActionBusy(true);
    try {
      await sendFriendRequestToUser(userId, targetUser.id);
      setSearchMessage(`Friend request sent to ${targetUser.username}!`);
      setSearchResults((prev) => prev.filter((u) => u.id !== targetUser.id));
      setSearchText('');
      onRefreshFriends && (await onRefreshFriends());
    } catch (e) {
      setSearchMessage(e?.message || 'Could not send request.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRespond = async (friendshipId, status) => {
    setActionBusy(true);
    try {
      await respondToFriendRequest(friendshipId, status);
      onRefreshFriends && (await onRefreshFriends());
    } catch (e) {
      Alert.alert('Error', e?.message || 'Could not update request.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRemoveFriend = (friend) => {
    if (!friend?.friendship_id) return;
    confirmAction(
      'Remove Friend',
      `Remove ${friend.username} from your friends list?`,
      async () => {
        try {
          await removeFriendshipById(friend.friendship_id);
          setSelectedFriendId(null);
          onRefreshFriends && (await onRefreshFriends());
        } catch (e) {
          Alert.alert('Error', e?.message || 'Could not remove friend.');
        }
      }
    );
  };

  const isAlreadyFriend = (id) => friends.some((f) => f.id === id);
  const getIncomingRequestForPeer = (id) => incomingRequests.find((r) => r.peer_id === id);
  const isOutgoingPending = (id) => outgoingRequests.some((r) => r.peer_id === id);

  return (
    <View>
      {/* Search registered users alphabetically */}
      <View style={st.card}>
        <View style={st.between}>
          <View>
            <Text style={st.cardTitle}>Add Friend</Text>
            <Text style={st.muted}>Type a username for alphabetical suggestions</Text>
          </View>
          <TouchableOpacity onPress={onRefreshFriends} style={st.iconPill} activeOpacity={0.8}>
            <Ionicons name="refresh" size={14} color={THEME.textMuted} />
            <Text style={st.iconPillText}>Refresh</Text>
          </TouchableOpacity>
        </View>

        <View style={st.searchRow}>
          <TextInput
            style={st.searchInput}
            placeholder="Search username (e.g. a...)"
            placeholderTextColor={THEME.textDim}
            value={searchText}
            onChangeText={(t) => {
              setSearchText(t);
              if (searchMessage) setSearchMessage('');
            }}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={handleSearch}
          />
          <TouchableOpacity
            style={st.searchBtn}
            onPress={handleSearch}
            disabled={searching}
            activeOpacity={0.85}
          >
            {searching ? (
              <ActivityIndicator size="small" color="#FFF" />
            ) : (
              <Text style={st.searchBtnText}>Search</Text>
            )}
          </TouchableOpacity>
        </View>

        {searchResults.length > 0 ? (
          <View style={{ marginTop: 10, gap: 6 }}>
            <Text style={[st.muted, { fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.8 }]}>
              Suggested Users (A–Z)
            </Text>
            {searchResults.map((hit) => {
              const incomingReq = getIncomingRequestForPeer(hit.id);
              return (
                <View key={hit.id} style={[st.resultCard, { marginTop: 2 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={st.resultName}>
                      {hit.username} · LV {hit.level || 1}
                    </Text>
                  </View>
                  {isAlreadyFriend(hit.id) ? (
                    <View style={st.statusPill}>
                      <Text style={st.statusPillText}>Friends</Text>
                    </View>
                  ) : incomingReq ? (
                    <TouchableOpacity
                      style={[st.addBtn, { backgroundColor: THEME.success || '#22C55E' }]}
                      onPress={() => handleRespond(incomingReq.friendship_id, 'accepted')}
                      disabled={actionBusy}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="checkmark" size={14} color="#FFF" style={{ marginRight: 4 }} />
                      <Text style={st.addBtnText}>Accept</Text>
                    </TouchableOpacity>
                  ) : isOutgoingPending(hit.id) ? (
                    <View style={st.statusPill}>
                      <Text style={st.statusPillText}>Pending</Text>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={st.addBtn}
                      onPress={() => handleAddFriend(hit)}
                      disabled={actionBusy}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="person-add" size={14} color="#FFF" style={{ marginRight: 5 }} />
                      <Text style={st.addBtnText}>Add</Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })}
          </View>
        ) : null}

        {searchMessage ? (
          <Text style={[st.muted, { marginTop: 10, color: THEME.accent }]}>{searchMessage}</Text>
        ) : null}
      </View>

      {/* Incoming Friend Requests */}
      {incomingRequests.length > 0 ? (
        <View style={st.card}>
          <View style={[st.between, { marginBottom: 8 }]}>
            <Text style={st.cardTitle}>Friend Requests ({incomingRequests.length})</Text>
            <View style={st.reqBadge}>
              <Text style={st.reqBadgeText}>NEW</Text>
            </View>
          </View>
          {incomingRequests.map((req) => (
            <View key={req.friendship_id} style={st.reqRow}>
              <View style={{ flex: 1 }}>
                <Text style={st.friendName}>
                  {req.peer_username} · LV {req.peer_level || 1}
                </Text>
                <Text style={st.muted}>Wants to connect</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  style={st.acceptBtn}
                  onPress={() => handleRespond(req.friendship_id, 'accepted')}
                  disabled={actionBusy}
                >
                  <Ionicons name="checkmark" size={16} color="#FFF" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={st.declineBtn}
                  onPress={() => handleRespond(req.friendship_id, 'declined')}
                  disabled={actionBusy}
                >
                  <Ionicons name="close" size={16} color={THEME.textMuted} />
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {/* Outgoing Requests */}
      {outgoingRequests.length > 0 ? (
        <View style={st.card}>
          <Text style={[st.cardTitle, { marginBottom: 8 }]}>
            Sent Requests ({outgoingRequests.length})
          </Text>
          {outgoingRequests.map((req) => (
            <View key={req.friendship_id} style={st.reqRow}>
              <View style={{ flex: 1 }}>
                <Text style={st.friendName}>
                  {req.peer_username} · LV {req.peer_level || 1}
                </Text>
                <Text style={st.muted}>Pending acceptance</Text>
              </View>
              <TouchableOpacity
                style={st.cancelReqBtn}
                onPress={() => handleRespond(req.friendship_id, 'declined')}
                disabled={actionBusy}
              >
                <Text style={st.cancelReqText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      ) : null}

      {/* Friends List */}
      <View style={st.card}>
        <View style={[st.between, { marginBottom: 10 }]}>
          <View>
            <Text style={st.cardTitle}>Friends ({friends.length})</Text>
            <Text style={st.muted}>Tap a friend to inspect workouts, PRs & Kat</Text>
          </View>
          {loadingFriends ? <ActivityIndicator size="small" color={THEME.accent} /> : null}
        </View>

        {friends.length === 0 ? (
          <View style={st.emptyWrap}>
            <Ionicons name="people-outline" size={28} color={THEME.textDim} />
            <Text style={st.emptyTitle}>No friends yet</Text>
            <Text style={st.emptySub}>
              Search a friend's exact username above to see live workout status, PRs, Strength Ranks, and Monster cards.
            </Text>
          </View>
        ) : (
          friends.map((friend) => {
            const fCat = sanitizeCat(friend.kat_data || defaultCat());
            const isLive = !!friend.is_working_out;
            const statusText = isLive
              ? formatLiveWorkoutStatus(friend, nowMs)
              : formatTimeAgoLabel(friend.last_workout_at);

            return (
              <TouchableOpacity
                key={friend.id}
                style={[st.friendRow, isLive && st.friendRowLive]}
                onPress={() => setSelectedFriendId(friend.id)}
                activeOpacity={0.82}
              >
                <View style={{ marginRight: 12 }}>
                  <CatThumb size={48} equipped={fCat.equipped} radius={14} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={st.friendName} numberOfLines={1}>
                      {friend.username} · Lvl {friend.level || 1}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                    <View
                      style={[
                        st.statusDot,
                        { backgroundColor: isLive ? '#22C55E' : THEME.textDim },
                      ]}
                    />
                    <Text
                      style={[
                        st.friendStatus,
                        isLive && { color: '#22C55E', fontWeight: '800' },
                      ]}
                    >
                      {statusText}
                    </Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={18} color={THEME.textMuted} />
              </TouchableOpacity>
            );
          })
        )}
      </View>

      <FriendDetailModal
        friend={selectedFriend}
        onClose={() => setSelectedFriendId(null)}
        onRemove={handleRemoveFriend}
      />
    </View>
  );
}

function FriendDetailModal({ friend, onClose, onRemove }) {
  const [tab, setTab] = useState('overview'); // 'overview' | 'workouts' | 'prs'
  const [workouts, setWorkouts] = useState([]);
  const [loadingWorkouts, setLoadingWorkouts] = useState(false);
  const [expandedWorkoutId, setExpandedWorkoutId] = useState(null);
  const [binderVisible, setBinderVisible] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!friend?.is_working_out) return undefined;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(id);
  }, [friend?.id, friend?.is_working_out]);

  useEffect(() => {
    if (!friend?.id) return;
    setTab('overview');
    setExpandedWorkoutId(null);
    setLoadingWorkouts(true);
    fetchFriendWorkouts(friend.id, 40)
      .then((rows) => setWorkouts(rows || []))
      .catch(() => setWorkouts([]))
      .finally(() => setLoadingWorkouts(false));
  }, [friend?.id]);

  if (!friend) return null;

  const fCat = sanitizeCat(friend.kat_data || defaultCat());
  const fMonster = friend.monster_collection || {};
  const normalCol = fMonster.collection || {};
  const holoCol = fMonster.holoCollection || {};
  const normalCount = Object.keys(normalCol).filter((id) => normalCol[id] > 0).length;
  const holoCount = Object.keys(holoCol).filter((id) => holoCol[id] > 0).length;
  const featuredCards = Object.keys(normalCol)
    .filter((id) => normalCol[id] > 0 && CARD_BY_ID[id])
    .map((id) => ({ ...CARD_BY_ID[id], count: normalCol[id] }))
    .sort((a, b) => (MONSTER_RARITY[a.rarity]?.order ?? 9) - (MONSTER_RARITY[b.rarity]?.order ?? 9))
    .slice(0, 6);

  const ranks = Array.isArray(friend.strength_ranks) ? friend.strength_ranks : [];
  const prsList = Array.isArray(friend.prs_data) ? friend.prs_data : [];
  const sortedPrs = [...prsList].sort((a, b) => parseDecimal(b?.weight, 0) - parseDecimal(a?.weight, 0));
  const isLive = !!friend.is_working_out;
  const skinMeta = SKINS[fCat.equipped?.skin] || SKINS.classic;

  return (
    <Modal visible={!!friend} animationType="slide" transparent onRequestClose={onClose}>
      <View style={st.overlay}>
        <View style={st.sheet}>
          {/* Header */}
          <View style={st.sheetHead}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={st.sheetTitle}>{friend.username}</Text>
                <View style={st.lvChip}>
                  <Text style={st.lvChipText}>LV {friend.level || 1}</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                <View
                  style={[
                    st.statusDot,
                    { backgroundColor: isLive ? '#22C55E' : THEME.textDim },
                  ]}
                />
                <Text style={[st.muted, isLive && { color: '#22C55E', fontWeight: '800' }]}>
                  {isLive ? formatLiveWorkoutStatus(friend, nowMs) : formatTimeAgoLabel(friend.last_workout_at)}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={() => onRemove && onRemove(friend)}
              style={{ padding: 6, marginRight: 4 }}
              accessibilityLabel="Remove friend"
            >
              <Ionicons name="person-remove-outline" size={20} color="#EF4444" />
            </TouchableOpacity>
            <TouchableOpacity onPress={onClose} style={{ padding: 6 }}>
              <Ionicons name="close" size={24} color={THEME.text} />
            </TouchableOpacity>
          </View>

          {/* Subtabs */}
          <View style={st.detailTabs}>
            {[
              { id: 'overview', label: 'Overview' },
              { id: 'workouts', label: `Workouts (${workouts.length})` },
              { id: 'prs', label: `PRs (${sortedPrs.length})` },
            ].map((t) => {
              const active = tab === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  style={[st.detailTabBtn, active && st.detailTabBtnActive]}
                  onPress={() => setTab(t.id)}
                >
                  <Text style={[st.detailTabText, active && st.detailTabTextActive]}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }} showsVerticalScrollIndicator={false}>
            {tab === 'overview' && (
              <>
                {/* Stats Strip */}
                <View style={st.statStrip}>
                  <View style={st.statBox}>
                    <Text style={st.statBoxVal}>{friend.total_workouts ?? workouts.length}</Text>
                    <Text style={st.statBoxLbl}>WORKOUTS</Text>
                  </View>
                  <View style={st.statBox}>
                    <Text style={st.statBoxVal}>{friend.streak ?? 0}d</Text>
                    <Text style={st.statBoxLbl}>STREAK</Text>
                  </View>
                  <View style={st.statBox}>
                    <Text style={st.statBoxVal}>{Math.round(friend.xp || 0).toLocaleString()}</Text>
                    <Text style={st.statBoxLbl}>TOTAL XP</Text>
                  </View>
                </View>

                {/* Kat Showcase */}
                <View style={st.innerCard}>
                  <View style={st.between}>
                    <View>
                      <Text style={st.cardTitle}>{fCat.name || `${friend.username}'s Kat`}</Text>
                      <Text style={st.muted}>{skinMeta.name} skin</Text>
                    </View>
                    <View style={st.pillTag}>
                      <Text style={st.pillTagText}>COMPANION</Text>
                    </View>
                  </View>
                  <View style={{ alignItems: 'center', marginTop: 10 }}>
                    <CatView size={140} equipped={fCat.equipped} mood={isLive ? 'excited' : 'happy'} />
                  </View>
                </View>

                {/* Monster Collection Showcase */}
                <View style={st.innerCard}>
                  <View style={st.between}>
                    <View>
                      <Text style={st.cardTitle}>Monster Collection</Text>
                      <Text style={st.muted}>
                        {normalCount}/{MONSTER_CARDS.length} normal · {holoCount}/{NON_SECRET_CARDS.length} holo
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={st.smallBtn}
                      onPress={() => setBinderVisible(true)}
                    >
                      <Text style={st.smallBtnText}>Binder</Text>
                    </TouchableOpacity>
                  </View>
                  {featuredCards.length > 0 ? (
                    <View style={st.cardChipRow}>
                      {featuredCards.map((c) => {
                        const r = MONSTER_RARITY[c.rarity];
                        return (
                          <View
                            key={c.id}
                            style={[st.cardChip, { borderColor: withAlpha(r?.color || '#9CA3AF', 0.5) }]}
                          >
                            <View style={[st.dotSmall, { backgroundColor: r?.color || '#9CA3AF' }]} />
                            <Text style={st.cardChipText} numberOfLines={1}>
                              {c.name}
                            </Text>
                            {c.count > 1 ? (
                              <Text style={st.cardChipQty}>×{c.count}</Text>
                            ) : null}
                          </View>
                        );
                      })}
                    </View>
                  ) : (
                    <Text style={[st.muted, { marginTop: 8 }]}>No Monster cards collected yet.</Text>
                  )}
                </View>

                {/* Best Strength Ranks */}
                <View style={st.innerCard}>
                  <Text style={[st.cardTitle, { marginBottom: 10 }]}>Best Strength Ranks</Text>
                  {ranks.length === 0 ? (
                    <Text style={st.muted}>No ranked lifts logged yet.</Text>
                  ) : (
                    ranks.slice(0, 6).map((item, idx) => {
                      const tier = item.tierInfo || getTierMeta(typeof item.tier === 'number' ? item.tier : (item.tierIndex ?? -1));
                      return (
                        <View
                          key={`${item.key || item.name}-${idx}`}
                          style={[
                            st.rankRow,
                            idx === Math.min(5, ranks.length - 1) && { borderBottomWidth: 0, paddingBottom: 0 },
                          ]}
                        >
                          <RankShield tier={tier} size={32} />
                          <View style={{ flex: 1, marginLeft: 10 }}>
                            <Text style={st.rankName} numberOfLines={1}>
                              {item.name}
                            </Text>
                            <Text style={[st.muted, { color: tier.color, fontWeight: '700', fontSize: 11 }]}>
                              {tier.name}{item.isUnilateral ? ' · 1L/1R' : ''}
                            </Text>
                          </View>
                          <Text style={st.rankWeight}>
                            {fmtRankKg(item.bestWeight)} kg
                          </Text>
                        </View>
                      );
                    })
                  )}
                </View>
              </>
            )}

            {tab === 'workouts' && (
              loadingWorkouts ? (
                <ActivityIndicator color={THEME.accent} style={{ marginTop: 32 }} />
              ) : workouts.length === 0 ? (
                <View style={st.emptyWrap}>
                  <Ionicons name="barbell-outline" size={28} color={THEME.textDim} />
                  <Text style={st.emptyTitle}>No workouts synced yet</Text>
                </View>
              ) : (
                workouts.map((w) => {
                  const expanded = expandedWorkoutId === w.id;
                  const dur = formatDurationBadge(w.duration_seconds);
                  const exList = Array.isArray(w.exercises) ? w.exercises : [];
                  return (
                    <TouchableOpacity
                      key={w.id}
                      style={[st.workoutCard, { borderLeftColor: w.color || THEME.accent }]}
                      onPress={() => setExpandedWorkoutId(expanded ? null : w.id)}
                      activeOpacity={0.85}
                    >
                      <View style={st.between}>
                        <View style={{ flex: 1, marginRight: 8 }}>
                          <Text style={st.workoutTitle}>{w.title || 'Workout'}</Text>
                          <Text style={st.muted}>
                            {w.date_str}
                            {dur ? ` · ${dur}` : ''}
                            {` · ${w.total_sets || 0} sets`}
                            {w.total_volume ? ` · ${formatCommaDecimal(w.total_volume, 1)} kg` : ''}
                          </Text>
                        </View>
                        <Ionicons
                          name={expanded ? 'chevron-up' : 'chevron-down'}
                          size={18}
                          color={THEME.textMuted}
                        />
                      </View>

                      {expanded ? (
                        <View style={st.workoutDetailBox}>
                          {exList.map((ex, eIdx) => {
                            const setsArr = Array.isArray(ex.sets) ? ex.sets : [];
                            let wCounter = 0;
                            return (
                              <View key={eIdx} style={st.workoutExBlock}>
                                <View style={st.between}>
                                  <Text style={st.workoutExName}>{ex.name}</Text>
                                  <Text style={st.muted}>
                                    {setsArr.length} set{setsArr.length === 1 ? '' : 's'}
                                    {ex.isUnilateral ? ' · 1L/1R' : ''}
                                  </Text>
                                </View>
                                {setsArr.map((s, sIdx) => {
                                  let label;
                                  if (s.warmup) {
                                    label = 'W';
                                  } else {
                                    label = s.sideLabel || (ex.isUnilateral
                                      ? `${Math.floor(wCounter / 2) + 1}${wCounter % 2 === 0 ? 'L' : 'R'}`
                                      : `${wCounter + 1}`);
                                    wCounter += 1;
                                  }
                                  return (
                                    <Text key={sIdx} style={[st.setLine, s.warmup && { color: THEME.warning }]}>
                                      {label}: {formatCommaDecimal(s.weight || 0, 2)}kg for{' '}
                                      {formatCommaDecimal(s.reps || 0, 2)} reps
                                      {s.rir != null ? ` · ${s.rir} RIR` : ''}
                                    </Text>
                                  );
                                })}
                              </View>
                            );
                          })}
                          {w.note ? (
                            <Text style={[st.muted, { fontStyle: 'italic', marginTop: 6 }]}>
                              “{w.note}”
                            </Text>
                          ) : null}
                        </View>
                      ) : null}
                    </TouchableOpacity>
                  );
                })
              )
            )}

            {tab === 'prs' && (
              sortedPrs.length === 0 ? (
                <View style={st.emptyWrap}>
                  <Ionicons name="trophy-outline" size={28} color={THEME.textDim} />
                  <Text style={st.emptyTitle}>No PRs logged yet</Text>
                </View>
              ) : (
                sortedPrs.map((pr, idx) => (
                  <View key={`${pr.id || pr.exercise}-${idx}`} style={st.prRowCard}>
                    <View style={{ flex: 1 }}>
                      <Text style={st.workoutExName}>{pr.exercise}</Text>
                      <Text style={st.muted}>{pr.date || ''}</Text>
                    </View>
                    <Text style={st.prWeightVal}>
                      {formatCommaDecimal(pr.weight || 0, 2)} kg
                    </Text>
                  </View>
                ))
              )
            )}
          </ScrollView>

          <MonsterBinderModal
            visible={binderVisible}
            onClose={() => setBinderVisible(false)}
            monsterState={fMonster}
          />
        </View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  card: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    marginBottom: 14,
  },
  innerCard: {
    backgroundColor: THEME.surfaceLight,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    marginBottom: 12,
  },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { color: THEME.text, fontSize: 15, fontWeight: '800', fontFamily: FONT_DISPLAY },
  muted: { color: THEME.textMuted, fontSize: 12, fontWeight: '600' },
  iconPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.surfaceLight,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  iconPillText: { color: THEME.textMuted, fontSize: 11, fontWeight: '700' },
  searchRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  searchInput: {
    flex: 1,
    backgroundColor: THEME.surfaceLight,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    color: THEME.text,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 16,
    fontWeight: '600',
  },
  searchBtn: {
    backgroundColor: THEME.accent,
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
    height: 44,
  },
  searchBtnText: { color: '#FFF', fontSize: 13, fontWeight: '800' },
  resultCard: {
    marginTop: 12,
    backgroundColor: THEME.surfaceLight,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: withAlpha(THEME.accent, 0.35),
    flexDirection: 'row',
    alignItems: 'center',
  },
  resultName: { color: THEME.text, fontSize: 14, fontWeight: '800', ...TABULAR_NUMS },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.accent,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  addBtnText: { color: '#FFF', fontSize: 12, fontWeight: '800' },
  statusPill: {
    backgroundColor: THEME.surfaceRaised,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  statusPillText: { color: THEME.textMuted, fontSize: 11.5, fontWeight: '800' },
  reqBadge: {
    backgroundColor: withAlpha(THEME.accent, 0.16),
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: THEME.accent,
  },
  reqBadgeText: { color: THEME.accent, fontSize: 9.5, fontWeight: '900' },
  reqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
  },
  acceptBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: THEME.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: THEME.surfaceLight,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelReqBtn: {
    backgroundColor: THEME.surfaceLight,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  cancelReqText: { color: THEME.textMuted, fontSize: 11.5, fontWeight: '700' },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.surfaceLight,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    marginBottom: 8,
  },
  friendRowLive: {
    borderColor: 'rgba(34, 197, 94, 0.45)',
    backgroundColor: 'rgba(34, 197, 94, 0.06)',
  },
  friendName: { color: THEME.text, fontSize: 14.5, fontWeight: '800', ...TABULAR_NUMS },
  statusDot: { width: 7, height: 7, borderRadius: 4, marginRight: 6 },
  friendStatus: { color: THEME.textMuted, fontSize: 12, fontWeight: '600' },
  emptyWrap: { alignItems: 'center', paddingVertical: 26, paddingHorizontal: 14 },
  emptyTitle: { color: THEME.text, fontSize: 14.5, fontWeight: '800', marginTop: 8 },
  emptySub: { color: THEME.textMuted, fontSize: 12, textAlign: 'center', marginTop: 4, lineHeight: 17 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: THEME.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    height: '92%',
    maxWidth: 540,
    width: '100%',
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: THEME.borderStrong,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  sheetTitle: { color: THEME.text, fontSize: 18, fontWeight: '900', fontFamily: FONT_DISPLAY },
  lvChip: {
    backgroundColor: withAlpha(THEME.accent, 0.16),
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: THEME.accent,
  },
  lvChipText: { color: THEME.accent, fontSize: 10.5, fontWeight: '900', ...TABULAR_NUMS },
  detailTabs: {
    flexDirection: 'row',
    padding: 8,
    gap: 6,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  detailTabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: THEME.surfaceLight,
  },
  detailTabBtnActive: {
    backgroundColor: THEME.accent,
  },
  detailTabText: { color: THEME.textMuted, fontSize: 12.5, fontWeight: '800' },
  detailTabTextActive: { color: '#FFF' },
  statStrip: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  statBox: {
    flex: 1,
    backgroundColor: THEME.surfaceLight,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.border,
  },
  statBoxVal: { color: THEME.text, fontSize: 17, fontWeight: '900', ...TABULAR_NUMS },
  statBoxLbl: { color: THEME.textMuted, fontSize: 9.5, fontWeight: '800', marginTop: 2 },
  pillTag: {
    backgroundColor: withAlpha(THEME.accent, 0.12),
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  pillTagText: { color: THEME.accent, fontSize: 9.5, fontWeight: '900' },
  smallBtn: {
    backgroundColor: THEME.surfaceRaised,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  smallBtnText: { color: THEME.text, fontSize: 11.5, fontWeight: '800' },
  cardChipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  cardChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.surface,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderWidth: 1,
    maxWidth: '48%',
  },
  dotSmall: { width: 7, height: 7, borderRadius: 4, marginRight: 5 },
  cardChipText: { color: THEME.text, fontSize: 11.5, fontWeight: '700', flexShrink: 1 },
  cardChipQty: { color: THEME.accent, fontSize: 11, fontWeight: '900', marginLeft: 4 },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  rankName: { color: THEME.text, fontSize: 13.5, fontWeight: '700' },
  rankWeight: { color: THEME.text, fontSize: 13.5, fontWeight: '900', ...TABULAR_NUMS },
  workoutCard: {
    backgroundColor: THEME.surfaceLight,
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: THEME.border,
    borderLeftWidth: 3,
    marginBottom: 10,
  },
  workoutTitle: { color: THEME.text, fontSize: 14.5, fontWeight: '800' },
  workoutDetailBox: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
  },
  workoutExBlock: { marginBottom: 10 },
  workoutExName: { color: THEME.text, fontSize: 13.5, fontWeight: '800' },
  setLine: { color: THEME.textSecondary || THEME.textMuted, fontSize: 12.5, marginTop: 3, ...TABULAR_NUMS },
  prRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.surfaceLight,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    marginBottom: 8,
  },
  prWeightVal: { color: THEME.accent, fontSize: 15, fontWeight: '900', ...TABULAR_NUMS },
});
