// Shared decimal parsing and formatting helpers supporting both "." and "," decimal inputs.

export function parseDecimal(value, fallback = 0) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  if (value == null) return fallback;
  const cleaned = String(value).trim().replace(/\s+/g, '').replace(',', '.');
  if (!cleaned) return fallback;
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : fallback;
}

export function sanitizeDecimalInput(value = '') {
  // Allow digits plus a single '.' or ',' separator (preserve user choice while typing)
  const raw = String(value || '').replace(/[^0-9.,]/g, '');
  let seenSep = false;
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch === '.' || ch === ',') {
      if (!seenSep) {
        out += ch;
        seenSep = true;
      }
    } else {
      out += ch;
    }
  }
  return out;
}

export function roundDecimal(n, places = 2) {
  const num = parseDecimal(n, 0);
  const factor = 10 ** places;
  return Math.round(num * factor) / factor;
}

// Formats decimals using comma separator matching KatTracker history/PR display (e.g. 45.5 -> "45,5", 45 -> "45")
export function formatCommaDecimal(n, maxPlaces = 2) {
  const num = parseDecimal(n, NaN);
  if (!Number.isFinite(num)) return '0';
  const rounded = roundDecimal(num, maxPlaces);
  if (Number.isInteger(rounded)) return String(rounded);
  return String(rounded).replace('.', ',');
}

export function formatSetSummaryText(weight, reps, unit = 'kg') {
  const wText = formatCommaDecimal(weight, 2);
  const rText = formatCommaDecimal(reps, 2);
  return `${wText}${unit} for ${rText} reps`;
}

export function getWorkingSideLabel(workingIndex, isUnilateral) {
  if (!isUnilateral) return String(workingIndex + 1);
  const pairNum = Math.floor(workingIndex / 2) + 1;
  const side = workingIndex % 2 === 0 ? 'L' : 'R';
  return `${pairNum}${side}`;
}
