-- An article's kept text is searched a paragraph a row, beside the transcripts' minutes: a row
-- has a time range or a paragraph number, never both (OV-432; docs/features/article-text.md).
alter table transcript_passages
  alter column start_ms drop not null,
  alter column end_ms drop not null,
  add column paragraph integer,
  add constraint transcript_passages_one_place check (
    (paragraph is null and start_ms is not null and end_ms is not null)
    or (paragraph is not null and start_ms is null and end_ms is null)
  );
