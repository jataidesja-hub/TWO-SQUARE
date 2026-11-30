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
                Calendário • {currentMonth.monthName}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
                Página3 Ao Vivo
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Dias preenchidos destacados em botões elevados à frente • Feriados nacionais integrados automaticamente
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

        {/* Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilterMode('TODOS')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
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
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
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
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
              filterMode === 'FERIADOS'
                ? 'bg-rose-400 text-slate-950 shadow-md shadow-rose-400/30'
                : 'bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 border border-rose-400/30'
            }`}
          >
            <Flag className="w-3.5 h-3.5" />
            <span>Feriados Nacionais ({currentMonth.holidaysCount})</span>
          </button>
        </div>
      </div>

      {/* Main Split View: Straight Calendar Matrix with Pop-Out 3D Tactile Buttons + Lateral Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Straight Monthly Matrix (8 cols) */}
        <div className="xl:col-span-8 rounded-3xl bg-slate-950/75 backdrop-blur-2xl border border-white/10 p-5 sm:p-6 shadow-[0_25px_80px_rgba(0,0,0,0.85)]">
          <div className="space-y-3.5">
            {/* Weekday Headers */}
            <div className="grid grid-cols-7 gap-3 text-center">
              {WEEKDAYS_HEADER.map((wd, idx) => (
                <div
                  key={wd}
                  className={`py-2.5 rounded-xl text-[10px] sm:text-xs font-black tracking-wider border ${
                    idx === 0 || idx === 6
                      ? 'bg-slate-900/90 text-amber-300/90 border-amber-500/25'
                      : 'bg-slate-900/70 text-slate-300 border-white/10'
                  }`}
                >
                  {wd}
                </div>
              ))}
            </div>

            {/* 7-Column Square Calendar Grid */}
            <div className="grid grid-cols-7 gap-3">
              {/* Leading empty slots */}
              {Array.from({ length: currentMonth.leadingEmptySlots }).map(
                (_, idx) => (
                  <div
                    key={`empty-${idx}`}
                    className="aspect-square rounded-2xl bg-slate-950/20 border border-white/[0.02]"
                  />
                )
              )}

              {/* Actual Days of the Month */}
              {currentMonth.days.map((day) => {
                const isSelected = activeDay?.dateISO === day.dateISO;
                const isElevated = day.hasEvents || day.isHoliday;
                const matches = dayMatchesFilter(day);

                const primaryColorHex = day.hasEvents
                  ? day.events[0].colorHex
                  : day.isHoliday
                  ? '#f43f5e'
                  : '#1e293b';

                // 3D Tactile Keycap Box-Shadow for filled / holiday square buttons
                const elevatedBoxShadow = isSelected
                  ? `0 8px 0 0 #0284c7, 0 22px 38px -6px rgba(56,189,248,0.55), inset 0 2px 0 0 rgba(255,255,255,0.45)`
                  : day.hasEvents
                  ? `0 7px 0 0 ${primaryColorHex}99, 0 18px 32px -6px ${primaryColorHex}55, inset 0 2px 0 0 rgba(255,255,255,0.3)`
                  : day.isHoliday
                  ? `0 6px 0 0 rgba(225,29,72,0.7), 0 16px 28px -6px rgba(244,63,94,0.4), inset 0 2px 0 0 rgba(255,255,255,0.25)`
                  : 'inset 0 2px 6px rgba(0,0,0,0.6)';

                return (
                  <motion.button
                    key={day.dateISO}
                    type="button"
                    onMouseEnter={() => setHoveredDayISO(day.dateISO)}
                    onMouseLeave={() => setHoveredDayISO(null)}
                    onClick={() => setSelectedDayISO(day.dateISO)}
                    animate={{
                      y: isElevated ? (isSelected ? -10 : -7) : 0,
                      scale: isElevated ? (isSelected ? 1.05 : 1.025) : 1,
                      opacity: matches ? 1 : 0.22,
                    }}
                    whileHover={{
                      y: isElevated ? -12 : -3,
                      scale: isElevated ? 1.065 : 1.01,
                    }}
                    whileTap={{
                      y: isElevated ? -2 : 0,
                      scale: 0.99,
                    }}
                    transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                    style={{
                      borderColor: isSelected
                        ? '#38bdf8'
                        : day.hasEvents
                        ? primaryColorHex
                        : day.isHoliday
                        ? '#f43f5e'
                        : 'rgba(255,255,255,0.04)',
                      boxShadow: elevatedBoxShadow,
                    }}
                    className={`relative aspect-square rounded-2xl p-2.5 flex flex-col justify-between text-left transition-colors cursor-pointer ${
                      day.hasEvents
                        ? 'z-20 border-2 bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950'
                        : day.isHoliday
                        ? 'z-10 border-2 bg-gradient-to-b from-rose-950/80 via-slate-900 to-slate-950'
                        : 'z-0 border bg-slate-950/35 hover:bg-slate-900/50 opacity-50 hover:opacity-80'
                    }`}
                  >
                    {/* Top Row: Day Number + Badge */}
                    <div className="flex items-start justify-between gap-1 w-full">
                      <span
                        className={`text-base sm:text-lg font-black tabular-nums leading-none ${
                          day.hasEvents
                            ? 'text-white drop-shadow-[0_2px_6px_rgba(255,255,255,0.35)]'
                            : day.isHoliday
                            ? 'text-rose-300'
                            : 'text-slate-600'
                        }`}
                      >
                        {String(day.day).padStart(2, '0')}
                      </span>

                      <div className="flex items-center gap-1">
                        {day.isHoliday && (
                          <span
                            className="px-1.5 py-0.5 rounded-md text-[8px] sm:text-[9px] font-black bg-rose-500 text-slate-950 shadow-sm flex items-center gap-0.5"
                            title={day.holiday?.name}
                          >
                            <Flag className="w-2.5 h-2.5 fill-slate-950" />
                            <span className="hidden sm:inline">FERIADO</span>
                          </span>
                        )}

                        {day.hasEvents && (
                          <span
                            style={{
                              backgroundColor: primaryColorHex,
                            }}
                            className="px-1.5 py-0.5 rounded-md text-[9px] font-mono font-black text-slate-950 shadow-md"
                          >
                            {day.events.length}{' '}
                            {day.events.length === 1 ? 'item' : 'itens'}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Middle: Event Tags / Holiday Name */}
                    <div className="my-auto space-y-1 w-full overflow-hidden py-0.5">
                      {day.holiday && (
                        <div className="px-1.5 py-0.5 rounded-md bg-rose-500/25 border border-rose-400/50 text-[9px] font-extrabold text-rose-100 truncate">
                          🇧🇷 {day.holiday.name}
                        </div>
                      )}

                      {day.events.map((ev) => (
                        <div
                          key={ev.id}
                          style={{
                            borderLeftColor: ev.colorHex,
                          }}
                          className={`px-1.5 py-0.5 rounded-md border border-l-[3px] text-[9px] sm:text-[10px] font-extrabold truncate shadow-sm ${ev.badgeClass}`}
                          title={ev.title}
                        >
                          {ev.title}
                        </div>
                      ))}
                    </div>

                    {/* Bottom Glowing Accent Bar on Elevated Buttons */}
                    {isElevated ? (
                      <div className="w-full h-1.5 rounded-full overflow-hidden flex gap-0.5 bg-slate-950/60 p-0.2">
                        {day.events.map((ev) => (
                          <span
                            key={ev.id}
                            style={{
                              backgroundColor: ev.colorHex,
                              boxShadow: `0 0 8px ${ev.colorHex}`,
                            }}
                            className="flex-1 h-full rounded-full"
                          />
                        ))}
                        {day.isHoliday && (
                          <span className="flex-1 h-full rounded-full bg-rose-500 shadow-[0_0_8px_#f43f5e]" />
                        )}
                      </div>
                    ) : (
                      <div className="text-[9px] text-slate-700 font-mono">
                        —
                      </div>
                    )}
                  </motion.button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Selected Day Spotlight & Complete Agenda Timeline (4 cols) */}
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

              {/* List of All Events on that Day */}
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
