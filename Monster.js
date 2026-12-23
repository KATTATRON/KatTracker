// Monster Energy Trading Cards (60-card Series 1 deck), 3-card pack opening, holo shimmer & Series 1/2 binder.
import React, { useEffect, useRef, useState } from 'react';
import {
  StyleSheet, Text, View, ScrollView, TouchableOpacity, Modal, Platform, Animated, Easing, Image
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, G, Rect, Defs, LinearGradient, Stop, Text as SvgText } from 'react-native-svg';
import { THEME, FONT_DISPLAY, TABULAR_NUMS, withAlpha } from './theme';
import { MONSTER_PACK_URI } from './MonsterPackArt';
import { SECRET_ART } from './MonsterSecretArt';
import { ART_RARE_IMAGES } from './MonsterArtRare';

export const MONSTER_PACK_COST = 50;
export const SECRET_PULL_CHANCE = 0.001; // 1 in 1000 (last slot only)
export const REWARD_SECRET_CHANCE = 0.002; // 1 in 500 in session reward packs
export const ART_RARE_CHANCE = 0.01; // 1 in 100
export const REWARD_ART_RARE_CHANCE = 0.02; // 1 in 50 in session reward packs
export const HOLO_PULL_CHANCE = 0.2; // 1 in 5 (5x rarer than normal)

export const MONSTER_RARITY = {
  secret:    { id: 'secret',    label: 'Secret Rare', color: '#EC4899', sell: 500,  weight: 0,  order: 0 },
  artrare:   { id: 'artrare',   label: 'Art Rare',    color: '#06B6D4', sell: 100,  weight: 0,  order: 0.5 },
  legendary: { id: 'legendary', label: 'Legendary',   color: '#D97706', sell: 25,   weight: 5,  order: 1 },
  epic:      { id: 'epic',      label: 'Epic',        color: '#9333EA', sell: 15,   weight: 10, order: 2 },
  rare:      { id: 'rare',      label: 'Rare',        color: '#2563EB', sell: 10,   weight: 17, order: 3 },
  uncommon:  { id: 'uncommon',  label: 'Uncommon',    color: '#16A34A', sell: 5,    weight: 28, order: 4 },
  common:    { id: 'common',    label: 'Common',      color: '#9CA3AF', sell: 2,    weight: 40, order: 5 }
};

export const cardSellPrice = (card, isHolo = false) => {
  if (!card) return 0;
  if (card.rarity === 'secret' || card.rarity === 'artrare') return MONSTER_RARITY[card.rarity].sell;
  return (MONSTER_RARITY[card.rarity]?.sell || 2) * (isHolo ? 3 : 1);
};

// Complete Series 1 deck: 57 drawn cans (Common-Legendary) + 3 Secret Rare Full-Art Titans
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
  c('056', 'Ultra Vice Guava', 'legendary', '#2DD4BF', '#FFFFFF', 'ULTRA', 'VICE GUAVA', { body2: '#EC4899' }),
  // 3 New Secret Rare Full-Art Titans (no holofoil version)
  { id: 's001', num: 'S01', name: 'Ultra White Titan', rarity: 'secret', isSecretArt: true },
  { id: 's002', num: 'S02', name: 'Ultra Vice Guava Titan', rarity: 'secret', isSecretArt: true },
  { id: 's003', num: 'S03', name: 'Mango Loco Titan', rarity: 'secret', isSecretArt: true },
  // 6 Art Rare Full-Art Cards (no holofoil version, excluded from Master Binder)
  { id: 'a001', num: 'AR01', name: 'Pacific Punch (Art Rare)', rarity: 'artrare', isSecretArt: true },
  { id: 'a002', num: 'AR02', name: 'Ultra Sunrise (Art Rare)', rarity: 'artrare', isSecretArt: true },
  { id: 'a003', num: 'AR03', name: 'Viking Berry (Art Rare)', rarity: 'artrare', isSecretArt: true },
  { id: 'a004', num: 'AR04', name: 'Ultra Black (Art Rare)', rarity: 'artrare', isSecretArt: true },
  { id: 'a005', num: 'AR05', name: 'Pipeline Punch (Art Rare)', rarity: 'artrare', isSecretArt: true },
  { id: 'a006', num: 'AR06', name: 'Lewis Hamilton (Art Rare)', rarity: 'artrare', isSecretArt: true }
];

export const NON_SECRET_CARDS = MONSTER_CARDS.filter((card) => card.rarity !== 'secret' && card.rarity !== 'artrare');
export const MAIN_COLLECTION_CARDS = MONSTER_CARDS.filter((card) => card.rarity !== 'artrare');
export const ART_RARE_CARDS = MONSTER_CARDS.filter((card) => card.rarity === 'artrare');
export const SECRET_CARDS = MONSTER_CARDS.filter((card) => card.rarity === 'secret');

