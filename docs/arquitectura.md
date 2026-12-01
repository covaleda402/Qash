# Arquitectura Técnica y Fronteras de Código — Qash

Este documento define la arquitectura modular de **Qash** para que **dos desarrolladores** trabajen en paralelo sobre el mismo repositorio sin pisarse archivos ni generar conflictos de merge.

---

## 1. Arquitectura en Capas (Offline-First)

```
┌────────────────────────────────────────────────────────────────────┐
│  CAPA DE PRESENTACIÓN — Módulo B (Edwin)                           │
│  src/modules/{dashboard,expenses,loans,savings,auth}               │
│  src/components/ · src/styles/ · src/navigation/                   │
└───────────────────────────────┬────────────────────────────────────┘
                                │ Consume interfaces TS de src/types/
┌───────────────────────────────▼────────────────────────────────────┐
│  CAPA DE DOMINIO Y DATOS — Módulo A (Jose)                         │
│  src/services/{transactions,accounting,notifications,export}       │
│  src/database/ (SQLite)                                            │
└───────────────────────────────┬────────────────────────────────────┘
                                │ Native Module / EventEmitter
┌───────────────────────────────▼────────────────────────────────────┐
│  CAPA NATIVA ANDROID (100% Gratuita) — Módulo A (Jose)             │
│  android/.../QashNotificationListener.kt (NotificationListenerSvc) │
└────────────────────────────────────────────────────────────────────┘
```

---

## 2. Regla de Oro Anti-Conflictos: Propiedad de Carpetas

Ningún desarrollador edita directamente archivos bajo la propiedad del otro fuera de Pull Requests coordinados:

| Carpeta / Archivo | Dueño | Propósito |
| :--- | :--- | :--- |
| `src/types/` | **Compartido (acuerdo inicial en A1)** | Interfaces TypeScript de entidades y servicios (`models.ts`, `services.ts`). |
| `src/database/` | **Jose (Módulo A)** | Esquema SQLite, migraciones y seed inicial de categorías. |
| `src/services/transactions/` | **Jose (Módulo A)** | CRUD de gastos e ingresos + consultas filtrables. |
| `src/services/accounting/` | **Jose (Módulo A)** | Cálculo de saldo disponible, split de ahorro y regla de préstamos. |
| `src/services/notifications/` & `android/` | **Jose (Módulo A)** | Listener nativo gratuito, puente JS, Regex parser y cola de confirmación. |
| `src/services/export/` | **Jose (Módulo A)** | Generación local de respaldos JSON y CSV. |
| `src/styles/` & `src/components/` | **Edwin (Módulo B)** | Paleta, tipografía, botones, tarjetas y modales reutilizables. |
| `src/navigation/` | **Edwin (Módulo B)** | Navegación por pestañas y rutas entre pantallas. |
| `src/assets/` | **Edwin / Ambos (logos)** | Íconos, fuentes y logos oficiales del proyecto. |
| `src/modules/dashboard/` | **Edwin (Módulo B)** | Inicio interactivo, balances, gráficos y alerta de notificaciones. |
| `src/modules/expenses/` | **Edwin (Módulo B)** | Modal FAB de registro rápido (<5s) e historial buscable. |
| `src/modules/loans/` | **Edwin (Módulo B)** | Préstamos, interés simple opcional, abonos y estado Saldado. |
| `src/modules/savings/` | **Edwin (Módulo B)** | Regla de asignación ahorro/gasto y metas con barra de progreso. |
| `src/modules/auth/` | **Edwin (Módulo B)** | Perfil de usuario, moneda `COP $`, categorías y bloqueo PIN/biometría. |

---

## 3. Reglas Contables Críticas

1. **Saldo Disponible Real:**
   $$\text{Saldo Disponible} = \text{Ingresos Netos (sin parte ahorrada)} - \text{Gastos} - \text{Préstamos Por Cobrar Pendientes} + \text{Abonos Recibidos}$$
   Los préstamos pendientes de cobro **no** se muestran como efectivo disponible hasta que el deudor pague o abone.
2. **Distribución Ingreso → Ahorro:**
   Al registrar un ingreso $I$ con porcentaje de ahorro $p$, se suma $I \cdot p$ a `saldo_ahorro` y $I \cdot (1 - p)$ a `saldo_disponible`.
3. **Préstamos e Interés Opcional:**
   - Si no usa interés: `total_a_pagar = monto_inicial`.
   - Si usa interés simple: `total_a_pagar = monto_inicial + (monto_inicial * tasa_interes / 100)` (o valor fijo acordado).
   - Al registrar abonos: `saldo_pendiente = total_a_pagar - sum(abonos)`. Si `saldo_pendiente <= 0`, estado pasa automáticamente a `saldado`.

---

## 4. Estrategia de Desarrollo en Paralelo (Contratos Primero)

1. La tarea **`[A1]`** define `src/types/models.ts` y `src/types/services.ts` en `develop`.
2. Mientras Jose implementa SQLite (`A2`, `A3`) y el Listener Android (`A4`, `A5`), Edwin implementa UI (`B1`–`B6`) usando implementaciones mock que cumplen las mismas interfaces de `src/types/services.ts`.
3. Al fusionar las ramas en `develop`, basta con conectar el proveedor real de SQLite sin reescribir pantallas.
