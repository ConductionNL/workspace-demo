-- SPDX-FileCopyrightText: 2026 Conduction B.V.
-- SPDX-License-Identifier: EUPL-1.2
--
-- Gives the demo users of the digital policy unit work in Dossiq and Pipelinq,
-- which then shows up in the "First things today" and "Customer questions"
-- widgets on their boards. Runs once on
-- the snapshot database, after the seeds. The Cases and customers section on
-- Inês's Today board comes from Launchpad's frankendesk-boards seed, in English
-- and Dutch.

-- Dossiq seeds its cases on admin. Inês gets the first eight by deadline: with
-- Stadt Freiburg's onboarding from the frankendesk example set she has the nine
-- open cases board DqCases shows; the rest go round Lukas, Aoife and
-- Matteo, so each case handler has cases of their own in My work.
DO $$
DECLARE
    cases text;
BEGIN
    SELECT format('oc_openregister_table_%s_%s', o.register, o.schema) INTO cases
    FROM (
        SELECT (regexp_match(tablename, '^oc_openregister_table_(\d+)_(\d+)$'))[1] AS register,
               (regexp_match(tablename, '^oc_openregister_table_(\d+)_(\d+)$'))[2] AS schema
        FROM pg_tables
    ) o
    JOIN oc_openregister_schemas s ON s.id::text = o.schema
    WHERE s.slug = 'case' AND s.application = 'dossiq';

    IF cases IS NULL THEN
        RAISE EXCEPTION 'Dossiq case table not found';
    END IF;

    EXECUTE format($sql$
        UPDATE %1$I c SET assignee = CASE WHEN n.rank < 8 THEN 'ines'
                                          ELSE (ARRAY['lukas', 'aoife', 'matteo'])[1 + ((n.rank - 8) %% 3)] END
        FROM (SELECT _id, row_number() OVER (ORDER BY deadline NULLS LAST, _id) - 1 AS rank
              FROM %1$I WHERE assignee = 'admin') n
        WHERE c._id = n._id
    $sql$, cases);
END
$$;

-- Pipelinq's demo seed leaves its customer questions unassigned or on admin.
-- Inês gets the first four open ones by priority, as her Today board shows
-- four; the rest go round Lukas, Aoife and Matteo. The tickets of the seed's
-- "[Demo]" walkthrough stay where they are.
DO $$
DECLARE
    tickets text;
BEGIN
    SELECT format('oc_openregister_table_%s_%s', o.register, o.schema) INTO tickets
    FROM (
        SELECT (regexp_match(tablename, '^oc_openregister_table_(\d+)_(\d+)$'))[1] AS register,
               (regexp_match(tablename, '^oc_openregister_table_(\d+)_(\d+)$'))[2] AS schema
        FROM pg_tables
    ) o
    JOIN oc_openregister_schemas s ON s.id::text = o.schema
    WHERE s.slug = 'ticket' AND s.application = 'pipelinq';

    IF tickets IS NULL THEN
        RAISE EXCEPTION 'Pipelinq ticket table not found';
    END IF;

    EXECUTE format($sql$
        UPDATE %1$I t SET assignee = CASE WHEN n.rank < 4 THEN 'ines'
                                          ELSE (ARRAY['lukas', 'aoife', 'matteo'])[1 + ((n.rank - 4) %% 3)] END
        FROM (SELECT _id, row_number() OVER (
                  ORDER BY array_position(ARRAY['urgent', 'high', 'normal', 'low'], priority::text) NULLS LAST, _id) - 1 AS rank
              FROM %1$I
              WHERE status IN ('new', 'in_progress', 'awaiting_customer')
                AND coalesce(assignee, '') IN ('', 'admin')
                AND title NOT LIKE '[Demo]%%') n
        WHERE t._id = n._id
    $sql$, tickets);
END
$$;
