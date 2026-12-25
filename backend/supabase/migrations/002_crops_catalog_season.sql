-- Add PMFBY 2026 season info to crops_catalog.
-- Run this in your Supabase project SQL editor before sync_crops_catalog_supabase.py.

alter table crops_catalog
    add column if not exists season text[];

create index if not exists idx_crops_catalog_season
    on crops_catalog using gin (season);

-- Keep the idempotent upsert helper in sync (default keeps older callers working).
create or replace function upsert_crop_profile(
    p_crop_id text,
    p_crop_name_en text,
    p_crop_name_mr text,
    p_regions text[],
    p_varieties text[],
    p_tips_advice jsonb,
    p_stage_operations text[],
    p_associated_pests text[],
    p_associated_diseases text[],
    p_source_refs jsonb,
    p_season text[] default null
)
returns void
language plpgsql
as $$
begin
    insert into crops_catalog (
        crop_id, crop_name_en, crop_name_mr, regions, season, varieties,
        tips_advice, stage_operations,
        associated_pests, associated_diseases, source_refs
    ) values (
        p_crop_id, p_crop_name_en, p_crop_name_mr, p_regions, p_season, p_varieties,
        p_tips_advice, p_stage_operations,
        p_associated_pests, p_associated_diseases, p_source_refs
    )
    on conflict (crop_id) do update set
        crop_name_en = excluded.crop_name_en,
        crop_name_mr = excluded.crop_name_mr,
        regions = excluded.regions,
        season = excluded.season,
        varieties = excluded.varieties,
        tips_advice = excluded.tips_advice,
        stage_operations = excluded.stage_operations,
        associated_pests = excluded.associated_pests,
        associated_diseases = excluded.associated_diseases,
        source_refs = excluded.source_refs,
        updated_at = now();
end;
$$;
