import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Car,
  Truck,
  MapPin,
  TrendingDown,
  Building2,
  Sparkles,
  X,
  Compass,
  Satellite,
  Moon,
  ChevronLeft,
  ChevronRight,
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

type MapThemeMode = 'dark' | 'satellite';

// 100% Free, Keyless, High-Availability Esri ArcGIS Dark + Hybrid Satellite Style (No Carto API Key watermark)
const KEYLESS_SPATIAL_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    'esri-dark-base': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
    },
    'esri-dark-labels': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
    },
    'esri-satellite': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
    },
    'esri-sat-labels': {
      type: 'raster',
      tiles: [
        'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
    },
  },
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: {
        'background-color': '#030712',
      },
    },
    {
      id: 'dark-base-layer',
      type: 'raster',
      source: 'esri-dark-base',
      minzoom: 0,
      maxzoom: 20,
      layout: {
        visibility: 'none',
      },
      paint: {
        'raster-fade-duration': 250,
        'raster-contrast': 0.22,
        'raster-brightness-max': 0.9,
      },
    },
    {
      id: 'dark-labels-layer',
      type: 'raster',
      source: 'esri-dark-labels',
      minzoom: 0,
      maxzoom: 20,
      layout: {
        visibility: 'none',
      },
      paint: {
        'raster-fade-duration': 250,
      },
    },
    {
      id: 'satellite-base-layer',
      type: 'raster',
      source: 'esri-satellite',
      minzoom: 0,
      maxzoom: 20,
      layout: {
        visibility: 'visible',
      },
      paint: {
        'raster-fade-duration': 250,
        'raster-contrast': 0.1,
        'raster-brightness-max': 0.92,
      },
    },
    {
      id: 'satellite-labels-layer',
      type: 'raster',
      source: 'esri-sat-labels',
      minzoom: 0,
      maxzoom: 20,
      layout: {
        visibility: 'visible',
      },
      paint: {
        'raster-fade-duration': 250,
      },
    },
  ],
};

