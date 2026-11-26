set client_min_messages = warning;

-- ============================================================================
--  NECROSPACE · 11_pagos_prueba.sql · caja de pago en modo de prueba
-- ----------------------------------------------------------------------------
--  Corre DESPUÉS de 01 (se puede correr más de una vez sin romper nada).
--  Permite comprar la suscripción de vendedor y los paquetes de óbolos con
--  tarjetas de PRUEBA: no se cobra dinero real. El flujo es el mismo que con
--  Mercado Pago (iniciar_pago → caja → confirmar_pago), solo cambia quién
--  aprueba: aquí lo hace la base y queda marcado con proveedor = 'simulado'.
--
--  Para cobrar de verdad: poner pagos_prueba en false (abajo) y conectar
--  Mercado Pago, que llama a confirmar_pago() desde el servidor.
-- ============================================================================

-- Ajustes del sitio que solo cambia quien administra la base.
create table if not exists public.ajustes (
  clave  text primary key,
  valor  jsonb not null
);
alter table public.ajustes enable row level security;
revoke all on public.ajustes from anon, authenticated;
insert into public.ajustes (clave, valor) values ('pagos_prueba', 'true')
on conflict (clave) do nothing;


-- Resultado de la caja de prueba. La página manda si la tarjeta de prueba se
-- aprueba o se rechaza; los datos de la tarjeta nunca llegan a la base.
create or replace function public.pagar_prueba(p_pago_id uuid, p_aprobado boolean)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_pago public.pagos%rowtype;
begin
  if coalesce((select valor = 'true'::jsonb from public.ajustes where clave = 'pagos_prueba'), false) is not true then
    raise exception 'La caja de prueba está apagada';
  end if;

  select * into v_pago from public.pagos p where p.id = p_pago_id for update;
  if not found or v_pago.usuario_id is distinct from auth.uid() then
    raise exception 'Pago no encontrado';
  end if;
  if v_pago.concepto = 'pedido' then
    raise exception 'Los pedidos se pagan con el vendedor';
  end if;
  if v_pago.estado = 'aprobado' then
    return jsonb_build_object('ok', true, 'ya_estaba', true, 'concepto', v_pago.concepto);
  end if;
  if v_pago.estado <> 'pendiente' then
    raise exception 'Este pago ya se cerró. Empieza otro.';
  end if;

  update public.pagos set proveedor = 'simulado' where id = p_pago_id;

  if not p_aprobado then
    update public.pagos set estado = 'rechazado' where id = p_pago_id;
    return jsonb_build_object('ok', false, 'concepto', v_pago.concepto);
  end if;

  return public.confirmar_pago(p_pago_id, null);
end
$$;

-- Lo que ha ganado NecroSpace (solo admins): pagos aprobados por concepto.
create or replace function public.ingresos()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    raise exception 'Solo admins';
  end if;
  return jsonb_build_object(
    'total', coalesce((select sum(monto) from public.pagos where estado = 'aprobado'), 0),
    'suscripciones', coalesce((select sum(monto) from public.pagos where estado = 'aprobado' and concepto = 'suscripcion'), 0),
    'obolos', coalesce((select sum(monto) from public.pagos where estado = 'aprobado' and concepto = 'obolos'), 0),
    'pagos', (select count(*) from public.pagos where estado = 'aprobado'),
    'vendedores', (select count(distinct usuario_id) from public.suscripciones where fin > now() and not cancelada)
  );
end
$$;

revoke execute on function public.pagar_prueba(uuid, boolean), public.ingresos() from public, anon;
grant execute on function public.pagar_prueba(uuid, boolean), public.ingresos() to authenticated;
