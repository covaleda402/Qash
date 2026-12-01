# Vinculación Gratuita de Notificaciones Bancarias — Guía Técnica

Uno de los pilares de **Qash** es detectar automáticamente envíos, retiros y recepciones de dinero desde notificaciones del celular **sin pagar APIs bancarias ni usar servidores externos**.

---

## 1. Arquitectura 100% Gratuita y Privada (On-Device)

1. **API Oficial de Android (`NotificationListenerService`):**
   - Pertenece al SDK estándar de Android (`android.service.notification.NotificationListenerService`).
   - El usuario concede el permiso manualmente una sola vez en **Ajustes → Acceso a notificaciones → Qash**.
   - **Costo:** \$0. No requiere cuentas empresariales, webhooks ni pasarelas.
2. **Privacidad Absoluta:**
   - Todo el procesamiento ocurre localmente dentro del teléfono.
   - Solo se leen notificaciones cuyo `packageName` pertenezca a la lista blanca configurada (ej. Nequi, Daviplata, Bancolombia).
   - El texto crudo no se envía a internet; se extrae únicamente monto, tipo de movimiento y comercio/contraparte.

---

## 2. Paquetes Android Objetivo (Lista Blanca Inicial)

| Billetera / Banco | Package Name (verificar en dispositivo real) | Eventos Esperados |
| :--- | :--- | :--- |
| **Nequi** | `com.nequi.MobileApp` | Envío, retiro en cajero/corresponsal, pago QR, recepción |
| **Daviplata** | `com.davivienda.daviplataapp` | Pasó plata, retiro, recarga, compra |
| **Bancolombia / A la Mano** | `com.todo1.mobile` / `com.bancolombia.alamano` | Transferencia, compra con tarjeta, retiro, abono |

> [!NOTE]
> Confirmar los `packageName` exactos instalando un build de desarrollo en Android y registrando las notificaciones de prueba únicamente en consola de desarrollo.

---

## 3. Especificación Inicial de Regex (Ejemplos de Referencia)

Las expresiones deben normalizar separadores de miles en Colombia (`.` o `,` según el banco) a entero/decimal estándar en `COP`:

```ts
export interface ParsedBankNotification {
  sourceApp: 'nequi' | 'daviplata' | 'bancolombia';
  type: 'gasto' | 'ingreso';
  amount: number;
  counterpartyOrPlace?: string;
  rawTimestamp: number;
}
```

### Patrones base a validar con casos reales (`A5`):
- **Gasto / Envío / Retiro:** Detectar palabras clave como `enviaste`, `pagaste`, `retiraste`, `compra por`, `pasaste` + captura de monto `(?:\$|COP)?\s*([\d.,]+)`.
- **Ingreso / Recepción:** Detectar palabras clave como `recibiste`, `te enviaron`, `abono`, `consignaron` + captura de monto.
- **Comercio / Destino opcional:** Extraer texto posterior a `en ` o `a ` cuando exista (ej. `en D1`, `a Juan`).

---

## 4. Flujo de Confirmación Segura (UX)

1. Llega notificación bancaria → `QashNotificationListener.kt` emite evento al módulo JS.
2. `bankRegexParser.ts` valida formato y monto > 0.
3. Se guarda en una cola local (`pending_notifications`) evitando duplicados por `(sourceApp, amount, timestampWindow)`.
4. Al abrir Qash (o tocar la alerta interactiva), el usuario confirma con **1 toque**, ajusta la categoría (o lugar opcional) y Qash actualiza el historial y el saldo real.