export const CARD_BY_ID = {};
MONSTER_CARDS.forEach((card) => { CARD_BY_ID[card.id] = card; });

export const SORTED_MONSTER_CARDS = [...MONSTER_CARDS].sort((a, b) => {
  const ro = MONSTER_RARITY[a.rarity].order - MONSTER_RARITY[b.rarity].order;
  if (ro !== 0) return ro;
  return a.num.localeCompare(b.num);
});

export const defaultMonsterState = () => ({
  collection: {}, // { [cardId]: count } (normal + secret)
  holoCollection: {}, // { [cardId]: count } (holo versions of non-secret cards)
  soldCoins: 0,
  packsSpent: 0,
  cosmoUnlocked: false,
  adminUnlocked: false,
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
  const holoCollection = {};
  Object.keys(raw.holoCollection || {}).forEach((id) => {
    const n = parseInt(raw.holoCollection[id], 10) || 0;
    if (CARD_BY_ID[id] && CARD_BY_ID[id].rarity !== 'secret' && CARD_BY_ID[id].rarity !== 'artrare' && n > 0) holoCollection[id] = n;
  });
  return {
    collection,
    holoCollection,
    soldCoins: Math.max(0, parseInt(raw.soldCoins, 10) || 0),
    packsSpent: Math.max(0, parseInt(raw.packsSpent, 10) || 0),
    cosmoUnlocked: !!raw.cosmoUnlocked,
    adminUnlocked: !!raw.adminUnlocked,
    bonusCoins: Math.max(0, parseInt(raw.bonusCoins, 10) || 0),
    rewardPacks: Math.max(0, parseInt(raw.rewardPacks, 10) || 0)
  };
};

function rollNonSecretCard(holoChance = HOLO_PULL_CHANCE) {
  const tiers = Object.values(MONSTER_RARITY).filter((t) => t.id !== 'secret' && t.id !== 'artrare');
  const total = tiers.reduce((s, t) => s + t.weight, 0);
  let r = Math.random() * total;
  let chosen = tiers[tiers.length - 1].id;
  for (let i = 0; i < tiers.length; i += 1) {
    r -= tiers[i].weight;
    if (r <= 0) { chosen = tiers[i].id; break; }
  }
  const pool = NON_SECRET_CARDS.filter((card) => card.rarity === chosen);
  const card = pool[Math.floor(Math.random() * pool.length)] || NON_SECRET_CARDS[0];
  return { card, isHolo: Math.random() < holoChance };
}

function rollArtRare() {
  const ar = ART_RARE_CARDS[Math.floor(Math.random() * ART_RARE_CARDS.length)] || ART_RARE_CARDS[0];
  return { card: ar, isHolo: false };
}

// 3-card pack: Secrets can ONLY appear on the last slot (index 2).
// Normal pack: Art Rare 1/100, Secret 1/1000.
// Session reward pack: Art Rare 1/50, Secret 1/500, otherwise guaranteed Holofoil.
export function rollMonsterPack(isRewardPack = false) {
  const holoChance = isRewardPack ? 1 : HOLO_PULL_CHANCE;
  const artChance = isRewardPack ? REWARD_ART_RARE_CHANCE : ART_RARE_CHANCE;
  const secChance = isRewardPack ? REWARD_SECRET_CHANCE : SECRET_PULL_CHANCE;
  const rollNormalOrArt = () => (Math.random() < artChance ? rollArtRare() : rollNonSecretCard(holoChance));
  const slot1 = rollNormalOrArt();
  const slot2 = rollNormalOrArt();
  let slot3;
  if (Math.random() < secChance) {
    const sec = SECRET_CARDS[Math.floor(Math.random() * SECRET_CARDS.length)] || SECRET_CARDS[0];
    slot3 = { card: sec, isHolo: false };
  } else {
    slot3 = rollNormalOrArt();
  }
  return [slot1, slot2, slot3];
}

// ---------- Holo Shimmer Overlay ----------
export function HoloShimmer({ active = true, borderRadius = 12 }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!active) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.ease), useNativeDriver: false }),
        Animated.delay(500),
        Animated.timing(anim, { toValue: 0, duration: 0, useNativeDriver: false })
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [active]);

  if (!active) return null;
  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [-140, 220] });
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius, overflow: 'hidden' }]}>
      <Animated.View
        style={{
          position: 'absolute',
          top: -40,
          bottom: -40,
          width: 44,
          backgroundColor: 'rgba(255,255,255,0.24)',
          borderLeftWidth: 8,
          borderLeftColor: 'rgba(56,189,248,0.22)',
          borderRightWidth: 8,
          borderRightColor: 'rgba(236,72,153,0.22)',
          transform: [{ translateX }, { rotate: '22deg' }]
        }}
      />
    </View>
  );
}

