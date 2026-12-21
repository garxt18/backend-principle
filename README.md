# Backend Playground

[![CI](https://github.com/garxt18/backend-principle/actions/workflows/ci.yml/badge.svg)](https://github.com/garxt18/backend-principle/actions/workflows/ci.yml)

Import a project and see how it works: from the first request to the last table, in plain words.
Free, multi-user, and built with the stack it explains: Java 21, Spring Boot 4, PostgreSQL, React and TypeScript.

## One page

Everything starts on the home page. You only leave it to open a project or a dry run.

| Part | What you do there |
|---|---|
| **Import** | The first screen. Paste a GitHub link, or drop a `.zip` anywhere on the page. |
| **Your projects** | Open one to see what each file does and how the parts connect. Three samples are there to try it out. |
| **Dry Run** | Pick a question of Striver's A2Z sheet by number, name or concept and watch it solved step by step, also with your own example. |
| **LeetCode activity** | Connect your public LeetCode name: a year of submissions as green dots, read again every two minutes. |
| **To do** | One short list for today. What stays open is still there tomorrow. |
| **Get in touch** | Who made the site, and a contact form. The admin fills in their details right there and reads the messages at `/admin`. |

The dock at the bottom leads to every part. **Ctrl K** (or **Cmd K**) opens one box that finds projects, files and
questions, adds a to-do and changes settings. There are two themes: completely black and completely white.

## What the playground shows you

Import a Spring Boot, Java, Next.js, React, Node/Express or plain HTML project. The GitHub repository must be public; for
a private one, use a zip.

- **Overview**: the stack, hosting and services, environment variable names, and Git safety checks.
- **Backend, Database, AI, Frontend**: every endpoint and which page calls it, tables and their relations, where AI is used, and what each file is for.
- **Architecture**: the layers in plain words ("the front desk", "the brain", "the storeroom") and which technology does each job. Follow one request to the database and back, look up every technology, or paste an error message to see which file to open first. Save the picture as PNG or SVG.
- **Search**: find a word in every file of the project.
- **Study view**: edit a file in your browser, read what each block does, and see what your change would break in other files.
- **Retype**: rebuild the project line by line, in the order an experienced engineer would write it. Download your progress, continue in your IDE, and sync it back.
- **Compare**: put two versions of a project next to each other and see what changed.
- **Share**: give someone a read-only link, and take it back whenever you like.

Three samples are included: a small task manager API, a Next.js task board, and this app itself.

The analysis reads the text of your files and never runs them. It is good at pointing you to the right place, but it can
miss unusual code styles.

## Quick start

You need [Docker](https://www.docker.com/products/docker-desktop/).

```bash
git clone https://github.com/garxt18/backend-principle.git
cd backend-principle
cp .env.example .env
docker compose up --build
```

Open http://localhost:8080 and sign up. The first build takes a few minutes.

New to Docker, or want to run it from IntelliJ? Follow **[docs/SETUP.md](docs/SETUP.md)**.

## Settings

Everything is set with environment variables. [.env.example](.env.example) lists them all; these matter most:

| Variable | When you need it |
|---|---|
| `APP_JWT_SECRET` | On a server. Signs the login tokens. If it is empty, a random one is made at each start and everyone is logged out. |
| `APP_ADMIN_EMAIL`, `APP_ADMIN_PASSWORD` | To get an admin account. See below. |
| `APP_PUBLIC_URL` | On a server, for password reset links and Google or GitHub sign-in. Render fills it in for you. |
| `DB_PASSWORD` | On a server. Choose your own. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional: "Continue with Google". |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Optional: "Continue with GitHub". |
| `SPRING_MAIL_HOST` and related | Optional: send password reset emails and forward contact messages. Without it, the reset link is written to the app log and messages wait at `/admin`. |
| `ANTHROPIC_API_KEY` or `GEMINI_API_KEY` | Optional: AI explanations, with a daily limit per user. |
| `LAB_MAX_GITHUB_BYTES`, `LAB_MAX_UPLOAD` | Optional: the largest download from GitHub (1 GB) and the largest zip (`100MB`). |

**Becoming admin.** Set `APP_ADMIN_EMAIL` and `APP_ADMIN_PASSWORD` (12 to 72 characters) before starting the app, then log
in with them. If Google or GitHub sign-in is configured, signing in with the account of that email also works. Nobody can claim the admin
email through the normal sign-up form.

## Put it online

**[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** has step-by-step guides for Render with a free Neon database, a free Oracle
Cloud server, and your own server with automatic HTTPS.

## How it is built

```mermaid
flowchart LR
  Browser["React app"] -->|JSON over HTTPS| Filters["Rate limit and login check"]
  Filters --> Controllers --> Services --> Repositories --> DB[(PostgreSQL)]
  Services --> Analyser["Project analyser"]
  Services -.->|optional| AI["Claude or Gemini"]
```

Maven builds the React app into the same jar, so there is one thing to run and deploy.

| Folder | What is in it |
|---|---|
| `src/main/java/.../auth` | Sign-up, login, Google and GitHub sign-in, password reset, security rules |
| `src/main/java/.../user`, `admin` | Profiles, pictures and user management |
| `src/main/java/.../planner`, `activity` | The to-do list, and which parts of the site people use |
| `src/main/java/.../leetcode` | Reads the public part of a LeetCode profile |
| `src/main/java/.../contact` | Details of the owner, the contact form and its messages |
| `src/main/java/.../lab` | GitHub and zip import, sharing, search, comparing, stack detection, build order, line explanations, progress sync |
| `src/main/java/.../lab/insight` | Endpoints, database, request flows and architecture of an uploaded project |
| `src/main/java/.../common` | Error handling, rate limiting, shared security and configuration |
| `src/main/resources/db/migration` | Database schema, one file per change (Flyway) |
| `frontend/src/pages`, `components`, `lib` | Pages, shared UI, and API and login code |
| `frontend/src/dryrun` | The question list (`sheet.json`), one small program per question (`runs`), and the drawings |

**[docs/CODEBASE_TOUR.md](docs/CODEBASE_TOUR.md)** shows where each backend topic appears in the code.

## Security and privacy

- Uploaded projects are private to the person who uploaded them. Other users get "not found", unless the owner shares a link.
- The admin sees which sections people open, never what they write. Visits are deleted after 90 days, and everyone can see their own list in Settings.
- Secret values in `.env` files are removed during upload; only the variable names are stored.
- Uploads are unpacked with limits and are never executed.
- Passwords are hashed with BCrypt. Login uses short-lived tokens plus a refresh cookie that JavaScript cannot read.
- Login, sign-up and password reset are rate limited per address.
- Contact messages are stored for the admin only, five an hour from one address. With a mail server they are also emailed to the owner.
- For LeetCode only a public profile name is stored. The numbers come from leetcode.com, without a login.
- AI explanations are off unless you add a key. When someone uses them, the file they ask about is sent to that provider.

## Development

```bash
docker compose up -d db                        # database only
./mvnw spring-boot:run                         # app on :8080 (builds the UI on the first run)
./mvnw spring-boot:run -Dskip.frontend=true    # faster when you only changed Java
cd frontend && npm install && npm run dev      # UI with live reload on :5173
./mvnw verify                                  # all tests (needs Docker)
cd frontend && npm run check:dry-run           # plays every Dry Run question and compares the answers
```

On Windows PowerShell, use `.\mvnw.cmd` instead of `./mvnw`.

If the app cannot log in to the database, check whether your computer already has a `DB_PASSWORD` or `DB_URL` environment
variable from another project. The app would use that one.

## Study guide

**[docs/LEARNING_PATH.md](docs/LEARNING_PATH.md)** has the topics in learning order, with playlists and resources in
Hindi and English.
