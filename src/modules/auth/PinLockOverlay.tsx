import { Ionicons } from '@expo/vector-icons';
import * as LocalAuthentication from 'expo-local-authentication';
import React, { useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { PrimaryButton } from '../../components/PrimaryButton';
import { radii, spacing, typography, type ThemeColors } from '../../styles/theme';
import { useAppTheme } from '../../styles/useAppTheme';

interface PinLockOverlayProps {
  expectedPin: string;
  biometriaEnabled?: boolean;
  onUnlock: () => void;
}

const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;

export const PinLockOverlay: React.FC<PinLockOverlayProps> = ({
  expectedPin,
  biometriaEnabled = false,
  onUnlock,
}) => {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [pinInput, setPinInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState<number>(0);

  const handleCheck = () => {
    const now = Date.now();
    if (lockedUntil > now) {
      const secs = Math.ceil((lockedUntil - now) / 1000);
      setErrorMsg(`Demasiados intentos. Espera ${secs}s para intentar de nuevo.`);
      return;
    }

    if (pinInput.trim() === expectedPin) {
      setErrorMsg(null);
      setFailedAttempts(0);
      setLockedUntil(0);
      setPinInput('');
      onUnlock();
      return;
    }

    const nextAttempts = failedAttempts + 1;
    setFailedAttempts(nextAttempts);
    if (nextAttempts >= MAX_ATTEMPTS) {
      setLockedUntil(now + LOCKOUT_MS);
      setFailedAttempts(0);
      setErrorMsg('Demasiados intentos fallidos. Bloqueado por 30 segundos.');
    } else {
      setErrorMsg(`PIN incorrecto (${nextAttempts}/${MAX_ATTEMPTS}).`);
    }
  };

  const handleBiometric = async () => {
    if (Platform.OS === 'web') {
      setErrorMsg('En navegador web usa tu PIN para desbloquear.');
      return;
    }
    try {
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Desbloquear Qash',
        fallbackLabel: 'Usar PIN',
      });
      if (res.success) {
        setErrorMsg(null);
        setFailedAttempts(0);
        setLockedUntil(0);
        onUnlock();
      } else {
        setErrorMsg('Autenticación biométrica cancelada.');
      }
    } catch {
      setErrorMsg('No se pudo iniciar la biometría. Usa tu PIN.');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.iconBox}>
          <Ionicons name="lock-closed-outline" size={32} color={colors.primary} />
        </View>
        <Text style={styles.title}>Qash Bloqueado</Text>
        <Text style={styles.subtitle}>Ingresa tu PIN de seguridad para ver tus finanzas</Text>
        <TextInput
          value={pinInput}
          onChangeText={(val) => {
            setPinInput(val);
            if (errorMsg) setErrorMsg(null);
          }}
          placeholder="••••"
          placeholderTextColor={colors.textMuted}
          keyboardType="numeric"
          secureTextEntry
          maxLength={6}
          style={styles.input}
          testID="pin-unlock-input"
        />
        {errorMsg && <Text style={styles.error}>{errorMsg}</Text>}
        <PrimaryButton label="Desbloquear" onPress={handleCheck} testID="pin-unlock-btn" />
        {biometriaEnabled && (
          <PrimaryButton
            label="Usar Biometría"
            variant="secondary"
            onPress={handleBiometric}
            testID="pin-biometric-btn"
          />
        )}
      </View>
    </View>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
    },
    card: {
      width: '100%',
      maxWidth: 360,
      backgroundColor: colors.surface,
      borderRadius: radii.xl,
      padding: spacing.xl,
      gap: spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    iconBox: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'center',
    },
    title: {
      ...typography.h1,
      color: colors.textPrimary,
      textAlign: 'center',
    },
    subtitle: {
      ...typography.body,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    input: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.md,
      padding: spacing.md,
      color: colors.textPrimary,
      fontSize: 22,
      textAlign: 'center',
      letterSpacing: 8,
    },
    error: {
      ...typography.caption,
      color: colors.expense,
      textAlign: 'center',
    },
  });
