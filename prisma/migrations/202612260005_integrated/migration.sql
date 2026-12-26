BEGIN;
ALTER TABLE assessments ADD COLUMN integrated jsonb NOT NULL DEFAULT '{}'::jsonb;
DROP INDEX one_body_draft;
CREATE UNIQUE INDEX one_body_draft ON assessments("userId") WHERE status='draft' AND "schemaVersion" IN (1,2);
CREATE UNIQUE INDEX one_integrated_draft ON assessments("userId") WHERE status='draft' AND "schemaVersion"=5;
ALTER TABLE assessments DROP CONSTRAINT submitted_is_complete,
 ADD CONSTRAINT submitted_is_complete CHECK (status <> 'submitted' OR
 ("submittedAt" IS NOT NULL AND CASE "schemaVersion"
 WHEN 3 THEN desk ?& ARRAY['focus','bout','space','window','cue']
 WHEN 4 THEN course ?& ARRAY['area','station','daily','longest','breaks','barrier','place','omit','habit','pace','length']
 AND COALESCE((course->>'longest')::int <= (course->>'daily')::int,true)

 WHEN 5 THEN integrated ?& ARRAY['area','station','daily','longest','breaks','barrier','place','omit','habit','pace','length','ready','priority','impact','tension','body','sleepHours','training']
 AND COALESCE((integrated->>'longest')::int <= (integrated->>'daily')::int
 AND ((integrated->>'longest')::int > 0 OR (integrated->>'daily')::int = 0),true)
 ELSE goal IS NOT NULL AND sex IS NOT NULL AND age IS NOT NULL AND "heightCm" IS NOT NULL
 AND "weightKg" IS NOT NULL AND "targetKg" IS NOT NULL AND exercise IS NOT NULL AND activity IS NOT NULL END)),
 ADD CONSTRAINT integrated_answers CHECK (CASE WHEN "schemaVersion"=5 THEN
 num_nonnulls(goal,sex,age,"heightCm","weightKg","targetKg",exercise,activity,"sessionMinutes")=0
 AND jsonb_typeof(integrated)='object'
 AND (integrated - ARRAY['area','station','daily','longest','breaks','barrier','place','omit','habit','pace','length','ready','priority','impact','tension','body','sleepHours','training'])='{}'::jsonb
 AND (NOT integrated ? 'area' OR integrated->'area' IN ('"shoulders"','"lower"','"back"','"hands"','"all"'))
 AND (NOT integrated ? 'station' OR integrated->'station' IN ('"laptop"','"monitor"','"mobile"','"mixed"'))
 AND (NOT integrated ? 'breaks' OR integrated->'breaks' IN ('"rare"','"few"','"often"','"unknown"'))
 AND (NOT integrated ? 'barrier' OR integrated->'barrier' IN ('"meetings"','"focus"','"privacy"','"tired"','"none"'))
 AND (NOT integrated ? 'place' OR integrated->'place' IN ('"chair"','"stand"','"walk"'))
 AND (NOT integrated ? 'habit' OR integrated->'habit' IN ('"new"','"sometimes"','"weekly"'))
 AND (NOT integrated ? 'pace' OR integrated->'pace' IN ('"easy"','"steady"'))
 AND (NOT integrated ? 'length' OR integrated->'length' IN ('"10"','"5"','"15"'))
 AND (NOT integrated ? 'omit' OR (jsonb_typeof(integrated->'omit')='array' AND integrated->'omit' <@ '["turn","neck","stand","lift"]'::jsonb
 AND jsonb_array_length(integrated->'omit')=((integrated->'omit' ? 'turn')::int+(integrated->'omit' ? 'neck')::int+(integrated->'omit' ? 'stand')::int+(integrated->'omit' ? 'lift')::int)))
 AND (CASE jsonb_typeof(integrated->'daily') WHEN 'number' THEN
 (integrated->>'daily')::numeric BETWEEN 0 AND 1440 AND trunc((integrated->>'daily')::numeric)=(integrated->>'daily')::numeric
 WHEN 'null' THEN true ELSE NOT integrated ? 'daily' END)
 AND (CASE jsonb_typeof(integrated->'longest') WHEN 'number' THEN
 (integrated->>'longest')::numeric BETWEEN 0 AND 1440 AND trunc((integrated->>'longest')::numeric)=(integrated->>'longest')::numeric
 WHEN 'null' THEN true ELSE NOT integrated ? 'longest' END)

 AND (NOT integrated ? 'ready' OR integrated->'ready'='"ok"'::jsonb)
 AND (NOT integrated ? 'priority' OR integrated->'priority' IN ('"move"','"release"','"recover"'))
 AND (NOT integrated ? 'impact' OR integrated->'impact' IN ('"none"','"some"','"often"','"unknown"'))
 AND (NOT integrated ? 'tension' OR (jsonb_typeof(integrated->'tension')='array' AND jsonb_array_length(integrated->'tension')=4
 AND (CASE jsonb_typeof(integrated->'tension'->0) WHEN 'number' THEN (integrated->'tension'->0)::numeric BETWEEN 0 AND 10 AND trunc((integrated->'tension'->0)::numeric*1)=(integrated->'tension'->0)::numeric*1 WHEN 'null' THEN true ELSE false END)
 AND (CASE jsonb_typeof(integrated->'tension'->1) WHEN 'number' THEN (integrated->'tension'->1)::numeric BETWEEN 0 AND 10 AND trunc((integrated->'tension'->1)::numeric*1)=(integrated->'tension'->1)::numeric*1 WHEN 'null' THEN true ELSE false END)
 AND (CASE jsonb_typeof(integrated->'tension'->2) WHEN 'number' THEN (integrated->'tension'->2)::numeric BETWEEN 0 AND 10 AND trunc((integrated->'tension'->2)::numeric*1)=(integrated->'tension'->2)::numeric*1 WHEN 'null' THEN true ELSE false END)
 AND (CASE jsonb_typeof(integrated->'tension'->3) WHEN 'number' THEN (integrated->'tension'->3)::numeric BETWEEN 0 AND 10 AND trunc((integrated->'tension'->3)::numeric*1)=(integrated->'tension'->3)::numeric*1 WHEN 'null' THEN true ELSE false END)))
 AND (NOT integrated ? 'sleepHours' OR (CASE jsonb_typeof(integrated->'sleepHours') WHEN 'number' THEN (integrated->'sleepHours')::numeric BETWEEN 0 AND 24 AND trunc((integrated->'sleepHours')::numeric*10)=(integrated->'sleepHours')::numeric*10 WHEN 'null' THEN true ELSE false END))
 AND (NOT integrated ? 'body' OR (jsonb_typeof(integrated->'body')='object' AND ((integrated->'body') - ARRAY['age','heightCm','weightKg','waistCm'])='{}'::jsonb AND
 (CASE jsonb_typeof(integrated->'body'->'age') WHEN 'number' THEN (integrated->'body'->'age')::numeric BETWEEN 18 AND 80 AND trunc((integrated->'body'->'age')::numeric*1)=(integrated->'body'->'age')::numeric*1 WHEN 'null' THEN true ELSE false END) AND
 (CASE jsonb_typeof(integrated->'body'->'heightCm') WHEN 'number' THEN (integrated->'body'->'heightCm')::numeric BETWEEN 120 AND 230 AND trunc((integrated->'body'->'heightCm')::numeric*10)=(integrated->'body'->'heightCm')::numeric*10 WHEN 'null' THEN true ELSE false END) AND
 (CASE jsonb_typeof(integrated->'body'->'weightKg') WHEN 'number' THEN (integrated->'body'->'weightKg')::numeric BETWEEN 35 AND 250 AND trunc((integrated->'body'->'weightKg')::numeric*10)=(integrated->'body'->'weightKg')::numeric*10 WHEN 'null' THEN true ELSE false END) AND
 (CASE jsonb_typeof(integrated->'body'->'waistCm') WHEN 'number' THEN (integrated->'body'->'waistCm')::numeric BETWEEN 35 AND 220 AND trunc((integrated->'body'->'waistCm')::numeric*10)=(integrated->'body'->'waistCm')::numeric*10 WHEN 'null' THEN true ELSE false END)))
 AND (NOT integrated ? 'training' OR (jsonb_typeof(integrated->'training')='object' AND ((integrated->'training') - ARRAY['moderateMinutes','vigorousMinutes','strengthDays'])='{}'::jsonb AND
 (CASE jsonb_typeof(integrated->'training'->'moderateMinutes') WHEN 'number' THEN (integrated->'training'->'moderateMinutes')::numeric BETWEEN 0 AND 10080 AND trunc((integrated->'training'->'moderateMinutes')::numeric*1)=(integrated->'training'->'moderateMinutes')::numeric*1 WHEN 'null' THEN true ELSE false END) AND
 (CASE jsonb_typeof(integrated->'training'->'vigorousMinutes') WHEN 'number' THEN (integrated->'training'->'vigorousMinutes')::numeric BETWEEN 0 AND 10080 AND trunc((integrated->'training'->'vigorousMinutes')::numeric*1)=(integrated->'training'->'vigorousMinutes')::numeric*1 WHEN 'null' THEN true ELSE false END) AND
 (CASE jsonb_typeof(integrated->'training'->'strengthDays') WHEN 'number' THEN (integrated->'training'->'strengthDays')::numeric BETWEEN 0 AND 7 AND trunc((integrated->'training'->'strengthDays')::numeric*1)=(integrated->'training'->'strengthDays')::numeric*1 WHEN 'null' THEN true ELSE false END)))
 AND coalesce((integrated->'training'->>'moderateMinutes')::int,0)+coalesce((integrated->'training'->>'vigorousMinutes')::int,0)<=10080
 ELSE integrated='{}'::jsonb END);
COMMIT;
