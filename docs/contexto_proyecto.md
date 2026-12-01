# Contexto del Proyecto — Qash

> **Qash** — Control inteligente de finanzas y gastos personales, con captura local y 100% gratuita de notificaciones bancarias en Android.  
> **Autores:** Edwin Alejandro Esquivel Bahamon (`@edwin-esquivel-ADSO`) & Jose Esneider Covaleda Hortúa (`@covaleda402`) — ADSO (SENA).

---

## 1. Problema y Propuesta de Valor

En el día a día es común perder el rastro de pequeños gastos, olvidar cuánto se ha prestado (y a quién) o gastar dinero que debería destinarse al ahorro. **Qash** resuelve esto con una app móvil **offline-first**, visualmente interactiva y sin costos de suscripción ni APIs bancarias pagas:

1. **Inicio interactivo y llamativo:** Balance real disponible, fondo de ahorro acumulado, total gastado en el periodo y gráficos por categoría.
2. **Registro ágil de gastos e ingresos (<5 segundos):** Monto, categoría/concepto, ubicación o comercio opcional (ej. D1, Supermercado, SENA) y fecha/hora capturada automáticamente (con opción de edición).
3. **Vinculación gratuita con notificaciones del celular:** Lectura local en Android mediante `NotificationListenerService` + Expresiones Regulares (Regex) cuando se envía, retira o recibe dinero (Nequi, Daviplata, Bancolombia). **Cero servidores externos, cero APIs de pago.**
4. **Módulo completo de préstamos:** Control de dinero prestado (`por_cobrar`) y deudas (`por_pagar`), nombre de la persona, cálculo automático de interés simple opcional, historial de abonos y marcado como **Saldado** al recibir la devolución.
5. **Ingreso vs. Ahorro:** Al registrar un ingreso se puede asignar automáticamente un porcentaje o valor fijo hacia ahorro, además de gestionar metas visuales con barra de progreso.
6. **Perfil y respaldo:** Datos del usuario, moneda base (`COP $`), categorías personalizadas, bloqueo PIN/biometría y exportación local (JSON/CSV).

---

## 2. Decisiones Técnicas Acordadas

| Aspecto | Decisión | Motivo |
| :--- | :--- | :--- |
| **Stack Frontend** | **React Native + Expo (TypeScript)** | Aprovecha experiencia previa en React y permite interfaz moderna interactiva. |
| **Módulo de Notificaciones** | **Módulo Nativo Android (`NotificationListenerService` en Kotlin)** | Gratuito, oficial de Android, procesado 100% en el dispositivo vía Native Module / Expo Config Plugin. |
| **Base de Datos** | **SQLite local (Offline-first)** | Cero latencia, privacidad total y funcionamiento sin internet. |
| **Repositorio Único** | `https://github.com/edwin-esquivel-ADSO/Qash` | Única fuente de verdad para código, ramas, PRs y documentación. |

---

## 3. Alcance por Fases

- **Fase 1 (MVP):** Base SQLite + Contratos TS, Dashboard interactivo, CRUD gastos/ingresos con historial, Módulo de Préstamos completo (interés opcional, abonos, saldado), Distribución de ahorro y Perfil.
- **Fase 2 (Automatización Gratuita):** `NotificationListenerService` en Android, Parser Regex on-device (Nequi, Daviplata, Bancolombia) y cola de confirmación rápida con 1 toque.
- **Fase 3 (Analítica y Evolución):** Proyecciones de ahorro, exportación PDF/Excel avanzada, soporte multi-cuenta y respaldo opcional cifrado.

---

## 4. División de Trabajo (2 Desarrolladores sin Conflictos)

- **Jose Esneider Covaleda (`@covaleda402`) — Módulo A (Núcleo Financiero, Datos & Notificaciones):**
  - Setup base RN/Expo, contratos TS y esquema SQLite (`src/types/`, `src/database/`).
  - CRUD transacciones y motor contable (`src/services/transactions/`, `src/services/accounting/`).
  - Módulo nativo `NotificationListenerService` + Parser Regex + Exportación local (`android/`, `src/services/notifications/`, `src/services/export/`).
- **Edwin Esquivel (`@edwin-esquivel-ADSO`) — Módulo B (UI Interactiva, Dashboard, Préstamos, Ahorro & Perfil):**
  - Sistema de diseño, navegación y assets/logos (`src/styles/`, `src/components/`, `src/navigation/`, `src/assets/`).
  - Inicio interactivo y gráficos (`src/modules/dashboard/`).
  - Modal FAB de registro rápido e historial (`src/modules/expenses/`).
  - Módulo de préstamos, metas de ahorro y perfil (`src/modules/loans/`, `src/modules/savings/`, `src/modules/auth/`).
