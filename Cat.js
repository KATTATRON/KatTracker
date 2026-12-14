// Kat companion: SVG cat (skins, moods, cosmetics) + coin economy helpers.
// Everything is drawn with react-native-svg so it scales crisply on any screen.
import React, { useRef } from 'react';
import { View, Animated, TouchableWithoutFeedback } from 'react-native';
import Svg, { Path, G, Circle, Ellipse, Line, Rect, Defs, LinearGradient, Stop, ClipPath, Text as SvgText } from 'react-native-svg';

const INK = '#23232F';
const st = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' };

// ---------- rarity + economy ----------
export const RARITY = {
  common: { label: 'Common', color: '#9AA6B8' },
  uncommon: { label: 'Uncommon', color: '#4ADE80' },
  rare: { label: 'Rare', color: '#60A5FA' },
  epic: { label: 'Epic', color: '#C084FC' },
  legendary: { label: 'Legendary', color: '#FBBF24' }
};

// Coins paid out when you reach a level. Rises with level so later levels feel better.
// L2 = 25, L5 = 40, L10 = 65, L20 = 115, L30 = 165.
export const coinsForLevel = (level) => (level <= 1 ? 0 : 15 + 5 * level);
export const totalCoinsEarned = (level) => {
  let t = 0;
  for (let l = 2; l <= level; l += 1) t += coinsForLevel(l);
  return t;
};

export const MOODS = ['happy', 'excited', 'calm', 'sleepy', 'grumpy'];

// ---------- skins ----------
// body / patch colours, plus pattern style. `eye` + `pupil` allow slit-eyed dark cats.
export const SKINS = {
  classic: { name: 'Snowy', price: 0, rarity: 'common', body: '#FFFFFF', patch: '#9BD0F0', ear: '#F9A8C0', pattern: 'patch', eye: INK },
  mocha: { name: 'Mocha', price: 70, rarity: 'common', body: '#C9976B', patch: '#8E5F3C', ear: '#F2B4A0', pattern: 'patch', eye: INK },
  smoky: { name: 'Smoky', price: 80, rarity: 'common', body: '#C3C9D3', patch: '#8D95A6', ear: '#F2AFC0', pattern: 'patch', eye: INK },
  biscuit: { name: 'Biscuit', price: 90, rarity: 'common', body: '#FFF0CE', patch: '#F2BE74', ear: '#F9A8A8', pattern: 'patch', eye: INK },
  sakura: { name: 'Sakura', price: 150, rarity: 'uncommon', body: '#FFE3EC', patch: '#FFB1CB', ear: '#FF8FB1', pattern: 'patch', eye: INK },
  matcha: { name: 'Matcha', price: 150, rarity: 'uncommon', body: '#E2F6E8', patch: '#92D8AB', ear: '#F5AFC0', pattern: 'patch', eye: INK },
  tabby: { name: 'Tabby', price: 180, rarity: 'uncommon', body: '#F7A94F', patch: '#D9772A', ear: '#F9B0B0', pattern: 'stripes', eye: INK },
  browntabby: { name: 'Brown Tabby', price: 120, rarity: 'uncommon', body: '#9B8065', patch: '#362B22', ear: '#E8A898', pattern: 'stripes', eye: '#7AC74F', pupil: true },
  bicolor: { name: 'Tabby & White', price: 140, rarity: 'uncommon', body: '#FFFFFF', patch: '#6B5B4B', patch2: '#2E2620', ear: '#F9A8C0', earOuter: '#6B5B4B', pattern: 'bicolor', eye: INK },
  siamese: { name: 'Siamese', price: 200, rarity: 'uncommon', body: '#F6E8D2', patch: '#6F5446', ear: '#C79A8E', pattern: 'points', eye: '#5BA8F0', pupil: true },
  midnight: { name: 'Midnight', price: 320, rarity: 'rare', body: '#454A58', patch: '#2A2E39', ear: '#E58CA6', pattern: 'stripes', eye: '#FFD84A', pupil: true, outline: '#14151C' },
  frost: { name: 'Frost', price: 340, rarity: 'rare', body: '#E3F4FF', patch: '#8CD0FF', ear: '#BCE3FF', pattern: 'stars', eye: INK },
  magma: { name: 'Magma', price: 380, rarity: 'rare', body: '#FF7043', patch: '#7E2412', ear: '#FFC285', pattern: 'stripes', eye: '#FFE066', pupil: true },
  calico: { name: 'Calico', price: 420, rarity: 'rare', body: '#FFFFFF', patch: '#F29A3A', patch2: '#3A3A46', ear: '#F9A8C0', pattern: 'calico', eye: INK },
  galaxy: { name: 'Galaxy', price: 800, rarity: 'epic', body: '#3E2C73', patch: '#7B5BE0', ear: '#E88BD6', pattern: 'stars', eye: '#8DF0FF', pupil: true, outline: '#1B1238' },
  cyber: { name: 'Cyber', price: 850, rarity: 'epic', body: '#1F2B47', patch: '#00E5FF', ear: '#FF4FD8', pattern: 'stripes', eye: '#00E5FF', pupil: true, outline: '#0A1020' },
  golden: { name: 'Golden', price: 2200, rarity: 'legendary', body: '#FFD65C', patch: '#F5A524', ear: '#FFB6B6', pattern: 'stars', eye: INK, outline: '#6B4A0B' }
};

