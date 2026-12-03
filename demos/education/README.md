# Zuiddrecht College

The workplace and pupils' portal of Zuiddrecht College, a secondary school that does not exist. Staff, pupils, a parent, classes, courses, the timetable and assignments are filled in, in the school's house style.

```bash
./demo up education
```

Open <http://localhost:8760> and log in with password `Zuiddrecht-demo-2026!`, for example as:

| User | Who | Starts on |
|---|---|---|
| `vo-docent-01` | Pieter Jansen, teacher and mentor | his teacher's start page and timetable |
| `vo-administratie-01` | Hatice Kamilleveld, administration | pupils, enrolments, the waiting list and leave requests |
| `vo-leerling-121` | Fenna de Jong, pupil | her start page, homework and timetable |

Mijn Zuiddrecht, the portal for pupils and parents, is at <http://localhost:8760/index.php/apps/portaliq/site?portal=vaartveld>. Keycloak runs on <http://localhost:8762>.

## What is in it

- **learniq**: staff, pupils, classes, courses, timetable, assignments and grades.
- **PortalIQ**: Mijn Zuiddrecht, the pupils' and parents' portal.
- **launchpad**: start pages for teacher, mentor, pupil and administration, in Dutch and English.
- **thematiq** with the `vaartveld` token set: Zuiddrecht College's house style.
- **Calendar** with each person's timetable as a subscription ("Lesrooster"), and **Mail** with a mailbox per person on the demo's mail server.

All names and data are made up.
