import { z } from 'zod'

export const esquemaCliente = z.object({
  dni: z.string().regex(/^\d{8}$/, 'El DNI debe tener exactamente 8 dígitos.'),
  nombres: z.string().trim().min(2, 'Ingresa los nombres del cliente.').max(80),
  apellidos: z.string().trim().min(2, 'Ingresa los apellidos del cliente.').max(80),
  correo: z.string().trim().email('Ingresa un correo válido.').max(120),
  celular: z.string().regex(/^9\d{8}$/, 'El celular debe tener 9 dígitos y empezar con 9.'),
  ingresoMensual: z.number({ error: 'Ingresa el ingreso mensual.' }).positive('El ingreso mensual debe ser mayor que cero.').max(1_000_000),
  esEstudiante: z.boolean(),
})

export const esquemaSolicitud = z.object({
  clienteId: z.number({ error: 'Selecciona un cliente.' }).int().positive(),
  modalidad: z.string({ error: 'Selecciona una modalidad.' }).min(1),
  monto: z.number({ error: 'Ingresa el monto.' }).positive('El monto debe ser mayor que cero.'),
  plazoMeses: z.number({ error: 'Ingresa el plazo.' }).int('El plazo debe ser un número entero de meses.'),
  cargos: z.array(z.string()).default([]),
})

export const esquemaRechazo = z.object({
  motivo: z.string().trim().min(5, 'Indica el motivo del rechazo (mínimo 5 caracteres).').max(300),
})

export const esquemaLogin = z.object({
  usuario: z.string().trim().min(1, 'Ingresa tu usuario.').max(100),
  clave: z.string().min(1, 'Ingresa tu contraseña.').max(100),
})

export const esquemaFecha = z.object({ fecha: z.string() })
