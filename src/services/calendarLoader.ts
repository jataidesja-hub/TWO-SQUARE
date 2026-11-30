import Papa from 'papaparse';
import type {
  CalendarDayRecord,
  CalendarEventCategory,
  CalendarMonthGroup,
  CalendarSheetEvent,
  CalendarSummary,
  NationalHolidayInfo,
} from '../types/calendar';

export const DEFAULT_CALENDAR_CSV_URL =
  'https://docs.google.com/spreadsheets/d/1fPTyntziMkLjBHQHzmw8Kc6CrGaG1gu4g4e39Mm9Kmg/gviz/tq?tqx=out:csv&sheet=P%C3%A1gina3';

const MONTH_NAMES_PT: Record<number, string> = {
  1: 'Janeiro',
  2: 'Fevereiro',
  3: 'Março',
  4: 'Abril',
  5: 'Maio',
  6: 'Junho',
  7: 'Julho',
  8: 'Agosto',
  9: 'Setembro',
  10: 'Outubro',
  11: 'Novembro',
  12: 'Dezembro',
};

const WEEKDAY_SHORT_PT = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
const WEEKDAY_FULL_PT = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

export const EVENT_CATEGORY_META: Record<
  CalendarEventCategory,
  { label: string; colorHex: string; badgeClass: string }
> = {
  PEDAGIO: {
    label: 'Pedágio / Tag',
    colorHex: '#f59e0b', // Amber
    badgeClass: 'bg-amber-500/20 text-amber-200 border-amber-400/50',
  },
  LOCADORA: {
    label: 'Medição / Locadoras (Unidas, Localiza, LM, Movida)',
    colorHex: '#06b6d4', // Cyan
    badgeClass: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50',
  },
  MANUTENCAO: {
    label: 'Manutenção / Ticket',
    colorHex: '#ec4899', // Pink
    badgeClass: 'bg-pink-500/20 text-pink-200 border-pink-400/50',
  },
  LOGISTICA: {
    label: 'Logística / Envio / Operação',
    colorHex: '#8b5cf6', // Purple
    badgeClass: 'bg-purple-500/20 text-purple-200 border-purple-400/50',
  },
  GERAL: {
    label: 'Compromisso Operacional',
    colorHex: '#10b981', // Emerald
    badgeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50',
  },
};

export function classifyCalendarEvent(title: string): CalendarEventCategory {
  const upper = title
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (upper.includes('PEDAGIO') || upper.includes('VELOE') || upper.includes('SEM PARAR')) {
    return 'PEDAGIO';
  }
  if (
    upper.includes('UNIDAS') ||
    upper.includes('LOCALIZA') ||
    upper.includes('MOVIDA') ||
    upper.includes('LM') ||
    upper.includes('FROTA') ||
    upper.includes('RAC') ||
    upper.includes('MEDICAO')
  ) {
    return 'LOCADORA';
  }
  if (upper.includes('MANUTENCAO') || upper.includes('TICKET') || upper.includes('OFICINA')) {
    return 'MANUTENCAO';
  }
  if (
    upper.includes('SUMA') ||
    upper.includes('OLLOG') ||
    upper.includes('ENVIO') ||
    upper.includes('RIO') ||
    upper.includes('TRANSPORTE')
  ) {
    return 'LOGISTICA';
  }
  return 'GERAL';
}

/**
 * Calculates Easter Sunday for a given year (Meeus/Jones/Butcher algorithm)
 * to automatically include movable Brazilian national holidays (Carnaval, Sexta-feira Santa, Páscoa, Corpus Christi).
 */
