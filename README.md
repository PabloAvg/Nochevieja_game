# Año nuevo Garfes

Juego de misiones familiares para Nochevieja, pensado para móviles y sin servidor. Las misiones son provisionales y se pueden editar en `site/missions.js`.

Cada persona juega en su propio navegador. Las misiones y preguntas se mezclan aleatoriamente: completar una misión suma 200 puntos; acertar una pregunta suma 100 y fallarla resta 100, incluso si la puntuación queda por debajo de cero. Cada pregunta solo admite una respuesta y muestra la solución antes de continuar. La mesa comprueba las misiones antes de marcarlas como completadas. El cambio manual está disponible una vez cada cinco minutos y resolver un reto no reinicia ese plazo. La partida se guarda en el almacenamiento local del navegador: borrar sus datos, cambiar de navegador o dispositivo, o utilizar navegación privada puede hacer que se pierda. No hay clasificación compartida ni sincronización entre dispositivos.

El juego no tiene hora de cierre. Reiniciar borra la puntuación, el temporizador y el historial de misiones y preguntas tras escribir `REINICIAR`.

Cada reto mostrado se registra, también si se cambia sin completar, y no vuelve a salir en esa partida. Cuando se agotan, es necesario reiniciar. En las partidas anteriores al historial solo se conoce la misión que estaba activa: las que se mostraron antes podrían volver a aparecer. Las misiones y preguntas tienen identificadores permanentes en `site/missions.js` y `site/questions.js`: al editarlas o reordenarlas, conserva sus identificadores; para añadir una, utiliza un identificador nuevo que nunca se haya usado, ni siquiera en retos eliminados. El siguiente disponible es `m61` para misiones y `q55` para preguntas. Si se elimina el reto activo, se asigna otro sin perder la puntuación ni el temporizador. Las respuestas a las preguntas también se guardan, para impedir volver a puntuar recargando; no cambies el orden de sus opciones mientras haya partidas en curso.

## Desarrollo

Se necesita Node.js 22 o superior para ejecutar las pruebas:

```powershell
npm test
```

Para probar la web, sirve la carpeta `site` con cualquier servidor HTTP estático y abre la dirección local en el navegador. No es necesario instalar dependencias. La tipografía se descarga de Google Fonts si hay conexión; sin ella se utilizan fuentes alternativas.

## Publicación

El flujo `.github/workflows/pages.yml` prepara el sitio para GitHub Pages únicamente mediante ejecución manual. Para utilizarlo, configura el origen de Pages como **GitHub Actions** en los ajustes del repositorio. La publicación requiere autorización y configuración de GitHub Pages; el flujo no se ha ejecutado como parte del desarrollo.

**Privacidad:** el juego contiene información familiar. Un repositorio privado no garantiza que el sitio de GitHub Pages sea privado: el contenido publicado podría ser público. Además, GitHub Free requiere un repositorio público para Pages. Antes de publicar, decide cómo restringir el acceso al juego.