// ---------- hats (slot: head) ----------
const HATS = {
  cap: (
    <G>
      <Path d="M66 54 C66 24 134 24 134 54 Z" fill="#E5484D" {...st} />
      <Path d="M114 54 L154 57 C154 65 122 65 112 61 Z" fill="#B8353A" {...st} />
      <Circle cx="100" cy="29" r="3.5" fill="#B8353A" />
    </G>
  ),
  beanie: (
    <G>
      <Path d="M65 54 C65 20 135 20 135 54 Z" fill="#4C8DFF" {...st} />
      <Rect x="62" y="48" width="76" height="13" rx="6" fill="#2F6FE0" {...st} />
      <Circle cx="100" cy="19" r="8" fill="#FFFFFF" {...st} />
    </G>
  ),
  headband: (
    <G>
      <Path d="M47 70 C72 58 128 58 153 70 L151 82 C128 70 72 70 49 82 Z" fill="#FF4D6D" {...st} />
      <Path d="M153 74 L168 68 M153 76 L170 82" stroke="#FF4D6D" strokeWidth="5" strokeLinecap="round" />
    </G>
  ),
  party: (
    <G>
      <Path d="M78 52 L100 4 L122 52 Z" fill="#FFC400" {...st} />
      <Path d="M86 36 L114 36 M82 46 L118 46" stroke="#FF4D9A" strokeWidth="4" />
      <Circle cx="100" cy="5" r="5" fill="#FF4D9A" {...st} />
    </G>
  ),
  headphones: (
    <G>
      <Path d="M52 84 C46 30 154 30 148 84" fill="none" stroke={INK} strokeWidth="11" strokeLinecap="round" />
      <Path d="M52 84 C46 30 154 30 148 84" fill="none" stroke="#7C5CFF" strokeWidth="6" strokeLinecap="round" />
      <Rect x="40" y="70" width="17" height="30" rx="8" fill="#FF6B35" {...st} />
      <Rect x="143" y="70" width="17" height="30" rx="8" fill="#FF6B35" {...st} />
    </G>
  ),
  chef: (
    <G>
      <Circle cx="82" cy="32" r="14" fill="#FFFFFF" {...st} />
      <Circle cx="118" cy="32" r="14" fill="#FFFFFF" {...st} />
      <Circle cx="100" cy="24" r="16" fill="#FFFFFF" {...st} />
      <Rect x="76" y="34" width="48" height="22" rx="3" fill="#FFFFFF" {...st} />
      <Rect x="79" y="30" width="42" height="12" fill="#FFFFFF" />
      <Line x1="90" y1="42" x2="90" y2="54" stroke="#D9DEE8" strokeWidth="2" />
      <Line x1="110" y1="42" x2="110" y2="54" stroke="#D9DEE8" strokeWidth="2" />
    </G>
  ),
  cowboy: (
    <G>
      <Path d="M76 52 C72 26 128 26 124 52 Z" fill="#A9703F" {...st} />
      <Path d="M40 52 C54 66 146 66 160 52 C150 56 138 52 124 52 L76 52 C62 52 50 56 40 52 Z" fill="#8A5A30" {...st} />
      <Path d="M77 46 L123 46" stroke="#4A2E16" strokeWidth="5" />
    </G>
  ),
  pirate: (
    <G>
      <Path d="M52 56 C64 18 136 18 148 56 C124 46 76 46 52 56 Z" fill="#2B2F3A" {...st} />
      <Path d="M52 56 C44 52 40 46 42 40 C50 42 54 46 58 50 Z M148 56 C156 52 160 46 158 40 C150 42 146 46 142 50 Z" fill="#2B2F3A" {...st} />
      <Circle cx="100" cy="36" r="6" fill="#F4F4F8" />
      <Path d="M94 44 L106 44" stroke="#F4F4F8" strokeWidth="2.5" />
    </G>
  ),
  tophat: (
    <G>
      <Rect x="76" y="10" width="48" height="42" rx="4" fill="#23232F" stroke="#000" strokeWidth="3" strokeLinejoin="round" />
      <Rect x="76" y="38" width="48" height="9" fill="#E5484D" />
      <Ellipse cx="100" cy="52" rx="42" ry="7" fill="#23232F" stroke="#000" strokeWidth="3" />
    </G>
  ),
  viking: (
    <G>
      <Path d="M72 46 C50 46 44 30 46 16 C54 30 62 34 74 36 Z" fill="#F4ECD8" {...st} />
      <Path d="M128 46 C150 46 156 30 154 16 C146 30 138 34 126 36 Z" fill="#F4ECD8" {...st} />
      <Path d="M67 56 C67 26 133 26 133 56 Z" fill="#9AA3B5" {...st} />
      <Rect x="66" y="46" width="68" height="8" rx="3" fill="#6C7589" {...st} />
    </G>
  ),
  wizard: (
    <G>
      <Path d="M70 54 L100 6 L112 2 L130 54 Z" fill="#5B3FD1" {...st} />
      <Ellipse cx="100" cy="54" rx="46" ry="8" fill="#4A31B0" {...st} />
      <Path d="M96 30 l3 6 6 1 -4.5 4 1.5 6 -6 -3.5 -6 3.5 1.5 -6 -4.5 -4 6 -1 Z" fill="#FFD84A" />
    </G>
  ),
  halo: (
    <G>
      <Ellipse cx="100" cy="18" rx="26" ry="7" fill="none" stroke="#B8860B" strokeWidth="9" />
      <Ellipse cx="100" cy="18" rx="26" ry="7" fill="none" stroke="#FFE066" strokeWidth="5" />
    </G>
  ),
  crown: (
    <G>
      <Path d="M70 54 L68 22 L86 36 L100 14 L114 36 L132 22 L130 54 Z" fill="#FFCF33" {...st} />
      <Circle cx="100" cy="30" r="4" fill="#E5484D" />
      <Circle cx="82" cy="45" r="3" fill="#4C8DFF" />
      <Circle cx="118" cy="45" r="3" fill="#2FD27A" />
    </G>
  )
};

