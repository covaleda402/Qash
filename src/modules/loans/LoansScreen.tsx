import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { EmptyState } from '../../components/EmptyState';
import { PrimaryButton } from '../../components/PrimaryButton';
import { QashCard } from '../../components/QashCard';
import { StatusBadge } from '../../components/StatusBadge';
import { useQash } from '../../context/QashProvider';
import { radii, spacing, typography, type ThemeColors } from '../../styles/theme';
import { useAppTheme } from '../../styles/useAppTheme';
import type { Loan, LoanDirection, LoanInterestMode, LoanStatus } from '../../types/models';
import {
  calculateLoanTotal,
  formatCurrency,
  formatShortDate,
  parseAmountInput,
} from '../../utils/formatters';

export const LoansScreen: React.FC = () => {
  const {
    loans,
    summary,
    profile,
    addLoan,
    registerLoanPayment,
    settleLoan,
    getPaymentsForLoan,
  } = useQash();
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [directionFilter, setDirectionFilter] = useState<'todos' | LoanDirection>('todos');
  const [statusFilter, setStatusFilter] = useState<'todos' | LoanStatus>('todos');

  const [createOpen, setCreateOpen] = useState(false);
  const [tipo, setTipo] = useState<LoanDirection>('por_cobrar');
  const [contacto, setContacto] = useState('');
  const [montoRaw, setMontoRaw] = useState('');
  const [modoInteres, setModoInteres] = useState<LoanInterestMode>('ninguno');
  const [interesRaw, setInteresRaw] = useState('');
  const [fechaPactada, setFechaPactada] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  const [paymentTarget, setPaymentTarget] = useState<Loan | null>(null);
  const [abonoRaw, setAbonoRaw] = useState('');
  const [abonoNota, setAbonoNota] = useState('');
  const [abonoError, setAbonoError] = useState<string | null>(null);

  const filteredLoans = useMemo(
    () =>
      loans.filter((loan) => {
        if (directionFilter !== 'todos' && loan.tipo !== directionFilter) return false;
        if (statusFilter !== 'todos' && loan.estado !== statusFilter) return false;
        return true;
      }),
    [loans, directionFilter, statusFilter],
  );

  const parsedPrincipal = parseAmountInput(montoRaw);
  const parsedInterestVal = Number.parseFloat(interesRaw.replace(',', '.')) || 0;
  const previewTotal = calculateLoanTotal(parsedPrincipal, modoInteres, parsedInterestVal);

  const handleCreateLoan = () => {
    if (!contacto.trim()) {
      setCreateError('Ingresa el nombre de la persona.');
      return;
    }
    if (parsedPrincipal <= 0) {
      setCreateError('Ingresa un monto válido mayor a 0.');
      return;
    }

    addLoan({
      tipo,
      contacto_nombre: contacto,
      monto_inicial: parsedPrincipal,
      modo_interes: modoInteres,
      tasa_o_valor_interes: modoInteres === 'ninguno' ? 0 : Math.max(0, parsedInterestVal),
      fecha_pactada: fechaPactada.trim() || undefined,
      observaciones: observaciones.trim() || undefined,
    });

    setContacto('');
    setMontoRaw('');
    setInteresRaw('');
    setFechaPactada('');
    setObservaciones('');
    setModoInteres('ninguno');
    setCreateError(null);
    setCreateOpen(false);
  };

  const handleConfirmPayment = () => {
    if (!paymentTarget) return;
    const amount = parseAmountInput(abonoRaw);
    const result = registerLoanPayment({
      prestamo_id: paymentTarget.id,
      monto_abonado: amount,
      nota: abonoNota.trim() || undefined,
    });
    if (!result.ok) {
      setAbonoError(result.error ?? 'No se pudo registrar el abono.');
      return;
    }
    setPaymentTarget(null);
    setAbonoRaw('');
    setAbonoNota('');
    setAbonoError(null);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Préstamos y Cartera</Text>
          <Text style={styles.subtitle}>
            Control de dinero prestado, intereses opcionales y devoluciones
          </Text>
        </View>
        <PrimaryButton
          label="+ Nuevo"
          onPress={() => setCreateOpen(true)}
          testID="loans-new-btn"
        />
      </View>

      <View style={styles.summaryRow}>
        <QashCard style={styles.summaryHalf}>
          <Text style={styles.summaryLabel}>Por Cobrar</Text>
          <Text style={[styles.summaryValue, { color: colors.accent }]}>
            {formatCurrency(summary.total_por_cobrar, profile.moneda)}
          </Text>
          <Text style={styles.summaryHint}>No infla saldo disponible</Text>
        </QashCard>
        <QashCard style={styles.summaryHalf}>
          <Text style={styles.summaryLabel}>Por Pagar</Text>
          <Text style={[styles.summaryValue, { color: colors.warning }]}>
            {formatCurrency(summary.total_por_pagar, profile.moneda)}
          </Text>
          <Text style={styles.summaryHint}>Deudas pendientes</Text>
        </QashCard>
      </View>

      <View style={styles.filterRow}>
        {([
          ['todos', 'Todos'],
          ['por_cobrar', 'Por Cobrar'],
          ['por_pagar', 'Por Pagar'],
        ] as const).map(([key, label]) => (
          <Pressable
            key={key}
            onPress={() => setDirectionFilter(key)}
            style={[styles.pill, directionFilter === key && styles.pillActive]}
          >
            <Text style={[styles.pillText, directionFilter === key && styles.pillTextActive]}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.filterRow}>
        {([
          ['todos', 'Todos estados'],
          ['pendiente', 'Pendiente'],
          ['abonado', 'Abonado'],
          ['saldado', 'Saldado'],
        ] as const).map(([key, label]) => (
          <Pressable
            key={key}
            onPress={() => setStatusFilter(key)}
            style={[styles.pillSmall, statusFilter === key && styles.pillSmallActive]}
          >
            <Text style={styles.pillSmallText}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {filteredLoans.length === 0 ? (
        <QashCard>
          <EmptyState
            icon="people-outline"
            title="No hay préstamos en esta vista"
            subtitle="Registra un préstamo por cobrar o por pagar con el botón + Nuevo."
          />
        </QashCard>
      ) : (
        <View style={styles.list}>
          {filteredLoans.map((loan) => {
            const payments = getPaymentsForLoan(loan.id);
            const paidAmount = Math.max(0, loan.total_a_pagar - loan.saldo_pendiente);
            const progressPct =
              loan.total_a_pagar > 0
                ? Math.min(100, Math.round((paidAmount / loan.total_a_pagar) * 100))
                : 100;

            const statusTone =
              loan.estado === 'saldado'
                ? 'success'
                : loan.estado === 'abonado'
                  ? 'info'
                  : 'warning';

            return (
              <QashCard key={loan.id} style={styles.loanCard}>
                <View style={styles.loanHeader}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.loanTitleRow}>
                      <Text style={styles.loanPerson}>{loan.contacto_nombre}</Text>
                      <StatusBadge
                        label={loan.tipo === 'por_cobrar' ? 'Por Cobrar' : 'Por Pagar'}
                        tone={loan.tipo === 'por_cobrar' ? 'info' : 'warning'}
                      />
                    </View>
                    <Text style={styles.loanMeta}>
                      Capital: {formatCurrency(loan.monto_inicial, profile.moneda)}
                      {loan.modo_interes !== 'ninguno'
                        ? ` · Interés (${loan.modo_interes === 'porcentaje' ? `${loan.tasa_o_valor_interes}%` : formatCurrency(loan.tasa_o_valor_interes, profile.moneda)})`
                        : ' · Sin interés'}
                    </Text>
                  </View>
                  <StatusBadge label={loan.estado.toUpperCase()} tone={statusTone} />
                </View>

                <View style={styles.amountsBox}>
                  <View>
                    <Text style={styles.boxCaption}>Total acordado</Text>
                    <Text style={styles.boxValue}>
                      {formatCurrency(loan.total_a_pagar, profile.moneda)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.boxCaption}>Saldo pendiente</Text>
                    <Text
                      style={[
                        styles.boxValue,
                        { color: loan.saldo_pendiente === 0 ? colors.income : colors.textPrimary },
                      ]}
                    >
                      {formatCurrency(loan.saldo_pendiente, profile.moneda)}
                    </Text>
                  </View>
                </View>

                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${progressPct}%`,
                        backgroundColor:
                          loan.estado === 'saldado' ? colors.income : colors.accent,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.progressText}>
                  {progressPct}% recuperado / pagado
                  {loan.fecha_pactada ? ` · Fecha pactada: ${loan.fecha_pactada}` : ''}
                </Text>

                {loan.observaciones && (
                  <Text style={styles.notesText}>Nota: {loan.observaciones}</Text>
                )}

                {payments.length > 0 && (
                  <View style={styles.paymentsList}>
                    <Text style={styles.paymentsTitle}>Historial de abonos ({payments.length}):</Text>
                    {payments.slice(0, 3).map((p) => (
                      <Text key={p.id} style={styles.paymentItem}>
                        • {formatCurrency(p.monto_abonado, profile.moneda)} ·{' '}
                        {formatShortDate(p.fecha_abono)}
                        {p.nota ? ` (${p.nota})` : ''}
                      </Text>
                    ))}
                  </View>
                )}

                {loan.estado !== 'saldado' && (
                  <View style={styles.loanActions}>
                    <PrimaryButton
                      label="Registrar Abono"
                      variant="secondary"
                      onPress={() => {
                        setPaymentTarget(loan);
                        setAbonoRaw('');
                        setAbonoNota('');
                        setAbonoError(null);
                      }}
                      style={{ flex: 1 }}
                      testID={`loan-pay-btn-${loan.id}`}
                    />
                    <PrimaryButton
                      label="Marcar Saldado"
                      variant="primary"
                      onPress={() => settleLoan(loan.id)}
                      style={{ flex: 1 }}
                      testID={`loan-settle-btn-${loan.id}`}
                    />
                  </View>
                )}
              </QashCard>
            );
          })}
        </View>
      )}

      <Modal visible={createOpen} animationType="slide" transparent onRequestClose={() => setCreateOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Nuevo Préstamo</Text>
              <Pressable onPress={() => setCreateOpen(false)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.modalBody} showsVerticalScrollIndicator={false}>
              <View style={styles.segmentRow}>
                <Pressable
                  onPress={() => setTipo('por_cobrar')}
                  style={[styles.segBtn, tipo === 'por_cobrar' && styles.segActiveInfo]}
                >
                  <Text style={styles.segText}>Presté dinero (Por cobrar)</Text>
                </Pressable>
                <Pressable
                  onPress={() => setTipo('por_pagar')}
                  style={[styles.segBtn, tipo === 'por_pagar' && styles.segActiveWarn]}
                >
                  <Text style={styles.segText}>Me prestaron (Por pagar)</Text>
                </Pressable>
              </View>

              <Text style={styles.label}>A nombre de quién</Text>
              <TextInput
                value={contacto}
                onChangeText={setContacto}
                placeholder="Ej. Juan Pérez"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
                testID="loan-person-input"
              />

              <Text style={styles.label}>Monto ({profile.moneda})</Text>
              <TextInput
                value={montoRaw}
                onChangeText={setMontoRaw}
                placeholder="Ej. 100000"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
                style={styles.input}
                testID="loan-amount-input"
              />

              <Text style={styles.label}>Cálculo de Interés (Opcional)</Text>
              <View style={styles.filterRow}>
                {([
                  ['ninguno', 'Sin interés'],
                  ['porcentaje', '% Porcentaje'],
                  ['fijo', 'Monto fijo'],
                ] as const).map(([mode, label]) => (
                  <Pressable
                    key={mode}
                    onPress={() => setModoInteres(mode)}
                    style={[styles.pillSmall, modoInteres === mode && styles.pillSmallActive]}
                  >
                    <Text style={styles.pillSmallText}>{label}</Text>
                  </Pressable>
                ))}
              </View>

              {modoInteres !== 'ninguno' && (
                <>
                  <Text style={styles.label}>
                    {modoInteres === 'porcentaje' ? 'Tasa de interés (%)' : 'Interés fijo acordado'}
                  </Text>
                  <TextInput
                    value={interesRaw}
                    onChangeText={setInteresRaw}
                    placeholder={modoInteres === 'porcentaje' ? 'Ej. 10' : 'Ej. 15000'}
                    placeholderTextColor={colors.textMuted}
                    keyboardType="numeric"
                    style={styles.input}
                    testID="loan-interest-input"
                  />
                </>
              )}

              {parsedPrincipal > 0 && (
                <View style={styles.previewBox}>
                  <Text style={styles.previewLabel}>Total a devolver:</Text>
                  <Text style={styles.previewAmount}>
                    {formatCurrency(previewTotal, profile.moneda)}
                  </Text>
                </View>
              )}

              <Text style={styles.label}>Fecha pactada (Opcional)</Text>
              <TextInput
                value={fechaPactada}
                onChangeText={setFechaPactada}
                placeholder="Ej. 2026-12-30"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
              />

              <Text style={styles.label}>Observaciones (Opcional)</Text>
              <TextInput
                value={observaciones}
                onChangeText={setObservaciones}
                placeholder="Ej. Acuerdo por WhatsApp"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
              />

              {createError && <Text style={styles.errorText}>{createError}</Text>}

              <PrimaryButton
                label="Guardar Préstamo"
                onPress={handleCreateLoan}
                testID="loan-save-btn"
              />
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={Boolean(paymentTarget)}
        animationType="fade"
        transparent
        onRequestClose={() => setPaymentTarget(null)}
      >
        <View style={styles.backdropCenter}>
          <View style={styles.dialog}>
            <Text style={styles.sheetTitle}>
              Registrar Abono — {paymentTarget?.contacto_nombre}
            </Text>
            <Text style={styles.subtitle}>
              Saldo pendiente:{' '}
              {formatCurrency(paymentTarget?.saldo_pendiente ?? 0, profile.moneda)}
            </Text>
            <TextInput
              value={abonoRaw}
              onChangeText={(val) => {
                setAbonoRaw(val);
                if (abonoError) setAbonoError(null);
              }}
              placeholder="Monto del abono"
              placeholderTextColor={colors.textMuted}
              keyboardType="numeric"
              style={styles.input}
              testID="loan-abono-input"
            />
            <TextInput
              value={abonoNota}
              onChangeText={setAbonoNota}
              placeholder="Nota opcional (ej. Transferencia Nequi)"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
            {abonoError && <Text style={styles.errorText}>{abonoError}</Text>}
            <View style={styles.loanActions}>
              <PrimaryButton
                label="Cancelar"
                variant="secondary"
                onPress={() => setPaymentTarget(null)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                label="Confirmar Abono"
                variant="primary"
                onPress={handleConfirmPayment}
                style={{ flex: 1 }}
                testID="loan-abono-confirm-btn"
              />
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      padding: spacing.lg,
      paddingBottom: 110,
      gap: spacing.md,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
    },
    title: {
      ...typography.h1,
      color: colors.textPrimary,
    },
    subtitle: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    summaryRow: {
      flexDirection: 'row',
      gap: spacing.md,
    },
    summaryHalf: {
      flex: 1,
      gap: 4,
    },
    summaryLabel: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    summaryValue: {
      ...typography.h2,
    },
    summaryHint: {
      ...typography.micro,
      color: colors.textMuted,
    },
    filterRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    pill: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radii.pill,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    pillActive: {
      backgroundColor: colors.primarySoft,
      borderColor: colors.primary,
    },
    pillText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    pillTextActive: {
      color: colors.primary,
      fontWeight: '700',
    },
    pillSmall: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      borderRadius: radii.pill,
      borderWidth: 1,
      borderColor: colors.border,
    },
    pillSmallActive: {
      backgroundColor: colors.surfaceMuted,
      borderColor: colors.accent,
    },
    pillSmallText: {
      ...typography.micro,
      color: colors.textPrimary,
    },
    list: {
      gap: spacing.md,
    },
    loanCard: {
      gap: spacing.sm,
    },
    loanHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: spacing.sm,
    },
    loanTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      flexWrap: 'wrap',
    },
    loanPerson: {
      ...typography.h2,
      color: colors.textPrimary,
    },
    loanMeta: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: 2,
    },
    amountsBox: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      backgroundColor: colors.background,
      padding: spacing.md,
      borderRadius: radii.md,
    },
    boxCaption: {
      ...typography.micro,
      color: colors.textMuted,
    },
    boxValue: {
      ...typography.h3,
      color: colors.textPrimary,
      marginTop: 2,
    },
    progressTrack: {
      height: 8,
      backgroundColor: colors.surfaceMuted,
      borderRadius: 4,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      borderRadius: 4,
    },
    progressText: {
      ...typography.micro,
      color: colors.textSecondary,
    },
    notesText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    paymentsList: {
      backgroundColor: colors.background,
      padding: spacing.sm,
      borderRadius: radii.sm,
      gap: 2,
    },
    paymentsTitle: {
      ...typography.micro,
      color: colors.textSecondary,
      marginBottom: 2,
    },
    paymentItem: {
      ...typography.caption,
      color: colors.textPrimary,
    },
    loanActions: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    backdrop: {
      flex: 1,
      backgroundColor: colors.backdrop,
      justifyContent: 'flex-end',
    },
    backdropCenter: {
      flex: 1,
      backgroundColor: colors.backdrop,
      justifyContent: 'center',
      padding: spacing.lg,
    },
    sheet: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: radii.xl,
      borderTopRightRadius: radii.xl,
      padding: spacing.lg,
      maxHeight: '90%',
      width: '100%',
      maxWidth: 680,
      alignSelf: 'center',
    },
    dialog: {
      backgroundColor: colors.surface,
      borderRadius: radii.xl,
      padding: spacing.lg,
      gap: spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
      width: '100%',
      maxWidth: 460,
      alignSelf: 'center',
    },
    sheetHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.md,
    },
    sheetTitle: {
      ...typography.h2,
      color: colors.textPrimary,
    },
    modalBody: {
      gap: spacing.md,
      paddingBottom: spacing.lg,
    },
    segmentRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    segBtn: {
      flex: 1,
      padding: spacing.sm,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
    },
    segActiveInfo: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.accent,
    },
    segActiveWarn: {
      backgroundColor: colors.warningSoft,
      borderColor: colors.warning,
    },
    segText: {
      ...typography.caption,
      color: colors.textPrimary,
      fontWeight: '600',
      textAlign: 'center',
    },
    label: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    input: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.md,
      padding: spacing.md,
      color: colors.textPrimary,
      ...typography.body,
    },
    previewBox: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: colors.primarySoft,
      padding: spacing.md,
      borderRadius: radii.md,
    },
    previewLabel: {
      ...typography.caption,
      color: colors.textPrimary,
    },
    previewAmount: {
      ...typography.h2,
      color: colors.primary,
    },
    errorText: {
      ...typography.caption,
      color: colors.expense,
    },
  });
