import Papa from 'papaparse';
import type {
  CityDeliveryGroup,
  DeliveryRecord,
  DeliveryStatusCategory,
  DeliverySummary,
  RawDeliveryRow,
} from '../types/delivery';

export const DEFAULT_DELIVERY_CSV_URL =
  'https://docs.google.com/spreadsheets/d/1fPTyntziMkLjBHQHzmw8Kc6CrGaG1gu4g4e39Mm9Kmg/gviz/tq?tqx=out:csv&sheet=P%C3%A1gina2';

export const STATUS_CATEGORY_META: Record<
  DeliveryStatusCategory,
  {
    label: string;
    shortLabel: string;
    colorHex: string;
    badgeClass: string;
    glowClass: string;
  }
> = {
  ENTREGUE: {
    label: 'Finalizado / Entregue',
    shortLabel: 'Entregue',
    colorHex: '#10b981', // Emerald
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50',
    glowClass: 'shadow-[0_0_16px_#10b981]',
  },
  AG_RETIRADA: {
    label: 'Entregue / Ag. Retirada',
    shortLabel: 'Ag. Retirada',
    colorHex: '#06b6d4', // Cyan
    badgeClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/50',
    glowClass: 'shadow-[0_0_16px_#06b6d4]',
  },
  EM_TRANSPORTE: {
    label: 'Em Transporte / Base Cliente',
    shortLabel: 'Em Transporte',
    colorHex: '#3b82f6', // Blue
    badgeClass: 'bg-blue-500/20 text-blue-300 border-blue-400/50',
    glowClass: 'shadow-[0_0_16px_#3b82f6]',
  },
  ACESSORIOS: {
    label: 'Instalação de Acessórios',
    shortLabel: 'Acessórios / Rádio',
    colorHex: '#f59e0b', // Amber
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-400/50',
    glowClass: 'shadow-[0_0_16px_#f59e0b]',
  },
  TRATATIVA: {
    label: 'Tratativa Interna / Concessionária',
    shortLabel: 'Tratativa Interna',
    colorHex: '#a855f7', // Purple
    badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-400/50',
    glowClass: 'shadow-[0_0_16px_#a855f7]',
  },
  RETIDO: {
    label: 'Retido Montadora',
    shortLabel: 'Retido',
    colorHex: '#f43f5e', // Rose
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-400/50',
    glowClass: 'shadow-[0_0_16px_#f43f5e]',
  },
};

/**
 * Verified coordinates for all Brazilian municipalities in Página2 + state capitals fallback
 */
const CITY_COORDINATES: Record<string, { lat: number; lng: number }> = {
  'CACHOEIRA PAULISTA_SP': { lat: -22.6664, lng: -45.0075 },
  'PADRE PARAISO_MG': { lat: -17.0744, lng: -41.4844 },
  'INIMUTABA_MG': { lat: -18.7294, lng: -44.3614 },
  'ASSU_RN': { lat: -5.5767, lng: -36.9086 },
  'ACU_RN': { lat: -5.5767, lng: -36.9086 },
  'JUAZEIRO_BA': { lat: -9.4167, lng: -40.5033 },
  'VARZEA NOVA_BA': { lat: -11.2586, lng: -40.9383 },
  'ELDORADO DO SUL_RS': { lat: -30.0847, lng: -51.6186 },
  'TORRES_RS': { lat: -29.335, lng: -49.7269 },
  'SAO LUIS_MA': { lat: -2.5307, lng: -44.3068 },
  'PAULINO NEVES_MA': { lat: -2.7219, lng: -42.5364 },
  'QUEIMADA NOVA_PI': { lat: -8.5783, lng: -41.4158 },
  'SIDEROPOLIS_SC': { lat: -28.5978, lng: -49.4244 },
  'SAO JOSE_SC': { lat: -27.6136, lng: -48.6366 },
  'LONDRINA_PR': { lat: -23.3045, lng: -51.1696 },
  'RECIFE_PE': { lat: -8.0476, lng: -34.877 },
  'RECIFE_PB': { lat: -8.0476, lng: -34.877 },
  // Other cities from Página1 just in case
  'GOIATUBA_GO': { lat: -18.0119, lng: -49.3547 },
  'PORTEIRAO_GO': { lat: -17.8139, lng: -50.1636 },
  'ANAPOLIS_GO': { lat: -16.3285, lng: -48.9534 },
  'EDEIA_GO': { lat: -17.3383, lng: -49.9314 },
  'CACHOEIRA DOURADA_GO': { lat: -18.4875, lng: -49.475 },
  'PIRAPORA_MG': { lat: -17.345, lng: -44.9419 },
  'JANAUBA_MG': { lat: -15.8025, lng: -43.3089 },
  'TRES MARIAS_MG': { lat: -18.2058, lng: -45.2419 },
  'JAIBA_MG': { lat: -15.3386, lng: -43.6744 },
  'BURITIZEIRO_MG': { lat: -17.3511, lng: -44.9622 },
  'CAMPINA GRANDE_PB': { lat: -7.2306, lng: -35.8811 },
  'JOAO PESSOA_PB': { lat: -7.1195, lng: -34.845 },
  'TUCURUI_PA': { lat: -3.7661, lng: -49.6725 },
  'MARITUBA_PA': { lat: -1.3553, lng: -48.3419 },
  'BARRA DOS COQUEIROS_SE': { lat: -10.9089, lng: -37.0386 },
  'OLINDINA_BA': { lat: -11.3486, lng: -38.3319 },
  'SAPEACU_BA': { lat: -12.7286, lng: -39.2225 },
};

