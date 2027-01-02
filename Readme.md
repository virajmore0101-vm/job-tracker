=# Job Application Tracker

A simple web app to keep track of the jobs you've applied to. Record the company, role, date, status, and notes for each application, all in one place.

## Live demo

https://virajmore0101-vm.github.io/job-tracker/

## Features
- Add a job application with company, role, application date, status, and notes
- See all your applications in a list
- Update an application's status (Applied, Interviewing, Offer, Rejected) with a dropdown
- Delete applications you no longer need
- Data is saved in the browser, so it stays after a refresh or closing the tab
- Search applications by company or role
- Filter applications by status
- Works on phones and desktops
- Summary counts (total, interviewing, offers, rejected) that update live
- "Are you sure?" confirmation before deleting
- Readable dates, like 5 June 2006
- Edit an existing application
- Dark mode that remembers your choice
- Newest applications appear first
- Dashboard with a status chart and a monthly chart
- Kanban board with drag and drop
- Export and import your data
- Live demo on GitHub Pages
- Follow-up dates with due reminders
- Tags on applications, with a tag filter
- Sorting by date, company, status or follow-up date
- Form validation with clear messages and confirmation toasts
- Keyboard shortcuts and a keyboard-friendly Kanban board
- Accessible labels, skip link and reduced-motion support
- Added an index on application_tags.tag_id to improve tag lookup performance.

## Built with
- HTML
- JavaScript
-CSS
- localStorage (browser storage)
- Git and GitHub

## How to use
1. Download or clone this repository
2. Open `index.html` in your browser
3. Fill in the form and click **Add application**

No installation needed.

## How it works
- When you click **Add application**, JavaScript reads the form fields and bundles them into an object
- Each object is added to an array that holds all your applications
- The array is converted to text with `JSON.stringify` and saved in `localStorage`
- When the page opens, the saved text is read back, converted to an array with `JSON.parse`, and each application is shown on the page
- Changing a status or deleting an application updates the array and saves it again

## Project structure
- `index.html`: the page layout and the form
- `script.js`: the main app logic (form, list, filters, saving, export and import)
- `charts.js`: the status and monthly charts
- `board.js`: the Kanban board
- `style.css`: all the styling, including dark mode and the phone layout

## What I learned
- How HTML forms work, and the difference between writing code and using it in the browser
- Using JavaScript to read form inputs, respond to clicks and changes, and add elements to the page
- Storing data with objects, arrays, and localStorage, and why `JSON.stringify` and `JSON.parse` are needed
- Debugging real errors, like hidden spaces in a file name and case-sensitive names in JavaScript
- Using Git to save my progress step by step and publish it on GitHub
- Tags need their own table to store data in a arrangeed way and keep the data together
- `.trim()` removes spaces from the start and end of text, so a name made only of spaces counts as empty
- `charts.js` and `board.js` load before `script.js` because `script.js` calls their functions when it starts
- Keyboard focus is lost when the Board redraws, so `pendingFocus` remembers which card moved and focuses it again

## Coming next
- Backend with a database
- Kanban board with drag and drop
- Export and import
- Live version on GitHub Pages
- Database design drafted in `schema.sql`
<<<<<<< HEAD
- Node.js and SQLite backend running locally
- Frontend supports both SQLite API and localStorage modes
- GitHub Pages uses localStorage; local development uses SQLite
=======
- Backend API with SQLite is built and runs locally; connecting the live page to it is next
- GitHub Pages continues using localStorage; hosted backend integration is planned
>>>>>>> main

## Author
Viraj More · [GitHub](https://github.com/virajmore0101-vm)

## Progress
**Day 7**: add, list, update status, delete, and saving in the browser all working

![Day 7](Screenshots/day-07.png)

### Day 13
Edit, dark mode, newest-first sorting and summary counts working.

![Day 13](Screenshots/day-13.png)

### Day 16
Kanban board, charts, export and import, and a live demo.

![Day 16](Screenshots/day-16.png)

### Day 18
Validation, keyboard shortcuts, accessibility and cleaner code structure.

![Day 18](Screenshots/day-18.png)

### Day 27 — Project progress
- Node.js and SQLite backend running locally.
- Frontend supports both SQLite API and localStorage modes.
- GitHub Pages uses localStorage; local development uses SQLite.
- Reviewed the live GitHub Pages deployment.
- Documented the local SQLite backend architecture.

### 1 January 2027 — Pull request
- Opened pull request #1 for the dual-mode frontend integration.
- Reviewing the changes before merging into main.