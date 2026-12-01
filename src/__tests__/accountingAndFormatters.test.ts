import {
  applyLoanPayment,
  computeAccountingSummary,
  filterTransactionsList,
  isValidSnapshot,
} from '../modules/shared/qashAccounting';
import { createInitialSeedSnapshot } from '../modules/shared/seedData';
import {
  buildExpenseBreakdown,
  calculateLoanTotal,
  formatCurrency,
  parseAmountInput,
} from '../utils/formatters';

describe('Formatters y cálculos financieros de Qash', () => {
  test('formatea monedas COP, USD, EUR, cero, NaN y negativos correctamente', () => {
    expect(formatCurrency(150000, 'COP')).toBe('$150.000');
    expect(formatCurrency(-25000, 'COP')).toBe('-$25.000');
    expect(formatCurrency(1200, 'USD')).toBe('US$1.200');
    expect(formatCurrency(850, 'EUR')).toBe('€850');
    expect(formatCurrency(Number.NaN, 'COP')).toBe('$0');
  });

  test('parseAmountInput normaliza formatos colombianos, internacionales y rechaza inválidos', () => {
    expect(parseAmountInput('25.000')).toBe(25000);
    expect(parseAmountInput('$ 120.500')).toBe(120500);
    expect(parseAmountInput('1.234,56')).toBe(1235);
    expect(parseAmountInput('1,234.56')).toBe(1235);
    expect(parseAmountInput('')).toBe(0);
    expect(parseAmountInput('-5000')).toBe(0);
    expect(parseAmountInput('abc')).toBe(0);
  });

  test('calculateLoanTotal soporta sin interés, porcentaje y valor fijo', () => {
    expect(calculateLoanTotal(100000, 'ninguno', 15)).toBe(100000);
    expect(calculateLoanTotal(100000, 'porcentaje', 10)).toBe(110000);
    expect(calculateLoanTotal(100000, 'fijo', 18000)).toBe(118000);
    expect(calculateLoanTotal(-5000, 'porcentaje', 10)).toBe(0);
  });
});

describe('Motor contable y reglas de negocio', () => {
  test('préstamos por cobrar pendientes NO inflan el saldo disponible hasta recibir abonos', () => {
    const snap = createInitialSeedSnapshot('2026-12-01T12:00:00.000Z');
    const summary = computeAccountingSummary(snap);

    expect(summary.total_ingresos).toBe(1800000);
    expect(summary.total_gastos).toBe(131500);
    expect(summary.saldo_ahorro).toBe(360000);
    expect(summary.total_por_cobrar).toBe(60000);
    expect(summary.total_por_pagar).toBe(40000);
    expect(summary.saldo_disponible).toBe(1298500);
  });

  test('applyLoanPayment actualiza estado de pendiente a abonado y saldado', () => {
    const snap = createInitialSeedSnapshot();
    const loan = snap.loans[0];

    const partial = applyLoanPayment(loan, snap.loanPayments, {
      id: 'p-2',
      prestamo_id: loan.id,
      monto_abonado: 20000,
      fecha_abono: new Date().toISOString(),
    });
    expect(partial.estado).toBe('abonado');
    expect(partial.saldo_pendiente).toBe(40000);

    const settled = applyLoanPayment(loan, snap.loanPayments, {
      id: 'p-3',
      prestamo_id: loan.id,
      monto_abonado: 60000,
      fecha_abono: new Date().toISOString(),
    });
    expect(settled.estado).toBe('saldado');
    expect(settled.saldo_pendiente).toBe(0);
  });

  test('computeAccountingSummary refleja traslados adicionales a metas y préstamos por_pagar con interés', () => {
    const snap = createInitialSeedSnapshot();
    snap.savingsGoals[0].monto_actual += 100000; // excede ahorro_desde_ingresos en 100k
    snap.loans.push({
      id: 'loan-pay-interest',
      usuario_id: 'user-1',
      tipo: 'por_pagar',
      contacto_nombre: 'Banco Amigo',
      monto_inicial: 50000,
      modo_interes: 'fijo',
      tasa_o_valor_interes: 5000,
      total_a_pagar: 55000,
      saldo_pendiente: 55000,
      estado: 'pendiente',
      fecha_creacion: new Date().toISOString(),
    });

    const summary = computeAccountingSummary(snap);
    expect(summary.saldo_ahorro).toBe(460000);
    expect(summary.total_por_pagar).toBe(95000);
    // +50k prestamo recibido - 100k traslado extra a meta
    expect(summary.saldo_disponible).toBe(1248500);
  });

  test('filterTransactionsList busca por descripción y ubicación opcional', () => {
    const snap = createInitialSeedSnapshot();
    const byLocation = filterTransactionsList(snap.transactions, { query: 'D1' });
    expect(byLocation).toHaveLength(1);
    expect(byLocation[0].ubicacion).toBe('D1');

    const onlyIncome = filterTransactionsList(snap.transactions, { tipo: 'ingreso' });
    expect(onlyIncome).toHaveLength(1);
  });

  test('buildExpenseBreakdown calcula porcentajes ordenados de mayor a menor y maneja lista vacía', () => {
    const snap = createInitialSeedSnapshot();
    const breakdown = buildExpenseBreakdown(snap.transactions, snap.categories);
    expect(breakdown[0].categoria.nombre).toBe('Servicios');
    const sumPct = breakdown.reduce((acc, item) => acc + item.porcentaje, 0);
    expect(sumPct).toBeGreaterThanOrEqual(99);
    expect(sumPct).toBeLessThanOrEqual(101);

    expect(buildExpenseBreakdown([], snap.categories)).toEqual([]);
  });

  test('isValidSnapshot valida estructura y rechaza datos corruptos', () => {
    const valid = createInitialSeedSnapshot();
    expect(isValidSnapshot(valid)).toBe(true);
    expect(isValidSnapshot({ profile: { id: 'x' } })).toBe(false);
    expect(isValidSnapshot(null)).toBe(false);
  });
});
