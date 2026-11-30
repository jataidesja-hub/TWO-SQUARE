import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar as CalendarIcon,
  Sparkles,
  Flag,
  CheckCircle2,
  Clock,
  Layers,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Box,
} from 'lucide-react';
import type {
  CalendarDayRecord,
  CalendarEventCategory,
  CalendarMonthGroup,
} from '../types/calendar';
import { EVENT_CATEGORY_META } from '../services/calendarLoader';

interface Calendar3DTabProps {
  months: CalendarMonthGroup[];
  globalSearch: string;
}

const WEEKDAYS_HEADER = [
  'DOMINGO',
  'SEGUNDA',
  'TERÇA',
  'QUARTA',
  'QUINTA',
  'SEXTA',
  'SÁBADO',
];

export const Calendar3DTab: React.FC<Calendar3DTabProps> = ({
  months,
  globalSearch,
}) => {
  const [selectedMonthIndex, setSelectedMonthIndex] = useState(0);
  const [selectedDayISO, setSelectedDayISO] = useState<string | null>(null);
  const [hoveredDayISO, setHoveredDayISO] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<
    'TODOS' | 'PREENCHIDOS' | 'FERIADOS' | CalendarEventCategory
  >('TODOS');
  const [is3DIsometric, setIs3DIsometric] = useState(true);

  const currentMonth = months[selectedMonthIndex] ?? months[0] ?? null;

  // Pick the first day with events (e.g., 01/12/2026 with 3 items) by default if none selected
  const activeDay: CalendarDayRecord | null = useMemo(() => {
    if (!currentMonth) return null;
    const targetISO = selectedDayISO ?? hoveredDayISO;
    if (targetISO) {
      const found = currentMonth.days.find((d) => d.dateISO === targetISO);
      if (found) return found;
    }
    return (
      currentMonth.days.find((d) => d.events.length > 1) ??
      currentMonth.days.find((d) => d.hasEvents) ??
      currentMonth.days[0] ??
      null
    );
  }, [currentMonth, selectedDayISO, hoveredDayISO]);

  // All filled days + holidays in current month for the right timeline
  const highlightedDaysList = useMemo(() => {
    if (!currentMonth) return [];
    const q = globalSearch.trim().toLowerCase();

    return currentMonth.days.filter((d) => {
      if (!d.hasEvents && !d.isHoliday) return false;
      if (filterMode === 'PREENCHIDOS' && !d.hasEvents) return false;
      if (filterMode === 'FERIADOS' && !d.isHoliday) return false;
      if (
        filterMode !== 'TODOS' &&
        filterMode !== 'PREENCHIDOS' &&
        filterMode !== 'FERIADOS'
      ) {
        if (!d.events.some((e) => e.category === filterMode)) return false;
      }
      if (q) {
        const hay = `${d.dateBR} ${d.weekdayFull} ${d.holiday?.name ?? ''} ${d.events
          .map((e) => e.title)
          .join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [currentMonth, filterMode, globalSearch]);

  if (!currentMonth) {
    return (
      <div className="py-20 text-center text-slate-400 text-sm">
        Nenhum dado de calendário encontrado na Página3 da planilha.
      </div>
    );
  }

  const dayMatchesFilter = (day: CalendarDayRecord): boolean => {
    const q = globalSearch.trim().toLowerCase();
    if (q) {
      const hay = `${day.dateBR} ${day.weekdayFull} ${day.holiday?.name ?? ''} ${day.events
        .map((e) => e.title)
        .join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    if (filterMode === 'TODOS') return true;
    if (filterMode === 'PREENCHIDOS') return day.hasEvents;
    if (filterMode === 'FERIADOS') return day.isHoliday;
    return day.events.some((e) => e.category === filterMode);
  };

  return (
    <div className="space-y-5 select-none">
      {/* Top Floating Control & KPI Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-slate-950/75 backdrop-blur-2xl border border-white/10 p-4 shadow-2xl">
        {/* Month Selector & Title */}
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-cyan-500 via-blue-500 to-purple-600 flex items-center justify-center shadow-lg shadow-cyan-500/25">
            <CalendarIcon className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg sm:text-xl font-black text-white tracking-tight uppercase">
                Calendário 3D • {currentMonth.monthName}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
                Página3 Ao Vivo
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Dias preenchidos na planilha saltam em 3D • Feriados nacionais brasileiros integrados automaticamente
            </p>
          </div>

          {months.length > 1 && (
            <div className="flex items-center gap-1 ml-2">
              <button
                type="button"
                onClick={() =>
                  setSelectedMonthIndex((prev) =>
                    prev > 0 ? prev - 1 : months.length - 1
                  )
                }
                className="p-2 rounded-full bg-white/5 hover:bg-white/15 text-slate-200 border border-white/10 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setSelectedMonthIndex((prev) =>
                    prev < months.length - 1 ? prev + 1 : 0
                  )
                }
                className="p-2 rounded-full bg-white/5 hover:bg-white/15 text-slate-200 border border-white/10 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Filter Chips & 3D Tilt Toggle */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilterMode('TODOS')}
            className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
              filterMode === 'TODOS'
                ? 'bg-white text-slate-950 shadow-md'
                : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/10'
            }`}
          >
            Mês Completo ({currentMonth.days.length} dias)
          </button>

          <button
            type="button"
            onClick={() =>
              setFilterMode((prev) =>
                prev === 'PREENCHIDOS' ? 'TODOS' : 'PREENCHIDOS'
              )
            }
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
              filterMode === 'PREENCHIDOS'
                ? 'bg-cyan-400 text-slate-950 shadow-md shadow-cyan-400/30'
                : 'bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25 border border-cyan-400/30'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Dias Preenchidos ({currentMonth.daysWithEventsCount})</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setFilterMode((prev) => (prev === 'FERIADOS' ? 'TODOS' : 'FERIADOS'))
            }
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
              filterMode === 'FERIADOS'
                ? 'bg-rose-400 text-slate-950 shadow-md shadow-rose-400/30'
                : 'bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 border border-rose-400/30'
            }`}
          >
            <Flag className="w-3.5 h-3.5" />
            <span>Feriados Nacionais ({currentMonth.holidaysCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setIs3DIsometric((prev) => !prev)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
              is3DIsometric
                ? 'bg-purple-500/25 text-purple-200 border-purple-400/50 shadow-[0_0_20px_rgba(168,85,247,0.3)]'
                : 'bg-white/5 text-slate-300 border-white/10'
            }`}
            title="Alternar inclinação perspectiva 3D"
          >
            <Box className="w-3.5 h-3.5" />
            <span>Perspectiva 3D: {is3DIsometric ? 'Ativa' : '2D'}</span>
          </button>
        </div>
      </div>

      {/* Main Split View: 3D Perspective Calendar Grid + Lateral Detailed Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: 3D Holographic Monthly Matrix (8 cols) */}
        <div
          className="xl:col-span-8 rounded-3xl bg-slate-950/70 backdrop-blur-2xl border border-white/10 p-5 sm:p-6 shadow-[0_25px_80px_rgba(0,0,0,0.85)] overflow-hidden"
          style={{
            perspective: is3DIsometric ? '1500px' : 'none',
          }}
        >
          <motion.div
            animate={{
              rotateX: is3DIsometric ? 11 : 0,
              rotateY: is3DIsometric ? -2.5 : 0,
              scale: is3DIsometric ? 0.985 : 1,
            }}
            transition={{ type: 'spring', stiffness: 180, damping: 24 }}
            style={{ transformStyle: 'preserve-3d' }}
            className="space-y-3"
          >
            {/* Weekday Headers */}
            <div className="grid grid-cols-7 gap-2.5 text-center">
              {WEEKDAYS_HEADER.map((wd, idx) => (
                <div
                  key={wd}
                  className={`py-2 rounded-xl text-[10px] sm:text-xs font-black tracking-wider border ${
                    idx === 0 || idx === 6
                      ? 'bg-slate-900/80 text-amber-300/90 border-amber-500/20'
                      : 'bg-slate-900/60 text-slate-300 border-white/5'
                  }`}
                >
                  {wd}
                </div>
              ))}
            </div>

            {/* 7-Column Calendar Day Tiles */}
            <div className="grid grid-cols-7 gap-2.5">
              {/* Leading empty cells before day 1 */}
              {Array.from({ length: currentMonth.leadingEmptySlots }).map(
                (_, idx) => (
                  <div
                    key={`empty-${idx}`}
                    className="min-h-[112px] sm:min-h-[126px] rounded-2xl bg-white/[0.01] border border-white/[0.03]"
                  />
                )
              )}

              {/* Actual Days of the Month */}
              {currentMonth.days.map((day) => {
                const isSelected = activeDay?.dateISO === day.dateISO;
                const isMultiEvent = day.events.length > 1;
                const matches = dayMatchesFilter(day);

                // Calculate 3D Z-elevation based on number of filled events or holiday
                const zElevation = isSelected
                  ? 32
                  : isMultiEvent
                  ? 22
                  : day.hasEvents
                  ? 16
                  : day.isHoliday
                  ? 12
                  : 0;

                const primaryColorHex = day.hasEvents
                  ? day.events[0].colorHex
                  : day.isHoliday
                  ? '#f43f5e'
                  : '#334155';

                return (
                  <motion.button
                    key={day.dateISO}
                    type="button"
                    onMouseEnter={() => setHoveredDayISO(day.dateISO)}
                    onMouseLeave={() => setHoveredDayISO(null)}
                    onClick={() => setSelectedDayISO(day.dateISO)}
                    animate={{
                      z: is3DIsometric ? zElevation : 0,
                      y:
                        day.hasEvents || day.isHoliday
                          ? isSelected
                            ? -8
                            : -4
                          : 0,
                      opacity: matches ? 1 : 0.25,
                    }}
                    whileHover={{
                      scale: 1.045,
                      y: -9,
                    }}
                    transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                    style={{
                      transformStyle: 'preserve-3d',
                      borderColor: isSelected
                        ? '#38bdf8'
                        : day.hasEvents
                        ? `${primaryColorHex}88`
                        : day.isHoliday
                        ? 'rgba(244,63,94,0.55)'
                        : 'rgba(255,255,255,0.07)',
                      boxShadow: isSelected
                        ? '0 20px 40px -10px rgba(56,189,248,0.45), 0 0 20px rgba(56,189,248,0.25)'
                        : day.hasEvents
                        ? `0 16px 32px -8px ${primaryColorHex}40, inset 0 1px 0 0 rgba(255,255,255,0.2)`
                        : day.isHoliday
                        ? '0 14px 28px -8px rgba(244,63,94,0.3)'
                        : undefined,
                    }}
                    className={`relative min-h-[112px] sm:min-h-[126px] rounded-2xl p-2.5 flex flex-col justify-between text-left border transition-colors cursor-pointer ${
                      day.hasEvents
                        ? 'bg-gradient-to-br from-slate-900/95 via-slate-900/90 to-slate-950'
                        : day.isHoliday
                        ? 'bg-gradient-to-br from-rose-950/45 via-slate-900/85 to-slate-950'
                        : 'bg-slate-950/55 hover:bg-slate-900/75'
                    }`}
                  >
                    {/* Top Row: Day Number + Multi-Event / Holiday Counter Badge */}
                    <div className="flex items-start justify-between gap-1 w-full">
                      <span
                        className={`text-sm sm:text-base font-black tabular-nums leading-none ${
                          day.hasEvents
                            ? 'text-white'
                            : day.isHoliday
                            ? 'text-rose-300'
                            : day.isWeekend
                            ? 'text-slate-400'
                            : 'text-slate-300'
                        }`}
                      >
                        {String(day.day).padStart(2, '0')}
                      </span>

                      <div className="flex items-center gap-1">
                        {day.isHoliday && (
                          <span
                            className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-rose-500/25 text-rose-300 border border-rose-400/40 flex items-center gap-0.5"
                            title={day.holiday?.name}
                          >
                            <Flag className="w-2.5 h-2.5" />
                            <span className="hidden sm:inline">FERIADO</span>
                          </span>
                        )}

                        {day.hasEvents && (
                          <span
                            style={{
                              backgroundColor: `${primaryColorHex}30`,
                              borderColor: `${primaryColorHex}70`,
                              color: '#ffffff',
                            }}
                            className="px-1.5 py-0.5 rounded-full text-[9px] font-mono font-black border shadow-sm"
                          >
                            {day.events.length}{' '}
                            {day.events.length === 1 ? 'item' : 'itens'}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Middle/Bottom: Stacked Event Pills + Automatic National Holiday Pill */}
                    <div className="mt-1.5 space-y-1 w-full overflow-hidden">
                      {day.holiday && (
                        <div className="px-1.5 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/40 text-[9px] font-bold text-rose-200 truncate">
                          🇧🇷 {day.holiday.name}
                        </div>
                      )}

                      {day.events.map((ev) => (
                        <div
                          key={ev.id}
                          style={{
                            borderLeftColor: ev.colorHex,
                          }}
                          className={`px-1.5 py-0.5 rounded-md border border-l-2 text-[9px] sm:text-[10px] font-bold truncate ${ev.badgeClass}`}
                          title={ev.title}
                        >
                          {ev.title}
                        </div>
                      ))}

                      {!day.hasEvents && !day.isHoliday && (
                        <div className="text-[9px] text-slate-600 font-mono pt-4">
                          Livre
                        </div>
                      )}
                    </div>

                    {/* Bottom Glowing Bar for Filled Days */}
                    {(day.hasEvents || day.isHoliday) && (
                      <div className="w-full h-1 rounded-full overflow-hidden flex gap-0.5 mt-1">
                        {day.events.map((ev) => (
                          <span
                            key={ev.id}
                            style={{ backgroundColor: ev.colorHex }}
                            className="flex-1 h-full rounded-full"
                          />
                        ))}
                        {day.isHoliday && (
                          <span className="flex-1 h-full rounded-full bg-rose-500" />
                        )}
                      </div>
                    )}
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        </div>

        {/* Right: 3D Day Spotlight & Complete Agenda Timeline (4 cols) */}
        <div className="xl:col-span-4 space-y-4">
          {/* Selected Day Spotlight Card */}
          {activeDay && (
            <motion.div
              key={activeDay.dateISO}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="rounded-3xl bg-slate-950/80 backdrop-blur-2xl border border-white/15 p-5 shadow-2xl space-y-4"
            >
              <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-cyan-400 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Detalhamento do Dia Selecionado
                  </span>
                  <h3 className="text-xl font-black text-white mt-0.5">
                    {activeDay.dateBR} • {activeDay.weekdayFull}
                  </h3>
                </div>

                {selectedDayISO && (
                  <button
                    type="button"
                    onClick={() => setSelectedDayISO(null)}
                    className="p-1.5 rounded-full bg-white/5 hover:bg-white/15 text-slate-300 text-xs cursor-pointer"
                    title="Limpar seleção fixa"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Holiday Banner if Selected Day is a National Holiday */}
              {activeDay.holiday && (
                <div className="rounded-2xl bg-gradient-to-r from-rose-500/20 via-rose-950/40 to-transparent border border-rose-400/40 p-3.5 flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-rose-500/20 text-rose-300 shrink-0">
                    <Flag className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-rose-300 block">
                      {activeDay.holiday.type === 'FERIADO_NACIONAL'
                        ? 'Feriado Nacional Brasileiro'
                        : 'Data Comemorativa / Ponto Facultativo'}
                    </span>
                    <span className="text-sm font-bold text-white">
                      {activeDay.holiday.name}
                    </span>
                  </div>
                </div>
              )}

              {/* List of All Events on that Day (Supports 1, 2, 3, 4+ items on the same day) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-300 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-cyan-400" />
                    Compromissos na Planilha ({activeDay.events.length})
                  </span>
                  {activeDay.events.length > 1 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/30">
                      Múltiplos Eventos no Mesmo Dia
                    </span>
                  )}
                </div>

                {activeDay.events.length > 0 ? (
                  <div className="space-y-2">
                    {activeDay.events.map((ev) => (
                      <div
                        key={ev.id}
                        style={{ borderColor: `${ev.colorHex}66` }}
                        className="rounded-2xl bg-white/[0.04] border p-3.5 flex items-center justify-between gap-3 shadow-lg"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            style={{
                              backgroundColor: `${ev.colorHex}25`,
                              color: ev.colorHex,
                              borderColor: `${ev.colorHex}50`,
                            }}
                            className="w-7 h-7 rounded-xl border font-mono font-black text-xs flex items-center justify-center shrink-0"
                          >
                            #{ev.slotIndex}
                          </span>
                          <div>
                            <div className="text-sm font-black text-white">
                              {ev.title}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {EVENT_CATEGORY_META[ev.category].label}
                            </div>
                          </div>
                        </div>

                        <CheckCircle2
                          className="w-4 h-4 shrink-0"
                          style={{ color: ev.colorHex }}
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl bg-white/[0.02] border border-white/5 p-4 text-center text-xs text-slate-400">
                    Nenhum compromisso preenchido na planilha para este dia.
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* Complete Chronological Timeline of Filled Days & National Holidays */}
          <div className="rounded-3xl bg-slate-950/75 backdrop-blur-2xl border border-white/10 p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-cyan-400" />
                Linha do Tempo • Dias Preenchidos & Feriados
              </h4>
              <span className="text-[11px] font-mono text-cyan-300">
                {highlightedDaysList.length} datas
              </span>
            </div>

            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              <AnimatePresence>
                {highlightedDaysList.map((d) => {
                  const isCurrent = activeDay?.dateISO === d.dateISO;
                  return (
                    <motion.button
                      key={d.dateISO}
                      layout
                      type="button"
                      onClick={() => setSelectedDayISO(d.dateISO)}
                      className={`w-full text-left p-3 rounded-2xl border transition flex items-start justify-between gap-3 cursor-pointer ${
                        isCurrent
                          ? 'bg-cyan-500/15 border-cyan-400/60 shadow-lg shadow-cyan-500/10'
                          : 'bg-white/[0.025] hover:bg-white/[0.06] border-white/10'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-center shrink-0">
                          <span className="text-xs font-black text-white block leading-none">
                            {String(d.day).padStart(2, '0')}/
                            {String(d.month).padStart(2, '0')}
                          </span>
                          <span className="text-[9px] font-bold text-cyan-400 uppercase">
                            {d.weekdayShort}
                          </span>
                        </div>

                        <div className="space-y-1 min-w-0">
                          {d.holiday && (
                            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/40 text-[10px] font-bold text-rose-200">
                              <Flag className="w-2.5 h-2.5" />
                              <span>{d.holiday.name}</span>
                            </div>
                          )}

                          <div className="flex flex-wrap gap-1">
                            {d.events.map((ev) => (
                              <span
                                key={ev.id}
                                className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${ev.badgeClass}`}
                              >
                                {ev.title}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      {d.events.length > 1 && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40 text-[10px] font-mono font-bold shrink-0">
                          {d.events.length}×
                        </span>
                      )}
                    </motion.button>
                  );
                })}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
