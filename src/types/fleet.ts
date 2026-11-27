export type RentalProviderKey = 'LM_12M' | 'UNIDAS_6M' | 'LOCALIZA_6M' | 'MOVIDA_6M';

export type SixMonthProviderKey = 'UNIDAS_6M' | 'LOCALIZA_6M' | 'MOVIDA_6M';

export type VehicleModelType = '4x4' | 'POLO' | string;

export interface RawFleetRow {
  PROJETO?: string;
  BASE?: string;
  CIDADE?: string;
  POLO_ENDERECO?: string;
  ESTADO?: string;
  LATITUDE?: string | number;
  LONGITUDE?: string | number;
  MODELO?: string;
  QTD?: string | number;
  LM_12M?: string | number;
  UNIDAS_6M?: string | number;
  LOCALIZA_6M?: string | number;
  MOVIDA_6M?: string | number;
  [key: string]: unknown;
}

export interface FleetRecord {
  id: string;
  PROJETO: string;
  BASE: string;
  CIDADE: string;
  POLO_ENDERECO: string;
  ESTADO: string;
  LATITUDE: number;
  LONGITUDE: number;
  MODELO: VehicleModelType;
  QTD: number;
  // Unit monthly values
  LM_12M: number;
  UNIDAS_6M: number;
  LOCALIZA_6M: number;
  MOVIDA_6M: number;
  // Row-level calculated fields (unit & multiplied by QTD)
  melhorValor: number; // Best unit monthly value across all 4 providers
  melhorLocadora: string; // Provider label with lowest value across all 4
  melhorLocadoraKey: RentalProviderKey;
  melhor6mValor: number; // Best unit monthly value among Unidas, Localiza, Movida (6m)
  melhor6mLocadora: string;
  melhor6mLocadoraKey: SixMonthProviderKey;
  maiorValor: number;
  maiorLocadora: string;
  // Monthly totals multiplied by QTD
  totalMensalLM: number;
  totalMensalUnidas: number;
  totalMensalLocaliza: number;
  totalMensalMovida: number;
  totalMensalMelhor: number;
  totalMensalMelhor6m: number;
  totalMensalMaior: number;
  // Accumulated totals (6m and 12m)
  total6mUnidas: number;
  total6mLocaliza: number;
  total6mMovida: number;
  total6mMelhor6m: number;
  total12mLM: number;
  total12mMelhor: number;
  // Savings per row (monthly * QTD)
  economiaMensalRS: number;
  economia6mRS: number;
  economia12mRS: number;
  economiaPercentual: number;
}

export interface FleetSummaryTotals {
  totalRegistros: number;
  totalCarros: number;
  total4x4: number;
  totalPolo: number;
  totalOutros: number;
  // Monthly totals across filtered records
  mensalLM: number;
  mensalUnidas: number;
  mensalLocaliza: number;
  mensalMovida: number;
  mensalMelhorCombinado: number; // Sum of row-by-row best choice
  mensalMelhor6mCombinado: number; // Sum of row-by-row best 6m choice
  // Best single provider overall
  melhorFornecedorGlobal: string;
  melhorFornecedorGlobalKey: RentalProviderKey;
  melhorValorMensalGlobal: number;
  maiorFornecedorGlobal: string;
  maiorValorMensalGlobal: number;
  // Best 6-month single provider overall
  melhor6mFornecedorGlobal: string;
  melhor6mFornecedorGlobalKey: SixMonthProviderKey;
  melhor6mValorMensalGlobal: number;
  maior6mFornecedorGlobal: string;
  maior6mValorMensalGlobal: number;
  // Accumulated 6 months & 12 months
  acumulado6mLM: number;
  acumulado6mUnidas: number;
  acumulado6mLocaliza: number;
  acumulado6mMovida: number;
  acumulado6mMelhor: number;
  acumulado12mLM: number;
  acumulado12mUnidas: number;
  acumulado12mLocaliza: number;
  acumulado12mMovida: number;
  acumulado12mMelhor: number;
  // Savings between lowest and highest provider
  economiaMensalGlobalRS: number;
  economia6mGlobalRS: number;
  economia12mGlobalRS: number;
  economiaGlobalPercentual: number;
  // Savings in 6m window (Unidas vs Localiza vs Movida)
  economiaMensal6mRS: number;
  economiaAcumulada6mRS: number;
  economia6mPercentual: number;
}

export interface FilterState {
  estado: string;
  poloEndereco: string;
  modelo: 'TODOS' | '4x4' | 'POLO';
  base: string;
  busca: string;
}

export interface BaseAggregation {
  key: string;
  base: string;
  cidade: string;
  estado: string;
  poloEndereco: string;
  latitude: number;
  longitude: number;
  totalCarros: number;
  qtd4x4: number;
  qtdPolo: number;
  mensalLM: number;
  mensalUnidas: number;
  mensalLocaliza: number;
  mensalMovida: number;
  melhorValorMensal: number;
  melhorLocadora: string;
  melhor6mValorMensal: number;
  melhor6mLocadora: string;
  economiaMensalRS: number;
  economiaPercentual: number;
  records: FleetRecord[];
}
