# Verificación del OCR y de la interpretación con IA

La interpretación con la API de lenguaje integrada en el navegador valida respuestas con evidencia literal. Se probó con una implementación simulada de esa API: se aceptó una propuesta verificable y se rechazó un lote inventado. No se pudo comprobar el modelo integrado real en el navegador de pruebas porque la API no estaba disponible. La extracción local y el análisis visual funcionan de forma independiente y gratuita.

Pasaron 17 pruebas con `node --test`. En Chromium se ejercitaron los flujos de consumidor y farmacia a 390 y 1280 px. También se probaron la aplicación bajo una subcarpeta, la lectura con una sola foto, el cambio de foto, la asignación de una línea OCR a un campo y la persistencia del catálogo después de recargar.

| Entrada | Resultado observado |
| --- | --- |
| Las dos imágenes de cajas de paracetamol en `design/`, probadas por separado | En las dos se obtuvo «PARACETAMOL 500 mg» y «20 comprimidos». Lote y vencimiento quedaron vacíos. El modelo visual reconoció el empaque y no propuso una irregularidad concreta. |
| Etiquetas de prueba con lote y vencimiento legibles | El OCR real completó AB12345 y diciembre de 2032. Una corrección manual persistió al reemplazar la foto. |
| Foto oscura y retrato sin medicamento | La primera generó una indicación para mejorar la luz. La segunda quedó como foto no evaluable. |
| Catálogo de demostración | Se agregó una referencia, se corrigió y se recuperó después de recargar. La comparación pasó de 30 a 31 registros. |

El modelo visual es de propósito general. Estas pruebas comprueban la ejecución y el manejo de incertidumbre. La sensibilidad para detectar daños reales, humedad y sellos manipulados requiere fotos con daños confirmados y una evaluación independiente. La aceptación de las 48 HU y la publicación del sitio son verificaciones separadas.

## Evidencia de versiones previas

# Pruebas de la entrega funcional

Se ejecutaron 13 pruebas automatizadas del proyecto con `node --test`. En la vista previa se recorrieron la landing y ambas aplicaciones en Chromium, con áreas de 390 y 1280 píxeles.

| Recorrido | Evidencia comprobada |
| --- | --- |
| Consumidor manual | Validación de vencimiento obligatorio, regreso con datos y señales conservados, dos confirmaciones, orientación, texto copiable y borrador de correo. |
| Consumidor con fotografías | Dos imágenes sintéticas con texto impreso, lectura del lote AB12345 y del vencimiento 12/2032, reemplazo de una cara y conservación de una corrección manual. |
| Accesibilidad | Vista ampliada al 150 %, contraste reforzado y ancho del flujo de resultado. |
| Farmacia | Búsqueda vacía y limpieza del filtro, dos bultos de una guía, seis comprobaciones, lote discrepante, alerta interna, observación, confirmación de cuarentena, generación de la constancia, OCR del formulario de farmacia y exportación de historial y registros en CSV. |

Las imágenes de prueba son sintéticas. La validación con usuarios, las fotos de envases reales, el diálogo de impresión del dispositivo, la aplicación de correo y las pruebas de aceptación sobre la URL pública requieren verificación en su entorno de uso.

## Registro de la versión anterior

Las notas siguientes describen el ZIP de partida y se conservan para trazabilidad. La pantalla inicial, el catálogo de acciones del consumidor y la distribución del OCR cambiaron en esta entrega.

# Validación de historias de usuario Must

**Fecha:** 21 de noviembre de 2026  
**Alcance:** las 30 HUs Must enumeradas en [`README_HUS.md`](../README_HUS.md).  
**Evaluación:** la aplicación web que se abre desde el `index.html` de la raíz, no solo las pantallas dibujadas en Figma.

## Resultado

| Estado | Cantidad | Significado |
|---|---:|---|
| Funcional en demo local | 19 | La interacción principal está implementada, con límites y datos locales claramente indicados; no implica validación en producción. |
| Parcial | 7 | Hay una interacción local, pero no completa la historia o depende de captura/servicios aún ausentes. |
| No implementada en la web publicada | 4 | La función requiere fuentes oficiales o análisis visual aún no disponibles. |

Por lo tanto, **la web todavía no cumple todas las HUs Must**. El OCR propone datos localmente, Gemini puede revisar la transcripción mediante un backend local si se configura una clave y el catálogo demo ayuda a explorar similitudes. El análisis visual del empaque y las consultas oficiales siguen pendientes; no se simulan como servicios reales.

## Revisión por historia

