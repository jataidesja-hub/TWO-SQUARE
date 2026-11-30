export type CalendarEventCategory =
  | 'PEDAGIO'
  | 'LOCADORA'
  | 'MANUTENCAO'
  | 'LOGISTICA'
  | 'GERAL';

export interface CalendarSheetEvent {
  id: string;
  title: string;
  slotIndex: number;
  category: CalendarEventCategory;
  colorHex: string;
  badgeClass: string;
}

export interface NationalHolidayInfo {
  name: string;
  type: 'FERIADO_NACIONAL' | 'DATA_COMEMORATIVA';
}

export interface CalendarDayRecord {
  dateISO: string; // YYYY-MM-DD
  dateBR: string; // DD/MM/YYYY
  day: number;
  month: number; // 1-12
  year: number;
  weekdayIndex: number; // 0 (Dom) - 6 (Sáb)
  weekdayShort: string;
  weekdayFull: string;
  isWeekend: boolean;
  events: CalendarSheetEvent[];
  holiday: NationalHolidayInfo | null;
  hasEvents: boolean;
  isHoliday: boolean;
  totalItems: number;
}

export interface CalendarMonthGroup {
  key: string; // YYYY-MM
  year: number;
  month: number; // 1-12
  monthName: string;
  days: CalendarDayRecord[];
  leadingEmptySlots: number; // Sunday-first offset for the 1st of the month
  totalEventsCount: number;
  daysWithEventsCount: number;
  holidaysCount: number;
}

export interface CalendarSummary {
  totalDaysLoaded: number;
  totalEvents: number;
  daysWithEvents: number;
  totalHolidaysInMonths: number;
  busiestDay: CalendarDayRecord | null;
}
