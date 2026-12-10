# Reporte comparativo de cobertura – PersonaService

Archivo medido: `backend/src/persona/persona.service.ts`
Herramienta: Jest 30 con cobertura V8 (`--coverage`), ejecutado en modo ESM.
Comandos:

- Inicial: `node --experimental-vm-modules node_modules/jest/bin/jest.js src/persona -t "C01|C06" --coverage --collectCoverageFrom=src/persona/persona.service.ts`
- Final: `npm run test:jest -- src/persona --coverage --collectCoverageFrom=src/persona/persona.service.ts`

## Resultados

| Métrica | Inicial (C01, C06) | Final (C01–C10) | Variación |
|---|---|---|---|
| Sentencias | 31 / 42 = **73.80 %** | 42 / 42 = **100 %** | +26.20 pp |
| Ramas | 4 / 6 = **66.66 %** | 10 / 11 = **90.91 %** | +24.25 pp |
| Funciones | 4 / 7 = **57.14 %** | 7 / 7 = **100 %** | +42.86 pp |
| Líneas | **73.80 %** | **100 %** | +26.20 pp |
| Casos ejecutados | 2 pasan, 8 omitidos | 10 pasan | — |

Líneas no cubiertas en la ejecución inicial: 21-22 (`findAll`), 29-30 (retorno de `findOne` con persona existente), 33-36 (`update`), 39-41 (`remove`).

En la ejecución final, la única rama sin cubrir está en la línea 12 (declaración del parámetro del constructor, con 0 ejecuciones). No corresponde a lógica de negocio del servicio.

## Interpretación

1. **La cobertura inicial es parcial.** C01 y C06 solo ejercitan `create` (camino de éxito) y el camino de error de `findOne`. Eso deja sin ejecutar tres funciones (`findAll`, `update`, `remove`) y el camino exitoso de `findOne`. Por eso las funciones pasan de 57 % (4 de 7) a 100 %: las tres funciones que faltaban las cubren los casos C03, C04, C07–C10.
2. **La cobertura final es completa en sentencias, funciones y líneas.** Cada instrucción y cada método del servicio se ejecuta al menos una vez en los diez casos.
3. **Las ramas tienen un matiz.** El 90.91 % significa 10 de 11 ramas. La rama pendiente está en la declaración del constructor, no en las decisiones de negocio: el `if (!persona)` de `findOne` queda cubierto en ambos sentidos por C05 y C06, y `update` y `remove` reutilizan ese mismo `findOne`, cubierto por C07–C10. Para llegar al 100 % habría que cambiar el código del servicio, no añadir pruebas, así que lo dejo documentado.
4. **Los denominadores de ramas no son iguales entre las dos ejecuciones.** El proveedor V8 solo reporta las ramas que se instrumentan en la ejecución (6 en la inicial, 11 en la final). Por eso el porcentaje de ramas compara fracciones de tamaño distinto; la lectura más fiable es que la cobertura de ramas sube y que las ramas ejecutadas en la inicial siguen cubiertas en la final.
5. **Frente al umbral del proyecto.** `vitest.config.ts` exige 80 % en líneas, funciones, ramas y sentencias. La ejecución inicial (73.8 % en líneas y sentencias, 57.14 % en funciones) no lo cumpliría; la final sí lo cumple en las cuatro métricas. Ese umbral se configura en Vitest, no en Jest, así que aquí es una referencia, no una regla aplicada por Jest.

## Conclusión

Con solo C01 y C06 el servicio queda en 73.8 % de líneas y 57 % de funciones. Con los diez casos llega a 100 % de líneas, sentencias y funciones, y a 90.91 % de ramas. La mejora la aportan los casos C03 a C05 y C07 a C10. C02 no suma cobertura de líneas ni de funciones, porque `create` ya queda cubierta por C01; su valor es verificar el camino de error.
