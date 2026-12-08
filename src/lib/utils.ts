import SunCalc from 'suncalc';

export type DaylightMode = 'pdt' | 'dst' | 'pst';

export const LAT = 49.2827;
export const LNG = -123.1207;

// 2026 DST boundaries: second Sunday of March (Mar 8), first Sunday of November (Nov 1).
export const SPRING_FORWARD = new Date(2026, 2, 8);
export const FALL_BACK = new Date(2026, 10, 1);

export const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
export const MONTH_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;
export const MONTH_START_DOY = [1, 32, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335] as const;

export type DayData = {
  date: Date;
  month: number;
  day: number;
  dayOfYear: number;
  label: string;
  sunrise: number;
  sunset: number;
};

export function utcDecimalHours(d: Date): number {
  return d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
}

export function toLocalDecimal(utcH: number, offset: number): number {
  let local = utcH + offset;
  if (local < 0) local += 24;
  return local;
}

export function isDstActive(date: Date): boolean {
  const m = date.getMonth();
  const day = date.getDate();
  if (m < 2 || m > 10) return false;
  if (m === 2) return day >= 8;
  if (m === 10) return day < 1;
  return true;
}

export function formatHour(h: number): string {
  const total = Math.round(h * 60);
  const normalized = ((Math.floor(total / 60) % 24) + 24) % 24;
  const min = total % 60;
  const period = normalized < 12 ? 'AM' : 'PM';
  const display = normalized % 12 || 12;
  return min ? `${display}:${String(min).padStart(2, '0')} ${period}` : `${display} ${period}`;
}

