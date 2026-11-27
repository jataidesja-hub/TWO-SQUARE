import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  RefreshCw,
  Upload,
  FileSpreadsheet,
  ExternalLink,
} from 'lucide-react';
import {
  calculateFleetSummary,
  DEFAULT_SHEET_CSV_URL,
  fetchFleetDataFromSheet,
  parseUploadedFileToFleet,
} from './services/dataLoader';
import type { FilterState, FleetRecord } from './types/fleet';
import { GlobalHeader, type ActiveTab } from './components/GlobalHeader';
import { Map3DTab } from './components/Map3DTab';
import { Scene3DTab } from './components/Scene3DTab';
import { QuotesComparisonTab } from './components/QuotesComparisonTab';
import { FleetByBaseTab } from './components/FleetByBaseTab';

const INITIAL_FILTERS: FilterState = {
  estado: 'TODOS',
  poloEndereco: 'TODOS',
  modelo: 'TODOS',
  base: 'TODOS',
  busca: '',
};

export function App() {
  const [records, setRecords] = useState<FleetRecord[]>([]);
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
      const data = await fetchFleetDataFromSheet();
      setRecords(data);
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

  // Distinct options for filter selects
  const estados = useMemo(
    () => Array.from(new Set(records.map((r) => r.ESTADO))).sort(),
    [records]
  );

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

  // Apply global persistent filters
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

  const resetFilters = () => setFilters(INITIAL_FILTERS);

  const sheetUrl = import.meta.env.VITE_SHEET_CSV_URL || DEFAULT_SHEET_CSV_URL;

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <GlobalHeader
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        filters={filters}
        setFilters={setFilters}
        resetFilters={resetFilters}
        estados={estados}
        polos={polos}
        bases={bases}
        summary={summary}
        isLoading={isLoading}
        lastUpdated={lastUpdated}
        dataSourceLabel={dataSourceLabel}
        onRefreshSheet={loadFromGoogleSheet}
        onUploadFile={handleManualFileUpload}
      />

      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-5">
        {/* Error or Empty Warning Banner with Retry & Manual CSV/XLSX Upload */}
        {(errorMessage || (!isLoading && records.length === 0)) && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 bg-rose-950/40 border border-rose-500/40 rounded-2xl p-6 shadow-2xl"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/30 shrink-0">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-white">
                    Não foi possível carregar os dados diretamente da planilha Google Sheets
                  </h2>
                  <p className="text-xs text-rose-200/90">
                    {errorMessage || 'A planilha retornou vazia.'}
                  </p>
                  <p className="text-xs text-slate-400">
                    Verifique a conexão ou se a planilha está publicada/compartilhada, clique em{' '}
                    <strong>Tentar Novamente</strong> ou carregue um arquivo <code>.csv</code> /{' '}
                    <code>.xlsx</code> manualmente.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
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
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-slate-100 border border-slate-700 transition cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-cyan-400" />
                  <span>Carregar .CSV ou .XLSX</span>
                </button>

                <button
                  type="button"
                  onClick={loadFromGoogleSheet}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-rose-500 hover:bg-rose-400 text-slate-950 transition cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Tentar Novamente</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* Initial Loading Skeleton */}
        {isLoading && records.length === 0 ? (
          <div className="py-24 flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center">
              <RefreshCw className="w-6 h-6 text-cyan-400 animate-spin" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-white">
                Sincronizando dados em tempo real com a planilha Google Sheets...
              </h3>
              <p className="text-xs text-slate-400">
                Sanitizando coordenadas geográficas e calculando melhores cotações (LM 12m, Unidas 6m, Localiza 6m e Movida 6m)
              </p>
            </div>
          </div>
        ) : null}

        {/* Active Tab Content with Framer Motion transition */}
        {records.length > 0 && (
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22 }}
            >
              {activeTab === 'map' && (
                <Map3DTab
                  records={filteredRecords}
                  summary={summary}
                  selectedStateFilter={filters.estado}
                  onSelectStateFilter={(uf) =>
                    setFilters((prev) => ({ ...prev, estado: uf }))
                  }
                />
              )}

              {activeTab === 'scene3d' && (
                <Scene3DTab records={filteredRecords} summary={summary} />
              )}

              {activeTab === 'quotes' && (
                <QuotesComparisonTab records={filteredRecords} summary={summary} />
              )}

              {activeTab === 'bases' && (
                <FleetByBaseTab records={filteredRecords} summary={summary} />
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950/90 py-4 px-6 text-xs text-slate-500">
        <div className="max-w-[1600px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-cyan-500" />
            <span>
              TWO SQUARE Dashboard • Dados sincronizados via Google Sheets CSV Export
            </span>
          </div>
          <a
            href={sheetUrl.replace('/export?format=csv&gid=0', '/edit?gid=0#gid=0')}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300 transition"
          >
            <span>Abrir Planilha Original no Google Sheets</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </footer>
    </div>
  );
}

export default App;
