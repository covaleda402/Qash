import React from 'react';
import { Text, View } from 'react-native';
import { radii, spacing, typography } from '../styles/theme';
import { useAppTheme } from '../styles/useAppTheme';

interface StatusBadgeProps {
  label: string;
  tone?: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ label, tone = 'neutral' }) => {
  const { colors } = useAppTheme();

  const palette = {
    success: { bg: colors.incomeSoft, fg: colors.income },
    warning: { bg: colors.warningSoft, fg: colors.warning },
    danger: { bg: colors.expenseSoft, fg: colors.expense },
    info: { bg: colors.accentSoft, fg: colors.accent },
    neutral: { bg: colors.surfaceMuted, fg: colors.textSecondary },
  }[tone];

  return (
    <View
      style={{
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xs,
        borderRadius: radii.pill,
        alignSelf: 'flex-start',
        backgroundColor: palette.bg,
      }}
    >
      <Text style={[typography.micro, { color: palette.fg }]}>{label}</Text>
    </View>
  );
};
