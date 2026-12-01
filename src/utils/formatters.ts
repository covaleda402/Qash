import type {
  Category,
  CategoryBreakdownItem,
  CurrencyCode,
  LoanInterestMode,
  Transaction,
} from '../types/models';

const CURRENCY_CONFIG: Record<CurrencyCode, { symbol: string; locale: string }> = {
  COP: { symbol: '$', locale: 'es-CO' },
  USD: { symbol: 'US$', locale: 'en-US' },
  EUR: { symbol: '€', locale: 'es-ES' },
};

export function formatCurrency(amount: number, currency: CurrencyCode = 'COP'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const { symbol } = CURRENCY_CONFIG[currency] ?? CURRENCY_CONFIG.COP;
  const absFormatted = Math.round(Math.abs(safe))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return safe < 0 ? `-${symbol}${absFormatted}` : `${symbol}${absFormatted}`;
}

export function parseAmountInput(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('-')) {
    return 0;
  }
  let normalized = trimmed.replace(/[^\d.,]/g, '');
  if (!normalized) {
    return 0;
  }

  const hasComma = normalized.includes(',');
  const hasDot = normalized.includes('.');

  if (hasComma && hasDot) {
    if (normalized.lastIndexOf(',') > normalized.lastIndexOf('.')) {
      normalized = normalized.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = normalized.replace(/,/g, '');
    }
  } else if (hasComma) {
    const parts = normalized.split(',');
    if (parts.length === 2 && parts[1].length === 3 && parts[0].length > 0) {
      normalized = normalized.replace(',', '');
    } else {
      normalized = normalized.replace(',', '.');
    }
  } else if (hasDot) {
    const parts = normalized.split('.');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && parts[0].length > 0)) {
      normalized = normalized.replace(/\./g, '');
    }
  }

  const parsed = Number.parseFloat(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 0;
  }
  return Math.round(parsed);
}

export function formatShortDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${day}/${month}/${year} · ${hours}:${minutes}`;
}

export function calculateLoanTotal(
  principal: number,
  mode: LoanInterestMode,
  rateOrFixed: number = 0,
): number {
  const base = Math.max(0, Number.isFinite(principal) ? principal : 0);
  const val = Math.max(0, Number.isFinite(rateOrFixed) ? rateOrFixed : 0);
  if (mode === 'porcentaje') {
    return Math.round(base + (base * val) / 100);
  }
  if (mode === 'fijo') {
    return Math.round(base + val);
  }
  return Math.round(base);
}

export function buildExpenseBreakdown(
  transactions: Transaction[],
  categories: Category[],
): CategoryBreakdownItem[] {
  const expenses = transactions.filter((t) => t.tipo === 'gasto');
  const grandTotal = expenses.reduce((sum, t) => sum + t.monto, 0);
  if (grandTotal <= 0) {
    return [];
  }

  const byCategory = new Map<string, number>();
  for (const tx of expenses) {
    byCategory.set(tx.categoria_id, (byCategory.get(tx.categoria_id) ?? 0) + tx.monto);
  }

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const items: CategoryBreakdownItem[] = [];

  for (const [catId, total] of byCategory.entries()) {
    const categoria = categoryMap.get(catId) ?? {
      id: catId,
      nombre: 'Otros',
      tipo: 'gasto' as const,
      icono: 'pricetag-outline',
      color: '#64748B',
    };
    items.push({
      categoria,
      total,
      porcentaje: Math.round((total / grandTotal) * 100),
    });
  }

  return items.sort((a, b) => b.total - a.total);
}
