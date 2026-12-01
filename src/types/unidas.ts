export type UnidasReturnStatus = 'DEVOLVIDO' | 'ATRASADO' | 'A_DEVOLVER';

export interface RawUnidasRow {
  Projeto?: string;
  Placa?: string;
  Modelo?: string;
  'Prazo Contratual'?: string | number;
  'Data Retirada'?: string;
  'Data de devolução'?: string;
  Contrato?: string;
  'Fat Mensal'?: string | number;
  PRAZO?: string;
  'DATA DEVOLUÇÃO'?: string;
  'DATA DA ENTREGA'?: string;
  [key: string]: unknown;
}

export interface UnidasVehicleRecord {
  id: string;
  projeto: string;
  placa: string;
  modelo: string;
  modeloCurto: string;
  categoriaVeiculo: '4x4 / Picape' | 'Leve';
  prazoContratual: string;
  dataRetirada: string;
  dataFimContrato: string; // Col F: Data de devolução (36m)
  contrato: string;
  fatMensal: number;
  prazoDevolucao: string; // Col I: PRAZO (30 meses)
  previsaoDevolucao: string; // Col J: DATA DEVOLUÇÃO (previsão)
  previsaoTimestamp: number | null;
  dataEntregaEfetiva: string; // Col K: DATA DA ENTREGA (se preenchida = já devolvido)
  entregaTimestamp: number | null;
  isDevolvido: boolean;
  status: UnidasReturnStatus;
  diasDiferenca: number | null; // Positive = overdue/late days, Negative = early/remaining days
}

export interface UnidasProjectSummary {
  projeto: string;
  total: number;
  devolvidos: number;
  faltam: number;
  atrasados: number;
  pctDevolvido: number;
  fatMensalTotal: number;
  fatMensalDesmobilizado: number; // Saved monthly billing from returned vehicles
  fatMensalAtivo: number; // Remaining monthly billing from pending vehicles
  qtd4x4: number;
  qtdLeve: number;
  ultimaEntrega: string;
  proximaPrevisao: string;
}

export interface UnidasMonthWave {
  key: string; // YYYY-MM
  label: string; // MM/YYYY or Mês/AA
  previstos: number;
  devolvidos: number;
}

export interface UnidasGlobalSummary {
  totalVeiculos: number;
  totalDevolvidos: number;
  totalFaltam: number;
  totalAtrasados: number;
  totalNoPrazo: number;
  pctDevolvido: number;
  pctFaltam: number;
  fatMensalTotal: number;
  fatMensalDesmobilizado: number;
  fatMensalAtivo: number;
  totalProjetos: number;
  projetosConcluidos: number;
  projetosEmAndamento: number;
  projetosNaoIniciados: number;
  qtd4x4: number;
  qtdLeve: number;
}
