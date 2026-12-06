# Ethical Dilemmas

A dark, minimal single-page app for working through hard choices. Dilemmas can branch: each decision moves the ethical scales, advances the story, and records the ACM Code of Ethics principles it crosses.

Dilemmas are stored on the server as JSON files. The browser never treats `localStorage` as the source of truth, and there is no LLM integration.

## Quick start

All launchers require [Node.js](https://nodejs.org) 18 or newer. Install it, then use the launcher for your platform:

- **Windows:** double-click `start.bat`.
- **macOS:** double-click `start.command`. If macOS blocks it the first time, right-click it and choose **Open** to bypass Gatekeeper.
- **Linux:** run `./start.sh`, or make it executable once with `chmod +x start.sh` and then run or double-click it.

Each launcher installs dependencies if `node_modules` is missing, opens <http://localhost:3000>, and starts the server in the foreground. Close the terminal window or press Ctrl+C to stop the server.

## Stack

- **Frontend:** vanilla HTML, CSS, and JavaScript (no build step)
- **Narration:** native `window.speechSynthesis` (no external TTS API)
- **Routing:** History API with server-side SPA fallback
- **Backend:** Node.js + Express
- **Persistence:** one JSON file per dilemma in `data/`

## Requirements

- Node.js 18 or newer
- npm

## Run locally

```bash
npm install
npm start
```

Open <http://localhost:3000>.

For automatic server restarts while editing:

```bash
npm run dev
```

To use another port or data directory:

```powershell
$env:PORT=4000
$env:DATA_DIR="C:\path\to\data"
npm start
```

## Using the app

- The library grid shows every saved dilemma, plus a green **+** card.
- Click **Import a dilemma** and choose a `.json` file. Both branching and legacy linear files are accepted.
- The file is parsed and validated in the browser, then validated again and saved by the API.
- New dilemmas appear in the grid immediately and survive page reloads and server restarts.
- Right-click a dilemma card to open its **Edit** / **Delete** menu. The same menu can be opened from the keyboard with **Shift+F10** or the context-menu key.
- **Edit** opens the full dilemma JSON in a modal. Save validates the JSON and updates the card title in the grid. The dilemma ID cannot be changed.
- **Delete** asks for confirmation before removing the file from the server.
- Click a dilemma card to begin at its `startNodeId`. The backstory is shown once at the top.
- Each scenario offers choices. A choice moves the scales, adds a decision to the log, and advances to the next node.
- The breadcrumb above the story shows the path taken. Click any earlier step, or **Undo last step**, to rewind the scales, log, and current node together.
- **Restart dilemma** returns to the start node with initial scales and an empty log.
- Before the first choice, a hint box lists every ACM principle that any choice in the dilemma could violate. It disappears once you make your first choice.
- The detail view narrates the scenario and choices using the browser's built-in speech synthesis. Use the **Audio** controls in the header to play or replay, pause and resume, or stop. Narration stops when you undo, restart, leave the dilemma, or open the editor.
- An ending shows the ending text, an ethical takeaway, final scales, and the ACM principles crossed on that path grouped by frequency.
- **Progress is intentionally kept in memory only.** Reloading the page resets the current path, scales, and log.
- Each dilemma has its own URL: `/dilemma/<id>`. Direct links and reloads work, and **Copy Link** puts the full URL on your clipboard.

If an imported `id` already exists, the server appends a numeric suffix (for example, `the-silent-breach-2`) instead of overwriting the existing file. The UI tells you when this happens.

Dilemma titles must be unique, compared case-insensitively after trimming whitespace. Creating or updating a dilemma with a title that belongs to another file returns a `Duplicate title` error. Existing files are not renamed automatically; edit one of the duplicates and give it a unique title to resolve a legacy collision.

## Hints, narration, and links

These features use only native browser APIs; there are no external services.

- **ACM pre-choice hints:** when a dilemma opens, the app scans every scenario node and choice, collects the unique ACM IDs in `violations`, and shows a hint box above the scenario text. The hints live in `public/acm.js` as `ACM_HINTS` so they stay in sync with the canonical principle list. The box is shown only before the first choice on the current path.
- **Text-to-speech:** `window.speechSynthesis` reads the scenario text, then each choice as "Choice A: …", "Choice B: …". Long passages are split into sentence-sized utterances for more reliable playback. The header audio panel provides play/replay, pause/resume, and stop. Playback depends on the English voices installed in the browser or operating system. If the browser does not support speech synthesis, the controls are disabled.
- **Deep links:** opening a dilemma pushes `/dilemma/<id>` with `history.pushState`. Loading or reloading that URL fetches the dilemma from the API and opens it directly. The browser back button returns to the library. **Copy Link** copies the current absolute URL.

The Express server serves `public/index.html` for any GET request beginning with `/dilemma/`, so direct links and reloads reach the single-page app instead of a 404.

## Branching file format

A branching dilemma has `id`, `title`, optional `backstory`, `scales`, `startNodeId`, and a `nodes` map.

```json
{
  "id": "unique-slug",
  "title": "Dilemma Title",
  "backstory": "Optional context shown once at the top.",
  "scales": [
    { "id": "scale-a", "label": "Label A", "min": 0, "max": 100, "initial": 50 },
    { "id": "scale-b", "label": "Label B", "min": 0, "max": 100, "initial": 50 }
  ],
  "startNodeId": "start",
  "nodes": {
    "start": {
      "type": "scenario",
      "text": "The situation the reader must reason about.",
      "choices": [
        {
          "id": "choice-1",
          "text": "First option.",
          "effects": { "scale-a": 10, "scale-b": -5 },
          "violations": ["1.2"],
          "next": "middle"
        },
        {
          "id": "choice-2",
          "text": "Second option.",
          "effects": { "scale-a": -10 },
          "violations": ["1.7", "2.3"],
          "next": "ending-b"
        }
      ]
    },
    "middle": {
      "type": "scenario",
      "text": "A follow-up situation.",
      "choices": [
        {
          "id": "choice-3",
          "text": "Third option.",
          "effects": { "scale-b": 15 },
          "violations": [],
          "next": "ending-a"
        }
      ]
    },
    "ending-a": {
      "type": "ending",
      "title": "Short ending title",
      "text": "What happened as a result of this path.",
      "summary": "The ethical takeaway from this outcome."
    },
    "ending-b": {
      "type": "ending",
      "title": "Another ending",
      "text": "A different outcome.",
      "summary": "A different takeaway."
    }
  }
}
```

### Node rules

- `nodes` must be a non-empty object keyed by node ID.
- `startNodeId` must reference a key in `nodes`.
- A `scenario` node needs `text` and a non-empty `choices` array.
- An `ending` node needs `title`, `text`, and `summary`, and must not have `choices` or `next`.
- Every choice needs a unique `id` within its scenario, non-empty `text`, an `effects` object, a `violations` array, and a `next` that references an existing node.

### Scale and choice rules

- `scales` must be a non-empty array with unique IDs.
- Each scale needs a non-empty `label`, numeric `min` and `max`, and an `initial` value between them.
- `effects` keys must match scale IDs, and values must be numbers. Effects are added to the current scale value and clamped to the scale's range.
- `violations` must contain valid ACM principle IDs from the canonical list below. Unknown IDs are rejected so the log can always show an official description.
- Uploaded files are limited to 1 MB.

## Legacy linear files

Linear files with top-level `choices` and `scenario` are still accepted. When one is uploaded, the server normalizes it before saving:

- top-level `scenario` and `choices` become a single scenario node with id `start`;
- every choice points to a synthetic ending node with id `end`;
- the saved file and every `GET /api/dilemmas/:id` response use the branching shape.

You do not need to rewrite existing files. The starter dilemma is stored in the legacy linear format and is normalized automatically when read.

```json
{
  "id": "legacy-example",
  "title": "Legacy Dilemma",
  "backstory": "Optional.",
  "scenario": "The situation.",
  "scales": [{ "id": "scale-a", "label": "Label A", "min": 0, "max": 100, "initial": 50 }],
  "choices": [
    {
      "id": "choice-1",
      "text": "First option.",
      "effects": { "scale-a": 10 },
      "violations": ["1.2"]
    }
  ]
}
```

## ACM principle IDs

The UI uses these canonical ACM Code of Ethics short descriptions:

| ID | Principle |
| --- | --- |
| 1.1 | Contribute to society and to human well-being |
| 1.2 | Avoid harm |
| 1.3 | Be honest and trustworthy |
| 1.4 | Be fair and take action not to discriminate |
| 1.5 | Respect the work required to produce new ideas, inventions, creative works, and computing artifacts |
| 1.6 | Respect privacy |
| 1.7 | Honor confidentiality |
| 2.1 | Strive to achieve high quality in both the processes and products of professional work |
| 2.2 | Maintain high standards of professional competence, conduct, and ethical practice |
| 2.3 | Know and respect existing rules pertaining to professional work |
| 2.4 | Accept and provide appropriate professional review |
| 2.5 | Give comprehensive and thorough evaluations of computer systems and their impacts, including analysis of possible risks |
| 2.6 | Perform work only in areas of competence |
| 2.7 | Foster public awareness and understanding of computing, related technologies, and their consequences |
| 2.8 | Access computing and communication resources only when authorized or when compelled by the public good |
| 2.9 | Design and implement systems that are robustly and usably secure |
| 3.1 | Ensure that the public good is the central concern during all professional computing work |
| 3.2 | Articulate, encourage acceptance of, and evaluate fulfillment of social responsibilities by members of the organization or group |
| 3.3 | Manage personnel and resources to enhance the quality of working life |
| 3.4 | Articulate, apply, and support policies and processes that reflect the principles of the Code |
| 3.5 | Create opportunities for members of the organization or group to grow as professionals |
| 3.6 | Use care when modifying or retiring systems |
| 3.7 | Recognize and take special care of systems that become integrated into the infrastructure of society |
| 4.1 | Uphold, promote, and respect the principles of the Code |
| 4.2 | Treat violations of the Code as inconsistent with membership in the ACM |

## API

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/dilemmas` | List saved dilemmas as `{ id, title }` summaries |
| `GET` | `/api/dilemmas/:id` | Return one full branching dilemma |
| `POST` | `/api/dilemmas` | Validate and persist a branching or legacy linear dilemma |
| `PUT` | `/api/dilemmas/:id` | Validate and replace an existing dilemma in place |
| `DELETE` | `/api/dilemmas/:id` | Delete an existing dilemma file |

`POST /api/dilemmas` accepts branching JSON (`nodes` + `startNodeId`) or legacy linear JSON (`choices`). Linear input is normalized to branching before it is saved. Responses are `201` with `{ dilemma, requestedId, idChanged }`; validation failures return `400` with `{ error, details }`.

`PUT /api/dilemmas/:id` accepts the same branching or legacy linear body shapes, but the body `id` must match the URL. It updates the existing file in place, keeps the same ID, and never appends a suffix. A successful update returns `200` with `{ dilemma }`.

`DELETE /api/dilemmas/:id` removes the stored file and returns `{ success: true }`.

Both `POST` and `PUT` enforce title uniqueness. A duplicate returns:

```json
{
  "error": "Duplicate title",
  "details": "A dilemma with this title already exists."
}
```

`GET /api/dilemmas/:id` always returns a branching dilemma, including for files stored in the legacy linear format.

The server also serves the SPA shell for `GET /dilemma/<id>` URLs so deep links and reloads work.

## Project structure

```
.
├─ data/
│  └─ the-silent-breach.json
├─ public/
│  ├─ acm.js          # shared ACM descriptions and pre-choice hints
│  ├─ app.js          # SPA routing, branching state, hints, narration, import/edit/delete
│  ├─ favicon.svg
│  ├─ index.html
│  └─ styles.css
├─ .gitignore
├─ package.json
├─ package-lock.json
├─ README.md
├─ start.bat          # Windows double-click launcher
├─ start.command      # macOS double-click launcher
├─ start.sh           # Linux launcher
└─ server.js          # Express API, validation, persistence, static file server
```