| HU | Estado | Evidencia y brecha |
|---|---|---|
| HU-001 | Funcional en demo local | Cada cara tiene cámara, carga de archivo y vista previa. Reemplazar una imagen conserva la otra y obliga a confirmar de nuevo. El OCR solo se habilita con las dos fotos y la confirmación de legibilidad. |
| HU-002 | Funcional en demo local | Se muestran instrucciones antes de fotografiar y un marco orientativo en la vista en vivo. El texto cambia según la cara y la persona confirma la legibilidad al revisar las fotos. |
| HU-004 | Parcial | Tesseract.js reconoce texto en español e inglés y propone nombre/concentración, presentación, fabricante, lote, vencimiento y registro a partir de las fotos. La extracción por patrones puede omitir o leer mal formatos del empaque; cada campo y la transcripción requieren revisión. |
| HU-005 | Funcional en demo local | Las sugerencias OCR aparecen en campos editables; al volver a leer, se conservan los cambios manuales. También se puede completar todo manualmente. |
| HU-007 | Parcial | El backend local puede enviar la transcripción OCR a Gemini para señalar contradicciones textuales, solo tras una acción explícita. No se envían fotos ni se analizan señales visuales, y hace falta configurar una clave nueva en `.env`; esto no detecta falsificaciones. |
| HU-008 | No cumple | No se consulta el registro sanitario ni el fabricante en fuentes oficiales. |
| HU-009 | No cumple | Los estados y alertas visibles son datos de demostración; no se consultan alertas sanitarias por producto. |
| HU-010 | Funcional en demo local | El resultado enumera el vencimiento pasado y todas las señales marcadas, muestra los datos revisados y ofrece un acceso a los próximos pasos. Cuando no hay advertencias, muestra «Autenticidad no confirmada». |
| HU-011 | Parcial | Si se ingresa una fecha vencida o una señal del empaque, se recomienda consultar a un profesional; no hay recomendación basada en un resultado oficial. |
| HU-012 | Parcial | El resumen muestra cada dato y aclara que fue ingresado manualmente y no está validado; no existe detalle de una consulta externa por campo. |
| HU-017 | Funcional en demo local | El modo consumidor guía en pasos de captura, datos, empaque y resultado. |
| HU-018 | Funcional en demo local | Los controles A−/A+ amplían texto y controles durante el flujo actual. |
| HU-020 | Funcional en demo local | Se capturan por separado ambas caras y se requiere confirmación visual antes de avanzar. |
| HU-021 | Funcional en demo local | Se resaltan los campos importantes y se muestran las sugerencias OCR y el texto reconocido para que adultos mayores o cuidadores puedan comprobarlos visualmente. |
| HU-022 | Parcial | Se compara literalmente el texto ingresado del medicamento con la indicación ingresada; no se evalúa pertinencia clínica. |
| HU-023 | Funcional en demo local | Compara sugerencias OCR/editadas con 30 registros demo y muestra hasta tres candidatos, similitud textual y diferencias de concentración, presentación, fabricante o registro ficticio. Las coincidencias solo por presentación se identifican como tales para no confundirlas con similitud de nombre. No confirma identidad ni sustituye una búsqueda oficial; el catálogo no es exhaustivo. |
| HU-024 | Funcional en demo local | El usuario ingresa vencimiento y la web indica si la fecha parece vencida según el calendario local. |
| HU-025 | Funcional en demo local | El resumen explica en palabras sencillas el vencimiento pasado, las señales marcadas o su ausencia. Indica el alcance de los datos y ofrece próximos pasos acordes con lo observado. |
| HU-026 | Funcional en demo local | Se requieren dos confirmaciones explícitas (identidad/concentración y presentación) antes de confirmar la revisión. |
| HU-027 | Funcional en demo local | Se puede detener el flujo, volver al resumen o borrar las fotos de la sesión y ver opciones de consulta; no hay contacto integrado. |
| HU-033 | Funcional en demo local | “Nueva recepción” aparece una sola vez por pantalla. El modo rápido permite ingresar varios bultos por guía y ofrece lectura OCR opcional desde fotos en el mismo formulario; las capturas siguen siendo locales y requieren revisión manual. |
| HU-035 | Funcional en demo local | El checklist es por bulto, guarda el avance y bloquea el contraste hasta completar las seis comprobaciones. |
| HU-036 | Funcional en demo local | El formulario de una sola vista propone lote, vencimiento, registro, fabricante, producto y presentación usando OCR de las fotos seleccionadas. La persona debe validar y corregir los valores antes de guardar; no se contrasta con fuentes oficiales. |
| HU-037 | Funcional en demo local | Compara los campos ingresados del empaque con los de la guía, expone coincidencias/diferencias y no agrega al inventario si faltan datos o hay diferencias. En una inconsistencia ofrece una acción directa para enviarla a cuarentena, con confirmación y conservación del motivo. |
| HU-038 | Funcional en demo local | Permite registrar señales del empaque y una observación; se guardan por bulto y afectan la clasificación local. |
| HU-039 | No cumple | No hay contraste automático con fuentes oficiales. |
| HU-040 | Parcial | Permite registrar alertas internas asociadas a producto y lote, pero no consulta alertas sanitarias oficiales. |
| HU-041 | Funcional en demo local | Muestra un nivel de riesgo y los factores usados por reglas locales simples; no es una clasificación sanitaria validada. |
| HU-042 | Funcional en demo local | Permite marcar un bulto como observado con motivo o enviar directamente una inconsistencia a cuarentena. La acción requiere confirmación, conserva el motivo, excluye el bulto del inventario y actualiza la lista y contador local. |
| HU-043 | Funcional en demo local | Registra acciones con fecha, tipo, bulto y motivo en la pantalla Historial; el registro persiste en este navegador, puede exportarse como CSV y complementa la constancia local. No es una auditoría de servidor ni un registro inmutable. |