export function decimalToTime(d: number): string {
  const total = Math.round(d * 60);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function fmtTime(h: number): string {
  const total = Math.round(h * 60);
  const hour24 = ((Math.floor(total / 60) % 24) + 24) % 24;
  const min = total % 60;
  const suffix = hour24 < 12 ? 'AM' : 'PM';
  return `${hour24 % 12 || 12}:${String(min).padStart(2, '0')} ${suffix}`;
}

export function fmtDayLength(hours: number): string {
  const total = Math.round(hours * 60);
  return `${Math.floor(total / 60)}h ${total % 60}m`;
}

// Compute the 365 UTC sunrise/sunset pairs once using solar noon Pacific (20:00 UTC)
// so SSR and client calculations are identical in every viewer timezone.
type BaseSolarDay = {
  date: Date;
  month: number;
  day: number;
  dayOfYear: number;
  label: string;
  sunriseUtc: number;
  sunsetUtc: number;
};

const BASE_SOLAR_YEAR: BaseSolarDay[] = (() => {
  const days: BaseSolarDay[] = [];
  let dayOfYear = 0;
  for (let month = 0; month < 12; month++) {
    const daysInMonth = new Date(Date.UTC(2026, month + 1, 0)).getUTCDate();
    for (let day = 1; day <= daysInMonth; day++) {
      dayOfYear++;
      const date = new Date(2026, month, day);
      const times = SunCalc.getTimes(new Date(Date.UTC(2026, month, day, 20)), LAT, LNG);
      days.push({
        date,
        month,
        day,
        dayOfYear,
        label: `${MONTH_NAMES[month]} ${day}`,
        sunriseUtc: utcDecimalHours(times.sunrise),
        sunsetUtc: utcDecimalHours(times.sunset),
      });
    }
  }
  return days;
})();

export function generateDailyData(offsetFn: (date: Date) => number): DayData[] {
  return BASE_SOLAR_YEAR.map(({ date, month, day, dayOfYear, label, sunriseUtc, sunsetUtc }) => {
    const offset = offsetFn(date);
    return {
      date,
      month,
      day,
      dayOfYear,
      label,
      sunrise: toLocalDecimal(sunriseUtc, offset),
      sunset: toLocalDecimal(sunsetUtc, offset),
    };
  });
}

export const DAYLIGHT_DATASETS: Record<DaylightMode, DayData[]> = {
  pdt: generateDailyData(() => -7),
  dst: generateDailyData((date) => (isDstActive(date) ? -7 : -8)),
  pst: generateDailyData(() => -8),
};

export const ALL_DAYLIGHT_SAMPLES: DayData[] = [
  ...DAYLIGHT_DATASETS.pdt,
  ...DAYLIGHT_DATASETS.dst,
  ...DAYLIGHT_DATASETS.pst,
];

// The daylight chart labels 5 AM–2 AM and keeps one unlabeled hour above the
// first tick. Views stay on that scale unless a curve would pass a label.
const CHART_LABEL_MIN = 5;
const CHART_LABEL_MAX = 26;
const CHART_TOP_PAD_HOURS = 1;

export function daylightChartAxis(samples: { sunrise: number; sunset: number }[]): {
  yMin: number;
  yMax: number;
  labelMin: number;
  labelMax: number;
} {
  if (samples.length === 0) {
    return {
      yMin: CHART_LABEL_MIN - CHART_TOP_PAD_HOURS,
      yMax: CHART_LABEL_MAX,
      labelMin: CHART_LABEL_MIN,
      labelMax: CHART_LABEL_MAX,
    };
  }

  let curveMin = Infinity;
  let curveMax = -Infinity;
  for (const sample of samples) {
    if (sample.sunrise < curveMin) curveMin = sample.sunrise;
    if (sample.sunset > curveMax) curveMax = sample.sunset;
  }
  const labelMin = Math.min(CHART_LABEL_MIN, Math.floor(curveMin));
  const labelMax = Math.max(CHART_LABEL_MAX, Math.ceil(curveMax));
  return {
    yMin: labelMin - CHART_TOP_PAD_HOURS,
    yMax: labelMax,
    labelMin,
    labelMax,
  };
}

export function awakeDaylightHours(data: DayData[], wakeHour: number, sleepHour: number): number {
  let total = 0;
  for (const day of data) {
    const overlap = Math.min(day.sunset, sleepHour) - Math.max(day.sunrise, wakeHour);
    if (overlap > 0) total += overlap;
  }
  return total;
}

export function daylightExtremes(data: DayData[]) {
  let latestSunrise = -Infinity;
  let earliestSunrise = Infinity;
  let latestSunset = -Infinity;
  let earliestSunset = Infinity;
  for (const d of data) {
    if (d.sunrise > latestSunrise) latestSunrise = d.sunrise;
    if (d.sunrise < earliestSunrise) earliestSunrise = d.sunrise;
    if (d.sunset > latestSunset) latestSunset = d.sunset;
    if (d.sunset < earliestSunset) earliestSunset = d.sunset;
  }
  return {
    latestSunrise: fmtTime(latestSunrise),
    earliestSunrise: fmtTime(earliestSunrise),
    latestSunset: fmtTime(latestSunset),
    earliestSunset: fmtTime(earliestSunset),
  };
}

export const DAYLIGHT_EXTREMES: Record<DaylightMode, ReturnType<typeof daylightExtremes>> = {
  pdt: daylightExtremes(DAYLIGHT_DATASETS.pdt),
  dst: daylightExtremes(DAYLIGHT_DATASETS.dst),
  pst: daylightExtremes(DAYLIGHT_DATASETS.pst),
};

export const SCHOOL_DARK_DAYS: Record<DaylightMode, number> = {
  pdt: DAYLIGHT_DATASETS.pdt.filter((d) => d.sunrise > 8.5).length,
  dst: DAYLIGHT_DATASETS.dst.filter((d) => d.sunrise > 8.5).length,
  pst: DAYLIGHT_DATASETS.pst.filter((d) => d.sunrise > 8.5).length,
};

const worstSunrise = (data: DayData[]) => data.reduce((max, d) => (d.sunrise > max.sunrise ? d : max), data[0]);

export const WORST_SUNRISE: Record<DaylightMode, DayData> = {
  pdt: worstSunrise(DAYLIGHT_DATASETS.pdt),
  dst: worstSunrise(DAYLIGHT_DATASETS.dst),
  pst: worstSunrise(DAYLIGHT_DATASETS.pst),
};

export const WORK_DAYLIGHT_DAYS: Record<DaylightMode, number> = {
  pdt: DAYLIGHT_DATASETS.pdt.filter((d) => d.sunset > 17).length,
  dst: DAYLIGHT_DATASETS.dst.filter((d) => d.sunset > 17).length,
  pst: DAYLIGHT_DATASETS.pst.filter((d) => d.sunset > 17).length,
};

const sunsetRange = (data: DayData[]) => ({
  first: data.find((d) => d.sunset > 17),
  last: data.findLast((d) => d.sunset > 17),
});

export const WORK_DAYLIGHT_RANGE: Record<DaylightMode, { first?: DayData; last?: DayData }> = {
  pdt: sunsetRange(DAYLIGHT_DATASETS.pdt),
  dst: sunsetRange(DAYLIGHT_DATASETS.dst),
  pst: sunsetRange(DAYLIGHT_DATASETS.pst),
};

export const MODE_INFO: Record<DaylightMode, {
  label: string;
  button: string;
  shortButton: string;
  pill: string;
  seasonPill: string;
  cardTitle: string;
  subtitlePrefix: string;
  note: string | null;
  accentClass: string;
}> = {
  pdt: {
    label: 'Pacific Time (PCT)',
    button: 'Pacific Time (PCT)',
    shortButton: 'Pacific Time (PCT)',
    pill: 'PCT',
    seasonPill: 'PCT',
    cardTitle: 'Pacific Time (UTC−7)',
    subtitlePrefix: 'Pacific Time (UTC−7)',
    note: null,
    accentClass: 'pdt-accent',
  },
  dst: {
    label: 'old system',
    button: 'Old system (clock changes)',
    shortButton: 'Old system',
    pill: 'Old system',
    seasonPill: 'Seasonal',
    cardTitle: 'Old system (UTC−8 winter)',
    subtitlePrefix: 'Old system (UTC−8 winter / UTC−7 summer)',
    note: 'For comparison: how daylight looked under the old clock-change system.',
    accentClass: 'dst-accent',
  },
  pst: {
    label: 'permanent PST',
    button: 'Permanent PST',
    shortButton: 'Permanent PST',
    pill: 'PST',
    seasonPill: 'PST',
    cardTitle: 'Permanent PST (UTC−8)',
    subtitlePrefix: 'Permanent PST (UTC−8)',
    note: 'For comparison: permanent standard time (UTC−8).',
    accentClass: 'pst-accent',
  },
};

export const MODES: DaylightMode[] = ['pdt', 'dst', 'pst'];

export type SportEntry = {
  icon: string;
  league: string;
  context: string;
  source: string;
  pdt: string;
  dst: string;
  pst: string;
  takeaway: string;
};

// Winter UTC offsets: EST = UTC-5, CET = UTC+1; PCT = UTC-7, PST/old-winter = UTC-8.
export const sportsData: SportEntry[] = [
  {
    icon: '🏒',
    league: 'Vancouver Canucks (NHL)',
    context: 'Away game in Toronto, January',
    source: 'Game starts 7:00 PM EST (UTC−5) = 00:00 UTC',
    pdt: '5:00 PM',
    dst: '4:00 PM',
    pst: '4:00 PM',
    takeaway: 'Pacific Time (PCT): watch Canucks away games 1 hour later than standard time',
  },
  {
    icon: '🏆',
    league: 'UEFA Champions League',
    context: 'Round of 16 first leg, February',
    source: 'Kickoff 21:00 CET (UTC+1) = 20:00 UTC',
    pdt: '1:00 PM',
    dst: '12:00 PM',
    pst: '12:00 PM',
    takeaway: 'Pacific Time (PCT): Champions League knockout ties kick off at 1 PM, not noon',
  },
  {
    icon: '🏈',
    league: 'NFL',
    context: 'Sunday afternoon game, January playoffs',
    source: 'Kickoff 1:00 PM EST (UTC−5) = 18:00 UTC',
    pdt: '11:00 AM',
    dst: '10:00 AM',
    pst: '10:00 AM',
    takeaway: 'Pacific Time (PCT): early NFL games start at 11 AM instead of 10 AM',
  },
];
