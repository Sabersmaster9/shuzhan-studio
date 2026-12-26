BEGIN;
ALTER TABLE assessments ADD COLUMN desk jsonb NOT NULL DEFAULT '{}'::jsonb;
-- Two distinct draft slots. The existing health questionnaire keeps its old uniqueness guarantee.
CREATE UNIQUE INDEX one_health_draft ON assessments("userId") WHERE status='draft' AND "schemaVersion" <> 3;
CREATE UNIQUE INDEX one_desk_draft ON assessments("userId") WHERE status='draft' AND "schemaVersion" = 3;
DROP INDEX one_draft_per_user;
ALTER TABLE assessments DROP CONSTRAINT submitted_is_complete,
ADD CONSTRAINT submitted_is_complete CHECK (
 status <> 'submitted' OR ("submittedAt" IS NOT NULL AND
 CASE WHEN "schemaVersion"=3 THEN desk ?& ARRAY['focus','bout','space','window','cue']
 ELSE goal IS NOT NULL AND sex IS NOT NULL AND age IS NOT NULL AND
 "heightCm" IS NOT NULL AND "weightKg" IS NOT NULL AND "targetKg" IS NOT NULL AND
 exercise IS NOT NULL AND activity IS NOT NULL END)
),
ADD CONSTRAINT desk_answers CHECK (
  CASE WHEN "schemaVersion"=3 THEN
    num_nonnulls(goal,sex,age,"heightCm","weightKg","targetKg",exercise,activity,"sessionMinutes")=0
    AND jsonb_typeof(desk)='object' AND (desk - ARRAY['focus','bout','space','window','cue'])='{}'::jsonb
    AND (NOT desk ? 'focus' OR desk->'focus' IN ('"upper"','"legs"','"whole"'))
    AND (NOT desk ? 'bout' OR desk->'bout' IN ('"short"','"hour"','"long"','"unknown"'))
    AND (NOT desk ? 'space' OR desk->'space' IN ('"chair"','"roam"'))
    AND (NOT desk ? 'window' OR desk->'window' IN ('"one"','"two"','"three"'))
    AND (NOT desk ? 'cue' OR desk->'cue' IN ('"meeting"','"task"','"water"'))
  ELSE desk='{}'::jsonb END
);
ALTER TABLE practice_checks ADD COLUMN routine varchar(12)
CHECK (routine IS NULL OR ("completedAt" IS NOT NULL AND routine IN ('regular','quiet','quick')));
COMMIT;
