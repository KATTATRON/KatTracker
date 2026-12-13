// Monster Energy Trading Cards (56-card deck), SVG can art, pack opening & binder.
import React, { useEffect, useRef, useState } from 'react';
import {
  StyleSheet, Text, View, ScrollView, TouchableOpacity, Modal, Platform, Animated, Easing, Image
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, G, Rect, Defs, LinearGradient, Stop, Text as SvgText } from 'react-native-svg';
import { THEME, FONT_DISPLAY, TABULAR_NUMS, withAlpha } from './theme';

import { MONSTER_PACK_URI } from './MonsterPackArt';

export const MAX_MONSTER_SCANS_PER_DAY = 3;

export const MONSTER_RARITY = {
  secret:    { id: 'secret',    label: 'Secret Rare', color: '#EC4899', sell: 1000, weight: 0.5,  order: 0 },
  legendary: { id: 'legendary', label: 'Legendary',   color: '#D97706', sell: 25,   weight: 2.5,  order: 1 },
  epic:      { id: 'epic',      label: 'Epic',        color: '#9333EA', sell: 15,   weight: 7,    order: 2 },
  rare:      { id: 'rare',      label: 'Rare',        color: '#2563EB', sell: 7,    weight: 14,   order: 3 },
  uncommon:  { id: 'uncommon',  label: 'Uncommon',    color: '#16A34A', sell: 5,    weight: 28,   order: 4 },
  common:    { id: 'common',    label: 'Common',      color: '#9CA3AF', sell: 3,    weight: 48,   order: 5 }
};

// Complete 56-card deck matching Monster_Energy_Trading_Cards_Catalog.pdf
const c = (num, name, rarity, body, claw, label, sub, extra = {}) => ({
  id: `m${num}`, num, name, rarity, body, claw, label, sub, ...extra
});

