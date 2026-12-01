import Papa from 'papaparse';
import { parseMonetaryValue } from './dataLoader';
import type {
  RawUnidasRow,
  UnidasGlobalSummary,
  UnidasMonthWave,
  UnidasProjectSummary,
  UnidasReturnStatus,
  UnidasVehicleRecord,
} from '../types/unidas';

export const DEFAULT_UNIDAS_CSV_URL =
  'https://docs.google.com/spreadsheets/d/1fPTyntziMkLjBHQHzmw8Kc6CrGaG1gu4g4e39Mm9Kmg/gviz/tq?tqx=out:csv&sheet=UNIDAS';

const SHORT_MONTHS_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

function cleanKey(str: string): string {
  return str
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function parseDateBRToTimestamp(raw: string): number | null {
  const clean = raw.trim();
  if (!clean || clean === '-') return null;
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(clean);
  if (!m) return null;
  const day = Number.parseInt(m[1], 10);
  const month = Number.parseInt(m[2], 10);
  const year = Number.parseInt(m[3], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return new Date(year, month - 1, day).getTime();
}

function shortenModelName(modelo: string): string {
  const upper = modelo.toUpperCase();
  if (upper.includes('RANGER')) return 'Ford Ranger 2.2 4WD';
  if (upper.includes('S10')) return 'Chevrolet S10 4WD';
  if (upper.includes('HILUX')) return 'Toyota Hilux 4x4';
  if (upper.includes('MONTANA')) return 'Chevrolet Montana 1.2 Turbo';
  if (upper.includes('SAVEIRO')) return 'VW Saveiro 1.6 Robust';
  if (upper.includes('STRADA')) return 'Fiat Strada';
  if (upper.includes('POLO') && upper.includes('TRACK')) return 'VW Polo 1.0 Track';
  if (upper.includes('POLO')) return 'VW Polo 1.0';
  if (upper.includes('GOL')) return 'VW Gol 1.0';
  if (upper.includes('ONIX')) return 'Chevrolet Onix';
  if (upper.includes('HB20')) return 'Hyundai HB20';
  if (upper.includes('KWID')) return 'Renault Kwid';
  if (upper.includes('ARGO')) return 'Fiat Argo';
  if (upper.includes('MOBI')) return 'Fiat Mobi';
  if (upper.includes('FIORINO')) return 'Fiat Fiorino';
  const words = modelo.trim().split(/\s+/);
  return words.slice(0, 3).join(' ');
}

function isPickupOr4x4(modelo: string): boolean {
  const upper = modelo.toUpperCase();
  return (
    upper.includes('4WD') ||
    upper.includes('4X4') ||
    upper.includes('RANGER') ||
    upper.includes('S10') ||
    upper.includes('HILUX') ||
    upper.includes('L200') ||
    upper.includes('AMAROK') ||
    upper.includes('FRONTIER') ||
    upper.includes('MONTANA') ||
    upper.includes('SAVEIRO') ||
    upper.includes('STRADA')
  );
}

export function normalizeUnidasRow(
  rawRow: RawUnidasRow,
  index: number,
  todayStartMs: number
): UnidasVehicleRecord | null {
  const map: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawRow)) {
    map[cleanKey(k)] = String(v ?? '').trim();
  }

  const projeto = (map.PROJETO || '').toUpperCase().trim();
  const placa = (map.PLACA || '').toUpperCase().trim();
  const modelo = (map.MODELO || '').trim();

  if (!projeto && !placa && !modelo) {
    return null;
  }

  const prazoContratual = map.PRAZO_CONTRATUAL || '36';
  const dataRetirada = map.DATA_RETIRADA || '';
  const dataFimContrato = map.DATA_DE_DEVOLUCAO || '';
  const contrato = map.CONTRATO || '';
  const fatMensal = parseMonetaryValue(map.FAT_MENSAL);
  const prazoDevolucao = map.PRAZO || '';
  // DATA_DEVOLUCAO (Col J) = forecast; fallback to DATA_DE_DEVOLUCAO if empty
  const previsaoDevolucao = map.DATA_DEVOLUCAO || dataFimContrato || '';
  const dataEntregaEfetiva = map.DATA_DA_ENTREGA || '';

  const previsaoTimestamp = parseDateBRToTimestamp(previsaoDevolucao);
  const entregaTimestamp = parseDateBRToTimestamp(dataEntregaEfetiva);
  const isDevolvido = dataEntregaEfetiva.length > 0 && dataEntregaEfetiva !== '-';

  let status: UnidasReturnStatus = 'A_DEVOLVER';
  let diasDiferenca: number | null = null;
  const MS_PER_DAY = 86_400_000;

  if (isDevolvido) {
    status = 'DEVOLVIDO';
    if (previsaoTimestamp !== null && entregaTimestamp !== null) {
      diasDiferenca = Math.round((entregaTimestamp - previsaoTimestamp) / MS_PER_DAY);
    }
  } else if (previsaoTimestamp !== null) {
    diasDiferenca = Math.round((todayStartMs - previsaoTimestamp) / MS_PER_DAY);
    status = diasDiferenca > 0 ? 'ATRASADO' : 'A_DEVOLVER';
  }

  return {
    id: `${placa || projeto}-${index}`,
    projeto: projeto || 'SEM PROJETO',
    placa: placa || `SEM-PLACA-${index + 1}`,
    modelo,
    modeloCurto: shortenModelName(modelo),
    categoriaVeiculo: isPickupOr4x4(modelo) ? '4x4 / Picape' : 'Leve',
    prazoContratual,
    dataRetirada,
    dataFimContrato,
    contrato,
    fatMensal,
    prazoDevolucao,
    previsaoDevolucao,
    previsaoTimestamp,
    dataEntregaEfetiva,
    entregaTimestamp,
    isDevolvido,
    status,
    diasDiferenca,
  };
}

