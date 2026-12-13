export function inferDateOrder(samples) {
  let hasP1Over12 = false;
  let hasP2Over12 = false;
  let hasYmd = false;

  for (const { p1, p2 } of samples) {
    if (p1 > 1000) {
      hasYmd = true;
      break;
    }
    if (p1 > 12) hasP1Over12 = true;
    if (p2 > 12) hasP2Over12 = true;
  }

  if (hasYmd) return { order: 'YMD', ambiguous: false, label: 'YYYY-MM-DD' };
  if (hasP1Over12 && !hasP2Over12) return { order: 'DMY', ambiguous: false, label: 'DD/MM/YYYY' };
  if (hasP2Over12 && !hasP1Over12) return { order: 'MDY', ambiguous: false, label: 'MM/DD/YYYY' };

  if (samples.length >= 2) {
    let dmyJumps = 0;
    let mdyJumps = 0;
    for (let i = 1; i < Math.min(samples.length, 300); i++) {
      const prev = samples[i - 1];
      const curr = samples[i];
      if (curr.p3 * 400 + curr.p2 * 32 + curr.p1 < prev.p3 * 400 + prev.p2 * 32 + prev.p1) dmyJumps++;
      if (curr.p3 * 400 + curr.p1 * 32 + curr.p2 < prev.p3 * 400 + prev.p1 * 32 + prev.p2) mdyJumps++;
    }
    if (mdyJumps < dmyJumps) {
      return { order: 'MDY', ambiguous: true, label: 'MM/DD/YYYY (inferred)' };
    }
  }

  return { order: 'DMY', ambiguous: !hasP1Over12 && !hasP2Over12, label: 'DD/MM/YYYY (default)' };
}

export function normalizeTimestamp({ p1, p2, p3 }, { hour, minute, second = 0, meridiem = null }, order) {
  let year;
  let month;
  let day;

  if (order === 'YMD') {
    year = p1;
    month = p2;
    day = p3;
  } else if (order === 'MDY') {
    month = p1;
    day = p2;
    year = p3;
  } else {
    day = p1;
    month = p2;
    year = p3;
  }

  if (year < 100) year += year >= 70 ? 1900 : 2000;

  let h = hour;
  const mer = meridiem ? meridiem.toUpperCase() : null;
  if (mer === 'PM' && h < 12) h += 12;
  else if (mer === 'AM' && h === 12) h = 0;

  if (month < 1 || month > 12 || day < 1 || day > 31 || h < 0 || h > 23 || minute < 0 || minute > 59) {
    return { iso: '', epochMs: NaN, valid: false };
  }

  const d = new Date(year, month - 1, day, h, minute, second, 0);
  if (Number.isNaN(d.getTime())) return { iso: '', epochMs: NaN, valid: false };

  const pad = (n) => String(n).padStart(2, '0');
  return {
    iso: `${year}-${pad(month)}-${pad(day)}T${pad(h)}:${pad(minute)}:${pad(second)}`,
    epochMs: d.getTime(),
    valid: true,
  };
}
