import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  applyLoanPayment,
  computeAccountingSummary,
  filterTransactionsList,
  isValidSnapshot,
} from '../modules/shared/qashAccounting';
import { createInitialSeedSnapshot } from '../modules/shared/seedData';
import type {
  Category,
  Loan,
  LoanPayment,
  PendingNotificationItem,
  QashSnapshot,
  SavingsGoal,
  Transaction,
  UserProfile,
} from '../types/models';
import type {
  ActionResult,
  CreateCategoryInput,
  CreateLoanInput,
  CreateSavingsGoalInput,
  CreateTransactionInput,
  IQashContextValue,
  RegisterLoanPaymentInput,
  TransactionFilters,
} from '../types/services';
import { calculateLoanTotal } from '../utils/formatters';

const STORAGE_KEY = '@qash_snapshot_v1';

const QashContext = createContext<IQashContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export const QashProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [snapshot, setSnapshot] = useState<QashSnapshot>(() => createInitialSeedSnapshot());
  const [hydrated, setHydrated] = useState(false);
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw && active) {
          const parsed: unknown = JSON.parse(raw);
          if (isValidSnapshot(parsed)) {
            setSnapshot(parsed);
          }
        }
      } catch {
        // Si los datos en disco estan corruptos, conservamos el seed seguro.
      } finally {
        if (active) {
          setHydrated(true);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const persist = useCallback((updater: (prev: QashSnapshot) => QashSnapshot) => {
    setSnapshot((prev) => {
      const next = updater(prev);
      snapshotRef.current = next;
      writeQueueRef.current = writeQueueRef.current
        .then(() => AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)))
        .catch(() => {});
      return next;
    });
  }, []);

  const addTransaction = useCallback(
    (input: CreateTransactionInput): Transaction => {
      const monto = Math.max(0, Math.round(input.monto));
      const ahorro =
        input.tipo === 'ingreso'
          ? Math.min(monto, Math.max(0, Math.round(input.ahorro_asignado ?? 0)))
          : undefined;

      const tx: Transaction = {
        id: makeId('tx'),
        usuario_id: snapshotRef.current.profile.id,
        categoria_id: input.categoria_id,
        monto,
        tipo: input.tipo,
        descripcion: input.descripcion.trim() || (input.tipo === 'ingreso' ? 'Ingreso' : 'Gasto'),
        ubicacion: input.ubicacion?.trim() || undefined,
        fecha_registro: input.fecha_registro ?? new Date().toISOString(),
        origen: input.origen ?? 'manual',
        ahorro_asignado: ahorro,
      };

      persist((prev) => ({
        ...prev,
        transactions: [tx, ...prev.transactions],
      }));
      return tx;
    },
    [persist],
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
      }));
    },
    [persist],
  );

  const addLoan = useCallback(
    (input: CreateLoanInput): Loan => {
      const rateOrFixed = input.tasa_o_valor_interes ?? 0;
      const total_a_pagar = calculateLoanTotal(input.monto_inicial, input.modo_interes, rateOrFixed);

      const loan: Loan = {
        id: makeId('loan'),
        usuario_id: snapshotRef.current.profile.id,
        tipo: input.tipo,
        contacto_nombre: input.contacto_nombre.trim(),
        monto_inicial: Math.round(input.monto_inicial),
        modo_interes: input.modo_interes,
        tasa_o_valor_interes: rateOrFixed,
        total_a_pagar,
        saldo_pendiente: total_a_pagar,
        estado: 'pendiente',
        fecha_creacion: new Date().toISOString(),
        fecha_pactada: input.fecha_pactada?.trim() || undefined,
        observaciones: input.observaciones?.trim() || undefined,
      };

      persist((prev) => ({
        ...prev,
        loans: [loan, ...prev.loans],
      }));
      return loan;
    },
    [persist],
  );

  const registerLoanPayment = useCallback(
    (input: RegisterLoanPaymentInput): ActionResult & { payment?: LoanPayment } => {
      const currentLoan = snapshotRef.current.loans.find((l) => l.id === input.prestamo_id);
      if (!currentLoan) {
        return { ok: false, error: 'Préstamo no encontrado.' };
      }
      if (currentLoan.estado === 'saldado' || currentLoan.saldo_pendiente <= 0) {
        return { ok: false, error: 'Este préstamo ya está saldado.' };
      }

      const amount = Math.round(input.monto_abonado);
      if (amount <= 0) {
        return { ok: false, error: 'Ingresa un abono válido mayor a 0.' };
      }
      if (amount > currentLoan.saldo_pendiente) {
        return {
          ok: false,
          error: 'El abono no puede superar el saldo pendiente.',
        };
      }

      const payment: LoanPayment = {
        id: makeId('pay'),
        prestamo_id: input.prestamo_id,
        monto_abonado: amount,
        fecha_abono: input.fecha_abono ?? new Date().toISOString(),
        nota: input.nota?.trim() || undefined,
      };

      persist((prev) => ({
        ...prev,
        loanPayments: [payment, ...prev.loanPayments],
        loans: prev.loans.map((loan) =>
          loan.id === input.prestamo_id
            ? applyLoanPayment(loan, prev.loanPayments, payment)
            : loan,
        ),
      }));
      return { ok: true, payment };
    },
    [persist],
  );

  const settleLoan = useCallback(
    (loanId: string, nota?: string) => {
      persist((prev) => {
        const target = prev.loans.find((l) => l.id === loanId);
        if (!target || target.estado === 'saldado' || target.saldo_pendiente <= 0) {
          return prev;
        }
        const payment: LoanPayment = {
          id: makeId('pay'),
          prestamo_id: loanId,
          monto_abonado: target.saldo_pendiente,
          fecha_abono: new Date().toISOString(),
          nota: nota?.trim() || 'Devolución total / préstamo saldado',
        };
        return {
          ...prev,
          loanPayments: [payment, ...prev.loanPayments],
          loans: prev.loans.map((loan) =>
            loan.id === loanId ? applyLoanPayment(loan, prev.loanPayments, payment) : loan,
          ),
        };
      });
    },
    [persist],
  );

  const addSavingsGoal = useCallback(
    (input: CreateSavingsGoalInput): SavingsGoal => {
      const goal: SavingsGoal = {
        id: makeId('goal'),
        usuario_id: snapshotRef.current.profile.id,
        titulo: input.titulo.trim(),
        monto_objetivo: Math.max(1, Math.round(input.monto_objetivo)),
        monto_actual: Math.max(0, Math.round(input.monto_actual ?? 0)),
        fecha_limite: input.fecha_limite?.trim() || undefined,
        icono: input.icono ?? 'sparkles-outline',
        color: input.color ?? '#10B981',
      };
      persist((prev) => ({
        ...prev,
        savingsGoals: [goal, ...prev.savingsGoals],
      }));
      return goal;
    },
    [persist],
  );

  const contributeToGoal = useCallback(
    (goalId: string, amount: number): ActionResult => {
      const safeAmount = Math.round(amount);
      if (safeAmount <= 0) {
        return { ok: false, error: 'Ingresa un monto válido mayor a 0.' };
      }

      const currentSummary = computeAccountingSummary(snapshotRef.current);
      if (safeAmount > currentSummary.saldo_disponible) {
        return {
          ok: false,
          error: 'El aporte supera tu saldo disponible actual.',
        };
      }

      persist((prev) => ({
        ...prev,
        savingsGoals: prev.savingsGoals.map((goal) =>
          goal.id === goalId
            ? { ...goal, monto_actual: goal.monto_actual + safeAmount }
            : goal,
        ),
      }));
      return { ok: true };
    },
    [persist],
  );

  const deleteSavingsGoal = useCallback(
    (goalId: string) => {
      persist((prev) => ({
        ...prev,
        savingsGoals: prev.savingsGoals.filter((g) => g.id !== goalId),
      }));
    },
    [persist],
  );

  const addCategory = useCallback(
    (input: CreateCategoryInput): Category => {
      const category: Category = {
        id: makeId('cat'),
        nombre: input.nombre.trim(),
        tipo: input.tipo,
        icono: input.icono,
        color: input.color,
      };
      persist((prev) => ({
        ...prev,
        categories: [...prev.categories, category],
      }));
      return category;
    },
    [persist],
  );

  const deleteCategory = useCallback(
    (categoryId: string): ActionResult => {
      const current = snapshotRef.current;
      const target = current.categories.find((c) => c.id === categoryId);
      if (!target) {
        return { ok: false, error: 'Categoría no encontrada.' };
      }

      const sameTypeRemaining = current.categories.filter(
        (c) => c.tipo === target.tipo && c.id !== categoryId,
      );
      if (sameTypeRemaining.length === 0) {
        return {
          ok: false,
          error: `Debe quedar al menos una categoría de ${target.tipo}.`,
        };
      }

      const fallbackCategoryId = sameTypeRemaining[0].id;
      persist((prev) => ({
        ...prev,
        categories: prev.categories.filter((c) => c.id !== categoryId),
        transactions: prev.transactions.map((tx) =>
          tx.categoria_id === categoryId ? { ...tx, categoria_id: fallbackCategoryId } : tx,
        ),
      }));
      return { ok: true };
    },
    [persist],
  );

  const updateProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      persist((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...patch },
      }));
    },
    [persist],
  );

  const confirmPendingNotification = useCallback(
    (notificationId: string, categoria_id: string, ubicacion?: string): Transaction | null => {
      const current = snapshotRef.current;
      const item = current.pendingNotifications.find((n) => n.id === notificationId);
      if (!item) return null;

      const tx: Transaction = {
        id: makeId('tx'),
        usuario_id: current.profile.id,
        categoria_id,
        monto: item.monto,
        tipo: item.tipo,
        descripcion: `${item.app_origen.toUpperCase()}: ${item.comercio_o_contacto ?? 'Movimiento detectado'}`,
        ubicacion: ubicacion?.trim() || item.comercio_o_contacto,
        fecha_registro: item.fecha_detectada,
        origen: 'notificacion',
        ahorro_asignado:
          item.tipo === 'ingreso'
            ? Math.round((item.monto * current.profile.porcentaje_ahorro_default) / 100)
            : undefined,
      };

      persist((prev) => ({
        ...prev,
        transactions: [tx, ...prev.transactions],
        pendingNotifications: prev.pendingNotifications.filter((n) => n.id !== notificationId),
      }));
      return tx;
    },
    [persist],
  );

  const dismissPendingNotification = useCallback(
    (notificationId: string) => {
      persist((prev) => ({
        ...prev,
        pendingNotifications: prev.pendingNotifications.filter((n) => n.id !== notificationId),
      }));
    },
    [persist],
  );

  const simulateIncomingNotification = useCallback(
    (item: Omit<PendingNotificationItem, 'id' | 'fecha_detectada'>): PendingNotificationItem => {
      const created: PendingNotificationItem = {
        ...item,
        id: makeId('notif'),
        fecha_detectada: new Date().toISOString(),
      };
      persist((prev) => ({
        ...prev,
        pendingNotifications: [created, ...prev.pendingNotifications],
      }));
      return created;
    },
    [persist],
  );

  const exportAsJson = useCallback(() => JSON.stringify(snapshot, null, 2), [snapshot]);

  const exportAsCsv = useCallback(() => {
    const header =
      'id,fecha_registro,tipo,categoria_id,monto,descripcion,ubicacion,origen,ahorro_asignado';
    const escape = (v: string | number | undefined) => {
      const str = v === undefined ? '' : String(v);
      return `"${str.replace(/"/g, '""')}"`;
    };
    const rows = snapshot.transactions.map((t) =>
      [
        escape(t.id),
        escape(t.fecha_registro),
        escape(t.tipo),
        escape(t.categoria_id),
        escape(t.monto),
        escape(t.descripcion),
        escape(t.ubicacion),
        escape(t.origen),
        escape(t.ahorro_asignado ?? 0),
      ].join(','),
    );
    return [header, ...rows].join('\n');
  }, [snapshot.transactions]);

  const resetDemoData = useCallback(() => {
    const fresh = createInitialSeedSnapshot();
    snapshotRef.current = fresh;
    setSnapshot(fresh);
    writeQueueRef.current = writeQueueRef.current
      .then(() => AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(fresh)))
      .catch(() => {});
  }, []);

  const summary = useMemo(() => computeAccountingSummary(snapshot), [snapshot]);

  const filterTransactions = useCallback(
    (filters: TransactionFilters) => filterTransactionsList(snapshot.transactions, filters),
    [snapshot.transactions],
  );

  const getPaymentsForLoan = useCallback(
    (loanId: string) =>
      snapshot.loanPayments
        .filter((p) => p.prestamo_id === loanId)
        .sort((a, b) => new Date(b.fecha_abono).getTime() - new Date(a.fecha_abono).getTime()),
    [snapshot.loanPayments],
  );

  const value = useMemo<IQashContextValue>(
    () => ({
      ...snapshot,
      hydrated,
      summary,
      addTransaction,
      deleteTransaction,
      addLoan,
      registerLoanPayment,
      settleLoan,
      addSavingsGoal,
      contributeToGoal,
      deleteSavingsGoal,
      addCategory,
      deleteCategory,
      updateProfile,
      confirmPendingNotification,
      dismissPendingNotification,
      simulateIncomingNotification,
      exportAsJson,
      exportAsCsv,
      resetDemoData,
      filterTransactions,
      getPaymentsForLoan,
    }),
    [
      snapshot,
      hydrated,
      summary,
      addTransaction,
      deleteTransaction,
      addLoan,
      registerLoanPayment,
      settleLoan,
      addSavingsGoal,
      contributeToGoal,
      deleteSavingsGoal,
      addCategory,
      deleteCategory,
      updateProfile,
      confirmPendingNotification,
      dismissPendingNotification,
      simulateIncomingNotification,
      exportAsJson,
      exportAsCsv,
      resetDemoData,
      filterTransactions,
      getPaymentsForLoan,
    ],
  );

  return <QashContext.Provider value={value}>{children}</QashContext.Provider>;
};

export function useQash(): IQashContextValue {
  const ctx = useContext(QashContext);
  if (!ctx) {
    throw new Error('useQash debe usarse dentro de QashProvider');
  }
  return ctx;
}
