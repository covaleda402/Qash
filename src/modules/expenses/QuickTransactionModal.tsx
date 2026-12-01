import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PrimaryButton } from '../../components/PrimaryButton';
import { useQash } from '../../context/QashProvider';
import { radii, spacing, typography, type ThemeColors } from '../../styles/theme';
import { useAppTheme } from '../../styles/useAppTheme';
import type { TransactionType } from '../../types/models';
import { formatCurrency, formatShortDate, parseAmountInput } from '../../utils/formatters';

interface QuickTransactionModalProps {
  visible: boolean;
  initialType?: TransactionType;
  onClose: () => void;
}

export const QuickTransactionModal: React.FC<QuickTransactionModalProps> = ({
  visible,
  initialType = 'gasto',
  onClose,
}) => {
  const { categories, profile, addTransaction } = useQash();
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [tipo, setTipo] = useState<TransactionType>(initialType);
  const [montoRaw, setMontoRaw] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [ubicacion, setUbicacion] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [fechaIso, setFechaIso] = useState(() => new Date().toISOString());
  const [editingDate, setEditingDate] = useState(false);
  const [savingsPercent, setSavingsPercent] = useState(profile.porcentaje_ahorro_default);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.tipo === tipo),
    [categories, tipo],
  );

  useEffect(() => {
    if (visible) {
      setTipo(initialType);
      setMontoRaw('');
      setDescripcion('');
      setUbicacion('');
      setFechaIso(new Date().toISOString());
      setEditingDate(false);
      setSavingsPercent(profile.porcentaje_ahorro_default);
      setErrorMsg(null);
    }
  }, [visible, initialType, profile.porcentaje_ahorro_default]);

  useEffect(() => {
    if (filteredCategories.length > 0 && !filteredCategories.some((c) => c.id === categoriaId)) {
      setCategoriaId(filteredCategories[0].id);
    }
  }, [filteredCategories, categoriaId, tipo]);

  const parsedAmount = parseAmountInput(montoRaw);
  const savingsAmount =
    tipo === 'ingreso' ? Math.round((parsedAmount * savingsPercent) / 100) : 0;
  const availableNet = Math.max(0, parsedAmount - savingsAmount);

  const handleSave = () => {
    if (parsedAmount <= 0) {
      setErrorMsg('Ingresa un monto válido mayor a 0.');
      return;
    }
    if (!categoriaId) {
      setErrorMsg('Selecciona una categoría.');
      return;
    }

    const parsedDate = new Date(fechaIso);
    const validDateIso = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();

    addTransaction({
      categoria_id: categoriaId,
      monto: parsedAmount,
      tipo,
      descripcion: descripcion.trim() || (tipo === 'gasto' ? 'Gasto rápido' : 'Ingreso registrado'),
      ubicacion: ubicacion.trim() || undefined,
      fecha_registro: validDateIso,
      origen: 'manual',
      ahorro_asignado: tipo === 'ingreso' ? savingsAmount : undefined,
    });
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Registro Rápido</Text>
            <Pressable onPress={onClose} accessibilityLabel="Cerrar modal">
              <Ionicons name="close" size={24} color={colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.formBody}>
            <View style={styles.segmentRow}>
              <Pressable
                onPress={() => setTipo('gasto')}
                style={[styles.segmentBtn, tipo === 'gasto' && styles.segmentExpense]}
                testID="modal-type-expense"
              >
                <Text style={[styles.segmentText, tipo === 'gasto' && styles.segmentTextActive]}>
                  Gasto
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setTipo('ingreso')}
                style={[styles.segmentBtn, tipo === 'ingreso' && styles.segmentIncome]}
                testID="modal-type-income"
              >
                <Text style={[styles.segmentText, tipo === 'ingreso' && styles.segmentTextActive]}>
                  Ingreso
                </Text>
              </Pressable>
            </View>

            <Text style={styles.fieldLabel}>Monto ({profile.moneda})</Text>
            <TextInput
              value={montoRaw}
              onChangeText={(val) => {
                setMontoRaw(val);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Ej. 25000"
              placeholderTextColor={colors.textMuted}
              keyboardType="numeric"
              style={styles.amountInput}
              testID="quick-amount-input"
            />
            {parsedAmount > 0 && (
              <Text style={styles.formattedPreview}>
                Valor: {formatCurrency(parsedAmount, profile.moneda)}
              </Text>
            )}

            <Text style={styles.fieldLabel}>¿En qué?</Text>
            <View style={styles.catGrid}>
              {filteredCategories.map((cat) => {
                const active = categoriaId === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => setCategoriaId(cat.id)}
                    style={[
                      styles.catPill,
                      active && { borderColor: cat.color, backgroundColor: colors.surfaceMuted },
                    ]}
                  >
                    <Ionicons
                      name={cat.icono as keyof typeof Ionicons.glyphMap}
                      size={16}
                      color={cat.color}
                    />
                    <Text style={styles.catPillText}>{cat.nombre}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Descripción / Concepto</Text>
            <TextInput
              value={descripcion}
              onChangeText={setDescripcion}
              placeholder={tipo === 'gasto' ? 'Ej. Almuerzo, pasajes...' : 'Ej. Pago proyecto...'}
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              testID="quick-desc-input"
            />

            <Text style={styles.fieldLabel}>Dónde (Opcional)</Text>
            <TextInput
              value={ubicacion}
              onChangeText={setUbicacion}
              placeholder="Ej. D1, Supermercado, SENA, Nequi..."
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              testID="quick-location-input"
            />

            <View style={styles.dateRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Fecha y hora automática</Text>
                {editingDate ? (
                  <TextInput
                    value={fechaIso}
                    onChangeText={setFechaIso}
                    placeholder="YYYY-MM-DDTHH:mm:ss.sssZ"
                    placeholderTextColor={colors.textMuted}
                    style={styles.input}
                  />
                ) : (
                  <Text style={styles.autoDateValue}>{formatShortDate(fechaIso)}</Text>
                )}
              </View>
              <Pressable onPress={() => setEditingDate((prev) => !prev)}>
                <Text style={styles.editLink}>{editingDate ? 'Listo' : 'Editar'}</Text>
              </Pressable>
            </View>

            {tipo === 'ingreso' && (
              <View style={styles.savingsBox}>
                <Text style={styles.fieldLabel}>Distribución automática a Ahorro</Text>
                <View style={styles.pctRow}>
                  {[0, 10, 20, 30, 50].map((pct) => (
                    <Pressable
                      key={pct}
                      onPress={() => setSavingsPercent(pct)}
                      style={[
                        styles.pctChip,
                        savingsPercent === pct && styles.pctChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.pctText,
                          savingsPercent === pct && styles.pctTextActive,
                        ]}
                      >
                        {pct}%
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <View style={styles.splitPreview}>
                  <Text style={styles.splitLine}>
                    Ahorro ({savingsPercent}%):{' '}
                    <Text style={{ color: colors.savings, fontWeight: '700' }}>
                      {formatCurrency(savingsAmount, profile.moneda)}
                    </Text>
                  </Text>
                  <Text style={styles.splitLine}>
                    Disponible:{' '}
                    <Text style={{ color: colors.primary, fontWeight: '700' }}>
                      {formatCurrency(availableNet, profile.moneda)}
                    </Text>
                  </Text>
                </View>
              </View>
            )}

            {errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

            <View style={styles.footerBtns}>
              <PrimaryButton label="Cancelar" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
              <PrimaryButton
                label={tipo === 'gasto' ? 'Guardar Gasto' : 'Guardar Ingreso'}
                variant="primary"
                onPress={handleSave}
                style={{ flex: 1 }}
                testID="quick-save-btn"
              />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: colors.backdrop,
      justifyContent: 'flex-end',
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
      borderTopWidth: 1,
      borderColor: colors.border,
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
    formBody: {
      gap: spacing.md,
      paddingBottom: spacing.lg,
    },
    segmentRow: {
      flexDirection: 'row',
      backgroundColor: colors.background,
      borderRadius: radii.md,
      padding: 4,
      gap: 4,
    },
    segmentBtn: {
      flex: 1,
      paddingVertical: spacing.sm,
      borderRadius: radii.sm,
      alignItems: 'center',
    },
    segmentExpense: {
      backgroundColor: colors.expenseSoft,
      borderWidth: 1,
      borderColor: colors.expense,
    },
    segmentIncome: {
      backgroundColor: colors.incomeSoft,
      borderWidth: 1,
      borderColor: colors.income,
    },
    segmentText: {
      ...typography.h3,
      color: colors.textSecondary,
    },
    segmentTextActive: {
      color: colors.textPrimary,
    },
    fieldLabel: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    amountInput: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.md,
      padding: spacing.md,
      color: colors.textPrimary,
      fontSize: 22,
      fontWeight: '700',
    },
    formattedPreview: {
      ...typography.caption,
      color: colors.primary,
      fontWeight: '700',
    },
    catGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    catPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radii.pill,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    catPillText: {
      ...typography.caption,
      color: colors.textPrimary,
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
    dateRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
      backgroundColor: colors.background,
      padding: spacing.md,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.borderSoft,
    },
    autoDateValue: {
      ...typography.h3,
      color: colors.textPrimary,
      marginTop: 2,
    },
    editLink: {
      ...typography.caption,
      color: colors.accent,
      fontWeight: '700',
    },
    savingsBox: {
      backgroundColor: colors.background,
      borderRadius: radii.md,
      padding: spacing.md,
      gap: spacing.sm,
      borderWidth: 1,
      borderColor: colors.borderSoft,
    },
    pctRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      flexWrap: 'wrap',
    },
    pctChip: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      borderRadius: radii.pill,
      borderWidth: 1,
      borderColor: colors.border,
    },
    pctChipActive: {
      backgroundColor: colors.savingsSoft,
      borderColor: colors.savings,
    },
    pctText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    pctTextActive: {
      color: colors.savings,
      fontWeight: '700',
    },
    splitPreview: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    splitLine: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    errorText: {
      ...typography.caption,
      color: colors.expense,
      fontWeight: '600',
    },
    footerBtns: {
      flexDirection: 'row',
      gap: spacing.md,
      marginTop: spacing.sm,
    },
  });
