import React, { useMemo, useState } from 'react';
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
  Award,
  TrendingDown,
  Clock,
  ArrowUpDown,
  Search,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import type { FleetRecord, FleetSummaryTotals } from '../types/fleet';
import { formatBRL, formatBRLCompact, formatPercent } from '../utils/formatters';

interface QuotesComparisonTabProps {
  records: FleetRecord[];
  summary: FleetSummaryTotals;
}

type SortField =
  | 'BASE'
  | 'CIDADE'
  | 'ESTADO'
  | 'MODELO'
  | 'LM_12M'
  | 'UNIDAS_6M'
  | 'LOCALIZA_6M'
  | 'MOVIDA_6M'
  | 'melhorValor'
  | 'melhor6mValor'
  | 'economiaMensalRS';

export const QuotesComparisonTab: React.FC<QuotesComparisonTabProps> = ({
  records,
  summary,
}) => {
  const [tableSearch, setTableSearch] = useState('');
  const [sortField, setSortField] = useState<SortField>('ESTADO');
  const [sortAsc, setSortAsc] = useState(true);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  // Chart 1: Provider comparison (Monthly, 6 Months, 12 Months)
  const providerChartData = useMemo(
    () => [
      {
        name: 'LM (12m)',
        Mensal: summary.mensalLM,
        'Acumulado 6m': summary.acumulado6mLM,
        'Acumulado 12m': summary.acumulado12mLM,
      },
      {
        name: 'Unidas (6m)',
        Mensal: summary.mensalUnidas,
        'Acumulado 6m': summary.acumulado6mUnidas,
        'Acumulado 12m': summary.acumulado12mUnidas,
      },
      {
        name: 'Movida (6m)',
        Mensal: summary.mensalMovida,
        'Acumulado 6m': summary.acumulado6mMovida,
        'Acumulado 12m': summary.acumulado12mMovida,
      },
      {
        name: 'Localiza (6m)',
        Mensal: summary.mensalLocaliza,
        'Acumulado 6m': summary.acumulado6mLocaliza,
        'Acumulado 12m': summary.acumulado12mLocaliza,
      },
    ],
    [summary]
  );

  // Chart 2: Cost by State (UF) comparing all 4 rental companies
  const stateComparisonData = useMemo(() => {
    const map = new Map<
      string,
      {
        estado: string;
        'LM 12m': number;
        'Unidas 6m': number;
        'Movida 6m': number;
        'Localiza 6m': number;
      }
    >();

    for (const r of records) {
      const curr = map.get(r.ESTADO) ?? {
        estado: r.ESTADO,
        'LM 12m': 0,
        'Unidas 6m': 0,
        'Movida 6m': 0,
        'Localiza 6m': 0,
      };
      curr['LM 12m'] += r.totalMensalLM;
      curr['Unidas 6m'] += r.totalMensalUnidas;
      curr['Movida 6m'] += r.totalMensalMovida;
      curr['Localiza 6m'] += r.totalMensalLocaliza;
      map.set(r.ESTADO, curr);
    }

    return Array.from(map.values());
  }, [records]);

  const sortedRecords = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    const filtered = q
      ? records.filter(
          (r) =>
            r.BASE.toLowerCase().includes(q) ||
            r.CIDADE.toLowerCase().includes(q) ||
            r.ESTADO.toLowerCase().includes(q) ||
            r.POLO_ENDERECO.toLowerCase().includes(q) ||
            r.MODELO.toLowerCase().includes(q)
        )
      : records;

    return [...filtered].sort((a, b) => {
      const valA = a[sortField];
      const valB = b[sortField];
      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortAsc ? valA - valB : valB - valA;
      }
      return sortAsc
        ? String(valA).localeCompare(String(valB), 'pt-BR')
        : String(valB).localeCompare(String(valA), 'pt-BR');
    });
  }, [records, tableSearch, sortField, sortAsc]);

  const diffLMvsBest6mMonthly = summary.melhor6mValorMensalGlobal - summary.mensalLM;
  const diffLMvsBest6mPct =
    summary.melhor6mValorMensalGlobal > 0
      ? (diffLMvsBest6mMonthly / summary.melhor6mValorMensalGlobal) * 100
      : 0;

  return (
    <div className="space-y-6">
      {/* Top KPI Cards in pt-BR (R$) with tabular-nums */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Best Overall Monthly (12m LM) */}
        <div className="bg-slate-900/85 border border-emerald-500/40 rounded-2xl p-4 shadow-xl relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Melhor Preço Global (12m)
            </span>
            <Award className="w-5 h-5 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-white tabular-nums">
            {formatBRL(summary.melhorValorMensalGlobal)}
            <span className="text-xs font-normal text-slate-400">/mês</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="text-emerald-300 font-semibold">{summary.melhorFornecedorGlobal}</span>
            <span className="text-slate-400 tabular-nums">
              12m: {formatBRL(summary.melhorValorMensalGlobal * 12)}
            </span>
          </div>
        </div>

        {/* KPI 2: Best 6-Month Option (Unidas vs Localiza vs Movida) */}
        <div className="bg-slate-900/85 border border-cyan-500/40 rounded-2xl p-4 shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
              Melhor Opção Prazo 6 Meses
            </span>
            <Clock className="w-5 h-5 text-cyan-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-white tabular-nums">
            {formatBRL(summary.melhor6mValorMensalGlobal)}
            <span className="text-xs font-normal text-slate-400">/mês</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="text-cyan-300 font-semibold">{summary.melhor6mFornecedorGlobal}</span>
            <span className="text-slate-400 tabular-nums">
              Total 6m: {formatBRL(summary.melhor6mValorMensalGlobal * 6)}
            </span>
          </div>
        </div>

        {/* KPI 3: Global Savings (Lowest vs Highest Provider) */}
        <div className="bg-slate-900/85 border border-indigo-500/40 rounded-2xl p-4 shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
              Economia Potencial (Menor vs Maior)
            </span>
            <TrendingDown className="w-5 h-5 text-indigo-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-400 tabular-nums">
            {formatBRL(summary.economiaMensalGlobalRS)}
            <span className="text-xs font-normal text-slate-400">/mês</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold tabular-nums">
              -{formatPercent(summary.economiaGlobalPercentual)}
            </span>
            <span className="text-slate-400 tabular-nums">
              Em 12m: {formatBRL(summary.economia12mGlobalRS)}
            </span>
          </div>
        </div>

        {/* KPI 4: 12m LM vs Best 6m Contract Comparison */}
        <div className="bg-slate-900/85 border border-amber-500/40 rounded-2xl p-4 shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-amber-300">
              Comparativo Prazo: 12m vs 6m
            </span>
            <ShieldCheck className="w-5 h-5 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-amber-300 tabular-nums">
            {formatBRL(Math.abs(diffLMvsBest6mMonthly))}
            <span className="text-xs font-normal text-slate-400">/mês dif.</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="text-slate-300">
              LM 12m é <strong className="text-emerald-400">{formatPercent(diffLMvsBest6mPct)}</strong> menor
            </span>
            <span className="text-slate-400 tabular-nums">
              vs {summary.melhor6mFornecedorGlobal}
            </span>
          </div>
        </div>
      </div>

      {/* Term Comparison Banner: 12 Months (LM) vs 6 Months (Unidas, Movida, Localiza) */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-cyan-400" />
              Análise de Prazo Contratual: Fidelidade 12 Meses (LM) vs Flexibilidade 6 Meses (Unidas / Movida / Localiza)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Comparação direta dos desembolsos mensais, compromisso mínimo de contrato e economia acumulada para {summary.totalCarros} veículos ({summary.total4x4} 4x4 e {summary.totalPolo} POLO).
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
            <div className="bg-emerald-950/30 border border-emerald-500/40 rounded-xl px-3 py-2">
              <span className="text-[10px] uppercase font-bold text-emerald-300 block">LM (12 Meses)</span>
              <span className="text-sm font-bold text-white tabular-nums">{formatBRL(summary.mensalLM)}/mês</span>
              <span className="text-[11px] text-slate-400 block tabular-nums">12m: {formatBRL(summary.acumulado12mLM)}</span>
            </div>
            <div className="bg-cyan-950/30 border border-cyan-500/40 rounded-xl px-3 py-2">
              <span className="text-[10px] uppercase font-bold text-cyan-300 block">Unidas (6 Meses)</span>
              <span className="text-sm font-bold text-white tabular-nums">{formatBRL(summary.mensalUnidas)}/mês</span>
              <span className="text-[11px] text-slate-400 block tabular-nums">6m: {formatBRL(summary.acumulado6mUnidas)}</span>
            </div>
            <div className="bg-purple-950/30 border border-purple-500/40 rounded-xl px-3 py-2">
              <span className="text-[10px] uppercase font-bold text-purple-300 block">Movida (6 Meses)</span>
              <span className="text-sm font-bold text-white tabular-nums">{formatBRL(summary.mensalMovida)}/mês</span>
              <span className="text-[11px] text-slate-400 block tabular-nums">6m: {formatBRL(summary.acumulado6mMovida)}</span>
            </div>
            <div className="bg-amber-950/30 border border-amber-500/40 rounded-xl px-3 py-2">
              <span className="text-[10px] uppercase font-bold text-amber-300 block">Localiza (6 Meses)</span>
              <span className="text-sm font-bold text-white tabular-nums">{formatBRL(summary.mensalLocaliza)}/mês</span>
              <span className="text-[11px] text-slate-400 block tabular-nums">6m: {formatBRL(summary.acumulado6mLocaliza)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Recharts Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Chart 1: Monthly vs 6m Total by Provider */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-white">
              Comparativo por Locadora (Mensal vs Acumulado 6 Meses)
            </h3>
            <p className="text-xs text-slate-400">
              Valores totais em R$ considerando a quantidade de veículos em cada base
            </p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={providerChartData} margin={{ top: 10, right: 15, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                <YAxis
                  stroke="#94a3b8"
                  fontSize={11}
                  tickFormatter={(v) => formatBRLCompact(Number(v))}
                />
                <Tooltip
                  formatter={(value) => formatBRL(Number(value))}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '12px',
                    color: '#f8fafc',
                  }}
                />
                <Legend />
                <Bar dataKey="Mensal" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Acumulado 6m" fill="#06b6d4" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Monthly Cost by State across 4 Providers */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-white">
              Custo Mensal por Estado (UF) e Fornecedor
            </h3>
            <p className="text-xs text-slate-400">
              Distribuição regional das cotações mensais entre LM 12m, Unidas 6m, Movida 6m e Localiza 6m
            </p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stateComparisonData} margin={{ top: 10, right: 15, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="estado" stroke="#94a3b8" fontSize={12} />
                <YAxis
                  stroke="#94a3b8"
                  fontSize={11}
                  tickFormatter={(v) => formatBRLCompact(Number(v))}
                />
                <Tooltip
                  formatter={(value) => formatBRL(Number(value))}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '12px',
                    color: '#f8fafc',
                  }}
                />
                <Legend />
                <Bar dataKey="LM 12m" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Unidas 6m" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Movida 6m" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Localiza 6m" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Detailed Quotes Table with Search, Sorting, and Best Price Highlighting */}
      <div className="bg-slate-900/85 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
        <div className="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-white">
              Tabela Detalhada de Cotações por Linha ({sortedRecords.length} registros)
            </h3>
            <p className="text-xs text-slate-400">
              Destaque automático para o <span className="text-emerald-400 font-semibold">Melhor Preço Geral</span> e a{' '}
              <span className="text-cyan-400 font-semibold">Melhor Opção 6 Meses</span> em cada linha
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              placeholder="Filtrar na tabela..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-950/90 text-slate-400 border-b border-slate-800 uppercase text-[11px]">
                <th className="py-3 px-3">
                  <button
                    type="button"
                    onClick={() => handleSort('BASE')}
                    className="flex items-center gap-1 font-bold hover:text-white cursor-pointer"
                  >
                    Base <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3">
                  <button
                    type="button"
                    onClick={() => handleSort('CIDADE')}
                    className="flex items-center gap-1 font-bold hover:text-white cursor-pointer"
                  >
                    Cidade / UF <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3">Polo / Endereço</th>
                <th className="py-3 px-3 text-center">
                  <button
                    type="button"
                    onClick={() => handleSort('MODELO')}
                    className="inline-flex items-center gap-1 font-bold hover:text-white cursor-pointer"
                  >
                    Modelo <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-2 text-center">Qtd</th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('LM_12M')}
                    className="inline-flex items-center gap-1 font-bold text-emerald-300 hover:text-white cursor-pointer"
                  >
                    LM (12m) <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('UNIDAS_6M')}
                    className="inline-flex items-center gap-1 font-bold text-cyan-300 hover:text-white cursor-pointer"
                  >
                    Unidas (6m) <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('MOVIDA_6M')}
                    className="inline-flex items-center gap-1 font-bold text-purple-300 hover:text-white cursor-pointer"
                  >
                    Movida (6m) <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('LOCALIZA_6M')}
                    className="inline-flex items-center gap-1 font-bold text-amber-300 hover:text-white cursor-pointer"
                  >
                    Localiza (6m) <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('melhorValor')}
                    className="inline-flex items-center gap-1 font-bold text-emerald-400 hover:text-white cursor-pointer"
                  >
                    Melhor Geral <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('melhor6mValor')}
                    className="inline-flex items-center gap-1 font-bold text-cyan-400 hover:text-white cursor-pointer"
                  >
                    Melhor 6m <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('economiaMensalRS')}
                    className="inline-flex items-center gap-1 font-bold hover:text-white cursor-pointer"
                  >
                    Economia <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {sortedRecords.map((rec) => {
                const is4x4 = rec.MODELO === '4x4';
                return (
                  <tr key={rec.id} className="hover:bg-slate-800/40 transition">
                    <td className="py-2.5 px-3 font-semibold text-white whitespace-nowrap">
                      {rec.BASE}
                    </td>
                    <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">
                      {rec.CIDADE} <span className="font-bold text-slate-100">({rec.ESTADO})</span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-400 whitespace-nowrap">
                      {rec.POLO_ENDERECO}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          is4x4
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                        }`}
                      >
                        {rec.MODELO}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono font-bold text-slate-200 tabular-nums">
                      {rec.QTD}
                    </td>

                    {/* LM 12m */}
                    <td
                      className={`py-2.5 px-3 text-right tabular-nums whitespace-nowrap ${
                        rec.melhorLocadoraKey === 'LM_12M'
                          ? 'bg-emerald-500/10 font-bold text-emerald-300'
                          : 'text-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-end gap-1">
                        {rec.melhorLocadoraKey === 'LM_12M' && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        )}
                        <span>{formatBRL(rec.totalMensalLM)}</span>
                      </div>
                    </td>

                    {/* UNIDAS 6m */}
                    <td
                      className={`py-2.5 px-3 text-right tabular-nums whitespace-nowrap ${
                        rec.melhorLocadoraKey === 'UNIDAS_6M'
                          ? 'bg-emerald-500/10 font-bold text-emerald-300'
                          : rec.melhor6mLocadoraKey === 'UNIDAS_6M'
                          ? 'bg-cyan-500/10 font-bold text-cyan-300'
                          : 'text-slate-300'
                      }`}
                    >
                      {formatBRL(rec.totalMensalUnidas)}
                    </td>

                    {/* MOVIDA 6m */}
                    <td
                      className={`py-2.5 px-3 text-right tabular-nums whitespace-nowrap ${
                        rec.melhorLocadoraKey === 'MOVIDA_6M'
                          ? 'bg-emerald-500/10 font-bold text-emerald-300'
                          : rec.melhor6mLocadoraKey === 'MOVIDA_6M'
                          ? 'bg-cyan-500/10 font-bold text-cyan-300'
                          : 'text-slate-300'
                      }`}
                    >
                      {formatBRL(rec.totalMensalMovida)}
                    </td>

                    {/* LOCALIZA 6m */}
                    <td
                      className={`py-2.5 px-3 text-right tabular-nums whitespace-nowrap ${
                        rec.melhorLocadoraKey === 'LOCALIZA_6M'
                          ? 'bg-emerald-500/10 font-bold text-emerald-300'
                          : rec.melhor6mLocadoraKey === 'LOCALIZA_6M'
                          ? 'bg-cyan-500/10 font-bold text-cyan-300'
                          : 'text-slate-300'
                      }`}
                    >
                      {formatBRL(rec.totalMensalLocaliza)}
                    </td>

                    {/* Best Overall */}
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="font-bold text-emerald-400 tabular-nums">
                        {formatBRL(rec.totalMensalMelhor)}
                      </div>
                      <div className="text-[10px] text-emerald-300/80">{rec.melhorLocadora}</div>
                    </td>

                    {/* Best 6m */}
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="font-bold text-cyan-300 tabular-nums">
                        {formatBRL(rec.totalMensalMelhor6m)}
                      </div>
                      <div className="text-[10px] text-cyan-400/80">{rec.melhor6mLocadora}</div>
                    </td>

                    {/* Savings */}
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="font-bold text-indigo-300 tabular-nums">
                        {formatBRL(rec.economiaMensalRS)}
                      </div>
                      <div className="text-[10px] text-emerald-400 font-mono">
                        -{formatPercent(rec.economiaPercentual)}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-950 font-bold text-white border-t-2 border-slate-700 text-xs">
                <td className="py-3 px-3" colSpan={4}>
                  TOTAIS DA SELEÇÃO ({summary.totalRegistros} linhas)
                </td>
                <td className="py-3 px-2 text-center tabular-nums text-cyan-300">
                  {summary.totalCarros}
                </td>
                <td className="py-3 px-3 text-right tabular-nums text-emerald-400">
                  {formatBRL(summary.mensalLM)}
                </td>
                <td className="py-3 px-3 text-right tabular-nums text-cyan-300">
                  {formatBRL(summary.mensalUnidas)}
                </td>
                <td className="py-3 px-3 text-right tabular-nums text-purple-300">
                  {formatBRL(summary.mensalMovida)}
                </td>
                <td className="py-3 px-3 text-right tabular-nums text-amber-300">
                  {formatBRL(summary.mensalLocaliza)}
                </td>
                <td className="py-3 px-3 text-right tabular-nums text-emerald-400">
                  {formatBRL(summary.mensalMelhorCombinado)}
                </td>
                <td className="py-3 px-3 text-right tabular-nums text-cyan-300">
                  {formatBRL(summary.mensalMelhor6mCombinado)}
                </td>
                <td className="py-3 px-3 text-right tabular-nums text-indigo-300">
                  {formatBRL(summary.economiaMensalGlobalRS)} (-{formatPercent(summary.economiaGlobalPercentual)})
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