export async function fetchUnidasDataFromSheet(): Promise<UnidasVehicleRecord[]> {
  const url = `${DEFAULT_UNIDAS_CSV_URL}&_ts=${Date.now()}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'text/csv,text/plain,*/*' },
  });

  if (!response.ok) {
    throw new Error(`Falha ao carregar aba UNIDAS (HTTP ${response.status})`);
  }

  const csvText = await response.text();
  if (!csvText || !csvText.trim()) {
    throw new Error('A aba UNIDAS retornou vazia.');
  }

  const parsed = Papa.parse<RawUnidasRow>(csvText, {
    header: true,
    skipEmptyLines: true,
  });

  const now = new Date();
  const todayStartMs = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();

  return (parsed.data || [])
    .map((row, idx) => normalizeUnidasRow(row, idx, todayStartMs))
    .filter((r): r is UnidasVehicleRecord => r !== null);
}

export function groupUnidasByProject(
  records: UnidasVehicleRecord[]
): UnidasProjectSummary[] {
  const map = new Map<
    string,
    {
      projeto: string;
      total: number;
      devolvidos: number;
      faltam: number;
      atrasados: number;
      fatMensalTotal: number;
      fatMensalDesmobilizado: number;
      fatMensalAtivo: number;
      qtd4x4: number;
      qtdLeve: number;
      maxEntregaTs: number;
      ultimaEntrega: string;
      minPrevisaoTs: number;
      proximaPrevisao: string;
    }
  >();

  for (const r of records) {
    const existing = map.get(r.projeto) ?? {
      projeto: r.projeto,
      total: 0,
      devolvidos: 0,
      faltam: 0,
      atrasados: 0,
      fatMensalTotal: 0,
      fatMensalDesmobilizado: 0,
      fatMensalAtivo: 0,
      qtd4x4: 0,
      qtdLeve: 0,
      maxEntregaTs: -1,
      ultimaEntrega: '',
      minPrevisaoTs: Number.MAX_SAFE_INTEGER,
      proximaPrevisao: '',
    };

    existing.total += 1;
    existing.fatMensalTotal += r.fatMensal;

    if (r.categoriaVeiculo === '4x4 / Picape') existing.qtd4x4 += 1;
    else existing.qtdLeve += 1;

    if (r.isDevolvido) {
      existing.devolvidos += 1;
      existing.fatMensalDesmobilizado += r.fatMensal;
      if (r.entregaTimestamp !== null && r.entregaTimestamp > existing.maxEntregaTs) {
        existing.maxEntregaTs = r.entregaTimestamp;
        existing.ultimaEntrega = r.dataEntregaEfetiva;
      }
    } else {
      existing.faltam += 1;
      existing.fatMensalAtivo += r.fatMensal;
      if (r.status === 'ATRASADO') existing.atrasados += 1;
      if (r.previsaoTimestamp !== null && r.previsaoTimestamp < existing.minPrevisaoTs) {
        existing.minPrevisaoTs = r.previsaoTimestamp;
        existing.proximaPrevisao = r.previsaoDevolucao;
      }
    }

    map.set(r.projeto, existing);
  }

  return Array.from(map.values()).map((p) => ({
    projeto: p.projeto,
    total: p.total,
    devolvidos: p.devolvidos,
    faltam: p.faltam,
    atrasados: p.atrasados,
    pctDevolvido: p.total > 0 ? (p.devolvidos / p.total) * 100 : 0,
    fatMensalTotal: p.fatMensalTotal,
    fatMensalDesmobilizado: p.fatMensalDesmobilizado,
    fatMensalAtivo: p.fatMensalAtivo,
    qtd4x4: p.qtd4x4,
    qtdLeve: p.qtdLeve,
    ultimaEntrega: p.ultimaEntrega || '—',
    proximaPrevisao: p.proximaPrevisao || 'Concluído',
  }));
}

export function calculateUnidasSummary(
  records: UnidasVehicleRecord[]
): UnidasGlobalSummary {
  let totalDevolvidos = 0;
  let totalFaltam = 0;
  let totalAtrasados = 0;
  let totalNoPrazo = 0;
  let fatMensalTotal = 0;
  let fatMensalDesmobilizado = 0;
  let fatMensalAtivo = 0;
  let qtd4x4 = 0;
  let qtdLeve = 0;

  for (const r of records) {
    fatMensalTotal += r.fatMensal;
    if (r.categoriaVeiculo === '4x4 / Picape') qtd4x4 += 1;
    else qtdLeve += 1;

    if (r.isDevolvido) {
      totalDevolvidos += 1;
      fatMensalDesmobilizado += r.fatMensal;
    } else {
      totalFaltam += 1;
      fatMensalAtivo += r.fatMensal;
      if (r.status === 'ATRASADO') totalAtrasados += 1;
      else totalNoPrazo += 1;
    }
  }

  const projects = groupUnidasByProject(records);
  const projetosConcluidos = projects.filter((p) => p.faltam === 0 && p.total > 0).length;
  const projetosNaoIniciados = projects.filter((p) => p.devolvidos === 0 && p.total > 0).length;
  const projetosEmAndamento = projects.length - projetosConcluidos - projetosNaoIniciados;

  const totalVeiculos = records.length;
  const pctDevolvido = totalVeiculos > 0 ? (totalDevolvidos / totalVeiculos) * 100 : 0;

  return {
    totalVeiculos,
    totalDevolvidos,
    totalFaltam,
    totalAtrasados,
    totalNoPrazo,
    pctDevolvido,
    pctFaltam: Math.max(0, 100 - pctDevolvido),
    fatMensalTotal,
    fatMensalDesmobilizado,
    fatMensalAtivo,
    totalProjetos: projects.length,
    projetosConcluidos,
    projetosEmAndamento,
    projetosNaoIniciados,
    qtd4x4,
    qtdLeve,
  };
}

export function buildUnidasMonthlyTimeline(
  records: UnidasVehicleRecord[]
): UnidasMonthWave[] {
  const map = new Map<string, { key: string; label: string; previstos: number; devolvidos: number }>();

  const ensureMonth = (ts: number) => {
    const d = new Date(ts);
    const y = d.getFullYear();
    const m = d.getMonth();
    const key = `${y}-${String(m + 1).padStart(2, '0')}`;
    let entry = map.get(key);
    if (!entry) {
      entry = {
        key,
        label: `${SHORT_MONTHS_PT[m]}/${String(y).slice(-2)}`,
        previstos: 0,
        devolvidos: 0,
      };
      map.set(key, entry);
    }
    return entry;
  };

  for (const r of records) {
    if (r.previsaoTimestamp !== null) {
      ensureMonth(r.previsaoTimestamp).previstos += 1;
    }
    if (r.isDevolvido && r.entregaTimestamp !== null) {
      ensureMonth(r.entregaTimestamp).devolvidos += 1;
    }
  }

  return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
}
