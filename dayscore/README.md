# DayScore

Diario personal para puntuar cada día (0–100), escribir lo que ha pasado y llevar tus horas de deporte, de lectura y el dinero ganado. Es gratis y no necesita registro ni servidor: todos los datos se quedan en el dispositivo.

## Estructura

```
dayscore/
├── www/                     ← la aplicación (esto es lo que se publica)
│   ├── index.html           estructura de las 4 secciones
│   ├── styles.css           diseño
│   ├── app.js               lógica: guardado, cálculos, calendario, gráficos, copias
│   ├── sw.js                funcionamiento sin conexión
│   ├── manifest.webmanifest datos para instalarla como app
│   └── icons/               iconos
├── resources/icon-1024.png  icono grande para las tiendas
└── README.md
```

No hay dependencias ni bibliotecas externas: los gráficos son SVG hechos a mano, así que todo funciona sin Internet.

## Usarla en tu ordenador

- **Rápido:** abre `www/index.html` con doble clic.
- **Recomendado** (activa el modo sin conexión): desde la carpeta `www`, ejecuta `python3 -m http.server 8000` y abre `http://localhost:8000`.

## Publicarla gratis en Internet

Sube el contenido de `www/` a cualquier hosting estático gratuito: **Netlify** (arrastrar y soltar la carpeta en app.netlify.com/drop), **GitHub Pages** o **Cloudflare Pages**. Desde el móvil se puede instalar con «Añadir a pantalla de inicio».

Si cambias algún archivo, sube la versión en `sw.js` (`dayscore-v1` → `dayscore-v2`) para que los usuarios reciban la actualización.

## Datos

- Se guardan en el `localStorage` del navegador con la clave `dayscore.data.v1`.
- Formato: `{ "version": 1, "days": { "2026-12-05": { "score": 80, "text": "...", "sport": 1.5, "reading": 2, "money": 100, "updatedAt": "..." } } }`.
- Los campos vacíos se guardan como `null` y nunca cuentan como cero en las medias.
- **Copia de seguridad:** en *Mi año* → *Exportar datos (JSON)* / *Importar copia*. Importar sustituye los datos actuales (pide confirmación).
- Todo el acceso a los datos está en el objeto `Store` de `app.js`, así que es fácil cambiar dónde se guardan.

## Cómo se calcula

- Semanas de lunes a domingo; meses naturales; años bisiestos incluidos.
- Cada año tiene sus propias estadísticas: la semana que cruza de un año a otro se cuenta dentro de cada año por separado.
- **Media de puntuación:** suma de puntuaciones ÷ días puntuados.
- **Media semanal (deporte y lectura):** total del año ÷ semanas transcurridas del año.
- **Media diaria (dinero):** total del año ÷ días registrados.
- En años pasados, «esta semana / este mes» pasan a ser la última semana y diciembre.

## Subirla a Google Play y App Store (más adelante)

La app ya está preparada para empaquetarse con **Capacitor** (gratuito y de código abierto), que convierte esta web en una app nativa sin reescribirla:

```bash
# en la carpeta dayscore/ (necesitas Node.js)
npm init -y
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
npx cap init DayScore com.tunombre.dayscore --web-dir www
npx cap add android      # se abre con Android Studio
npx cap add ios          # necesita un Mac con Xcode
npx cap sync             # repetir cada vez que cambies algo en www/
```

Para los iconos y la pantalla de inicio puedes usar `resources/icon-1024.png` con `@capacitor/assets`.

Ten en cuenta antes de publicar:

- **Cuentas de desarrollador:** Google Play cobra una cuota única de 25 $; Apple cobra 99 $ al año. Para iOS también hace falta un Mac.
- **Política de privacidad:** las dos tiendas piden una URL. Basta con una página sencilla que diga que la app no recoge datos y que todo se guarda en el dispositivo.
- **Exportar copias en la app nativa:** dentro de una app de móvil la descarga de archivos del navegador no siempre funciona. Habrá que cambiar la función de exportar por los plugins `@capacitor/filesystem` y `@capacitor/share` (solo afecta al botón *Exportar*).
- **Almacenamiento:** `localStorage` funciona dentro de Capacitor. Si quieres más garantías en iOS, se puede pasar el objeto `Store` a `@capacitor/preferences` sin tocar el resto de la app.
- **Apple** a veces rechaza apps que «solo son una web». DayScore funciona sin conexión y guarda los datos en el dispositivo, lo que ayuda, pero conviene probarla bien en un iPhone antes de enviarla.
