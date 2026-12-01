import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QashProvider } from './src/context/QashProvider';
import { AppNavigator } from './src/navigation/AppNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <QashProvider>
        <AppNavigator />
      </QashProvider>
    </SafeAreaProvider>
  );
}
