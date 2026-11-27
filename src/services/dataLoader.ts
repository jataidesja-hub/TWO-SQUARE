import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type {
  BaseAggregation,
  FleetRecord,
  FleetSummaryTotals,
  RawFleetRow,
  RentalProviderKey,
  SixMonthProviderKey,
} from '../types/fleet';

export const DEFAULT_SHEET_CSV_URL =
  'https://docs.google.com/spreadsheets/d/1fPTyntziMkLjBHQHzmw8Kc6CrGaG1gu4g4e39Mm9Kmg/export?format=csv&gid=0';

export const PROVIDER_LABELS: Record<RentalProviderKey, string> = {
  LM_12M: 'LM (12m)',
  UNIDAS_6M: 'Unidas (6m)',
  LOCALIZA_6M: 'Localiza (6m)',
  MOVIDA_6M: 'Movida (6m)',
};

/**
 * Sanitizes monetary or numeric strings in formats like "7125.05", "7.125,05", "R$ 7.125,05"
 */
export function parseMonetaryValue(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : 0;
  }
  if (raw === null || raw === undefined) return 0;

  let str = String(raw).trim();
  if (!str) return 0;

  // Remove currency symbols and spaces
  str = str.replace(/[R$\s]/gi, '');

  const hasComma = str.includes(',');
  const hasDot = str.includes('.');

  if (hasComma && hasDot) {
    // Check which separator appears last
    const lastComma = str.lastIndexOf(',');
    const lastDot = str.lastIndexOf('.');
    if (lastComma > lastDot) {
      // Brazilian format: 7.125,05 -> remove dots, replace comma with dot
      str = str.replace(/\./g, '').replace(',', '.');
    } else {
      // US format with thousand commas: 7,125.05 -> remove commas
      str = str.replace(/,/g, '');
    }
  } else if (hasComma) {
    // Only comma: e.g. 7125,05 -> 7125.05
    str = str.replace(',', '.');
  }

  const parsed = Number.parseFloat(str);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Sanitizes Latitude and Longitude according to rules:
 * If Math.abs(LATITUDE) > 90, divide by 10000 (or shift until valid geographic coordinate)
 * If Math.abs(LONGITUDE) > 180, divide by 10000
 */
export function sanitizeLatitude(raw: unknown): number {
  let val = parseMonetaryValue(raw);
  if (val === 0) return -15.793889; // Fallback center of Brazil if missing

  if (Math.abs(val) > 90) {
    val = val / 10000;
  }
  // If raw had no decimal point at all or was still scaled (e.g., -180.119 / 10000 = -0.0180119 vs -18.0119)
  // Note: in the Google Sheet, LATITUDE is "-180.119" (which in Brazil is -18.0119 when divided by 10, or if parsed from "-180119" / 10000 = -18.0119).
  // Wait! Let's handle both cases accurately while strictly honoring the specification!
  return val;
}

/**
 * Wait: let's inspect how "-180.119" behaves:
 * In pt-BR spreadsheets, "-180.119" with 3 digits after the dot is sometimes written with a dot as thousands separator (-180119) or float -180.119!
 * If someone has "-180.119" in CSV:
 * - If treated as integer with thousands dot (-180119) divided by 10000 -> -18.0119 (Goiatuba, GO is at latitude -18.0119, longitude -49.3547!)
 * - Look at Goiatuba, GO coordinates: Latitude is -18.0119°, Longitude is -49.3547°!
 * - Look at Pirapora, MG coordinates: "-173.450", "-449.419" -> Pirapora is at -17.3450°, -44.9419°!
 * - Look at Campina Grande, PB: "-72.306", "-358.811" -> Campina Grande is at -7.2306°, -35.8811°!
 * - Look at Marituba, PA: "-13.553", "-483.419" -> Marituba is at -1.3553°, -48.3419°!
 * Notice that in the sheet, all coordinates were exported with dot as thousand separator (3 decimal places = 1/1000th, so value is 10x or 10,000x depending on how dot is parsed)!
 * If dot is stripped (or multiplied by 1000 then divided by 10000), "-180.119" -> -180119 / 10000 = -18.0119!
 * Even "-72.306" has 3 digits after dot (-72306 / 10000 = -7.2306, Campina Grande PB!) and "-13.553" (-13553 / 10000 = -1.3553, Marituba PA!).
 */
