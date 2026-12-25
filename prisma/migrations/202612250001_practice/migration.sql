
ALTER TABLE assessments ADD COLUMN "sessionMinutes" SMALLINT
  CHECK ("sessionMinutes" IN (10, 20, 30));

-- Only scheduled sessions receive a row. Rest days are never writable.
CREATE TABLE practice_checks (
  "assessmentId" UUID NOT NULL REFERENCES assessment_results("assessmentId")
    ON DELETE CASCADE ON UPDATE CASCADE,
  day SMALLINT NOT NULL CHECK (day BETWEEN 1 AND 7),
  "completedAt" TIMESTAMPTZ(3),
  version INTEGER NOT NULL DEFAULT 0 CHECK (version >= 0),
  PRIMARY KEY ("assessmentId", day)
);
ALTER TABLE practice_checks ENABLE ROW LEVEL SECURITY;
