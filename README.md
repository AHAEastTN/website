# ahaeasttn.org

Website of the Appalachian Homesteaders Association, a 501(c)(3) nonprofit in Rogersville, Tennessee.

## Editing content

Events, presentations and blog posts, the Local Directory, and the scrolling announcements are edited at
[app.pagescms.org](https://app.pagescms.org). Every save there updates the site in about a minute.

The content lives in the `data/` folder:

| File | Shown on |
|---|---|
| `data/events.json` | events.html, plus the next meeting in the announcement strip |
| `data/resources.json` | resource-center.html (presentations) and blog.html (blog posts) |
| `data/directory.json` | resources.html (Local Directory) |
| `data/announcements.json` | the gold scrolling strip on every page |

`.pages.yml` sets up the editing forms. Everything else is plain HTML, CSS and JavaScript with no build step.

## Not in this repository

- Trading Post backend: Google Sheet + Apps Script
- Community Calendar: Google Calendar
- Contact form: Formspree
