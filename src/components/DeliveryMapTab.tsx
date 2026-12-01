import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  Truck,
  Wrench,
  AlertCircle,
  ShieldAlert,
  MapPin,
  Search,
  Compass,
  Satellite,
  Moon,
  ChevronLeft,
  ChevronRight,
  X,
  Calendar,
  Hash,
  Car,
} from 'lucide-react';
import type {
  CityDeliveryGroup,
  DeliveryRecord,
  DeliveryStatusCategory,
} from '../types/delivery';
import {
  calculateDeliverySummary,
  groupDeliveriesByCity,
  STATUS_CATEGORY_META,
} from '../services/deliveryLoader';
import {
  resolveCalloutPositions,
  type ResolvedCallout,
} from '../utils/calloutLayout';
import { formatPercent } from '../utils/formatters';

interface DeliveryMapTabProps {
  records: DeliveryRecord[];
  globalSearch: string;
  selectedStateFilter: string;
  onSelectStateFilter: (uf: string) => void;
}

type MapThemeMode = 'dark' | 'satellite';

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
      paint: { 'background-color': '#030712' },
    },
    {
      id: 'dark-base-layer',
      type: 'raster',
      source: 'esri-dark-base',
      minzoom: 0,
      maxzoom: 20,
      layout: { visibility: 'none' },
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
      layout: { visibility: 'none' },
      paint: { 'raster-fade-duration': 250 },
    },
    {
      id: 'satellite-base-layer',
      type: 'raster',
      source: 'esri-satellite',
      minzoom: 0,
      maxzoom: 20,
      layout: { visibility: 'visible' },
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
      layout: { visibility: 'visible' },
      paint: { 'raster-fade-duration': 250 },
    },
  ],
};