export const MONSTER_CARDS = [
  c('001', 'Original', 'common', '#181A1F', '#39E639', 'MONSTER', ''),
  c('002', 'Original Zero Sugar', 'common', '#181A1F', '#39E639', 'MONSTER', 'ZERO SUGAR', { accent: '#0EA5E9' }),
  c('003', 'Reserve Watermelon', 'rare', '#1B1D22', '#EF4444', 'MONSTER', 'WATERMELON', { topBand: '#DC2626' }),
  c('004', 'Reserve Orange', 'rare', '#1B1D22', '#F97316', 'MONSTER', 'RESERVE', { topBand: '#EA580C' }),
  c('005', 'Reserve Kiwi Strawberry', 'rare', '#1B1D22', '#84CC16', 'MONSTER', 'KIWI STRAWB', { topBand: '#84CC16' }),
  c('006', 'Original Mega Green', 'uncommon', '#181A1F', '#22C55E', 'MONSTER', 'MEGA'),
  c('007', 'Monster Import', 'epic', '#16181D', '#22C55E', 'IMPORT', ''),
  c('008', 'Lo-Carb', 'common', '#181A1F', '#38BDF8', 'MONSTER', 'LO-CARB', { accent: '#0284C7' }),
  c('009', 'Zero Sugar Blue', 'uncommon', '#181A1F', '#06B6D4', 'MONSTER', 'ZERO SUGAR'),
  c('010', "Reserve Peaches N' Crème", 'uncommon', '#1B1D22', '#FB923C', 'MONSTER', 'PEACH CREME'),
  c('011', 'Reserve Orange Dreamsicle', 'uncommon', '#1B1D22', '#F97316', 'MONSTER', 'DREAMSICLE'),
  c('012', 'Reserve White Pineapple', 'uncommon', '#1B1D22', '#FACC15', 'MONSTER', 'PINEAPPLE'),
  c('013', 'Khaos Classic', 'epic', '#1A1B20', '#F97316', 'MONSTER', 'KHAOS'),
  c('014', 'Assault Dark Blue', 'epic', '#141B2D', '#3B82F6', 'MONSTER', 'ASSAULT'),
  c('015', 'Nitro Super Dry', 'rare', '#181A1F', '#A3E635', 'NITRO', 'SUPER DRY', { topBand: '#84CC16' }),
  c('016', 'Nitro Cosmic Peach', 'rare', '#181A1F', '#FB923C', 'NITRO', 'COSMIC PEACH', { topBand: '#F97316' }),
  c('017', 'Nitro Electric Blue', 'epic', '#181A1F', '#38BDF8', 'NITRO', 'ELECTRIC', { topBand: '#0284C7' }),
  c('018', 'VR46 The Doctor', 'legendary', '#FACC15', '#1F2937', 'VR46', 'THE DOCTOR', { darkText: true }),
  c('019', 'Lewis Hamilton Edition', 'legendary', '#6D28D9', '#F59E0B', 'HAMILTON', 'ZERO SUGAR'),
  c('020', 'The Doctor Sun & Moon', 'legendary', '#FDE047', '#A16207', 'VR46', 'SUN & MOON', { special: 'sunmoon', darkText: true }),
  c('021', 'Rehab Green Tea', 'rare', '#38BDF8', '#FACC15', 'Rehab', 'GREEN TEA'),
  c('022', 'Rehab Wild Berry Tea', 'uncommon', '#E11D48', '#1F2937', 'Rehab', 'WILD BERRY'),
  c('023', 'Rehab Peach Tea', 'common', '#F97316', '#1F2937', 'Rehab', 'PEACH TEA'),
  c('024', 'Rehab Tea + Lemonade', 'common', '#FACC15', '#1F2937', 'Rehab', 'TEA + LEMON', { darkText: true }),
  c('025', 'Zero Ultra', 'common', '#F1F5F9', '#94A3B8', 'ULTRA', 'ZERO WHITE', { darkText: true }),
  c('026', 'Ultra Violet', 'uncommon', '#A855F7', '#E9D5FF', 'ULTRA', 'VIOLET'),
  c('027', 'Ultra Fiesta Mango', 'common', '#2DD4BF', '#99F6E4', 'ULTRA', 'FIESTA MANGO', { darkText: true }),
  c('028', 'Ultra Rosa', 'common', '#F472B6', '#FBCFE8', 'ULTRA', 'ROSÁ'),
  c('029', 'Ultra Ruby Red', 'epic', '#BE185D', '#FBCFE8', 'ULTRA', 'RUBY RED'),
  c('030', 'Ultra Black', 'rare', '#27272A', '#D4D4D8', 'ULTRA', 'BLACK'),
  c('031', 'Ultra Paradise', 'common', '#84CC16', '#ECFCCB', 'ULTRA', 'PARADISE', { darkText: true }),
  c('032', 'Ultra Fiesta', 'uncommon', '#0D9488', '#99F6E4', 'ULTRA', 'FIESTA'),
  c('033', 'Ultra Blue', 'uncommon', '#0284C7', '#BAE6FD', 'ULTRA', 'BLUE'),
  c('034', 'Ultra Peachy Keen', 'common', '#FDBA74', '#FFF7ED', 'ULTRA', 'PEACHY KEEN', { darkText: true }),
  c('035', 'Ultra Strawberry Dreams', 'uncommon', '#FBCFE8', '#F472B6', 'ULTRA', 'STRAWBERRY', { darkText: true }),
  c('036', 'Ultra Sunrise', 'common', '#EA580C', '#FED7AA', 'ULTRA', 'SUNRISE'),
  c('037', 'Ultra Violet Dark', 'epic', '#581C87', '#C084FC', 'ULTRA', 'DARK VIOLET'),
  c('038', 'Ultra Watermelon', 'common', '#EF4444', '#FECACA', 'ULTRA', 'WATERMELON'),
  c('039', 'Ultra Fantasy Ruby Red', 'rare', '#EC4899', '#F3E8FF', 'ULTRA', 'FANTASY', { body2: '#9333EA' }),
  c('040', 'Ultra Red', 'uncommon', '#DC2626', '#FCA5A5', 'ULTRA', 'RED'),
  c('041', 'Ultra Blue Hawaiian', 'epic', '#BAE6FD', '#0284C7', 'ULTRA', 'HAWAIIAN', { darkText: true }),
  c('042', 'Patriot Stars & Stripes', 'legendary', '#DC2626', '#FFFFFF', 'PATRIOT', 'STARS', { special: 'patriot' }),
  c('043', 'Pacific Punch Silver', 'epic', '#E2E8F0', '#DC2626', 'JUICE', 'PACIFIC', { darkText: true }),
  c('044', 'Pacific Punch', 'uncommon', '#FEF3C7', '#DC2626', 'JUICE', 'PACIFIC PUNCH', { darkText: true }),
  c('045', 'Viking Berry Juice', 'legendary', '#F3E8FF', '#7E22CE', 'JUICE', 'VIKING BERRY', { darkText: true }),
  c('046', 'Pipeline Punch', 'common', '#FB7185', '#FFE4E6', 'JUICE', 'PIPELINE'),
  c('047', 'Aussie Lemonade', 'uncommon', '#38BDF8', '#FDE047', 'JUICE', 'AUSSIE LEMON'),
  c('048', 'Rio Punch', 'rare', '#16A34A', '#FACC15', 'JUICE', 'RIO PUNCH', { special: 'rio' }),
  c('049', 'Ripper Juice', 'rare', '#A3E635', '#1F2937', 'JUICED', 'RIPPER', { darkText: true }),
  c('050', 'Khaotic Juice', 'uncommon', '#F97316', '#38BDF8', 'JUICED', 'KHAOTIC'),
  c('051', 'Bad Apple', 'epic', '#18181B', '#EF4444', 'BAD APPLE', 'JUICED', { special: 'apple' }),
  c('052', 'Mixxd Punch', 'rare', '#9333EA', '#3B0764', 'PUNCH', 'MIXXD'),
  c('053', 'Monarch Juiced', 'uncommon', '#F59E0B', '#78350F', 'JUICED', 'MONARCH', { darkText: true }),
  c('054', 'Mango Loco', 'common', '#0284C7', '#F97316', 'JUICED', 'MANGO LOCO'),
  c('055', 'Papillon Juiced', 'rare', '#FDA4AF', '#E11D48', 'JUICED', 'PAPILLON', { darkText: true }),
  c('055B', 'Original Claw Emblem', 'legendary', '#14151A', '#22C55E', 'CLAW', 'EMBLEM', { special: 'goldrim' }),
  c('056', 'Ultra Vice Guava', 'secret', '#2DD4BF', '#FFFFFF', 'ULTRA', 'VICE GUAVA', { body2: '#EC4899' })
];