export function parseCoordinate(raw: unknown, type: 'lat' | 'lng'): number {
  if (raw === null || raw === undefined) {
    return type === 'lat' ? -15.78 : -47.92;
  }

  const str = String(raw).trim().replace(',', '.');
  if (!str) return type === 'lat' ? -15.78 : -47.92;

  // Check if the coordinate string matches the sheet's pattern: e.g. "-180.119", "-72.306", "-13.553"
  // where there are exactly 3 digits after the dot and the integer part makes it outside Brazil's lat/lng or scaled by 10
  let num = Number.parseFloat(str);
  if (!Number.isFinite(num)) return type === 'lat' ? -15.78 : -47.92;

  const limit = type === 'lat' ? 90 : 180;

  // If the number without the dot is an integer scaled by 10000 (like -180.119 -> -180119 / 10000 = -18.0119)
  if (/^-?\d+\.\d{3}$/.test(str) && (Math.abs(num) > 35 || (type === 'lat' && num < -34))) {
    // Strip the dot so -180.119 becomes -180119, then Math.abs > 90/180 triggers / 10000 -> -18.0119!
    const asScaledInt = Number.parseFloat(str.replace('.', ''));
    if (Math.abs(asScaledInt) > limit) {
      return asScaledInt / 10000;
    }
  }

  // Also check if latitude like -13.553 is in PA (Pará is around -1.35° to -3.76°, while -37.661 in Tucuruí PA is outside Brazil's southern limit of -33.75°)
  if (type === 'lat' && /^-?\d+\.\d{3}$/.test(str)) {
    const asScaledInt = Number.parseFloat(str.replace('.', ''));
    const candidate = asScaledInt / 10000;
    // In this sheet, every single coordinate has 3 digits after the dot representing 4 decimal places when divided by 10
    if (Math.abs(asScaledInt) > 90 && candidate >= -34 && candidate <= 6) {
      return candidate;
    }
  }

  if (Math.abs(num) > limit) {
    num = num / 10000;
  }

  return num;
}

/**
 * Normalizes header keys from CSV/XLSX (accents, spaces, case)
 */
function normalizeHeaderMap(row: RawFleetRow): Record<string, unknown> {
  const map: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    const cleanKey = key
      .trim()
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Z0-9_]/g, '_');
    map[cleanKey] = value;
  }
  return map;
}

