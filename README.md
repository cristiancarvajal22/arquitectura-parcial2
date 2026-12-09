# Los Anunakis · Simulador de computadora de 8 bits

[English](README_EN.md)

Simulador de una computadora de 8 bits en Google Sheets y Apps Script. La CPU muestra registros, ALU, seis segmentos de bus, la micropalabra de 40 bits, paginación con FIFO, cachés L1I, L1D y L2, cola de teclado y una pantalla LCD de ocho caracteres.

## Ejecutar y demostrar

1. Abre la planilla del equipo y selecciona **Simulador P2 → Abrir CPU visual**.
2. Elige **Aritmética**, **Eco** o **Accesos dispersos** y pulsa **Cargar programa**.
3. Pulsa **Siguiente instrucción** para avanzar una instrucción y ver sus transferencias. **Continuo** repite ese recorrido con la pausa que elijas.
4. Edita ASM en la CPU visual y guarda tus programas. Puedes preparar una multiplicación con dos números y enviar texto desde el teclado de la misma vista. El [manual de uso e instalación](docs/es/MANUAL.md) describe el catálogo y la micropalabra iluminada.

## Documentación técnica

| Tema | Referencia en español |
|---|---|
| CPU, registros, ISA y mapa de memoria | [Arquitectura y repertorio de instrucciones](docs/es/ARQUITECTURA_ISA.md) |
| Estado, interfaces y eventos | [Contratos compartidos](docs/es/CONTRATOS.md) |
| Buses, arbitraje y control | [Buses](docs/es/BUSES.md) · [Micropalabra](docs/es/MICROPALABRA.md) |
| Cachés y paginación | [Cachés y control](docs/es/CACHES_CONTROL.md) · [L2](docs/es/L2.md) · [Coherencia de páginas](docs/es/COHERENCIA_PAGINAS.md) · [Swap](docs/es/SWAP.md) |
| Ejecución, CPU visual y espera de teclado | [Integración](docs/es/INTEGRACION.md) · [Reloj](docs/es/RELOJ.md) |
| Equipo, organización y comprobaciones | [Equipo y verificación](docs/es/EQUIPO_Y_VERIFICACION.md) |

## Construir y verificar localmente

```sh
node scripts/prepare-test-deps.cjs
node scripts/build-marcelo.cjs --check
node --test tests/contracts/*.mjs tests/unit/*.mjs tests/unit/*.cjs tests/integration/*.cjs tests/acceptance/*.cjs
node scripts/demo-evidence.cjs --check
```

El paquete de Apps Script se genera desde el código con `node scripts/build-marcelo.cjs`. El [manual](docs/es/MANUAL.md) explica la instalación vinculada y las comprobaciones en la planilla.

## Adaptador alternativo del equipo

Se conserva el coordinador por instrucción de Joseph: `src/core/simulator.js`, `src/sheets/app.js` y `dist/Simulador.gs`, generado con `scripts/build-app.cjs`. El paquete de micro-pasos de Marcelo es `dist/SimuladorP2.gs`, generado con `scripts/build-marcelo.cjs`, y se instala con `P2_Setup`. Usar un solo paquete/motor por ejecución. La diferencia entre STEP por instrucción y STEP por micro-paso se documenta en [la evidencia de Joseph](docs/evidence/INTEGRACION_FINAL.md) y [la integración de Marcelo](docs/es/INTEGRACION.md).
