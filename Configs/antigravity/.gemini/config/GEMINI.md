# Reglas exclusivas de Antigravity

## Artefactos visuales en HTML

Cuando necesites mostrar algo visual —mockups de interfaz, comparativas de
opciones estéticas (colores, símbolos, layouts), diagramas interactivos o
reportes visuales— genera un archivo `.html` autocontenido en lugar de un
artefacto `.md`.

- **Autocontenido:** un solo archivo `.html` con CSS y JS inline, sin pasos de
  build ni dependencias externas obligatorias, listo para abrir directo en el
  navegador.
- **Ubicación:** guárdalo como archivo normal (sin `ArtifactMetadata`) en la
  carpeta `scratch/` de la conversación (o en la ruta que yo pida) y
  devuélveme el enlace `file://` clicable para abrirlo.
- **Cuándo NO hacerlo:** respuestas normales, planes de texto, listas simples
  o cuando te pida explícitamente Markdown.
