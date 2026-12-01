import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQash } from '../context/QashProvider';
import { PinLockOverlay } from '../modules/auth/PinLockOverlay';
import { ProfileScreen } from '../modules/auth/ProfileScreen';
import { DashboardScreen } from '../modules/dashboard/DashboardScreen';
import { HistoryScreen } from '../modules/expenses/HistoryScreen';
import { QuickTransactionModal } from '../modules/expenses/QuickTransactionModal';
import { LoansScreen } from '../modules/loans/LoansScreen';
import { SavingsScreen } from '../modules/savings/SavingsScreen';
import { spacing, typography, type ThemeColors } from '../styles/theme';
import { useAppTheme } from '../styles/useAppTheme';
import type { TransactionType } from '../types/models';

export type RootTab = 'dashboard' | 'history' | 'loans' | 'savings' | 'profile';

const TABS: Array<{
  key: RootTab;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}> = [
  { key: 'dashboard', label: 'Inicio', icon: 'home-outline', activeIcon: 'home' },
  { key: 'history', label: 'Historial', icon: 'receipt-outline', activeIcon: 'receipt' },
  { key: 'loans', label: 'Préstamos', icon: 'people-outline', activeIcon: 'people' },
  { key: 'savings', label: 'Ahorro', icon: 'shield-outline', activeIcon: 'shield-checkmark' },
  { key: 'profile', label: 'Perfil', icon: 'person-outline', activeIcon: 'person' },
];

export const AppNavigator: React.FC = () => {
  const { profile, hydrated } = useQash();
  const { colors, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [activeTab, setActiveTab] = useState<RootTab>('dashboard');
  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [quickInitialType, setQuickInitialType] = useState<TransactionType>('gasto');
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    if (hydrated && profile.pin_habilitado) {
      setLocked(true);
    }
  }, [hydrated]);

  const openQuickAdd = (initialType: TransactionType) => {
    setQuickInitialType(initialType);
    setQuickModalOpen(true);
  };

  if (locked && profile.pin_habilitado) {
    return (
      <SafeAreaView style={styles.outerSafeArea}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <PinLockOverlay
          expectedPin={profile.pin_codigo ?? '1234'}
          biometriaEnabled={profile.biometria_habilitada}
          onUnlock={() => setLocked(false)}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.outerSafeArea}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={styles.webShell}>
        <View style={styles.screenArea}>
          {activeTab === 'dashboard' && (
            <DashboardScreen
              onOpenQuickAdd={openQuickAdd}
              onNavigateTab={(tab) => setActiveTab(tab)}
            />
          )}
          {activeTab === 'history' && <HistoryScreen />}
          {activeTab === 'loans' && <LoansScreen />}
          {activeTab === 'savings' && <SavingsScreen />}
          {activeTab === 'profile' && <ProfileScreen onLockNow={() => setLocked(true)} />}
        </View>

        <Pressable
          onPress={() => openQuickAdd('gasto')}
          style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
          accessibilityLabel="Registro rápido"
          testID="global-fab-btn"
        >
          <Ionicons name="add" size={30} color={colors.textInverse} />
        </Pressable>

        <View style={styles.tabBar}>
          {TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                style={styles.tabItem}
                testID={`tab-${tab.key}`}
              >
                <Ionicons
                  name={isActive ? tab.activeIcon : tab.icon}
                  size={21}
                  color={isActive ? colors.primary : colors.textMuted}
                />
                <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <QuickTransactionModal
          visible={quickModalOpen}
          initialType={quickInitialType}
          onClose={() => setQuickModalOpen(false)}
        />
      </View>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    outerSafeArea: {
      flex: 1,
      backgroundColor: Platform.OS === 'web' ? colors.backgroundSubtle : colors.background,
    },
    webShell: {
      flex: 1,
      width: '100%',
      maxWidth: Platform.OS === 'web' ? 860 : undefined,
      alignSelf: 'center',
      backgroundColor: colors.background,
      borderLeftWidth: Platform.OS === 'web' ? 1 : 0,
      borderRightWidth: Platform.OS === 'web' ? 1 : 0,
      borderColor: colors.borderSoft,
    },
    screenArea: {
      flex: 1,
    },
    fab: {
      position: 'absolute',
      right: spacing.lg,
      bottom: 78,
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      elevation: 6,
      shadowColor: colors.shadowColor,
      shadowOpacity: 0.28,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
    },
    fabPressed: {
      transform: [{ scale: 0.96 }],
      opacity: 0.9,
    },
    tabBar: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.borderSoft,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.xs,
    },
    tabItem: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
    },
    tabLabel: {
      ...typography.micro,
      color: colors.textMuted,
    },
    tabLabelActive: {
      color: colors.primary,
    },
  });
