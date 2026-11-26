// Voz: llamadas y salas de voz directas entre navegadores (WebRTC).
//
// El audio (y el video) va de persona a persona, sin pasar por el servidor. Para
// encontrarse, cada navegador se anuncia cada pocos segundos (sala_latido) y deja
// "señales" (oferta / respuesta) en Supabase con la clave secreta de la sala o
// llamada; los demás las leen (senal_leer). Cada par de personas abre su propia
// conexión: con hasta 8 personas por sala alcanza.
//
//   const r = new Reunion({ clave, nombre, avatar, video, alCambiar })
//   await r.entrar(); r.silenciar(true); r.camara(false); r.salir();

const ICE = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  { urls: 'stun:stun.cloudflare.com:3478' },
];
// Si el sitio tiene servidor TURN (metered.ca), se agrega: con él las llamadas pasan
// aunque las dos personas estén detrás de redes que no se dejan conectar directo.
// Solo se manda a quien tiene sesión.
const turn = document.querySelector('meta[name="turn"]')?.content || '';
if (turn.includes(':')) {
  const [username, credential] = [turn.slice(0, turn.indexOf(':')), turn.slice(turn.indexOf(':') + 1)];
  ICE.push({
    urls: ['turn:global.relay.metered.ca:80', 'turn:global.relay.metered.ca:80?transport=tcp', 'turn:global.relay.metered.ca:443', 'turns:global.relay.metered.ca:443?transport=tcp'],
    username, credential,
  });
}
const LATIDO_MS = 2500;
const LEER_MS = 1000;

const meta = (n) => document.querySelector(`meta[name="${n}"]`)?.content || '';
const azar = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => b.toString(16).padStart(2, '0')).join('');

// Llama una función de Supabase con la llave pública (no hace falta sesión: manda la clave).
async function rpc(nombre, datos) {
  const r = await fetch(meta('sb-url') + '/rest/v1/rpc/' + nombre, {
    method: 'POST',
    headers: { apikey: meta('sb-key'), 'Content-Type': 'application/json' },
    body: JSON.stringify(datos),
  });
  if (!r.ok) {
    let msg = 'Se perdió la conexión con la sala.';
    try { const e = await r.json(); if (e.message) msg = e.message; } catch { /* nada */ }
    throw new Error(msg);
  }
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

// Espera a juntar los caminos de red (ICE) para mandar todo en una sola señal.
function juntarCaminos(pc, ms = 2500) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((ok) => {
    const listo = () => { if (pc.iceGatheringState === 'complete') { pc.removeEventListener('icegatheringstatechange', listo); ok(); } };
    pc.addEventListener('icegatheringstatechange', listo);
    setTimeout(ok, ms);
  });
}

export function puedeLlamar() {
  return !!(window.isSecureContext && navigator.mediaDevices?.getUserMedia && window.RTCPeerConnection);
}

export class Reunion {
  constructor({ clave, nombre, avatar = null, video = false, alCambiar = () => {} }) {
    this.clave = clave;
    this.nombre = nombre;
    this.avatar = avatar;
    this.video = video;
    this.alCambiar = alCambiar;
    this.yo = azar();
    this.pares = new Map();      // peer → { pc, flujo, nombre, avatar, silencio, nivel }
    this.gente = [];              // lo último que dijo el latido
    this.desde = 0;
    this.silencio = false;
    this.activa = false;
    this.error = '';
  }

