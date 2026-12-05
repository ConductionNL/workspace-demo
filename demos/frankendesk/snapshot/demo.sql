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

-- Board Sidebar draws Werkvoorraad team 23: the open cases of Inês's team,
-- whoever handles them (the example set's menu overlay counts assignedGroup
-- @myTeam with the open filter above). Her team is the digital policy unit
-- (group digital-policy); the example set gives it its own cases, Dossiq's
-- seed cases have no team. So open seed cases without a team join the unit,
-- first by deadline, until it has 23 open cases. Who handles a case does not
-- change.
DO $$
DECLARE
    cases text;
    open_expr text;
    team_open int;
    needed int;
BEGIN
    SELECT format('oc_openregister_table_%s_%s', o.register, o.schema) INTO cases
    FROM (
        SELECT (regexp_match(tablename, '^oc_openregister_table_(\d+)_(\d+)$'))[1] AS register,
               (regexp_match(tablename, '^oc_openregister_table_(\d+)_(\d+)$'))[2] AS schema
        FROM pg_tables
    ) o
    JOIN oc_openregister_schemas s ON s.id::text = o.schema
    WHERE s.slug = 'case' AND s.application = 'dossiq';

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = cases AND column_name = 'assigned_group') THEN
        RAISE EXCEPTION 'Dossiq case table % has no assigned_group column', cases;
    END IF;

    SELECT coalesce(string_agg(format('coalesce(%I, false) = false', column_name), ' AND '), 'true') INTO open_expr
    FROM information_schema.columns
    WHERE table_name = cases
      AND column_name IN ('is_final_status', 'is_draft', 'is_template', 'status_hidden_in_lists')
      AND data_type = 'boolean';

    EXECUTE format('SELECT count(*) FROM %I WHERE assigned_group = %L AND %s', cases, 'digital-policy', open_expr)
        INTO team_open;
    needed := greatest(0, 23 - team_open);

    EXECUTE format($sql$
        UPDATE %1$I c SET assigned_group = 'digital-policy'
        FROM (SELECT _id, row_number() OVER (ORDER BY deadline NULLS LAST, _id) AS rank
              FROM %1$I WHERE coalesce(assigned_group, '') = '' AND %3$s) n
        WHERE c._id = n._id AND n.rank <= %2$s
    $sql$, cases, needed, open_expr);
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

-- Board Header: the bell in Inês's top bar carries 2. seed.sh makes those two
-- last; every earlier notification of hers (the example set, the Launchpad
-- seed) is cleared, as she would with "Dismiss all".
DELETE FROM oc_notifications
WHERE "user" = 'ines'
  AND notification_id NOT IN (
      SELECT notification_id FROM oc_notifications
      WHERE "user" = 'ines'
      ORDER BY notification_id DESC
      LIMIT 2
  );
