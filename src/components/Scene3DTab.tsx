import React, { useMemo, useState, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Text, RoundedBox, Grid } from '@react-three/drei';
import { motion } from 'framer-motion';
import { Sparkles, AlertTriangle } from 'lucide-react';
import type { FleetRecord, FleetSummaryTotals } from '../types/fleet';
import { PROVIDER_LABELS } from '../services/dataLoader';
import { formatBRL, formatBRLCompact, formatNumber } from '../utils/formatters';

interface Scene3DTabProps {
  records: FleetRecord[];
  summary: FleetSummaryTotals;
}

type MetricMode = 'custo' | 'carros';
type DimensionMode = 'estado' | 'fornecedor';

interface Bar3DItem {
  id: string;
  label: string;
  sublabel: string;
  value: number;
  formattedValue: string;
  color: string;
  details: string;
  extraMeta?: {
    carros?: number;
    qtd4x4?: number;
    qtdPolo?: number;
  };
}

function checkWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

interface InteractiveColumnProps {
  item: Bar3DItem;
  index: number;
  total: number;
  maxHeightValue: number;
  isSelected: boolean;
  onSelect: (item: Bar3DItem) => void;
}

const InteractiveColumn: React.FC<InteractiveColumnProps> = ({
  item,
  index,
  total,
  maxHeightValue,
  isSelected,
  onSelect,
}) => {
  const [hovered, setHovered] = useState(false);

  const spacing = 2.5;
  const startX = -((total - 1) * spacing) / 2;
  const xPos = startX + index * spacing;

  const normalizedHeight =
    maxHeightValue > 0 ? Math.max(0.45, (item.value / maxHeightValue) * 6.8) : 0.45;
  const yPos = normalizedHeight / 2;

  return (
    <group position={[xPos, 0, 0]}>
      {/* Glowing Pedestal Ring */}
      <mesh position={[0, 0.04, 0]}>
        <cylinderGeometry args={[0.95, 1.05, 0.08, 36]} />
        <meshStandardMaterial
          color={hovered || isSelected ? item.color : '#0f172a'}
          emissive={hovered || isSelected ? item.color : '#000000'}
          emissiveIntensity={hovered || isSelected ? 0.6 : 0.1}
          metalness={0.7}
          roughness={0.2}
        />
      </mesh>

      {/* 3D Interactive Monolith */}
      <RoundedBox
        args={[1.25, normalizedHeight, 1.25]}
        radius={0.16}
        smoothness={4}
        position={[0, yPos + 0.08, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(item);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          onSelect(item);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
      >
        <meshStandardMaterial
          color={item.color}
          emissive={item.color}
          emissiveIntensity={hovered ? 0.55 : isSelected ? 0.35 : 0.14}
          metalness={0.4}
          roughness={0.2}
        />
      </RoundedBox>

      {/* Floating Value Label */}
      <Text
        position={[0, normalizedHeight + 0.7, 0]}
        fontSize={0.36}
        color="#ffffff"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.03}
        outlineColor="#030712"
      >
        {item.formattedValue}
      </Text>

      {/* Base Label */}
      <Text
        position={[0, -0.35, 0.95]}
        fontSize={0.34}
        color={hovered || isSelected ? '#38bdf8' : '#cbd5e1'}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.02}
        outlineColor="#030712"
      >
        {item.label}
      </Text>
    </group>
  );
};