export const Map3DTab: React.FC<Map3DTabProps> = ({
  records,
  summary,
  selectedStateFilter,
  onSelectStateFilter,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragScrollLeftRef = useRef(0);
  const hasMovedDuringDragRef = useRef(false);

  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [hoveredRecordId, setHoveredRecordId] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [autoOrbit, setAutoOrbit] = useState(true);
  const [mapTheme, setMapTheme] = useState<MapThemeMode>('satellite');

  const activeRecord = useMemo(
    () => records.find((r) => r.id === (selectedRecordId ?? hoveredRecordId)) ?? null,
    [records, selectedRecordId, hoveredRecordId]
  );

  // Initialize Full-Screen Spatial 3D MapLibre Canvas
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: KEYLESS_SPATIAL_STYLE,
      center: [-46.0, -13.0],
      zoom: 4.5,
      pitch: 48,
      bearing: -14,
      attributionControl: false,
    });

    map.on('load', () => {
      setMapReady(true);
      setTimeout(() => map.resize(), 150);
    });

    map.on('mousedown', () => setAutoOrbit(false));
    map.on('touchstart', () => setAutoOrbit(false));
    map.on('wheel', () => setAutoOrbit(false));

    mapRef.current = map;

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch between Dark Tático and Satélite 3D
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const isSat = mapTheme === 'satellite';
    if (map.getLayer('dark-base-layer')) {
      map.setLayoutProperty('dark-base-layer', 'visibility', isSat ? 'none' : 'visible');
    }
    if (map.getLayer('dark-labels-layer')) {
      map.setLayoutProperty('dark-labels-layer', 'visibility', isSat ? 'none' : 'visible');
    }
    if (map.getLayer('satellite-base-layer')) {
      map.setLayoutProperty('satellite-base-layer', 'visibility', isSat ? 'visible' : 'none');
    }
    if (map.getLayer('satellite-labels-layer')) {
      map.setLayoutProperty('satellite-labels-layer', 'visibility', isSat ? 'visible' : 'none');
    }
  }, [mapTheme, mapReady]);

  // Gentle cinematic camera rotation when idle
  useEffect(() => {
    if (!mapReady || !autoOrbit || !mapRef.current) return;
    let frameId: number;
    let bearing = mapRef.current.getBearing();

    const animateOrbit = () => {
      if (mapRef.current && autoOrbit) {
        bearing = (bearing + 0.025) % 360;
        mapRef.current.setBearing(bearing);
        frameId = requestAnimationFrame(animateOrbit);
      }
    };

    frameId = requestAnimationFrame(animateOrbit);
    return () => cancelAnimationFrame(frameId);
  }, [mapReady, autoOrbit]);

  // Draw glowing 3D beacons for 4x4 and POLO
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    if (records.length === 0) return;

    const bounds = new maplibregl.LngLatBounds();
    const coordCounts = new Map<string, number>();

    records.forEach((rec) => {
      const coordKey = `${rec.LATITUDE.toFixed(4)}_${rec.LONGITUDE.toFixed(4)}`;
      const seen = coordCounts.get(coordKey) ?? 0;
      coordCounts.set(coordKey, seen + 1);

      const lat = rec.LATITUDE + (seen > 0 ? Math.sin(seen * 2.2) * 0.014 : 0);
      const lng = rec.LONGITUDE + (seen > 0 ? Math.cos(seen * 2.2) * 0.014 : 0);

      bounds.extend([lng, lat]);

      const is4x4 = rec.MODELO === '4x4';
      const isActive = rec.id === selectedRecordId || rec.id === hoveredRecordId;

      const el = document.createElement('div');
      el.className = 'cursor-pointer select-none';
      el.innerHTML = `
        <div class="relative flex flex-col items-center group transition-all duration-300 ${
          isActive ? 'scale-125 z-40' : 'hover:scale-115 z-10'
        }">
          <!-- Floating Holographic Label -->
          <div class="mb-1 px-2.5 py-1 rounded-full backdrop-blur-xl border shadow-2xl flex items-center gap-1.5 transition-all ${
            is4x4
              ? 'bg-amber-950/90 border-amber-400/80 text-amber-200 shadow-amber-500/30'
              : 'bg-cyan-950/90 border-cyan-400/80 text-cyan-200 shadow-cyan-500/30'
          }">
            <span class="w-2 h-2 rounded-full ${is4x4 ? 'bg-amber-400' : 'bg-cyan-400'}"></span>
            <span class="text-[10px] font-black tracking-wider">${rec.MODELO}</span>
            <span class="text-[10px] font-mono opacity-80">×${rec.QTD}</span>
          </div>
          <!-- Vertical 3D Light Stem -->
          <div class="w-0.5 h-5 ${
            is4x4
              ? 'bg-gradient-to-b from-amber-400 to-transparent'
              : 'bg-gradient-to-b from-cyan-400 to-transparent'
          }"></div>
          <!-- Ground Pulsing Beacon -->
          <div class="relative w-3.5 h-3.5 rounded-full ${
            is4x4
              ? 'bg-amber-400 marker-pulse-amber shadow-[0_0_15px_#f59e0b]'
              : 'bg-cyan-400 marker-pulse-cyan shadow-[0_0_15px_#06b6d4]'
          }"></div>
        </div>
      `;

      el.addEventListener('mouseenter', () => {
        setHoveredRecordId(rec.id);
      });
      el.addEventListener('mouseleave', () => {
        setHoveredRecordId((prev) => (prev === rec.id ? null : prev));
      });
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        setAutoOrbit(false);
        setSelectedRecordId(rec.id);
        map.flyTo({
          center: [lng, lat],
          zoom: 10.5,
          pitch: 58,
          bearing: 22,
          duration: 1600,
          essential: true,
        });
      });

      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat([lng, lat])
        .addTo(map);

      markersRef.current.push(marker);
    });

    if (!selectedRecordId) {
      if (records.length === 1) {
        map.flyTo({
          center: [records[0].LONGITUDE, records[0].LATITUDE],
          zoom: 9.2,
          pitch: 52,
          duration: 1400,
        });
      } else {
        map.fitBounds(bounds, {
          padding: { top: 150, bottom: 130, left: 100, right: 420 },
          pitch: 48,
          maxZoom: 8.5,
          duration: 1500,
        });
      }
    }
  }, [records, mapReady, selectedRecordId, hoveredRecordId]);

  const panelSummary = useMemo(
    () => (activeRecord ? calculateFleetSummary([activeRecord]) : summary),
    [activeRecord, summary]
  );

  const uniquePolos = useMemo(() => {
    const target = activeRecord ? [activeRecord] : records;
    return Array.from(new Set(target.map((r) => r.POLO_ENDERECO))).join(' • ');
  }, [activeRecord, records]);

  const uniqueCities = useMemo(() => {
    const target = activeRecord ? [activeRecord] : records;
    return Array.from(new Set(target.map((r) => `${r.CIDADE}/${r.ESTADO}`)));
  }, [activeRecord, records]);

  const flyToRecord = (rec: FleetRecord) => {
    setAutoOrbit(false);
    setSelectedRecordId(rec.id);
    mapRef.current?.flyTo({
      center: [rec.LONGITUDE, rec.LATITUDE],
      zoom: 10.5,
      pitch: 58,
      bearing: 20,
      duration: 1500,
    });
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#030712] select-none">
      {/* Full-Viewport 3D MapLibre Canvas */}
      <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />

      {/* Subtle Ambient Vignette for Spatial Depth */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_50%,rgba(3,7,18,0.7)_100%)]" />

      {/* Floating Map Layer Pill (Dark Tático vs Satélite 3D) on Bottom-Left above carousel */}
      <div className="fixed bottom-24 left-6 z-30 flex items-center gap-1.5 bg-slate-950/75 backdrop-blur-2xl p-1 rounded-full border border-white/10 shadow-2xl">
        <button
          type="button"
          onClick={() => setMapTheme('dark')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
            mapTheme === 'dark'
              ? 'bg-cyan-400 text-slate-950 shadow-md shadow-cyan-400/30'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Moon className="w-3.5 h-3.5" />
          <span>Dark 3D</span>
        </button>
        <button
          type="button"
          onClick={() => setMapTheme('satellite')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
            mapTheme === 'satellite'
              ? 'bg-emerald-400 text-slate-950 shadow-md shadow-emerald-400/30'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Satellite className="w-3.5 h-3.5" />
          <span>Satélite 3D</span>
        </button>
      </div>

      {/* Floating Right Spatial Telemetry HUD (Positioned cleanly below header ribbon) */}
      <motion.aside
        initial={{ x: 60, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="fixed top-44 right-5 bottom-24 z-30 w-[360px] max-w-[92vw] flex flex-col gap-3 pointer-events-none"
      >
        <div className="pointer-events-auto flex-1 overflow-y-auto rounded-3xl bg-slate-950/70 backdrop-blur-2xl border border-white/10 p-5 shadow-[0_25px_70px_rgba(0,0,0,0.85)] space-y-4">
          {/* Dynamic Selection Header */}
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-cyan-400">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{activeRecord ? 'Telemetria da Base' : 'Visão Global da Frota'}</span>
              </div>
              <h2 className="text-lg font-black text-white tracking-tight mt-0.5">
                {activeRecord ? activeRecord.BASE : `${records.length} Bases Operacionais`}
              </h2>
            </div>

            {selectedRecordId && (
              <button
                type="button"
                onClick={() => {
                  setSelectedRecordId(null);
                  setAutoOrbit(true);
                }}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 transition cursor-pointer"
                title="Voltar à visão global"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* 3 Holographic Vehicle Counters (Total, 4x4, POLO) */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                Carros
              </span>
              <span className="text-2xl font-black text-white tabular-nums">
                {panelSummary.totalCarros}
              </span>
            </div>

            <div className="rounded-2xl bg-amber-500/10 border border-amber-400/30 p-3">
              <span className="text-[10px] uppercase tracking-wider text-amber-300 flex items-center gap-1">
                <Truck className="w-3 h-3" /> 4x4
              </span>
              <span className="text-2xl font-black text-amber-300 tabular-nums">
                {panelSummary.total4x4}
              </span>
            </div>

            <div className="rounded-2xl bg-cyan-500/10 border border-cyan-400/30 p-3">
              <span className="text-[10px] uppercase tracking-wider text-cyan-300 flex items-center gap-1">
                <Car className="w-3 h-3" /> POLO
              </span>
              <span className="text-2xl font-black text-cyan-300 tabular-nums">
                {panelSummary.totalPolo}
              </span>
            </div>
          </div>

          {/* Location & Polo Stream */}
          <div className="rounded-2xl bg-white/[0.03] border border-white/5 p-3.5 space-y-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <span className="text-slate-400 flex items-center gap-1.5 shrink-0">
                <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                Cidade / UF
              </span>
              <span className="font-semibold text-white text-right">
                {activeRecord
                  ? `${activeRecord.CIDADE} • ${activeRecord.ESTADO}`
                  : uniqueCities.slice(0, 3).join(', ') +
                    (uniqueCities.length > 3 ? ` +${uniqueCities.length - 3}` : '')}
              </span>
            </div>
            <div className="flex items-start justify-between gap-2">
              <span className="text-slate-400 flex items-center gap-1.5 shrink-0">
                <Building2 className="w-3.5 h-3.5 text-indigo-400" />
                Polo
              </span>
              <span className="font-medium text-slate-200 text-right line-clamp-2">
                {uniquePolos || '—'}
              </span>
            </div>
          </div>

          {/* Live Animated Comparison Bars of the 4 Rental Providers */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400">
              <span>Cotações em Tempo Real</span>
              <span>Mensal × QTD</span>
            </div>

            {(
              [
                {
                  key: 'LM_12M',
                  label: PROVIDER_LABELS.LM_12M,
                  val: panelSummary.mensalLM,
                  tag: '12 Meses',
                },
                {
                  key: 'UNIDAS_6M',
                  label: PROVIDER_LABELS.UNIDAS_6M,
                  val: panelSummary.mensalUnidas,
                  tag: '6 Meses',
                },
                {
                  key: 'MOVIDA_6M',
                  label: PROVIDER_LABELS.MOVIDA_6M,
                  val: panelSummary.mensalMovida,
                  tag: '6 Meses',
                },
                {
                  key: 'LOCALIZA_6M',
                  label: PROVIDER_LABELS.LOCALIZA_6M,
                  val: panelSummary.mensalLocaliza,
                  tag: '6 Meses',
                },
              ] as const
            ).map((item) => {
              const isBest = item.key === panelSummary.melhorFornecedorGlobalKey;
              const isBest6m = item.key === panelSummary.melhor6mFornecedorGlobalKey;
              const pct =
                panelSummary.maiorValorMensalGlobal > 0
                  ? Math.round((item.val / panelSummary.maiorValorMensalGlobal) * 100)
                  : 100;

              return (
                <div
                  key={item.key}
                  className={`relative overflow-hidden rounded-2xl p-3 border transition-all ${
                    isBest
                      ? 'bg-emerald-500/15 border-emerald-400/50 shadow-lg shadow-emerald-500/10'
                      : isBest6m
                      ? 'bg-cyan-500/10 border-cyan-400/35'
                      : 'bg-white/[0.025] border-white/5'
                  }`}
                >
                  <div className="relative z-10 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-white">{item.label}</span>
                        {isBest && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-400 text-slate-950">
                            Melhor Preço
                          </span>
                        )}
                        {!isBest && isBest6m && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-cyan-400 text-slate-950">
                            Melhor 6m
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400">{item.tag}</span>
                    </div>

                    <div className="text-right">
                      <span
                        className={`text-sm font-black tabular-nums ${
                          isBest ? 'text-emerald-300' : isBest6m ? 'text-cyan-300' : 'text-slate-200'
                        }`}
                      >
                        {formatBRL(item.val)}
                      </span>
                    </div>
                  </div>

                  {/* Animated Fluid Fill Bar */}
                  <div className="mt-2 h-1 w-full rounded-full bg-white/5 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.6, ease: 'easeOut' }}
                      className={`h-full rounded-full ${
                        isBest
                          ? 'bg-gradient-to-r from-emerald-400 to-teal-300'
                          : isBest6m
                          ? 'bg-gradient-to-r from-cyan-400 to-sky-300'
                          : 'bg-slate-600'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Savings Highlight Pill */}
          <div className="rounded-2xl bg-gradient-to-r from-emerald-500/20 via-teal-500/10 to-transparent border border-emerald-400/30 p-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-emerald-400/20 text-emerald-300">
                <TrendingDown className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-emerald-300 font-bold block">
                  Economia Potencial
                </span>
                <span className="text-xs text-slate-300">
                  {panelSummary.melhorFornecedorGlobal} vs {panelSummary.maiorFornecedorGlobal}
                </span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-sm font-black text-emerald-300 tabular-nums block">
                {formatBRL(panelSummary.economiaMensalGlobalRS)}
              </span>
              <span className="text-[10px] font-mono text-emerald-400">
                -{formatPercent(panelSummary.economiaGlobalPercentual)}
              </span>
            </div>
          </div>
        </div>
      </motion.aside>

      {/* Bottom Floating Horizontal Carousel of Bases (Click-and-Drag + Mouse Wheel + Smooth Arrows) */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[96%] max-w-[1540px] pointer-events-none">
        <div className="pointer-events-auto relative flex items-center gap-1.5 rounded-3xl bg-slate-950/75 backdrop-blur-2xl border border-white/10 shadow-2xl p-1.5">
          {/* Left Glide Button */}
          <button
            type="button"
            onClick={() => {
              carouselRef.current?.scrollBy({ left: -420, behavior: 'smooth' });
            }}
            className="shrink-0 w-9 h-12 rounded-2xl bg-white/5 hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-300 border border-white/10 flex items-center justify-center transition cursor-pointer"
            title="Deslizar para a esquerda"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {/* Global Orbit Pill */}
          <button
            type="button"
            onClick={() => {
              setSelectedRecordId(null);
              onSelectStateFilter('TODOS');
              setAutoOrbit(true);
            }}
            className={`shrink-0 flex items-center gap-2 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition cursor-pointer ${
              !selectedRecordId && selectedStateFilter === 'TODOS'
                ? 'bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 shadow-lg shadow-cyan-500/25'
                : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Compass className={`w-4 h-4 ${autoOrbit ? 'animate-spin' : ''}`} />
            <span>Órbita Global ({records.length})</span>
          </button>

          {/* Draggable & Wheel-Scrollable Track */}
          <div
            ref={carouselRef}
            onWheel={(e) => {
              if (!carouselRef.current) return;
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                e.preventDefault();
                carouselRef.current.scrollLeft += e.deltaY * 1.4;
              }
            }}
            onMouseDown={(e) => {
              if (!carouselRef.current) return;
              isDraggingRef.current = true;
              hasMovedDuringDragRef.current = false;
              dragStartXRef.current = e.pageX - carouselRef.current.offsetLeft;
              dragScrollLeftRef.current = carouselRef.current.scrollLeft;
              carouselRef.current.style.cursor = 'grabbing';
            }}
            onMouseMove={(e) => {
              if (!isDraggingRef.current || !carouselRef.current) return;
              e.preventDefault();
              const x = e.pageX - carouselRef.current.offsetLeft;
              const walk = (x - dragStartXRef.current) * 1.6;
              if (Math.abs(walk) > 6) {
                hasMovedDuringDragRef.current = true;
              }
              carouselRef.current.scrollLeft = dragScrollLeftRef.current - walk;
            }}
            onMouseUp={() => {
              isDraggingRef.current = false;
              if (carouselRef.current) {
                carouselRef.current.style.cursor = 'grab';
              }
            }}
            onMouseLeave={() => {
              isDraggingRef.current = false;
              if (carouselRef.current) {
                carouselRef.current.style.cursor = 'grab';
              }
            }}
            className="flex-1 flex items-center gap-2.5 overflow-x-auto py-1 px-1 cursor-grab select-none"
          >
            <AnimatePresence>
              {records.map((rec) => {
                const isSelected = rec.id === selectedRecordId;
                const is4x4 = rec.MODELO === '4x4';
                return (
                  <motion.button
                    key={rec.id}
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    type="button"
                    onMouseEnter={() => {
                      if (!isDraggingRef.current) setHoveredRecordId(rec.id);
                    }}
                    onMouseLeave={() => setHoveredRecordId(null)}
                    onClick={() => {
                      if (hasMovedDuringDragRef.current) return;
                      flyToRecord(rec);
                    }}
                    className={`shrink-0 flex items-center gap-2.5 px-3.5 py-2 rounded-2xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-cyan-500/20 border-cyan-400 text-white scale-105 shadow-lg shadow-cyan-500/20'
                        : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/10 text-slate-200'
                    }`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        is4x4
                          ? 'bg-amber-400 shadow-[0_0_8px_#f59e0b]'
                          : 'bg-cyan-400 shadow-[0_0_8px_#06b6d4]'
                      }`}
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-white whitespace-nowrap">
                          {rec.BASE}
                        </span>
                        <span
                          className={`text-[9px] font-black px-1.5 py-0.2 rounded-full ${
                            is4x4
                              ? 'bg-amber-400/20 text-amber-300'
                              : 'bg-cyan-400/20 text-cyan-300'
                          }`}
                        >
                          {rec.MODELO}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-slate-400">
                        <span>
                          {rec.CIDADE}/{rec.ESTADO}
                        </span>
                        <span>•</span>
                        <span className="font-mono text-emerald-300 font-semibold">
                          {formatBRL(rec.totalMensalMelhor)}
                        </span>
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </AnimatePresence>
          </div>

          {/* Right Glide Button */}
          <button
            type="button"
            onClick={() => {
              carouselRef.current?.scrollBy({ left: 420, behavior: 'smooth' });
            }}
            className="shrink-0 w-9 h-12 rounded-2xl bg-white/5 hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-300 border border-white/10 flex items-center justify-center transition cursor-pointer"
            title="Deslizar para a direita"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