// ---------- face items (slot: face) ----------
const FACES = {
  round: (
    <G fill="none">
      <Circle cx="76" cy="92" r="16" stroke={INK} strokeWidth="3.5" fill="rgba(180,220,255,0.25)" />
      <Circle cx="124" cy="92" r="16" stroke={INK} strokeWidth="3.5" fill="rgba(180,220,255,0.25)" />
      <Path d="M92 90 Q100 84 108 90" stroke={INK} strokeWidth="3.5" />
    </G>
  ),
  sunglasses: (
    <G>
      <Path d="M56 80 H94 V98 Q94 108 82 108 H68 Q56 108 56 96 Z" fill="#14151C" {...st} />
      <Path d="M106 80 H144 V96 Q144 108 132 108 H118 Q106 108 106 98 Z" fill="#14151C" {...st} />
      <Path d="M94 86 H106" stroke={INK} strokeWidth="4" />
      <Path d="M62 86 L70 86 M112 86 L120 86" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="3" />
    </G>
  ),
  pixel: (
    <G>
      <Rect x="54" y="82" width="92" height="9" fill="#14151C" />
      <Rect x="58" y="91" width="36" height="9" fill="#14151C" />
      <Rect x="106" y="91" width="36" height="9" fill="#14151C" />
      <Rect x="66" y="100" width="20" height="8" fill="#14151C" />
      <Rect x="114" y="100" width="20" height="8" fill="#14151C" />
      <Rect x="60" y="84" width="10" height="3" fill="#FFFFFF" fillOpacity="0.5" />
    </G>
  ),
  heart: (
    <G>
      <Path d="M76 106 C54 90 60 74 72 78 C75 79 76 82 76 82 C76 82 77 79 80 78 C92 74 98 90 76 106 Z" fill="#FF4D7D" {...st} />
      <Path d="M124 106 C102 90 108 74 120 78 C123 79 124 82 124 82 C124 82 125 79 128 78 C140 74 146 90 124 106 Z" fill="#FF4D7D" {...st} />
      <Path d="M96 88 H104" stroke={INK} strokeWidth="3.5" />
    </G>
  ),
  eyepatch: (
    <G>
      <Path d="M44 70 L156 82" stroke={INK} strokeWidth="3.5" />
      <Ellipse cx="76" cy="92" rx="17" ry="16" fill="#1B1C25" {...st} />
    </G>
  ),
  monocle: (
    <G>
      <Circle cx="124" cy="92" r="17" fill="rgba(200,230,255,0.25)" stroke="#E0A81F" strokeWidth="4" />
      <Path d="M138 104 C150 120 148 140 140 156" fill="none" stroke="#E0A81F" strokeWidth="2.5" />
    </G>
  ),
  glasses3d: (
    <G>
      <Rect x="56" y="80" width="40" height="26" rx="6" fill="#FF3B3B" fillOpacity="0.8" {...st} />
      <Rect x="104" y="80" width="40" height="26" rx="6" fill="#2EA8FF" fillOpacity="0.8" {...st} />
      <Path d="M96 90 H104" stroke={INK} strokeWidth="4" />
    </G>
  )
};

// ---------- neck items (slot: neck) ----------
const NECKS = {
  bandana: (
    <G>
      <Path d="M68 126 Q100 144 132 126 L100 164 Z" fill="#E5484D" {...st} />
      <Circle cx="92" cy="138" r="2.2" fill="#FFFFFF" />
      <Circle cx="108" cy="138" r="2.2" fill="#FFFFFF" />
      <Circle cx="100" cy="150" r="2.2" fill="#FFFFFF" />
    </G>
  ),
  bell: (
    <G>
      <Path d="M68 126 Q100 144 132 126" fill="none" stroke={INK} strokeWidth="10" strokeLinecap="round" />
      <Path d="M68 126 Q100 144 132 126" fill="none" stroke="#E5484D" strokeWidth="5" strokeLinecap="round" />
      <Circle cx="100" cy="143" r="7" fill="#FFCF33" {...st} />
      <Path d="M97 143 H103" stroke={INK} strokeWidth="2" />
    </G>
  ),
  bowtie: (
    <G>
      <Path d="M100 138 L78 126 L78 150 Z" fill="#7C5CFF" {...st} />
      <Path d="M100 138 L122 126 L122 150 Z" fill="#7C5CFF" {...st} />
      <Circle cx="100" cy="138" r="5" fill="#5A3FD1" {...st} />
    </G>
  ),
  scarf: (
    <G>
      <Path d="M112 142 L126 172 L110 176 L100 148 Z" fill="#FF7A45" {...st} />
      <Path d="M64 124 Q100 142 136 124 L138 138 Q100 156 62 138 Z" fill="#FF7A45" {...st} />
      <Path d="M82 132 L82 146 M100 136 L100 150 M118 132 L118 146" stroke="#FFFFFF" strokeWidth="3" />
    </G>
  ),
  chain: (
    <G>
      <Path d="M68 126 Q100 164 132 126" fill="none" stroke="#B8860B" strokeWidth="6" strokeLinecap="round" />
      <Path d="M68 126 Q100 164 132 126" fill="none" stroke="#FFD84A" strokeWidth="3" strokeLinecap="round" strokeDasharray="5 3" />
      <Rect x="90" y="146" width="20" height="8" rx="2" fill="#FFD84A" {...st} />
      <Rect x="86" y="144" width="5" height="12" rx="1.5" fill="#FFD84A" {...st} />
      <Rect x="109" y="144" width="5" height="12" rx="1.5" fill="#FFD84A" {...st} />
    </G>
  ),
  medal: (
    <G>
      <Path d="M82 124 L98 150 M118 124 L102 150" stroke="#3E7BFA" strokeWidth="7" />
      <Circle cx="100" cy="156" r="11" fill="#FFCF33" {...st} />
      <Path d="M100 149 l2.2 4.6 5 .7 -3.6 3.5 .9 5 -4.5 -2.4 -4.5 2.4 .9 -5 -3.6 -3.5 5 -.7 Z" fill="#E09A12" />
    </G>
  ),
  diamond: (
    <G>
      <Path d="M68 126 Q100 160 132 126" fill="none" stroke="#C9D3E6" strokeWidth="4" strokeLinecap="round" />
      <Path d="M90 152 L100 144 L110 152 L100 168 Z" fill="#6FE3FF" {...st} />
      <Path d="M90 152 H110 M100 144 L96 152 L100 168 L104 152 Z" fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="1.5" />
    </G>
  )
};