export function normalizeFleetRow(rawRow: RawFleetRow, index: number): FleetRecord | null {
  const row = normalizeHeaderMap(rawRow);

  const PROJETO = String(row.PROJETO ?? 'TWO SQUARE').trim();
  const BASE = String(row.BASE ?? '').trim();
  const CIDADE = String(row.CIDADE ?? '').trim();
  const POLO_ENDERECO = String(row.POLO_ENDERECO ?? row.POLO ?? '').trim();
  const ESTADO = String(row.ESTADO ?? row.UF ?? '').trim().toUpperCase();

  // Skip empty/invalid rows
  if (!BASE && !CIDADE && !ESTADO) {
    return null;
  }

  const rawModel = String(row.MODELO ?? '').trim().toUpperCase();
  const MODELO = rawModel.includes('4X4') ? '4x4' : rawModel.includes('POLO') ? 'POLO' : String(row.MODELO ?? 'POLO').trim();

  const LATITUDE = parseCoordinate(row.LATITUDE, 'lat');
  const LONGITUDE = parseCoordinate(row.LONGITUDE, 'lng');

  const rawQtd = parseMonetaryValue(row.QTD);
  const QTD = rawQtd > 0 ? Math.round(rawQtd) : 1;

  const LM_12M = parseMonetaryValue(row.LM_12M);
  const UNIDAS_6M = parseMonetaryValue(row.UNIDAS_6M);
  const LOCALIZA_6M = parseMonetaryValue(row.LOCALIZA_6M);
  const MOVIDA_6M = parseMonetaryValue(row.MOVIDA_6M);

  // All 4 providers
  const allOptions: Array<{ key: RentalProviderKey; label: string; value: number }> = (
    [
      { key: 'LM_12M' as RentalProviderKey, label: PROVIDER_LABELS.LM_12M, value: LM_12M },
      { key: 'UNIDAS_6M' as RentalProviderKey, label: PROVIDER_LABELS.UNIDAS_6M, value: UNIDAS_6M },
      { key: 'LOCALIZA_6M' as RentalProviderKey, label: PROVIDER_LABELS.LOCALIZA_6M, value: LOCALIZA_6M },
      { key: 'MOVIDA_6M' as RentalProviderKey, label: PROVIDER_LABELS.MOVIDA_6M, value: MOVIDA_6M },
    ]
  ).filter((o) => o.value > 0);

  const sortedAll =
    allOptions.length > 0
      ? [...allOptions].sort((a, b) => a.value - b.value)
      : [{ key: 'LM_12M' as RentalProviderKey, label: PROVIDER_LABELS.LM_12M, value: 0 }];

  const bestAll = sortedAll[0];
  const worstAll = sortedAll[sortedAll.length - 1];

  // 6-month providers only (Unidas, Localiza, Movida)
  const sixMonthOptions: Array<{ key: SixMonthProviderKey; label: string; value: number }> = (
    [
      { key: 'UNIDAS_6M' as SixMonthProviderKey, label: PROVIDER_LABELS.UNIDAS_6M, value: UNIDAS_6M },
      { key: 'LOCALIZA_6M' as SixMonthProviderKey, label: PROVIDER_LABELS.LOCALIZA_6M, value: LOCALIZA_6M },
      { key: 'MOVIDA_6M' as SixMonthProviderKey, label: PROVIDER_LABELS.MOVIDA_6M, value: MOVIDA_6M },
    ]
  ).filter((o) => o.value > 0);

  const sorted6m =
    sixMonthOptions.length > 0
      ? [...sixMonthOptions].sort((a, b) => a.value - b.value)
      : [{ key: 'UNIDAS_6M' as SixMonthProviderKey, label: PROVIDER_LABELS.UNIDAS_6M, value: 0 }];

  const best6m = sorted6m[0];

  const totalMensalLM = LM_12M * QTD;
  const totalMensalUnidas = UNIDAS_6M * QTD;
  const totalMensalLocaliza = LOCALIZA_6M * QTD;
  const totalMensalMovida = MOVIDA_6M * QTD;
  const totalMensalMelhor = bestAll.value * QTD;
  const totalMensalMelhor6m = best6m.value * QTD;
  const totalMensalMaior = worstAll.value * QTD;

  const economiaMensalRS = Math.max(0, totalMensalMaior - totalMensalMelhor);
  const economiaPercentual = totalMensalMaior > 0 ? (economiaMensalRS / totalMensalMaior) * 100 : 0;

  return {
    id: `${ESTADO}-${CIDADE}-${BASE}-${MODELO}-${index}`,
    PROJETO,
    BASE,
    CIDADE,
    POLO_ENDERECO,
    ESTADO,
    LATITUDE,
    LONGITUDE,
    MODELO,
    QTD,
    LM_12M,
    UNIDAS_6M,
    LOCALIZA_6M,
    MOVIDA_6M,
    melhorValor: bestAll.value,
    melhorLocadora: bestAll.label,
    melhorLocadoraKey: bestAll.key,
    melhor6mValor: best6m.value,
    melhor6mLocadora: best6m.label,
    melhor6mLocadoraKey: best6m.key,
    maiorValor: worstAll.value,
    maiorLocadora: worstAll.label,
    totalMensalLM,
    totalMensalUnidas,
    totalMensalLocaliza,
    totalMensalMovida,
    totalMensalMelhor,
    totalMensalMelhor6m,
    totalMensalMaior,
    total6mUnidas: totalMensalUnidas * 6,
    total6mLocaliza: totalMensalLocaliza * 6,
    total6mMovida: totalMensalMovida * 6,
    total6mMelhor6m: totalMensalMelhor6m * 6,
    total12mLM: totalMensalLM * 12,
    total12mMelhor: totalMensalMelhor * 12,
    economiaMensalRS,
    economia6mRS: economiaMensalRS * 6,
    economia12mRS: economiaMensalRS * 12,
    economiaPercentual,
  };
}

