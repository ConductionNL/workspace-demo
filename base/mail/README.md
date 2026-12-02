# Mail for demos and tests

A small mail server with mailboxes already filled, for any Nextcloud with the Mail app. It is [GreenMail](https://greenmail-mail-test.github.io/greenmail/) 2.1.15, the `greenmail/standalone` image.

- IMAP on port 3143 and SMTP on port 3025, plain text, inside the Docker network.
- Any login with any password. The login is the full address. The scripts use the password `demo`; it is public.
- Mail stays inside. GreenMail stores every message it receives in its own mailboxes, whatever the address. Nothing goes out.
- Mail lives in memory. A restart empties it and loads the mailboxes again.

## The mailboxes

One folder per address, one folder per IMAP folder, one `.eml` file per mail:

```
mail/
  pieter@zuiddrecht.example/
    INBOX/
      01-woo-kerkstraat.eml
      02-dormer-window.eml
```

Two headers are special:

- `Date:` may be a GNU date expression, such as `35 minutes ago` or `yesterday 14:20`. It becomes a real date when the mail is loaded, so the mail always looks recent. A normal date stays as it is.
- `X-Demo-Read: yes` loads the mail as read. Every other mail is unread.

The demos' own mailboxes are in `demos/<demo>/mail/`, as examples.

## With Docker Compose

Include the fragment in your project and point `MAILBOXES` at your folder, with an absolute path:

```yaml
include:
  - path: path/to/base/mail/compose.yaml
```

```bash
MAILBOXES=$PWD/mail docker compose up -d
```

The service is called `mail`. GreenMail loads the folder at every start and reports healthy when it is done.

## Mail accounts in Nextcloud

```bash
base/mail/seed-mailboxes.sh <nextcloud-container> <eml-dir> [mail-host]
```

For each address in the folder, the script finds the Nextcloud user with that email address, creates a Mail account for them on GreenMail and syncs it. Mail and the "Unread mail" widget then show the mail at once. `mail-host` is GreenMail's name as Nextcloud sees it, `mail` by default.

When the mailbox is still empty, for example with a GreenMail that was not started from this fragment, the script first loads the mail over IMAP. Run it again after GreenMail restarts.

It needs Docker on the host and `curl` in the Nextcloud container, which the official Nextcloud image has.

## In the workspace demos

The demos start GreenMail with their own mailboxes and create the Mail accounts on the first start of the Nextcloud container, for every user with an email address. See [HOW-IT-WORKS.md](../../docs/HOW-IT-WORKS.md#mail).