// ---------- back items (slot: back) ----------
const wing = (fill, dark) => (
  <G>
    <Path d="M66 122 C32 84 8 98 14 138 C22 130 30 132 34 140 C42 134 50 138 54 148 C60 144 66 146 70 152 Z" fill={fill} {...st} />
    <Path d="M30 120 C36 126 40 130 44 138 M22 112 C26 120 30 124 36 132" fill="none" stroke={dark} strokeWidth="2" />
    <Path d="M134 122 C168 84 192 98 186 138 C178 130 170 132 166 140 C158 134 150 138 146 148 C140 144 134 146 130 152 Z" fill={fill} {...st} />
    <Path d="M170 120 C164 126 160 130 156 138 M178 112 C174 120 170 124 164 132" fill="none" stroke={dark} strokeWidth="2" />
  </G>
);
const cape = (fill, dark) => (
  <Path d="M64 112 C40 134 34 170 44 178 L156 178 C166 170 160 134 136 112 Z" fill={fill} stroke={dark} strokeWidth="3" strokeLinejoin="round" />
);
const BACKS = {
  herocape: cape('#E5484D', INK),
  royalcape: (
    <G>
      {cape('#6A3FD1', INK)}
      <Path d="M64 112 C40 134 34 170 44 178 L52 178 C46 160 52 134 70 114 Z M136 112 C160 134 166 170 156 178 L148 178 C154 160 148 134 130 114 Z" fill="#F4F4F8" />
    </G>
  ),
  angelwings: wing('#FFFFFF', '#C9D3E6'),
  demonwings: wing('#7A2A9E', '#3C1050'),
  championcape: (
    <G>
      {cape('#F5B71D', '#7A5200')}
      <Path d="M58 130 C50 150 50 166 54 176 M142 130 C150 150 150 166 146 176" fill="none" stroke="#FFF1A8" strokeWidth="3" />
    </G>
  )
};

// ---------- held items (slot: item) ----------
const ITEMS = {
  dumbbell: (
    <G>
      <Rect x="58" y="160" width="84" height="7" rx="3" fill="#8B93A4" {...st} />
      <Rect x="50" y="148" width="12" height="32" rx="3" fill="#2B2F3A" {...st} />
      <Rect x="138" y="148" width="12" height="32" rx="3" fill="#2B2F3A" {...st} />
      <Rect x="42" y="154" width="8" height="20" rx="2" fill="#4A5163" {...st} />
      <Rect x="150" y="154" width="8" height="20" rx="2" fill="#4A5163" {...st} />
    </G>
  ),
  shaker: (
    <G>
      <Rect x="134" y="140" width="22" height="34" rx="6" fill="#7CE0A0" {...st} />
      <Rect x="132" y="132" width="26" height="10" rx="4" fill="#FFFFFF" {...st} />
      <Path d="M140 152 H150 M140 160 H150" stroke={INK} strokeWidth="2.5" />
    </G>
  ),
  fish: (
    <G>
      <Path d="M126 160 C136 148 152 148 162 160 C152 172 136 172 126 160 Z" fill="#7EC8FF" {...st} />
      <Path d="M162 160 L174 150 L174 170 Z" fill="#4FA8E8" {...st} />
      <Circle cx="138" cy="158" r="2.5" fill={INK} />
    </G>
  ),
  kettlebell: (
    <G>
      <Path d="M136 146 C136 134 158 134 158 146" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
      <Path d="M136 146 C136 134 158 134 158 146" fill="none" stroke="#5C6478" strokeWidth="4.5" strokeLinecap="round" />
      <Circle cx="147" cy="160" r="15" fill="#3A4152" {...st} />
      <Path d="M138 156 Q142 150 148 150" fill="none" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="3" />
    </G>
  ),
  trophy: (
    <G>
      <Path d="M134 138 H158 V150 C158 160 150 164 146 164 C142 164 134 160 134 150 Z" fill="#FFCF33" {...st} />
      <Path d="M134 142 C126 142 126 154 136 154 M158 142 C166 142 166 154 156 154" fill="none" stroke="#E0A81F" strokeWidth="3" />
      <Rect x="142" y="164" width="8" height="7" fill="#E0A81F" {...st} />
      <Rect x="136" y="171" width="20" height="6" rx="2" fill="#6C4A12" {...st} />
    </G>
  )
};

