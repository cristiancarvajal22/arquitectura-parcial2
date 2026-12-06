# Team and verification

[Español](../es/EQUIPO_Y_VERIFICACION.md)

| Member | GitHub | Integration area |
|---|---|---|
| Cristian | `cristiancarvajal22` | CPU and buses |
| Marcelo | `marceloaguilera777` | Virtual memory |
| Joseph | `JosephPerez725` | Cache hierarchy |

The project initially assigned 16 issues and 57 relative effort points to each member. Issues record the owner, acceptance criteria and evidence. Team members implement, document and review each other's changes.

The [GitHub Project board](https://github.com/users/cristiancarvajal22/projects/6) tracks Backlog, To Do, In Progress, In Review and Done. An issue can move to Done once its checks and integration are recorded. Feature branches target `develop`, and the stable release moves to `main` after review.

## Verification

- Arithmetic ends with AX=35 and VA 300=35.
- Echo waits for keyboard input and displays ABCDEFGH after those eight characters are sent.
- Scattered accesses end with DX=71 and show FIFO replacement and dirty page saves.
- In the catalog, create a separate program, open it in Editor, save an edit, run it and delete the saved entry. Built-in demos are protected from those edits.
- In the visual CPU, check PC to MAR during Fetch, MDR to IR for an instruction byte, and the memory or I/O routes with their confirmed control signals.

The [English user manual](MANUAL.md) lists the installation steps and what to check in the live spreadsheet. [Recorded machine traces](../evidence/integration/demos.json) are structured data from local executions.
