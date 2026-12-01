-- Requiere setup_instructor_question_bank.sql.
-- PostgREST reintenta 40001. Una revisión obsoleta requiere reabrir el tema.
BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE FUNCTION public.atlas_save_instructor_bank_topic(p_tema_id integer, p_revision integer, p_content jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v public.instructor_question_bank%ROWTYPE; v_actor integer; v_clean jsonb;
BEGIN
  v_actor := public.atlas_require_instructor_manager();
  IF NOT EXISTS (SELECT 1 FROM public.temas WHERE id = p_tema_id) THEN RAISE EXCEPTION 'Tema no encontrado'; END IF;
  IF p_content IS NULL OR jsonb_typeof(p_content) <> 'object'
     OR jsonb_typeof(p_content->'groups') IS DISTINCT FROM 'array'
     OR jsonb_typeof(p_content->'questions') IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Contenido de banco inválido';
  END IF;
  v_clean := jsonb_build_object('groups', p_content->'groups', 'questions', p_content->'questions');
  PERFORM public.atlas_validate_instructor_content(
    jsonb_build_object('nombre', 'Banco', 'instrucciones', '', 'groups', v_clean->'groups', 'questions', v_clean->'questions'),
    false
  );
  SELECT * INTO v FROM public.instructor_question_bank WHERE tema_id = p_tema_id FOR UPDATE;
  -- Los conflictos de revisión deben llegar al editor sin reintentos de PostgREST.
  IF NOT FOUND THEN
    IF coalesce(p_revision, 0) <> 0 THEN
      RAISE EXCEPTION 'Otra persona modificó este tema del banco. Vuelve a abrirlo.';
    END IF;
    INSERT INTO public.instructor_question_bank(tema_id, content, revision, updated_by, updated_at)
      VALUES (p_tema_id, v_clean, 1, v_actor, now()) RETURNING * INTO v;
  ELSE
    IF p_revision IS DISTINCT FROM v.revision THEN
      RAISE EXCEPTION 'Otra persona modificó este tema del banco. Vuelve a abrirlo.';
    END IF;
    UPDATE public.instructor_question_bank
      SET content = v_clean, revision = v.revision + 1, updated_by = v_actor, updated_at = now()
      WHERE tema_id = p_tema_id RETURNING * INTO v;
  END IF;
  RETURN jsonb_build_object('tema_id', v.tema_id, 'content', v.content, 'revision', v.revision);
END;
$$;

COMMIT;
