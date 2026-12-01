import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import App from '../../App';

jest.setTimeout(20000);

describe('Flujos funcionales completos de Qash (Módulo B)', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  test('Hidratación segura ante AsyncStorage corrupto, confirmación de notificación y gasto rápido', async () => {
    await AsyncStorage.setItem('@qash_snapshot_v1', '{json-corrupto');
    await render(<App />);

    expect(await screen.findByText('Saldo Disponible Real')).toBeTruthy();
    expect(screen.getByText('Desglose por Categoría')).toBeTruthy();

    // Cambiar entre tema claro y oscuro desde el Dashboard
    expect(screen.getByText('Oscuro')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('theme-toggle-btn'));
    expect(await screen.findByText('Claro')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('theme-toggle-btn'));
    expect(await screen.findByText('Oscuro')).toBeTruthy();

    // Confirmar notificación detectada de Nequi con 1 toque
    await fireEvent.press(screen.getByTestId('confirm-notification-btn'));
    await waitFor(() => {
      expect(screen.queryByTestId('confirm-notification-btn')).toBeNull();
    });

    // Abrir modal rápido desde el FAB global y registrar gasto en Ara Centro
    await fireEvent.press(screen.getByTestId('global-fab-btn'));
    await fireEvent.changeText(screen.getByTestId('quick-amount-input'), '32000');
    await fireEvent.changeText(screen.getByTestId('quick-desc-input'), 'Compra cena');
    await fireEvent.changeText(screen.getByTestId('quick-location-input'), 'Ara Centro');
    await fireEvent.press(screen.getByTestId('quick-save-btn'));

    // Ir a Historial y buscar por ubicación opcional
    await fireEvent.press(screen.getByTestId('tab-history'));
    expect(await screen.findByText('Historial de Movimientos')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('history-search-input'), 'Ara Centro');
    expect(await screen.findByText('Compra cena')).toBeTruthy();
  });

  test('Módulo de Préstamos: crear préstamo con interés, rechazar exceso de abono, abonar y saldar', async () => {
    await render(<App />);

    await fireEvent.press(await screen.findByTestId('tab-loans'));
    expect(await screen.findByText('Préstamos y Cartera')).toBeTruthy();

    // Crear nuevo préstamo por cobrar con 10% de interés
    await fireEvent.press(screen.getByTestId('loans-new-btn'));
    await fireEvent.changeText(screen.getByTestId('loan-person-input'), 'Mateo Silva');
    await fireEvent.changeText(screen.getByTestId('loan-amount-input'), '200000');
    await fireEvent.press(screen.getByText('% Porcentaje'));
    await fireEvent.changeText(screen.getByTestId('loan-interest-input'), '10');
    expect(screen.getByText('$220.000')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('loan-save-btn'));
    expect(await screen.findByText('Mateo Silva')).toBeTruthy();

    // Intentar abonar más del saldo pendiente ($60.000) -> debe mostrar error
    await fireEvent.press(screen.getByTestId('loan-pay-btn-loan-seed-1'));
    await fireEvent.changeText(screen.getByTestId('loan-abono-input'), '90000');
    await fireEvent.press(screen.getByTestId('loan-abono-confirm-btn'));
    expect(await screen.findByText('El abono no puede superar el saldo pendiente.')).toBeTruthy();

    // Registrar abono válido de $20.000 ($60.000 -> $40.000; total por cobrar $260.000)
    await fireEvent.changeText(screen.getByTestId('loan-abono-input'), '20000');
    await fireEvent.press(screen.getByTestId('loan-abono-confirm-btn'));
    expect(await screen.findByText('$260.000')).toBeTruthy();

    // Marcar saldado
    await fireEvent.press(screen.getByTestId('loan-settle-btn-loan-seed-1'));
    expect(await screen.findByText('SALDADO')).toBeTruthy();
  });

  test('Módulo de Ahorro: validación de saldo al aportar y creación de meta', async () => {
    await render(<App />);

    await fireEvent.press(await screen.findByTestId('tab-savings'));
    expect(await screen.findByText('Ahorro y Metas')).toBeTruthy();

    // Intentar aportar más del saldo disponible -> error controlado
    await fireEvent.press(screen.getByTestId('goal-contribute-btn-goal-seed-1'));
    await fireEvent.changeText(screen.getByTestId('goal-contribute-input'), '99999999');
    await fireEvent.press(screen.getByTestId('goal-contribute-confirm-btn'));
    expect(await screen.findByText('El aporte supera tu saldo disponible actual.')).toBeTruthy();

    // Aporte válido
    await fireEvent.changeText(screen.getByTestId('goal-contribute-input'), '50000');
    await fireEvent.press(screen.getByTestId('goal-contribute-confirm-btn'));

    // Crear nueva meta
    await fireEvent.press(screen.getByTestId('savings-new-goal-btn'));
    await fireEvent.changeText(screen.getByTestId('goal-title-input'), 'Viaje graduación');
    await fireEvent.changeText(screen.getByTestId('goal-target-input'), '900000');
    await fireEvent.press(screen.getByTestId('goal-save-btn'));
    expect(await screen.findByText('Viaje graduación')).toBeTruthy();
  });

  test('Perfil, categorías, bloqueo por PIN con límite de intentos y exportación local', async () => {
    await render(<App />);

    await fireEvent.press(await screen.findByTestId('tab-profile'));
    expect(await screen.findByText('Perfil y Preferencias')).toBeTruthy();

    // Agregar categoría personalizada
    await fireEvent.changeText(screen.getByTestId('category-name-input'), 'Mascotas');
    await fireEvent.press(screen.getByTestId('category-add-btn'));
    expect(await screen.findByText('Mascotas')).toBeTruthy();

    // Exportar CSV
    await fireEvent.press(screen.getByTestId('export-csv-btn'));
    expect(await screen.findByText('Respaldo CSV Local')).toBeTruthy();
    await fireEvent.press(screen.getByText('Cerrar'));

    // Configurar PIN y probar pantalla de bloqueo
    await fireEvent.changeText(screen.getByTestId('profile-pin-input'), '4321');
    await fireEvent(screen.getByTestId('pin-enable-switch'), 'valueChange', true);
    await fireEvent.press(await screen.findByTestId('profile-lock-now-btn'));

    expect(await screen.findByText('Qash Bloqueado')).toBeTruthy();

    // Probar PIN incorrecto y luego desbloquear con PIN correcto
    await fireEvent.changeText(screen.getByTestId('pin-unlock-input'), '0000');
    await fireEvent.press(screen.getByTestId('pin-unlock-btn'));
    expect(await screen.findByText('PIN incorrecto (1/5).')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('pin-unlock-input'), '4321');
    await fireEvent.press(screen.getByTestId('pin-unlock-btn'));
    expect(await screen.findByText('Perfil y Preferencias')).toBeTruthy();
  });
});
