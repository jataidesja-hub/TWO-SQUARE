import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Car,
  Truck,
  Search,
  ArrowUpDown,
  TrendingDown,
  Layers,
  Calendar,
  Sparkles,
  X,
  RotateCcw,
} from 'lucide-react';
import type {
  UnidasVehicleRecord,
  UnidasReturnStatus,
} from '../types/unidas';
import {
  buildUnidasMonthlyTimeline,
  calculateUnidasSummary,
  groupUnidasByProject,
} from '../services/unidasLoader';
import { formatBRL, formatPercent } from '../utils/formatters';

interface UnidasReturnTabProps {
  records: UnidasVehicleRecord[];
  globalSearch: string;
}

type ProjectSortMode =
  | 'MAIS_PENDENTES'
  | 'MAIOR_PCT'
  | 'MENOR_PCT'
  | 'MAIOR_FROTA'
  | 'AZ';

type VehicleFilterMode =
  | 'TODOS'
  | UnidasReturnStatus
  | '4X4'
  | 'LEVE';

type TableSortField =
  | 'projeto'
  | 'placa'
  | 'modeloCurto'
  | 'fatMensal'
  | 'previsaoTimestamp'
  | 'entregaTimestamp'
  | 'status';

export const UnidasReturnTab: React.FC<UnidasReturnTabProps> = ({
  records,
  globalSearch,
}) => {
  const [selectedProject, setSelectedProject] = useState<string>('TODOS');
  const [projectSort, setProjectSort] = useState<ProjectSortMode>('MAIS_PENDENTES');
  const [vehicleFilter, setVehicleFilter] = useState<VehicleFilterMode>('TODOS');
  const [tableSearch, setTableSearch] = useState('');
  const [sortField, setSortField] = useState<TableSortField>('projeto');
  const [sortAsc, setSortAsc] = useState(true);

  // Filter records by global search first (so top search bar filters projects + KPIs too)
  const searchScopedRecords = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) => {
      const hay = `${r.projeto} ${r.placa} ${r.modelo} ${r.contrato} ${r.previsaoDevolucao} ${r.dataEntregaEfetiva} ${r.status}`.toLowerCase();
      return hay.includes(q);
    });
  }, [records, globalSearch]);

  // All projects derived from searchScopedRecords
  const allProjects = useMemo(() => {
    const grouped = groupUnidasByProject(searchScopedRecords);
    return [...grouped].sort((a, b) => {
      switch (projectSort) {
        case 'MAIS_PENDENTES':
          return b.faltam - a.faltam || b.total - a.total;
        case 'MAIOR_PCT':
          return b.pctDevolvido - a.pctDevolvido || b.total - a.total;
        case 'MENOR_PCT':
          return a.pctDevolvido - b.pctDevolvido || b.faltam - a.faltam;
        case 'MAIOR_FROTA':
          return b.total - a.total;
        case 'AZ':
          return a.projeto.localeCompare(b.projeto, 'pt-BR');
      }
    });
  }, [searchScopedRecords, projectSort]);

  // Active subset (either one clicked project or all)
  const activeRecords = useMemo(() => {
    if (selectedProject === 'TODOS') return searchScopedRecords;
    return searchScopedRecords.filter((r) => r.projeto === selectedProject);
  }, [searchScopedRecords, selectedProject]);

  const summary = useMemo(
    () => calculateUnidasSummary(activeRecords),
    [activeRecords]
  );

  // Chart 1: Project Devolvidos vs Faltam (top 14 or all projects)
  const projectChartData = useMemo(
    () =>
      [...groupUnidasByProject(searchScopedRecords)]
        .sort((a, b) => b.total - a.total)
        .map((p) => ({
          projeto: p.projeto.length > 14 ? `${p.projeto.slice(0, 13)}…` : p.projeto,
          projetoFull: p.projeto,
          Devolvidos: p.devolvidos,
          'Faltam Devolver': p.faltam,
          pct: p.pctDevolvido,
        })),
    [searchScopedRecords]
  );

  // Chart 2: Monthly Forecast vs Actual Returns Wave
  const monthlyWaveData = useMemo(
    () => buildUnidasMonthlyTimeline(activeRecords),
    [activeRecords]
  );

  // Table filtered & sorted rows
  const tableRecords = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    const filtered = activeRecords.filter((r) => {
      if (vehicleFilter === 'DEVOLVIDO' && !r.isDevolvido) return false;
      if (vehicleFilter === 'A_DEVOLVER' && r.isDevolvido) return false;
      if (vehicleFilter === 'ATRASADO' && r.status !== 'ATRASADO') return false;
      if (vehicleFilter === '4X4' && r.categoriaVeiculo !== '4x4 / Picape') return false;
      if (vehicleFilter === 'LEVE' && r.categoriaVeiculo !== 'Leve') return false;

      if (q) {
        const hay = `${r.projeto} ${r.placa} ${r.modelo} ${r.contrato} ${r.previsaoDevolucao} ${r.dataEntregaEfetiva}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'projeto':
          cmp = a.projeto.localeCompare(b.projeto, 'pt-BR');
          break;
        case 'placa':
          cmp = a.placa.localeCompare(b.placa, 'pt-BR');
          break;
        case 'modeloCurto':
          cmp = a.modeloCurto.localeCompare(b.modeloCurto, 'pt-BR');
          break;
        case 'fatMensal':
          cmp = a.fatMensal - b.fatMensal;
          break;
        case 'previsaoTimestamp':
          cmp = (a.previsaoTimestamp ?? 0) - (b.previsaoTimestamp ?? 0);
          break;
        case 'entregaTimestamp':
          cmp = (a.entregaTimestamp ?? 0) - (b.entregaTimestamp ?? 0);
          break;
        case 'status':
          cmp = a.status.localeCompare(b.status, 'pt-BR');
          break;
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [activeRecords, vehicleFilter, tableSearch, sortField, sortAsc]);

  const handleTableSort = (field: TableSortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  // Circular Gauge geometry
  const gaugeRadius = 54;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeOffset =
    gaugeCircumference - (summary.pctDevolvido / 100) * gaugeCircumference;

  return (
    <div className="space-y-6 select-none">
      {/* Hero Banner: Circular Progress Gauge + 4 Executive KPI Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left Hero Card: Global Return Percentage Ring */}
        <div className="xl:col-span-4 rounded-3xl bg-gradient-to-br from-slate-900/95 via-slate-950/90 to-emerald-950/35 border border-emerald-500/35 p-5 shadow-[0_25px_70px_rgba(0,0,0,0.8)] flex items-center gap-5 relative overflow-hidden">
          <div className="pointer-events-none absolute -right-12 -top-12 w-40 h-40 rounded-full bg-emerald-500/15 blur-3xl" />

          {/* Animated SVG Donut Ring */}
          <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
            <svg className="w-32 h-32 -rotate-90" viewBox="0 0 128 128">
              <circle
                cx="64"
                cy="64"
                r={gaugeRadius}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="11"
              />
              <motion.circle
                cx="64"
                cy="64"
                r={gaugeRadius}
                fill="none"
                stroke="url(#unidasGaugeGrad)"
                strokeWidth="11"
                strokeLinecap="round"
                strokeDasharray={gaugeCircumference}
                initial={{ strokeDashoffset: gaugeCircumference }}
                animate={{ strokeDashoffset: gaugeOffset }}
                transition={{ duration: 0.9, ease: 'easeOut' }}
              />
              <defs>
                <linearGradient id="unidasGaugeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#10b981" />
                  <stop offset="55%" stopColor="#06b6d4" />
                  <stop offset="100%" stopColor="#38bdf8" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-2xl font-black text-white tabular-nums leading-none">
                {formatPercent(summary.pctDevolvido)}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 mt-1">
                Devolvido
              </span>
            </div>
          </div>

          <div className="space-y-2 min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-emerald-400">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {selectedProject === 'TODOS'
                  ? 'Desmobilização Unidas'
                  : `Projeto: ${selectedProject}`}
              </span>
            </div>
            <h2 className="text-xl font-black text-white tracking-tight leading-tight">
              {summary.totalDevolvidos} de {summary.totalVeiculos} carros entregues
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Faltam <strong className="text-amber-300">{summary.totalFaltam} veículos</strong> (
              {formatPercent(summary.pctFaltam)}) para encerrar a devolução da frota selecionada.
            </p>

            {selectedProject !== 'TODOS' && (
              <button
                type="button"
                onClick={() => setSelectedProject('TODOS')}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              >
                <X className="w-3 h-3" />
                <span>Ver Todos os Projetos</span>
              </button>
            )}
          </div>
        </div>

        {/* Right 4 KPI Cards Grid */}
        <div className="xl:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* KPI 1: Já Devolvidos + Economia Mensal */}
          <div className="rounded-3xl bg-slate-900/85 border border-emerald-500/35 p-4 shadow-xl flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                Já Devolvidos
              </span>
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="my-2">
              <div className="text-3xl font-black text-white tabular-nums">
                {summary.totalDevolvidos}
                <span className="text-xs font-semibold text-emerald-400 ml-1.5">
                  ({formatPercent(summary.pctDevolvido)})
                </span>
              </div>
              <span className="text-[11px] text-slate-400">
                Com Data da Entrega preenchida
              </span>
            </div>
            <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
              <span className="text-slate-400 flex items-center gap-1">
                <TrendingDown className="w-3.5 h-3.5 text-emerald-400" />
                Desmobilizado:
              </span>
              <span className="font-bold text-emerald-300 tabular-nums">
                {formatBRL(summary.fatMensalDesmobilizado)}/mês
              </span>
            </div>
          </div>

          {/* KPI 2: Faltam Devolver + Faturamento Ativo */}
          <div className="rounded-3xl bg-slate-900/85 border border-amber-500/35 p-4 shadow-xl flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Faltam Devolver
              </span>
              <Clock className="w-5 h-5 text-amber-400" />
            </div>
            <div className="my-2">
              <div className="text-3xl font-black text-amber-300 tabular-nums">
                {summary.totalFaltam}
                <span className="text-xs font-semibold text-slate-400 ml-1.5">
                  ({formatPercent(summary.pctFaltam)})
                </span>
              </div>
              <span className="text-[11px] text-rose-300 font-medium">
                {summary.totalAtrasados} com previsão vencida
              </span>
            </div>
            <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
              <span className="text-slate-400">Custo Ativo:</span>
              <span className="font-bold text-amber-200 tabular-nums">
                {formatBRL(summary.fatMensalAtivo)}/mês
              </span>
            </div>
          </div>

          {/* KPI 3: Projetos Concluídos vs Em Andamento */}
          <div className="rounded-3xl bg-slate-900/85 border border-cyan-500/35 p-4 shadow-xl flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                Status Projetos
              </span>
              <Layers className="w-5 h-5 text-cyan-400" />
            </div>
            <div className="my-2">
              <div className="text-3xl font-black text-white tabular-nums">
                {summary.totalProjetos}
                <span className="text-xs font-normal text-slate-400 ml-1.5">
                  projetos
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] mt-0.5">
                <span className="text-emerald-300 font-bold">
                  {summary.projetosConcluidos} concluídos
                </span>
                <span className="text-slate-600">•</span>
                <span className="text-amber-300 font-bold">
                  {summary.projetosEmAndamento} ativos
                </span>
              </div>
            </div>
            <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
              <span className="text-slate-400">Sem devolução (0%):</span>
              <span className="font-bold text-rose-300 tabular-nums">
                {summary.projetosNaoIniciados} proj.
              </span>
            </div>
          </div>

          {/* KPI 4: Faturamento Mensal Total & Frota */}
          <div className="rounded-3xl bg-slate-900/85 border border-purple-500/35 p-4 shadow-xl flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-purple-300">
                Contrato Unidas
              </span>
              <Car className="w-5 h-5 text-purple-400" />
            </div>
            <div className="my-2">
              <div className="text-xl font-black text-white tabular-nums">
                {formatBRL(summary.fatMensalTotal)}
                <span className="text-[11px] font-normal text-slate-400">/mês</span>
              </div>
              <div className="flex items-center gap-3 text-[11px] mt-1">
                <span className="text-amber-300 flex items-center gap-1 font-semibold">
                  <Truck className="w-3 h-3" /> {summary.qtd4x4} 4x4/Picapes
                </span>
                <span className="text-cyan-300 flex items-center gap-1 font-semibold">
                  <Car className="w-3 h-3" /> {summary.qtdLeve} Leves
                </span>
              </div>
            </div>
            <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
              <span className="text-slate-400">Economia 12m (devolv.):</span>
              <span className="font-bold text-emerald-300 tabular-nums">
                {formatBRL(summary.fatMensalDesmobilizado * 12)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Interactive Project Progress Cards ("Quanto cada projeto já devolveu e quantos faltam") */}
      <div className="rounded-3xl bg-slate-950/75 backdrop-blur-2xl border border-white/10 p-5 shadow-2xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-emerald-400" />
              Progresso de Devolução por Projeto ({allProjects.length} projetos)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Clique em qualquer projeto para filtrar o cronograma e a lista de placas abaixo
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'MAIS_PENDENTES', label: 'Mais Pendentes' },
                { id: 'MAIOR_PCT', label: 'Maior % Devolvido' },
                { id: 'MENOR_PCT', label: 'Menor % Devolvido' },
                { id: 'MAIOR_FROTA', label: 'Maior Frota' },
                { id: 'AZ', label: 'A–Z' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setProjectSort(opt.id)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition cursor-pointer ${
                  projectSort === opt.id
                    ? 'bg-cyan-400 text-slate-950 shadow-md shadow-cyan-400/25'
                    : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Project Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          <AnimatePresence>
            {allProjects.map((proj) => {
              const isSelected = selectedProject === proj.projeto;
              const isComplete = proj.faltam === 0 && proj.total > 0;
              const isZero = proj.devolvidos === 0;

              return (
                <motion.button
                  key={proj.projeto}
                  layout
                  type="button"
                  onClick={() =>
                    setSelectedProject((prev) =>
                      prev === proj.projeto ? 'TODOS' : proj.projeto
                    )
                  }
                  className={`text-left rounded-2xl p-4 border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'bg-cyan-500/15 border-cyan-400 shadow-[0_0_25px_rgba(6,182,212,0.25)] scale-[1.015]'
                      : isComplete
                      ? 'bg-emerald-950/25 hover:bg-emerald-950/40 border-emerald-500/35'
                      : isZero
                      ? 'bg-rose-950/20 hover:bg-rose-950/35 border-rose-500/30'
                      : 'bg-slate-900/75 hover:bg-slate-900 border-white/10 hover:border-white/25'
                  }`}
                >
                  {/* Top Row: Project Name + Percentage */}
                  <div className="flex items-start justify-between gap-2 w-full">
                    <div className="min-w-0">
                      <span className="text-xs font-black text-white tracking-wide block truncate">
                        {proj.projeto}
                      </span>
                      <span
                        className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                          isComplete
                            ? 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/40'
                            : isZero
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                        }`}
                      >
                        {isComplete
                          ? '100% Concluído'
                          : isZero
                          ? 'Aguardando Início'
                          : 'Em Devolução'}
                      </span>
                    </div>

                    <div className="text-right shrink-0">
                      <span
                        className={`text-xl font-black tabular-nums leading-none ${
                          isComplete
                            ? 'text-emerald-400'
                            : isZero
                            ? 'text-rose-400'
                            : 'text-cyan-300'
                        }`}
                      >
                        {formatPercent(proj.pctDevolvido)}
                      </span>
                      <span className="block text-[10px] text-slate-400 font-mono mt-0.5">
                        {proj.total} {proj.total === 1 ? 'veículo' : 'veículos'}
                      </span>
                    </div>
                  </div>

                  {/* Animated Progress Bar */}
                  <div className="w-full space-y-1.5">
                    <div className="w-full h-2.5 rounded-full bg-slate-950/90 border border-white/10 overflow-hidden flex">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${proj.pctDevolvido}%` }}
                        transition={{ duration: 0.6, ease: 'easeOut' }}
                        className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400 shadow-[0_0_10px_#10b981]"
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-emerald-300 font-bold">
                        ✓ {proj.devolvidos} devolv.
                      </span>
                      <span
                        className={`font-bold ${
                          proj.faltam > 0 ? 'text-amber-300' : 'text-slate-500'
                        }`}
                      >
                        {proj.faltam > 0 ? `⏳ ${proj.faltam} faltam` : 'Zerado'}
                      </span>
                    </div>
                  </div>

                  {/* Bottom Financial & Date Details */}
                  <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-1.5 text-[10px] w-full">
                    <div>
                      <span className="text-slate-500 block">Ativo/Pendente</span>
                      <span className="font-mono font-bold text-amber-200 tabular-nums">
                        {formatBRL(proj.fatMensalAtivo)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-500 block">
                        {proj.faltam > 0 ? 'Próx. Previsão' : 'Últ. Entrega'}
                      </span>
                      <span className="font-mono font-bold text-slate-200">
                        {proj.faltam > 0 ? proj.proximaPrevisao : proj.ultimaEntrega}
                      </span>
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </AnimatePresence>
        </div>
      </div>

      {/* Section 3: Recharts Visual Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Chart 1: Devolvidos vs Faltam Devolver por Projeto */}
        <div className="rounded-3xl bg-slate-900/85 border border-white/10 p-5 shadow-xl space-y-3">
          <div>
            <h3 className="text-sm font-black text-white">
              Devolvidos vs Faltam Devolver por Projeto
            </h3>
            <p className="text-xs text-slate-400">
              Volume de veículos já entregues (verde) contra saldo pendente (âmbar) em cada projeto
            </p>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={projectChartData}
                margin={{ top: 10, right: 12, left: -12, bottom: 48 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="projeto"
                  stroke="#94a3b8"
                  fontSize={10}
                  angle={-32}
                  textAnchor="end"
                  interval={0}
                />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '14px',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ paddingTop: '12px', fontSize: '12px' }} />
                <Bar
                  dataKey="Devolvidos"
                  stackId="a"
                  fill="#10b981"
                  radius={[0, 0, 4, 4]}
                />
                <Bar
                  dataKey="Faltam Devolver"
                  stackId="a"
                  fill="#f59e0b"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Previsão de Devolução vs Entregas Realizadas por Mês */}
        <div className="rounded-3xl bg-slate-900/85 border border-white/10 p-5 shadow-xl space-y-3">
          <div>
            <h3 className="text-sm font-black text-white">
              Cronograma Mensal: Previsão vs Devoluções Efetivadas
            </h3>
            <p className="text-xs text-slate-400">
              Comparação entre a data prevista (`DATA DEVOLUÇÃO`) e o mês real da devolução (`DATA DA ENTREGA`)
            </p>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyWaveData}
                margin={{ top: 10, right: 12, left: -12, bottom: 16 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '14px',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="previstos"
                  name="Previstos (Data Devolução)"
                  fill="#38bdf8"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="devolvidos"
                  name="Devolvidos (Data da Entrega)"
                  fill="#10b981"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Section 4: Complete Vehicle Return Table */}
      <div className="rounded-3xl bg-slate-900/85 border border-white/10 overflow-hidden shadow-2xl">
        <div className="p-5 border-b border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-cyan-400" />
              Lista Completa de Veículos Unidas ({tableRecords.length} exibidos)
            </h3>
            <p className="text-xs text-slate-400">
              Veículos com <strong className="text-emerald-300">Data da Entrega</strong> preenchida estão marcados como Devolvidos; os demais seguem pela previsão de devolução
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Status Filter Chips */}
            <div className="flex flex-wrap items-center gap-1 bg-slate-950/90 p-1 rounded-full border border-white/10">
              {(
                [
                  { id: 'TODOS', label: 'Todos' },
                  { id: 'DEVOLVIDO', label: 'Devolvidos' },
                  { id: 'A_DEVOLVER', label: 'Faltam' },
                  { id: 'ATRASADO', label: 'Prev. Vencida' },
                  { id: '4X4', label: '4x4/Picape' },
                  { id: 'LEVE', label: 'Leves' },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setVehicleFilter(chip.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
                    vehicleFilter === chip.id
                      ? chip.id === 'DEVOLVIDO'
                        ? 'bg-emerald-400 text-slate-950'
                        : chip.id === 'ATRASADO'
                        ? 'bg-rose-400 text-slate-950'
                        : chip.id === 'A_DEVOLVER'
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-cyan-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Table Search */}
            <div className="relative w-full sm:w-60">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                placeholder="Buscar placa, projeto, modelo..."
                className="w-full pl-8 pr-3 py-1.5 rounded-full bg-slate-950 border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[560px]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-slate-950 text-slate-400 border-b border-white/10 uppercase text-[10px]">
              <tr>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleTableSort('projeto')}
                    className="flex items-center gap-1 font-bold hover:text-white cursor-pointer"
                  >
                    Projeto <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3">
                  <button
                    type="button"
                    onClick={() => handleTableSort('placa')}
                    className="flex items-center gap-1 font-bold hover:text-white cursor-pointer"
                  >
                    Placa <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3">
                  <button
                    type="button"
                    onClick={() => handleTableSort('modeloCurto')}
                    className="flex items-center gap-1 font-bold hover:text-white cursor-pointer"
                  >
                    Modelo <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleTableSort('fatMensal')}
                    className="inline-flex items-center gap-1 font-bold hover:text-white cursor-pointer"
                  >
                    Fat. Mensal <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-center">Retirada</th>
                <th className="py-3 px-3 text-center">
                  <button
                    type="button"
                    onClick={() => handleTableSort('previsaoTimestamp')}
                    className="inline-flex items-center gap-1 font-bold text-cyan-300 hover:text-white cursor-pointer"
                  >
                    Previsão Devolução <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-center">
                  <button
                    type="button"
                    onClick={() => handleTableSort('entregaTimestamp')}
                    className="inline-flex items-center gap-1 font-bold text-emerald-300 hover:text-white cursor-pointer"
                  >
                    Data da Entrega <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => handleTableSort('status')}
                    className="inline-flex items-center gap-1 font-bold hover:text-white cursor-pointer"
                  >
                    Status <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {tableRecords.map((veh) => (
                <tr
                  key={veh.id}
                  className="hover:bg-white/[0.03] transition"
                >
                  <td className="py-2.5 px-4 font-bold text-white whitespace-nowrap">
                    {veh.projeto}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span className="px-2 py-0.5 rounded-md bg-slate-950 border border-white/15 font-mono font-black text-cyan-200 tracking-wider">
                      {veh.placa}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 max-w-[260px]">
                    <div className="font-semibold text-slate-200 truncate" title={veh.modelo}>
                      {veh.modeloCurto}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      Contrato {veh.contrato} • {veh.prazoDevolucao || `${veh.prazoContratual}m`}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-200 tabular-nums whitespace-nowrap">
                    {formatBRL(veh.fatMensal)}
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono text-slate-400 whitespace-nowrap">
                    {veh.dataRetirada || '—'}
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono font-semibold text-cyan-300 whitespace-nowrap">
                    {veh.previsaoDevolucao || '—'}
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono whitespace-nowrap">
                    {veh.isDevolvido ? (
                      <span className="text-emerald-300 font-bold">
                        {veh.dataEntregaEfetiva}
                      </span>
                    ) : (
                      <span className="text-slate-600">—</span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    {veh.status === 'DEVOLVIDO' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Devolvido</span>
                      </span>
                    ) : veh.status === 'ATRASADO' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-rose-500/20 text-rose-300 border border-rose-400/40">
                        <AlertTriangle className="w-3 h-3" />
                        <span>
                          Prev. Vencida
                          {veh.diasDiferenca !== null ? ` (${veh.diasDiferenca}d)` : ''}
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-400/40">
                        <Clock className="w-3 h-3" />
                        <span>A Devolver</span>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {tableRecords.length === 0 && (
            <div className="py-12 text-center text-xs text-slate-400">
              Nenhum veículo encontrado com os filtros atuais.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