export const CARD_BY_ID = {};
MONSTER_CARDS.forEach((card) => { CARD_BY_ID[card.id] = card; });

export const SORTED_MONSTER_CARDS = [...MONSTER_CARDS].sort((a, b) => {
  const ro = MONSTER_RARITY[a.rarity].order - MONSTER_RARITY[b.rarity].order;
  if (ro !== 0) return ro;
  return a.num.localeCompare(b.num);
});

export const defaultMonsterState = () => ({
  collection: {}, // { [cardId]: count }
  scansByDate: {}, // { 'YYYY-MM-DD': count }
  soldCoins: 0,
  cosmoUnlocked: false,
  bonusCoins: 0,
  rewardPacks: 0
});

export const sanitizeMonsterState = (raw) => {
  const base = defaultMonsterState();
  if (!raw || typeof raw !== 'object') return base;
  const collection = {};
  Object.keys(raw.collection || {}).forEach((id) => {
    const n = parseInt(raw.collection[id], 10) || 0;
    if (CARD_BY_ID[id] && n > 0) collection[id] = n;
  });
  const scansByDate = {};
  Object.keys(raw.scansByDate || {}).forEach((d) => {
    const n = parseInt(raw.scansByDate[d], 10) || 0;
    if (n > 0) scansByDate[d] = Math.min(MAX_MONSTER_SCANS_PER_DAY, n);
  });
  return {
    collection,
    scansByDate,
    soldCoins: Math.max(0, parseInt(raw.soldCoins, 10) || 0),
    cosmoUnlocked: !!raw.cosmoUnlocked,
    bonusCoins: Math.max(0, parseInt(raw.bonusCoins, 10) || 0),
    rewardPacks: Math.max(0, parseInt(raw.rewardPacks, 10) || 0)
  };
};