// ---------- backdrops (slot: bg) ----------
const grad = (id, a, b) => (
  <Defs>
    <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <Stop offset="0" stopColor={a} />
      <Stop offset="1" stopColor={b} />
    </LinearGradient>
  </Defs>
);
const BGS = {
  teal: (
    <G>
      {grad('bg-teal', '#4FB9D8', '#2E8FB5')}
      <Rect width="200" height="200" fill="url(#bg-teal)" />
    </G>
  ),
  mint: (
    <G>
      {grad('bg-mint', '#CFF5E4', '#9ADFC2')}
      <Rect width="200" height="200" fill="url(#bg-mint)" />
      <Circle cx="40" cy="40" r="18" fill="#FFFFFF" fillOpacity="0.4" />
    </G>
  ),
  sunset: (
    <G>
      {grad('bg-sunset', '#FF9A6B', '#8E4FC4')}
      <Rect width="200" height="200" fill="url(#bg-sunset)" />
      <Circle cx="150" cy="120" r="34" fill="#FFD27A" fillOpacity="0.9" />
      <Rect y="150" width="200" height="50" fill="#5B2E8F" fillOpacity="0.55" />
    </G>
  ),
  night: (
    <G>
      {grad('bg-night', '#101B3F', '#2A3B7A')}
      <Rect width="200" height="200" fill="url(#bg-night)" />
      <Circle cx="156" cy="40" r="16" fill="#FFF3C4" />
      <Circle cx="162" cy="35" r="14" fill="#16224D" />
      {[[30, 30], [60, 60], [90, 24], [20, 90], [120, 50], [176, 90], [46, 130]].map(([x, y], i) => (
        <Circle key={i} cx={x} cy={y} r={i % 2 ? 1.4 : 2} fill="#FFFFFF" fillOpacity="0.85" />
      ))}
    </G>
  ),
  gym: (
    <G>
      {grad('bg-gym', '#2B2F3A', '#14161D')}
      <Rect width="200" height="200" fill="url(#bg-gym)" />
      <Rect y="150" width="200" height="50" fill="#3A3F4D" />
      <Rect x="14" y="40" width="50" height="6" rx="3" fill="#6B7285" />
      <Rect x="10" y="30" width="8" height="26" rx="3" fill="#E5484D" />
      <Rect x="60" y="30" width="8" height="26" rx="3" fill="#E5484D" />
      <Rect x="140" y="60" width="44" height="5" rx="2.5" fill="#6B7285" />
      <Rect x="136" y="52" width="7" height="21" rx="3" fill="#4C8DFF" />
      <Rect x="181" y="52" width="7" height="21" rx="3" fill="#4C8DFF" />
    </G>
  ),
  forest: (
    <G>
      {grad('bg-forest', '#BFE8A8', '#6DBB6B')}
      <Rect width="200" height="200" fill="url(#bg-forest)" />
      <Path d="M20 160 L40 90 L60 160 Z M150 160 L172 80 L194 160 Z" fill="#2F8A4F" fillOpacity="0.85" />
      <Path d="M70 160 L88 110 L106 160 Z" fill="#3FA062" fillOpacity="0.85" />
      <Rect y="160" width="200" height="40" fill="#4E9A52" />
    </G>
  ),
  beach: (
    <G>
      {grad('bg-beach', '#8EDCFF', '#E6F7FF')}
      <Rect width="200" height="200" fill="url(#bg-beach)" />
      <Circle cx="40" cy="36" r="16" fill="#FFE27A" />
      <Rect y="110" width="200" height="30" fill="#3EB6E8" />
      <Path d="M0 140 C40 130 80 150 120 140 C150 134 180 144 200 140 V200 H0 Z" fill="#F4DDA2" />
    </G>
  ),
  neon: (
    <G>
      {grad('bg-neon', '#1A0B3B', '#3B0F6B')}
      <Rect width="200" height="200" fill="url(#bg-neon)" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Line key={`h${i}`} x1="0" y1={120 + i * 16} x2="200" y2={120 + i * 16} stroke="#FF4FD8" strokeOpacity="0.55" strokeWidth="1.2" />
      ))}
      {[-3, -2, -1, 0, 1, 2, 3].map((i) => (
        <Line key={`v${i}`} x1={100 + i * 14} y1="120" x2={100 + i * 50} y2="200" stroke="#00E5FF" strokeOpacity="0.5" strokeWidth="1.2" />
      ))}
      <Circle cx="100" cy="100" r="30" fill="#FF8A3D" fillOpacity="0.35" />
    </G>
  ),
  aurora: (
    <G>
      {grad('bg-aurora', '#0B1B33', '#123C4D')}
      <Rect width="200" height="200" fill="url(#bg-aurora)" />
      <Path d="M0 70 C40 20 80 90 120 40 C150 10 180 50 200 30 V90 C170 100 140 60 110 90 C70 120 40 70 0 110 Z" fill="#3DFFB0" fillOpacity="0.35" />
      <Path d="M0 100 C50 60 90 120 130 80 C160 56 180 80 200 70 V110 C170 120 150 100 120 120 C80 150 40 110 0 140 Z" fill="#8F6BFF" fillOpacity="0.3" />
    </G>
  ),
  cosmos: (
    <G>
      {grad('bg-cosmos', '#0A0620', '#2B0F57')}
      <Rect width="200" height="200" fill="url(#bg-cosmos)" />
      <Circle cx="150" cy="56" r="26" fill="#FF8AD8" fillOpacity="0.35" />
      <Circle cx="44" cy="70" r="14" fill="#6FE3FF" fillOpacity="0.35" />
      {[[20, 20], [70, 30], [110, 16], [170, 110], [26, 120], [90, 70], [186, 30], [60, 100]].map(([x, y], i) => (
        <Circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 2 : 1.2} fill="#FFFFFF" />
      ))}
    </G>
  )
};

