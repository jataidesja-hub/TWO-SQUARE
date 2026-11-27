import React, { useMemo } from 'react';
import {
  Car,
  Truck,
  Sparkles,
  TrendingDown,
  Building2,
  MapPin,
  ShieldAlert,
  PieChart as PieChartIcon,
} from 'lucide-react';
import type { FleetRecord, FleetSummaryTotals } from '../types/fleet';
import { aggregateByBase } from '../services/dataLoader';
import { formatBRL, formatPercent } from '../utils/formatters';

interface FleetByBaseTabProps {
  records: FleetRecord[];
  summary: FleetSummaryTotals;
}

export const FleetByBaseTab: React.FC<FleetByBaseTabProps> = ({ records, summary }) => {
  const baseAggregations = useMemo(() => aggregateByBase(records), [records]);

  // Distribution by Polo / Endereço
  const poloDistribution = useMemo(() => {
    const map = new Map<
      string,
      {
        polo: string;
        estados: Set<string>;
        totalCarros: number;
        qtd4x4: number;
        qtdPolo: number;
        custoMelhor: number;
        custoMaior: number;
      }
    >();

    for (const r of records) {
      const key = r.POLO_ENDERECO || 'NÃO INFORMADO';
      const curr = map.get(key) ?? {
        polo: key,
        estados: new Set<string>(),
        totalCarros: 0,
        qtd4x4: 0,
        qtdPolo: 0,
        custoMelhor: 0,
        custoMaior: 0,
      };
      curr.estados.add(r.ESTADO);
      curr.totalCarros += r.QTD;
      if (r.MODELO === '4x4') curr.qtd4x4 += r.QTD;
      if (r.MODELO === 'POLO') curr.qtdPolo += r.QTD;
      curr.custoMelhor += r.totalMensalMelhor;
      curr.custoMaior += r.totalMensalMaior;
      map.set(key, curr);
    }

    return Array.from(map.values())
      .map((p) => ({
        ...p,
        ufs: Array.from(p.estados).join(', '),
        sharePct: summary.totalCarros > 0 ? (p.totalCarros / summary.totalCarros) * 100 : 0,
      }))
      .sort((a, b) => b.totalCarros - a.totalCarros);
  }, [records, summary.totalCarros]);

  // Automatic insights calculation
  const insights = useMemo(() => {
    const share4x4Pct = summary.totalCarros > 0 ? (summary.total4x4 / summary.totalCarros) * 100 : 0;
    const cost4x4 = records
      .filter((r) => r.MODELO === '4x4')
      .reduce((acc, r) => acc + r.totalMensalMelhor, 0);
    const costShare4x4Pct =
      summary.mensalMelhorCombinado > 0 ? (cost4x4 / summary.mensalMelhorCombinado) * 100 : 0;

    // State with most 4x4
    const state4x4Map = new Map<string, number>();
    for (const r of records) {
      if (r.MODELO === '4x4') {
        state4x4Map.set(r.ESTADO, (state4x4Map.get(r.ESTADO) ?? 0) + r.QTD);
      }
    }
    const top4x4States = Array.from(state4x4Map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([uf, qtd]) => `${uf} (${qtd})`)
      .join(', ');

    const topPolo = poloDistribution[0];

    return {
      share4x4Pct,
      cost4x4,
      costShare4x4Pct,
      top4x4States: top4x4States || 'Nenhum 4x4 na seleção',
      topPolo,
    };
  }, [records, summary, poloDistribution]);

  return (
    <div className="space-y-6">
      {/* Automatic Insights Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Insight 1: 4x4 Concentration & Financial Weight */}
        <div className="bg-gradient-to-br from-amber-950/35 via-slate-900 to-slate-950 border border-amber-500/35 rounded-2xl p-4 space-y-2 shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Truck className="w-4 h-4" />
              Insight • Concentração de 4x4
            </span>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 tabular-nums">
              {formatPercent(insights.share4x4Pct)} da frota
            </span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            A seleção possui <strong className="text-white">{summary.total4x4} veículos 4x4</strong> e{' '}
            <strong className="text-white">{summary.totalPolo} veículos POLO</strong>. Embora representem{' '}
            <strong className="text-amber-300">{formatPercent(insights.share4x4Pct)}</strong> do volume físico, os 4x4 respondem por{' '}
            <strong className="text-amber-300">{formatPercent(insights.costShare4x4Pct)}</strong> ({formatBRL(insights.cost4x4)}/mês) do orçamento ótimo.
          </p>
          <div className="pt-1 text-[11px] text-slate-400 border-t border-slate-800/80">
            Concentração 4x4 por UF: <span className="text-slate-200 font-semibold">{insights.top4x4States}</span>
          </div>
        </div>

        {/* Insight 2: Potential Savings between Lowest & Highest Provider */}
        <div className="bg-gradient-to-br from-emerald-950/35 via-slate-900 to-slate-950 border border-emerald-500/35 rounded-2xl p-4 space-y-2 shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
              <TrendingDown className="w-4 h-4" />
              Insight • Economia Potencial
            </span>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 tabular-nums">
              -{formatPercent(summary.economiaGlobalPercentual)}
            </span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Optar por <strong className="text-emerald-300">{summary.melhorFornecedorGlobal}</strong> em vez do maior cotador (
            <strong className="text-rose-300">{summary.maiorFornecedorGlobal}</strong>) gera uma economia de{' '}
            <strong className="text-white tabular-nums">{formatBRL(summary.economiaMensalGlobalRS)}/mês</strong> (ou{' '}
            <strong className="text-emerald-300 tabular-nums">{formatBRL(summary.economia12mGlobalRS)}</strong> em 12 meses).
          </p>
          <div className="pt-1 text-[11px] text-slate-400 border-t border-slate-800/80">
            No prazo de 6 meses, <span className="text-cyan-300 font-semibold">{summary.melhor6mFornecedorGlobal}</span> economiza{' '}
            <span className="text-slate-200 font-mono">{formatBRL(summary.economiaAcumulada6mRS)}</span> no semestre.
          </div>
        </div>

        {/* Insight 3: Polo Regional Distribution */}
        <div className="bg-gradient-to-br from-cyan-950/35 via-slate-900 to-slate-950 border border-cyan-500/35 rounded-2xl p-4 space-y-2 shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              Insight • Distribuição por Polo
            </span>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-cyan-500/20 text-cyan-300">
              {poloDistribution.length} Polos Ativos
            </span>
          </div>
          {insights.topPolo ? (
            <p className="text-xs text-slate-300 leading-relaxed">
              O polo <strong className="text-white">{insights.topPolo.polo}</strong> ({insights.topPolo.ufs}) concentra a maior operação com{' '}
              <strong className="text-cyan-300">{insights.topPolo.totalCarros} veículos</strong> (
              {formatPercent(insights.topPolo.sharePct)} da frota), sendo{' '}
              <strong className="text-amber-300">{insights.topPolo.qtd4x4} 4x4</strong> e{' '}
              <strong className="text-cyan-300">{insights.topPolo.qtdPolo} POLO</strong>.
            </p>
          ) : (
            <p className="text-xs text-slate-400">Nenhum polo selecionado.</p>
          )}
          <div className="pt-1 text-[11px] text-slate-400 border-t border-slate-800/80">
            Bases operacionais mapeadas: <span className="text-slate-200 font-semibold">{baseAggregations.length} bases</span>
          </div>
        </div>
      </div>

      {/* Distribution by Polo / Endereço Cards */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <PieChartIcon className="w-4 h-4 text-cyan-400" />
              Distribuição Consolidada por Polo / Endereço
            </h3>
            <p className="text-xs text-slate-400">
              Quantidade total de carros, proporção entre 4x4 e POLO e custo ótimo por polo operacional
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {poloDistribution.map((p) => (
            <div
              key={p.polo}
              className="bg-slate-950/75 border border-slate-800/90 rounded-xl p-3.5 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-white block">{p.polo}</span>
                  <span className="text-[11px] text-slate-400">UF: {p.ufs}</span>
                </div>
                <span className="px-2 py-0.5 rounded-md text-xs font-mono font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  {p.totalCarros} carros
                </span>
              </div>

              {/* Progress bar 4x4 vs POLO */}
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden flex">
                {p.qtd4x4 > 0 && (
                  <div
                    style={{ width: `${(p.qtd4x4 / p.totalCarros) * 100}%` }}
                    className="bg-amber-400 h-full"
                    title={`4x4: ${p.qtd4x4}`}
                  />
                )}
                {p.qtdPolo > 0 && (
                  <div
                    style={{ width: `${(p.qtdPolo / p.totalCarros) * 100}%` }}
                    className="bg-cyan-400 h-full"
                    title={`POLO: ${p.qtdPolo}`}
                  />
                )}
              </div>

              <div className="flex items-center justify-between text-xs pt-0.5">
                <div className="flex items-center gap-3">
                  <span className="text-amber-300 font-semibold">4x4: {p.qtd4x4}</span>
                  <span className="text-cyan-300 font-semibold">POLO: {p.qtdPolo}</span>
                </div>
                <span className="font-mono font-bold text-emerald-400">
                  {formatBRL(p.custoMelhor)}/mês
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Detailed Fleet by Base / City / State Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-cyan-400" />
              Detalhamento de Frota por Base, Cidade e Estado ({baseAggregations.length} bases agrupadas)
            </h3>
            <p className="text-xs text-slate-400">
              Cada cartão exibe o total de veículos da base, quantos são 4x4, quantos são POLO e o comparativo das 4 locadoras
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {baseAggregations.map((b) => (
            <div
              key={b.key}
              className="bg-slate-900/85 border border-slate-800/90 hover:border-cyan-500/40 rounded-2xl p-4 space-y-3.5 transition shadow-lg flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-400">
                      <MapPin className="w-3 h-3" />
                      {b.cidade} - {b.estado}
                    </span>
                    <h4 className="text-sm font-bold text-white mt-0.5">{b.base}</h4>
                    <span className="text-[11px] text-slate-400 block">Polo: {b.poloEndereco}</span>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="px-2.5 py-1 rounded-xl text-xs font-extrabold bg-slate-950 text-white border border-slate-700 tabular-nums">
                      {b.totalCarros} {b.totalCarros === 1 ? 'Carro' : 'Carros'}
                    </span>
                  </div>
                </div>

                {/* Counts of 4x4 and POLO */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div
                    className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs ${
                      b.qtd4x4 > 0
                        ? 'bg-amber-950/30 border-amber-500/40 text-amber-200'
                        : 'bg-slate-950/40 border-slate-800/70 text-slate-500'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 font-semibold">
                      <Truck className="w-3.5 h-3.5" />
                      4x4
                    </span>
                    <span className="font-mono font-extrabold text-sm tabular-nums">{b.qtd4x4}</span>
                  </div>

                  <div
                    className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs ${
                      b.qtdPolo > 0
                        ? 'bg-cyan-950/30 border-cyan-500/40 text-cyan-200'
                        : 'bg-slate-950/40 border-slate-800/70 text-slate-500'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 font-semibold">
                      <Car className="w-3.5 h-3.5" />
                      POLO
                    </span>
                    <span className="font-mono font-extrabold text-sm tabular-nums">{b.qtdPolo}</span>
                  </div>
                </div>
              </div>

              {/* 4 Rental Quotes mini-grid */}
              <div className="grid grid-cols-2 gap-1.5 text-[11px] bg-slate-950/70 p-2.5 rounded-xl border border-slate-800/80">
                <div className="flex items-center justify-between px-1.5 py-1 rounded bg-emerald-500/10 text-emerald-300">
                  <span>LM 12m:</span>
                  <span className="font-mono font-bold tabular-nums">{formatBRL(b.mensalLM)}</span>
                </div>
                <div className="flex items-center justify-between px-1.5 py-1 rounded bg-cyan-500/10 text-cyan-300">
                  <span>Unidas 6m:</span>
                  <span className="font-mono font-bold tabular-nums">{formatBRL(b.mensalUnidas)}</span>
                </div>
                <div className="flex items-center justify-between px-1.5 py-1 rounded text-slate-300">
                  <span>Movida 6m:</span>
                  <span className="font-mono tabular-nums">{formatBRL(b.mensalMovida)}</span>
                </div>
                <div className="flex items-center justify-between px-1.5 py-1 rounded text-slate-400">
                  <span>Localiza 6m:</span>
                  <span className="font-mono tabular-nums">{formatBRL(b.mensalLocaliza)}</span>
                </div>
              </div>

              {/* Footer Best Price & Savings */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs">
                <div>
                  <span className="text-slate-400">Melhor: </span>
                  <strong className="text-emerald-400">{b.melhorLocadora}</strong>
                </div>
                <div className="text-right">
                  <span className="text-slate-400">Economia: </span>
                  <strong className="text-indigo-300 tabular-nums">
                    {formatBRL(b.economiaMensalRS)} (-{formatPercent(b.economiaPercentual)})
                  </strong>
                </div>
              </div>
            </div>
          ))}
        </div>

        {baseAggregations.length === 0 && (
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-8 text-center space-y-2">
            <ShieldAlert className="w-8 h-8 text-amber-400 mx-auto" />
            <h4 className="text-sm font-bold text-white">Nenhuma base encontrada para os filtros selecionados</h4>
            <p className="text-xs text-slate-400">Ajuste os filtros no topo para visualizar as bases.</p>
          </div>
        )}
      </div>
    </div>
  );
};
