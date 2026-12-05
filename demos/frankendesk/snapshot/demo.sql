-- SPDX-FileCopyrightText: 2026 Conduction B.V.
-- SPDX-License-Identifier: EUPL-1.2
--
-- Gives the demo users of the digital policy unit work in Dossiq and Pipelinq,
-- which then shows up in the "First things today" and "Customer questions"
-- widgets on their boards. Runs once on
-- the snapshot database, after the seeds. The Cases and customers section on
-- Inês's Today board comes from Launchpad's frankendesk-boards seed, in English
-- and Dutch.

-- Dossiq seeds its cases on admin. Inês has five open cases, as boards
-- DqCases (tab Open 5, "5 open zaken") and Sidebar (My cases 5) draw them:
-- the example set already gives her Stadt Freiburg's onboarding and the cases
-- of the movie, so she is topped up to five with the open seed cases first by
-- deadline. Every other seed case goes round Lukas, Aoife and Matteo, so each
-- case handler has cases of their own in My work. Open means what Dossiq's My
-- cases count asks for (isFinalStatus, isDraft, isTemplate and
-- statusHiddenInLists all false), for the columns the table has.
DO $$
DECLARE
    cases text;
    open_expr text;
    mine int;
    quota int;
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

    SELECT coalesce(string_agg(format('coalesce(%I, false) = false', column_name), ' AND '), 'true') INTO open_expr
    FROM information_schema.columns
    WHERE table_name = cases
      AND column_name IN ('is_final_status', 'is_draft', 'is_template', 'status_hidden_in_lists')
      AND data_type = 'boolean';

    EXECUTE format('SELECT count(*) FROM %I WHERE assignee = %L AND %s', cases, 'ines', open_expr) INTO mine;
    quota := greatest(0, 5 - mine);

    EXECUTE format($sql$
        UPDATE %1$I c SET assignee = CASE WHEN n.rank < %2$s THEN 'ines'
                                          ELSE (ARRAY['lukas', 'aoife', 'matteo'])[1 + ((n.rank - %2$s) %% 3)] END
        FROM (SELECT _id, row_number() OVER (ORDER BY (%3$s) DESC, deadline NULLS LAST, _id) - 1 AS rank
              FROM %1$I WHERE assignee = 'admin') n
        WHERE c._id = n._id
    $sql$, cases, quota, open_expr);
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
