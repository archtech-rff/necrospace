<?php
// Copia este archivo como inc/config.php y llénalo. config.php NO se sube a Git (.gitignore).
// Los dos datos de tu proyecto de Supabase (Settings → API Keys).
// Aquí SOLO van la Project URL y la Publishable key. La Secret key NUNCA va en este proyecto.
const SUPABASE_URL = 'https://TU-PROYECTO.supabase.co';
const SUPABASE_KEY = 'PEGA-AQUI-TU-PUBLISHABLE-KEY';

// Opcional: servidor TURN (metered.ca, plan gratis) para que las llamadas y salas
// de voz funcionen también con datos móviles. Sin esto, funcionan directo (STUN).
// const TURN_USUARIO = 'tu-username-de-metered';
// const TURN_CLAVE = 'tu-password-de-metered';


// Opcional: llave gratis de Ticketmaster (developer.ticketmaster.com → My Apps → Consumer Key).
// Con ella, el buscador de Conciertos encuentra fechas de cualquier banda del mundo.
// const TICKETMASTER_KEY = 'tu-consumer-key';
