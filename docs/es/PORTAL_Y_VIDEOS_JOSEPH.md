# Examen Final · portal y cápsulas de Joseph

Responsable: Joseph Pérez. Código del portal: `index.html`, `assets/site.css`, `assets/site.js`, `assets/videos.js` y `assets/logo-los-anunakis.webp`.

## Publicación

El portal es estático y usa rutas relativas para funcionar en GitHub Pages bajo `/arquitectura-parcial2/`. Se integra por PR a `develop` y después el equipo integra `develop` en `main`. El propietario debe activar GitHub Pages en **Settings → Pages** apuntando a `main` y la raíz del repositorio, y verificar desde un navegador sin sesión que `https://cristiancarvajal22.github.io/arquitectura-parcial2/` abre de verdad. La URL es una expectativa hasta que se compruebe.

Los enlaces del portal apuntan al repositorio, el tablero, la hoja, el mapa/ISA y los manuales ES/EN. El selector de idioma cambia también las rutas al manual y la arquitectura. El logotipo se adjuntó sin alterar la imagen entregada por el equipo.

### Datos aún necesarios

- Las fotografías entregadas por Cristian, Marcelo y Joseph ya están en `assets/` y sustituyen las iniciales del portal. Las biografías ES/EN describen el reparto comunicado por el equipo; cada integrante puede revisar su texto antes de la entrega.
- Enlace público verificado a las diapositivas; todavía no se muestra uno inexistente.
- Joseph ya proporcionó las URL de sus cinco videos, registradas en `assets/videos.js`. El portal permite verlos y avisa que faltan las pistas CC ES/EN. Cambiar `ccEs` y `ccEn` a `true` solo tras revisar cada pista sincronizada; los otros once espacios siguen sin enlace.

| Video de Joseph | Enlace |
| --- | --- |
| Par 2 · teoría | https://youtu.be/KYzllZ_gazw |
| Par 2 · práctica | https://youtu.be/RJyXqL-5V2c |
| Par 4 · teoría | https://youtu.be/-cy0m5Y3KRg |
| Par 4 · práctica | https://youtu.be/IrBRo8nLFAA |
| Par 7 · teoría | https://youtu.be/gHN2kqebdGA |

## Las cinco cápsulas asignadas a Joseph

Cada video debe durar **como máximo cinco minutos**; el equipo planea de dos a tres minutos. Debe verse el rostro del expositor en parte de la pantalla, y el video debe tener títulos y subtítulos CC revisados en español e inglés. El guion del compañero puede usarse como base después de verificarlo contra la rúbrica y contra la versión final del simulador.

| Par | Tipo | Secuencia breve para grabar | Prueba visible |
| --- | --- | --- | --- |
| 2: buses | Teoría | Explicar dirección, datos y control; comparar bus interno/externo; un emisor por segmento y demás High-Z; `En_PC` y `Ld_MAR` como ejemplo. | Dibujo de PC → MAR y señales de la micro-palabra. |
| 2: buses | Práctica | Abrir **CPU**, **Señales** y **Traza**; hacer un STEP; señalar emisor, receptores y bits activos. | Mostrar el mismo ciclo en la hoja; no narrar una animación inexistente. |
| 4: páginas | Teoría | VA = página + desplazamiento; P=0 produce Page Fault; FIFO elige víctima; Dirty implica guardar 32 bytes en Swap antes de reutilizar marco. | Ejemplo de tabla VPN/PFN/Dirty y recorrido. |
| 4: páginas | Práctica | Con la versión final de Marcelo, cargar accesos dispersos y detenerse en un Page Fault; mostrar MMU, Swap y Traza; continuar hasta ver el resultado. | Captura del fallo real y de la carga; indicar si la víctima estaba Dirty o no. |
| 7: metodología | Teoría | Kanban: To Do → In Progress → Review → Done, límite WIP; Gitflow: `main` estable, `develop` integra, ramas feature, commits y PR revisados. | Issue propia, rama y PR reales; Cristian hace el video práctico del par 7. |

La práctica del par 4 depende de que Marcelo entregue su único motor `.gs`. No grabar una demostración con resultados viejos haciéndola pasar por el simulador final.

### Flujo de producción de un video

1. Escribir tres frases: qué problema resuelve, qué ocurre paso a paso y dónde verlo o comprobarlo.
2. Ensayar la demostración **antes** de grabar; cerrar ventanas privadas y dejar abiertas las pestañas necesarias.
3. Grabar pantalla y rostro; verificar que voz, cursor y texto sean legibles.
4. Preparar transcripciones temporizadas ES y EN (por ejemplo, dos archivos `.srt`). Subir ambas pistas de subtítulos CC al video. Un subtítulo incrustado sobre la imagen por sí solo no demuestra dos pistas seleccionables.
5. Ver el video publicado completo en ambos idiomas, comprobar duración y URL, añadirlo al catálogo y enlazar la evidencia en la issue #84.

## Pruebas de la hoja final (issue #86)

Marcelo instala y unifica Apps Script. Joseph **no modifica** esa versión. Cuando Marcelo avise que está lista, Joseph verifica los tres programas con la hoja real: Aritmética (AX=35, DX=5, VA 300=35 según la demo integrada), Eco (teclear `ABCDEFGH`, LCD idéntico y cola vacía) y Accesos dispersos (DX=71, Page Faults y desalojo de página Dirty). Registrar capturas, fecha y si hubo errores o lentitud. Los resultados anteriores de Node no sustituyen estas ejecuciones reales.

## Recorrido de defensa

Portal → hoja → STEP → CPU/Señales/Traza → código de `src/core/machine.js` y `src/buses/arbiter.js`. Para Page Fault: MMU/Swap/Traza → etapas `translate`, `save-page`, `load-page` de `memoryTick`. Para metodología: issue → rama → commits → PR → revisión → merge. En cada paso responder «qué hace, dónde se ve, dónde está implementado y cómo se comprueba».
