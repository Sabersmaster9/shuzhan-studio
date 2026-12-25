-- Missing key = pending, JSON null = explicitly skipped, 0 = reported zero.
ALTER TABLE assessments ADD COLUMN profile jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE assessments ADD CONSTRAINT profile_values CHECK (
  jsonb_typeof(profile) = 'object'
  AND (profile - ARRAY['waistCm', 'moderateMinutes', 'vigorousMinutes', 'strengthDays', 'sittingHours', 'sleepHours']) = '{}'::jsonb
  AND ("schemaVersion" = 2 OR profile = '{}'::jsonb)
  AND (CASE jsonb_typeof(profile->'waistCm')
    WHEN 'number' THEN (profile->>'waistCm')::numeric BETWEEN 35 AND 220
      AND trunc((profile->>'waistCm')::numeric, 1) = (profile->>'waistCm')::numeric
    WHEN 'null' THEN true ELSE NOT profile ? 'waistCm' END)
  AND (CASE jsonb_typeof(profile->'moderateMinutes')
    WHEN 'number' THEN (profile->>'moderateMinutes')::numeric BETWEEN 0 AND 10080
      AND trunc((profile->>'moderateMinutes')::numeric, 0) = (profile->>'moderateMinutes')::numeric
    WHEN 'null' THEN true ELSE NOT profile ? 'moderateMinutes' END)
  AND (CASE jsonb_typeof(profile->'vigorousMinutes')
    WHEN 'number' THEN (profile->>'vigorousMinutes')::numeric BETWEEN 0 AND 10080
      AND trunc((profile->>'vigorousMinutes')::numeric, 0) = (profile->>'vigorousMinutes')::numeric
    WHEN 'null' THEN true ELSE NOT profile ? 'vigorousMinutes' END)
  AND (CASE jsonb_typeof(profile->'strengthDays')
    WHEN 'number' THEN (profile->>'strengthDays')::numeric BETWEEN 0 AND 7
      AND trunc((profile->>'strengthDays')::numeric, 0) = (profile->>'strengthDays')::numeric
    WHEN 'null' THEN true ELSE NOT profile ? 'strengthDays' END)
  AND (CASE jsonb_typeof(profile->'sittingHours')
    WHEN 'number' THEN (profile->>'sittingHours')::numeric BETWEEN 0 AND 24
      AND trunc((profile->>'sittingHours')::numeric, 1) = (profile->>'sittingHours')::numeric
    WHEN 'null' THEN true ELSE NOT profile ? 'sittingHours' END)
  AND (CASE jsonb_typeof(profile->'sleepHours')
    WHEN 'number' THEN (profile->>'sleepHours')::numeric BETWEEN 0 AND 24
      AND trunc((profile->>'sleepHours')::numeric, 1) = (profile->>'sleepHours')::numeric
    WHEN 'null' THEN true ELSE NOT profile ? 'sleepHours' END)
);
ALTER TABLE assessments ADD CONSTRAINT profile_complete CHECK (
  "schemaVersion" <> 2 OR status <> 'submitted' OR (
    profile ?& ARRAY['waistCm', 'moderateMinutes', 'vigorousMinutes', 'strengthDays', 'sittingHours', 'sleepHours']
    AND COALESCE((profile->>'sittingHours')::numeric,0) + COALESCE((profile->>'sleepHours')::numeric,0) <= 24
    AND COALESCE((profile->>'moderateMinutes')::int,0) + COALESCE((profile->>'vigorousMinutes')::int,0) <= 10080
  )
);
