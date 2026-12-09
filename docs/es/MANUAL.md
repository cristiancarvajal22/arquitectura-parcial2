# Instalación y uso · Google Sheets

Responsable: Marcelo · tarea #38.

[English](../en/MANUAL.md)

## Instalar la versión integrada

1. Abrir la planilla con una cuenta que tenga permiso de edición.
2. Entrar en **Extensiones → Apps Script**.
3. Copiar el contenido completo de [`dist/SimuladorP2.gs`](../../dist/SimuladorP2.gs).
4. Crear una secuencia de comandos llamada `IntegracionP2` y pegar el contenido.
5. El paquete contiene todas sus dependencias. Conservar una copia de los scripts previos en Git y evitar dos versiones distintas de las mismas funciones globales. Los antiguos ejemplos `mmuPreview*` no son el motor.
6. Guardar. Seleccionar **P2_Setup** y ejecutar. Revisar los permisos de acceso a la misma planilla; no se necesitan claves, tokens, publicación web ni el botón Implementar.
7. Volver a Sheets. Se abrirá el panel lateral. Si no aparece, recargar y usar **Simulador P2 → Abrir controles**.
8. Revisar la configuración y pulsar **Activar configuración del equipo**. Esta acción inicia una ejecución nueva y vacía; el perfil técnico usa las direcciones del mapa de integración. La aprobación académica del PR se registra por separado.

El motor permanece bloqueado si el perfil tiene estado `proposal`. La activación selecciona explícitamente el perfil `team-integration-40-v1`; no modifica los ejemplos históricos del contrato.

## Cargar y ejecutar
Abre **Simulador P2 → Abrir CPU visual**. Pulsa **Siguiente instrucción** para avanzar hasta el siguiente límite de instrucción, HALT o espera de teclado. La animación presenta los eventos representativos de la instrucción y enciende los bits reales de la micropalabra. **Continuo** repite ese avance con la pausa elegida en Configuración y memoria. En **Configuración y memoria** puedes avanzar un micropaso, reiniciar o recuperar la conexión.

Selecciona una demo y pulsa **Cargar programa**. El cargador valida el código completo, conserva el mapa entre líneas y direcciones, y rechaza código en la página de E/S o saltos a direcciones que no inician una instrucción.

## Demos y resultados esperados

| Demo | Acción | Resultado |
|---|---|---|
| Aritmética | Cargar y ejecutar | AX=35, DX=5; VA 300 contiene 35 |
| Eco | Cargar; escribir ABCDEFGH y enviar al teclado; ejecutar | LCD=ABCDEFGH; cola vacía; cursor 0 |
| Accesos dispersos | Cargar y ejecutar | DX=71; fallos de página, FIFO y guardados de víctimas Dirty visibles |

En Eco, ejecutar con la cola vacía deja pendiente la misma instrucción IN. Envía caracteres y continúa con **Siguiente instrucción** o **Continuo**. Una cola llena rechaza una entrada que no cabe sin aceptar una parte oculta.

Cada instrucción actualiza la CPU, Traza y las hojas de memoria, caché o periféricos afectados por sus eventos confirmados. Pulsa Buscar, Decodificar, Ejecutar o Guardar para revisar la misma instrucción. **Simulador P2 → Actualizar hojas de detalle** vuelve a dibujar todas las vistas desde el estado actual.

## Leer los paneles