export const DeliveryMapTab: React.FC<DeliveryMapTabProps> = ({
  records,
  globalSearch,
  selectedStateFilter,
  onSelectStateFilter,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragScrollLeftRef = useRef(0);
  const hasMovedDuringDragRef = useRef(false);

  const [selectedCityKey, setSelectedCityKey] = useState<string | null>(null);
  const [hoveredCityKey, setHoveredCityKey] = useState<string | null>(null);
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<
    DeliveryStatusCategory | 'TODOS'
  >('TODOS');
  const [plateSearch, setPlateSearch] = useState('');
  const [mapReady, setMapReady] = useState(false);
  const [autoOrbit, setAutoOrbit] = useState(true);
  const [mapTheme, setMapTheme] = useState<MapThemeMode>('satellite');
  const [callouts, setCallouts] = useState<
    Array<ResolvedCallout & { city: CityDeliveryGroup }>
  >([]);

  // Filter delivery records by UF, Status category, Global search, and Plate/Chassi search
  const filteredDeliveries = useMemo(() => {
    const qGlobal = globalSearch.trim().toLowerCase();
    const qPlate = plateSearch.trim().toLowerCase();

    return records.filter((r) => {
      if (selectedStateFilter !== 'TODOS' && r.estado !== selectedStateFilter) {
        return false;
      }
      if (selectedStatusFilter !== 'TODOS' && r.statusCategoria !== selectedStatusFilter) {
        return false;
      }
      if (qGlobal) {
        const hay = `${r.placa} ${r.chassi} ${r.modelo} ${r.cidade} ${r.estado} ${r.statusAtual} ${r.observacao} ${r.dataAtivacao}`.toLowerCase();
        if (!hay.includes(qGlobal)) return false;
      }
      if (qPlate) {
        const hay = `${r.placa} ${r.chassi} ${r.modelo} ${r.cidade} ${r.observacao} ${r.dataAtivacao}`.toLowerCase();
        if (!hay.includes(qPlate)) return false;
      }
      return true;
    });
  }, [records, selectedStateFilter, selectedStatusFilter, globalSearch, plateSearch]);

  const cityGroups = useMemo(
    () => groupDeliveriesByCity(filteredDeliveries),
    [filteredDeliveries]
  );

  const activeCity = useMemo(
    () =>
      cityGroups.find((c) => c.key === (selectedCityKey ?? hoveredCityKey)) ?? null,
    [cityGroups, selectedCityKey, hoveredCityKey]
  );

  const panelRecords = useMemo(
    () => (activeCity ? activeCity.records : filteredDeliveries),
    [activeCity, filteredDeliveries]
  );

  const panelSummary = useMemo(
    () => calculateDeliverySummary(panelRecords),
    [panelRecords]
  );

  // Initialize MapLibre 3D Map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: KEYLESS_SPATIAL_STYLE,
      center: [-45.5, -14.5],
      zoom: 4.3,
      pitch: 48,
      bearing: -10,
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
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch between Dark 3D and Satélite 3D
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

  // Smooth Auto-Orbit when idle
  useEffect(() => {
    if (!mapReady || !autoOrbit || !mapRef.current) return;
    let frameId: number;
    let bearing = mapRef.current.getBearing();

    const animateOrbit = () => {
      if (mapRef.current && autoOrbit) {
        bearing = (bearing + 0.022) % 360;
        mapRef.current.setBearing(bearing);
        frameId = requestAnimationFrame(animateOrbit);
      }
    };

    frameId = requestAnimationFrame(animateOrbit);
    return () => cancelAnimationFrame(frameId);
  }, [mapReady, autoOrbit]);

  // Fit camera bounds whenever filtered cities change (without resetting when user selects a city)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || cityGroups.length === 0 || selectedCityKey) return;

    if (cityGroups.length === 1) {
      map.flyTo({
        center: [cityGroups[0].longitude, cityGroups[0].latitude],
        zoom: 8.5,
        pitch: 50,
        duration: 1300,
      });
    } else {
      const bounds = new maplibregl.LngLatBounds();
      cityGroups.forEach((city) => bounds.extend([city.longitude, city.latitude]));
      map.fitBounds(bounds, {
        padding: { top: 185, bottom: 135, left: 110, right: 455 },
        pitch: 48,
        maxZoom: 7.5,
        duration: 1400,
      });
    }
  }, [cityGroups, mapReady, selectedCityKey]);

  // Project city coordinates to screen space and solve non-overlapping callout positions live
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const cityByKey = new Map<string, CityDeliveryGroup>();
    cityGroups.forEach((c) => cityByKey.set(c.key, c));

    let rafPending = false;

    const updateLayout = () => {
      rafPending = false;
      if (!mapRef.current || !mapContainerRef.current) return;

      const rect = mapContainerRef.current.getBoundingClientRect();
      const inputs = cityGroups.map((city) => {
        const pt = mapRef.current!.project([city.longitude, city.latitude]);
        return {
          id: city.key,
          ax: pt.x,
          ay: pt.y,
          width: 152,
          height: 54,
        };
      });

      const resolved = resolveCalloutPositions(inputs, {
        viewportWidth: rect.width,
        viewportHeight: rect.height,
        padTop: 185,
        padBottom: 110,
        padLeft: 20,
        padRight: 425,
        gapX: 10,
        gapY: 10,
      });

      setCallouts(
        resolved
          .map((item) => {
            const city = cityByKey.get(item.id);
            return city ? { ...item, city } : null;
          })
          .filter((x): x is ResolvedCallout & { city: CityDeliveryGroup } => x !== null)
      );
    };

    const scheduleUpdate = () => {
      if (!rafPending) {
        rafPending = true;
        requestAnimationFrame(updateLayout);
      }
    };

    updateLayout();
    map.on('move', scheduleUpdate);
    map.on('resize', scheduleUpdate);

    return () => {
      map.off('move', scheduleUpdate);
      map.off('resize', scheduleUpdate);
    };
  }, [cityGroups, mapReady]);

  const flyToCity = (city: CityDeliveryGroup) => {
    setAutoOrbit(false);
    setSelectedCityKey(city.key);
    mapRef.current?.flyTo({
      center: [city.longitude, city.latitude],
      zoom: 9.4,
      pitch: 56,
      bearing: 18,
      duration: 1500,
    });
  };

  const statusChips: Array<{
    key: DeliveryStatusCategory | 'TODOS';
    label: string;
    count: number;
    colorHex: string;
    icon: React.ReactNode;
  }> = [
    {
      key: 'TODOS',
      label: 'Todos Status',
      count: records.length,
      colorHex: '#38bdf8',
      icon: <Car className="w-3.5 h-3.5" />,
    },
    {
      key: 'ENTREGUE',
      label: STATUS_CATEGORY_META.ENTREGUE.shortLabel,
      count: records.filter((r) => r.statusCategoria === 'ENTREGUE').length,
      colorHex: STATUS_CATEGORY_META.ENTREGUE.colorHex,
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
    },
    {
      key: 'AG_RETIRADA',
      label: STATUS_CATEGORY_META.AG_RETIRADA.shortLabel,
      count: records.filter((r) => r.statusCategoria === 'AG_RETIRADA').length,
      colorHex: STATUS_CATEGORY_META.AG_RETIRADA.colorHex,
      icon: <Clock className="w-3.5 h-3.5" />,
    },
    {
      key: 'EM_TRANSPORTE',
      label: STATUS_CATEGORY_META.EM_TRANSPORTE.shortLabel,
      count: records.filter((r) => r.statusCategoria === 'EM_TRANSPORTE').length,
      colorHex: STATUS_CATEGORY_META.EM_TRANSPORTE.colorHex,
      icon: <Truck className="w-3.5 h-3.5" />,
    },
    {
      key: 'ACESSORIOS',
      label: STATUS_CATEGORY_META.ACESSORIOS.shortLabel,
      count: records.filter((r) => r.statusCategoria === 'ACESSORIOS').length,
      colorHex: STATUS_CATEGORY_META.ACESSORIOS.colorHex,
      icon: <Wrench className="w-3.5 h-3.5" />,
    },
    {
      key: 'TRATATIVA',
      label: STATUS_CATEGORY_META.TRATATIVA.shortLabel,
      count: records.filter((r) => r.statusCategoria === 'TRATATIVA').length,
      colorHex: STATUS_CATEGORY_META.TRATATIVA.colorHex,
      icon: <AlertCircle className="w-3.5 h-3.5" />,
    },
    {
      key: 'RETIDO',
      label: STATUS_CATEGORY_META.RETIDO.shortLabel,
      count: records.filter((r) => r.statusCategoria === 'RETIDO').length,
      colorHex: STATUS_CATEGORY_META.RETIDO.colorHex,
      icon: <ShieldAlert className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#030712] select-none">
      {/* Full-Viewport 3D MapLibre Canvas */}
      <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />

      {/* Ambient Depth Vignette */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_50%,rgba(3,7,18,0.72)_100%)]" />

      {/* Collision-Free Leader Lines & City Anchor Arrows (SVG Overlay) */}
      <svg className="pointer-events-none absolute inset-0 w-full h-full z-10 overflow-visible">
        {callouts.map((c) => {
          const isActive = c.id === selectedCityKey || c.id === hoveredCityKey;
          const color = c.city.dominantColorHex;
          return (
            <g key={`leader-${c.id}`}>
              {/* Dark outer halo for high readability over satellite terrain */}
              <line
                x1={c.edgeX}
                y1={c.edgeY}
                x2={c.tipX}
                y2={c.tipY}
                stroke="rgba(2, 6, 23, 0.85)"
                strokeWidth={isActive ? 5 : 3.5}
                strokeLinecap="round"
              />
              {/* Colored glowing leader line */}
              <line
                x1={c.edgeX}
                y1={c.edgeY}
                x2={c.tipX}
                y2={c.tipY}
                stroke={color}
                strokeOpacity={isActive ? 1 : 0.88}
                strokeWidth={isActive ? 2.4 : 1.6}
                strokeLinecap="round"
              />
              {/* Crisp Arrowhead pointing directly to the city */}
              <polygon
                points={c.arrowPoints}
                fill={color}
                stroke="rgba(2, 6, 23, 0.9)"
                strokeWidth={0.8}
              />
              {/* Pulsing target halo on exact city coordinate */}
              <circle
                cx={c.ax}
                cy={c.ay}
                r={isActive ? 10 : 7}
                fill={color}
                fillOpacity={isActive ? 0.35 : 0.22}
              />
              {/* Solid city beacon dot */}
              <circle
                cx={c.ax}
                cy={c.ay}
                r={isActive ? 5 : 4}
                fill={color}
                stroke="#ffffff"
                strokeWidth={1.4}
              />
            </g>
          );
        })}
      </svg>

      {/* Non-Overlapping Floating City Cards Layer */}
      <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
        {callouts.map((c) => {
          const { city } = c;
          const isActive = city.key === selectedCityKey || city.key === hoveredCityKey;
          const colorHex = city.dominantColorHex;
          const segments: Array<{ count: number; color: string }> = [
            { count: city.entregues, color: STATUS_CATEGORY_META.ENTREGUE.colorHex },
            { count: city.agRetirada, color: STATUS_CATEGORY_META.AG_RETIRADA.colorHex },
            { count: city.emTransporte, color: STATUS_CATEGORY_META.EM_TRANSPORTE.colorHex },
            { count: city.acessorios, color: STATUS_CATEGORY_META.ACESSORIOS.colorHex },
            { count: city.tratativa, color: STATUS_CATEGORY_META.TRATATIVA.colorHex },
            { count: city.retidos, color: STATUS_CATEGORY_META.RETIDO.colorHex },
          ].filter((s) => s.count > 0);

          return (
            <button
              key={`card-${city.key}`}
              type="button"
              onMouseEnter={() => setHoveredCityKey(city.key)}
              onMouseLeave={() =>
                setHoveredCityKey((prev) => (prev === city.key ? null : prev))
              }
              onClick={(e) => {
                e.stopPropagation();
                flyToCity(city);
              }}
              style={{
                width: c.width,
                height: c.height,
                transform: `translate3d(${c.left}px, ${c.top}px, 0) scale(${isActive ? 1.07 : 1})`,
                borderColor: isActive ? '#ffffff' : `${colorHex}bb`,
                boxShadow: isActive
                  ? `0 14px 32px -4px ${colorHex}88, 0 0 18px ${colorHex}55`
                  : `0 10px 24px -6px rgba(0,0,0,0.85), 0 0 12px ${colorHex}30`,
                zIndex: isActive ? 40 : 20,
              }}
              className="pointer-events-auto absolute top-0 left-0 px-2.5 py-1.5 rounded-2xl bg-slate-950/90 backdrop-blur-xl border flex flex-col justify-between text-left cursor-pointer transition-shadow duration-200"
            >
              <div className="flex items-center justify-between gap-1.5 w-full">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    style={{
                      backgroundColor: colorHex,
                      boxShadow: `0 0 8px ${colorHex}`,
                    }}
                    className="w-2 h-2 rounded-full shrink-0"
                  />
                  <span className="text-[10.5px] font-black text-white tracking-tight truncate">
                    {city.cidade}
                  </span>
                </div>
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full bg-white/10 text-white shrink-0">
                  {city.total}
                </span>
              </div>

              {/* Multi-color status proportion bar */}
              <div className="w-full h-1 rounded-full overflow-hidden flex bg-slate-800">
                {segments.map((s, idx) => (
                  <span
                    key={idx}
                    style={{
                      width: `${Math.max(12, Math.round((s.count / city.total) * 100))}%`,
                      backgroundColor: s.color,
                    }}
                    className="h-full block"
                  />
                ))}
              </div>

              <div className="flex items-center justify-between text-[9px] font-mono text-slate-300 w-full">
                <span className="text-emerald-300 font-bold">
                  {city.entregues} entregues
                </span>
                <span className="font-bold text-slate-400">{city.estado}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Floating Color-Coded Status Legend & Filter Pills (Top-Left below header) */}
      <div className="fixed top-36 left-5 z-30 flex flex-wrap items-center gap-1.5 max-w-[calc(100vw-430px)] pointer-events-none">
        {statusChips.map((chip) => {
          const active = selectedStatusFilter === chip.key;
          return (
            <button
              key={chip.key}
              type="button"
              onClick={() =>
                setSelectedStatusFilter((prev) =>
                  prev === chip.key && chip.key !== 'TODOS' ? 'TODOS' : chip.key
                )
              }
              style={{
                borderColor: active ? chip.colorHex : 'rgba(255,255,255,0.1)',
                boxShadow: active ? `0 0 20px ${chip.colorHex}45` : undefined,
              }}
              className={`pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold backdrop-blur-2xl border transition-all cursor-pointer ${
                active
                  ? 'bg-slate-900/95 text-white scale-105'
                  : 'bg-slate-950/65 text-slate-300 hover:bg-slate-900/85 hover:text-white'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{
                  backgroundColor: chip.colorHex,
                  boxShadow: `0 0 8px ${chip.colorHex}`,
                }}
              />
              <span>{chip.label}</span>
              <span className="px-1.5 py-0.2 rounded-full bg-white/10 text-[10px] font-mono">
                {chip.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Floating Dark 3D / Satélite 3D Toggle on Bottom-Left */}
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

      {/* Floating Right Spatial Telemetry & Vehicle Plate List HUD */}
      <motion.aside
        initial={{ x: 60, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="fixed top-36 right-5 bottom-24 z-30 w-[395px] max-w-[92vw] flex flex-col gap-3 pointer-events-none"
      >
        <div className="pointer-events-auto flex-1 flex flex-col overflow-hidden rounded-3xl bg-slate-950/75 backdrop-blur-2xl border border-white/10 p-5 shadow-[0_25px_70px_rgba(0,0,0,0.85)] space-y-3.5">
          {/* Header: Active City or Global Deliveries */}
          <div className="flex items-start justify-between gap-2 shrink-0">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-emerald-400">
                <MapPin className="w-3.5 h-3.5" />
                <span>
                  {activeCity
                    ? `Frota LM • ${activeCity.cidade} / ${activeCity.estado}`
                    : `Entrega e Status Frota LM (${panelSummary.totalCidades} Cidades)`}
                </span>
              </div>
              <h2 className="text-lg font-black text-white tracking-tight mt-0.5">
                {activeCity
                  ? `${activeCity.total} Veículos Mapeados`
                  : `${panelSummary.totalVeiculos} Veículos na Planilha`}
              </h2>
            </div>

            {selectedCityKey && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCityKey(null);
                  setAutoOrbit(true);
                }}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 transition cursor-pointer"
                title="Voltar para todas as cidades"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Delivery Completion Progress & Counters */}
          <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3 space-y-2 shrink-0">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-semibold">
                Progresso de Entrega Finalizada
              </span>
              <span className="font-mono font-black text-emerald-400">
                {panelSummary.totalEntregues} / {panelSummary.totalVeiculos} (
                {formatPercent(panelSummary.pctConcluido)})
              </span>
            </div>

            {/* Multi-segment progress bar */}
            <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden flex">
              {panelSummary.totalEntregues > 0 && (
                <div
                  style={{
                    width: `${(panelSummary.totalEntregues / Math.max(1, panelSummary.totalVeiculos)) * 100}%`,
                    backgroundColor: STATUS_CATEGORY_META.ENTREGUE.colorHex,
                  }}
                  title={`Entregues: ${panelSummary.totalEntregues}`}
                />
              )}
              {panelSummary.totalAgRetirada > 0 && (
                <div
                  style={{
                    width: `${(panelSummary.totalAgRetirada / Math.max(1, panelSummary.totalVeiculos)) * 100}%`,
                    backgroundColor: STATUS_CATEGORY_META.AG_RETIRADA.colorHex,
                  }}
                  title={`Ag. Retirada: ${panelSummary.totalAgRetirada}`}
                />
              )}
              {panelSummary.totalEmTransporte > 0 && (
                <div
                  style={{
                    width: `${(panelSummary.totalEmTransporte / Math.max(1, panelSummary.totalVeiculos)) * 100}%`,
                    backgroundColor: STATUS_CATEGORY_META.EM_TRANSPORTE.colorHex,
                  }}
                  title={`Em Transporte: ${panelSummary.totalEmTransporte}`}
                />
              )}
              {panelSummary.totalAcessorios > 0 && (
                <div
                  style={{
                    width: `${(panelSummary.totalAcessorios / Math.max(1, panelSummary.totalVeiculos)) * 100}%`,
                    backgroundColor: STATUS_CATEGORY_META.ACESSORIOS.colorHex,
                  }}
                  title={`Acessórios: ${panelSummary.totalAcessorios}`}
                />
              )}
              {panelSummary.totalTratativa > 0 && (
                <div
                  style={{
                    width: `${(panelSummary.totalTratativa / Math.max(1, panelSummary.totalVeiculos)) * 100}%`,
                    backgroundColor: STATUS_CATEGORY_META.TRATATIVA.colorHex,
                  }}
                  title={`Tratativa: ${panelSummary.totalTratativa}`}
                />
              )}
              {panelSummary.totalRetidos > 0 && (
                <div
                  style={{
                    width: `${(panelSummary.totalRetidos / Math.max(1, panelSummary.totalVeiculos)) * 100}%`,
                    backgroundColor: STATUS_CATEGORY_META.RETIDO.colorHex,
                  }}
                  title={`Retidos: ${panelSummary.totalRetidos}`}
                />
              )}
            </div>

            {/* Mini Breakdown Badges */}
            <div className="grid grid-cols-3 gap-1.5 pt-1 text-[10px]">
              <div className="px-2 py-1 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 flex items-center justify-between">
                <span>Entregues</span>
                <strong className="font-mono">{panelSummary.totalEntregues}</strong>
              </div>
              <div className="px-2 py-1 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 flex items-center justify-between">
                <span>Ag. Retirada</span>
                <strong className="font-mono">{panelSummary.totalAgRetirada}</strong>
              </div>
              <div className="px-2 py-1 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-300 flex items-center justify-between">
                <span>Transporte</span>
                <strong className="font-mono">{panelSummary.totalEmTransporte}</strong>
              </div>
              <div className="px-2 py-1 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 flex items-center justify-between">
                <span>Acessórios</span>
                <strong className="font-mono">{panelSummary.totalAcessorios}</strong>
              </div>
              <div className="px-2 py-1 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-300 flex items-center justify-between">
                <span>Tratativa</span>
                <strong className="font-mono">{panelSummary.totalTratativa}</strong>
              </div>
              <div className="px-2 py-1 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 flex items-center justify-between">
                <span>Retidos</span>
                <strong className="font-mono">{panelSummary.totalRetidos}</strong>
              </div>
            </div>
          </div>

          {/* Instant Plate / Chassi / Observation Filter inside Panel */}
          <div className="relative shrink-0">
            <Search className="w-3.5 h-3.5 text-cyan-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={plateSearch}
              onChange={(e) => setPlateSearch(e.target.value)}
              placeholder="Filtrar por placa, chassi, modelo, data..."
              className="w-full pl-8 pr-3 py-1.5 rounded-full bg-white/[0.04] border border-white/10 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
            />
          </div>

          {/* Scrollable List of Individual Vehicles (Placa, Modelo, Status, Data Ativação, Observação) */}
          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {panelRecords.map((veh) => (
              <div
                key={veh.id}
                className="rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 p-3 space-y-1.5 transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-white/15 font-mono font-black text-xs text-white tracking-wider">
                      {veh.placa}
                    </span>
                    <span className="text-xs font-bold text-slate-200 truncate max-w-[140px]">
                      {veh.modelo}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${veh.statusBadgeClass}`}
                  >
                    {veh.statusAtual}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="flex items-center gap-1 text-slate-300 font-medium">
                    <MapPin className="w-3 h-3 text-cyan-400" />
                    {veh.cidade} / {veh.estado}
                  </span>
                  {veh.dataAtivacao ? (
                    <span className="flex items-center gap-1 text-emerald-300 font-mono">
                      <Calendar className="w-3 h-3" />
                      Entregue: {veh.dataAtivacao}
                    </span>
                  ) : (
                    <span className="text-slate-500 font-mono">
                      Mês: {veh.mes || '-'}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
                  <span className="flex items-center gap-1">
                    <Hash className="w-2.5 h-2.5" />
                    Chassi: {veh.chassi}
                  </span>
                  <span>Cor: {veh.cor}</span>
                </div>

                {veh.observacao && (
                  <div className="text-[10px] text-amber-200/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2 py-1">
                    {veh.observacao}
                  </div>
                )}
              </div>
            ))}

            {panelRecords.length === 0 && (
              <div className="text-center py-8 text-xs text-slate-400">
                Nenhum veículo encontrado para este filtro.
              </div>
            )}
          </div>
        </div>
      </motion.aside>

      {/* Bottom Floating Draggable & Wheel-Scrollable Carousel of Cities */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[96%] max-w-[1540px] pointer-events-none">
        <div className="pointer-events-auto relative flex items-center gap-1.5 rounded-3xl bg-slate-950/75 backdrop-blur-2xl border border-white/10 shadow-2xl p-1.5">
          {/* Left Glide Arrow */}
          <button
            type="button"
            onClick={() => {
              carouselRef.current?.scrollBy({ left: -420, behavior: 'smooth' });
            }}
            className="shrink-0 w-9 h-12 rounded-2xl bg-white/5 hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-300 border border-white/10 flex items-center justify-center transition cursor-pointer"
            title="Deslizar cidades para a esquerda"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {/* Global Orbit Reset Pill */}
          <button
            type="button"
            onClick={() => {
              setSelectedCityKey(null);
              onSelectStateFilter('TODOS');
              setSelectedStatusFilter('TODOS');
              setAutoOrbit(true);
            }}
            className={`shrink-0 flex items-center gap-2 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition cursor-pointer ${
              !selectedCityKey &&
              selectedStateFilter === 'TODOS' &&
              selectedStatusFilter === 'TODOS'
                ? 'bg-gradient-to-r from-emerald-400 to-cyan-500 text-slate-950 shadow-lg shadow-emerald-500/25'
                : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Compass className={`w-4 h-4 ${autoOrbit ? 'animate-spin' : ''}`} />
            <span>Todas Cidades ({cityGroups.length})</span>
          </button>

          {/* Draggable & Wheel-Scrollable Cities Track */}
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
              {cityGroups.map((city) => {
                const isSelected = city.key === selectedCityKey;
                return (
                  <motion.button
                    key={city.key}
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    type="button"
                    onMouseEnter={() => {
                      if (!isDraggingRef.current) setHoveredCityKey(city.key);
                    }}
                    onMouseLeave={() => setHoveredCityKey(null)}
                    onClick={() => {
                      if (hasMovedDuringDragRef.current) return;
                      flyToCity(city);
                    }}
                    className={`shrink-0 flex items-center gap-2.5 px-3.5 py-2 rounded-2xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-500/20 border-emerald-400 text-white scale-105 shadow-lg shadow-emerald-500/20'
                        : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/10 text-slate-200'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: city.dominantColorHex,
                        boxShadow: `0 0 8px ${city.dominantColorHex}`,
                      }}
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-white whitespace-nowrap">
                          {city.cidade} / {city.estado}
                        </span>
                        <span className="text-[10px] font-mono font-black px-1.5 py-0.2 rounded-full bg-white/10 text-cyan-200">
                          {city.total} veíc.
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-slate-400">
                        <span className="text-emerald-300 font-semibold">
                          {city.entregues} entregues
                        </span>
                        {city.total - city.entregues > 0 && (
                          <>
                            <span>•</span>
                            <span className="text-amber-300">
                              {city.total - city.entregues} em processo
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </AnimatePresence>
          </div>

          {/* Right Glide Arrow */}
          <button
            type="button"
            onClick={() => {
              carouselRef.current?.scrollBy({ left: 420, behavior: 'smooth' });
            }}
            className="shrink-0 w-9 h-12 rounded-2xl bg-white/5 hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-300 border border-white/10 flex items-center justify-center transition cursor-pointer"
            title="Deslizar cidades para a direita"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
