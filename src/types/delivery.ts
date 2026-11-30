export type DeliveryStatusCategory =
  | 'ENTREGUE'
  | 'AG_RETIRADA'
  | 'EM_TRANSPORTE'
  | 'ACESSORIOS'
  | 'TRATATIVA'
  | 'RETIDO';

export interface RawDeliveryRow {
  Linha?: string | number;
  Placa?: string;
  Chassi?: string;
  Modelo?: string;
  Cor?: string;
  'STATUS ATUAL'?: string;
  STATUS_ATUAL?: string;
  'MÊS'?: string;
  MES?: string;
  'STATUS ENTREGA'?: string;
  STATUS_ENTREGA?: string;
  Estado?: string;
  Cidade?: string;
  'Data Ativação'?: string;
  DATA_ATIVACAO?: string;
  'Observação'?: string;
  OBSERVACAO?: string;
  [key: string]: unknown;
}

export interface DeliveryRecord {
  id: string;
  linha: number;
  placa: string;
  chassi: string;
  modelo: string;
  tipoVeiculo: '4x4' | 'LEVE';
  cor: string;
  statusAtual: string;
  statusCategoria: DeliveryStatusCategory;
  statusCorHex: string;
  statusBadgeClass: string;
  mes: string;
  statusEntrega: string;
  estado: string;
  cidade: string;
  dataAtivacao: string;
  observacao: string;
  latitude: number;
  longitude: number;
}

export interface CityDeliveryGroup {
  key: string;
  cidade: string;
  estado: string;
  latitude: number;
  longitude: number;
  total: number;
  entregues: number;
  agRetirada: number;
  emTransporte: number;
  acessorios: number;
  tratativa: number;
  retidos: number;
  pctEntregue: number;
  dominantCategory: DeliveryStatusCategory;
  dominantColorHex: string;
  records: DeliveryRecord[];
}

export interface DeliverySummary {
  totalVeiculos: number;
  totalEntregues: number;
  totalAgRetirada: number;
  totalEmTransporte: number;
  totalAcessorios: number;
  totalTratativa: number;
  totalRetidos: number;
  totalEmProcesso: number;
  pctConcluido: number;
  totalCidades: number;
  totalEstados: number;
  total4x4: number;
  totalLeves: number;
}
