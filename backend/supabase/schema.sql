-- Supabase schema for MPKV Krishidarshani 2026 knowledge base.
-- Run this migration in your Supabase project SQL editor.
-- Enables pgvector and Postgres Full-Text Search (FTS) for hybrid retrieval.

-- 1. Enable pgvector extension.
create extension if not exists vector;

-- 2. kb_chunks table — enriched translation chunks for hybrid search.
create table if not exists kb_chunks (
    chunk_id text primary key,
    partition text not null default 'crop_practices_static',
    source_title text not null,
    doc_type text,
    region text,
    topic text,
    crops text[],
    issues text[],
    page_numbers int[],
    batch_id text,
    text_en text,
    text_original text,
    fts tsvector
        generated always as (
            setweight(to_tsvector('english', coalesce(text_en, '')), 'A')
            || setweight(to_tsvector('simple', coalesce(text_original, '')), 'B')
        ) stored,
    embedding vector(768),
    metadata jsonb,
    source_refs jsonb,
    created_at timestamptz default now()
);

-- 3. crops_catalog table — per-crop profiles.
create table if not exists crops_catalog (
    crop_id text primary key,
    crop_name_en text,
    crop_name_mr text,
    regions text[],
    season text[],
    varieties text[],
    tips_advice jsonb,
    stage_operations text[],
    associated_pests text[],
    associated_diseases text[],
    source_refs jsonb,
    updated_at timestamptz default now()
);

-- 4. diseases_pests_catalog table — per-pest / per-disease profiles.
create table if not exists diseases_pests_catalog (
    issue_id text primary key,
    name_en text,
    type text check (type in ('pest', 'disease')),
    affected_crops text[],
    chemical_controls jsonb,
    biological_and_mechanical_controls text[],
    cultural_preventive_measures text[],
    source_refs jsonb,
    updated_at timestamptz default now()
);

-- 5. Indexes for hybrid search.
create index if not exists idx_kb_chunks_fts on kb_chunks using gin (fts);
create index if not exists idx_kb_chunks_crops on kb_chunks using gin (crops);
create index if not exists idx_kb_chunks_issues on kb_chunks using gin (issues);
create index if not exists idx_kb_chunks_partition on kb_chunks (partition);
create index if not exists idx_kb_chunks_embedding on kb_chunks
    using hnsw (embedding vector_cosine_ops);

create index if not exists idx_crops_catalog_regions on crops_catalog using gin (regions);
create index if not exists idx_crops_catalog_season on crops_catalog using gin (season);
create index if not exists idx_crops_catalog_varieties on crops_catalog using gin (varieties);

create index if not exists idx_diseases_pests_catalog_type on diseases_pests_catalog (type);
create index if not exists idx_diseases_pests_catalog_affected_crops
    on diseases_pests_catalog using gin (affected_crops);

-- 6. Hybrid search RPC function (keyword + vector similarity).
create or replace function hybrid_search_kb_chunks(
    query_text text,
    query_embedding vector(768),
    match_threshold float default 0.3,
    match_count int default 10,
    match_partition text default 'crop_practices_static'
)
returns table (
    chunk_id text,
    partition text,
    source_title text,
    region text,
    topic text,
    crops text[],
    issues text[],
    page_numbers int[],
    batch_id text,
    text_en text,
    text_original text,
    similarity float,
    rank float
)
language plpgsql
as $$
declare
    query_tsvector tsvector := plainto_tsquery('english', query_text);
begin
    return query
    select
        kc.chunk_id,
        kc.partition,
        kc.source_title,
        kc.region,
        kc.topic,
        kc.crops,
        kc.issues,
        kc.page_numbers,
        kc.batch_id,
        kc.text_en,
        kc.text_original,
        1 - (kc.embedding <=> query_embedding) as similarity,
        ts_rank(kc.fts, query_tsvector) as rank
    from kb_chunks kc
    where kc.partition = match_partition
      and kc.embedding is not null
      and (1 - (kc.embedding <=> query_embedding)) > match_threshold
      and kc.fts @@ query_tsvector
    order by (1 - (kc.embedding <=> query_embedding)) desc, ts_rank(kc.fts, query_tsvector) desc
    limit match_count;
end;
$$;

-- 7. Idempotent upsert helper for kb_chunks.
create or replace function upsert_kb_chunk(
    p_chunk_id text,
    p_partition text,
    p_source_title text,
    p_doc_type text,
    p_region text,
    p_topic text,
    p_crops text[],
    p_issues text[],
    p_page_numbers int[],
    p_batch_id text,
    p_text_en text,
    p_text_original text,
    p_embedding vector(768),
    p_metadata jsonb,
    p_source_refs jsonb
)
returns void
language plpgsql
as $$
begin
    insert into kb_chunks (
        chunk_id, partition, source_title, doc_type, region, topic,
        crops, issues, page_numbers, batch_id, text_en, text_original,
        embedding, metadata, source_refs
    ) values (
        p_chunk_id, p_partition, p_source_title, p_doc_type, p_region, p_topic,
        p_crops, p_issues, p_page_numbers, p_batch_id, p_text_en, p_text_original,
        p_embedding, p_metadata, p_source_refs
    )
    on conflict (chunk_id) do update set
        partition = excluded.partition,
        source_title = excluded.source_title,
        doc_type = excluded.doc_type,
        region = excluded.region,
        topic = excluded.topic,
        crops = excluded.crops,
        issues = excluded.issues,
        page_numbers = excluded.page_numbers,
        batch_id = excluded.batch_id,
        text_en = excluded.text_en,
        text_original = excluded.text_original,
        embedding = excluded.embedding,
        metadata = excluded.metadata,
        source_refs = excluded.source_refs,
        created_at = now();
end;
$$;

-- 8. Idempotent upsert helper for crops_catalog.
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

-- 9. Idempotent upsert helper for diseases_pests_catalog.
create or replace function upsert_issue_profile(
    p_issue_id text,
    p_name_en text,
    p_type text,
    p_affected_crops text[],
    p_chemical_controls jsonb,
    p_biological_and_mechanical_controls text[],
    p_cultural_preventive_measures text[],
    p_source_refs jsonb
)
returns void
language plpgsql
as $$
begin
    insert into diseases_pests_catalog (
        issue_id, name_en, type, affected_crops,
        chemical_controls, biological_and_mechanical_controls,
        cultural_preventive_measures, source_refs
    ) values (
        p_issue_id, p_name_en, p_type, p_affected_crops,
        p_chemical_controls, p_biological_and_mechanical_controls,
        p_cultural_preventive_measures, p_source_refs
    )
    on conflict (issue_id) do update set
        name_en = excluded.name_en,
        type = excluded.type,
        affected_crops = excluded.affected_crops,
        chemical_controls = excluded.chemical_controls,
        biological_and_mechanical_controls = excluded.biological_and_mechanical_controls,
        cultural_preventive_measures = excluded.cultural_preventive_measures,
        source_refs = excluded.source_refs,
        updated_at = now();
end;
$$;

-- Optional: enable Row Level Security if desired.
-- alter table kb_chunks enable row level security;
-- alter table crops_catalog enable row level security;
-- alter table diseases_pests_catalog enable row level security;