const STATE_CAPITALS: Record<string, { lat: number; lng: number }> = {
  SP: { lat: -23.5505, lng: -46.6333 },
  MG: { lat: -19.9167, lng: -43.9345 },
  RN: { lat: -5.7945, lng: -35.211 },
  BA: { lat: -12.9714, lng: -38.5014 },
  RS: { lat: -30.0346, lng: -51.2177 },
  MA: { lat: -2.5307, lng: -44.3068 },
  PI: { lat: -5.0892, lng: -42.8016 },
  SC: { lat: -27.5954, lng: -48.548 },
  PR: { lat: -25.4284, lng: -49.2733 },
  PE: { lat: -8.0476, lng: -34.877 },
  PB: { lat: -7.1195, lng: -34.845 },
  GO: { lat: -16.6869, lng: -49.2648 },
  PA: { lat: -1.4558, lng: -48.4902 },
  SE: { lat: -10.9472, lng: -37.0731 },
};

function cleanAccent(text: string): string {
  return text
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function resolveCityCoordinates(cidade: string, estado: string): { lat: number; lng: number } {
  const cleanCity = cleanAccent(cidade);
  const cleanUF = cleanAccent(estado);

  // Canonicalize AÇU -> ASSU
  const normalizedCity = cleanCity === 'ACU' ? 'ASSU' : cleanCity;
  const key = `${normalizedCity}_${cleanUF}`;

  if (CITY_COORDINATES[key]) {
    return CITY_COORDINATES[key];
  }

  // Try matching by city name regardless of UF typo (e.g. RECIFE_PB -> RECIFE_PE)
  for (const [k, coords] of Object.entries(CITY_COORDINATES)) {
    if (k.startsWith(`${normalizedCity}_`)) {
      return coords;
    }
  }

  return STATE_CAPITALS[cleanUF] ?? { lat: -15.7801, lng: -47.9292 };
}

export function classifyDeliveryStatus(statusAtual: string, statusEntrega: string): DeliveryStatusCategory {
  const s = `${statusAtual} ${statusEntrega}`.toUpperCase();

  if (s.includes('RETIDO')) return 'RETIDO';
  if (s.includes('AG. RETIRADA') || s.includes('AGUARDANDO RETIRADA')) return 'AG_RETIRADA';
  if (s.includes('TRANSPORTE')) return 'EM_TRANSPORTE';
  if (s.includes('ACESSÓRIO') || s.includes('ACESSORIO') || s.includes('INSTALAÇÃO')) return 'ACESSORIOS';
  if (s.includes('TRATATIVA') || s.includes('CONCESIONARIA') || s.includes('CONCESSIONÁRIA')) return 'TRATATIVA';
  if (s.includes('FINALIZADO') || s.includes('ENTREGUE')) return 'ENTREGUE';

  return 'TRATATIVA';
}

function normalizeHeaderMap(row: RawDeliveryRow): Record<string, unknown> {
  const map: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    const cleanKey = cleanAccent(key).replace(/[^A-Z0-9_]/g, '_');
    map[cleanKey] = value;
  }
  return map;
}

