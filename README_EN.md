# Los Anunakis · 8-bit computer simulator

[Español](README.md)

An 8-bit computer simulator built with Google Sheets and Apps Script. The CPU exposes registers, the ALU, six bus segments, the 40-bit control word, paging and FIFO, two cache levels (split L1I/L1D and unified L2), a keyboard queue, and an eight-character LCD.

## Run and demonstrate

1. Open the team spreadsheet and choose **Simulador P2 → Abrir CPU visual**.
2. Select **Aritmética**, **Eco** or **Accesos dispersos**, and click **Cargar programa**.
3. Select **Siguiente instrucción** to complete one instruction and see its transfers. **Continuo** repeats the same sequence with a configurable pause.
4. Edit and save assembly programs directly in the CPU view. You can prepare a multiplication with two numbers and send custom keyboard input in the same view. The [user and installation manual](docs/en/MANUAL.md) covers the catalog and illuminated control word.

## Technical documentation

| Topic | English reference |
|---|---|
| CPU, registers, ISA and memory map | [Architecture and instruction set](docs/en/ARCHITECTURE_ISA.md) |
| State, interfaces and events | [Shared contracts](docs/en/CONTRACTS.md) |
| Buses, arbitration and control | [Buses](docs/en/BUSES.md) · [Micro-word](docs/en/MICROWORD.md) |
| Caches and paging | [Cache and control](docs/en/CACHES_CONTROL.md) · [L2](docs/en/L2.md) · [Page coherence](docs/en/PAGE_COHERENCE.md) · [Swap](docs/en/SWAP.md) |
| Execution, visual CPU and keyboard waits | [Integration](docs/en/INTEGRATION.md) · [Clock](docs/en/CLOCK.md) |
| Team roles, workflow and checks | [Team and verification](docs/en/TEAM_AND_VERIFICATION.md) |

## Build and verify locally

```sh
node scripts/prepare-test-deps.cjs
node scripts/build-marcelo.cjs --check
node --test tests/contracts/*.mjs tests/unit/*.mjs tests/unit/*.cjs tests/integration/*.cjs tests/acceptance/*.cjs
node scripts/demo-evidence.cjs --check
```

The Apps Script bundle is generated from source with `node scripts/build-marcelo.cjs`. The [user manual](docs/en/MANUAL.md) explains the bound installation and separate live checks.

## Preserved alternative adapter

Joseph's instruction-level adapter remains in `src/core/simulator.js`, `src/sheets/app.js` and `dist/Simulador.gs` (built with `scripts/build-app.cjs`). Marcelo's microstep bundle is `dist/SimuladorP2.gs` (built with `scripts/build-marcelo.cjs`, initialized with `P2_Setup`). Use one package/motor per execution. Both adapters retain their authorship and have separate entry points.
