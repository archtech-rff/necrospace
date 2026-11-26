// Panel de administración: los ejemplos de la consola SQL llenan el cuadro.
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-sql]');
  if (!b) return;
  const area = document.getElementById('sql');
  if (area) { area.value = b.dataset.sql; area.focus(); }
});
