import type {
  AccountingSummary,
  Loan,
  LoanPayment,
  QashSnapshot,
  Transaction,
} from '../../types/models';
import type { TransactionFilters } from '../../types/services';

/**
 * Adaptador temporal de cálculos para Módulo B.
 * Se mantiene bajo src/modules/shared/ para evitar colisiones con src/services/accounting/ (Módulo A).
 */
export function isValidSnapshot(value: unknown): value is QashSnapshot {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<QashSnapshot>;
  return Boolean(
    candidate.profile &&
      typeof candidate.profile.id === 'string' &&
      typeof candidate.profile.nombre === 'string' &&
      Array.isArray(candidate.categories) &&
      Array.isArray(candidate.transactions) &&
      Array.isArray(candidate.loans) &&
      Array.isArray(candidate.loanPayments) &&
      Array.isArray(candidate.savingsGoals) &&
      Array.isArray(candidate.pendingNotifications),
  );
}

/**
 * Calcula el resumen financiero garantizando que los prestamos por cobrar
 * pendientes NO inflen el saldo disponible hasta registrar abonos o saldarlos.
 */
export function computeAccountingSummary(snapshot: QashSnapshot): AccountingSummary {
  let total_ingresos = 0;
  let total_gastos = 0;
  let ahorro_desde_ingresos = 0;

  for (const tx of snapshot.transactions) {
    if (tx.tipo === 'ingreso') {
      total_ingresos += tx.monto;
      ahorro_desde_ingresos += Math.min(tx.monto, Math.max(0, tx.ahorro_asignado ?? 0));
    } else {
      total_gastos += tx.monto;
    }
  }

  const paymentsByLoan = new Map<string, number>();
  for (const payment of snapshot.loanPayments) {
    paymentsByLoan.set(
      payment.prestamo_id,
      (paymentsByLoan.get(payment.prestamo_id) ?? 0) + payment.monto_abonado,
    );
  }

  let netLoansCash = 0;
  let total_por_cobrar = 0;
  let total_por_pagar = 0;

  for (const loan of snapshot.loans) {
    const paid = paymentsByLoan.get(loan.id) ?? 0;
    if (loan.tipo === 'por_cobrar') {
      // El dinero prestado salio de caja; solo regresa conforme llegan abonos.
      netLoansCash += -loan.monto_inicial + paid;
      if (loan.estado !== 'saldado') {
        total_por_cobrar += loan.saldo_pendiente;
      }
    } else {
      // Deuda recibida sumo al efectivo y disminuye al pagarse.
      netLoansCash += loan.monto_inicial - paid;
      if (loan.estado !== 'saldado') {
        total_por_pagar += loan.saldo_pendiente;
      }
    }
  }

  const totalEnMetas = snapshot.savingsGoals.reduce((acc, g) => acc + g.monto_actual, 0);
  // Si el usuario aporta a metas por encima de lo reservado automaticamente,
  // ese excedente se traslada desde el saldo disponible al fondo de ahorro.
  const trasladosAdicionales = Math.max(0, totalEnMetas - ahorro_desde_ingresos);
  const saldo_ahorro = ahorro_desde_ingresos + trasladosAdicionales;
  const saldo_disponible =
    total_ingresos - ahorro_desde_ingresos - total_gastos + netLoansCash - trasladosAdicionales;

  return {
    saldo_disponible,
    saldo_ahorro,
    total_ingresos,
    total_gastos,
    total_por_cobrar,
    total_por_pagar,
  };
}

export function applyLoanPayment(
  loan: Loan,
  existingPayments: LoanPayment[],
  newPayment: LoanPayment,
): Loan {
  const totalPaid =
    existingPayments
      .filter((p) => p.prestamo_id === loan.id)
      .reduce((sum, p) => sum + p.monto_abonado, 0) + newPayment.monto_abonado;

  const saldo_pendiente = Math.max(0, Math.round(loan.total_a_pagar - totalPaid));
  const estado: Loan['estado'] =
    saldo_pendiente === 0 ? 'saldado' : totalPaid > 0 ? 'abonado' : 'pendiente';

  return {
    ...loan,
    saldo_pendiente,
    estado,
  };
}

export function filterTransactionsList(
  transactions: Transaction[],
  filters: TransactionFilters,
): Transaction[] {
  const query = filters.query?.trim().toLowerCase() ?? '';

  return transactions
    .filter((tx) => {
      if (filters.tipo && filters.tipo !== 'todos' && tx.tipo !== filters.tipo) {
        return false;
      }
      if (filters.categoria_id && tx.categoria_id !== filters.categoria_id) {
        return false;
      }
      if (filters.desde && tx.fecha_registro < filters.desde) {
        return false;
      }
      if (filters.hasta && tx.fecha_registro > filters.hasta) {
        return false;
      }
      if (query) {
        const desc = tx.descripcion.toLowerCase();
        const loc = (tx.ubicacion ?? '').toLowerCase();
        return desc.includes(query) || loc.includes(query);
      }
      return true;
    })
    .sort((a, b) => new Date(b.fecha_registro).getTime() - new Date(a.fecha_registro).getTime());
}