  async entrar() {
    if (!puedeLlamar()) throw new Error('Tu navegador no permite llamadas aquí. Abre NecroSpace con https:// en Chrome, Firefox o Safari.');
    try {
      this.local = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: this.video ? { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' } : false,
      });
    } catch {
      throw new Error(this.video ? 'Necesito permiso para usar tu micrófono y tu cámara.' : 'Necesito permiso para usar tu micrófono.');
    }
    this.activa = true;
    this.medidor = this.medir(this.local);
    await this.latir();
    this.relojLatido = setInterval(() => this.latir(), LATIDO_MS);
    this.relojLeer = setInterval(() => this.leer(), LEER_MS);
    this.alSalirPagina = () => this.salir();
    addEventListener('pagehide', this.alSalirPagina);
    this.avisar();
  }

  avisar() { this.alCambiar(this); }

  // "Sigo aquí" + quién más está. Con quien no tengo conexión y mi id es menor, la abro yo.
  async latir() {
    if (!this.activa) return;
    try {
      this.gente = await rpc('sala_latido', { p_clave: this.clave, p_peer: this.yo, p_nombre: this.nombre, p_avatar: this.avatar, p_silencio: this.silencio }) || [];
      this.error = '';
      if (this.gente.some((g) => g.peer === '_fin')) { this.salir(); return; }
    } catch (e) {
      this.error = e.message;
    }
    const vivos = new Set(this.gente.map((g) => g.peer));
    for (const g of this.gente) {
      if (g.peer === this.yo) continue;
      const par = this.pares.get(g.peer);
      if (par) Object.assign(par, { nombre: g.nombre, avatar: g.avatar, silencio: g.silencio });
      else if (this.yo < g.peer) this.ofrecer(g);
    }
    for (const [peer, par] of this.pares) {
      if (!vivos.has(peer) && Date.now() - par.desde > 12000) this.cerrarPar(peer);
    }
    this.avisar();
  }

  nuevoPar(peer, info = {}) {
    const pc = new RTCPeerConnection({ iceServers: ICE });
    for (const pista of this.local.getTracks()) pc.addTrack(pista, this.local);
    const par = { pc, flujo: null, nombre: info.nombre || '…', avatar: info.avatar || null, silencio: !!info.silencio, nivel: 0, desde: Date.now(), estado: 'conectando' };
    pc.addEventListener('track', (e) => {
      par.flujo = e.streams[0];
      if (!par.medidor) par.medidor = this.medir(par.flujo, par);
      this.avisar();
    });
    pc.addEventListener('connectionstatechange', () => {
      par.estado = pc.connectionState;
      if (pc.connectionState === 'failed') {
        // reintentar desde cero quien tiene el id menor
        this.cerrarPar(peer);
      }
      this.avisar();
    });
    this.pares.set(peer, par);
    return par;
  }

  async ofrecer(g) {
    const par = this.nuevoPar(g.peer, g);
    try {
      await par.pc.setLocalDescription(await par.pc.createOffer());
      await juntarCaminos(par.pc);
      await rpc('senal_enviar', { p_clave: this.clave, p_de: this.yo, p_para: g.peer, p_tipo: 'oferta', p_datos: { sdp: par.pc.localDescription, nombre: this.nombre, avatar: this.avatar } });
    } catch { this.cerrarPar(g.peer); }
  }

  async leer() {
    if (!this.activa || this.leyendo) return;
    this.leyendo = true;
    try {
      const senales = await rpc('senal_leer', { p_clave: this.clave, p_para: this.yo, p_desde: this.desde }) || [];
      for (const s of senales) {
        this.desde = Math.max(this.desde, s.id);
        await this.recibir(s);
      }
    } catch { /* el siguiente turno lo intenta otra vez */ }
    this.leyendo = false;
  }

  async recibir(s) {
    if (s.tipo === 'oferta') {
      this.cerrarPar(s.de, false);
      const par = this.nuevoPar(s.de, s.datos);
      try {
        await par.pc.setRemoteDescription(s.datos.sdp);
        await par.pc.setLocalDescription(await par.pc.createAnswer());
        await juntarCaminos(par.pc);
        await rpc('senal_enviar', { p_clave: this.clave, p_de: this.yo, p_para: s.de, p_tipo: 'respuesta', p_datos: { sdp: par.pc.localDescription } });
      } catch { this.cerrarPar(s.de); }
    } else if (s.tipo === 'respuesta') {
      const par = this.pares.get(s.de);
      if (par && par.pc.signalingState === 'have-local-offer') {
        try { await par.pc.setRemoteDescription(s.datos.sdp); } catch { this.cerrarPar(s.de); }
      }
    } else if (s.tipo === 'adios') {
      this.cerrarPar(s.de);
    } else if (s.tipo === 'colgar') {
      this.colgaron = true;
      this.salir();
    }
    this.avisar();
  }

  cerrarPar(peer, avisar = true) {
    const par = this.pares.get(peer);
    if (!par) return;
    par.medidor?.parar();
    try { par.pc.close(); } catch { /* ya cerrada */ }
    this.pares.delete(peer);
    if (avisar) this.avisar();
  }

  // Nivel de voz (para iluminar a quien habla). Un solo AudioContext para todos.
  medir(flujo, par = null) {
    try {
      Reunion.ctx ||= new AudioContext();
      const ctx = Reunion.ctx;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const fuente = ctx.createMediaStreamSource(flujo);
      const an = ctx.createAnalyser();
      an.fftSize = 256;
      fuente.connect(an);
      const datos = new Uint8Array(an.frequencyBinCount);
      const reloj = setInterval(() => {
        an.getByteTimeDomainData(datos);
        let suma = 0;
        for (const v of datos) suma += Math.abs(v - 128);
        const nivel = suma / datos.length / 30;
        if (par) par.nivel = nivel; else this.nivel = nivel;
      }, 150);
      return { parar: () => { clearInterval(reloj); try { fuente.disconnect(); } catch { /* nada */ } } };
    } catch { return { parar() {} }; }
  }

  silenciar(si) {
    this.silencio = si;
    for (const p of this.local?.getAudioTracks() || []) p.enabled = !si;
    this.latir();
    this.avisar();
  }

  camara(si) {
    for (const p of this.local?.getVideoTracks() || []) p.enabled = si;
    this.camaraApagada = !si;
    this.avisar();
  }

  // colgarATodos: en una llamada de dos, avisa a la otra persona que se terminó.
  async salir({ colgarATodos = false } = {}) {
    if (!this.activa) return;
    this.activa = false;
    clearInterval(this.relojLatido);
    clearInterval(this.relojLeer);
    removeEventListener('pagehide', this.alSalirPagina);
    const tipo = colgarATodos ? 'colgar' : 'adios';
    const datos = JSON.stringify({ p_clave: this.clave, p_de: this.yo, p_para: '*', p_tipo: tipo, p_datos: {} });
    const salida = JSON.stringify({ p_clave: this.clave, p_peer: this.yo });
    // keepalive: que llegue aunque se esté cerrando la página
    const opts = (cuerpo) => ({ method: 'POST', keepalive: true, headers: { apikey: meta('sb-key'), 'Content-Type': 'application/json' }, body: cuerpo });
    fetch(meta('sb-url') + '/rest/v1/rpc/senal_enviar', opts(datos)).catch(() => {});
    fetch(meta('sb-url') + '/rest/v1/rpc/sala_salir', opts(salida)).catch(() => {});
    for (const peer of [...this.pares.keys()]) this.cerrarPar(peer, false);
    this.medidor?.parar();
    for (const p of this.local?.getTracks() || []) p.stop();
    this.avisar();
  }
}