// Weighted rarity roll, then random card from that tier.
export function rollMonsterCard() {
  const tiers = Object.values(MONSTER_RARITY);
  const total = tiers.reduce((s, t) => s + t.weight, 0);
  let r = Math.random() * total;
  let chosen = tiers[tiers.length - 1].id;
  for (let i = 0; i < tiers.length; i += 1) {
    r -= tiers[i].weight;
    if (r <= 0) { chosen = tiers[i].id; break; }
  }
  const pool = MONSTER_CARDS.filter((card) => card.rarity === chosen);
  return pool[Math.floor(Math.random() * pool.length)] || MONSTER_CARDS[0];
}

// ---------- SVG Can Art ----------
export function MonsterCanSvg({ card, width = 62, height = 96, dimmed = false }) {
  if (!card) return null;
  const gid = `mc_${card.id}`;
  const rim = card.special === 'goldrim' ? '#FBBF24' : '#94A3B8';
  const rimStroke = card.special === 'goldrim' ? '#B45309' : '#334155';
  const ink = '#14171F';

  return (
    <Svg width={width} height={height} viewBox="0 0 80 124">
      <Defs>
        {card.body2 ? (
          <LinearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={card.body} />
            <Stop offset="1" stopColor={card.body2} />
          </LinearGradient>
        ) : null}
      </Defs>
      <G opacity={dimmed ? 0.22 : 1}>
        {/* Can top rim */}
        <Path d="M18 16 L23 8 H57 L62 16 Z" fill="#CBD5E1" stroke={ink} strokeWidth="2" strokeLinejoin="round" />
        <Rect x="22" y="5" width="36" height="4" rx="2" fill="#E2E8F0" stroke={ink} strokeWidth="1.6" />
        {/* Main body */}
        <Rect
          x="16"
          y="16"
          width="48"
          height="94"
          rx="4"
          fill={card.body2 ? `url(#${gid})` : card.body}
          stroke={card.special === 'goldrim' ? '#F59E0B' : ink}
          strokeWidth={card.special === 'goldrim' ? '3' : '2.2'}
        />
        {/* Top accent band */}
        {card.topBand ? <Rect x="17.5" y="17.5" width="45" height="9" fill={card.topBand} /> : null}
        {/* Special Patriot */}
        {card.special === 'patriot' ? (
          <G>
            <Rect x="17.5" y="17.5" width="45" height="30" fill="#1D4ED8" />
            {[54, 68, 82, 96].map((y) => (
              <Rect key={y} x="17.5" y={y} width="45" height="7" fill="#FFFFFF" />
            ))}
          </G>
        ) : null}
        {/* Special Rio diamond */}
        {card.special === 'rio' ? (
          <Path d="M40 26 L58 50 L40 74 L22 50 Z" fill="#FACC15" opacity="0.88" />
        ) : null}
        {/* Specular shine */}
        <Rect x="21" y="20" width="5" height="86" rx="2" fill="#FFFFFF" fillOpacity="0.16" />

        {/* Emblem: Bad Apple or 3-Claw */}
        {card.special === 'apple' ? (
          <G>
            <Path d="M40 34 C31 34 26 42 28 53 C30 62 36 66 40 64 C44 66 50 62 52 53 C54 42 49 34 40 34 Z" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1.5" />
            <Path d="M40 34 C41 28 45 25 48 25" fill="none" stroke="#84CC16" strokeWidth="2.5" strokeLinecap="round" />
          </G>
        ) : (
          <G fill={card.claw} stroke={card.darkText ? '#1F2937' : 'none'} strokeWidth={card.darkText ? '0.9' : '0'}>
            <Path d="M27 30 L31 33 L30 70 L27 72 L26 35 Z" />
            <Path d="M38 28 L42 30 L41 72 L38 74 L37 33 Z" />
            <Path d="M49 30 L53 33 L52 70 L49 72 L48 35 Z" />
          </G>
        )}

        {/* Special Sun & Moon dots */}
        {card.special === 'sunmoon' ? (
          <G>
            <Path d="M30 82 A5 5 0 1 1 29.9 82 Z" fill="#2563EB" />
            <Path d="M50 82 A5 5 0 1 1 49.9 82 Z" fill="#F97316" />
          </G>
        ) : (
          <G>
            <Rect x="20" y="79" width="40" height="22" rx="3" fill={card.accent || '#0B0D12'} fillOpacity="0.82" />
            <SvgText x="40" y="89" fontSize="6.5" fontWeight="900" fill="#FFFFFF" textAnchor="middle">
              {card.label.slice(0, 10)}
            </SvgText>
            {card.sub ? (
              <SvgText x="40" y="97" fontSize="4.6" fontWeight="700" fill="#CBD5E1" textAnchor="middle">
                {card.sub.slice(0, 13)}
              </SvgText>
            ) : null}
          </G>
        )}

        {/* Can bottom rim */}
        <Path d="M16 110 L21 116 H59 L64 110 Z" fill={rim} stroke={rimStroke} strokeWidth="2" strokeLinejoin="round" />
      </G>
    </Svg>
  );
}