## Hallazgos transversales

- `index.html` es la portada y enlaza a `aplicacion.html`. Los recorridos en uso se construyen con controles HTML en `js/consumer-app.js` y `js/web-app.js`. Los recursos de `design/` proceden de Figma.
- La web inicia con seis registros de ejemplo. Los nuevos registros, checklist, comparaciones, inspecciones, alertas y acciones se guardan en `localStorage` de este navegador; no se comparten ni sincronizan con otros dispositivos.
- Historial conserva localmente eventos de recepción, checklist completo, contraste, inspección, alertas internas, observación y cuarentena. “Restablecer datos locales” también borra ese historial; no sirve como evidencia inmutable o compartida.
- La interfaz de farmacia ofrece “Restablecer datos locales” y advierte que no se ingresen datos personales. `Verificado local` significa únicamente comparación manual contra la guía, no validación oficial.
- El modo consumidor no guarda los datos médicos ni las fotos: estos se mantienen en memoria y se pierden al cerrar/recargar la pestaña.
- `js/ocr.js` carga Tesseract y sus modelos desde `assets/ocr/` al solicitar la primera lectura. Las fotos se procesan en el navegador. Si la persona elige el análisis externo, `js/gemini-client.js` envía la transcripción y las comparaciones textuales del catálogo demo a la API. No hay consultas oficiales ni alertas sanitarias.
- `server.js` sirve la aplicación y expone `POST /api/analyze-medicine`, el proxy local de Gemini. La clave se lee desde el entorno, `.env` está excluido por `.gitignore` y el servidor se enlaza a `127.0.0.1` por defecto. El endpoint requiere una clave nueva configurada en `.env`; las pruebas automatizadas usan respuestas simuladas y no hacen llamadas en vivo. GitHub Pages no ejecuta este backend.
- Se probó la interfaz opcional de Gemini en los flujos consumidor y farmacia con OCR sintético. Sin clave configurada, ambos muestran el error de configuración y no guardan el bulto ni hacen una llamada externa; las pruebas automatizadas verifican la transcripción y las diferencias demo en el proxy con una respuesta Gemini simulada.
- `js/catalog.js` contiene 30 filas proporcionadas para la demostración, con registros marcados `REGISTRO_FICTICIO` y fuente `CATALOGO_DEMO`. La comparación es local y textual; no verifica el registro ni contiene información de lotes o vencimientos.
- Se probó la comparación en el formulario del modo consumidor con campos editados, incluido un caso de concentración distinta. En recepción rápida de farmacia, dos imágenes sintéticas generaron transcripción OCR y resultados del catálogo con advertencia por concentración diferente; no se guardó el bulto. También se revisó el ranking con coincidencia exacta, error tipográfico, presentación similar y búsqueda sin resultados. Las coincidencias solo por presentación muestran esa limitación explícitamente.
- Se probó manualmente en navegador: checklist (bloqueo hasta completar 6), recepción de un nuevo bulto, comparación con diferencia, inspección, riesgo/alerta local, observación, acción y constancia persistida; además, captura de ambas caras, revisión manual, confirmaciones, detener y volver al modo farmacia. Se verificó OCR con imágenes sintéticas legibles tanto en el formulario de farmacia como en el modo consumidor: se propusieron campos, se mostró la transcripción, se corrigió una fecha y los cambios manuales sobrevivieron a una segunda lectura. La confianza global de Tesseract no garantiza que cada campo sea correcto; esta prueba no representa etiquetas reales ni mide precisión. En la actualización previa también se verificó un solo botón “Nueva recepción”, que cancelar la confirmación no cambia la inconsistencia, que confirmar la envía a cuarentena y que Historial conserva fecha, acción, bulto y motivo después de recargar. Las fotos de prueba permanecieron en memoria y no se guardó ningún bulto. No hay pruebas automatizadas de aceptación para las 30 HUs.

