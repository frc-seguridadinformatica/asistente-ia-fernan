# Nexo Asistente

Asistente virtual moderno y personalizable con soporte para múltiples motores de inteligencia artificial (**Ollama**, **Hermes**, **APIs externas compatibles con OpenAI** y **motor integrado en el servidor**), comandos de voz, lectura en tiempo real durante el streaming y almacenamiento local de historiales.

---

## Características principales

- **Conexión multimotor**
  - **Asistente Integrado**: listo para usar a través de la ruta de servidor `/api/chat` con respuestas en streaming (SSE).
  - **Ollama (local o en red)**: detección automática de modelos instalados (`/api/tags`) y streaming en tiempo real.
  - **Hermes**: compatibilidad directa tanto vía Ollama (`hermes3`) como mediante servidores OpenAI/vLLM/LM Studio (`/v1/chat/completions`).
  - **API Externa**: conexión a cualquier endpoint compatible con OpenAI desde el navegador o de forma segura mediante variables de entorno del servidor (`/api/external-env/chat`).
- **Voz en tiempo real y comandos**
  - Dictado por voz con la API Web Speech del navegador (`es-ES`, `es-MX`, `es-419`, `en-US`).
  - **Lectura en tiempo real**: cola de síntesis de voz (`speechSynthesis`) que pronuncia cada frase conforme llegan los fragmentos en streaming, con ajuste de voz del sistema, velocidad y tono.
  - **Modo manos libres**: envía el dictado automáticamente y reactiva el micrófono al finalizar la lectura sin capturar el propio audio del asistente.
  - **Comandos de voz** integrados para controlar la interfaz sin tocar la pantalla.
- **Interfaz visual, personalizable y responsive**
  - Adaptada a móviles, tabletas y escritorio (objetivos táctiles amplios, área segura y desplazamiento interno en bloques de código).
  - Modo **Claro** y **Oscuro**, **6 paletas de color** (*Aurora*, *Selva*, *Atardecer*, *Océano*, *Orquídea* y *Terracota*), estilos de chat (*Burbujas modernas* o *Editorial limpio*), densidad (*Cómoda* o *Compacta*) e instrucción del sistema personalizable.
  - Visualizador de ondas de audio activo durante el dictado, la generación o la lectura.
- **Almacenamiento local de historiales**
  - Persistencia automática en `localStorage` en el dispositivo del usuario.
  - Búsqueda en tiempo real por título o contenido, fijado de chats, renombrado en línea, exportación individual a **Markdown (`.md`)** y exportación/importación completa de respaldos en **JSON (`.json`)**.

---

## Comandos de voz disponibles

Con el micrófono activo y la detección de comandos habilitada, puedes pronunciar:

| Comando | Acción |
| --- | --- |
| `"Nueva conversación"` / `"Nuevo chat"` | Inicia una conversación nueva |
| `"Leer último mensaje"` / `"Leer respuesta"` | Lee en voz alta la última respuesta del asistente |
| `"Detener lectura"` / `"Silencio"` | Detiene inmediatamente la lectura en curso |
| `"Activar lectura"` / `"Lectura automática"` | Activa la lectura en tiempo real |
| `"Desactivar lectura"` | Desactiva la lectura en tiempo real |
| `"Modo oscuro"` / `"Modo claro"` | Cambia el tema visual |
| `"Limpiar chat"` / `"Borrar conversación"` | Vacía los mensajes de la conversación actual |
| `"Abrir configuración"` / `"Cerrar configuración"` | Abre o cierra el panel de ajustes |
| `"Apagar micrófono"` / `"Detener micrófono"` | Detiene el reconocimiento de voz |

---

## Requisitos e instalación

- **Node.js** `>= 22`
- **npm** o **bun**

1. Instala las dependencias:

```bash
npm install
```

2. Configura las variables de entorno tomando `.env.example` como plantilla (por ejemplo, en `.env` o en el panel de secretos de tu entorno):

```env
GEMINI_API_KEY="TU_CLAVE"
APP_URL="http://localhost:3000"

# Opcional: API externa compatible con OpenAI gestionada en el servidor
EXTERNAL_API_URL=""
EXTERNAL_API_KEY=""
EXTERNAL_API_MODEL=""
```

3. Inicia el servidor de desarrollo (puerto `3000`):

```bash
npm run dev
```

---

## Scripts disponibles

- `npm run dev`: inicia el servidor Express con middleware de Vite en modo desarrollo (`tsx server.ts`).
- `npm run build`: genera la compilación de producción del frontend en `dist/` (`vite build`).
- `npm run start`: ejecuta el servidor en producción sirviendo los archivos compilados (`node server.ts`).
- `npm run lint`: verifica los tipos de TypeScript sin emitir archivos (`tsc --noEmit`).

---

## Uso con Ollama o Hermes en local

Si ejecutas Ollama en tu equipo y accedes a la aplicación desde el navegador, habilita CORS al iniciar el servicio para permitir la conexión local directa:

```bash
OLLAMA_ORIGINS="*" ollama serve
```

Después abre **Configuración → Conexión IA**, selecciona **Ollama** o **Hermes**, introduce la URL (por defecto `http://localhost:11434`) y pulsa **Detectar** para listar tus modelos instalados.

---

## Notas sobre navegador y privacidad

- El reconocimiento de voz (`SpeechRecognition`) funciona mejor en navegadores basados en Chromium (Chrome, Edge) y requiere permiso de micrófono.
- El historial de chats y preferencias se almacena únicamente en el `localStorage` del navegador.
- Las claves del motor integrado y de `EXTERNAL_API_KEY` permanecen exclusivamente en el servidor y nunca se exponen al cliente.