// ---------- catalog ----------
const mk = (slot, map) => Object.keys(map).map((id) => ({ id, slot, ...map[id] }));
const meta = {
  head: {
    cap: ['Gym Cap', 50, 'common'], beanie: ['Beanie', 60, 'common'], headband: ['Sweatband', 55, 'common'],
    party: ['Party Hat', 90, 'common'], headphones: ['Headphones', 160, 'uncommon'], chef: ['Chef Hat', 130, 'uncommon'],
    cowboy: ['Cowboy Hat', 190, 'uncommon'], pirate: ['Pirate Hat', 200, 'uncommon'], tophat: ['Top Hat', 340, 'rare'],
    viking: ['Viking Helm', 360, 'rare'], wizard: ['Wizard Hat', 420, 'rare'], halo: ['Halo', 780, 'epic'], crown: ['Royal Crown', 1800, 'legendary']
  },
  face: {
    round: ['Round Specs', 60, 'common'], sunglasses: ['Sunglasses', 90, 'common'], eyepatch: ['Eyepatch', 120, 'uncommon'],
    heart: ['Heart Shades', 140, 'uncommon'], pixel: ['Pixel Shades', 150, 'uncommon'], glasses3d: ['3D Glasses', 300, 'rare'], monocle: ['Monocle', 330, 'rare']
  },
  neck: {
    bandana: ['Bandana', 50, 'common'], bell: ['Bell Collar', 60, 'common'], bowtie: ['Bow Tie', 110, 'uncommon'],
    scarf: ['Scarf', 130, 'uncommon'], chain: ['Gold Chain', 380, 'rare'], medal: ['Champion Medal', 450, 'rare'], diamond: ['Diamond Pendant', 900, 'epic']
  },
  back: {
    herocape: ['Hero Cape', 320, 'rare'], royalcape: ['Royal Cape', 700, 'epic'], angelwings: ['Angel Wings', 880, 'epic'],
    demonwings: ['Demon Wings', 880, 'epic'], championcape: ['Champion Cape', 1600, 'legendary']
  },
  item: {
    dumbbell: ['Dumbbell', 70, 'common'], shaker: ['Protein Shaker', 100, 'common'], fish: ['Tasty Fish', 110, 'common'],
    kettlebell: ['Kettlebell', 140, 'uncommon'], trophy: ['Trophy', 400, 'rare']
  },
  bg: {
    teal: ['Teal', 0, 'common'], mint: ['Mint', 60, 'common'], sunset: ['Sunset', 80, 'common'], night: ['Night Sky', 160, 'uncommon'],
    gym: ['Gym Floor', 200, 'uncommon'], forest: ['Forest', 220, 'uncommon'], beach: ['Beach', 340, 'rare'],
    neon: ['Neon Grid', 700, 'epic'], aurora: ['Aurora', 950, 'epic'], cosmos: ['Cosmos', 1800, 'legendary']
  }
};
const fromMeta = (slot) => {
  const out = {};
  Object.keys(meta[slot]).forEach((id) => {
    const [name, price, rarity] = meta[slot][id];
    out[id] = { name, price, rarity };
  });
  return out;
};

export const SLOTS = [
  { id: 'skin', label: 'Skins', icon: 'color-palette' },
  { id: 'head', label: 'Hats', icon: 'school' },
  { id: 'face', label: 'Face', icon: 'glasses' },
  { id: 'neck', label: 'Neck', icon: 'ribbon' },
  { id: 'back', label: 'Back', icon: 'flag' },
  { id: 'item', label: 'Holding', icon: 'barbell' },
  { id: 'bg', label: 'Scene', icon: 'image' }
];

export const CATALOG = [
  ...mk('skin', SKINS).map(({ id, slot, name, price, rarity }) => ({ id, slot, name, price, rarity })),
  ...mk('head', fromMeta('head')),
  ...mk('face', fromMeta('face')),
  ...mk('neck', fromMeta('neck')),
  ...mk('back', fromMeta('back')),
  ...mk('item', fromMeta('item')),
  ...mk('bg', fromMeta('bg'))
];
export const ITEM_BY_ID = {};
CATALOG.forEach((it) => { ITEM_BY_ID[`${it.slot}:${it.id}`] = it; });
export const keyOf = (slot, id) => `${slot}:${id}`;

// ---------- cat state ----------
export const defaultCat = () => ({ name: '', owned: [], equipped: { skin: 'classic', bg: 'teal' }, lastFedAt: 0, lastCheckInDate: '' });
export const sanitizeCat = (raw) => {
  const base = defaultCat();
  if (!raw || typeof raw !== 'object') return base;
  const owned = Array.isArray(raw.owned) ? raw.owned.filter((k) => ITEM_BY_ID[k]) : [];
  const equipped = { ...base.equipped };
  Object.keys(raw.equipped || {}).forEach((slot) => {
    const id = raw.equipped[slot];
    if (id && ITEM_BY_ID[keyOf(slot, id)]) equipped[slot] = id;
  });
  return {
    name: typeof raw.name === 'string' ? raw.name.slice(0, 16) : '',
    owned,
    equipped,
    lastFedAt: Math.max(0, Number(raw.lastFedAt) || 0),
    lastCheckInDate: typeof raw.lastCheckInDate === 'string' ? raw.lastCheckInDate : ''
  };
};
export const isOwned = (cat, item) => item.price === 0 || cat.owned.includes(keyOf(item.slot, item.id));
export const coinsSpent = (cat) =>
  cat.owned.reduce((n, k) => n + (ITEM_BY_ID[k] ? ITEM_BY_ID[k].price : 0), 0);

// ---------- the cat ----------
const MoodEyes = ({ sk, mood }) => {
  const spots = [[76, 92], [124, 92]];
  if (mood === 'sleepy') {
    return (
      <G>
        {spots.map(([x, y]) => <Path key={x} d={`M${x - 9} ${y} Q${x} ${y + 9} ${x + 9} ${y}`} fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />)}
        <SvgText x="150" y="52" fontSize="20" fontWeight="bold" fill="#FFFFFF" fillOpacity="0.9">z</SvgText>
        <SvgText x="164" y="36" fontSize="14" fontWeight="bold" fill="#FFFFFF" fillOpacity="0.8">z</SvgText>
      </G>
    );
  }
  if (mood === 'calm') {
    return (
      <G>
        {spots.map(([x, y]) => <Path key={x} d={`M${x - 9} ${y + 3} Q${x} ${y - 9} ${x + 9} ${y + 3}`} fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />)}
      </G>
    );
  }
  const ry = mood === 'grumpy' ? 8 : mood === 'excited' ? 12.5 : 11;
  return (
    <G>
      {spots.map(([x, y]) => (
        <G key={x}>
          <Ellipse cx={x} cy={y} rx="9" ry={ry} fill={sk.eye} />
          {sk.pupil ? <Ellipse cx={x} cy={y} rx="3.6" ry={ry - 2} fill="#14151C" /> : null}
          <Circle cx={x + 3} cy={y - 4} r={mood === 'excited' ? 4 : 3.2} fill="#FFFFFF" />
          <Circle cx={x - 3} cy={y + 4} r="1.6" fill="#FFFFFF" fillOpacity="0.9" />
        </G>
      ))}
      {mood === 'grumpy' ? (
        <G>
          <Path d="M62 76 L88 84 M138 76 L112 84" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
        </G>
      ) : null}
      {mood === 'excited' ? (
        <G fill="#FFD84A">
          <Path d="M52 66 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z" />
          <Path d="M150 62 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6 Z" />
        </G>
      ) : null}
    </G>
  );
};