// ---------- Pack Opening Modal ----------
export function MonsterPackModal({ visible, onClose, photoUri, monsterState, onAddCard, onSellCard, onPackOpened, skipScan }) {
  const [stage, setStage] = useState('scan'); // scan | pack | reveal
  const [pulled, setPulled] = useState(null);
  const [resolved, setResolved] = useState(null); // 'added' | 'sold' | null
  const shake = useRef(new Animated.Value(0)).current;
  const flip = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setStage(skipScan ? 'pack' : 'scan');
      setPulled(null);
      setResolved(null);
      shake.setValue(0);
      flip.setValue(0);
    }
  }, [visible, photoUri]);

  const startPack = () => {
    setStage('pack');
    Animated.sequence([
      Animated.timing(shake, { toValue: 1, duration: 80, useNativeDriver: false }),
      Animated.timing(shake, { toValue: -1, duration: 80, useNativeDriver: false }),
      Animated.timing(shake, { toValue: 1, duration: 80, useNativeDriver: false }),
      Animated.timing(shake, { toValue: 0, duration: 80, useNativeDriver: false })
    ]).start();
  };

  const ripOpen = () => {
    if (onPackOpened) onPackOpened();
    const card = rollMonsterCard();
    setPulled(card);
    setStage('reveal');
    flip.setValue(0.2);
    Animated.spring(flip, { toValue: 1, friction: 6, tension: 60, useNativeDriver: false }).start();
  };

  // Press Enter on web to advance scan -> pack -> reveal
  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const onKey = (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (stage === 'scan') startPack();
      else if (stage === 'pack') ripOpen();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, stage]);

  if (!visible) return null;

  const ownedCount = pulled ? (monsterState?.collection?.[pulled.id] || 0) : 0;
  const rar = pulled ? MONSTER_RARITY[pulled.rarity] : MONSTER_RARITY.common;
  const canSell = pulled && ownedCount > 0;
  const rot = shake.interpolate({ inputRange: [-1, 1], outputRange: ['-5deg', '5deg'] });

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={ms.overlay}>
        <View style={ms.packSheet}>
          <View style={ms.packHead}>
            <Text style={ms.title}>Monster Scanner</Text>
            <TouchableOpacity onPress={onClose} style={{ padding: 6 }}>
              <Ionicons name="close" size={22} color={THEME.text} />
            </TouchableOpacity>
          </View>

          {stage === 'scan' ? (
            <View style={ms.centerBox}>
              {photoUri ? (
                <Image source={{ uri: photoUri }} style={ms.scanPreview} resizeMode="cover" />
              ) : (
                <View style={[ms.scanPreview, { alignItems: 'center', justifyContent: 'center' }]}>
                  <Ionicons name="camera" size={44} color={THEME.accent} />
                </View>
              )}
              <View style={ms.scanTag}>
                <Ionicons name="checkmark-circle" size={16} color={THEME.success} />
                <Text style={ms.scanTagText}>Monster Can Scanned</Text>
              </View>
              <Text style={ms.mutedCenter}>Press Enter or tap below to receive your pack</Text>
              <TouchableOpacity style={ms.primaryBtn} onPress={startPack} activeOpacity={0.85}>
                <Text style={ms.primaryBtnText}>Press Enter · Open Pack</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {stage === 'pack' ? (
            <View style={ms.centerBox}>
              <TouchableOpacity onPress={ripOpen} activeOpacity={0.9} style={{ alignItems: 'center' }}>
                <Animated.View style={[ms.boosterImgWrap, { transform: [{ rotate: rot }] }]}>
                  <Image source={{ uri: MONSTER_PACK_URI }} style={ms.boosterImg} resizeMode="contain" />
                </Animated.View>
                <Text style={ms.boosterHint}>TAP OR PRESS ENTER TO RIP OPEN</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {stage === 'reveal' && pulled ? (
            <View style={ms.centerBox}>
              <Animated.View style={[ms.revealCard, { borderColor: rar.color, transform: [{ scale: flip }] }]}>
                <View style={ms.revealTop}>
                  <Text style={ms.cardNum}>#{pulled.num}</Text>
                  <View style={[ms.rarBadge, { backgroundColor: withAlpha(rar.color, 0.18), borderColor: rar.color }]}>
                    <Text style={[ms.rarText, { color: rar.color }]}>{rar.label.toUpperCase()}</Text>
                  </View>
                </View>
                <View style={ms.revealArt}>
                  <MonsterCanSvg card={pulled} width={96} height={148} />
                </View>
                <Text style={ms.revealName}>{pulled.name}</Text>
                <Text style={ms.mutedCenter}>
                  {ownedCount > 0 ? `Already in binder (${ownedCount}x)` : 'New card!'}
                </Text>
              </Animated.View>

              {resolved ? (
                <View style={{ width: '100%', marginTop: 16 }}>
                  <View style={ms.doneBanner}>
                    <Ionicons
                      name={resolved === 'sold' ? 'cash' : 'checkmark-circle'}
                      size={18}
                      color={resolved === 'sold' ? '#FBBF24' : THEME.success}
                    />
                    <Text style={ms.doneBannerText}>
                      {resolved === 'sold'
                        ? `Sold duplicate for +${rar.sell} coins!`
                        : `Added #${pulled.num} ${pulled.name} to Collection!`}
                    </Text>
                  </View>
                  <TouchableOpacity style={[ms.primaryBtn, { marginTop: 10 }]} onPress={onClose} activeOpacity={0.85}>
                    <Text style={ms.primaryBtnText}>Done</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={{ width: '100%', marginTop: 16 }}>
                  <TouchableOpacity
                    style={ms.primaryBtn}
                    onPress={() => { onAddCard(pulled); setResolved('added'); }}
                    activeOpacity={0.85}
                  >
                    <Text style={ms.primaryBtnText}>
                      {ownedCount > 0 ? `Add to Collection (${ownedCount + 1}x)` : 'Add to Collection'}
                    </Text>
                  </TouchableOpacity>
                  {canSell ? (
                    <TouchableOpacity
                      style={ms.sellBtn}
                      onPress={() => { onSellCard(pulled); setResolved('sold'); }}
                      activeOpacity={0.85}
                    >
                      <Text style={ms.sellBtnText}>Sell Duplicate (+{rar.sell} coins)</Text>
                    </TouchableOpacity>
                  ) : (
                    <Text style={[ms.mutedCenter, { marginTop: 10 }]}>
                      New card — must be added to your collection before duplicates can be sold
                    </Text>
                  )}
                </View>
              )}
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

// ---------- Binder / Collection Modal ----------
export function MonsterBinderModal({ visible, onClose, monsterState }) {
  const [rarityFilter, setRarityFilter] = useState('all');
  const [inspectCard, setInspectCard] = useState(null);
  if (!visible) return null;

  const col = monsterState?.collection || {};
  const ownedUnique = Object.keys(col).filter((id) => col[id] > 0).length;
  const totalCopies = Object.values(col).reduce((a, b) => a + b, 0);

  const cards = SORTED_MONSTER_CARDS.filter((c) => rarityFilter === 'all' || c.rarity === rarityFilter);
  const filters = ['all', 'secret', 'legendary', 'epic', 'rare', 'uncommon', 'common'];

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={ms.overlay}>
        <View style={[ms.packSheet, { height: '94%', maxWidth: 460 }]}>
          <View style={ms.packHead}>
            <View>
              <Text style={ms.title}>Monster Binder</Text>
              <Text style={ms.muted}>{ownedUnique}/{MONSTER_CARDS.length} collected · {totalCopies} total cards</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ padding: 6 }}>
              <Ionicons name="close" size={24} color={THEME.text} />
            </TouchableOpacity>
          </View>

          <View style={{ paddingHorizontal: 14, paddingTop: 10 }}>
            <View style={ms.progressTrack}>
              <View style={[ms.progressFill, { width: `${(ownedUnique / MONSTER_CARDS.length) * 100}%` }]} />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10, flexGrow: 0 }}>
              {filters.map((f) => {
                const on = rarityFilter === f;
                const r = f === 'all' ? null : MONSTER_RARITY[f];
                return (
                  <TouchableOpacity
                    key={f}
                    onPress={() => setRarityFilter(f)}
                    style={[ms.chip, on && { borderColor: r ? r.color : THEME.accent, backgroundColor: withAlpha(r ? r.color : THEME.accent, 0.16) }]}
                  >
                    <Text style={[ms.chipText, on && { color: THEME.text }]}>{f === 'all' ? 'All' : r.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={ms.binderGrid} showsVerticalScrollIndicator={false}>
            {cards.map((card) => {
              const count = col[card.id] || 0;
              const owned = count > 0;
              const r = MONSTER_RARITY[card.rarity];
              return (
                <View key={card.id} style={ms.binderCellWrap}>
                  <TouchableOpacity
                    activeOpacity={owned ? 0.8 : 1}
                    onPress={() => owned && setInspectCard(card)}
                    style={[
                      ms.binderCard,
                      owned
                        ? { borderColor: r.color, backgroundColor: withAlpha(r.color, 0.08) }
                        : { borderColor: THEME.border, backgroundColor: THEME.surface, opacity: 0.45 }
                    ]}
                  >
                    <View style={ms.binderTop}>
                      <Text style={ms.binderNum}>#{card.num}</Text>
                      {count > 1 ? (
                        <View style={[ms.dupBadge, { backgroundColor: r.color }]}>
                          <Text style={ms.dupText}>{count}x</Text>
                        </View>
                      ) : null}
                    </View>
                    <View style={{ alignItems: 'center', marginVertical: 4 }}>
                      <MonsterCanSvg card={card} width={50} height={78} dimmed={!owned} />
                    </View>
                    <Text style={[ms.binderName, !owned && { color: THEME.textMuted }]} numberOfLines={2}>
                      {owned ? card.name : '???'}
                    </Text>
                    <View style={[ms.rarityStrip, { backgroundColor: r.color }]} />
                  </TouchableOpacity>
                </View>
              );
            })}
          </ScrollView>

          {inspectCard ? (
            <Modal visible transparent animationType="fade" onRequestClose={() => setInspectCard(null)}>
              <TouchableOpacity style={ms.inspectOverlay} activeOpacity={1} onPress={() => setInspectCard(null)}>
                <View style={[ms.revealCard, { borderColor: MONSTER_RARITY[inspectCard.rarity].color }]}>
                  <View style={ms.revealTop}>
                    <Text style={ms.cardNum}>#{inspectCard.num}</Text>
                    <View style={[ms.rarBadge, { borderColor: MONSTER_RARITY[inspectCard.rarity].color, backgroundColor: withAlpha(MONSTER_RARITY[inspectCard.rarity].color, 0.18) }]}>
                      <Text style={[ms.rarText, { color: MONSTER_RARITY[inspectCard.rarity].color }]}>
                        {MONSTER_RARITY[inspectCard.rarity].label.toUpperCase()}
                      </Text>
                    </View>
                  </View>
                  <View style={ms.revealArt}>
                    <MonsterCanSvg card={inspectCard} width={104} height={160} />
                  </View>
                  <Text style={ms.revealName}>{inspectCard.name}</Text>
                  <Text style={ms.mutedCenter}>
                    Owned: {col[inspectCard.id] || 0}x · Duplicate sell: {MONSTER_RARITY[inspectCard.rarity].sell} coins
                  </Text>
                </View>
              </TouchableOpacity>
            </Modal>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const ms = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(5,5,8,0.88)', justifyContent: 'center', alignItems: 'center', padding: 12 },
  packSheet: { width: '100%', maxWidth: 420, backgroundColor: THEME.background, borderRadius: 18, borderWidth: 1, borderColor: THEME.border, overflow: 'hidden' },
  packHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: THEME.border },
  title: { color: THEME.text, fontFamily: FONT_DISPLAY, fontSize: 19, fontWeight: '900' },
  muted: { color: THEME.textMuted, fontSize: 12 },
  mutedCenter: { color: THEME.textMuted, fontSize: 12, textAlign: 'center', marginTop: 6 },
  centerBox: { padding: 20, alignItems: 'center' },
  scanPreview: { width: 150, height: 150, borderRadius: 16, borderWidth: 1.5, borderColor: THEME.borderStrong, backgroundColor: THEME.surface },
  scanTag: { flexDirection: 'row', alignItems: 'center', marginTop: 12, backgroundColor: withAlpha(THEME.success, 0.14), paddingVertical: 5, paddingHorizontal: 10, borderRadius: 999 },
  scanTagText: { color: THEME.success, fontSize: 12, fontWeight: '800', marginLeft: 5 },
  primaryBtn: { width: '100%', backgroundColor: THEME.accent, borderRadius: 12, paddingVertical: 13, alignItems: 'center', marginTop: 14 },
  primaryBtnText: { color: '#FFF', fontWeight: '900', fontSize: 14 },
  sellBtn: { width: '100%', backgroundColor: 'rgba(251,191,36,0.14)', borderWidth: 1, borderColor: '#FBBF24', borderRadius: 12, paddingVertical: 12, alignItems: 'center', marginTop: 10 },
  sellBtnText: { color: '#FBBF24', fontWeight: '900', fontSize: 14 },
  boosterImgWrap: { width: 230, height: 310, borderRadius: 16, overflow: 'hidden', backgroundColor: '#2B3138', borderWidth: 1.5, borderColor: '#39E639' },
  boosterImg: { width: '100%', height: '100%' },
  boosterTop: { position: 'absolute', top: 0, left: 0, right: 0, height: 18, backgroundColor: '#1E293B', borderTopLeftRadius: 16, borderTopRightRadius: 16, borderBottomWidth: 1, borderBottomColor: '#39E639' },
  boosterTitle: { color: '#FFF', fontFamily: FONT_DISPLAY, fontSize: 24, fontWeight: '900', letterSpacing: 2, marginTop: 12 },
  boosterSub: { color: '#39E639', fontSize: 10, fontWeight: '900', letterSpacing: 1.6, marginTop: 4 },
  boosterHint: { color: THEME.textMuted, fontSize: 10, fontWeight: '800', textAlign: 'center', marginTop: 14, letterSpacing: 0.9, color: '#39E639' },
  revealCard: { width: 240, backgroundColor: THEME.surface, borderRadius: 18, borderWidth: 2, padding: 14, alignItems: 'center' },
  revealTop: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardNum: { color: THEME.textMuted, fontSize: 11, fontWeight: '900', ...TABULAR_NUMS },
  rarBadge: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2 },
  rarText: { fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  revealArt: { marginVertical: 14, padding: 10, borderRadius: 14, backgroundColor: THEME.background },
  revealName: { color: THEME.text, fontFamily: FONT_DISPLAY, fontSize: 17, fontWeight: '900', textAlign: 'center' },
  doneBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.surfaceLight, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: THEME.borderStrong },
  doneBannerText: { color: THEME.text, fontWeight: '800', fontSize: 13, marginLeft: 6 },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: THEME.surfaceRaised, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: THEME.accent, borderRadius: 3 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: THEME.border, paddingVertical: 5, paddingHorizontal: 11, marginRight: 6, backgroundColor: THEME.surface },
  chipText: { color: THEME.textMuted, fontSize: 11, fontWeight: '800' },
  binderGrid: { flexDirection: 'row', flexWrap: 'wrap', padding: 10 },
  binderCellWrap: { width: '33.33%', padding: 4 },
  binderCard: { borderRadius: 12, borderWidth: 1.5, padding: 8, minHeight: 144, overflow: 'hidden', justifyContent: 'space-between' },
  binderTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  binderNum: { color: THEME.textMuted, fontSize: 9, fontWeight: '900', ...TABULAR_NUMS },
  dupBadge: { borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 },
  dupText: { color: '#FFF', fontSize: 9, fontWeight: '900', ...TABULAR_NUMS },
  binderName: { color: THEME.text, fontSize: 10, fontWeight: '800', textAlign: 'center', marginTop: 4 },
  rarityStrip: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3 },
  inspectOverlay: { flex: 1, backgroundColor: 'rgba(5,5,8,0.9)', justifyContent: 'center', alignItems: 'center', padding: 20 }
});
