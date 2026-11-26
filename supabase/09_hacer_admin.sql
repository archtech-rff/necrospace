-- ============================================================================
--  NECROSPACE · 09_hacer_admin.sql · dar el panel de administrador a alguien
-- ----------------------------------------------------------------------------
--  1. Cambia 'tu_usuario' por el nombre de usuario (el de la dirección de tu perfil).
--  2. Córrelo en el SQL Editor de Supabase.
--  3. Cierra sesión en el sitio y vuelve a entrar: arriba aparece un escudo
--     que lleva al panel (admin.php).
-- ============================================================================

update public.usuarios set rol = 'admin' where username = 'tu_usuario';

-- Para ver quién es admin:
select username, rol from public.usuarios order by rol, username;
