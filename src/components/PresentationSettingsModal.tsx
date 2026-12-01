import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Settings,
  ArrowUp,
  ArrowDown,
  Clock,
  Film,
  Maximize2,
  RotateCcw,
  Play,
  Check,
  Globe,
  Truck,
  BarChart3,
  Layers,
  Calendar,
} from 'lucide-react';
import type { ActiveTab } from './GlobalHeader';

export interface PresentationSlideConfig {
  id: ActiveTab;
  enabled: boolean;
  customDurationSec?: number;
}

export interface PresentationConfig {
  defaultDurationSec: number;
  useCustomPerTabDuration: boolean;
  replayIntroVideoAtEnd: boolean;
  autoFullscreen: boolean;
  autoRefreshSheetOnCycle: boolean;
  slides: PresentationSlideConfig[];
}

export const DEFAULT_PRESENTATION_CONFIG: PresentationConfig = {
  defaultDurationSec: 20,
  useCustomPerTabDuration: false,
  replayIntroVideoAtEnd: true,
  autoFullscreen: true,
  autoRefreshSheetOnCycle: true,
  slides: [
    { id: 'map', enabled: true, customDurationSec: 20 },
    { id: 'deliveries', enabled: true, customDurationSec: 20 },
    { id: 'unidas', enabled: true, customDurationSec: 20 },
    { id: 'calendar', enabled: true, customDurationSec: 20 },
    { id: 'quotes', enabled: true, customDurationSec: 20 },
    { id: 'bases', enabled: true, customDurationSec: 20 },
  ],
};

export const SLIDE_META: Record<
  ActiveTab,
  { title: string; subtitle: string; icon: React.ReactNode; badgeColor: string }
> = {
  map: {
    title: 'TWO SQUARE',
    subtitle: 'Mapa Satélite 3D de Subestações & Cotações',
    icon: <Globe className="w-4 h-4 text-cyan-400" />,
    badgeColor: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
  },
  deliveries: {
    title: 'Entrega e Status Frota LM',
    subtitle: 'Mapa 3D de Entregas por Cidade & Status Coloridos',
    icon: <Truck className="w-4 h-4 text-emerald-400" />,
    badgeColor: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  },
  unidas: {
    title: 'Devolução Unidas',
    subtitle: 'Progresso de Devolução por Projeto, % Concluído & Saldo Pendente',
    icon: <RotateCcw className="w-4 h-4 text-cyan-300" />,
    badgeColor: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-200',
  },
  calendar: {
    title: 'Calendário 3D & Feriados',
    subtitle: 'Calendário Mensal 3D da Página3 + Feriados Nacionais',
    icon: <Calendar className="w-4 h-4 text-rose-400" />,
    badgeColor: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  },
  quotes: {
    title: 'Comparativo & Cotações',
    subtitle: 'KPIs Financeiros, Gráficos Recharts & Tabela Comparativa',
    icon: <BarChart3 className="w-4 h-4 text-purple-400" />,
    badgeColor: 'border-purple-500/30 bg-purple-500/10 text-purple-300',
  },
  bases: {
    title: 'Frota & Insights',
    subtitle: 'Insights Automáticos, Distribuição por Polo & Bases',
    icon: <Layers className="w-4 h-4 text-amber-400" />,
    badgeColor: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  },
};

interface PresentationSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: PresentationConfig;
  onChangeConfig: React.Dispatch<React.SetStateAction<PresentationConfig>>;
  onStartPresentation: () => void;
}

