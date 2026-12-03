# KunturCrédito

Sistema de gestión de préstamos de KunturCrédito Financiera. Lo hicimos para el curso de Diseño de Patrones (Grupo 19).

## Usuarios

| Rol | Usuario | Contraseña |
|---|---|---|
| Asesor de créditos | estrellita | (la clave de la demo es el codigo de estudiante del asesor)
| Cajero | mariluz | (la clave de la demo es el codigo de estudiante de la cajera)

El asesor puede entrar a todo. El cajero solo ve el Panel, los Préstamos (solo lectura) y los Pagos. Si el cajero intenta entrar a otra parte, el servidor le responde 403.

## Cómo ejecutarlo

Necesitas tener Node.js 20 o superior.

```bash
npm install
npm run dev
```

Con eso se levanta la API en el puerto 3001 y la interfaz en http://localhost:5173.

Si lo quieres en modo producción (todo en un solo servidor, http://localhost:3001):

```bash
npm run build
npm start
```

Otros comandos que usamos:

- `npm test`: corre las 16 pruebas
- `npm run typecheck`: revisa los tipos
- `npm run db:reset`: borra la base de datos (se vuelve a crear sola al iniciar)

## Datos de demostración

Para la exposición preparamos datos de ejemplo. Primero hay que detener el servidor, porque esto reemplaza la base actual:

```bash
npm run db:demo
npm run dev
```

Se cargan 10 clientes y 11 préstamos en todos los estados, con pagos, penalidades y notificaciones. Las fechas se calculan a partir de hoy, así que siempre se ven actuales. Para mostrar en vivo:

- **PR-0010** y **PR-0011**: están solicitados. Se pueden evaluar y aprobar.
- **PR-0009**: está aprobado. Se puede desembolsar y ahí se genera el cronograma.
- **PR-0007**: está vigente pero con una cuota vencida. Se muestra con *Mora y cobranzas → Verificar moras*.
- **PR-0004** y **PR-0005**: están en mora. Se cobran desde *Pagos* con su penalidad.
- **PR-0008**: fue rechazado (score 480 y calificación DEF).

La base de datos se crea sola en `data/kuntur.db`.

Para probar rápido sin los datos de demo: en *Configuración* hay un botón para cargar clientes de ejemplo, y después se crea una *Nueva solicitud*. Si quieres simular atrasos, cambia la *fecha del sistema* en Configuración y luego usa *Verificar moras*.

## Base de datos

El esquema está en `server/db/schema.sql`. Las tablas son:

- `usuarios` y `sesiones`
- `modalidades` y `cargos` (son catálogos que se pueden configurar)
- `clientes`
- `prestamos`, `prestamo_cargos`, `cuotas` y `pagos`
- `eventos` (el historial) y `notificaciones`, que se quedan aunque se elimine el préstamo
- `central_riesgos` (simula el sistema externo) y `configuracion`

Las tasas y porcentajes se guardan como fracción (0.30 es 30 %). La TEA se copia al préstamo cuando se solicita, así que si después cambia la tasa, los préstamos que ya existen no se afectan.

## Cómo está organizado

```
server/domain/        reglas del negocio (no tocan la base de datos)
  modalidades.ts      Personal, Estudiantil, Hipotecario y Vehicular
  fabrica-modalidades Factory
  cargos.ts           Decorator (desgravamen, seguro de vida, envío físico)
  estados.ts          State (solicitado, aprobado, vigente, en mora, cancelado, rechazado)
  prestamo.ts         el préstamo, que también es el sujeto del Observer
  riesgo.ts           Adapter de la central de riesgos
  evaluacion.ts       reglas para aprobar
server/repositories/  consultas SQL
server/services/      casos de uso y observadores (correo, SMS, cobranzas, auditoría, historial)
server/routes/        API REST, validaciones y permisos por rol
src/                  interfaz en React
```

Para agregar una **modalidad nueva** se crea una clase que extienda `ModalidadBase`, se registra en `ModalidadFactory.registrar(...)` y se agrega una fila en la tabla `modalidades`.
Para un **cargo nuevo** se crea un decorador, se usa `registrarCargo(...)` y se agrega una fila en `cargos`.

## Reglas del sistema

- La cuota se calcula con el sistema francés a partir de la TEA.
- Cargos mensuales: desgravamen 0.077 % del monto, seguro de vida S/ 9.90 y envío físico S/ 10.00 (son los valores de los ejemplos del informe).
- Para aprobar un préstamo se pide score de 600 o más, calificación SBS NOR o CPP, y que la cuota no pase del 40 % del ingreso.
- Penalización por mora, calculada sobre la cuota:
  - Personal: 0.10 % diario + S/ 15
  - Estudiantil: 0.05 % diario, después de 5 días de tolerancia
  - Vehicular: 0.12 % diario + S/ 30
  - Hipotecario: 0.04 % diario, con tope del 5 % de la cuota (esta regla la definimos nosotras y se puede cambiar en `PrestamoHipotecario`)
- Solo se pueden eliminar préstamos que estén SOLICITADO o RECHAZADO. Un cliente que tiene préstamos no se puede eliminar.
- Los correos y SMS solo se registran en el sistema, no se envían mensajes de verdad.