export function normalizeDeliveryRow(rawRow: RawDeliveryRow, index: number): DeliveryRecord | null {
  const row = normalizeHeaderMap(rawRow);

  const placa = String(row.PLACA ?? '').trim().toUpperCase();
  const chassi = String(row.CHASSI ?? '').trim().toUpperCase();
  const modelo = String(row.MODELO ?? '').trim();
  let cidade = String(row.CIDADE ?? '').trim().toUpperCase();
  let estado = String(row.ESTADO ?? '').trim().toUpperCase();

  if (!placa && !chassi && !modelo) {
    return null;
  }

  // Unify AÇU and ASSU into ASSU so they group cleanly on the map
  if (cleanAccent(cidade) === 'ACU') {
    cidade = 'ASSU';
  }
  // Fix Recife UF if listed as PB
  if (cleanAccent(cidade) === 'RECIFE' && estado === 'PB') {
    estado = 'PE';
  }

  const cor = String(row.COR ?? 'BRANCO').trim().toUpperCase();
  const statusAtual = String(row.STATUS_ATUAL ?? 'Finalizado / Entregue').trim();
  const mes = String(row.MES ?? '-').trim();
  const statusEntrega = String(row.STATUS_ENTREGA ?? statusAtual).trim();
  const dataAtivacao = String(row.DATA_ATIVACAO ?? '').trim();
  const observacao = String(row.OBSERVACAO ?? '').trim();
  const linhaNum = Number.parseInt(String(row.LINHA ?? index + 1), 10) || index + 1;

  const statusCategoria = classifyDeliveryStatus(statusAtual, statusEntrega);
  const meta = STATUS_CATEGORY_META[statusCategoria];

  const is4x4 =
    modelo.toUpperCase().includes('4WD') ||
    modelo.toUpperCase().includes('4X4') ||
    modelo.toUpperCase().includes('S10');

  const coords = resolveCityCoordinates(cidade, estado);

  return {
    id: `${placa || chassi}-${index}`,
    linha: linhaNum,
    placa: placa || `SEM-PLACA-${linhaNum}`,
    chassi,
    modelo,
    tipoVeiculo: is4x4 ? '4x4' : 'LEVE',
    cor,
    statusAtual,
    statusCategoria,
    statusCorHex: meta.colorHex,
    statusBadgeClass: meta.badgeClass,
    mes,
    statusEntrega,
    estado,
    cidade,
    dataAtivacao,
    observacao,
    latitude: coords.lat,
    longitude: coords.lng,
  };
}