export const Scene3DTab: React.FC<Scene3DTabProps> = ({ records, summary }) => {
  const [metric, setMetric] = useState<MetricMode>('custo');
  const [dimension, setDimension] = useState<DimensionMode>('fornecedor');
  const [selectedItem, setSelectedItem] = useState<Bar3DItem | null>(null);
  const [webGLSupported, setWebGLSupported] = useState<boolean>(true);

  useEffect(() => {
    setWebGLSupported(checkWebGLAvailable());
  }, []);

  const items: Bar3DItem[] = useMemo(() => {
    if (dimension === 'fornecedor') {
      const providers = [
        {
          id: 'LM_12M',
          label: 'LM 12m',
          fullLabel: PROVIDER_LABELS.LM_12M,
          custo: summary.mensalLM,
          color: '#10b981',
          prazo: 'Contrato 12 Meses',
        },
        {
          id: 'UNIDAS_6M',
          label: 'Unidas 6m',
          fullLabel: PROVIDER_LABELS.UNIDAS_6M,
          custo: summary.mensalUnidas,
          color: '#06b6d4',
          prazo: 'Contrato 6 Meses',
        },
        {
          id: 'MOVIDA_6M',
          label: 'Movida 6m',
          fullLabel: PROVIDER_LABELS.MOVIDA_6M,
          custo: summary.mensalMovida,
          color: '#8b5cf6',
          prazo: 'Contrato 6 Meses',
        },
        {
          id: 'LOCALIZA_6M',
          label: 'Localiza 6m',
          fullLabel: PROVIDER_LABELS.LOCALIZA_6M,
          custo: summary.mensalLocaliza,
          color: '#f59e0b',
          prazo: 'Contrato 6 Meses',
        },
      ];

      return providers.map((p) => {
        const value = metric === 'custo' ? p.custo : summary.totalCarros;
        return {
          id: p.id,
          label: p.label,
          sublabel: p.prazo,
          value,
          formattedValue:
            metric === 'custo' ? formatBRLCompact(p.custo) : `${summary.totalCarros} carros`,
          color: p.color,
          details: `Mensal: ${formatBRL(p.custo)} • 6m: ${formatBRL(p.custo * 6)} • 12m: ${formatBRL(
            p.custo * 12
          )}`,
          extraMeta: {
            carros: summary.totalCarros,
            qtd4x4: summary.total4x4,
            qtdPolo: summary.totalPolo,
          },
        };
      });
    }

    const stateMap = new Map<
      string,
      {
        uf: string;
        carros: number;
        qtd4x4: number;
        qtdPolo: number;
        custoMelhor: number;
        custoUnidas: number;
      }
    >();

    const palette = ['#06b6d4', '#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899'];

    for (const r of records) {
      const existing = stateMap.get(r.ESTADO) ?? {
        uf: r.ESTADO,
        carros: 0,
        qtd4x4: 0,
        qtdPolo: 0,
        custoMelhor: 0,
        custoUnidas: 0,
      };
      existing.carros += r.QTD;
      if (r.MODELO === '4x4') existing.qtd4x4 += r.QTD;
      if (r.MODELO === 'POLO') existing.qtdPolo += r.QTD;
      existing.custoMelhor += r.totalMensalMelhor;
      existing.custoUnidas += r.totalMensalUnidas;
      stateMap.set(r.ESTADO, existing);
    }

    return Array.from(stateMap.values())
      .sort((a, b) => (metric === 'custo' ? b.custoMelhor - a.custoMelhor : b.carros - a.carros))
      .map((s, idx) => {
        const val = metric === 'custo' ? s.custoMelhor : s.carros;
        return {
          id: s.uf,
          label: s.uf,
          sublabel: `${s.carros} veículos (${s.qtd4x4} 4x4 • ${s.qtdPolo} POLO)`,
          value: val,
          formattedValue: metric === 'custo' ? formatBRLCompact(s.custoMelhor) : `${s.carros} carros`,
          color: palette[idx % palette.length],
          details: `Melhor Mensal: ${formatBRL(s.custoMelhor)} • Unidas 6m: ${formatBRL(
            s.custoUnidas
          )}`,
          extraMeta: {
            carros: s.carros,
            qtd4x4: s.qtd4x4,
            qtdPolo: s.qtdPolo,
          },
        };
      });
  }, [dimension, metric, records, summary]);

  const maxVal = useMemo(() => Math.max(...items.map((i) => i.value), 1), [items]);
  const activeItem = selectedItem ?? items[0] ?? null;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#030712] select-none">
      {/* Full-Screen 3D WebGL Canvas */}
      <div className="absolute inset-0 w-full h-full">
        {webGLSupported ? (
          <Canvas camera={{ position: [0, 4.8, 12], fov: 44 }}>
            <color attach="background" args={['#030712']} />
            <fog attach="fog" args={['#030712', 14, 30]} />
            <ambientLight intensity={0.85} />
            <directionalLight position={[10, 16, 12]} intensity={1.6} />
            <pointLight position={[-10, 8, -8]} intensity={0.9} color="#38bdf8" />

            <group position={[0, -2.2, 0]}>
              <Grid
                args={[30, 30]}
                cellSize={1}
                cellThickness={0.6}
                cellColor="#1e293b"
                sectionSize={4}
                sectionThickness={1.2}
                sectionColor="#0ea5e9"
                fadeDistance={24}
                fadeStrength={1}
              />

              {items.map((item, idx) => (
                <InteractiveColumn
                  key={item.id}
                  item={item}
                  index={idx}
                  total={items.length}
                  maxHeightValue={maxVal}
                  isSelected={activeItem?.id === item.id}
                  onSelect={setSelectedItem}
                />
              ))}
            </group>

            <OrbitControls
              enablePan={true}
              enableZoom={true}
              enableRotate={true}
              autoRotate={true}
              autoRotateSpeed={0.55}
              minPolarAngle={Math.PI / 6}
              maxPolarAngle={Math.PI / 2.1}
            />
          </Canvas>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-8">
            <div className="flex items-center gap-2 text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-full px-4 py-2 text-xs mb-8">
              <AlertTriangle className="w-4 h-4" />
              <span>Modo 3D CSS Ativo (WebGL indisponível)</span>
            </div>
            <div className="flex items-end justify-center gap-6 h-80 w-full max-w-3xl px-8 border-b border-white/10">
              {items.map((item) => {
                const heightPct = Math.max(15, Math.round((item.value / maxVal) * 100));
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setSelectedItem(item)}
                    onClick={() => setSelectedItem(item)}
                    className="flex-1 flex flex-col items-center gap-2 h-full justify-end cursor-pointer"
                  >
                    <span className="text-xs font-mono font-bold text-white">
                      {item.formattedValue}
                    </span>
                    <div
                      style={{ height: `${heightPct}%`, backgroundColor: item.color }}
                      className="w-full max-w-[70px] rounded-t-2xl shadow-2xl transition-all hover:brightness-125"
                    />
                    <span className="text-xs font-bold text-slate-300 pt-1">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Floating Bottom-Left Mode Switcher Pills */}
      <div className="fixed bottom-6 left-6 z-30 flex flex-wrap items-center gap-2">
        <div className="flex items-center bg-slate-950/70 backdrop-blur-2xl p-1 rounded-full border border-white/10 shadow-2xl">
          <button
            type="button"
            onClick={() => {
              setDimension('fornecedor');
              setSelectedItem(null);
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
              dimension === 'fornecedor'
                ? 'bg-cyan-400 text-slate-950 shadow-md shadow-cyan-400/30'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            4 Locadoras
          </button>
          <button
            type="button"
            onClick={() => {
              setDimension('estado');
              setSelectedItem(null);
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
              dimension === 'estado'
                ? 'bg-cyan-400 text-slate-950 shadow-md shadow-cyan-400/30'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Estados (UF)
          </button>
        </div>

        <div className="flex items-center bg-slate-950/70 backdrop-blur-2xl p-1 rounded-full border border-white/10 shadow-2xl">
          <button
            type="button"
            onClick={() => {
              setMetric('custo');
              setSelectedItem(null);
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
              metric === 'custo'
                ? 'bg-emerald-400 text-slate-950 shadow-md shadow-emerald-400/30'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Custo Mensal (R$)
          </button>
          <button
            type="button"
            onClick={() => {
              setMetric('carros');
              setSelectedItem(null);
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
              metric === 'carros'
                ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-400/30'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Volume de Carros
          </button>
        </div>
      </div>

      {/* Floating Right Spatial Telemetry Card */}
      {activeItem && (
        <motion.div
          key={activeItem.id}
          initial={{ x: 40, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          className="fixed bottom-6 right-6 z-30 w-[360px] max-w-[90vw] rounded-3xl bg-slate-950/70 backdrop-blur-2xl border border-white/10 p-5 shadow-[0_25px_70px_rgba(0,0,0,0.85)] space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-cyan-400 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              Monolito 3D em Foco
            </span>
            <span
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: activeItem.color, boxShadow: `0 0 12px ${activeItem.color}` }}
            />
          </div>

          <div>
            <h3 className="text-xl font-black text-white">{activeItem.label}</h3>
            <p className="text-xs text-slate-400">{activeItem.sublabel}</p>
          </div>

          <div className="text-2xl font-black text-emerald-300 tabular-nums">
            {metric === 'custo'
              ? formatBRL(activeItem.value)
              : `${formatNumber(activeItem.value)} veículos`}
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">{activeItem.details}</p>
        </motion.div>
      )}
    </div>
  );
};