export const PresentationSettingsModal: React.FC<PresentationSettingsModalProps> = ({
  isOpen,
  onClose,
  config,
  onChangeConfig,
  onStartPresentation,
}) => {
  const enabledCount = config.slides.filter((s) => s.enabled).length;

  const toggleSlide = (id: ActiveTab) => {
    onChangeConfig((prev) => {
      const currentlyEnabled = prev.slides.filter((s) => s.enabled).length;
      const target = prev.slides.find((s) => s.id === id);
      // Prevent disabling the very last active page
      if (target?.enabled && currentlyEnabled <= 1) {
        return prev;
      }
      return {
        ...prev,
        slides: prev.slides.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)),
      };
    });
  };

  const moveSlide = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= config.slides.length) return;

    onChangeConfig((prev) => {
      const nextSlides = [...prev.slides];
      const temp = nextSlides[index];
      nextSlides[index] = nextSlides[targetIndex];
      nextSlides[targetIndex] = temp;
      return { ...prev, slides: nextSlides };
    });
  };

  const updateSlideDuration = (id: ActiveTab, sec: number) => {
    const clamped = Math.max(5, Math.min(600, Number.isFinite(sec) ? sec : 20));
    onChangeConfig((prev) => ({
      ...prev,
      slides: prev.slides.map((s) =>
        s.id === id ? { ...s, customDurationSec: clamped } : s
      ),
    }));
  };

  const setGlobalDuration = (sec: number) => {
    const clamped = Math.max(5, Math.min(600, Number.isFinite(sec) ? sec : 20));
    onChangeConfig((prev) => ({
      ...prev,
      defaultDurationSec: clamped,
      slides: prev.slides.map((s) => ({ ...s, customDurationSec: clamped })),
    }));
  };

  const totalCycleSeconds = config.slides
    .filter((s) => s.enabled)
    .reduce(
      (acc, s) =>
        acc +
        (config.useCustomPerTabDuration
          ? s.customDurationSec ?? config.defaultDurationSec
          : config.defaultDurationSec),
      0
    );

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-2xl select-none">
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 15 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="w-full max-w-2xl rounded-3xl bg-slate-900/95 border border-white/15 shadow-[0_30px_90px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col max-h-[90vh]"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-slate-950/60">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-purple-500 via-indigo-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-purple-500/25">
                  <Settings className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-base font-black text-white tracking-tight">
                    Configurações do Modo Apresentação
                  </h2>
                  <p className="text-xs text-slate-400">
                    Personalize quais telas aparecem, a ordem de exibição, o tempo e o vídeo de abertura
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {/* Section 1: Duration Settings */}
              <div className="rounded-2xl bg-slate-950/70 border border-white/10 p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-cyan-400" />
                    <span className="text-xs font-bold uppercase tracking-wider text-white">
                      Tempo de Exibição por Tela
                    </span>
                  </div>

                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.useCustomPerTabDuration}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          useCustomPerTabDuration: e.target.checked,
                        }))
                      }
                      className="rounded border-white/20 bg-slate-900 text-cyan-400 focus:ring-0"
                    />
                    <span>Definir tempo individual por tela</span>
                  </label>
                </div>

                {/* Preset Pills + Custom Seconds Input */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[10, 15, 20, 30, 45, 60].map((preset) => {
                      const active =
                        !config.useCustomPerTabDuration &&
                        config.defaultDurationSec === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setGlobalDuration(preset)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                            active
                              ? 'bg-cyan-400 text-slate-950 shadow-md shadow-cyan-400/25'
                              : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10'
                          }`}
                        >
                          {preset}s
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-xl border border-white/10">
                    <span className="text-xs text-slate-400">Tempo padrão:</span>
                    <input
                      type="number"
                      min={5}
                      max={600}
                      value={config.defaultDurationSec}
                      onChange={(e) => setGlobalDuration(Number(e.target.value))}
                      className="w-16 bg-slate-950 border border-white/15 rounded-lg px-2 py-1 text-xs font-mono font-bold text-cyan-300 text-center focus:outline-none focus:border-cyan-400"
                    />
                    <span className="text-xs text-slate-400">seg</span>
                  </div>
                </div>
              </div>

              {/* Section 2: Pages Selection & Order */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Páginas Ativas & Ordem do Roteiro ({enabledCount} de {config.slides.length} selecionadas)
                  </span>
                  <span className="text-xs text-cyan-300 font-mono">
                    Ciclo total: {totalCycleSeconds}s {config.replayIntroVideoAtEnd ? '+ Vídeo' : ''}
                  </span>
                </div>

                <div className="space-y-2">
                  {config.slides.map((slide, index) => {
                    const meta = SLIDE_META[slide.id];
                    return (
                      <motion.div
                        key={slide.id}
                        layout
                        className={`flex items-center justify-between gap-3 p-3.5 rounded-2xl border transition ${
                          slide.enabled
                            ? 'bg-slate-950/90 border-white/15 shadow-lg'
                            : 'bg-slate-950/35 border-white/5 opacity-55'
                        }`}
                      >
                        {/* Left: Checkbox + Order Badge + Title */}
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => toggleSlide(slide.id)}
                            className={`w-6 h-6 rounded-lg flex items-center justify-center border transition cursor-pointer shrink-0 ${
                              slide.enabled
                                ? 'bg-emerald-400 border-emerald-300 text-slate-950'
                                : 'bg-slate-900 border-white/20 text-transparent'
                            }`}
                            title={slide.enabled ? 'Desativar página' : 'Ativar página'}
                          >
                            <Check className="w-4 h-4 stroke-[3]" />
                          </button>

                          <span className="w-6 h-6 rounded-full bg-white/5 border border-white/10 text-[11px] font-mono font-bold text-slate-300 flex items-center justify-center shrink-0">
                            {index + 1}º
                          </span>

                          <div className="p-2 rounded-xl bg-white/5 border border-white/10 shrink-0">
                            {meta.icon}
                          </div>

                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-bold text-white truncate">
                              {meta.title}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {meta.subtitle}
                            </div>
                          </div>
                        </div>

                        {/* Right: Individual Duration (if enabled) + Reorder Up/Down Buttons */}
                        <div className="flex items-center gap-2 shrink-0">
                          {config.useCustomPerTabDuration && slide.enabled && (
                            <div className="flex items-center gap-1 bg-slate-900 px-2 py-1 rounded-xl border border-white/10">
                              <input
                                type="number"
                                min={5}
                                max={600}
                                value={slide.customDurationSec ?? config.defaultDurationSec}
                                onChange={(e) =>
                                  updateSlideDuration(slide.id, Number(e.target.value))
                                }
                                className="w-12 bg-slate-950 border border-white/10 rounded px-1.5 py-0.5 text-xs font-mono font-bold text-cyan-300 text-center focus:outline-none"
                              />
                              <span className="text-[10px] text-slate-400">s</span>
                            </div>
                          )}

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={index === 0}
                              onClick={() => moveSlide(index, 'up')}
                              className="p-1.5 rounded-xl bg-white/5 hover:bg-white/15 disabled:opacity-25 text-slate-200 border border-white/10 transition cursor-pointer disabled:cursor-not-allowed"
                              title="Subir na ordem"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={index === config.slides.length - 1}
                              onClick={() => moveSlide(index, 'down')}
                              className="p-1.5 rounded-xl bg-white/5 hover:bg-white/15 disabled:opacity-25 text-slate-200 border border-white/10 transition cursor-pointer disabled:cursor-not-allowed"
                              title="Descer na ordem"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>

              {/* Section 3: Extra Presentation Behaviors */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Toggle Intro Video Loop */}
                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig((prev) => ({
                      ...prev,
                      replayIntroVideoAtEnd: !prev.replayIntroVideoAtEnd,
                    }))
                  }
                  className={`flex flex-col justify-between p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                    config.replayIntroVideoAtEnd
                      ? 'bg-cyan-500/15 border-cyan-400/50 text-white'
                      : 'bg-slate-950/60 border-white/10 text-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-2">
                    <Film className="w-4 h-4 text-cyan-400" />
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        config.replayIntroVideoAtEnd
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-white/10 text-slate-400'
                      }`}
                    >
                      {config.replayIntroVideoAtEnd ? 'ATIVO' : 'DESATIVADO'}
                    </span>
                  </div>
                  <div className="text-xs font-bold">Reproduzir Vídeo no Ciclo</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    Toca o vídeo inicial sempre que passar por todas as páginas
                  </div>
                </button>

                {/* Toggle Fullscreen */}
                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig((prev) => ({
                      ...prev,
                      autoFullscreen: !prev.autoFullscreen,
                    }))
                  }
                  className={`flex flex-col justify-between p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                    config.autoFullscreen
                      ? 'bg-purple-500/15 border-purple-400/50 text-white'
                      : 'bg-slate-950/60 border-white/10 text-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-2">
                    <Maximize2 className="w-4 h-4 text-purple-400" />
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        config.autoFullscreen
                          ? 'bg-purple-400 text-slate-950'
                          : 'bg-white/10 text-slate-400'
                      }`}
                    >
                      {config.autoFullscreen ? 'ATIVO' : 'DESATIVADO'}
                    </span>
                  </div>
                  <div className="text-xs font-bold">Tela Cheia Automática</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    Expande o navegador em modo Fullscreen ao iniciar
                  </div>
                </button>

                {/* Toggle Auto Sheet Refresh on Cycle */}
                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig((prev) => ({
                      ...prev,
                      autoRefreshSheetOnCycle: !prev.autoRefreshSheetOnCycle,
                    }))
                  }
                  className={`flex flex-col justify-between p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                    config.autoRefreshSheetOnCycle
                      ? 'bg-emerald-500/15 border-emerald-400/50 text-white'
                      : 'bg-slate-950/60 border-white/10 text-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-2">
                    <RotateCcw className="w-4 h-4 text-emerald-400" />
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        config.autoRefreshSheetOnCycle
                          ? 'bg-emerald-400 text-slate-950'
                          : 'bg-white/10 text-slate-400'
                      }`}
                    >
                      {config.autoRefreshSheetOnCycle ? 'ATIVO' : 'DESATIVADO'}
                    </span>
                  </div>
                  <div className="text-xs font-bold">Sincronizar Planilha no Ciclo</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    Atualiza os dados do Google Sheets ao reiniciar cada ciclo
                  </div>
                </button>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-white/10 bg-slate-950/80 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => onChangeConfig(DEFAULT_PRESENTATION_CONFIG)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restaurar Padrão (20s)</span>
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/15 text-white transition cursor-pointer"
                >
                  Salvar e Fechar
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartPresentation();
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-xs font-black bg-gradient-to-r from-emerald-400 via-cyan-400 to-blue-500 hover:brightness-110 text-slate-950 shadow-lg shadow-cyan-500/25 transition cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-slate-950" />
                  <span>Iniciar Apresentação Agora</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
