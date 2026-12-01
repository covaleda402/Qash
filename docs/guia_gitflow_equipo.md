# Guía de GitFlow y Trabajo con Fork para 2 Desarrolladores — Qash

Esta guía garantiza que **Edwin** (`@edwin-esquivel-ADSO`) y **Jose** (`@covaleda402`) puedan programar, probar y fusionar funcionalidades en paralelo **sin interrumpirse ni dañar `main`**.

---

## 1. Estructura de Ramas (GitHub como Único Mediador)

- `main`: Código estable y probado para entregas o demos. **Nunca se hace push directo a `main`.**
- `develop`: Rama de integración continua donde se unen las funcionalidades terminadas de ambos módulos.
- `feature/<id-tarea>-<nombre-corto>`: Ramas individuales por tarea (ej. `feature/a2-transactions-crud`, `feature/b4-loans-module`).

---

## 2. Flujo Diario para Trabajo Directo o vía Fork

### Opción A: Si Jose trabaja desde su Fork (`covaleda402/Qash`) — Recomendado para probar antes de enviar al repo original

1. **Configurar `upstream` una sola vez en el repo forkeado:**
   ```bash
   git remote add upstream https://github.com/edwin-esquivel-ADSO/Qash.git
   git fetch upstream
   ```
2. **Antes de empezar una tarea nueva, sincronizar `develop` con el repo original:**
   ```bash
   git checkout develop
   git fetch upstream
   git merge upstream/develop
   git push origin develop
   ```
3. **Crear rama de la tarea (1 tarea = 1 rama):**
   ```bash
   git checkout -b feature/a2-transactions-crud
   ```
4. **Hacer commits pequeños usando Conventional Commits:**
   ```bash
   git add src/services/transactions/
   git commit -m "feat(transactions): implementar crud de gastos e ingresos en sqlite"
   ```
5. **Subir al fork y probar antes de enviar PR:**
   ```bash
   git push -u origin feature/a2-transactions-crud
   ```
6. **Abrir Pull Request en GitHub:**
   - Base: `edwin-esquivel-ADSO/Qash` rama **`develop`**
   - Compare: `covaleda402/Qash` rama **`feature/a2-transactions-crud`**

### Opción B: Si Edwin trabaja directo sobre `edwin-esquivel-ADSO/Qash`

```bash
git checkout develop
git pull origin develop
git checkout -b feature/b4-loans-module
# ... desarrollar y hacer commits ...
git push -u origin feature/b4-loans-module
# Abrir PR hacia develop y pedir revisión de Jose
```

---

## 3. Reglas para Evitar Conflictos al Fusionar

1. **Respeta la propiedad de carpetas** definida en `docs/arquitectura.md` (Módulo A vs Módulo B).
2. **No modifiques archivos de configuración compartidos** (`package.json`, `tsconfig.json`, `app.json`) dentro de una rama de UI o lógica si no es estrictamente necesario; si instalas una librería nueva, avisa y fusiónalo rápido en un PR pequeño.
3. **Actualiza tu rama desde `develop` antes de abrir el PR:**
   ```bash
   git fetch upstream   # o origin si estás en el repo principal
   git rebase upstream/develop
   ```
4. **Pull Requests pequeños y enfocados:** Máximo 1 tarjeta del tablero GitFlow por Pull Request.
5. **Revisión cruzada obligatoria:** Los PR de Edwin los aprueba Jose; los PR de Jose los aprueba Edwin.
6. **Paso a `main`:** Solo cuando un bloque completo (ej. Fase 1 MVP) esté integrado y probado en `develop`, se abre un PR `develop -> main`.

---

## 4. Convención de Commits (Conventional Commits)

- `feat(modulo): ...` — Nueva funcionalidad (ej. `feat(loans): calcular interes simple opcional`)
- `fix(modulo): ...` — Corrección de bug (ej. `fix(accounting): excluir prestamos pendientes del saldo`)
- `docs: ...` — Guías, README, arquitectura
- `style(modulo): ...` — Estilos visuales o formato sin cambiar lógica
- `refactor(modulo): ...` — Mejora interna de código
- `test(modulo): ...` — Pruebas unitarias o de integración
