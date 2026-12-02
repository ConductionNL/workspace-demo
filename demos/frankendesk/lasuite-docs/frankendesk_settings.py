# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# La Suite Docs settings for a demo on plain http. Production assumes TLS in
# front: it redirects to https and only sends secure cookies.
from impress.settings import *  # noqa: F401,F403
from impress.settings import Production


class Laptop(Production):
    """Production settings without the https requirements or a task worker."""

    SECURE_PROXY_SSL_HEADER = None
    SECURE_SSL_REDIRECT = False
    SECURE_HSTS_SECONDS = 0
    SECURE_HSTS_PRELOAD = False
    SECURE_HSTS_INCLUDE_SUBDOMAINS = False
    CSRF_COOKIE_SECURE = False
    SESSION_COOKIE_SECURE = False
    CONVERSION_API_SECURE = False
    # No Celery worker runs in the demo, so tasks run inside the request.
    CELERY_TASK_ALWAYS_EAGER = True
