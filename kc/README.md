# KunturCrédito

Sistema de gestión de préstamos de **Financiera Kuntur S.A.**: clientes, solicitudes, evaluación crediticia, desembolso, cronograma, pagos, mora y notificaciones.

- **Frontend:** React 19 + Vite + Tailwind CSS 4 (diseño de Figma Make conservado).
- **Backend:** Node.js + Express 5 + TypeScript.
- **Base de datos:** SQLite (`better-sqlite3`), con llaves foráneas, restricciones `CHECK`, índices y transacciones.

## Usuarios

| Rol | Usuario | Contraseña |
|---|---|---|
| Asesor de créditos | `estrellita` (o *Estrellita Madueño Ventura*) | `U23243208` |
| Cajero | `mariluz` (o *Mariluz Diana Cusacani Tarapa*) | `U25218769` |

El **Asesor** accede a todo. El **Cajero** solo ve Panel, Préstamos (lectura) y Pagos; el servidor lo hace cumplir (responde 403 a lo demás).
Las contraseñas se guardan con hash `scrypt`; las sesiones usan una cookie `HttpOnly` de 8 horas.

## Ejecutar

Requiere Node.js 20 o superior.

```bash
npm install
npm run dev        # API en :3001 + interfaz en http://localhost:5173
```

Producción (un solo servidor en http://localhost:3001):

```bash
npm run build
npm start
```

Otros comandos: `npm test` (16 pruebas), `npm run typecheck`, `npm run db:reset` (borra la base; se recrea al iniciar).

### Datos de demostración (para exponer)

```bash
npm run db:demo    # detén el servidor antes; reemplaza la base actual
npm run dev
```

Carga 10 clientes y 11 préstamos en todos los estados (1 aprobado, 1 cancelado, 2 en mora, 1 rechazado, 2 solicitados, 4 vigentes), con pagos, penalidades y notificaciones. Las fechas son relativas a hoy. Quedan preparados para mostrar en vivo:

- **PR-0010** (Kuntur Estudia) y **PR-0011** (Kuntur Hogar): solicitados → *Evaluar* → *Aprobar*.
- **PR-0009**: aprobado → *Desembolsar* (genera el cronograma).
- **PR-0007**: vigente con una cuota vencida sin marcar → *Mora y cobranzas → Verificar moras*.
- **PR-0004** y **PR-0005**: en mora → *Pagos* para cobrar con penalidad.
- **PR-0008**: rechazado por score 480 y calificación DEF.
La base se crea sola en `data/kuntur.db`. Variables opcionales: `PORT`, `DB_PATH`, `COOKIE_SECURE=true` (si usas HTTPS).

Para probar rápido: *Configuración → Cargar clientes de ejemplo*, luego *Nueva solicitud*. Para simular atrasos cambia la *fecha del sistema* en Configuración y usa *Mora y cobranzas → Verificar moras*.

## Base de datos (`server/db/schema.sql`)

`usuarios`, `sesiones` · `modalidades`, `cargos` (catálogos configurables) · `clientes` · `prestamos`, `prestamo_cargos`, `cuotas`, `pagos` · `eventos` (historial) y `notificaciones` (se conservan aunque se elimine el préstamo) · `central_riesgos` (sistema externo simulado) y `configuracion`.
Tasas y porcentajes se guardan como fracción (0.30 = 30 %). La TEA se copia al préstamo al solicitarlo, así un cambio de tasa no altera préstamos existentes.

## Arquitectura y patrones

```
server/domain/        Reglas de negocio puras (sin base de datos)
  modalidades.ts      Polimorfismo: Personal, Estudiantil, Hipotecario, Vehicular
  fabrica-modalidades Factory (registro extensible)
  cargos.ts           Decorator: desgravamen, seguro de vida, envío físico
  estados.ts          State: SOLICITADO → APROBADO → VIGENTE ⇄ EN_MORA → CANCELADO / RECHAZADO
  prestamo.ts         Entidad + sujeto del Observer
  riesgo.ts           Adapter de la central de riesgos (texto plano → objeto)
  evaluacion.ts       Score ≥ 600, SBS NOR/CPP, cuota ≤ 40 % del ingreso
server/repositories/  Acceso a datos (SQL)
server/services/      Casos de uso, transacciones y observadores (correo, SMS, cobranzas, auditoría, historial)
server/routes/        API REST + validación (zod) + permisos por rol
src/                  Interfaz React (pages/, components/, lib/)
```

Para **agregar una modalidad**: una clase que extienda `ModalidadBase`, `ModalidadFactory.registrar(...)` y una fila en `modalidades`. Para un **cargo nuevo**: un decorador, `registrarCargo(...)` y una fila en `cargos`.

## Reglas aplicadas

- Cuota por sistema francés a partir de la TEA; cargos: desgravamen 0.077 % del monto, seguro de vida S/ 9.90 y envío físico S/ 10.00 mensuales (derivados de tus ejemplos del informe).
- Penalización por mora sobre la cuota: Personal 0.10 % diario + S/ 15; Estudiantil 0.05 % tras 5 días de tolerancia; Vehicular 0.12 % diario + S/ 30; Hipotecario 0.04 % diario con tope del 5 % de la cuota (regla propia, editable en `PrestamoHipotecario`).
- Solo se pueden eliminar préstamos SOLICITADO o RECHAZADO; un cliente con préstamos no se puede eliminar.
- Los correos y SMS se **registran** en el sistema; no se envían mensajes reales.
