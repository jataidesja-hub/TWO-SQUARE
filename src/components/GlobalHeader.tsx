import React, { useRef } from 'react';
import { motion } from 'framer-motion';
import {
  RefreshCw,
  Search,
  Globe,
  BarChart3,
  Layers,
  Upload,
  X,
  Sparkles,
  Truck,
  Play,
  Tv,
  Square,
  Settings,
  Calendar,
  RotateCcw,
} from 'lucide-react';
import type { FilterState, FleetSummaryTotals } from '../types/fleet';
import type { DeliverySummary } from '../types/delivery';
import type { CalendarSummary } from '../types/calendar';
import type { UnidasGlobalSummary } from '../types/unidas';
import { formatBRL, formatPercent } from '../utils/formatters';

export type ActiveTab =
  | 'map'
  | 'deliveries'
  | 'unidas'
  | 'calendar'
  | 'quotes'
  | 'bases';

interface GlobalHeaderProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  resetFilters: () => void;
  estados: string[];
  polos: string[];
  bases: string[];
  summary: FleetSummaryTotals;
  deliverySummary?: DeliverySummary;
  unidasSummary?: UnidasGlobalSummary;
  calendarSummary?: CalendarSummary;
  isLoading: boolean;
  lastUpdated: Date | null;
  dataSourceLabel: string;
  onRefreshSheet: () => void;
  onUploadFile: (file: File) => void;
  onReplayIntro?: () => void;
  isPresentationMode?: boolean;
  presentationRemainingSec?: number;
  onTogglePresentation?: () => void;
  onOpenPresentationSettings?: () => void;
}

const TAB_HEADER_TITLES: Record<ActiveTab, string> = {
  map: 'TWO SQUARE',
  deliveries: 'ENTREGA E STATUS FROTA LM',
  unidas: 'DEVOLUÇÃO UNIDAS',
  calendar: 'CALENDÁRIO 3D & FERIADOS',
  quotes: 'COMPARATIVO & COTAÇÕES',
  bases: 'FROTA & INSIGHTS',
};

