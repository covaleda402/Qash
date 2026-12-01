import { Ionicons } from '@expo/vector-icons';
import { File, Paths } from 'expo-file-system';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Sharing from 'expo-sharing';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PrimaryButton } from '../../components/PrimaryButton';
import { QashCard } from '../../components/QashCard';
import { StatusBadge } from '../../components/StatusBadge';
import { useQash } from '../../context/QashProvider';
import { radii, spacing, typography, type ThemeColors } from '../../styles/theme';
import { useAppTheme } from '../../styles/useAppTheme';
import type { CurrencyCode, ThemeMode, TransactionType } from '../../types/models';

interface ProfileScreenProps {
  onLockNow: () => void;
}

const COLOR_SWATCHES = ['#059669', '#0284C7', '#F97316', '#7C3AED', '#EC4899', '#E11D48'];

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ onLockNow }) => {
  const {
    profile,
    categories,
    updateProfile,
    addCategory,
    deleteCategory,
    exportAsJson,
    exportAsCsv,
    resetDemoData,
  } = useQash();
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [nombre, setNombre] = useState(profile.nombre);
  const [email, setEmail] = useState(profile.email);
  const [pinCode, setPinCode] = useState(profile.pin_codigo ?? '1234');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);

  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<TransactionType>('gasto');
  const [catColor, setCatColor] = useState(COLOR_SWATCHES[0]);
  const [catError, setCatError] = useState<string | null>(null);

  const [exportPreview, setExportPreview] = useState<{ title: string; content: string } | null>(
    null,
  );
  const [biometricStatus, setBiometricStatus] = useState<string | null>(null);

  const validatePin = (raw: string): string | null => {
    const clean = raw.trim();
    if (!/^\d{4,6}$/.test(clean)) {
      return null;
    }
    return clean;
  };

  const handleSaveProfile = () => {
    if (profile.pin_habilitado) {
      const validPin = validatePin(pinCode);
      if (!validPin) {
        setPinError('El PIN debe tener entre 4 y 6 dígitos numéricos.');
        return;
      }
      setPinError(null);
      updateProfile({
        nombre: nombre.trim() || profile.nombre,
        email: email.trim() || profile.email,
        pin_codigo: validPin,
      });
    } else {
      updateProfile({
        nombre: nombre.trim() || profile.nombre,
        email: email.trim() || profile.email,
      });
    }
    setSavedMsg('Datos del perfil guardados localmente.');
    setTimeout(() => setSavedMsg(null), 2500);
  };

  const handleToggleBiometrics = async (enabled: boolean) => {
    if (!enabled) {
      updateProfile({ biometria_habilitada: false });
      setBiometricStatus(null);
      return;
    }
    if (Platform.OS === 'web') {
      updateProfile({ biometria_habilitada: true });
      setBiometricStatus('Biometría activada (en navegador web se usa PIN como respaldo).');
      return;
    }
    try {
      const compatible = await LocalAuthentication.hasHardwareAsync();
      if (!compatible) {
        updateProfile({ biometria_habilitada: false });
        setBiometricStatus('Este dispositivo no cuenta con sensor biométrico.');
        return;
      }
      updateProfile({ biometria_habilitada: true });
      setBiometricStatus('Biometría activada correctamente.');
    } catch {
      updateProfile({ biometria_habilitada: false });
      setBiometricStatus('No fue posible verificar el sensor biométrico.');
    }
  };

  const handleAddCategory = () => {
    if (!catName.trim()) {
      setCatError('Escribe un nombre para la categoría.');
      return;
    }
    setCatError(null);
    addCategory({
      nombre: catName,
      tipo: catType,
      icono: catType === 'gasto' ? 'pricetag-outline' : 'cash-outline',
      color: catColor,
    });
    setCatName('');
  };

  const handleDeleteCategory = (categoryId: string) => {
    const result = deleteCategory(categoryId);
    if (!result.ok) {
      setCatError(result.error ?? 'No se pudo eliminar la categoría.');
    } else {
      setCatError(null);
    }
  };

  const handleExport = async (kind: 'json' | 'csv') => {
    const content = kind === 'json' ? exportAsJson() : exportAsCsv();
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      try {
        const blob = new Blob([content], {
          type: kind === 'json' ? 'application/json' : 'text/csv;charset=utf-8;',
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `qash-respaldo.${kind}`;
        link.click();
        URL.revokeObjectURL(url);
      } catch {
        // Fallback al modal de vista previa
      }
    } else {
      try {
        const file = new File(Paths.cache, `qash-respaldo.${kind}`);
        file.create({ overwrite: true });
        file.write(content);
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(file.uri, {
            mimeType: kind === 'json' ? 'application/json' : 'text/csv',
          });
        }
      } catch {
        // Si falla el compartido del sistema, igual mostramos vista previa local
      }
    }
    setExportPreview({
      title: kind === 'json' ? 'Respaldo JSON Local' : 'Respaldo CSV Local',
      content,
    });
  };

  const activeTheme = profile.tema ?? 'claro';

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title}>Perfil y Preferencias</Text>
      <Text style={styles.subtitle}>
        Apariencia, datos de usuario, moneda base, categorías y privacidad local
      </Text>

      {/* Apariencia / Tema Claro & Oscuro */}
      <QashCard style={styles.card}>
        <Text style={styles.cardTitle}>Apariencia de Qash</Text>
        <Text style={styles.switchHint}>
          Elige el tema visual para la app web y móvil
        </Text>
        <View style={styles.rowGap}>
          {([
            ['claro', 'Tema Claro', 'sunny-outline'],
            ['oscuro', 'Tema Oscuro', 'moon-outline'],
          ] as Array<[ThemeMode, string, keyof typeof Ionicons.glyphMap]>).map(
            ([mode, label, icon]) => {
              const active = activeTheme === mode;
              return (
                <Pressable
                  key={mode}
                  onPress={() => updateProfile({ tema: mode })}
                  style={[styles.themeCardBtn, active && styles.themeCardBtnActive]}
                  testID={`profile-theme-${mode}`}
                >
                  <Ionicons
                    name={icon}
                    size={18}
                    color={active ? colors.primary : colors.textSecondary}
                  />
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {label}
                  </Text>
                </Pressable>
              );
            },
          )}
        </View>
      </QashCard>

      {/* Datos personales */}
      <QashCard style={styles.card}>
        <Text style={styles.cardTitle}>Perfil de Datos</Text>
        <Text style={styles.label}>Nombre completo</Text>
        <TextInput
          value={nombre}
          onChangeText={setNombre}
          style={styles.input}
          placeholderTextColor={colors.textMuted}
          testID="profile-name-input"
        />

        <Text style={styles.label}>Correo</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          style={styles.input}
          placeholderTextColor={colors.textMuted}
          keyboardType="email-address"
        />

        <Text style={styles.label}>Moneda base</Text>
        <View style={styles.rowGap}>
          {(['COP', 'USD', 'EUR'] as CurrencyCode[]).map((curr) => {
            const active = profile.moneda === curr;
            return (
              <Pressable
                key={curr}
                onPress={() => updateProfile({ moneda: curr })}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{curr}</Text>
              </Pressable>
            );
          })}
        </View>

        {savedMsg && <Text style={styles.successText}>{savedMsg}</Text>}
        <PrimaryButton label="Guardar Perfil" onPress={handleSaveProfile} testID="profile-save-btn" />
      </QashCard>

      {/* Seguridad y Notificaciones */}
      <QashCard style={styles.card}>
        <Text style={styles.cardTitle}>Privacidad y Notificaciones (Gratis)</Text>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>Bloqueo por PIN local</Text>
            <Text style={styles.switchHint}>Protege el acceso a tus finanzas al abrir Qash</Text>
          </View>
          <Switch
            value={profile.pin_habilitado}
            onValueChange={(val) => {
              if (val) {
                const validPin = validatePin(pinCode);
                if (!validPin) {
                  setPinError('Define primero un PIN de 4 a 6 dígitos.');
                  return;
                }
                setPinError(null);
                updateProfile({ pin_habilitado: true, pin_codigo: validPin });
              } else {
                setPinError(null);
                updateProfile({ pin_habilitado: false });
              }
            }}
            trackColor={{ false: colors.surfaceMuted, true: colors.primary }}
            testID="pin-enable-switch"
          />
        </View>

        <View style={styles.pinBox}>
          <Text style={styles.label}>PIN de acceso (4-6 dígitos)</Text>
          <View style={styles.rowGap}>
            <TextInput
              value={pinCode}
              onChangeText={(val) => {
                setPinCode(val);
                if (pinError) setPinError(null);
              }}
              keyboardType="numeric"
              secureTextEntry
              maxLength={6}
              style={[styles.input, { flex: 1 }]}
              testID="profile-pin-input"
            />
            {profile.pin_habilitado && (
              <PrimaryButton
                label="Probar bloqueo"
                variant="secondary"
                onPress={onLockNow}
                testID="profile-lock-now-btn"
              />
            )}
          </View>
          {pinError && <Text style={styles.errorText}>{pinError}</Text>}
        </View>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>Desbloqueo biométrico</Text>
            <Text style={styles.switchHint}>Huella o rostro del dispositivo</Text>
          </View>
          <Switch
            value={profile.biometria_habilitada}
            onValueChange={handleToggleBiometrics}
            trackColor={{ false: colors.surfaceMuted, true: colors.primary }}
          />
        </View>
        {biometricStatus && <Text style={styles.infoText}>{biometricStatus}</Text>}

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>Captura de notificaciones bancarias</Text>
            <Text style={styles.switchHint}>
              Android NotificationListenerService (100% gratuito on-device)
            </Text>
          </View>
          <Switch
            value={profile.notificaciones_habilitadas}
            onValueChange={(val) => updateProfile({ notificaciones_habilitadas: val })}
            trackColor={{ false: colors.surfaceMuted, true: colors.primary }}
          />
        </View>
      </QashCard>

      {/* Categorias personalizadas */}
      <QashCard style={styles.card}>
        <Text style={styles.cardTitle}>Categorías ({categories.length})</Text>
        <View style={styles.rowGap}>
          {(['gasto', 'ingreso'] as TransactionType[]).map((t) => (
            <Pressable
              key={t}
              onPress={() => setCatType(t)}
              style={[styles.chip, catType === t && styles.chipActive]}
            >
              <Text style={[styles.chipText, catType === t && styles.chipTextActive]}>
                {t === 'gasto' ? 'Gasto' : 'Ingreso'}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.rowGap}>
          {COLOR_SWATCHES.map((hex) => (
            <Pressable
              key={hex}
              onPress={() => setCatColor(hex)}
              style={[
                styles.swatch,
                { backgroundColor: hex },
                catColor === hex && styles.swatchActive,
              ]}
            />
          ))}
        </View>

        <View style={styles.rowGap}>
          <TextInput
            value={catName}
            onChangeText={setCatName}
            placeholder="Nueva categoría (ej. Mascota)"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { flex: 1 }]}
            testID="category-name-input"
          />
          <PrimaryButton label="Agregar" onPress={handleAddCategory} testID="category-add-btn" />
        </View>
        {catError && <Text style={styles.errorText}>{catError}</Text>}

        <View style={styles.catList}>
          {categories.map((cat) => (
            <View key={cat.id} style={styles.catItem}>
              <View style={[styles.dot, { backgroundColor: cat.color }]} />
              <Text style={styles.catName}>{cat.nombre}</Text>
              <StatusBadge label={cat.tipo} tone={cat.tipo === 'ingreso' ? 'success' : 'neutral'} />
              <Pressable
                onPress={() => handleDeleteCategory(cat.id)}
                testID={`category-delete-${cat.id}`}
              >
                <Ionicons name="close-outline" size={18} color={colors.textMuted} />
              </Pressable>
            </View>
          ))}
        </View>
      </QashCard>

      {/* Respaldo local */}
      <QashCard style={styles.card}>
        <Text style={styles.cardTitle}>Respaldo y Exportación Local</Text>
        <Text style={styles.switchHint}>
          Exporta tus movimientos, préstamos y metas sin subir datos a la nube.
        </Text>
        <View style={styles.rowGap}>
          <PrimaryButton
            label="Exportar JSON"
            variant="secondary"
            onPress={() => handleExport('json')}
            style={{ flex: 1 }}
            testID="export-json-btn"
          />
          <PrimaryButton
            label="Exportar CSV"
            variant="secondary"
            onPress={() => handleExport('csv')}
            style={{ flex: 1 }}
            testID="export-csv-btn"
          />
        </View>
        <PrimaryButton label="Restaurar datos demo" variant="danger" onPress={resetDemoData} />
      </QashCard>

      <Modal
        visible={Boolean(exportPreview)}
        animationType="fade"
        transparent
        onRequestClose={() => setExportPreview(null)}
      >
        <View style={styles.backdrop}>
          <View style={styles.dialog}>
            <Text style={styles.cardTitle}>{exportPreview?.title}</Text>
            <ScrollView style={styles.codeBox}>
              <Text style={styles.codeText}>{exportPreview?.content}</Text>
            </ScrollView>
            <PrimaryButton label="Cerrar" onPress={() => setExportPreview(null)} />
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
    title: {
      ...typography.h1,
      color: colors.textPrimary,
    },
    subtitle: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    card: {
      gap: spacing.md,
    },
    cardTitle: {
      ...typography.h2,
      color: colors.textPrimary,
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
    rowGap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      flexWrap: 'wrap',
    },
    themeCardBtn: {
      flex: 1,
      minWidth: 130,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    themeCardBtnActive: {
      backgroundColor: colors.primarySoft,
      borderColor: colors.primary,
    },
    chip: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      borderRadius: radii.pill,
      borderWidth: 1,
      borderColor: colors.border,
    },
    chipActive: {
      backgroundColor: colors.primarySoft,
      borderColor: colors.primary,
    },
    chipText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    chipTextActive: {
      color: colors.primary,
      fontWeight: '700',
    },
    successText: {
      ...typography.caption,
      color: colors.income,
    },
    errorText: {
      ...typography.caption,
      color: colors.expense,
    },
    infoText: {
      ...typography.caption,
      color: colors.accent,
    },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
    },
    switchTitle: {
      ...typography.h3,
      color: colors.textPrimary,
    },
    switchHint: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    pinBox: {
      gap: spacing.xs,
      backgroundColor: colors.background,
      padding: spacing.md,
      borderRadius: radii.md,
    },
    swatch: {
      width: 24,
      height: 24,
      borderRadius: 12,
    },
    swatchActive: {
      borderWidth: 2,
      borderColor: colors.textPrimary,
    },
    catList: {
      gap: spacing.sm,
    },
    catItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.xs,
    },
    dot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    catName: {
      ...typography.body,
      color: colors.textPrimary,
      flex: 1,
    },
    backdrop: {
      flex: 1,
      backgroundColor: colors.backdrop,
      justifyContent: 'center',
      padding: spacing.lg,
    },
    dialog: {
      backgroundColor: colors.surface,
      borderRadius: radii.xl,
      padding: spacing.lg,
      gap: spacing.md,
      maxHeight: '80%',
      width: '100%',
      maxWidth: 540,
      alignSelf: 'center',
    },
    codeBox: {
      backgroundColor: colors.background,
      padding: spacing.md,
      borderRadius: radii.md,
      maxHeight: 280,
    },
    codeText: {
      color: colors.textSecondary,
      fontSize: 12,
      fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    },
  });