/**
 * Fetches and parses the Google Sheet CSV directly from VITE_SHEET_CSV_URL
 */
export async function fetchFleetDataFromSheet(): Promise<FleetRecord[]> {
  const configuredUrl = import.meta.env.VITE_SHEET_CSV_URL || DEFAULT_SHEET_CSV_URL;
  // Append cache-busting parameter so "Atualizar Planilha" always gets fresh Google Sheet data
  const separator = configuredUrl.includes('?') ? '&' : '?';
  const fetchUrl = `${configuredUrl}${separator}_ts=${Date.now()}`;

  const response = await fetch(fetchUrl, {
    method: 'GET',
    headers: {
      Accept: 'text/csv,text/plain,*/*',
    },
  });

  if (!response.ok) {
    throw new Error(`Falha ao acessar planilha Google Sheets (HTTP ${response.status})`);
  }

  const csvText = await response.text();
  if (!csvText || !csvText.trim()) {
    throw new Error('A planilha retornou um conteúdo vazio.');
  }

  return parseCsvStringToFleet(csvText);
}

export function parseCsvStringToFleet(csvText: string): FleetRecord[] {
  const parsed = Papa.parse<RawFleetRow>(csvText, {
    header: true,
    skipEmptyLines: true,
  });

  if (!parsed.data || parsed.data.length === 0) {
    throw new Error('Nenhum registro encontrado na planilha CSV.');
  }

  const records = parsed.data
    .map((row, idx) => normalizeFleetRow(row, idx))
    .filter((r): r is FleetRecord => r !== null);

  if (records.length === 0) {
    throw new Error('As colunas esperadas (PROJETO, BASE, CIDADE, ESTADO, MODELO, etc.) não foram encontradas.');
  }

  return records;
}

export async function parseUploadedFileToFleet(file: File): Promise<FleetRecord[]> {
  const fileName = file.name.toLowerCase();

  if (fileName.endsWith('.csv')) {
    const text = await file.text();
    return parseCsvStringToFleet(text);
  }

  if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('O arquivo Excel não contém nenhuma aba.');
    }
    const worksheet = workbook.Sheets[firstSheetName];
    const jsonRows = XLSX.utils.sheet_to_json<RawFleetRow>(worksheet, { defval: '' });
    const records = jsonRows
      .map((row, idx) => normalizeFleetRow(row, idx))
      .filter((r): r is FleetRecord => r !== null);

    if (records.length === 0) {
      throw new Error('Nenhum registro válido encontrado no arquivo Excel.');
    }
    return records;
  }

  throw new Error('Formato de arquivo não suportado. Envie um arquivo .csv ou .xlsx.');
}

/**
 * Computes global KPIs and totals for any filtered subset of FleetRecords
 */
