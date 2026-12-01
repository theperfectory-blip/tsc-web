# Puente de la Formación en vivo

Este programa conecta la web de TSC con PES5 para leer y aplicar la formación
en vivo. Solo funciona en el computador donde está abierto el juego.

1. Abre `TSC-Puente.exe` con doble clic. Al iniciar el puente, se abre sola la
   página de Formación en vivo de TSC en el navegador.
2. Si Windows SmartScreen avisa, selecciona **Más información** y luego
   **Ejecutar de todas formas**.
3. Si el antivirus lo bloquea, abre su historial de protección, busca
   `TSC-Puente.exe` y elige **Permitir en el dispositivo** o **Restaurar**.
   Si no aparece esa opción, crea una excepción para este archivo.
4. Abre PES5 en el mismo computador y entra a la pantalla de Alineación.
   Deja abierta la ventana negra del puente mientras uses la Formación en vivo.
5. Si el navegador no se abrió, entra a la página de TSC en ese mismo
   computador. La URL también aparece en la ventana del puente.

Para iniciar sin abrir el navegador, ejecuta `TSC-Puente.exe --sin-navegador`.
Para abrir otra dirección, usa `TSC-Puente.exe --url "https://ejemplo"`.

Si aparece **El puerto 8765 ya está ocupado**, probablemente ya hay otra
ventana del puente abierta. Busca esa ventana y sigue usando esa instancia; si
ya no la necesitas, ciérrala y vuelve a abrir el archivo.

Este ejecutable acepta la web del torneo y revisa `Host`; para desarrollo,
tambien permite `localhost`. Abre `PES5.exe` y no ejecuta comandos ni lee
archivos personales. La página se abre solo después de que el puente logra
escuchar en el puerto local; si otra instancia ocupa el puerto, no abre otra.

Para cerrar el puente, cierra su ventana o pulsa `Ctrl+C`.
