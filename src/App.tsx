import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  RefreshCw,
  Upload,
} from 'lucide-react';
import {
  calculateFleetSummary,
  fetchFleetDataFromSheet,
  parseUploadedFileToFleet,
} from './services/dataLoader';
import {
  calculateDeliverySummary,
  fetchDeliveryDataFromSheet,
} from './services/deliveryLoader';
import {
  calculateCalendarSummary,
  fetchCalendarDataFromSheet,
} from './services/calendarLoader';
import {
  calculateUnidasSummary,
  fetchUnidasDataFromSheet,
} from './services/unidasLoader';
import type { FilterState, FleetRecord } from './types/fleet';
import type { DeliveryRecord } from './types/delivery';
import type { CalendarMonthGroup } from './types/calendar';
import type { UnidasVehicleRecord } from './types/unidas';
import { GlobalHeader, type ActiveTab } from './components/GlobalHeader';
import { IntroVideoSplash } from './components/IntroVideoSplash';
import {
  PresentationSettingsModal,
  DEFAULT_PRESENTATION_CONFIG,
  type PresentationConfig,
} from './components/PresentationSettingsModal';
import { Map3DTab } from './components/Map3DTab';
import { DeliveryMapTab } from './components/DeliveryMapTab';
import { MapTitle3DOverlay } from './components/MapTitle3DOverlay';
import { Calendar3DTab } from './components/Calendar3DTab';
import { UnidasReturnTab } from './components/UnidasReturnTab';
import { QuotesComparisonTab } from './components/QuotesComparisonTab';
import { FleetByBaseTab } from './components/FleetByBaseTab';

const INITIAL_FILTERS: FilterState = {
  estado: 'TODOS',
  poloEndereco: 'TODOS',
  modelo: 'TODOS',
  base: 'TODOS',
  busca: '',
};

const INTRO_SEEN_KEY = 'two_square_intro_seen_session';
const PRESENTATION_CONFIG_STORAGE_KEY = 'two_square_presentation_config_v3';