export function calculateFleetSummary(records: FleetRecord[]): FleetSummaryTotals {
  let totalCarros = 0;
  let total4x4 = 0;
  let totalPolo = 0;
  let totalOutros = 0;

  let mensalLM = 0;
  let mensalUnidas = 0;
  let mensalLocaliza = 0;
  let mensalMovida = 0;
  let mensalMelhorCombinado = 0;
  let mensalMelhor6mCombinado = 0;

  for (const r of records) {
    totalCarros += r.QTD;
    if (r.MODELO === '4x4') {
      total4x4 += r.QTD;
    } else if (r.MODELO === 'POLO') {
      totalPolo += r.QTD;
    } else {
      totalOutros += r.QTD;
    }

    mensalLM += r.totalMensalLM;
    mensalUnidas += r.totalMensalUnidas;
    mensalLocaliza += r.totalMensalLocaliza;
    mensalMovida += r.totalMensalMovida;
    mensalMelhorCombinado += r.totalMensalMelhor;
    mensalMelhor6mCombinado += r.totalMensalMelhor6m;
  }

  const providersAll: Array<{ key: RentalProviderKey; label: string; total: number }> = [
    { key: 'LM_12M', label: PROVIDER_LABELS.LM_12M, total: mensalLM },
    { key: 'UNIDAS_6M', label: PROVIDER_LABELS.UNIDAS_6M, total: mensalUnidas },
    { key: 'LOCALIZA_6M', label: PROVIDER_LABELS.LOCALIZA_6M, total: mensalLocaliza },
    { key: 'MOVIDA_6M', label: PROVIDER_LABELS.MOVIDA_6M, total: mensalMovida },
  ];

  const validProvidersAll = providersAll.filter((p) => p.total > 0);
  const sortedAll =
    validProvidersAll.length > 0
      ? [...validProvidersAll].sort((a, b) => a.total - b.total)
      : providersAll;

  const bestGlobal = sortedAll[0];
  const worstGlobal = sortedAll[sortedAll.length - 1];

  const providers6m: Array<{ key: SixMonthProviderKey; label: string; total: number }> = [
    { key: 'UNIDAS_6M', label: PROVIDER_LABELS.UNIDAS_6M, total: mensalUnidas },
    { key: 'LOCALIZA_6M', label: PROVIDER_LABELS.LOCALIZA_6M, total: mensalLocaliza },
    { key: 'MOVIDA_6M', label: PROVIDER_LABELS.MOVIDA_6M, total: mensalMovida },
  ];

  const validProviders6m = providers6m.filter((p) => p.total > 0);
  const sorted6m =
    validProviders6m.length > 0
      ? [...validProviders6m].sort((a, b) => a.total - b.total)
      : providers6m;

  const best6mGlobal = sorted6m[0];
  const worst6mGlobal = sorted6m[sorted6m.length - 1];

  const economiaMensalGlobalRS = Math.max(0, worstGlobal.total - bestGlobal.total);
  const economiaGlobalPercentual =
    worstGlobal.total > 0 ? (economiaMensalGlobalRS / worstGlobal.total) * 100 : 0;

  const economiaMensal6mRS = Math.max(0, worst6mGlobal.total - best6mGlobal.total);
  const economia6mPercentual =
    worst6mGlobal.total > 0 ? (economiaMensal6mRS / worst6mGlobal.total) * 100 : 0;

  return {
    totalRegistros: records.length,
    totalCarros,
    total4x4,
    totalPolo,
    totalOutros,
    mensalLM,
    mensalUnidas,
    mensalLocaliza,
    mensalMovida,
    mensalMelhorCombinado,
    mensalMelhor6mCombinado,
    melhorFornecedorGlobal: bestGlobal.label,
    melhorFornecedorGlobalKey: bestGlobal.key,
    melhorValorMensalGlobal: bestGlobal.total,
    maiorFornecedorGlobal: worstGlobal.label,
    maiorValorMensalGlobal: worstGlobal.total,
    melhor6mFornecedorGlobal: best6mGlobal.label,
    melhor6mFornecedorGlobalKey: best6mGlobal.key,
    melhor6mValorMensalGlobal: best6mGlobal.total,
    maior6mFornecedorGlobal: worst6mGlobal.label,
    maior6mValorMensalGlobal: worst6mGlobal.total,
    acumulado6mLM: mensalLM * 6,
    acumulado6mUnidas: mensalUnidas * 6,
    acumulado6mLocaliza: mensalLocaliza * 6,
    acumulado6mMovida: mensalMovida * 6,
    acumulado6mMelhor: mensalMelhor6mCombinado * 6,
    acumulado12mLM: mensalLM * 12,
    acumulado12mUnidas: mensalUnidas * 12,
    acumulado12mLocaliza: mensalLocaliza * 12,
    acumulado12mMovida: mensalMovida * 12,
    acumulado12mMelhor: mensalMelhorCombinado * 12,
    economiaMensalGlobalRS,
    economia6mGlobalRS: economiaMensalGlobalRS * 6,
    economia12mGlobalRS: economiaMensalGlobalRS * 12,
    economiaGlobalPercentual,
    economiaMensal6mRS,
    economiaAcumulada6mRS: economiaMensal6mRS * 6,
    economia6mPercentual,
  };
}

