BEGIN;
ALTER TABLE assessments ADD COLUMN course jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE practice_checks ADD COLUMN effort varchar(12) CHECK (effort IS NULL OR
  ("completedAt" IS NOT NULL AND routine IS NOT NULL AND effort IN ('light','right','hard')));
CREATE UNIQUE INDEX one_body_draft ON assessments("userId") WHERE status='draft' AND "schemaVersion" NOT IN (3,4);
CREATE UNIQUE INDEX one_course_draft ON assessments("userId") WHERE status='draft' AND "schemaVersion"=4;
DROP INDEX one_health_draft;
ALTER TABLE assessments DROP CONSTRAINT submitted_is_complete,
 ADD CONSTRAINT submitted_is_complete CHECK (status <> 'submitted' OR
 ("submittedAt" IS NOT NULL AND CASE "schemaVersion"
 WHEN 3 THEN desk ?& ARRAY['focus','bout','space','window','cue']
 WHEN 4 THEN course ?& ARRAY['area','station','daily','longest','breaks','barrier','place','omit','habit','pace','length']
 AND COALESCE((course->>'longest')::int <= (course->>'daily')::int,true)
 ELSE goal IS NOT NULL AND sex IS NOT NULL AND age IS NOT NULL AND "heightCm" IS NOT NULL
 AND "weightKg" IS NOT NULL AND "targetKg" IS NOT NULL AND exercise IS NOT NULL AND activity IS NOT NULL END)),
 ADD CONSTRAINT course_answers CHECK (CASE WHEN "schemaVersion"=4 THEN
 num_nonnulls(goal,sex,age,"heightCm","weightKg","targetKg",exercise,activity,"sessionMinutes")=0
 AND jsonb_typeof(course)='object'
 AND (course - ARRAY['area','station','daily','longest','breaks','barrier','place','omit','habit','pace','length'])='{}'::jsonb
 AND (NOT course ? 'area' OR course->'area' IN ('"shoulders"','"lower"','"back"','"hands"','"all"'))
 AND (NOT course ? 'station' OR course->'station' IN ('"laptop"','"monitor"','"mobile"','"mixed"'))
 AND (NOT course ? 'breaks' OR course->'breaks' IN ('"rare"','"few"','"often"','"unknown"'))
 AND (NOT course ? 'barrier' OR course->'barrier' IN ('"meetings"','"focus"','"privacy"','"tired"','"none"'))
 AND (NOT course ? 'place' OR course->'place' IN ('"chair"','"stand"','"walk"'))
 AND (NOT course ? 'habit' OR course->'habit' IN ('"new"','"sometimes"','"weekly"'))
 AND (NOT course ? 'pace' OR course->'pace' IN ('"easy"','"steady"'))
 AND (NOT course ? 'length' OR course->'length' IN ('"10"','"12"','"15"'))
 AND (NOT course ? 'omit' OR (jsonb_typeof(course->'omit')='array' AND course->'omit' <@ '["turn","neck","stand","lift"]'::jsonb
 AND jsonb_array_length(course->'omit')=((course->'omit' ? 'turn')::int+(course->'omit' ? 'neck')::int+(course->'omit' ? 'stand')::int+(course->'omit' ? 'lift')::int)))
 AND (CASE jsonb_typeof(course->'daily') WHEN 'number' THEN
 (course->>'daily')::numeric BETWEEN 0 AND 1440 AND trunc((course->>'daily')::numeric)=(course->>'daily')::numeric
 WHEN 'null' THEN true ELSE NOT course ? 'daily' END)
 AND (CASE jsonb_typeof(course->'longest') WHEN 'number' THEN
 (course->>'longest')::numeric BETWEEN 0 AND 1440 AND trunc((course->>'longest')::numeric)=(course->>'longest')::numeric
 WHEN 'null' THEN true ELSE NOT course ? 'longest' END)
 ELSE course='{}'::jsonb END);
COMMIT;
