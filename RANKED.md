# Clasificatorias de Poké Strikers

La portada ofrece crear cuenta, iniciar sesión o jugar como invitado. Los nombres admiten entre 3 y 18 letras ASCII, números o guion bajo. Las contraseñas tienen de 10 a 128 caracteres. La campaña y los logros siguen siendo del navegador.

## Beta sin base de datos

Si faltan las variables de servidor, la portada identifica el perfil como local. Usa una contraseña exclusiva. El navegador guarda un verificador PBKDF2 con sal aleatoria y dos marcadores independientes, para partidos con otras personas y para partidos contra la IA. Al borrar los datos del sitio se pierde este perfil.

La búsqueda de rivales de la beta usa la conexión temporal de /api/room. Los jugadores deben coincidir en una misma instancia. La identidad y la puntuación de esta modalidad dependen del navegador y se pueden modificar localmente. El servidor de clasificación nunca acepta esos puntos como saldo inicial.

## Activar cuentas compartidas y clasificación global

1. Usar un proyecto Supabase dedicado al juego. Ejecutar supabase/migrations/202701010001_strikers.sql en el editor SQL.
2. Guardar SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en las variables de entorno privadas de Vercel para el proyecto del juego. Mantener la clave exclusivamente en el servidor.
3. Desplegar de nuevo. Desde dos navegadores, registrar dos usuarios, buscar rival, confirmar y terminar el partido. Verificar que ambos perfiles figuren en la tabla y que se pueda iniciar sesión desde otro navegador.

La cuenta global se crea por separado. Los perfiles anteriores siguen disponibles en el enlace Perfil local del formulario. Para la clasificación global, el servidor calcula Elo desde 1000 con K de 32 y valida que ambos participantes reporten el mismo marcador en el orden anfitrión e invitado. Un resultado discrepante o incompleto no reparte puntos. La simulación sigue en el anfitrión, por lo que dos jugadores que se pongan de acuerdo podrían falsear resultados.

Las credenciales van en una tabla privada y el estado de la liga usa una fila versionada con reintentos de escritura concurrente. Esta implementación está pensada para grupos pequeños. Antes de abrir una liga masiva, dividir el estado en tablas por entidad y trasladar el arbitraje de la simulación al servidor.

## Pruebas

Ejecutar `node tests/ranked.mjs` con Node 22 o superior. Las pruebas usan la función de producción y un sustituto de PostgREST en memoria. No necesitan claves ni modifican los datos del juego.