function calculateEasterDate(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3=March, 4=April
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

function addDays(base: Date, days: number): Date {
  const d = new Date(base.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

function formatKeyMMDD(month: number, day: number): string {
  return `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Builds the complete Brazilian National Holidays map (MM-DD -> Holiday Info) for any year
 */
export function getBrazilianNationalHolidays(year: number): Map<string, NationalHolidayInfo> {
  const map = new Map<string, NationalHolidayInfo>();

  // Fixed National Holidays in Brazil
  const fixed: Array<{ month: number; day: number; name: string; type: NationalHolidayInfo['type'] }> = [
    { month: 1, day: 1, name: 'Confraternização Universal (Ano Novo)', type: 'FERIADO_NACIONAL' },
    { month: 4, day: 21, name: 'Tiradentes', type: 'FERIADO_NACIONAL' },
    { month: 5, day: 1, name: 'Dia Mundial do Trabalho', type: 'FERIADO_NACIONAL' },
    { month: 9, day: 7, name: 'Independência do Brasil', type: 'FERIADO_NACIONAL' },
    { month: 10, day: 12, name: 'Nossa Senhora Aparecida', type: 'FERIADO_NACIONAL' },
    { month: 11, day: 2, name: 'Finados', type: 'FERIADO_NACIONAL' },
    { month: 11, day: 15, name: 'Proclamação da República', type: 'FERIADO_NACIONAL' },
    { month: 11, day: 20, name: 'Dia Nacional de Zumbi e da Consciência Negra', type: 'FERIADO_NACIONAL' },
    { month: 12, day: 24, name: 'Véspera de Natal (Ponto Facultativo)', type: 'DATA_COMEMORATIVA' },
    { month: 12, day: 25, name: 'Natal (Feriado Nacional)', type: 'FERIADO_NACIONAL' },
    { month: 12, day: 31, name: 'Véspera de Ano Novo (Réveillon)', type: 'DATA_COMEMORATIVA' },
  ];

  for (const h of fixed) {
    map.set(formatKeyMMDD(h.month, h.day), { name: h.name, type: h.type });
  }

  // Movable National Holidays based on Easter
  const easter = calculateEasterDate(year);
  const carnavalMonday = addDays(easter, -48);
  const carnavalTuesday = addDays(easter, -47);
  const ashWednesday = addDays(easter, -46);
  const goodFriday = addDays(easter, -2);
  const corpusChristi = addDays(easter, 60);

  map.set(formatKeyMMDD(carnavalMonday.getMonth() + 1, carnavalMonday.getDate()), {
    name: 'Segunda-feira de Carnaval',
    type: 'DATA_COMEMORATIVA',
  });
  map.set(formatKeyMMDD(carnavalTuesday.getMonth() + 1, carnavalTuesday.getDate()), {
    name: 'Carnaval',
    type: 'FERIADO_NACIONAL',
  });
  map.set(formatKeyMMDD(ashWednesday.getMonth() + 1, ashWednesday.getDate()), {
    name: 'Quarta-feira de Cinzas',
    type: 'DATA_COMEMORATIVA',
  });
  map.set(formatKeyMMDD(goodFriday.getMonth() + 1, goodFriday.getDate()), {
    name: 'Sexta-feira Santa (Paixão de Cristo)',
    type: 'FERIADO_NACIONAL',
  });
  map.set(formatKeyMMDD(easter.getMonth() + 1, easter.getDate()), {
    name: 'Domingo de Páscoa',
    type: 'DATA_COMEMORATIVA',
  });
  map.set(formatKeyMMDD(corpusChristi.getMonth() + 1, corpusChristi.getDate()), {
    name: 'Corpus Christi',
    type: 'FERIADO_NACIONAL',
  });

  return map;
}

function parseDateBR(rawDate: string): { day: number; month: number; year: number } | null {
  const clean = rawDate.trim();
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(clean);
  if (!match) return null;
  const day = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const year = Number.parseInt(match[3], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { day, month, year };
}

export async function fetchCalendarDataFromSheet(): Promise<CalendarMonthGroup[]> {
  const url = `${DEFAULT_CALENDAR_CSV_URL}&_ts=${Date.now()}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'text/csv,text/plain,*/*' },
  });

  if (!response.ok) {
    throw new Error(`Falha ao carregar Página3 do Calendário (HTTP ${response.status})`);
  }

  const csvText = await response.text();
  if (!csvText || !csvText.trim()) {
    throw new Error('A aba Página3 do Calendário retornou vazia.');
  }

  return parseCalendarCsv(csvText);
}

