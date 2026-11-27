# MedAlert -- Historias de usuario priorizadas (Must)

Este documento reúne las historias de usuario **Must** consideradas para
MedAlert, organizadas por segmento objetivo, módulo de origen y sección
o vista de escritorio.

Las denominaciones de esta lista corresponden a la priorización del ZIP inicial. Para las pruebas de esta entrega se utiliza la redacción corregida de las 48 historias. El alcance ejecutado se detalla en [pruebas de la entrega](docs/validacion-hus.md).

## Historias de usuario

  ----------------------------------------------------------------------------------
  ID HU          Nombre de la      Segmento       Módulo de origen Sección / Vista
                 historia de       objetivo       (Cap. III)       en Desktop
                 usuario (Must)                                    
  -------------- ----------------- -------------- ---------------- -----------------
  HU-001         Fotografiar el    Consumidores   Captura e        Servicios /
                 frente y reverso  de             ingreso          Captura de
                 del empaque       medicamentos                    evidencia

  HU-002         Recibir una guía  Consumidores   Captura e        Servicios / Guía
                 visual durante la de             ingreso          visual
                 captura           medicamentos                    

  HU-004         Extraer mediante  Consumidores   Captura e        Servicios /
                 OCR el nombre,    de             ingreso          Extracción OCR
                 fabricante,       medicamentos                    
                 concentración,                                    
                 lote, vencimiento                                 
                 y registro                                        
                 sanitario                                         

  HU-005         Corregir los      Consumidores   Captura e        Servicios /
                 datos detectados  de             ingreso          Verificación de
                 por OCR           medicamentos                    datos

  HU-007         Analizar señales  Consumidores   Captura e        Servicios /
                 visuales del      de             ingreso          Análisis de
                 empaque mediante  medicamentos                    empacado
                 inteligencia                                      
                 artificial                                        

  HU-008         Contrastar el     Consumidores   Contraste y      Servicios /
                 registro          de             resultado        Consulta de
                 sanitario y       medicamentos                    fuentes oficiales
                 fabricante con                                    
                 fuentes oficiales                                 

  HU-009         Consultar alertas Consumidores   Contraste y      Servicios /
                 sanitarias        de             resultado        Registro de
                 relacionadas con  medicamentos                    alertas
                 el producto                                       

  HU-010         Ver un nivel de   Consumidores   Contraste y      Servicios /
                 riesgo acompañado de             resultado        Clasificación de
                 de su explicación medicamentos                    riesgo

  HU-011         Conocer la acción Consumidores   Contraste y      Servicios /
                 recomendada según de             resultado        Recomendaciones
                 el resultado      medicamentos                    de acción

  HU-012         Consultar el      Consumidores   Contraste y      Servicios /
                 detalle de cada   de             resultado        Detalle de datos
                 dato comprobado   medicamentos                    

  HU-017         Iniciar una       Adultos        Modo guiado      Servicios / Modo
                 verificación con  mayores y                       guiado
                 instrucciones     cuidadores                      
                 paso a paso                                       

  HU-018         Aumentar el       Adultos        Accesibilidad    Propósito /
                 tamaño del texto  mayores y                       Ajustes visuales
                 y los controles   cuidadores                      

  HU-020         Capturar varias   Adultos        Captura          Servicios /
                 caras del empaque mayores y                       Captura multicara
                 con confirmación  cuidadores                      
                 visual                                            

  HU-021         Ver resaltados el Adultos        Identificación   Servicios /
                 nombre,           mayores y                       Resaltado de
                 presentación,     cuidadores                      campos
                 concentración,                                    
                 fabricante, lote,                                 
                 vencimiento y                                     
                 registro                                          

  HU-022         Comparar la       Adultos        Comparación      Servicios /
                 identidad y       mayores y                       Comparación con
                 presentación del  cuidadores                      indicaciones
                 producto con la                                   
                 indicación                                        
                 disponible                                        

  HU-023         Recibir una       Adultos        Comparación      Servicios /
                 alerta cuando     mayores y                       Alertas de
                 existan nombres o cuidadores                      similitud
                 presentaciones                                    
                 similares                                         

  HU-024         Comprobar de      Adultos        Identificación   Servicios /
                 manera visible la mayores y                       Verificación de
                 fecha de          cuidadores                      vencimiento
                 vencimiento                                       

  HU-025         Ver una           Adultos        Resultado        Servicios /
                 explicación       mayores y                       Explicación
                 simplificada del  cuidadores                      simple
                 resultado                                         

  HU-026         Confirmar         Adultos        Resultado        Servicios /
                 explícitamente    mayores y                       Confirmación de
                 que revisó la     cuidadores                      lectura
                 identidad y                                       
                 presentación                                      

  HU-027         Detener la        Adultos        Consulta         Servicios /
                 verificación y    mayores y                       Opciones de
                 acceder a         cuidadores                      soporte
                 opciones de                                       
                 consulta                                          

  HU-033         Activar un modo   Personal de    Modo farmacia    Proyectos / Modo
                 de verificación   farmacia                        rápido
                 rápida                                            

  HU-035         Seguir una lista  Personal de    Recepción        Proyectos /
                 breve de          farmacia                        Checklist de
                 comprobaciones de                                 recepción
                 recepción                                         

  HU-036         Extraer lote,     Personal de    Extracción       Proyectos /
                 vencimiento,      farmacia                        Extracción en
                 registro y                                        vista única
                 fabricante en una                                 
                 sola vista                                        

  HU-037         Comparar los      Personal de    Contraste        Proyectos /
                 datos del         farmacia                        Contraste con
                 producto con la                                   documentación
                 documentación de                                  
                 recepción                                         

  HU-038         Registrar señales Personal de    Inspección       Proyectos /
                 visibles del      farmacia                        Inspección de
                 estado del                                        empaque
                 empaque                                           

  HU-039         Contrastar        Personal de    Contraste        Proyectos /
                 automáticamente   farmacia                        Contraste
                 el registro y                                     automático
                 fabricante con                                    
                 fuentes oficiales                                 

  HU-040         Identificar       Personal de    Alertas          Proyectos /
                 alertas           farmacia                        Gestión de
                 sanitarias por                                    alertas
                 producto o lote                                   

  HU-041         Recibir una       Personal de    Resultado        Proyectos /
                 clasificación de  farmacia                        Clasificación de
                 riesgo explicable                                 riesgo

  HU-042         Marcar un         Personal de    Gestión de casos Proyectos /
                 producto como     farmacia                        Productos
                 observado                                         observados

  HU-043         Registrar la      Personal de    Gestión de casos Proyectos /
                 acción adoptada   farmacia                        Registro de
                 ante una                                          acciones
                 irregularidad                                     
  ----------------------------------------------------------------------------------

## Historias por segmento

-   **Consumidores de medicamentos:** captura de evidencia, guía visual,
    extracción y corrección de datos, análisis del empaque, contraste
    con fuentes oficiales, alertas, clasificación de riesgo y
    recomendaciones.
-   **Adultos mayores y cuidadores:** verificación guiada y accesible,
    captura multicara, identificación de datos, comparación de
    productos, alertas de similitud, explicación simplificada y opciones
    de soporte.
-   **Personal de farmacia:** verificación rápida durante la recepción,
    checklist, extracción y contraste documental, inspección del
    empaque, consulta de alertas, clasificación de riesgo y gestión de
    productos observados.

## Alcance de este listado

Este README documenta las historias de usuario Must incluidas en la
tabla proporcionada para el proyecto. La presencia de una historia en
este listado no implica, por sí sola, que su funcionalidad ya esté
implementada; el estado de desarrollo y validación debe registrarse por
separado.