export async function fetchDeliveryDataFromSheet(): Promise<DeliveryRecord[]> {
  const url = `${DEFAULT_DELIVERY_CSV_URL}&_ts=${Date.now()}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'text/csv,text/plain,*/*' },
  });

  if (!response.ok) {
    throw new Error(`Falha ao carregar Página2 de Entregas (HTTP ${response.status})`);
  }

  const csvText = await response.text();
  if (!csvText || !csvText.trim()) {
    throw new Error('A aba Página2 de Entregas retornou vazia.');
  }

  const parsed = Papa.parse<RawDeliveryRow>(csvText, {
    header: true,
    skipEmptyLines: true,
  });

  const records = (parsed.data || [])
    .map((r, i) => normalizeDeliveryRow(r, i))
    .filter((r): r is DeliveryRecord => r !== null);

  return records;
}

export function calculateDeliverySummary(records: DeliveryRecord[]): DeliverySummary {
  let totalEntregues = 0;
  let totalAgRetirada = 0;
  let totalEmTransporte = 0;
  let totalAcessorios = 0;
  let totalTratativa = 0;
  let totalRetidos = 0;
  let total4x4 = 0;
  let totalLeves = 0;

  const cities = new Set<string>();
  const states = new Set<string>();

  for (const r of records) {
    cities.add(`${r.cidade}_${r.estado}`);
    states.add(r.estado);

    if (r.tipoVeiculo === '4x4') total4x4 += 1;
    else totalLeves += 1;

    switch (r.statusCategoria) {
      case 'ENTREGUE':
        totalEntregues += 1;
        break;
      case 'AG_RETIRADA':
        totalAgRetirada += 1;
        break;
      case 'EM_TRANSPORTE':
        totalEmTransporte += 1;
        break;
      case 'ACESSORIOS':
        totalAcessorios += 1;
        break;
      case 'TRATATIVA':
        totalTratativa += 1;
        break;
      case 'RETIDO':
        totalRetidos += 1;
        break;
    }
  }

  const totalVeiculos = records.length;
  const totalEmProcesso = totalVeiculos - totalEntregues;
  const pctConcluido = totalVeiculos > 0 ? (totalEntregues / totalVeiculos) * 100 : 0;

  return {
    totalVeiculos,
    totalEntregues,
    totalAgRetirada,
    totalEmTransporte,
    totalAcessorios,
    totalTratativa,
    totalRetidos,
    totalEmProcesso,
    pctConcluido,
    totalCidades: cities.size,
    totalEstados: states.size,
    total4x4,
    totalLeves,
  };
}

export function groupDeliveriesByCity(records: DeliveryRecord[]): CityDeliveryGroup[] {
  const map = new Map<string, CityDeliveryGroup>();

  for (const r of records) {
    const key = `${r.cidade}__${r.estado}`;
    const existing = map.get(key);

    if (!existing) {
      map.set(key, {
        key,
        cidade: r.cidade,
        estado: r.estado,
        latitude: r.latitude,
        longitude: r.longitude,
        total: 1,
        entregues: r.statusCategoria === 'ENTREGUE' ? 1 : 0,
        agRetirada: r.statusCategoria === 'AG_RETIRADA' ? 1 : 0,
        emTransporte: r.statusCategoria === 'EM_TRANSPORTE' ? 1 : 0,
        acessorios: r.statusCategoria === 'ACESSORIOS' ? 1 : 0,
        tratativa: r.statusCategoria === 'TRATATIVA' ? 1 : 0,
        retidos: r.statusCategoria === 'RETIDO' ? 1 : 0,
        pctEntregue: r.statusCategoria === 'ENTREGUE' ? 100 : 0,
        dominantCategory: r.statusCategoria,
        dominantColorHex: r.statusCorHex,
        records: [r],
      });
    } else {
      existing.total += 1;
      if (r.statusCategoria === 'ENTREGUE') existing.entregues += 1;
      if (r.statusCategoria === 'AG_RETIRADA') existing.agRetirada += 1;
      if (r.statusCategoria === 'EM_TRANSPORTE') existing.emTransporte += 1;
      if (r.statusCategoria === 'ACESSORIOS') existing.acessorios += 1;
      if (r.statusCategoria === 'TRATATIVA') existing.tratativa += 1;
      if (r.statusCategoria === 'RETIDO') existing.retidos += 1;
      existing.records.push(r);
    }
  }

  return Array.from(map.values())
    .map((group) => {
      const pctEntregue = group.total > 0 ? (group.entregues / group.total) * 100 : 0;

      // Determine dominant status color for the city beacon
      const counts: Array<{ cat: DeliveryStatusCategory; count: number }> = [
        { cat: 'ENTREGUE', count: group.entregues },
        { cat: 'AG_RETIRADA', count: group.agRetirada },
        { cat: 'EM_TRANSPORTE', count: group.emTransporte },
        { cat: 'ACESSORIOS', count: group.acessorios },
        { cat: 'TRATATIVA', count: group.tratativa },
        { cat: 'RETIDO', count: group.retidos },
      ];
      counts.sort((a, b) => b.count - a.count);
      const dominantCategory = counts[0].cat;

      return {
        ...group,
        pctEntregue,
        dominantCategory,
        dominantColorHex: STATUS_CATEGORY_META[dominantCategory].colorHex,
      };
    })
    .sort((a, b) => b.total - a.total);
}
