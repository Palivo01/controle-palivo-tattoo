-- Palivo Controle V13.1.0. Requer SQL V13.0.0 instalado.
BEGIN;
SET LOCAL lock_timeout = '10s';
CREATE TEMP TABLE preservar131(tabela text, resumo text) ON COMMIT DROP;
DO $$ DECLARE t text; r text; BEGIN
 FOREACH t IN ARRAY ARRAY['vendas','controle_agendamentos','controle_clientes','cartuchos','compras_cartuchos','venda_cartuchos','controle_ajustes_estoque','controle_parcelas_pix'] LOOP
  EXECUTE format('SELECT md5(coalesce(string_agg(to_jsonb(x)::text,'''' ORDER BY to_jsonb(x)::text),'''')) FROM public.%I x',t) INTO r;
  INSERT INTO preservar131 VALUES(t,r);
 END LOOP;
END $$;
-- Acrescenta a forma de pagamento sem modificar vendas existentes.
DO $$ DECLARE c record; BEGIN
 FOR c IN SELECT conname,pg_get_expr(conbin,conrelid) expr FROM pg_constraint
 WHERE conrelid='public.vendas'::regclass AND contype='c'
 AND conkey=ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid='public.vendas'::regclass AND attname='forma_pagamento')]::smallint[] LOOP
  IF position('Pagar depois' IN c.expr)=0 THEN
   EXECUTE format('ALTER TABLE public.vendas DROP CONSTRAINT %I',c.conname);
   EXECUTE format('ALTER TABLE public.vendas ADD CONSTRAINT %I CHECK((%s) OR forma_pagamento=''Pagar depois'')',c.conname,c.expr);
  END IF;
 END LOOP;
END $$;
-- Regra aplicada aos próximos salvamentos; não altera agendamentos antigos em lote.
CREATE OR REPLACE FUNCTION public.controle_confirmar_sinal_v131()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.sinal_pago IS TRUE AND NEW.status='Agendado' THEN NEW.status:='Confirmado'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.controle_confirmar_sinal_v131() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS controle_confirmar_sinal_v131 ON public.controle_agendamentos;
CREATE TRIGGER controle_confirmar_sinal_v131 BEFORE INSERT OR UPDATE OF sinal_pago,status
 ON public.controle_agendamentos FOR EACH ROW EXECUTE FUNCTION public.controle_confirmar_sinal_v131();
-- Reutiliza o recebível existente: Pagar depois tem um vencimento e valor integral.
CREATE OR REPLACE FUNCTION public.controle_salvar_venda_v131(p_id uuid,p_dados jsonb,p_materiais jsonb,p_parcelas jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE dono uuid:=public.controle_owner(); metodo text:=p_dados->>'forma_pagamento'; anterior text; r uuid;
BEGIN
 IF auth.uid() IS NULL OR dono IS NULL OR NOT coalesce(public.controle_admin(),false) THEN
  RAISE EXCEPTION 'Somente o administrador pode registrar vendas.' USING ERRCODE='42501';
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(dono::text,0));
 SELECT forma_pagamento INTO anterior FROM public.vendas WHERE id=p_id AND user_id=dono;
 IF anterior IS DISTINCT FROM metodo AND EXISTS(SELECT 1 FROM public.controle_parcelas_pix WHERE venda_id=p_id AND owner_id=dono AND recebido_em IS NOT NULL) THEN
  RAISE EXCEPTION 'Reabra os recebimentos antes de alterar a forma de pagamento.';
 END IF;
 IF metodo='Pagar depois' THEN
  IF jsonb_typeof(p_parcelas) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Informe o vencimento do pagamento.'; END IF;
  IF jsonb_array_length(p_parcelas)<>1 THEN RAISE EXCEPTION 'Pagar depois exige um único vencimento.'; END IF;
  r:=public.controle_salvar_venda_v130(p_id,p_dados||jsonb_build_object('forma_pagamento','PIX parcelado'),p_materiais,p_parcelas);
  UPDATE public.vendas SET forma_pagamento='Pagar depois' WHERE id=r AND user_id=dono;
 ELSE
  r:=public.controle_salvar_venda_v130(p_id,p_dados,p_materiais,p_parcelas);
 END IF;
 RETURN r;
END $$;
CREATE OR REPLACE FUNCTION public.controle_receber_parcela_pix(p_id uuid,p_data date)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE dono uuid:=public.controle_owner(); hoje date:=(current_timestamp AT TIME ZONE 'America/Bahia')::date;
BEGIN
 IF auth.uid() IS NULL OR dono IS NULL OR NOT coalesce(public.controle_admin(),false) THEN
  RAISE EXCEPTION 'Somente o administrador.' USING ERRCODE='42501';
 END IF;
 IF p_data>hoje OR p_data<date '1900-01-01' THEN RAISE EXCEPTION 'Confira a data do recebimento.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(dono::text,0));
 UPDATE public.controle_parcelas_pix p SET recebido_em=p_data,atualizado_por=auth.uid()
 WHERE p.id=p_id AND p.owner_id=dono AND EXISTS(SELECT 1 FROM public.vendas v WHERE v.id=p.venda_id AND v.user_id=dono AND v.forma_pagamento IN('PIX parcelado','Pagar depois'));
 IF NOT FOUND THEN RAISE EXCEPTION 'Recebimento não encontrado.'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.controle_salvar_venda_v131(uuid,jsonb,jsonb,jsonb),public.controle_receber_parcela_pix(uuid,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.controle_salvar_venda_v131(uuid,jsonb,jsonb,jsonb),public.controle_receber_parcela_pix(uuid,date) TO authenticated;
DO $$ DECLARE t text; a text; b text; BEGIN
 FOR t,a IN SELECT tabela,resumo FROM preservar131 LOOP
  EXECUTE format('SELECT md5(coalesce(string_agg(to_jsonb(x)::text,'''' ORDER BY to_jsonb(x)::text),'''')) FROM public.%I x',t) INTO b;
  IF a IS DISTINCT FROM b THEN RAISE EXCEPTION 'Preservação falhou em %. Atualização cancelada.',t; END IF;
 END LOOP;
END $$;
NOTIFY pgrst,'reload schema';
COMMIT;
SELECT 'V13.1.0 pronta. Vendas, agendamentos e estoque preservados.' AS resultado;