export function parseCalendarCsv(csvText: string): CalendarMonthGroup[] {
  const parsed = Papa.parse<string[]>(csvText, {
    header: false,
    skipEmptyLines: true,
  });

  const rows = parsed.data || [];
  if (rows.length <= 1) return [];

  // Map by YYYY-MM-DD so even if the sheet has multiple rows for the same date, all events merge
  const dayMap = new Map<string, { day: number; month: number; year: number; rawEvents: string[] }>();

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;

    const parsedDate = parseDateBR(String(row[0] ?? ''));
    if (!parsedDate) continue;

    const { day, month, year } = parsedDate;
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

    const existing = dayMap.get(iso) ?? { day, month, year, rawEvents: [] };

    // Collect columns 1, 2, 3, 4... (any non-empty column after DATAS)
    for (let colIdx = 1; colIdx < row.length; colIdx++) {
      const cellVal = String(row[colIdx] ?? '').trim();
      if (cellVal) {
        existing.rawEvents.push(cellVal);
      }
    }

    dayMap.set(iso, existing);
  }

  // Group into months (ensure full month grid even if some days weren't listed)
  const monthKeys = new Set<string>();
  for (const item of dayMap.values()) {
    monthKeys.add(`${item.year}-${String(item.month).padStart(2, '0')}`);
  }

  if (monthKeys.size === 0) {
    // Fallback to Dec 2026 if sheet has no parseable dates
    monthKeys.add('2026-12');
  }

  const sortedMonthKeys = Array.from(monthKeys).sort();
  const holidayCache = new Map<number, Map<string, NationalHolidayInfo>>();

  const monthGroups: CalendarMonthGroup[] = sortedMonthKeys.map((mKey) => {
    const [yStr, mStr] = mKey.split('-');
    const year = Number.parseInt(yStr, 10);
    const month = Number.parseInt(mStr, 10);

    let holidaysForYear = holidayCache.get(year);
    if (!holidaysForYear) {
      holidaysForYear = getBrazilianNationalHolidays(year);
      holidayCache.set(year, holidaysForYear);
    }

    const daysInMonth = new Date(year, month, 0).getDate();
    const firstDayWeekday = new Date(year, month - 1, 1).getDay(); // 0 = Sun ... 6 = Sat

    const days: CalendarDayRecord[] = [];
    let totalEventsCount = 0;
    let daysWithEventsCount = 0;
    let holidaysCount = 0;

    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dateBR = `${String(d).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
      const dateObj = new Date(year, month - 1, d);
      const weekdayIndex = dateObj.getDay();

      const sheetEntry = dayMap.get(iso);
      const rawEvents = sheetEntry?.rawEvents ?? [];

      const events: CalendarSheetEvent[] = rawEvents.map((title, idx) => {
        const category = classifyCalendarEvent(title);
        const meta = EVENT_CATEGORY_META[category];
        return {
          id: `${iso}-ev-${idx}`,
          title,
          slotIndex: idx + 1,
          category,
          colorHex: meta.colorHex,
          badgeClass: meta.badgeClass,
        };
      });

      const holiday = holidaysForYear.get(formatKeyMMDD(month, d)) ?? null;
      const hasEvents = events.length > 0;
      const isHoliday = holiday !== null;

      if (hasEvents) {
        daysWithEventsCount += 1;
        totalEventsCount += events.length;
      }
      if (isHoliday) {
        holidaysCount += 1;
      }

      days.push({
        dateISO: iso,
        dateBR,
        day: d,
        month,
        year,
        weekdayIndex,
        weekdayShort: WEEKDAY_SHORT_PT[weekdayIndex],
        weekdayFull: WEEKDAY_FULL_PT[weekdayIndex],
        isWeekend: weekdayIndex === 0 || weekdayIndex === 6,
        events,
        holiday,
        hasEvents,
        isHoliday,
        totalItems: events.length + (holiday ? 1 : 0),
      });
    }

    return {
      key: mKey,
      year,
      month,
      monthName: `${MONTH_NAMES_PT[month] ?? 'Mês'} ${year}`,
      days,
      leadingEmptySlots: firstDayWeekday,
      totalEventsCount,
      daysWithEventsCount,
      holidaysCount,
    };
  });

  return monthGroups;
}

export function calculateCalendarSummary(months: CalendarMonthGroup[]): CalendarSummary {
  let totalDaysLoaded = 0;
  let totalEvents = 0;
  let daysWithEvents = 0;
  let totalHolidaysInMonths = 0;
  let busiestDay: CalendarDayRecord | null = null;

  for (const m of months) {
    totalDaysLoaded += m.days.length;
    totalEvents += m.totalEventsCount;
    daysWithEvents += m.daysWithEventsCount;
    totalHolidaysInMonths += m.holidaysCount;

    for (const d of m.days) {
      if (!busiestDay || d.events.length > busiestDay.events.length) {
        if (d.events.length > 0) {
          busiestDay = d;
        }
      }
    }
  }

  return {
    totalDaysLoaded,
    totalEvents,
    daysWithEvents,
    totalHolidaysInMonths,
    busiestDay,
  };
}
