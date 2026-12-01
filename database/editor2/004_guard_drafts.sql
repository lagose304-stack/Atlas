-- Requiere 001_setup.sql. Coordinar con el frontend que envía la revisión esperada.
-- No cambia las filas existentes. Las sesiones del editor abiertas deben recargar
-- el sitio para usar las firmas nuevas.
BEGIN;

CREATE OR REPLACE FUNCTION public.editor2_save_draft(
  p_page_key text,
  p_doc jsonb,
  p_base_version_id uuid,
  p_expected_updated_at timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = editor2, public
AS $$
DECLARE
  v_actor_id integer;
  v_saved editor2.drafts%ROWTYPE;
BEGIN
  v_actor_id := editor2.assert_session();
  PERFORM editor2.assert_valid_doc(p_page_key, p_doc);

  IF p_expected_updated_at IS NULL THEN
    INSERT INTO editor2.drafts (page_key, doc, base_version_id, actor_id, updated_at)
    VALUES (p_page_key, p_doc, p_base_version_id, v_actor_id, clock_timestamp())
    ON CONFLICT (page_key) DO NOTHING
    RETURNING * INTO v_saved;
  ELSE
    UPDATE editor2.drafts
    SET doc = p_doc,
        actor_id = v_actor_id,
        updated_at = greatest(clock_timestamp(), updated_at + interval '1 microsecond')
    WHERE page_key = p_page_key AND updated_at = p_expected_updated_at
    RETURNING * INTO v_saved;
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'editor2_conflict: el borrador cambió desde que se abrió'
      USING ERRCODE = '40001';
  END IF;

  INSERT INTO editor2.audit (page_key, action, version_id, actor_id, detail)
  VALUES (p_page_key, 'save_draft', v_saved.base_version_id, v_actor_id, '{}'::jsonb);

  RETURN jsonb_build_object(
    'pageKey', v_saved.page_key,
    'doc', v_saved.doc,
    'baseVersionId', v_saved.base_version_id,
    'actorId', v_saved.actor_id,
    'updatedAt', v_saved.updated_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION editor2.lock_draft_revision(p_page_key text, p_expected_updated_at timestamptz)
RETURNS void
LANGUAGE plpgsql
SET search_path = editor2, public
AS $$
BEGIN
  PERFORM 1 FROM editor2.drafts
  WHERE page_key = p_page_key AND updated_at = p_expected_updated_at
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'editor2_conflict: el borrador cambió desde que se abrió'
      USING ERRCODE = '40001';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.editor2_create_version(
  p_page_key text,
  p_label text,
  p_source text,
  p_source_version_id uuid,
  p_expected_updated_at timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = editor2, public
AS $$
BEGIN
  PERFORM editor2.assert_session();
  IF p_source = 'draft' THEN
    PERFORM editor2.lock_draft_revision(p_page_key, p_expected_updated_at);
  END IF;
  RETURN public.editor2_create_version(p_page_key, p_label, p_source, p_source_version_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.editor2_publish_draft(
  p_page_key text,
  p_label text,
  p_expected_updated_at timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = editor2, public
AS $$
BEGIN
  PERFORM editor2.assert_session();
  PERFORM editor2.lock_draft_revision(p_page_key, p_expected_updated_at);
  RETURN public.editor2_publish_draft(p_page_key, p_label);
END;
$$;

REVOKE ALL ON FUNCTION editor2.lock_draft_revision(text, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.editor2_save_draft(text, jsonb, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.editor2_create_version(text, text, text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.editor2_publish_draft(text, text) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.editor2_save_draft(text, jsonb, uuid, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.editor2_create_version(text, text, text, uuid, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.editor2_publish_draft(text, text, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.editor2_save_draft(text, jsonb, uuid, timestamptz) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.editor2_create_version(text, text, text, uuid, timestamptz) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.editor2_publish_draft(text, text, timestamptz) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