// ---------- Card Art (SVG Can or Secret Rare Full Art) ----------
export function MonsterCanSvg({ card, width = 62, height = 96, dimmed = false }) {
  if (!card) return null;
  const fullUri = SECRET_ART[card.id] || ART_RARE_IMAGES[card.id];
  if (card.isSecretArt && fullUri) {
    return (
      <View style={{ width, height, borderRadius: 8, overflow: 'hidden', opacity: dimmed ? 0.22 : 1, backgroundColor: '#11161F' }}>
        <Image source={{ uri: fullUri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
      </View>
    );
  }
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
        <Path d="M18 16 L23 8 H57 L62 16 Z" fill="#CBD5E1" stroke={ink} strokeWidth="2" strokeLinejoin="round" />
        <Rect x="22" y="5" width="36" height="4" rx="2" fill="#E2E8F0" stroke={ink} strokeWidth="1.6" />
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
        {card.topBand ? <Rect x="17.5" y="17.5" width="45" height="9" fill={card.topBand} /> : null}
        {card.special === 'patriot' ? (
          <G>
            <Rect x="17.5" y="17.5" width="45" height="30" fill="#1D4ED8" />
            {[54, 68, 82, 96].map((y) => (
              <Rect key={y} x="17.5" y={y} width="45" height="7" fill="#FFFFFF" />
            ))}
          </G>
        ) : null}
        {card.special === 'rio' ? (
          <Path d="M40 26 L58 50 L40 74 L22 50 Z" fill="#FACC15" opacity="0.88" />
        ) : null}
        <Rect x="21" y="20" width="5" height="86" rx="2" fill="#FFFFFF" fillOpacity="0.16" />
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
        <Path d="M16 110 L21 116 H59 L64 110 Z" fill={rim} stroke={rimStroke} strokeWidth="2" strokeLinejoin="round" />
      </G>
    </Svg>
  );
}

// ---------- 3-Card Pack Opening Modal ----------
export function MonsterPackModal({ visible, onClose, monsterState, isRewardPack, onPackOpened, onAddCards, onSellCards }) {
  const [stage, setStage] = useState('pack'); // pack | cards | overview | done
  const [pulls, setPulls] = useState([]); // [{ uid, card, isHolo, isDup, sellPrice }]
  const [cardIdx, setCardIdx] = useState(0);
  const [overviewItems, setOverviewItems] = useState([]);
  const [doneMsg, setDoneMsg] = useState('');
  const shake = useRef(new Animated.Value(0)).current;
  const flip = useRef(new Animated.Value(0)).current;
  const secretPulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (visible) {
      setStage('pack');
      setPulls([]);
      setCardIdx(0);
      setOverviewItems([]);
      setDoneMsg('');
      shake.setValue(0);
      flip.setValue(0);
      secretPulse.setValue(1);
    }
  }, [visible]);

  const animateReveal = (isSecret) => {
    flip.setValue(0.25);
    Animated.spring(flip, { toValue: 1, friction: 6, tension: 65, useNativeDriver: false }).start();
    if (isSecret) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(secretPulse, { toValue: 1.04, duration: 420, useNativeDriver: false }),
          Animated.timing(secretPulse, { toValue: 1, duration: 420, useNativeDriver: false })
        ]),
        { iterations: 4 }
      ).start();
    } else {
      secretPulse.setValue(1);
    }
  };

  const ripOpen = () => {
    if (onPackOpened) onPackOpened();
    const raw = rollMonsterPack(isRewardPack);
    const seen = {};
    const items = raw.map((p, i) => {
      const k = `${p.card.id}:${p.isHolo ? 'h' : 'n'}`;
      const priorOwned = p.isHolo
        ? (monsterState?.holoCollection?.[p.card.id] || 0)
        : (monsterState?.collection?.[p.card.id] || 0);
      const isDup = priorOwned > 0 || !!seen[k];
      seen[k] = true;
      return {
        uid: `${i}_${p.card.id}`,
        card: p.card,
        isHolo: p.isHolo,
        isDup,
        sellPrice: cardSellPrice(p.card, p.isHolo)
      };
    });
    setPulls(items);
    setOverviewItems(items);
    setCardIdx(0);
    setStage('cards');
    animateReveal(items[0]?.card?.rarity === 'secret');
  };

  const nextCard = () => {
    if (cardIdx + 1 < pulls.length) {
      const next = cardIdx + 1;
      setCardIdx(next);
      animateReveal(pulls[next]?.card?.rarity === 'secret');
    } else {
      setStage('overview');
    }
  };

  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const onKey = (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (stage === 'pack') ripOpen();
      else if (stage === 'cards') nextCard();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, stage, cardIdx, pulls]);

  if (!visible) return null;

  const cur = pulls[cardIdx];
  const curRar = cur ? MONSTER_RARITY[cur.card.rarity] : MONSTER_RARITY.common;
  const dupItems = overviewItems.filter((it) => it.isDup);
  const dupTotalCoins = dupItems.reduce((sum, it) => sum + it.sellPrice, 0);
  const rot = shake.interpolate({ inputRange: [-1, 1], outputRange: ['-5deg', '5deg'] });

  const handleSellDuplicates = () => {
    if (!dupItems.length) return;
    if (onSellCards) onSellCards(dupItems);
    const remaining = overviewItems.filter((it) => !it.isDup);
    setOverviewItems(remaining);
    if (remaining.length === 0) {
      setDoneMsg(`Sold ${dupItems.length} duplicate${dupItems.length > 1 ? 's' : ''} for +${dupTotalCoins} coins!`);
      setStage('done');
    }
  };

  const handleAddRemaining = () => {
    if (overviewItems.length && onAddCards) onAddCards(overviewItems);
    setDoneMsg(`Added ${overviewItems.length} card${overviewItems.length > 1 ? 's' : ''} to your Collection!`);
    setStage('done');
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={ms.overlay}>
        <View style={ms.packSheet}>
          <View style={ms.packHead}>
            <Text style={ms.title}>{isRewardPack ? 'Session Reward Pack' : 'Monster Pack'}</Text>
            <TouchableOpacity onPress={onClose} style={{ padding: 6 }}>
              <Ionicons name="close" size={22} color={THEME.text} />
            </TouchableOpacity>
          </View>

          {stage === 'pack' ? (
            <View style={ms.centerBox}>
              <TouchableOpacity onPress={ripOpen} activeOpacity={0.9} style={{ alignItems: 'center' }}>
                <Animated.View style={[ms.boosterImgWrap, isRewardPack && { borderColor: '#38BDF8' }, { transform: [{ rotate: rot }] }]}>
                  <Image source={{ uri: MONSTER_PACK_URI }} style={ms.boosterImg} resizeMode="contain" />
                  {isRewardPack ? <HoloShimmer active borderRadius={14} /> : null}
                </Animated.View>
                <Text style={ms.boosterHint}>
                  {isRewardPack ? 'ALL HOLO / SECRET PACK · TAP TO RIP OPEN' : '3 CARDS · TAP OR PRESS ENTER TO RIP OPEN'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {stage === 'cards' && cur ? (
            <View style={ms.centerBox}>
              <Text style={[ms.mutedCenter, { marginTop: 0, marginBottom: 10, fontWeight: '800' }]}>
                Card {cardIdx + 1} of {pulls.length} · Tap card for next
              </Text>
              {cur.card.rarity === 'secret' ? (
                <View style={ms.secretBanner}>
                  <Ionicons name="sparkles" size={14} color="#EC4899" />
                  <Text style={ms.secretBannerText}>SECRET RARE PULL!</Text>
                  <Ionicons name="sparkles" size={14} color="#EC4899" />
                </View>
              ) : null}
              <View style={ms.stackWrap}>
                {cardIdx + 2 < pulls.length ? <View style={[ms.stackBack, { top: 12, transform: [{ scale: 0.92 }] }]} /> : null}
                {cardIdx + 1 < pulls.length ? <View style={[ms.stackBack, { top: 6, transform: [{ scale: 0.96 }] }]} /> : null}
                <TouchableOpacity activeOpacity={0.92} onPress={nextCard}>
                  <Animated.View
                    style={[
                      ms.revealCard,
                      {
                        borderColor: curRar.color,
                        backgroundColor: cur.card.rarity === 'secret' ? '#1A0E24' : THEME.surface,
                        transform: [{ scale: Animated.multiply(flip, secretPulse) }]
                      }
                    ]}
                  >
                    <View style={ms.revealTop}>
                      <Text style={ms.cardNum}>#{cur.card.num}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        {cur.isHolo ? (
                          <View style={ms.holoBadge}><Text style={ms.holoBadgeText}>HOLO</Text></View>
                        ) : null}
                        <View style={[ms.rarBadge, { backgroundColor: withAlpha(curRar.color, 0.18), borderColor: curRar.color }]}>
                          <Text style={[ms.rarText, { color: curRar.color }]}>{curRar.label.toUpperCase()}</Text>
                        </View>
                      </View>
                    </View>
                    <View style={[ms.revealArt, cur.card.isSecretArt && { padding: 4, backgroundColor: 'transparent' }]}>
                      <MonsterCanSvg
                        card={cur.card}
                        width={cur.card.isSecretArt ? 148 : 96}
                        height={cur.card.isSecretArt ? 204 : 148}
                      />
                    </View>
                    <Text style={ms.revealName}>{cur.card.name}</Text>
                    <Text style={[ms.mutedCenter, { color: cur.isDup ? THEME.textMuted : THEME.success, fontWeight: '800' }]}>
                      {cur.isDup ? `Duplicate · Worth ${cur.sellPrice} coins` : 'NEW CARD!'}
                    </Text>
                    <HoloShimmer active={cur.isHolo || cur.card.rarity === 'secret'} borderRadius={16} />
                  </Animated.View>
                </TouchableOpacity>
              </View>
              <TouchableOpacity style={ms.primaryBtn} onPress={nextCard} activeOpacity={0.85}>
                <Text style={ms.primaryBtnText}>{cardIdx + 1 < pulls.length ? 'Next Card' : 'View Pack Summary'}</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {stage === 'overview' ? (
            <View style={{ padding: 16 }}>
              <Text style={[ms.title, { fontSize: 16, textAlign: 'center' }]}>Pack Overview</Text>
              <Text style={[ms.mutedCenter, { marginBottom: 14 }]}>
                Add everything to your binder or sell duplicates for coins
              </Text>
              <View style={ms.overviewRow}>
                {overviewItems.map((it) => {
                  const r = MONSTER_RARITY[it.card.rarity];
                  return (
                    <View key={it.uid} style={[ms.overviewCard, { borderColor: r.color }]}>
                      <View style={ms.binderTop}>
                        <Text style={ms.binderNum}>#{it.card.num}</Text>
                        {it.isHolo ? <View style={ms.holoMini}><Text style={ms.holoMiniText}>H</Text></View> : null}
                      </View>
                      <View style={{ alignItems: 'center', marginVertical: 6 }}>
                        <MonsterCanSvg
                          card={it.card}
                          width={it.card.isSecretArt ? 64 : 52}
                          height={it.card.isSecretArt ? 88 : 80}
                        />
                      </View>
                      <Text style={ms.binderName} numberOfLines={2}>{it.card.name}</Text>
                      <Text style={{ color: it.isDup ? '#FBBF24' : THEME.success, fontSize: 9, fontWeight: '900', textAlign: 'center', marginTop: 4 }}>
                        {it.isDup ? `DUP +${it.sellPrice}` : 'NEW'}
                      </Text>
                      <HoloShimmer active={it.isHolo || it.card.rarity === 'secret'} borderRadius={11} />
                    </View>
                  );
                })}
              </View>

              <TouchableOpacity style={[ms.primaryBtn, { marginTop: 16 }]} onPress={handleAddRemaining} activeOpacity={0.85}>
                <Text style={ms.primaryBtnText}>
                  Add {overviewItems.length === 1 ? 'Card' : `All (${overviewItems.length})`} to Collection
                </Text>
              </TouchableOpacity>

              {dupItems.length > 0 ? (
                <TouchableOpacity style={ms.sellBtn} onPress={handleSellDuplicates} activeOpacity={0.85}>
                  <Text style={ms.sellBtnText}>
                    Sell {dupItems.length} Duplicate{dupItems.length > 1 ? 's' : ''} (+{dupTotalCoins} coins)
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          {stage === 'done' ? (
            <View style={ms.centerBox}>
              <Ionicons name="checkmark-circle" size={44} color={THEME.success} />
              <Text style={[ms.title, { marginTop: 10, textAlign: 'center' }]}>{doneMsg}</Text>
              <TouchableOpacity style={[ms.primaryBtn, { marginTop: 18 }]} onPress={onClose} activeOpacity={0.85}>
                <Text style={ms.primaryBtnText}>Done</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

// ---------- Series Picker + Binder Modal ----------
export function MonsterBinderModal({ visible, onClose, monsterState }) {
  const [seriesView, setSeriesView] = useState('picker'); // picker | s1
  const [series2Msg, setSeries2Msg] = useState('');
  const [foilMode, setFoilMode] = useState('normal'); // normal | holo
  const [rarityFilter, setRarityFilter] = useState('all');
  const [inspectItem, setInspectItem] = useState(null);

  useEffect(() => {
    if (visible) {
      setSeriesView('picker');
      setSeries2Msg('');
    }
  }, [visible]);

  if (!visible) return null;

  const col = monsterState?.collection || {};
  const holoCol = monsterState?.holoCollection || {};
  const normalOwnedUnique = Object.keys(col).filter((id) => col[id] > 0).length;
  const holoOwnedUnique = Object.keys(holoCol).filter((id) => holoCol[id] > 0).length;

  const activeMap = foilMode === 'holo' ? holoCol : col;
  const pool = foilMode === 'holo' ? NON_SECRET_CARDS : MONSTER_CARDS;
  const rarityOrder = foilMode === 'holo'
    ? ['legendary', 'epic', 'rare', 'uncommon', 'common']
    : ['secret', 'artrare', 'legendary', 'epic', 'rare', 'uncommon', 'common'];

  const visibleSections = rarityOrder.filter((r) => rarityFilter === 'all' || rarityFilter === r);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={ms.overlay}>
        <View style={[ms.packSheet, { height: '94%', maxWidth: 460 }]}>
          <View style={ms.packHead}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              {seriesView === 's1' ? (
                <TouchableOpacity onPress={() => setSeriesView('picker')} style={{ paddingRight: 8 }}>
                  <Ionicons name="chevron-back" size={22} color={THEME.text} />
                </TouchableOpacity>
              ) : null}
              <View>
                <Text style={ms.title}>{seriesView === 'picker' ? 'Monster Collection' : 'Series 1 Binder'}</Text>
                <Text style={ms.muted}>
                  {seriesView === 'picker'
                    ? 'Choose a card series'
                    : `${foilMode === 'holo' ? holoOwnedUnique : normalOwnedUnique}/${pool.length} ${foilMode === 'holo' ? 'holofoils' : 'cards'} collected`}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={{ padding: 6 }}>
              <Ionicons name="close" size={24} color={THEME.text} />
            </TouchableOpacity>
          </View>

          {seriesView === 'picker' ? (
            <View style={{ padding: 16 }}>
              <TouchableOpacity
                style={ms.seriesCard}
                activeOpacity={0.85}
                onPress={() => { setSeries2Msg(''); setSeriesView('s1'); }}
              >
                <View style={ms.seriesIcon}><Ionicons name="flash" size={24} color="#39E639" /></View>
                <View style={{ flex: 1 }}>
                  <Text style={ms.title}>Series 1 · Original & Titans</Text>
                  <Text style={[ms.muted, { marginTop: 3 }]}>
                    {normalOwnedUnique}/{MONSTER_CARDS.length} normal · {holoOwnedUnique}/{NON_SECRET_CARDS.length} holo
                  </Text>
                  <View style={[ms.progressTrack, { marginTop: 8 }]}>
                    <View style={[ms.progressFill, { width: `${(normalOwnedUnique / MONSTER_CARDS.length) * 100}%`, backgroundColor: '#39E639' }]} />
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={20} color={THEME.textMuted} style={{ marginLeft: 8 }} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[ms.seriesCard, { opacity: 0.72 }]}
                activeOpacity={0.85}
                onPress={() => setSeries2Msg('Series 2 is coming soon!')}
              >
                <View style={[ms.seriesIcon, { backgroundColor: THEME.surfaceRaised, borderColor: THEME.border }]}>
                  <Ionicons name="lock-closed" size={22} color={THEME.textMuted} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={ms.title}>Series 2</Text>
                    <View style={ms.comingSoonPill}><Text style={ms.comingSoonText}>COMING SOON</Text></View>
                  </View>
                  <Text style={[ms.muted, { marginTop: 3 }]}>New Monster flavors & full-art cards</Text>
                </View>
              </TouchableOpacity>

              {series2Msg ? (
                <Text style={[ms.mutedCenter, { color: THEME.accent, fontWeight: '800', marginTop: 8 }]}>{series2Msg}</Text>
              ) : null}
            </View>
          ) : (
            <>
              <View style={{ paddingHorizontal: 14, paddingTop: 10 }}>
                <View style={ms.foilToggle}>
                  {['normal', 'holo'].map((m) => (
                    <TouchableOpacity
                      key={m}
                      style={[ms.foilBtn, foilMode === m && ms.foilBtnActive]}
                      onPress={() => { setFoilMode(m); if (m === 'holo' && (rarityFilter === 'secret' || rarityFilter === 'artrare')) setRarityFilter('all'); }}
                    >
                      <Text style={[ms.foilBtnText, foilMode === m && { color: THEME.text }]}>
                        {m === 'normal' ? 'Normal' : 'Holofoil'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10, flexGrow: 0 }}>
                  {['all', ...rarityOrder].map((f) => {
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

              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 10, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
                {visibleSections.map((rKey) => {
                  const r = MONSTER_RARITY[rKey];
                  const secCards = pool.filter((card) => card.rarity === rKey).sort((a, b) => a.num.localeCompare(b.num));
                  const secOwned = secCards.filter((card) => (activeMap[card.id] || 0) > 0).length;
                  return (
                    <View key={rKey} style={{ marginBottom: 14 }}>
                      <View style={ms.sectionHead}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <View style={[ms.sectionDot, { backgroundColor: r.color }]} />
                          <Text style={[ms.sectionTitle, { color: r.color }]}>{r.label.toUpperCase()}</Text>
                        </View>
                        <Text style={ms.sectionCount}>{secOwned}/{secCards.length}</Text>
                      </View>
                      <View style={ms.binderGrid}>
                        {secCards.map((card) => {
                          const count = activeMap[card.id] || 0;
                          const owned = count > 0;
                          const isHolo = foilMode === 'holo';
                          return (
                            <View key={card.id} style={ms.binderCellWrap}>
                              <TouchableOpacity
                                activeOpacity={owned ? 0.8 : 1}
                                onPress={() => owned && setInspectItem({ card, isHolo })}
                                style={[
                                  ms.binderCard,
                                  owned
                                    ? { borderColor: r.color, backgroundColor: withAlpha(r.color, 0.1) }
                                    : { borderColor: THEME.border, backgroundColor: THEME.surface, opacity: 0.45 }
                                ]}
                              >
                                <View style={ms.binderTop}>
                                  <Text style={ms.binderNum}>#{card.num}</Text>
                                  {count > 1 ? (
                                    <View style={[ms.dupBadge, { backgroundColor: r.color }]}>
                                      <Text style={ms.dupText}>{count}x</Text>
                                    </View>
                                  ) : isHolo && owned ? (
                                    <View style={ms.holoMini}><Text style={ms.holoMiniText}>H</Text></View>
                                  ) : null}
                                </View>
                                <View style={{ alignItems: 'center', marginVertical: 4 }}>
                                  <MonsterCanSvg
                                    card={card}
                                    width={card.isSecretArt ? 64 : 50}
                                    height={card.isSecretArt ? 88 : 78}
                                    dimmed={!owned}
                                  />
                                </View>
                                <Text style={[ms.binderName, !owned && { color: THEME.textMuted }]} numberOfLines={2}>
                                  {owned ? card.name : '???'}
                                </Text>
                                <View style={[ms.rarityStrip, { backgroundColor: r.color }]} />
                                {owned && isHolo ? <HoloShimmer active borderRadius={11} /> : null}
                              </TouchableOpacity>
                            </View>
                          );
                        })}
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            </>
          )}

          {inspectItem ? (
            <Modal visible transparent animationType="fade" onRequestClose={() => setInspectItem(null)}>
              <TouchableOpacity style={ms.inspectOverlay} activeOpacity={1} onPress={() => setInspectItem(null)}>
                <View style={[ms.revealCard, { borderColor: MONSTER_RARITY[inspectItem.card.rarity].color }]}>
                  <View style={ms.revealTop}>
                    <Text style={ms.cardNum}>#{inspectItem.card.num}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      {inspectItem.isHolo ? <View style={ms.holoBadge}><Text style={ms.holoBadgeText}>HOLO</Text></View> : null}
                      <View style={[ms.rarBadge, { borderColor: MONSTER_RARITY[inspectItem.card.rarity].color, backgroundColor: withAlpha(MONSTER_RARITY[inspectItem.card.rarity].color, 0.18) }]}>
                        <Text style={[ms.rarText, { color: MONSTER_RARITY[inspectItem.card.rarity].color }]}>
                          {MONSTER_RARITY[inspectItem.card.rarity].label.toUpperCase()}
                        </Text>
                      </View>
                    </View>
                  </View>
                  <View style={[ms.revealArt, inspectItem.card.isSecretArt && { padding: 4, backgroundColor: 'transparent' }]}>
                    <MonsterCanSvg
                      card={inspectItem.card}
                      width={inspectItem.card.isSecretArt ? 176 : 104}
                      height={inspectItem.card.isSecretArt ? 242 : 160}
                    />
                  </View>
                  <Text style={ms.revealName}>{inspectItem.card.name}</Text>
                  <Text style={ms.mutedCenter}>
                    Owned: {activeMap[inspectItem.card.id] || 0}x · Duplicate sell: {cardSellPrice(inspectItem.card, inspectItem.isHolo)} coins
                  </Text>
                  <HoloShimmer active={inspectItem.isHolo || inspectItem.card.rarity === 'secret'} borderRadius={16} />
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
  title: { color: THEME.text, fontFamily: FONT_DISPLAY, fontSize: 18, fontWeight: '900' },
  muted: { color: THEME.textMuted, fontSize: 12 },
  mutedCenter: { color: THEME.textMuted, fontSize: 12, textAlign: 'center', marginTop: 6 },
  centerBox: { padding: 20, alignItems: 'center' },
  primaryBtn: { width: '100%', backgroundColor: THEME.accent, borderRadius: 12, paddingVertical: 13, alignItems: 'center', marginTop: 14 },
  primaryBtnText: { color: '#FFF', fontWeight: '900', fontSize: 14 },
  sellBtn: { width: '100%', backgroundColor: 'rgba(251,191,36,0.14)', borderWidth: 1, borderColor: '#FBBF24', borderRadius: 12, paddingVertical: 12, alignItems: 'center', marginTop: 10 },
  sellBtnText: { color: '#FBBF24', fontWeight: '900', fontSize: 14 },
  boosterImgWrap: { width: 230, height: 310, borderRadius: 16, overflow: 'hidden', backgroundColor: '#2B3138', borderWidth: 1.5, borderColor: '#39E639' },
  boosterImg: { width: '100%', height: '100%' },
  boosterHint: { color: '#39E639', fontSize: 10, fontWeight: '900', textAlign: 'center', marginTop: 14, letterSpacing: 0.9 },
  stackWrap: { position: 'relative', alignItems: 'center', justifyContent: 'center', paddingBottom: 14 },
  stackBack: { position: 'absolute', width: 244, height: 290, borderRadius: 18, backgroundColor: THEME.surfaceLight, borderWidth: 1, borderColor: THEME.borderStrong },
  secretBanner: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(236,72,153,0.16)', borderWidth: 1, borderColor: '#EC4899', borderRadius: 999, paddingVertical: 4, paddingHorizontal: 12, marginBottom: 10 },
  secretBannerText: { color: '#EC4899', fontSize: 11, fontWeight: '900', letterSpacing: 1, marginHorizontal: 6 },
  revealCard: { width: 248, backgroundColor: THEME.surface, borderRadius: 18, borderWidth: 2, padding: 14, alignItems: 'center', overflow: 'hidden' },
  revealTop: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardNum: { color: THEME.textMuted, fontSize: 11, fontWeight: '900', ...TABULAR_NUMS },
  rarBadge: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2 },
  rarText: { fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  holoBadge: { backgroundColor: 'rgba(56,189,248,0.2)', borderWidth: 1, borderColor: '#38BDF8', borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2, marginRight: 5 },
  holoBadgeText: { color: '#38BDF8', fontSize: 8, fontWeight: '900', letterSpacing: 0.8 },
  holoMini: { backgroundColor: 'rgba(56,189,248,0.22)', borderWidth: 1, borderColor: '#38BDF8', borderRadius: 5, paddingHorizontal: 4, paddingVertical: 1 },
  holoMiniText: { color: '#38BDF8', fontSize: 8, fontWeight: '900' },
  revealArt: { marginVertical: 12, padding: 10, borderRadius: 14, backgroundColor: THEME.background },
  revealName: { color: THEME.text, fontFamily: FONT_DISPLAY, fontSize: 17, fontWeight: '900', textAlign: 'center' },
  overviewRow: { flexDirection: 'row', marginHorizontal: -4 },
  overviewCard: { flex: 1, marginHorizontal: 4, backgroundColor: THEME.surface, borderRadius: 12, borderWidth: 1.5, padding: 8, overflow: 'hidden', justifyContent: 'space-between' },
  seriesCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: THEME.surface, borderRadius: 14, borderWidth: 1, borderColor: THEME.borderStrong, padding: 14, marginBottom: 12 },
  seriesIcon: { width: 46, height: 46, borderRadius: 12, backgroundColor: THEME.accentMuted, borderWidth: 1, borderColor: THEME.accent, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  comingSoonPill: { backgroundColor: THEME.surfaceRaised, borderWidth: 1, borderColor: THEME.borderStrong, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2, marginLeft: 8 },
  comingSoonText: { color: THEME.textMuted, fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  foilToggle: { flexDirection: 'row', backgroundColor: THEME.surfaceLight, borderRadius: 10, padding: 3, borderWidth: 1, borderColor: THEME.border },
  foilBtn: { flex: 1, paddingVertical: 7, borderRadius: 8, alignItems: 'center' },
  foilBtnActive: { backgroundColor: THEME.surfaceRaised, borderWidth: 1, borderColor: THEME.borderStrong },
  foilBtnText: { color: THEME.textMuted, fontSize: 12, fontWeight: '800' },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 6, marginBottom: 6, marginTop: 4 },
  sectionDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  sectionTitle: { fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  sectionCount: { color: THEME.textMuted, fontSize: 11, fontWeight: '800', ...TABULAR_NUMS },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: THEME.surfaceRaised, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: THEME.accent, borderRadius: 3 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: THEME.border, paddingVertical: 5, paddingHorizontal: 11, marginRight: 6, backgroundColor: THEME.surface },
  chipText: { color: THEME.textMuted, fontSize: 11, fontWeight: '800' },
  binderGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  binderCellWrap: { width: '33.33%', padding: 4 },
  binderCard: { borderRadius: 12, borderWidth: 1.5, padding: 8, minHeight: 146, overflow: 'hidden', justifyContent: 'space-between' },
  binderTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  binderNum: { color: THEME.textMuted, fontSize: 9, fontWeight: '900', ...TABULAR_NUMS },
  dupBadge: { borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 },
  dupText: { color: '#FFF', fontSize: 9, fontWeight: '900', ...TABULAR_NUMS },
  binderName: { color: THEME.text, fontSize: 10, fontWeight: '800', textAlign: 'center', marginTop: 4 },
  rarityStrip: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3 },
  inspectOverlay: { flex: 1, backgroundColor: 'rgba(5,5,8,0.9)', justifyContent: 'center', alignItems: 'center', padding: 20 }
});