- **CPU:** registros, flags, PC/MAR de nueve bits, IR de cuatro bytes y buses. `Z`/High-Z significa ausencia de emisor, no el valor cero.
- **RAM:** 256 bytes físicos. Marcos 0..6 reemplazables; marco 7 protegido.
- **MMU_P2_011:** 16 entradas, P/PFN/Dirty/Reference, cola FIFO, VA y offset. En rojo se observa el fallo, víctima, Dirty y avance 0..32 bytes. El botón del panel permite alternar Reference de una página presente no protegida, solo mediante una acción validada y sin transacción pendiente.
- **Swap:** las 16 páginas de respaldo de 32 bytes. Una víctima Dirty se guarda completa antes de reutilizar su marco.
- **Caches:** L1I/L1D de una línea de ocho bytes; L2 de cuatro líneas. Hits, misses y tasa de aciertos son proyecciones del mismo estado confirmado. Con cero búsquedas, la tasa es 0%.
- **LCD_P2_023:** ocho caracteres y los ocho bytes de video reales. El cursor es circular: el noveno carácter reemplaza el primero. Cero se muestra como espacio; ASCII 32..126 se muestra literalmente y otros bytes como `·`.
- **Teclado:** cola, cantidad, head y tail. No existe una segunda copia de sus bytes fuera de RAM.
- **Señales:** micropalabra de integración de 40 bits: las 30 señales iniciales y diez señales para cachés, Swap y traducción. Cada buffer muestra conducción o High-Z.
- **Traza:** eventos confirmados por época, revisión, ciclo, VA/PA, emisores, receptores y señales. Reset cambia de época; el historial conserva su identificación.

La hoja es una vista. Editar sus celdas de RAM o MMU no modifica el estado persistido y el siguiente render las repone. Usar el editor ASM y las acciones validadas del panel.

## Mapa utilizado

| Región | VA | PA |
|---|---|---|
| Memoria paginada ordinaria | 0..479 | Marcos 0..6, 0..223 |
| Teclado | 480..487 | 224..231 |
| LCD | 488..495 | 232..239 |
| Reservado sin periférico | 496..511 | 240..255 |

Este mapa coincide con RAM, teclado, ensamblador y caché L2 del equipo. Los ejemplos antiguos que usaban PA 240/248 son ilustrativos, no el perfil de integración.

## Administrar programas
1. Pulsa **Nuevo** y escribe el nombre y el código ASM en el panel. **Verificar Editor** muestra el tamaño en bytes o los errores por línea.
2. Usa **Guardar nuevo** para crear una entrada. Selecciona un programa, pulsa **Abrir seleccionado** y usa **Guardar cambios** para persistir la edición.
3. **Cargar código** ensambla el borrador y **Cargar programa** ensambla la versión guardada. Ejecuta por instrucción o en continuo. Para borrar una entrada, usa **Eliminar** y confirma.

En **Operaciones con dos números**, elige suma, resta o multiplicación, escribe dos enteros entre 0 y 255 y pulsa **Cargar operación**. En 8 × 4, AX queda en 32. El resultado se guarda módulo 256. Avanza hasta `STORE [300], AX` para escribir el resultado en la dirección virtual 300. La CPU y la pestaña RAM indican la dirección física y la celda cuando la página está presente. **Eventos de la instrucción** muestra la transferencia por MDR hacia RAM.

En Eco, escribe hasta ocho caracteres ASCII, por ejemplo HOLA1234. Pulsa **Enviar** y avanza. La cola muestra los caracteres pendientes y el LCD muestra los emitidos.

El diagrama distingue emisores y receptores por color y anima los recorridos confirmados. La cuadrícula muestra los 40 bits de la micropalabra, con los activos iluminados. **Traza** conserva todos los micropasos confirmados.

## Pruebas y límites de la evidencia

Las pruebas locales verifican las tres demos mediante el motor real y comprueban el adaptador de Sheets con servicios simulados. Las trazas están en [evidence/integration](../evidence/integration/demos.json).

La validación desde otra computadora, la instalación de este paquete en la planilla y las capturas de la versión integrada deben registrarse con resultados reales. La vista aislada anterior de MMU/LCD no sustituye esa validación.

Si una acción informa `STALE_REVISION`, actualizar el panel y repetir sobre el estado actual. `BUSY` significa que otra acción conserva el bloqueo. `INVALID_PROFILE` exige revisar la configuración; no se corrige ocultando decisiones pendientes en el contrato.

Usar únicamente el paquete `SimuladorP2.gs` para esta guía; el paquete alternativo `Simulador.gs` del equipo tiene otros controles. No instalar ambos como motores activos.
