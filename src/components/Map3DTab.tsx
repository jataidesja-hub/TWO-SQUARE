import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import {
  Car,
  Truck,
  MapPin,
  Navigation,
  Award,
  TrendingDown,
  Building2,
  Compass,
  RotateCcw,
  Layers,
} from 'lucide-react';
import type { FleetRecord, FleetSummaryTotals } from '../types/fleet';
import { calculateFleetSummary, PROVIDER_LABELS } from '../services/dataLoader';
import { formatBRL, formatPercent } from '../utils/formatters';

interface Map3DTabProps {
  records: FleetRecord[];
  summary: FleetSummaryTotals;
  selectedStateFilter: string;
  onSelectStateFilter: (uf: string) => void;
}

const DARK_MAP_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

export const Map3DTab: React.FC<Map3DTabProps> = ({
  records,
  summary,
  selectedStateFilter,
  onSelectStateFilter,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const selectedRecord = useMemo(
    () => records.find((r) => r.id === selectedRecordId) ?? null,
    [records, selectedRecordId]
  );

  // Group by State for quick region flyTo buttons
  const stateRegions = useMemo(() => {
    const map = new Map<
      string,
      { uf: string; count: number; qtd4x4: number; qtdPolo: number; latSum: number; lngSum: number; items: number }
    >();
    for (const r of records) {
      const curr = map.get(r.ESTADO) ?? {
        uf: r.ESTADO,
        count: 0,
        qtd4x4: 0,
        qtdPolo: 0,
        latSum: 0,
        lngSum: 0,
        items: 0,
      };
      curr.count += r.QTD;
      if (r.MODELO === '4x4') curr.qtd4x4 += r.QTD;
      if (r.MODELO === 'POLO') curr.qtdPolo += r.QTD;
      curr.latSum += r.LATITUDE;
      curr.lngSum += r.LONGITUDE;
      curr.items += 1;
      map.set(r.ESTADO, curr);
    }
    return Array.from(map.values()).map((s) => ({
      ...s,
      centerLat: s.latSum / s.items,
      centerLng: s.lngSum / s.items,
    }));
  }, [records]);

  // Initialize MapLibre 3D map with pitch: 45 and rotation controls
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: DARK_MAP_STYLE,
      center: [-46.5, -13.5],
      zoom: 4.3,
      pitch: 45,
      bearing: -12,
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

    map.on('load', () => {
      setMapReady(true);
    });

    mapRef.current = map;

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Render distinct markers for 4x4 and POLO and flyTo filtered bounds
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    // Clear previous markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    if (records.length === 0) return;

    const bounds = new maplibregl.LngLatBounds();

    // Small coordinate jitter when two items in the same base share identical coordinates so both markers are clickable
    const coordCounts = new Map<string, number>();

    records.forEach((rec) => {
      const coordKey = `${rec.LATITUDE.toFixed(4)}_${rec.LONGITUDE.toFixed(4)}`;
      const seenCount = coordCounts.get(coordKey) ?? 0;
      coordCounts.set(coordKey, seenCount + 1);

      const offsetLat = rec.LATITUDE + (seenCount > 0 ? Math.sin(seenCount * 2.1) * 0.012 : 0);
      const offsetLng = rec.LONGITUDE + (seenCount > 0 ? Math.cos(seenCount * 2.1) * 0.012 : 0);

      bounds.extend([offsetLng, offsetLat]);

      const is4x4 = rec.MODELO === '4x4';
      const isSelected = rec.id === selectedRecordId;

      const el = document.createElement('div');
      el.className = 'group cursor-pointer';
      el.innerHTML = `
        <div class="relative flex items-center justify-center transition-transform duration-300 ${
          isSelected ? 'scale-125 z-30' : 'hover:scale-110'
        }">
          <div class="absolute -inset-1.5 rounded-full blur-sm opacity-70 ${
            is4x4 ? 'bg-amber-500' : 'bg-cyan-400'
          }"></div>
          <div class="relative flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold shadow-xl border ${
            is4x4
              ? 'bg-amber-950/95 text-amber-200 border-amber-400'
              : 'bg-cyan-950/95 text-cyan-200 border-cyan-400'
          }">
            <span>${is4x4 ? '4x4' : 'POLO'}</span>
            <span class="px-1 py-0.2 rounded bg-black/40 text-[10px] font-mono">${rec.QTD}</span>
          </div>
        </div>
      `;

      el.addEventListener('click', (e) => {
        e.stopPropagation();
        setSelectedRecordId(rec.id);
        map.flyTo({
          center: [offsetLng, offsetLat],
          zoom: 10.5,
          pitch: 55,
          bearing: 15,
          duration: 1400,
          essential: true,
        });
      });

      const popupHtml = `
        <div class="text-xs space-y-1.5 min-w-[210px]">
          <div class="flex items-center justify-between gap-2 border-b border-slate-700/80 pb-1">
            <span class="font-bold text-white">${rec.BASE}</span>
            <span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${
              is4x4 ? 'bg-amber-500/20 text-amber-300' : 'bg-cyan-500/20 text-cyan-300'
            }">${rec.MODELO} (${rec.QTD})</span>
          </div>
          <div class="text-slate-300">${rec.CIDADE} - <strong class="text-white">${rec.ESTADO}</strong></div>
          <div class="text-[11px] text-slate-400">Polo: ${rec.POLO_ENDERECO}</div>
          <div class="pt-1 border-t border-slate-800 flex items-center justify-between">
            <span class="text-slate-400">Melhor Preço:</span>
            <span class="font-mono font-bold text-emerald-400">${formatBRL(rec.totalMensalMelhor)}</span>
          </div>
          <div class="text-[10px] text-emerald-300/90 text-right">Locadora: ${rec.melhorLocadora}</div>
        </div>
      `;

      const popup = new maplibregl.Popup({ offset: 18, closeButton: false }).setHTML(popupHtml);

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([offsetLng, offsetLat])
        .setPopup(popup)
        .addTo(map);

      markersRef.current.push(marker);
    });

    if (!selectedRecordId) {
      if (records.length === 1) {
        map.flyTo({
          center: [records[0].LONGITUDE, records[0].LATITUDE],
          zoom: 9.5,
          pitch: 50,
          bearing: -8,
          duration: 1200,
        });
      } else {
        map.fitBounds(bounds, {
          padding: { top: 70, bottom: 70, left: 70, right: 70 },
          pitch: 45,
          bearing: -10,
          maxZoom: 9,
          duration: 1300,
        });
      }
    }
  }, [records, mapReady, selectedRecordId]);

  const handleResetCamera = () => {
    setSelectedRecordId(null);
    const map = mapRef.current;
    if (!map || records.length === 0) return;
    const bounds = new maplibregl.LngLatBounds();
    records.forEach((r) => bounds.extend([r.LONGITUDE, r.LATITUDE]));
    map.fitBounds(bounds, {
      padding: 70,
      pitch: 45,
      bearing: -12,
      maxZoom: 8.5,
      duration: 1200,
    });
  };

  const handleFlyToRecord = (rec: FleetRecord) => {
    setSelectedRecordId(rec.id);
    mapRef.current?.flyTo({
      center: [rec.LONGITUDE, rec.LATITUDE],
      zoom: 10.5,
      pitch: 55,
      bearing: 18,
      duration: 1300,
    });
  };

  // Dynamic selection summary (either the clicked marker/base or the active filtered set)
  const panelRecords = selectedRecord ? [selectedRecord] : records;
  const panelSummary = useMemo(
    () => (selectedRecord ? calculateFleetSummary([selectedRecord]) : summary),
    [selectedRecord, summary]
  );

  const uniquePolosInSelection = useMemo(
    () => Array.from(new Set(panelRecords.map((r) => r.POLO_ENDERECO))).join(', '),
    [panelRecords]
  );

  const uniqueCitiesInSelection = useMemo(
    () => Array.from(new Set(panelRecords.map((r) => `${r.CIDADE}/${r.ESTADO}`))),
    [panelRecords]
  );

  return (
    <div className="space-y-4">
      {/* Top Quick Region Filter & Camera Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/70 border border-slate-800/80 rounded-2xl p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-400 flex items-center gap-1.5 mr-1">
            <Compass className="w-4 h-4 text-cyan-400" />
            Regiões / Estados:
          </span>
          <button
            type="button"
            onClick={() => {
              onSelectStateFilter('TODOS');
              setSelectedRecordId(null);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              selectedStateFilter === 'TODOS'
                ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
            }`}
          >
            Brasil Completo ({summary.totalCarros})
          </button>
          {stateRegions.map((reg) => (
            <button
              key={reg.uf}
              type="button"
              onClick={() => {
                setSelectedRecordId(null);
                onSelectStateFilter(reg.uf);
                mapRef.current?.flyTo({
                  center: [reg.centerLng, reg.centerLat],
                  zoom: 6.8,
                  pitch: 50,
                  bearing: 8,
                  duration: 1300,
                });
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                selectedStateFilter === reg.uf
                  ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50'
                  : 'bg-slate-950/70 text-slate-300 border-slate-800 hover:border-slate-700'
              }`}
            >
              <span>{reg.uf}</span>
              <span className="px-1.5 py-0.2 rounded bg-slate-800 text-[10px] font-mono text-cyan-300">
                {reg.count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          {/* Legend */}
          <div className="flex items-center gap-3 text-xs bg-slate-950/80 px-3 py-1.5 rounded-xl border border-slate-800">
            <span className="flex items-center gap-1.5 text-amber-300 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shadow-sm shadow-amber-400" />
              4x4 ({summary.total4x4})
            </span>
            <span className="flex items-center gap-1.5 text-cyan-300 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-sm shadow-cyan-400" />
              POLO ({summary.totalPolo})
            </span>
          </div>

          <button
            type="button"
            onClick={handleResetCamera}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
            <span>Resetar Câmera 3D</span>
          </button>
        </div>
      </div>

      {/* Main Split Grid: 3D MapLibre Canvas + Dynamic Lateral Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* MapLibre 3D Container */}
        <div className="lg:col-span-8 relative rounded-2xl overflow-hidden border border-slate-800/90 bg-slate-900 shadow-2xl min-h-[540px] lg:min-h-[640px]">
          <div ref={mapContainerRef} className="w-full h-full min-h-[540px] lg:min-h-[640px]" />

          {/* Floating Overlay Badge */}
          <div className="absolute top-3 left-3 z-10 bg-slate-950/85 backdrop-blur-md border border-slate-800 rounded-xl px-3.5 py-2 text-xs space-y-0.5 pointer-events-none">
            <div className="font-bold text-white flex items-center gap-1.5">
              <Navigation className="w-3.5 h-3.5 text-cyan-400" />
              <span>Mapa 3D Interativo (Pitch 45° • Rotação Ativa)</span>
            </div>
            <p className="text-[11px] text-slate-400">
              Clique em um marcador 4x4 ou POLO para focar na base ou arraste com botão direito para girar
            </p>
          </div>
        </div>

        {/* Dynamic Side Panel */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          {/* Active Selection Details Card */}
          <div className="bg-slate-900/80 border border-slate-800/90 rounded-2xl p-4 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
                  {selectedRecord ? 'Base Selecionada no Mapa' : 'Resumo da Seleção Atual'}
                </span>
                <h2 className="text-base font-bold text-white mt-0.5">
                  {selectedRecord ? selectedRecord.BASE : `Seleção Ativa (${records.length} itens)`}
                </h2>
              </div>
              {selectedRecord && (
                <button
                  type="button"
                  onClick={() => setSelectedRecordId(null)}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                >
                  Ver Todos
                </button>
              )}
            </div>

            {/* Fleet Breakdown: Total Cars, 4x4, POLO */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="bg-slate-950/80 border border-slate-800/80 rounded-xl p-3">
                <span className="text-[11px] text-slate-400 block">Total Carros</span>
                <span className="text-xl font-extrabold text-white tabular-nums">
                  {panelSummary.totalCarros}
                </span>
              </div>
              <div className="bg-amber-950/25 border border-amber-500/30 rounded-xl p-3">
                <span className="text-[11px] text-amber-300/90 flex items-center gap-1">
                  <Truck className="w-3 h-3" /> 4x4
                </span>
                <span className="text-xl font-extrabold text-amber-300 tabular-nums">
                  {panelSummary.total4x4}
                </span>
              </div>
              <div className="bg-cyan-950/25 border border-cyan-500/30 rounded-xl p-3">
                <span className="text-[11px] text-cyan-300/90 flex items-center gap-1">
                  <Car className="w-3 h-3" /> POLO
                </span>
                <span className="text-xl font-extrabold text-cyan-300 tabular-nums">
                  {panelSummary.totalPolo}
                </span>
              </div>
            </div>

            {/* Location Metadata: Cidade & Polo/Endereço */}
            <div className="bg-slate-950/60 border border-slate-800/70 rounded-xl p-3 space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-400 flex items-center gap-1.5 shrink-0">
                  <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                  Cidade / UF:
                </span>
                <span className="font-semibold text-slate-100 text-right">
                  {selectedRecord
                    ? `${selectedRecord.CIDADE} - ${selectedRecord.ESTADO}`
                    : uniqueCitiesInSelection.slice(0, 4).join(', ') +
                      (uniqueCitiesInSelection.length > 4
                        ? ` +${uniqueCitiesInSelection.length - 4}`
                        : '')}
                </span>
              </div>
              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-400 flex items-center gap-1.5 shrink-0">
                  <Building2 className="w-3.5 h-3.5 text-indigo-400" />
                  Polo / Endereço:
                </span>
                <span className="font-semibold text-slate-200 text-right">
                  {uniquePolosInSelection || '—'}
                </span>
              </div>
              {selectedRecord && (
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/80 text-[11px] text-slate-400">
                  <span>Coordenadas Sanitizadas:</span>
                  <span className="font-mono text-slate-300">
                    {selectedRecord.LATITUDE.toFixed(4)}, {selectedRecord.LONGITUDE.toFixed(4)}
                  </span>
                </div>
              )}
            </div>

            {/* 4 Rental Companies Quotes & Best Price Highlight */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-300">Cotações Mensais (4 Locadoras)</span>
                <span className="text-[11px] text-slate-400">Multiplicado por QTD</span>
              </div>

              {(
                [
                  { key: 'LM_12M', label: PROVIDER_LABELS.LM_12M, val: panelSummary.mensalLM, prazo: 'Contrato 12m' },
                  { key: 'UNIDAS_6M', label: PROVIDER_LABELS.UNIDAS_6M, val: panelSummary.mensalUnidas, prazo: 'Contrato 6m' },
                  { key: 'MOVIDA_6M', label: PROVIDER_LABELS.MOVIDA_6M, val: panelSummary.mensalMovida, prazo: 'Contrato 6m' },
                  { key: 'LOCALIZA_6M', label: PROVIDER_LABELS.LOCALIZA_6M, val: panelSummary.mensalLocaliza, prazo: 'Contrato 6m' },
                ] as const
              ).map((item) => {
                const isBest = item.key === panelSummary.melhorFornecedorGlobalKey;
                const isBest6m = item.key === panelSummary.melhor6mFornecedorGlobalKey;

                return (
                  <div
                    key={item.key}
                    className={`flex items-center justify-between p-2.5 rounded-xl border transition ${
                      isBest
                        ? 'bg-emerald-950/35 border-emerald-500/50 text-emerald-200'
                        : isBest6m
                        ? 'bg-cyan-950/30 border-cyan-500/40 text-cyan-200'
                        : 'bg-slate-950/70 border-slate-800/80 text-slate-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold">{item.label}</span>
                        {isBest && (
                          <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            MELHOR GERAL
                          </span>
                        )}
                        {!isBest && isBest6m && (
                          <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                            MELHOR 6M
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400">{item.prazo}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-bold tabular-nums">{formatBRL(item.val)}</span>
                      <span className="block text-[10px] text-slate-400">/mês</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Best Price & Potential Savings Box */}
            <div className="bg-gradient-to-br from-emerald-950/50 via-slate-900 to-slate-950 border border-emerald-500/30 rounded-xl p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-emerald-300 font-semibold">
                  <Award className="w-4 h-4" />
                  Melhor Opção da Seleção:
                </span>
                <span className="font-bold text-white">{panelSummary.melhorFornecedorGlobal}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 flex items-center gap-1">
                  <TrendingDown className="w-3.5 h-3.5 text-emerald-400" />
                  Economia Mensal (Menor vs Maior):
                </span>
                <span className="font-bold text-emerald-400 tabular-nums">
                  {formatBRL(panelSummary.economiaMensalGlobalRS)} ({formatPercent(panelSummary.economiaGlobalPercentual)})
                </span>
              </div>
            </div>
          </div>

          {/* Interactive Base List to trigger flyTo */}
          <div className="bg-slate-900/80 border border-slate-800/90 rounded-2xl p-3 flex-1 flex flex-col max-h-[260px]">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-300 px-1 pb-2 border-b border-slate-800">
              <span className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-cyan-400" />
                Bases na Seleção ({records.length})
              </span>
              <span className="text-[11px] text-slate-500">Clique para voar (flyTo)</span>
            </div>
            <div className="overflow-y-auto divide-y divide-slate-800/60 mt-1 pr-1">
              {records.map((rec) => {
                const active = rec.id === selectedRecordId;
                const is4x4 = rec.MODELO === '4x4';
                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => handleFlyToRecord(rec)}
                    className={`w-full text-left px-2.5 py-2 flex items-center justify-between gap-2 transition rounded-lg cursor-pointer ${
                      active ? 'bg-cyan-500/15 border border-cyan-500/40' : 'hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100 truncate">{rec.BASE}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {rec.CIDADE}/{rec.ESTADO} • {rec.POLO_ENDERECO}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          is4x4
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                        }`}
                      >
                        {rec.MODELO}
                      </span>
                      <span className="text-xs font-bold tabular-nums text-emerald-400">
                        {formatBRL(rec.totalMensalMelhor)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
