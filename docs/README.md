# MedAlert · Revisión de medicamentos

## Abrir el programa

1. Descomprime el ZIP y abre una terminal dentro de la carpeta `MedAlert-main`.
2. Con Node.js 20.6 o posterior ejecuta `node server.js`. El recorrido principal funciona sin claves y sin instalar paquetes.
3. Abre `http://127.0.0.1:4173/`. Elige **Verificar un medicamento** o **Acceso para farmacias**.

Para un alojamiento estático, publica el contenido de esa carpeta con `index.html` en la raíz. El OCR utiliza un trabajador web y WebAssembly, por lo que necesita abrirse por HTTP local o HTTPS.

Para fotografiar el empaque, pulsa **Abrir cámara** y concede el permiso. Usa el marco de la vista en vivo y las instrucciones para el frente o el reverso. Pulsa **Tomar foto**, revisa la vista previa y repite la toma si hace falta. Si abres MedAlert desde otro dispositivo, usa la dirección HTTPS publicada. El acceso por HTTP a la IP local de otra computadora no habilita la cámara. También puedes subir una imagen guardada.

El marco intenta seguir contornos rectangulares sobre fondos lisos. Los avisos de luz, reflejo y enfoque son estimaciones hechas en el navegador. **Linterna** aparece cuando la cámara permite controlarla desde la web.

## Acceso de demostración para farmacias

### Credenciales predeterminadas en localhost

