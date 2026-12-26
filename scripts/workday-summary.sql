-- Aggregate only. Includes synthetic records. This is not a revenue or conversion report.
WITH plans AS (
 SELECT a.id, a.status,
   EXISTS(SELECT 1 FROM payment_events p WHERE p."assessmentId" = a.id) AS demo_event,
   (SELECT count(DISTINCT (c."completedAt" AT TIME ZONE 'UTC')::date)
    FROM practice_checks c WHERE c."assessmentId" = a.id) AS dates_checked,
   EXISTS(SELECT 1 FROM practice_checks c WHERE c."assessmentId" = a.id
     AND c."completedAt" IS NOT NULL AND c.routine IN ('quick','quiet')) AS used_alternate
 FROM assessments a WHERE a."schemaVersion" = 3
)
SELECT count(*) AS started,
 count(*) FILTER (WHERE status = 'submitted') AS submitted,
 count(*) FILTER (WHERE demo_event) AS with_demo_event,
 count(*) FILTER (WHERE dates_checked >= 1) AS with_check,
 count(*) FILTER (WHERE dates_checked >= 2) AS with_two_utc_dates,
 count(*) FILTER (WHERE used_alternate) AS with_alternate
FROM plans;
