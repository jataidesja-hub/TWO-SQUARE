import React, { useRef } from 'react';
import {
  RefreshCw,
  Search,
  Filter,
  MapPin,
  Box,
  BarChart3,
  Layers,
  Upload,
  RotateCcw,
  Car,
  Truck,
  CheckCircle2,
} from 'lucide-react';
import type { FilterState, FleetSummaryTotals } from '../types/fleet';
import { formatBRL } from '../utils/formatters';

export type ActiveTab = 'map' | 'scene3d' | 'quotes' | 'bases';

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
  isLoading: boolean;
  lastUpdated: Date | null;
  dataSourceLabel: string;
  onRefreshSheet: () => void;
  onUploadFile: (file: File) => void;
}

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
  isLoading,
  lastUpdated,
  dataSourceLabel,
  onRefreshSheet,
  onUploadFile,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const hasActiveFilters =
    filters.estado !== 'TODOS' ||
    filters.poloEndereco !== 'TODOS' ||
    filters.modelo !== 'TODOS' ||
    filters.base !== 'TODOS' ||
    filters.busca.trim() !== '';

  const tabs: Array<{ id: ActiveTab; label: string; icon: React.ReactNode; badge?: string }> = [
    {
      id: 'map',
      label: '1. Mapa 3D & Regiões',
      icon: <MapPin className="w-4 h-4" />,
      badge: `${estados.length} UFs`,
    },
    {
      id: 'scene3d',
      label: '2. Cena 3D Interativa',
      icon: <Box className="w-4 h-4" />,
      badge: 'WebGL',
    },
    {
      id: 'quotes',
      label: '3. Cotações & Comparativo',
      icon: <BarChart3 className="w-4 h-4" />,
      badge: '4 Locadoras',
    },
    {
      id: 'bases',
      label: '4. Frota por Base & Insights',
      icon: <Layers className="w-4 h-4" />,
      badge: `${summary.totalCarros} Carros`,
    },
  ];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
      e.target.value = '';
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-xl border-b border-slate-800/80 shadow-2xl">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-3 space-y-3">
        {/* Top Row: Brand, Quick KPIs & Action Buttons */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-500 via-blue-600 to-indigo-700 flex items-center justify-center shadow-lg shadow-cyan-500/20 border border-cyan-400/30">
              <span className="font-extrabold text-white tracking-tighter text-lg">2S</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-extrabold tracking-tight bg-gradient-to-r from-white via-cyan-100 to-slate-300 bg-clip-text text-transparent">
                  TWO SQUARE
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  <CheckCircle2 className="w-3 h-3" />
                  {dataSourceLabel}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Inteligência Geográfica & Comparativo de Locação de Frota (12m LM vs 6m Unidas / Localiza / Movida)
                {lastUpdated && (
                  <span className="ml-2 text-slate-500">
                    • Atualizado às {lastUpdated.toLocaleTimeString('pt-BR')}
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Right Quick Summary Pill & Refresh Action */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="hidden xl:flex items-center gap-3 px-3.5 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 text-xs">
              <div className="flex items-center gap-1.5">
                <Car className="w-3.5 h-3.5 text-cyan-400" />
                <span className="text-slate-400">Frota:</span>
                <span className="font-bold text-white tabular-nums">{summary.totalCarros}</span>
              </div>
              <span className="text-slate-700">|</span>
              <div className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <span className="text-slate-400">4x4:</span>
                <span className="font-bold text-amber-300 tabular-nums">{summary.total4x4}</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-cyan-400" />
                <span className="text-slate-400">POLO:</span>
                <span className="font-bold text-cyan-300 tabular-nums">{summary.totalPolo}</span>
              </div>
              <span className="text-slate-700">|</span>
              <div>
                <span className="text-slate-400">Melhor Mensal: </span>
                <span className="font-bold text-emerald-400 tabular-nums">
                  {formatBRL(summary.melhorValorMensalGlobal)}
                </span>
                <span className="text-slate-500 ml-1">({summary.melhorFornecedorGlobal})</span>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={handleFileChange}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700/80 transition cursor-pointer"
              title="Importar arquivo .csv ou .xlsx manualmente"
            >
              <Upload className="w-3.5 h-3.5 text-cyan-400" />
              <span>Importar CSV/XLSX</span>
            </button>

            <button
              type="button"
              onClick={onRefreshSheet}
              disabled={isLoading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 shadow-lg shadow-cyan-500/20 transition disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{isLoading ? 'Sincronizando...' : 'Atualizar Planilha'}</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40 shadow-sm shadow-cyan-500/10'
                    : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 hover:bg-slate-900 border border-slate-800/70'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`px-1.5 py-0.5 text-[10px] rounded-md font-mono ${
                      isActive ? 'bg-cyan-500/25 text-cyan-200' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Persistent Global Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2 pt-1 items-center">
          {/* Search Input */}
          <div className="relative lg:col-span-3">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filters.busca}
              onChange={(e) => setFilters((prev) => ({ ...prev, busca: e.target.value }))}
              placeholder="Buscar base, cidade, polo, UF..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-900/90 border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/60"
            />
          </div>

          {/* Estado Filter */}
          <div className="lg:col-span-2 flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-500 shrink-0 hidden sm:block" />
            <select
              value={filters.estado}
              onChange={(e) => setFilters((prev) => ({ ...prev, estado: e.target.value }))}
              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-500/60"
            >
              <option value="TODOS">Todos os Estados (UF)</option>
              {estados.map((uf) => (
                <option key={uf} value={uf}>
                  Estado: {uf}
                </option>
              ))}
            </select>
          </div>

          {/* Polo / Endereço Filter */}
          <div className="lg:col-span-2">
            <select
              value={filters.poloEndereco}
              onChange={(e) => setFilters((prev) => ({ ...prev, poloEndereco: e.target.value }))}
              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-500/60"
            >
              <option value="TODOS">Todos os Polos / Endereços</option>
              {polos.map((polo) => (
                <option key={polo} value={polo}>
                  Polo: {polo}
                </option>
              ))}
            </select>
          </div>

          {/* Base Filter */}
          <div className="lg:col-span-2">
            <select
              value={filters.base}
              onChange={(e) => setFilters((prev) => ({ ...prev, base: e.target.value }))}
              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-500/60"
            >
              <option value="TODOS">Todas as Bases ({bases.length})</option>
              {bases.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          {/* Modelo Segmented Control: Todos / 4x4 / POLO */}
          <div className="lg:col-span-3 flex items-center justify-between gap-1.5">
            <div className="flex items-center bg-slate-900/95 p-0.5 rounded-lg border border-slate-800 flex-1">
              {(['TODOS', '4x4', 'POLO'] as const).map((mod) => {
                const active = filters.modelo === mod;
                return (
                  <button
                    key={mod}
                    type="button"
                    onClick={() => setFilters((prev) => ({ ...prev, modelo: mod }))}
                    className={`flex-1 flex items-center justify-center gap-1 py-1 px-2 rounded-md text-xs font-semibold transition cursor-pointer ${
                      active
                        ? mod === '4x4'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          : mod === 'POLO'
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                          : 'bg-slate-800 text-white border border-slate-700'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {mod === '4x4' && <Truck className="w-3 h-3" />}
                    {mod === 'POLO' && <Car className="w-3 h-3" />}
                    <span>{mod === 'TODOS' ? 'Todos' : mod}</span>
                  </button>
                );
              })}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                title="Limpar filtros"
                className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
