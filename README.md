# NexGrade

🚀 GPA tools for VIT students. Everything runs in the browser: no account, no server, and your grades are never uploaded.

**Live site:** https://nexgrade.netlify.app/

## Features

- 🎓 GPA (SGPA) Calculator (VIT 10-point scale, including F and N as zero)
- 📊 CGPA Calculator with credit weighting
- 🎯 GPA Target Planner
- 💾 Entries are remembered in your browser, with undo when you delete or clear them
- 🌗 Dark and light themes
- 📱 Installs on your phone like an app, and works offline

## Planned

- Attendance Tracker

## Tech Stack

- HTML5, CSS3, JavaScript (no build step)
- Bootstrap Icons
- Three.js (background, larger screens only)

## Development

Serve the folder with any static server, for example:

```
python -m http.server 8000
```

The calculations are in `js/calc.js`. Run their tests with Node 18 or newer:

```
node --test
```

`manifest.webmanifest` and `sw.js` make the site installable. The service worker needs `localhost` or HTTPS. If you add a page, script or font, add it to the list at the top of `sw.js` so that it works offline too.

Grade points follow the VIT Academic Regulations 5.0 (Table 4 and section 9.10).

## License

[MIT](LICENSE)

## Author

Hari Vishva