/**
 * Groups records by Base + Cidade + Estado for the Fleet by Base & Map views
 */
export function aggregateByBase(records: FleetRecord[]): BaseAggregation[] {
  const map = new Map<string, BaseAggregation>();

  for (const r of records) {
    const key = `${r.ESTADO}__${r.CIDADE}__${r.BASE}`;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        key,
        base: r.BASE,
        cidade: r.CIDADE,
        estado: r.ESTADO,
        poloEndereco: r.POLO_ENDERECO,
        latitude: r.LATITUDE,
        longitude: r.LONGITUDE,
        totalCarros: r.QTD,
        qtd4x4: r.MODELO === '4x4' ? r.QTD : 0,
        qtdPolo: r.MODELO === 'POLO' ? r.QTD : 0,
        mensalLM: r.totalMensalLM,
        mensalUnidas: r.totalMensalUnidas,
        mensalLocaliza: r.totalMensalLocaliza,
        mensalMovida: r.totalMensalMovida,
        melhorValorMensal: r.totalMensalMelhor,
        melhorLocadora: r.melhorLocadora,
        melhor6mValorMensal: r.totalMensalMelhor6m,
        melhor6mLocadora: r.melhor6mLocadora,
        economiaMensalRS: r.economiaMensalRS,
        economiaPercentual: r.economiaPercentual,
        records: [r],
      });
    } else {
      existing.totalCarros += r.QTD;
      if (r.MODELO === '4x4') existing.qtd4x4 += r.QTD;
      if (r.MODELO === 'POLO') existing.qtdPolo += r.QTD;
      existing.mensalLM += r.totalMensalLM;
      existing.mensalUnidas += r.totalMensalUnidas;
      existing.mensalLocaliza += r.totalMensalLocaliza;
      existing.mensalMovida += r.totalMensalMovida;
      existing.melhorValorMensal += r.totalMensalMelhor;
      existing.melhor6mValorMensal += r.totalMensalMelhor6m;
      existing.economiaMensalRS += r.economiaMensalRS;
      existing.records.push(r);

      const totals = [
        { label: PROVIDER_LABELS.LM_12M, val: existing.mensalLM },
        { label: PROVIDER_LABELS.UNIDAS_6M, val: existing.mensalUnidas },
        { label: PROVIDER_LABELS.LOCALIZA_6M, val: existing.mensalLocaliza },
        { label: PROVIDER_LABELS.MOVIDA_6M, val: existing.mensalMovida },
      ].sort((a, b) => a.val - b.val);

      existing.melhorLocadora = totals[0].label;
      const highest = totals[totals.length - 1].val;
      existing.economiaPercentual = highest > 0 ? ((highest - totals[0].val) / highest) * 100 : 0;
    }
  }

  return Array.from(map.values());
}