export const GlobalHeader: React.FC<GlobalHeaderProps> = ({
  activeTab,
  setActiveTab,
  filters,
  setFilters,
  resetFilters,
  estados,
  polos,
  bases,
  summary,
  deliverySummary,
  unidasSummary,
  calendarSummary,
  isLoading,
  onRefreshSheet,
  onUploadFile,
  onReplayIntro,
  isPresentationMode = false,
  presentationRemainingSec = 20,
  onTogglePresentation,
  onOpenPresentationSettings,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const hasActiveFilters =
    filters.estado !== 'TODOS' ||
    filters.poloEndereco !== 'TODOS' ||
    filters.modelo !== 'TODOS' ||
    filters.base !== 'TODOS' ||
    filters.busca.trim() !== '';

  const tabs: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> = [
    { id: 'map', label: 'TWO SQUARE', icon: <Globe className="w-4 h-4" /> },
    { id: 'deliveries', label: 'Entrega e Status Frota LM', icon: <Truck className="w-4 h-4" /> },
    { id: 'unidas', label: 'Devolução Unidas', icon: <RotateCcw className="w-4 h-4" /> },
    { id: 'calendar', label: 'Calendário 3D', icon: <Calendar className="w-4 h-4" /> },
    { id: 'quotes', label: 'Comparativo & Cotações', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'bases', label: 'Frota & Insights', icon: <Layers className="w-4 h-4" /> },
  ];

  const isFullViewport3D = activeTab === 'map' || activeTab === 'deliveries';

  const dynamicBrandTitle = TAB_HEADER_TITLES[activeTab];

  return (
    <div
      className={
        isFullViewport3D
          ? 'fixed top-4 left-1/2 -translate-x-1/2 z-40 w-[96%] max-w-[1540px] pointer-events-none'
          : 'sticky top-0 z-40 w-full bg-[#030712]/85 backdrop-blur-2xl border-b border-white/5 pt-3 pb-3.5 px-4 sm:px-6'
      }
    >
      <div className="max-w-[1540px] mx-auto flex flex-col gap-2.5">
        {/* Primary Floating Glass Capsule */}
        <motion.div
          initial={{ y: -30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-full bg-slate-950/65 backdrop-blur-2xl border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.75)]"
        >
          {/* Dynamic Brand Identity that changes together with the active tab */}
          <div className="flex items-center gap-3 pl-1">
            <div className="relative flex items-center justify-center w-9 h-9 rounded-full bg-gradient-to-tr from-cyan-500 via-blue-500 to-indigo-600 shadow-lg shadow-cyan-500/30">
              <Sparkles className="w-4 h-4 text-white" />
              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-slate-950 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <motion.span
                  key={dynamicBrandTitle}
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className="text-sm font-black tracking-wider bg-gradient-to-r from-white via-cyan-200 to-blue-300 bg-clip-text text-transparent uppercase"
                >
                  {dynamicBrandTitle}
                </motion.span>
                <span className="hidden sm:inline-block text-[10px] font-mono uppercase tracking-widest px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                  Live Sheet
                </span>
              </div>
            </div>
          </div>

          {/* Fluid Sliding Navigation Dock */}
          <div className="flex items-center gap-1 bg-slate-900/70 p-1 rounded-full border border-white/5">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    isActive ? 'text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="activeTabPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-500 shadow-lg shadow-cyan-500/25"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    {tab.icon}
                    <span>{tab.label}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Live Telemetry Counters & Sync Trigger (Adapts to active tab) */}
          <div className="flex items-center gap-3 pr-1">
            {activeTab === 'unidas' && unidasSummary ? (
              <div className="hidden xl:flex items-center gap-3 text-xs bg-white/[0.03] px-3.5 py-1.5 rounded-full border border-white/5">
                <span className="flex items-center gap-1.5">
                  <span className="text-slate-400">Unidas:</span>
                  <strong className="text-white tabular-nums">
                    {unidasSummary.totalVeiculos}
                  </strong>
                </span>
                <span className="text-white/10">•</span>
                <span className="flex items-center gap-1 text-emerald-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span className="tabular-nums font-bold">
                    {unidasSummary.totalDevolvidos}
                  </span>
                  <span className="text-[10px] opacity-80">Devolvidos</span>
                </span>
                <span className="flex items-center gap-1 text-amber-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  <span className="tabular-nums font-bold">
                    {unidasSummary.totalFaltam}
                  </span>
                  <span className="text-[10px] opacity-80">Faltam</span>
                </span>
                <span className="text-white/10">•</span>
                <span className="text-cyan-300 font-bold tabular-nums">
                  {formatPercent(unidasSummary.pctDevolvido)}
                </span>
              </div>
            ) : activeTab === 'calendar' && calendarSummary ? (
              <div className="hidden xl:flex items-center gap-3 text-xs bg-white/[0.03] px-3.5 py-1.5 rounded-full border border-white/5">
                <span className="flex items-center gap-1.5">
                  <span className="text-slate-400">Eventos:</span>
                  <strong className="text-white tabular-nums">
                    {calendarSummary.totalEvents}
                  </strong>
                </span>
                <span className="text-white/10">•</span>
                <span className="flex items-center gap-1 text-cyan-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                  <span className="tabular-nums font-bold">
                    {calendarSummary.daysWithEvents}
                  </span>
                  <span className="text-[10px] opacity-80">Dias Preenchidos</span>
                </span>
                <span className="text-white/10">•</span>
                <span className="flex items-center gap-1 text-rose-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                  <span className="tabular-nums font-bold">
                    {calendarSummary.totalHolidaysInMonths}
                  </span>
                  <span className="text-[10px] opacity-80">Feriados Nacionais</span>
                </span>
              </div>
            ) : activeTab === 'deliveries' && deliverySummary ? (
              <div className="hidden xl:flex items-center gap-3 text-xs bg-white/[0.03] px-3.5 py-1.5 rounded-full border border-white/5">
                <span className="flex items-center gap-1.5">
                  <span className="text-slate-400">Frota LM:</span>
                  <strong className="text-white tabular-nums">
                    {deliverySummary.totalVeiculos}
                  </strong>
                </span>
                <span className="text-white/10">•</span>
                <span className="flex items-center gap-1 text-emerald-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span className="tabular-nums font-bold">
                    {deliverySummary.totalEntregues}
                  </span>
                  <span className="text-[10px] opacity-80">Entregues</span>
                </span>
                <span className="flex items-center gap-1 text-amber-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  <span className="tabular-nums font-bold">
                    {deliverySummary.totalEmProcesso}
                  </span>
                  <span className="text-[10px] opacity-80">Em Processo</span>
                </span>
                <span className="text-white/10">•</span>
                <span className="text-cyan-300 font-bold tabular-nums">
                  {formatPercent(deliverySummary.pctConcluido)} concluído
                </span>
              </div>
            ) : (
              <div className="hidden xl:flex items-center gap-3 text-xs bg-white/[0.03] px-3.5 py-1.5 rounded-full border border-white/5">
                <span className="flex items-center gap-1.5">
                  <span className="text-slate-400">Frota:</span>
                  <strong className="text-white tabular-nums">{summary.totalCarros}</strong>
                </span>
                <span className="text-white/10">•</span>
                <span className="flex items-center gap-1 text-amber-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  <span className="tabular-nums font-bold">{summary.total4x4}</span>
                  <span className="text-[10px] opacity-80">4x4</span>
                </span>
                <span className="flex items-center gap-1 text-cyan-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                  <span className="tabular-nums font-bold">{summary.totalPolo}</span>
                  <span className="text-[10px] opacity-80">POLO</span>
                </span>
                <span className="text-white/10">•</span>
                <span className="text-emerald-300 font-bold tabular-nums">
                  {formatBRL(summary.melhorValorMensalGlobal)}
                  <span className="text-[10px] text-slate-400 font-normal ml-1">/mês</span>
                </span>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onUploadFile(file);
                  e.target.value = '';
                }
              }}
            />

            {onTogglePresentation && (
              <div className="flex items-center rounded-full bg-purple-500/15 border border-purple-400/35 overflow-hidden">
                <button
                  type="button"
                  onClick={onTogglePresentation}
                  title={
                    isPresentationMode
                      ? 'Sair do Modo Apresentação (ESC)'
                      : 'Iniciar Modo Apresentação'
                  }
                  className={`relative flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                    isPresentationMode
                      ? 'bg-emerald-500/30 text-emerald-200 shadow-[0_0_20px_rgba(16,185,129,0.35)]'
                      : 'hover:bg-purple-500/25 text-purple-200'
                  }`}
                >
                  {isPresentationMode ? (
                    <>
                      <Square className="w-3 h-3 fill-emerald-300 text-emerald-300 animate-pulse" />
                      <span>Apresentação • {presentationRemainingSec}s</span>
                    </>
                  ) : (
                    <>
                      <Tv className="w-3.5 h-3.5 text-purple-300" />
                      <span className="hidden sm:inline">Modo Apresentação</span>
                    </>
                  )}
                </button>

                {onOpenPresentationSettings && (
                  <button
                    type="button"
                    onClick={onOpenPresentationSettings}
                    title="Configurar páginas, ordem e tempo do Modo Apresentação"
                    className="px-2.5 py-1.5 border-l border-purple-400/25 hover:bg-purple-500/30 text-purple-200 hover:text-white transition cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {onReplayIntro && (
              <button
                type="button"
                onClick={onReplayIntro}
                title="Reproduzir vídeo de abertura"
                className="p-2 rounded-full bg-white/5 hover:bg-cyan-500/20 text-cyan-300 hover:text-cyan-200 border border-white/10 transition cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Carregar CSV ou XLSX manualmente"
              className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 transition cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onRefreshSheet}
              disabled={isLoading}
              title="Sincronizar agora com a planilha Google Sheets"
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-400/30 transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Atualizar Planilha</span>
            </button>
          </div>
        </motion.div>

        {/* Secondary Floating Interactive Filter Ribbon */}
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.08, ease: 'easeOut' }}
          className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-full bg-slate-950/55 backdrop-blur-xl border border-white/10 shadow-xl mx-auto w-full max-w-[1320px]"
        >
          {/* Instant Search Pill */}
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-cyan-400/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filters.busca}
              onChange={(e) => setFilters((prev) => ({ ...prev, busca: e.target.value }))}
              placeholder={
                activeTab === 'unidas'
                  ? 'Pesquisar projeto, placa, modelo ou data de devolução Unidas...'
                  : activeTab === 'calendar'
                  ? 'Pesquisar evento no calendário (Pedágio, Unidas, Localiza, Feriado...)'
                  : activeTab === 'deliveries'
                  ? 'Pesquisar placa, chassi, cidade, modelo ou status...'
                  : 'Pesquisar cidade, subestação, polo ou UF...'
              }
              className="w-full pl-8 pr-3 py-1 rounded-full bg-transparent text-xs text-white placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          {/* Interactive UF Pills */}
          {activeTab !== 'calendar' && activeTab !== 'unidas' && (
            <div className="flex items-center gap-1 overflow-x-auto py-0.5">
              <button
                type="button"
                onClick={() => setFilters((prev) => ({ ...prev, estado: 'TODOS' }))}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                  filters.estado === 'TODOS'
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                Brasil
              </button>
              {estados.map((uf) => {
                const active = filters.estado === uf;
                return (
                  <button
                    key={uf}
                    type="button"
                    onClick={() =>
                      setFilters((prev) => ({
                        ...prev,
                        estado: prev.estado === uf ? 'TODOS' : uf,
                      }))
                    }
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
                      active
                        ? 'bg-cyan-400 text-slate-950 shadow-md shadow-cyan-400/30'
                        : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {uf}
                  </button>
                );
              })}
            </div>
          )}

          {activeTab !== 'deliveries' && activeTab !== 'calendar' && activeTab !== 'unidas' && (
            <>
              <div className="h-4 w-px bg-white/10 hidden md:block" />

              {/* Minimalist Polo & Base Selectors */}
              <div className="flex items-center gap-1.5">
                <select
                  value={filters.poloEndereco}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, poloEndereco: e.target.value }))
                  }
                  className="px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-slate-200 focus:outline-none cursor-pointer max-w-[165px] truncate"
                >
                  <option value="TODOS" className="bg-slate-950">
                    Polo: Todos ({polos.length})
                  </option>
                  {polos.map((p) => (
                    <option key={p} value={p} className="bg-slate-950">
                      {p}
                    </option>
                  ))}
                </select>

                <select
                  value={filters.base}
                  onChange={(e) => setFilters((prev) => ({ ...prev, base: e.target.value }))}
                  className="px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-slate-200 focus:outline-none cursor-pointer max-w-[165px] truncate"
                >
                  <option value="TODOS" className="bg-slate-950">
                    Base: Todas ({bases.length})
                  </option>
                  {bases.map((b) => (
                    <option key={b} value={b} className="bg-slate-950">
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              {/* Fluid Model Toggle Pills: Todos / 4x4 / POLO */}
              <div className="flex items-center gap-1 bg-white/5 p-0.5 rounded-full border border-white/10">
                {(['TODOS', '4x4', 'POLO'] as const).map((mod) => {
                  const active = filters.modelo === mod;
                  return (
                    <button
                      key={mod}
                      type="button"
                      onClick={() => setFilters((prev) => ({ ...prev, modelo: mod }))}
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold transition cursor-pointer ${
                        active
                          ? mod === '4x4'
                            ? 'bg-amber-400 text-slate-950 shadow-sm shadow-amber-400/40'
                            : mod === 'POLO'
                            ? 'bg-cyan-400 text-slate-950 shadow-sm shadow-cyan-400/40'
                            : 'bg-white text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {mod === 'TODOS' ? 'Todos' : mod}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-[11px] font-semibold transition cursor-pointer"
            >
              <X className="w-3 h-3" />
              <span>Limpar</span>
            </button>
          )}
        </motion.div>
      </div>
    </div>
  );
};
