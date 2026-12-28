-- Job Tracker SQL Practice

-- 1. Display all applications
SELECT * FROM applications;

-- 2. Applications by status
SELECT company, role, status
FROM applications
WHERE status = 'Applied';

-- 3. Latest applications
SELECT company, role, applied_on
FROM applications
ORDER BY applied_on DESC;

-- 4. Count applications by status
SELECT status, COUNT(*) AS total
FROM applications
GROUP BY status;

-- 5. Applications with follow-ups due
SELECT company, role, follow_up
FROM applications
WHERE follow_up <= date('now')
AND follow_up IS NOT NULL
AND status IN ('Applied', 'Interviewing');

-- 6. Applications and their tags
SELECT a.company, t.name AS tag
FROM applications a
JOIN application_tags at
ON a.id = at.application_id
JOIN tags t
ON at.tag_id = t.id;