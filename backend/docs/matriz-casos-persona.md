# Matriz de casos de prueba – PersonaService (C01–C10)

Archivo de pruebas: `backend/src/persona/persona.service.spec.ts`
Ejecución: `npm run test:jest -- src/persona` (Jest, con ts-jest en modo ESM).
Patrón: AAA (ARRANGE / ACT / ASSERT). Persistencia sustituida con mocks (`jest.fn()`) del repositorio TypeORM; no se requiere PostgreSQL ni Docker.

| ID | Método | Escenario | Mocks | Resultado esperado | Aserciones principales |
|---|---|---|---|---|---|
| C01 | `create` | DTO válido y guardado correcto | `create` devuelve la persona; `save` resuelve la persona | Devuelve la persona guardada | `create` llamado con el DTO; `save` llamado con la persona; resultado igual a la persona |
| C02 | `create` | El guardado falla por violación de unicidad | `create` devuelve la persona; `save` rechaza con error | Se propaga el error | `rejects.toThrow('violación de unicidad')` |
| C03 | `findAll` | Existen dos personas registradas | `find` resuelve la lista de dos | Devuelve la lista completa | `find` llamado 1 vez; resultado igual a la lista |
| C04 | `findAll` | No hay registros | `find` resuelve `[]` | Devuelve lista vacía | resultado igual a `[]` |
| C05 | `findOne` | El UUID existe | `findOneBy` resuelve la persona | Devuelve la persona | `findOneBy` llamado con `{ id_persona }`; resultado igual a la persona |
| C06 | `findOne` | El UUID no existe | `findOneBy` resuelve `null` | Lanza `NotFoundException` | `rejects.toThrow(NotFoundException)` |
| C07 | `update` | Se cambia solo el correo de una persona existente | `findOneBy` resuelve la persona; `save` devuelve su argumento | Se actualiza el correo y se conservan los demás campos | `save` llamado con `id_persona` y nuevo correo (`objectContaining`); `correo` nuevo; `nombres` sin cambios |
| C08 | `update` | El UUID no existe | `findOneBy` resuelve `null` | Lanza `NotFoundException` sin guardar | `rejects.toThrow(NotFoundException)`; `save` no llamado |
| C09 | `remove` | La persona existe | `findOneBy` resuelve la persona; `remove` resuelve la persona | Elimina la persona | `remove` llamado con la persona |
| C10 | `remove` | El UUID no existe | `findOneBy` resuelve `null` | Lanza `NotFoundException` sin borrar | `rejects.toThrow(NotFoundException)`; `remove` no llamado |

## Resultado de ejecución

Los 10 casos pasan (`Tests: 10 passed, 10 total`).
