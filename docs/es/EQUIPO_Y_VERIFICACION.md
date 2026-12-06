# Equipo y verificación

[English](../en/TEAM_AND_VERIFICATION.md)

| Integrante | GitHub | Área de integración |
|---|---|---|
| Cristian | `cristiancarvajal22` | CPU y buses |
| Marcelo | `marceloaguilera777` | Memoria virtual |
| Joseph | `JosephPerez725` | Jerarquía de cachés |

El proyecto asignó inicialmente 16 tareas y 57 puntos relativos de esfuerzo a cada integrante. Las tarjetas registran responsable, criterios y evidencia. Los integrantes implementan, documentan y revisan los cambios de sus compañeros.

El [tablero de GitHub Project](https://github.com/users/cristiancarvajal22/projects/6) usa Backlog, To Do, In Progress, In Review y Done. Una tarjeta puede pasar a Done cuando estén registradas sus comprobaciones y la integración. Las ramas de trabajo se integran a `develop` y la versión estable pasa a `main` después de la revisión.

## Verificación

- Aritmética termina con AX=35 y VA 300=35.
- Eco espera al teclado y muestra ABCDEFGH al enviar esos ocho caracteres.
- Accesos dispersos termina con DX=71 y muestra reemplazos FIFO y guardado de páginas modificadas.
- En el catálogo, crea un programa propio, ábrelo en Editor, guarda una edición, ejecútalo y elimina la entrada. Las demos originales están protegidas contra esos cambios.
- En la CPU visual, comprueba PC hacia MAR durante Fetch, MDR hacia IR para un byte de instrucción y los recorridos de memoria o E/S con sus señales confirmadas.

El [manual](MANUAL.md) incluye la instalación y lo que se debe comprobar en la hoja en vivo. Las [trazas del motor](../evidence/integration/demos.json) son datos estructurados de ejecuciones locales.
