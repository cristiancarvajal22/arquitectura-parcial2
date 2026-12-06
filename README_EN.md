# Los Anunakis · 8-bit computer simulator

[Español](README.md)

An 8-bit computer simulator built with Google Sheets and Apps Script. The CPU exposes registers, the ALU, six bus segments, the 40-bit control word, paging and FIFO, two cache levels (split L1I/L1D and unified L2), a keyboard queue, and an eight-character LCD.

## Run and demonstrate

1. Open the team spreadsheet and choose **Simulador P2 → Abrir CPU visual**.
2. Select **Aritmética**, **Eco** or **Accesos dispersos**, and click **Cargar programa**.
3. Use **Ejecutar rápido** to run bounded batches, **Ver recorrido** to replay the bus activity, or **1 instrucción** to complete one instruction. **1 micropaso** remains available for signal-level explanations.
4. Add your own assembly source through the **Editor** tab and catalog. The [user and installation manual](docs/en/MANUAL.md) covers creating, opening, editing, deleting and running saved programs.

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