const Mouth = ({ mood }) => {
  if (mood === 'excited') {
    return (
      <G>
        <Path d="M86 112 Q100 112 114 112 Q112 132 100 132 Q88 132 86 112 Z" fill="#3A1F2B" {...st} strokeWidth="2.5" />
        <Ellipse cx="100" cy="126" rx="7" ry="4.5" fill="#FF7B9C" />
      </G>
    );
  }
  if (mood === 'calm') return <Path d="M90 112 Q95 120 100 112 Q105 120 110 112" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />;
  if (mood === 'sleepy') return <Ellipse cx="100" cy="118" rx="3.6" ry="4.4" fill="#3A1F2B" />;
  if (mood === 'grumpy') return <Path d="M90 119 Q100 112 110 119" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />;
  return (
    <G>
      <Path d="M90 112 Q100 112 110 112 Q108 125 100 125 Q92 125 90 112 Z" fill="#3A1F2B" {...st} strokeWidth="2.5" />
      <Ellipse cx="100" cy="121" rx="5" ry="3" fill="#FF7B9C" />
    </G>
  );
};

const SkinPattern = ({ sk }) => {
  const p = sk.patch;
  switch (sk.pattern) {
    case 'stripes':
      return (
        <G>
          <G clipPath="url(#hc)">
            <Path d="M100 44 L96 66 M88 46 L90 62 M112 46 L110 62" stroke={p} strokeWidth="5" strokeLinecap="round" />
            <Path d="M44 92 L60 94 M44 106 L58 104 M156 92 L140 94 M156 106 L142 104" stroke={p} strokeWidth="4.5" strokeLinecap="round" />
          </G>
          <G clipPath="url(#bc)">
            <Path d="M62 136 L80 140 M60 152 L78 154 M138 136 L120 140 M140 152 L122 154" stroke={p} strokeWidth="5" strokeLinecap="round" />
          </G>
        </G>
      );
    case 'points':
      return (
        <G>
          <G clipPath="url(#hc)"><Ellipse cx="100" cy="106" rx="32" ry="26" fill={p} fillOpacity="0.55" /></G>
        </G>
      );
    case 'bicolor':
      return (
        <G>
          <G clipPath="url(#hc)">
            <Path d="M44 86 C48 42 86 42 94 66 L80 82 L46 92 Z" fill={sk.patch} />
            <Path d="M156 86 C152 42 114 42 106 66 L120 82 L154 92 Z" fill={sk.patch} />
            <Path d="M62 54 L70 72 M74 52 L80 68 M138 54 L130 72 M126 52 L120 68" stroke={sk.patch2} strokeWidth="3.5" strokeLinecap="round" />
          </G>
          <G clipPath="url(#bc)">
            <Path d="M52 106 L82 120 L74 156 L52 152 Z" fill={sk.patch} />
            <Path d="M148 106 L118 120 L126 156 L148 152 Z" fill={sk.patch} />
            <Path d="M56 126 L74 132 M56 140 L72 144 M144 126 L126 132 M144 140 L128 144" stroke={sk.patch2} strokeWidth="3.5" strokeLinecap="round" />
          </G>
        </G>
      );
    case 'calico':
      return (
        <G>
          <G clipPath="url(#hc)">
            <Path d="M44 68 C56 44 88 42 98 48 C90 66 72 76 48 96 Z" fill={sk.patch} />
            <Path d="M118 44 C142 42 158 62 156 88 C142 84 126 72 118 44 Z" fill={sk.patch2} />
          </G>
          <G clipPath="url(#bc)">
            <Path d="M56 150 C70 128 92 132 96 150 C86 164 66 168 56 150 Z" fill={sk.patch} />
            <Path d="M118 128 C134 126 146 140 142 156 C126 158 116 144 118 128 Z" fill={sk.patch2} />
          </G>
        </G>
      );
    case 'stars':
      return (
        <G fill={p} fillOpacity="0.9">
          <G clipPath="url(#hc)">
            {[[70, 62, 3], [128, 58, 2.4], [58, 98, 2], [146, 100, 2.6], [100, 54, 2]].map(([x, y, r], i) => <Circle key={i} cx={x} cy={y} r={r} />)}
          </G>
          <G clipPath="url(#bc)">
            {[[78, 128, 3], [124, 134, 2.4], [96, 150, 2], [70, 156, 2.6], [132, 156, 2]].map(([x, y, r], i) => <Circle key={i} cx={x} cy={y} r={r} />)}
          </G>
        </G>
      );
    default:
      return (
        <G clipPath="url(#hc)">
          <Path d="M44 68 C56 44 90 42 100 50 C92 66 72 76 48 96 Z" fill={p} />
        </G>
      );
  }
};