Con `node server.js` y sin variables de farmacia configuradas, abre [Acceso para farmacias](http://127.0.0.1:4173/aplicacion.html?modo=farmacia). Usa el código **`medalert-demo`** y selecciona el perfil según la clave que quieras probar.

| Perfil | Clave local de demostración |
| --- | --- |
| Administrador | `demo-admin-2026` |
| Farmacéutico titular | `demo-titular-2026` |
| Consulta | `demo-consulta-2026` |

### Credenciales para un despliegue

Las claves predeterminadas solo están habilitadas con el servidor local. Para publicar en Render, usa claves propias y guárdalas en **Environment**.

Configura `PHARMACY_CODE` y `PHARMACY_NAME` con el código y el nombre de la farmacia. Para cada perfil que quieras habilitar, define una clave distinta de al menos 12 caracteres en su variable correspondiente.

| Perfil | Variable | Accesos |
| --- | --- | --- |
| Administrador | `PHARMACY_ADMIN_PASSWORD` | Operación de farmacia, reportes, guía de responsabilidades y restablecimiento de datos locales. |
| Farmacéutico titular | `PHARMACY_PHARMACIST_PASSWORD` | Recepción, inventario, cuarentena, historial y reportes. |
| Consulta | `PHARMACY_VIEWER_PASSWORD` | Inventario e historial en modo de solo lectura. |

Para pruebas locales, guarda las variables en `.env` y ejecuta `node --env-file=.env server.js`. En Render, agrégalas en **Environment** y vuelve a desplegar. Render también debe tener `FRONTEND_ORIGIN` con el origen de GitHub Pages.

La instalación representa una farmacia de demostración. Las claves se asignan por perfil, sin cuentas individuales. El servidor valida el código y la clave del perfil y emite sesiones de hasta ocho horas. Al reiniciarse el servidor, hay que iniciar sesión de nuevo. Los datos de demostración siguen guardados en el navegador.

## Presentación desde GitHub Pages

1. Descomprime el ZIP. Sube el **contenido** de `MedAlert-main` a la raíz de la rama `main` de `yadiraverasalinas-hub/proyecto_hci`. Comprueba que `index.html`, `aplicacion.html`, `assets` y `js` queden al mismo nivel. Incluye los archivos grandes de `assets/vision` y `assets/ocr` como binarios normales.
2. En **Settings → Pages**, selecciona **Deploy from a branch → main → / (root)**. Abre la URL que aparezca al terminar. Usa un navegador moderno con WebAssembly SIMD. En la primera revisión la página descarga los modelos desde el mismo sitio.
3. En **Verificar un medicamento → Tomar o subir fotos**, añade el frente y el reverso. Revisa las dos vistas previas, confirma que ambas se leen y pulsa **Leer datos de las fotos**. Si tienes una sola foto, puedes conservarla y escribir los datos manualmente.
4. En **Revisar datos reconocidos**, comprueba el nombre, la presentación y la transcripción. El sistema asigna automáticamente los valores identificables; si falta uno, corrige el campo o repite la foto. En **Empaque**, contrasta cada observación de la IA con la caja antes de marcarla.
5. En **admin.html**, configura un código local de al menos ocho caracteres. Allí puedes editar una de las 30 referencias o agregar otra. Los cambios se conservan en ese navegador y se reflejan en la comparación del consumidor y de la farmacia. Cuando no haya coincidencia automática, la persona puede seleccionar una referencia del listado para contrastarla.

El acceso de administración por código controla esta sesión del navegador. GitHub Pages publica archivos estáticos y cada equipo conserva su propio catálogo. Para restringir administradores entre distintos equipos y compartir cambios globales, hace falta un servicio con autenticación y almacenamiento central. La interfaz indica siempre que las referencias iniciales son ilustrativas y sus registros no son oficiales.

La lectura de letras usa Tesseract LSTM. Las reglas del formulario asignan lo leído a sus campos. Un segundo modelo, MobileCLIP-S0, compara las fotos con descripciones de empaques y posibles señales externas. Ambos se ejecutan en el equipo de la persona sin cuenta ni clave de API. Una vista poco informativa puede quedar como no evaluable. La inspección visual no establece composición, conservación interna ni autenticidad. Consulta `assets/vision/NOTICE.txt` para el alcance académico del modelo.

### Interpretación de la transcripción con IA

Al pulsar **Leer datos de las fotos**, el OCR extrae el texto y MedAlert asigna automáticamente los datos mediante reglas locales. Si el navegador ofrece la API integrada `LanguageModel` con un modelo ya disponible, también intenta interpretar la transcripción con IA generativa en el mismo dispositivo. No se utiliza ningún servicio de pago, cuenta ni clave de API. La disponibilidad de la IA generativa depende del navegador, su versión y su equipo. En los demás navegadores funciona la asignación local y los campos editables. Las fotos y la transcripción permanecen en el dispositivo.

La respuesta de IA debe indicar un fragmento literal del OCR y la cara donde lo encontró. Los campos sin evidencia verificable, lecturas borrosas, fechas imposibles y valores contradictorios se dejan pendientes. Comprueba siempre los campos propuestos con la caja. El modelo de visión incluido revisa por separado el aspecto exterior del empaque.

## Estructura

```text
assets/
  fonts/
  ocr/
  icons/
  images/
  videos/
css/
  styles.css
design/
  recursos exportados desde MedAlert.fig
docs/
  README.md
js/
  consumer-app.js
  catalog.js
  funciones.js
  gemini-client.js
  main.js
  ocr.js
  web-app.js
test/
  server.test.js
.env.example
.gitignore
server.js
MedAlert.fig
index.html
aplicacion.html
```

Los recursos exportados desde Figma se mantienen juntos en `design/` para conservar sus rutas. Los estilos y el código propio de la web están separados en `css/` y `js/`. Las rutas son relativas para que el sitio funcione al publicarse en la raíz o en una subruta de GitHub Pages.

## Nota

La aplicación es una demostración local: el modo consumidor guía una revisión manual y el modo farmacia guarda flujos e historial de acciones en este navegador. El historial puede exportarse, pero no es inmutable ni compartido; al restablecer los datos locales también se borra.

Motor, trabajador WebAssembly y modelo OCR se distribuyen en `assets/ocr/`. Se incluyen modelos de español e inglés y el extractor reconoce etiquetas como «lote», «vencimiento» y «fabricante». La precisión de tildes y letras pequeñas depende de la imagen. La revisión permite corregir cada valor. Las fotos se procesan en memoria y no se suben ni se guardan en `localStorage`; los datos sugeridos deben revisarse y corregirse manualmente. La transcripción permanece en este navegador.

`js/catalog.js` incluye inicialmente 30 referencias editables para comparar nombre, principio activo, concentración, presentación, fabricante y registro demo. Si solo coincide la presentación, la interfaz lo etiqueta expresamente y advierte que el nombre puede ser distinto. Las marcas y registros de esa base son ficticios (`REGISTRO_FICTICIO`, `CATALOGO_DEMO`); la similitud es una pista textual local, no una consulta sanitaria ni una probabilidad de identidad. No hay consultas oficiales ni alertas sanitarias conectadas. Usa datos ficticios y no ingreses información personal o sensible.

Consulta [`validacion-hus.md`](./validacion-hus.md) para el alcance de las pruebas y la referencia histórica de las HU Must.

## Guía visual

La interfaz web sigue una paleta 60–30–10: superficies `#F7FAFC`, estructura azul `#0B3558` / `#0F4C81` y acciones principales verde `#1F8A70`. Usa Inter y una escala de títulos, subtítulos, cuerpo, campos y ayudas de 32, 24, 18, 16, 14 y 12 px. Los iconos son SVG de trazo con retícula `24 × 24`; los estados de color incluyen icono, etiqueta y explicación textual. Las acciones sensibles, como poner un bulto en cuarentena, piden confirmación antes de guardar el cambio local.