## Evaluación de interacción y accesibilidad

El artefacto evaluado es el **prototipo web funcional y responsivo** de MedAlert. `MedAlert.fig` es el prototipo de diseño y `design/` contiene sus recursos exportados. El informe documenta decisiones de diseño y validación. Las tareas y SUS del capítulo VI corresponden a la versión que usaron sus participantes.

| Lectura | Criterio | Aplicación en MedAlert |
| --- | --- | --- |
| Semana 9, HTML5 Foundations, parte 2, pp. 24–36 | Estructura semántica, formularios y navegación | La portada usa encabezado, navegación, contenido principal y pie. Las preguntas frecuentes usan `details` y `summary`. El inicio de farmacia tiene etiquetas y campos obligatorios. |
| Semana 10, CSS3 and Responsive Design, parte 2, pp. 30–34 | Adaptación sin perder contenido ni acciones | La portada y las tarjetas de captura se redistribuyen en pantallas estrechas. El diálogo de cámara limita el tamaño del video y permite que los botones pasen a otra fila. |
| Semana 11, JavaScript for User Interaction, pp. 48 y 55–56 | Respuesta visible y validación | La cámara anuncia permiso pendiente, disponibilidad y guardado. Al reemplazar una foto, se conserva la otra y se requiere confirmar de nuevo antes del OCR de consumidor. |
| Semana 12, Front-End Accessibility and Deployment, pp. 5–6, 17 y 29–30 | Teclado, contraste y mensajes perceptibles | La portada y farmacia tienen un salto al contenido. La cámara admite teclado y Escape y combina un marco visible con instrucciones textuales. El consumidor dispone de aumento de texto y alto contraste, también en la cámara. |
| Semana 13, Usability Testing and Heuristic Evaluation, pp. 8, 25 y 30 | Visibilidad del estado, prevención y recuperación | La pantalla indica la cara que se está fotografiando y anuncia cuándo queda guardada. Se puede repetir una toma, subir el archivo o escribir los datos. |
| Semana 14, Human-AI Interaction and Emerging Interfaces, pp. 11, 28 y 52–54 | Control de la persona y límites de la IA | Las sugerencias del OCR se muestran con su procedencia y pueden corregirse. Los hallazgos visuales requieren revisión humana. El resumen explica qué se observó y mantiene disponible la consulta. |

En Edge se comprobó a 320, 768 y 1280 px que la portada y la captura de consumidor caben en el ancho disponible, que la FAQ abre con Enter y que el contraste de los botones principales de la portada y la cámara alcanza 4,5:1. Con video simulado se verificó el marco para ambas caras, la cancelación con Escape, el regreso del foco y la confirmación de legibilidad con Espacio. En farmacia se comprobó el salto al contenido y el foco al cambiar de módulo.

Quedan por comprobar la captura con cámaras físicas, el uso con lectores de pantalla y el contraste de todos los estados de la interfaz. La evaluación de usabilidad de esta versión requiere volver a observar tareas con usuarios.

## Próximos pasos recomendados

1. Acordar criterios de aceptación y separar qué HUs deben estar en la entrega web frente a cuáles pertenecen a la aplicación móvil.
2. Validar el encuadre de la guía de cámara con empaques reales en teléfonos de distintos tamaños.
3. Probar y mejorar la extracción OCR con empaques representativos antes de considerar HU-004 completamente cubierta.
4. Implementar análisis de empaque y fuentes oficiales antes de presentar HU-007–010 y HU-039 como funciones reales.
5. Sustituir el catálogo demo por una fuente autorizada y criterios de aceptación antes de usar similitud para verificar identidad; definir también criterios para riesgo y pertinencia de indicación.
6. Añadir pruebas de aceptación por HU, incluyendo estados persistidos y errores de servicios externos.
