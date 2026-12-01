import type {
  AccountingSummary,
  Category,
  Loan,
  LoanDirection,
  LoanInterestMode,
  LoanPayment,
  PendingNotificationItem,
  QashSnapshot,
  SavingsGoal,
  Transaction,
  TransactionOrigin,
  TransactionType,
  UserProfile,
} from './models';

export interface CreateTransactionInput {
  categoria_id: string;
  monto: number;
  tipo: TransactionType;
  descripcion: string;
  ubicacion?: string;
  fecha_registro?: string;
  origen?: TransactionOrigin;
  /** Monto exacto o porcentaje (0..100) destinado a ahorro si tipo === 'ingreso' */
  ahorro_asignado?: number;
}

export interface CreateLoanInput {
  tipo: LoanDirection;
  contacto_nombre: string;
  monto_inicial: number;
  modo_interes: LoanInterestMode;
  tasa_o_valor_interes?: number;
  fecha_pactada?: string;
  observaciones?: string;
}

export interface RegisterLoanPaymentInput {
  prestamo_id: string;
  monto_abonado: number;
  nota?: string;
  fecha_abono?: string;
}

export interface CreateSavingsGoalInput {
  titulo: string;
  monto_objetivo: number;
  monto_actual?: number;
  fecha_limite?: string;
  icono?: string;
  color?: string;
}

export interface CreateCategoryInput {
  nombre: string;
  tipo: TransactionType;
  icono: string;
  color: string;
}

export interface TransactionFilters {
  query?: string;
  tipo?: TransactionType | 'todos';
  categoria_id?: string;
  desde?: string;
  hasta?: string;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export interface IQashStoreActions {
  addTransaction: (input: CreateTransactionInput) => Transaction;
  deleteTransaction: (id: string) => void;
  addLoan: (input: CreateLoanInput) => Loan;
  registerLoanPayment: (input: RegisterLoanPaymentInput) => ActionResult & { payment?: LoanPayment };
  settleLoan: (loanId: string, nota?: string) => void;
  addSavingsGoal: (input: CreateSavingsGoalInput) => SavingsGoal;
  contributeToGoal: (goalId: string, amount: number) => ActionResult;
  deleteSavingsGoal: (goalId: string) => void;
  addCategory: (input: CreateCategoryInput) => Category;
  deleteCategory: (categoryId: string) => ActionResult;
  updateProfile: (patch: Partial<UserProfile>) => void;
  confirmPendingNotification: (
    notificationId: string,
    categoria_id: string,
    ubicacion?: string,
  ) => Transaction | null;
  dismissPendingNotification: (notificationId: string) => void;
  simulateIncomingNotification: (
    item: Omit<PendingNotificationItem, 'id' | 'fecha_detectada'>,
  ) => PendingNotificationItem;
  exportAsJson: () => string;
  exportAsCsv: () => string;
  resetDemoData: () => void;
}

export interface IQashContextValue extends QashSnapshot, IQashStoreActions {
  hydrated: boolean;
  summary: AccountingSummary;
  filterTransactions: (filters: TransactionFilters) => Transaction[];
  getPaymentsForLoan: (loanId: string) => LoanPayment[];
}
