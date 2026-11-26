// Enlace de recuperación con #access_token=…: se le pasa al servidor y se quita de la dirección.
const caja = document.getElementById('restablecer');
if (caja && !caja.dataset.listo) {
  const datos = new URLSearchParams(location.hash.slice(1));
  const estado = document.getElementById('restablecer-estado');
  const malo = () => { estado.hidden = true; document.getElementById('restablecer-malo').hidden = false; };
  history.replaceState(null, '', location.pathname);   // el token no se queda en el historial
  if (datos.get('type') !== 'recovery' || !datos.get('access_token')) {
    malo();
  } else {
    const f = new FormData();
    f.append('accion', 'sesion');
    f.append('sello', document.querySelector('input[name="sello"]')?.value || '');
    for (const k of ['access_token', 'refresh_token', 'expires_in']) f.append(k, datos.get(k) || '');
    fetch('restablecer.php', { method: 'POST', body: f, credentials: 'same-origin' })
      .then((r) => r.json())
      .then((r) => {
        if (!r.ok) return malo();
        estado.hidden = true;
        document.getElementById('restablecer-form').hidden = false;
        // el sello cambia al regenerar la sesión: se recarga para tomar el nuevo
        location.reload();
      })
      .catch(malo);
  }
}
