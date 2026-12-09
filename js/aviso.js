// Llena los datos del aviso de privacidad desde js/config.js.
// Va en su propio archivo (0.5.1) porque la política de seguridad de la página
// no deja correr scripts escritos dentro del HTML.
document.querySelectorAll('[data-cfg]').forEach(function (el) {
  el.textContent = (window.RETO_CONFIG || {})[el.getAttribute('data-cfg')] || '[por definir]';
});
