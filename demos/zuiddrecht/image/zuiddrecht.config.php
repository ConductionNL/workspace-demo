<?php
// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Collabora runs next to Nextcloud on the demo's private compose network, so
// Nextcloud must be allowed to call a server on a local address.
$CONFIG = [
	'allow_local_remote_servers' => true,
];
