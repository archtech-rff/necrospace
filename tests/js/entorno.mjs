// Un navegador de mentira (jsdom) para probar el JS del sitio desde la terminal.
import { JSDOM } from 'jsdom';

export function navegador(html = '<!doctype html><html><head><meta name="media-base" content="https://x.supabase.co/storage/v1/object/public/media/"></head><body></body></html>') {
  const { window } = new JSDOM(html, { url: 'http://localhost/necropolis/' });
  for (const nombre of ['window', 'document', 'DOMParser', 'Node', 'HTMLElement', 'CustomEvent']) {
    globalThis[nombre] = window[nombre];
  }
  return window;
}
