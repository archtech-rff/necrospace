// Escenario: subir una grabación directo a Supabase Storage (con barra de avance) y
// contar la primera escucha de cada grabación. Sin JavaScript, el formulario sube por PHP.

const TIPOS = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', oga: 'audio/ogg', wav: 'audio/wav', webm: 'audio/webm', flac: 'audio/flac' };

function subirConAvance(url, archivo, tipo, avance) {
  return new Promise((resolver, fallar) => {
    const x = new XMLHttpRequest();
    x.open('PUT', url);
    x.setRequestHeader('Content-Type', tipo);
    x.setRequestHeader('x-upsert', 'false');
    x.upload.addEventListener('progress', (e) => { if (e.lengthComputable) avance(e.loaded / e.total); });
    x.addEventListener('load', () => (x.status >= 200 && x.status < 300 ? resolver() : fallar(new Error(x.status === 413 ? 'El audio pesa demasiado.' : 'No se pudo subir el audio (' + x.status + ').'))));
    x.addEventListener('error', () => fallar(new Error('Se cortó la conexión. Inténtalo de nuevo.')));
    x.send(archivo);
  });
}

// El formulario se escucha en captura para que js/pagina.js no lo mande antes de tiempo.
addEventListener('submit', async (e) => {
  const form = e.target;
  if (form.id !== 'escenario-form' || form.dataset.listo || !window.fetch) return;
  const campo = form.querySelector('#e-audio');
  const archivo = campo?.files[0];
  if (!archivo) return;                       // sin archivo: que el navegador avise
  e.preventDefault();
  e.stopPropagation();
  if (form.dataset.subiendo) return;

  const progreso = form.querySelector('.escenario-progreso');
  const barra = progreso.querySelector('.escenario-barra span');
  const estado = progreso.querySelector('.escenario-estado');
  const boton = form.querySelector('button[type="submit"]');
  const decir = (t, error = false) => { estado.textContent = t; progreso.classList.toggle('con-error', error); };

  const ext = (archivo.name.split('.').pop() || '').toLowerCase();
  if (!TIPOS[ext]) return void (progreso.hidden = false, decir('El audio debe ser MP3, M4A, AAC, OGG, WAV, WEBM o FLAC.', true));
  if (archivo.size > Number(form.dataset.max)) return void (progreso.hidden = false, decir('El audio pesa más de 10 MB. Expórtalo en MP3 para que pese menos.', true));

  form.dataset.subiendo = '1';
  boton.disabled = true;
  progreso.hidden = false;
  barra.style.width = '0%';
  decir('Preparando la subida…');
  try {
    const datos = new FormData();
    datos.append('sello', form.querySelector('[name="sello"]').value);
    datos.append('ext', ext);
    datos.append('peso', String(archivo.size));
    const r = await fetch(form.action, { method: 'POST', body: datos, credentials: 'same-origin', headers: { 'X-Necro': 'firmar' } });
    const res = await r.json().catch(() => ({}));
    if (!r.ok || !res.subida) throw new Error(res.error || 'No se pudo preparar la subida.');

    await subirConAvance(res.subida, archivo, res.tipo || TIPOS[ext], (p) => {
      barra.style.width = Math.round(p * 100) + '%';
      decir('Subiendo el audio… ' + Math.round(p * 100) + '%');
    });
    decir('Audio arriba. Publicando…');
    form.querySelector('[name="audio_path"]').value = res.ruta;
    campo.disabled = true;                    // el audio ya no viaja por PHP
    form.dataset.listo = '1';
    form.requestSubmit();                     // ahora sí: título, portada y ruta (pagina.js, sin recargar)
  } catch (err) {
    decir(err.message, true);
    boton.disabled = false;
  } finally {
    delete form.dataset.subiendo;
  }
}, true);

// Si el formulario vuelve (por error o éxito), queda listo para otra subida.
document.addEventListener('necropolis:actualizado', () => {
  const form = document.getElementById('escenario-form');
  if (form) { delete form.dataset.listo; form.querySelector('#e-audio').disabled = false; }
});

// Primera escucha de cada grabación en esta visita: se cuenta una vez.
const contadas = new Set();
document.addEventListener('play', async (e) => {
  const audio = e.target;
  if (!(audio instanceof HTMLAudioElement) || !audio.dataset.id) return;
  // solo una suena a la vez
  document.querySelectorAll('audio.grabacion-audio').forEach((a) => { if (a !== audio) a.pause(); });
  if (contadas.has(audio.dataset.id)) return;
  contadas.add(audio.dataset.id);
  const datos = new FormData();
  datos.append('id', audio.dataset.id);
  try {
    const r = await fetch('escenario.php', { method: 'POST', body: datos, credentials: 'same-origin', headers: { 'X-Necro': 'escucha' } });
    const { escuchas } = await r.json();
    const n = audio.closest('.grabacion')?.querySelector('.grabacion-escuchas');
    if (n && Number.isInteger(escuchas)) n.textContent = String(escuchas);
  } catch { /* contar es opcional */ }
}, true);