function loadSavedPresentationConfig(): PresentationConfig {
  try {
    const raw = localStorage.getItem(PRESENTATION_CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_PRESENTATION_CONFIG;
    const parsed = JSON.parse(raw) as Partial<PresentationConfig>;
    if (!parsed || !Array.isArray(parsed.slides) || parsed.slides.length === 0) {
      return DEFAULT_PRESENTATION_CONFIG;
    }
    return {
      ...DEFAULT_PRESENTATION_CONFIG,
      ...parsed,
      slides: parsed.slides,
    };
  } catch {
    return DEFAULT_PRESENTATION_CONFIG;
  }
}

export function App() {
  const [showIntro, setShowIntro] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(INTRO_SEEN_KEY) !== 'true';
    } catch {
      return true;
    }
  });
  const [presentationConfig, setPresentationConfig] = useState<PresentationConfig>(() =>
    loadSavedPresentationConfig()
  );
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isPresentationMode, setIsPresentationMode] = useState<boolean>(false);
  const [presentationRemainingSec, setPresentationRemainingSec] = useState<number>(20);
  const [records, setRecords] = useState<FleetRecord[]>([]);
  const [deliveryRecords, setDeliveryRecords] = useState<DeliveryRecord[]>([]);
  const [unidasRecords, setUnidasRecords] = useState<UnidasVehicleRecord[]>([]);
  const [calendarMonths, setCalendarMonths] = useState<CalendarMonthGroup[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [dataSourceLabel, setDataSourceLabel] = useState<string>('Google Sheets Ao Vivo');
  const [activeTab, setActiveTab] = useState<ActiveTab>('map');
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);

  const manualFileRef = useRef<HTMLInputElement | null>(null);

  const loadFromGoogleSheet = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [fleetData, deliveriesData, unidasData, calendarData] = await Promise.all([
        fetchFleetDataFromSheet(),
        fetchDeliveryDataFromSheet().catch(() => [] as DeliveryRecord[]),
        fetchUnidasDataFromSheet().catch(() => [] as UnidasVehicleRecord[]),
        fetchCalendarDataFromSheet().catch(() => [] as CalendarMonthGroup[]),
      ]);
      setRecords(fleetData);
      setDeliveryRecords(deliveriesData);
      setUnidasRecords(unidasData);
      setCalendarMonths(calendarData);
      setLastUpdated(new Date());
      setDataSourceLabel('Google Sheets Ao Vivo');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Erro desconhecido ao buscar dados da planilha Google Sheets.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFromGoogleSheet();
  }, [loadFromGoogleSheet]);

  const handleManualFileUpload = async (file: File) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const uploadedRecords = await parseUploadedFileToFleet(file);
      setRecords(uploadedRecords);
      setLastUpdated(new Date());
      setDataSourceLabel(`Arquivo: ${file.name}`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Falha ao processar o arquivo enviado.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const estados = useMemo(() => {
    if (activeTab === 'deliveries') {
      return Array.from(new Set(deliveryRecords.map((r) => r.estado))).sort();
    }
    return Array.from(new Set(records.map((r) => r.ESTADO))).sort();
  }, [records, deliveryRecords, activeTab]);

  const polos = useMemo(() => {
    const sub =
      filters.estado === 'TODOS'
        ? records
        : records.filter((r) => r.ESTADO === filters.estado);
    return Array.from(new Set(sub.map((r) => r.POLO_ENDERECO))).sort();
  }, [records, filters.estado]);

  const bases = useMemo(() => {
    let sub = records;
    if (filters.estado !== 'TODOS') {
      sub = sub.filter((r) => r.ESTADO === filters.estado);
    }
    if (filters.poloEndereco !== 'TODOS') {
      sub = sub.filter((r) => r.POLO_ENDERECO === filters.poloEndereco);
    }
    return Array.from(new Set(sub.map((r) => r.BASE))).sort();
  }, [records, filters.estado, filters.poloEndereco]);

  const filteredRecords = useMemo(() => {
    const q = filters.busca.trim().toLowerCase();

    return records.filter((r) => {
      if (filters.estado !== 'TODOS' && r.ESTADO !== filters.estado) return false;
      if (filters.poloEndereco !== 'TODOS' && r.POLO_ENDERECO !== filters.poloEndereco)
        return false;
      if (filters.modelo !== 'TODOS' && r.MODELO !== filters.modelo) return false;
      if (filters.base !== 'TODOS' && r.BASE !== filters.base) return false;

      if (q) {
        const hay = `${r.PROJETO} ${r.BASE} ${r.CIDADE} ${r.POLO_ENDERECO} ${r.ESTADO} ${r.MODELO}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, filters]);

  const summary = useMemo(
    () => calculateFleetSummary(filteredRecords),
    [filteredRecords]
  );

  const deliverySummary = useMemo(
    () => calculateDeliverySummary(deliveryRecords),
    [deliveryRecords]
  );

  const unidasSummary = useMemo(
    () => calculateUnidasSummary(unidasRecords),
    [unidasRecords]
  );

  const calendarSummary = useMemo(
    () => calculateCalendarSummary(calendarMonths),
    [calendarMonths]
  );

  const resetFilters = () => setFilters(INITIAL_FILTERS);

  // Persist presentationConfig in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        PRESENTATION_CONFIG_STORAGE_KEY,
        JSON.stringify(presentationConfig)
      );
    } catch {
      // ignore storage errors
    }
  }, [presentationConfig]);

  const getTabDurationSec = useCallback(
    (tabId: ActiveTab) => {
      if (!presentationConfig.useCustomPerTabDuration) {
        return presentationConfig.defaultDurationSec;
      }
      const found = presentationConfig.slides.find((s) => s.id === tabId);
      return found?.customDurationSec ?? presentationConfig.defaultDurationSec;
    },
    [presentationConfig]
  );

  const enabledPresentationTabs = useMemo(() => {
    const list = presentationConfig.slides.filter((s) => s.enabled).map((s) => s.id);
    return list.length > 0 ? list : (['map'] as ActiveTab[]);
  }, [presentationConfig.slides]);

  const handleFinishIntro = useCallback(() => {
    try {
      sessionStorage.setItem(INTRO_SEEN_KEY, 'true');
    } catch {
      // ignore storage errors
    }
    setShowIntro(false);
    const firstTab = enabledPresentationTabs[0] ?? 'map';
    setPresentationRemainingSec(getTabDurationSec(firstTab));
  }, [enabledPresentationTabs, getTabDurationSec]);

  const startPresentationNow = useCallback(() => {
    const firstTab = enabledPresentationTabs[0] ?? 'map';
    setActiveTab(firstTab);
    setPresentationRemainingSec(getTabDurationSec(firstTab));
    setIsPresentationMode(true);
    if (
      presentationConfig.autoFullscreen &&
      !document.fullscreenElement &&
      document.documentElement.requestFullscreen
    ) {
      document.documentElement.requestFullscreen().catch(() => {
        // ignore if fullscreen is blocked
      });
    }
  }, [enabledPresentationTabs, getTabDurationSec, presentationConfig.autoFullscreen]);

  const togglePresentationMode = useCallback(() => {
    if (isPresentationMode) {
      setIsPresentationMode(false);
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {
          // ignore
        });
      }
    } else {
      startPresentationNow();
    }
  }, [isPresentationMode, startPresentationNow]);

  // Sync presentation mode if user exits fullscreen with ESC
  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && isPresentationMode && presentationConfig.autoFullscreen) {
        setIsPresentationMode(false);
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, [isPresentationMode, presentationConfig.autoFullscreen]);

  // Rotation timer across enabled tabs in custom order + optional intro video replay
  useEffect(() => {
    if (!isPresentationMode || showIntro || isSettingsOpen) return;

    const timer = window.setInterval(() => {
      setPresentationRemainingSec((prev) => {
        if (prev > 1) {
          return prev - 1;
        }

        const currentIndex = enabledPresentationTabs.indexOf(activeTab);
        const isLastSlide =
          currentIndex === -1 || currentIndex === enabledPresentationTabs.length - 1;

        if (isLastSlide) {
          const firstTab = enabledPresentationTabs[0] ?? 'map';
          if (presentationConfig.autoRefreshSheetOnCycle) {
            void loadFromGoogleSheet();
          }
          if (presentationConfig.replayIntroVideoAtEnd) {
            setShowIntro(true);
          }
          setActiveTab(firstTab);
          return getTabDurationSec(firstTab);
        }

        const nextTab = enabledPresentationTabs[currentIndex + 1];
        setActiveTab(nextTab);
        return getTabDurationSec(nextTab);
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    isPresentationMode,
    showIntro,
    isSettingsOpen,
    activeTab,
    enabledPresentationTabs,
    presentationConfig.replayIntroVideoAtEnd,
    presentationConfig.autoRefreshSheetOnCycle,
    getTabDurationSec,
    loadFromGoogleSheet,
  ]);

  const currentSlideTotalSec = getTabDurationSec(activeTab);

  return (
    <div className="min-h-screen w-full bg-[#030712] text-slate-100 relative overflow-x-hidden">
      <AnimatePresence>
        {showIntro && <IntroVideoSplash onFinish={handleFinishIntro} />}
      </AnimatePresence>

      <PresentationSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        config={presentationConfig}
        onChangeConfig={setPresentationConfig}
        onStartPresentation={startPresentationNow}
      />

      <GlobalHeader
        activeTab={activeTab}
        setActiveTab={(tab) => {
          setActiveTab(tab);
          setPresentationRemainingSec(getTabDurationSec(tab));
        }}
        filters={filters}
        setFilters={setFilters}
        resetFilters={resetFilters}
        estados={estados}
        polos={polos}
        bases={bases}
        summary={summary}
        deliverySummary={deliverySummary}
        unidasSummary={unidasSummary}
        calendarSummary={calendarSummary}
        isLoading={isLoading}
        lastUpdated={lastUpdated}
        dataSourceLabel={dataSourceLabel}
        onRefreshSheet={loadFromGoogleSheet}
        onUploadFile={handleManualFileUpload}
        onReplayIntro={() => setShowIntro(true)}
        isPresentationMode={isPresentationMode}
        presentationRemainingSec={presentationRemainingSec}
        onTogglePresentation={togglePresentationMode}
        onOpenPresentationSettings={() => setIsSettingsOpen(true)}
      />

      {/* Top Progress Bar during Presentation Mode */}
      {isPresentationMode && !showIntro && (
        <div className="fixed top-0 left-0 right-0 z-50 h-1 bg-slate-900/80 overflow-hidden pointer-events-none">
          <motion.div
            key={`${activeTab}-${presentationRemainingSec}`}
            initial={{
              width: `${((currentSlideTotalSec - presentationRemainingSec) / Math.max(1, currentSlideTotalSec)) * 100}%`,
            }}
            animate={{
              width: `${((currentSlideTotalSec - presentationRemainingSec + 1) / Math.max(1, currentSlideTotalSec)) * 100}%`,
            }}
            transition={{ duration: 1, ease: 'linear' }}
            className="h-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-blue-500 shadow-[0_0_12px_#10b981]"
          />
        </div>
      )}

      {/* Error or Empty Warning Floating Glass Modal */}
      {(errorMessage || (!isLoading && records.length === 0)) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xl">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="max-w-lg w-full bg-slate-900/90 border border-rose-500/40 rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="p-3 rounded-2xl bg-rose-500/20 text-rose-300 border border-rose-500/30 shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-white">
                  Conexão com a Planilha Google Sheets
                </h2>
                <p className="text-xs text-rose-200/90">
                  {errorMessage || 'A planilha retornou vazia.'}
                </p>
                <p className="text-xs text-slate-400">
                  Tente sincronizar novamente ou carregue um arquivo <code>.csv</code> /{' '}
                  <code>.xlsx</code> manualmente.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <input
                ref={manualFileRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    void handleManualFileUpload(file);
                    e.target.value = '';
                  }
                }}
              />
              <button
                type="button"
                onClick={() => manualFileRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/15 text-white transition cursor-pointer"
              >
                <Upload className="w-4 h-4 text-cyan-400" />
                <span>Carregar .CSV / .XLSX</span>
              </button>

              <button
                type="button"
                onClick={loadFromGoogleSheet}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold bg-cyan-400 hover:bg-cyan-300 text-slate-950 transition cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Tentar Novamente</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Initial Loading State */}
      {isLoading && records.length === 0 ? (
        <div className="h-screen w-screen flex flex-col items-center justify-center text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center shadow-[0_0_40px_rgba(6,182,212,0.3)]">
            <RefreshCw className="w-6 h-6 text-cyan-400 animate-spin" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white">
              Carregando Universo 3D TWO SQUARE...
            </h3>
            <p className="text-xs text-slate-400">
              Sincronizando dados em tempo real da planilha Google Sheets
            </p>
          </div>
        </div>
      ) : null}

      {/* Fluid Views */}
      {records.length > 0 && (
        <AnimatePresence mode="wait">
          {activeTab === 'map' && (
            <motion.div
              key="map"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
            >
              {!showIntro && (
                <MapTitle3DOverlay
                  title="TWO SQUARE"
                  subtitle="Mapa Operacional 3D"
                  accent="cyan"
                  triggerKey={`map-${showIntro}`}
                />
              )}
              <Map3DTab
                records={filteredRecords}
                summary={summary}
                selectedStateFilter={filters.estado}
                onSelectStateFilter={(uf) =>
                  setFilters((prev) => ({ ...prev, estado: uf }))
                }
              />
            </motion.div>
          )}

          {activeTab === 'deliveries' && (
            <motion.div
              key="deliveries"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
            >
              {!showIntro && (
                <MapTitle3DOverlay
                  title="FROTA LM"
                  subtitle="Entrega e Status em Tempo Real"
                  accent="emerald"
                  triggerKey={`deliveries-${showIntro}`}
                />
              )}
              <DeliveryMapTab
                records={deliveryRecords}
                globalSearch={filters.busca}
                selectedStateFilter={filters.estado}
                onSelectStateFilter={(uf) =>
                  setFilters((prev) => ({ ...prev, estado: uf }))
                }
              />
            </motion.div>
          )}

          {activeTab === 'unidas' && (
            <motion.div
              key="unidas"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
              className="max-w-[1540px] mx-auto px-4 sm:px-6 pt-5 pb-12"
            >
              <UnidasReturnTab
                records={unidasRecords}
                globalSearch={filters.busca}
              />
            </motion.div>
          )}

          {activeTab === 'calendar' && (
            <motion.div
              key="calendar"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
              className="max-w-[1540px] mx-auto px-4 sm:px-6 pt-5 pb-12"
            >
              <Calendar3DTab
                months={calendarMonths}
                globalSearch={filters.busca}
              />
            </motion.div>
          )}

          {activeTab === 'quotes' && (
            <motion.div
              key="quotes"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
              className="max-w-[1540px] mx-auto px-4 sm:px-6 pt-5 pb-12"
            >
              <QuotesComparisonTab records={filteredRecords} summary={summary} />
            </motion.div>
          )}

          {activeTab === 'bases' && (
            <motion.div
              key="bases"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
              className="max-w-[1540px] mx-auto px-4 sm:px-6 pt-5 pb-12"
            >
              <FleetByBaseTab records={filteredRecords} summary={summary} />
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}

export default App;
