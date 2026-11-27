import React, { useMemo, useState, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Text, RoundedBox, Grid } from '@react-three/drei';
import { Box, DollarSign, Car, Layers, Sparkles, AlertTriangle } from 'lucide-react';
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
    custoMelhor?: number;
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

  const spacing = 2.4;
  const startX = -((total - 1) * spacing) / 2;
  const xPos = startX + index * spacing;

  const normalizedHeight = maxHeightValue > 0 ? Math.max(0.4, (item.value / maxHeightValue) * 6.5) : 0.4;
  const yPos = normalizedHeight / 2;

  return (
    <group position={[xPos, 0, 0]}>
      {/* Base Platform */}
      <mesh position={[0, 0.04, 0]}>
        <cylinderGeometry args={[0.85, 0.95, 0.08, 32]} />
        <meshStandardMaterial
          color={hovered || isSelected ? '#38bdf8' : '#1e293b'}
          metalness={0.5}
          roughness={0.3}
        />
      </mesh>

      {/* 3D Interactive Bar */}
      <RoundedBox
        args={[1.2, normalizedHeight, 1.2]}
        radius={0.12}
        smoothness={4}
        position={[0, yPos + 0.08, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(item);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
      >
        <meshStandardMaterial
          color={item.color}
          emissive={hovered || isSelected ? item.color : '#000000'}
          emissiveIntensity={hovered ? 0.45 : isSelected ? 0.3 : 0.08}
          metalness={0.35}
          roughness={0.25}
        />
      </RoundedBox>

      {/* Floating Value Label above column */}
      <Text
        position={[0, normalizedHeight + 0.65, 0]}
        fontSize={0.34}
        color={hovered || isSelected ? '#ffffff' : '#e2e8f0'}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.03}
        outlineColor="#020617"
      >
        {item.formattedValue}
      </Text>

      {/* Bottom X-Axis Label */}
      <Text
        position={[0, -0.35, 0.85]}
        fontSize={0.32}
        color={hovered || isSelected ? '#38bdf8' : '#94a3b8'}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.02}
        outlineColor="#020617"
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

      // Count how many vehicles have this provider as their best option (or total cars covered)
      return providers.map((p) => {
        const bestForCount = records
          .filter((r) => r.melhorLocadoraKey === p.id || r.melhor6mLocadoraKey === p.id)
          .reduce((acc, r) => acc + r.QTD, 0);

        const value = metric === 'custo' ? p.custo : summary.totalCarros;
        return {
          id: p.id,
          label: p.label,
          sublabel: p.prazo,
          value,
          formattedValue:
            metric === 'custo' ? formatBRLCompact(p.custo) : `${summary.totalCarros} carros`,
          color: p.color,
          details: `${p.fullLabel} • Mensal: ${formatBRL(p.custo)} • Acumulado 6m: ${formatBRL(
            p.custo * 6
          )} • Acumulado 12m: ${formatBRL(p.custo * 12)}`,
          extraMeta: {
            carros: summary.totalCarros,
            qtd4x4: summary.total4x4,
            qtdPolo: summary.totalPolo,
            custoMelhor: bestForCount,
          },
        };
      });
    }

    // Group by Estado (UF)
    const stateMap = new Map<
      string,
      {
        uf: string;
        carros: number;
        qtd4x4: number;
        qtdPolo: number;
        custoMelhor: number;
        custoLM: number;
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
        custoLM: 0,
        custoUnidas: 0,
      };
      existing.carros += r.QTD;
      if (r.MODELO === '4x4') existing.qtd4x4 += r.QTD;
      if (r.MODELO === 'POLO') existing.qtdPolo += r.QTD;
      existing.custoMelhor += r.totalMensalMelhor;
      existing.custoLM += r.totalMensalLM;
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
          sublabel: `${s.carros} carros (${s.qtd4x4} 4x4 / ${s.qtdPolo} POLO)`,
          value: val,
          formattedValue: metric === 'custo' ? formatBRLCompact(s.custoMelhor) : `${s.carros} un.`,
          color: palette[idx % palette.length],
          details: `Estado ${s.uf} • Melhor Custo Mensal: ${formatBRL(
            s.custoMelhor
          )} • Unidas 6m: ${formatBRL(s.custoUnidas)}`,
          extraMeta: {
            carros: s.carros,
            qtd4x4: s.qtd4x4,
            qtdPolo: s.qtdPolo,
            custoMelhor: s.custoMelhor,
          },
        };
      });
  }, [dimension, metric, records, summary]);

  const maxVal = useMemo(() => Math.max(...items.map((i) => i.value), 1), [items]);
  const activeItem = selectedItem ?? items[0] ?? null;

  return (
    <div className="space-y-4">
      {/* Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-300">
            <Box className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-white">
              Cena 3D Interativa • Custo Mensal & Frota por Estado ou Fornecedor
            </h2>
            <p className="text-xs text-slate-400">
              Passe o mouse ou clique nas colunas 3D para inspecionar métricas detalhadas
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Dimension Switcher */}
          <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setDimension('fornecedor');
                setSelectedItem(null);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                dimension === 'fornecedor'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Por Fornecedor (4 Locadoras)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDimension('estado');
                setSelectedItem(null);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                dimension === 'estado'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Por Estado (UF)</span>
            </button>
          </div>

          {/* Metric Switcher */}
          <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setMetric('custo');
                setSelectedItem(null);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                metric === 'custo'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <DollarSign className="w-3.5 h-3.5" />
              <span>Custo Mensal (R$)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMetric('carros');
                setSelectedItem(null);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                metric === 'carros'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Car className="w-3.5 h-3.5" />
              <span>Qtd. de Carros</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main 3D Canvas + Side Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 rounded-2xl overflow-hidden border border-slate-800 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 shadow-2xl min-h-[500px] relative">
          {webGLSupported ? (
            <Canvas camera={{ position: [0, 5.2, 11.5], fov: 45 }}>
              <color attach="background" args={['#020617']} />
              <fog attach="fog" args={['#020617', 14, 28]} />
              <ambientLight intensity={0.7} />
              <directionalLight position={[8, 14, 10]} intensity={1.4} />
              <pointLight position={[-8, 6, -6]} intensity={0.7} color="#38bdf8" />

              <group position={[0, -2.2, 0]}>
                <Grid
                  args={[24, 24]}
                  cellSize={1}
                  cellThickness={0.6}
                  cellColor="#1e293b"
                  sectionSize={4}
                  sectionThickness={1}
                  sectionColor="#334155"
                  fadeDistance={22}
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
                minPolarAngle={Math.PI / 6}
                maxPolarAngle={Math.PI / 2.15}
              />
            </Canvas>
          ) : (
            /* WebGL Unavailable Fallback */
            <div className="p-6 h-full flex flex-col justify-between space-y-6">
              <div className="flex items-center gap-2 text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-2.5 text-xs">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  WebGL não disponível neste dispositivo. Exibindo visualização 3D isométrica em CSS de alta precisão.
                </span>
              </div>

              <div className="flex items-end justify-around gap-4 h-80 pt-10 px-6 border-b border-slate-800">
                {items.map((item) => {
                  const heightPct = Math.max(12, Math.round((item.value / maxVal) * 100));
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="flex-1 flex flex-col items-center gap-2 group cursor-pointer h-full justify-end"
                    >
                      <span className="text-xs font-mono font-bold text-slate-200">
                        {item.formattedValue}
                      </span>
                      <div
                        style={{
                          height: `${heightPct}%`,
                          backgroundColor: item.color,
                        }}
                        className="w-full max-w-[68px] rounded-t-xl shadow-lg transition-all group-hover:brightness-125"
                      />
                      <span className="text-xs font-bold text-slate-300 pt-1">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Side Details Panel for Clicked/Hovered 3D Column */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          {activeItem && (
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <span className="text-[11px] uppercase tracking-wider font-semibold text-cyan-400">
                    Coluna 3D Selecionada
                  </span>
                  <h3 className="text-lg font-extrabold text-white">{activeItem.label}</h3>
                  <p className="text-xs text-slate-400">{activeItem.sublabel}</p>
                </div>
                <span
                  className="w-4 h-10 rounded-full"
                  style={{ backgroundColor: activeItem.color }}
                />
              </div>

              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5">
                <span className="text-xs text-slate-400 block">
                  {metric === 'custo' ? 'Custo Mensal Total' : 'Quantidade de Veículos'}
                </span>
                <span className="text-2xl font-extrabold text-emerald-400 tabular-nums">
                  {metric === 'custo' ? formatBRL(activeItem.value) : `${formatNumber(activeItem.value)} veículos`}
                </span>
                <p className="text-xs text-slate-400 mt-1">{activeItem.details}</p>
              </div>

              {activeItem.extraMeta && (
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-2.5">
                    <span className="text-[11px] text-slate-400 block">Total Carros</span>
                    <span className="text-base font-bold text-white tabular-nums">
                      {activeItem.extraMeta.carros}
                    </span>
                  </div>
                  <div className="bg-amber-950/20 border border-amber-500/30 rounded-xl p-2.5">
                    <span className="text-[11px] text-amber-300 block">4x4</span>
                    <span className="text-base font-bold text-amber-300 tabular-nums">
                      {activeItem.extraMeta.qtd4x4}
                    </span>
                  </div>
                  <div className="bg-cyan-950/20 border border-cyan-500/30 rounded-xl p-2.5">
                    <span className="text-[11px] text-cyan-300 block">POLO</span>
                    <span className="text-base font-bold text-cyan-300 tabular-nums">
                      {activeItem.extraMeta.qtdPolo}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Quick Interactive List of All Columns */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-2 flex-1">
            <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Ranking das Colunas 3D
            </h4>
            <div className="space-y-1.5">
              {items.map((item) => {
                const isSelected = activeItem?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedItem(item)}
                    className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-xs transition cursor-pointer ${
                      isSelected
                        ? 'bg-cyan-500/15 border-cyan-500/40 text-white'
                        : 'bg-slate-950/60 border-slate-800/80 text-slate-300 hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="font-bold">{item.label}</span>
                    </div>
                    <span className="font-mono font-bold text-cyan-300">
                      {metric === 'custo' ? formatBRL(item.value) : `${item.value} carros`}
                    </span>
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