export function Cat({ size = 160, equipped = {}, mood = 'happy' }) {
  const sk = SKINS[equipped.skin] || SKINS.classic;
  const o = sk.outline || INK;
  const bg = BGS[equipped.bg || 'teal'] || BGS.teal;
  const pts = sk.pattern === 'points';
  const tail = 'M136 162 C168 170 188 148 174 116';
  const tailTip = 'M178.5 137.9 C178.9 131.4 177.5 124 174 116';
  const tipColor = sk.patch;
  const earFill = sk.earOuter || (pts ? sk.patch : sk.body);
  const pawFill = pts ? sk.patch : sk.body;
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Defs>
        <ClipPath id="hc"><Ellipse cx="100" cy="88" rx="54" ry="44" /></ClipPath>
        <ClipPath id="bc"><Path d="M60 168 C52 134 68 108 100 106 C132 108 148 134 140 168 C138 178 62 178 60 168 Z" /></ClipPath>
      </Defs>
      {bg}
      <Ellipse cx="100" cy="180" rx="64" ry="9" fill="#BFE6FF" fillOpacity="0.45" />
      {equipped.back && BACKS[equipped.back] ? BACKS[equipped.back] : null}
      {/* tail */}
      <Path d={tail} fill="none" stroke={o} strokeWidth="20" strokeLinecap="round" />
      <Path d={tail} fill="none" stroke={sk.body} strokeWidth="14" strokeLinecap="round" />
      <Path d={tailTip} fill="none" stroke={tipColor} strokeWidth="14" strokeLinecap="round" />
      {/* body */}
      <Path d="M60 168 C52 134 68 108 100 106 C132 108 148 134 140 168 C138 178 62 178 60 168 Z" fill={sk.body} stroke={o} strokeWidth="3" strokeLinejoin="round" />
      <Path d="M100 150 L100 172" stroke={o} strokeWidth="2.5" strokeLinecap="round" strokeOpacity="0.6" />
      <Ellipse cx="84" cy="170" rx="12" ry="8" fill={pawFill} stroke={o} strokeWidth="3" />
      <Ellipse cx="116" cy="170" rx="12" ry="8" fill={pawFill} stroke={o} strokeWidth="3" />
      {/* ears */}
      <Path d="M54 66 L50 22 L90 44 Z" fill={earFill} stroke={o} strokeWidth="3" strokeLinejoin="round" />
      <Path d="M146 66 L150 22 L110 44 Z" fill={earFill} stroke={o} strokeWidth="3" strokeLinejoin="round" />
      <Path d="M60 56 L58 33 L79 45 Z" fill={sk.ear} />
      <Path d="M140 56 L142 33 L121 45 Z" fill={sk.ear} />
      {/* head */}
      <Ellipse cx="100" cy="88" rx="54" ry="44" fill={sk.body} stroke={o} strokeWidth="3" />
      <SkinPattern sk={sk} />
      <Ellipse cx="100" cy="88" rx="54" ry="44" fill="none" stroke={o} strokeWidth="3" />
      {/* face */}
      <Ellipse cx="60" cy="108" rx="8" ry="4.5" fill="#FF8FB0" fillOpacity={mood === 'excited' ? 0.7 : 0.45} />
      <Ellipse cx="140" cy="108" rx="8" ry="4.5" fill="#FF8FB0" fillOpacity={mood === 'excited' ? 0.7 : 0.45} />
      <MoodEyes sk={sk} mood={mood} />
      <Path d="M94 102 Q100 100 106 102 Q103 109 100 109 Q97 109 94 102 Z" fill="#FF7B9C" stroke={o} strokeWidth="1.5" strokeLinejoin="round" />
      <Path d="M100 109 L100 112" stroke={o} strokeWidth="2" />
      <Mouth mood={mood} />
      <G stroke={o} strokeWidth="2" strokeLinecap="round" strokeOpacity="0.7">
        <Path d="M48 100 L26 94 M48 106 L24 108 M50 112 L28 121" />
        <Path d="M152 100 L174 94 M152 106 L176 108 M150 112 L172 121" />
      </G>
      {equipped.neck && NECKS[equipped.neck] ? NECKS[equipped.neck] : null}
      {equipped.item && ITEMS[equipped.item] ? ITEMS[equipped.item] : null}
      {equipped.face && FACES[equipped.face] ? FACES[equipped.face] : null}
      {equipped.head && HATS[equipped.head] ? HATS[equipped.head] : null}
    </Svg>
  );
}

// Rounded, tappable frame: tapping gives a little pop and cycles the mood.
export function CatView({ size = 200, equipped, mood = 'happy', onPress, radius = 22 }) {
  const pop = useRef(new Animated.Value(1)).current;
  const press = () => {
    Animated.sequence([
      Animated.timing(pop, { toValue: 1.06, duration: 90, useNativeDriver: false }),
      Animated.timing(pop, { toValue: 1, duration: 120, useNativeDriver: false })
    ]).start();
    if (onPress) onPress();
  };
  return (
    <TouchableWithoutFeedback onPress={press}>
      <Animated.View style={{ width: size, height: size, borderRadius: radius, overflow: 'hidden', transform: [{ scale: pop }] }}>
        <Cat size={size} equipped={equipped} mood={mood} />
      </Animated.View>
    </TouchableWithoutFeedback>
  );
}

// Static thumbnail used in the shop grid.
export function CatThumb({ size = 84, equipped, radius = 14 }) {
  return (
    <View style={{ width: size, height: size, borderRadius: radius, overflow: 'hidden' }}>
      <Cat size={size} equipped={equipped} mood="happy" />
    </View>
  );
}

export function getAutoKatMood({ profile, isTodayCompleted, isTodayRestLogged, daysSinceLastSession }) {
  if (isTodayCompleted || (profile?.currentStreak || 0) >= 7) return 'excited';
  if (isTodayRestLogged || (daysSinceLastSession != null && daysSinceLastSession <= 2)) return 'happy';
  if (daysSinceLastSession != null && daysSinceLastSession <= 4 && (profile?.stats?.sessions || 0) > 0) return 'sleepy';
  if (daysSinceLastSession != null && daysSinceLastSession >= 5 && (profile?.stats?.sessions || 0) > 0) return 'grumpy';
  return 'happy';
}

export function CatMini({ size = 24, equipped, mood = 'happy', active = false }) {
  return (
    <View style={{
      width: size,
      height: size,
      borderRadius: size / 2,
      overflow: 'hidden',
      borderWidth: active ? 1.5 : 1,
      borderColor: active ? '#FF6B35' : 'rgba(255,255,255,0.22)'
    }}>
      <Cat size={size} equipped={equipped} mood={mood} />
    </View>
  );
}
