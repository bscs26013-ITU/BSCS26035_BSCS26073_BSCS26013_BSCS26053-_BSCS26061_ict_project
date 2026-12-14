<img src="brand/logo.svg" alt="Kirayadar" height="48">

# Kirayadar: Tenant Rights Assistant

Your rights as a tenant, straight from the Act. Punjab Rented Premises Act 2009.

Hello. This is a note from me to you, the students who will submit this project. I built it, I tested it, and I wrote this page so you can run it, understand it and explain it to your teacher without any trouble.

## What it is

Kirayadar (کرایہ دار, "tenant") is a chatbot for tenants. It answers only from the Punjab Rented Premises Act 2009 (Pakistan), and every answer names the section it came from. If the Act says nothing about your question, it tells you so. It does not guess.

## What it does

- <img src="docs/images/icons/cited.svg" width="20"> **Cited answers.** Each answer carries § chips. Click one and the text of that section opens.
- <img src="docs/images/icons/languages.svg" width="20"> **English, Urdu and Roman Urdu answers.** It replies in the language you type.
- <img src="docs/images/icons/interface.svg" width="20"> **Interface in three languages.** English, Urdu (right to left) and Roman Urdu.
- <img src="docs/images/icons/voice.svg" width="20"> **Voice questions.** Press the mic and speak.
- <img src="docs/images/icons/read-aloud.svg" width="20"> **Read aloud.** It can speak the answer back to you.
- <img src="docs/images/icons/followup.svg" width="20"> **Follow-up suggestions.** After each answer you get three questions you might ask next.
- <img src="docs/images/icons/history.svg" width="20"> **Chat history.** Your earlier chats stay in your browser.
- <img src="docs/images/icons/browse.svg" width="20"> **Browse the Act.** Read any of the 36 sections yourself.
- <img src="docs/images/icons/themes.svg" width="20"> **Dark and light themes.**
- <img src="docs/images/icons/refuses.svg" width="20"> **Refuses when the Act is silent.** No made-up law.
- <img src="docs/images/icons/rate-limit.svg" width="20"> **Rate limiting.** Protects the free key from being used up.

### Screenshots

Light and dark:

<img src="docs/images/desktop-light.png" alt="Landing page, light theme" width="49%"> <img src="docs/images/desktop-dark.png" alt="Landing page, dark theme" width="49%">

An answer with its § chips and Sources row:

<img src="docs/images/answer.png" alt="An answer with section chips" width="760">

Click a chip and the Act's own text opens:

<img src="docs/images/source-sheet.png" alt="Source sheet showing section 12" width="760">

Urdu interface, right to left, and the phone view:

<img src="docs/images/urdu.png" alt="Urdu interface" width="560"> <img src="docs/images/phone.png" alt="Phone view" width="200">

## Read this first: the guide PDF

Start with [docs/project-document.pdf](docs/project-document.pdf). It explains the whole project in order. You can read it yourself, or show it to your teacher as a presentation or a handout.

## How I made it

The idea is called RAG (retrieval-augmented generation). In plain words: first find the right pages, then let the AI answer from those pages only.

1. **Prepare the Act.** I split the Act into its 36 sections.
2. **Turn each section into numbers.** Each section goes through a Gemini embedding model and becomes an embedding: a list of 768 numbers that captures its meaning. All of them are saved in `data/index.json`, so this is done once.
3. **Reword the question.** When you ask something like "can my landlord cut my light?", it is first rewritten into the Act's legal words ("amenity, utility").
4. **Find the nearest sections.** The reworded question is turned into 768 numbers the same way. Cosine similarity compares them with every section, and the 4 closest sections win.
5. **Answer from those 4 only.** Gemini Flash gets just those 4 sections. It must cite them. If the answer is not there, it says it could not find it.

**Stack:** Python and FastAPI on the server. Gemini embeddings and Gemini Flash for the AI. Plain HTML, CSS and JavaScript for the page, with no framework. Server-Sent Events stream the answer word by word. Vercel for hosting.

**Rate limiting.** The Gemini key is free and has a small quota. So each person (by IP) gets 8 questions a minute and 60 a day, and 5 voice notes a minute. The counts live in memory on each server instance. If Gemini itself says "too many requests" (429), the app waits and tries once more.

## How to run it

You need Python 3.11 or newer and Chrome or Edge (voice input needs one of them).

**1. Get the free key.** Go to [aistudio.google.com](https://aistudio.google.com), sign in, click **Get API key**, and create one.

**2. Start the app.**

- **Windows:** double-click `run.bat`.
- **Mac / Linux:** open a terminal in this folder and run `sh run.sh`.

The first run installs the packages and creates a file called `.env`. Open `.env`, paste your key after `GEMINI_API_KEY=`, save, and run the script again. The app opens at [http://127.0.0.1:8000](http://127.0.0.1:8000). Never share `.env` or your key.

**3. Test it.**

- Windows: `.venv\Scripts\python test_rag.py`
- Mac / Linux: `.venv/bin/python test_rag.py`

## Deploy to Vercel

1. Push this folder to GitHub.
2. Import the repo in Vercel.
3. Add `GEMINI_API_KEY` (and optionally `CHAT_MODEL`) under Environment Variables.
4. Deploy.

Voice notes over 4 MB are rejected there, because Vercel limits request size.

## Let VS Code Copilot set it up for you

If you would like help doing all of this step by step, open this folder in VS Code, open Copilot Chat, switch it to **Agent** mode, and paste the prompt below.

```text
You are helping a student set up the Kirayadar project in this folder. Talk in plain, simple words, as to a beginner. Give ONE step at a time and wait for the student to reply before the next step.

1. Check that Python 3.11 or newer is installed (python --version). If not, help me install it.
2. Create the virtual environment (.venv) and install requirements.txt.
3. Help me get a free Google AI Studio key: tell me to open aistudio.google.com, sign in, click "Get API key" and create one. Then tell me to copy .env.example to .env and paste the key after GEMINI_API_KEY= MYSELF. Never ask me to type the key in this chat, never print it, never commit it.
4. Run the app and tell me to open http://127.0.0.1:8000. Check that it loads.
5. Run python test_rag.py (use the .venv Python) and explain the result in simple words.
6. Then ASK me: "Do you want to push this project to your own personal GitHub repo?" Only continue if I say yes.
   If yes:
   - Ask what name and email I want on my git commits. Set them for this repo only (git config without --global).
   - Check that .gitignore keeps .env out, and that git status shows no .env.
   - Create the repo (use the gh CLI if it is installed, otherwise guide me on github.com), push the code, and give me the link.
   - Then offer to help me deploy on Vercel: import the repo on vercel.com, add GEMINI_API_KEY under Environment Variables, and deploy.
```

## Folder map

| Item | What it is |
|---|---|
| `app.py` | Web server and API |
| `rag.py` | Reads the Act, finds the right sections, calls Gemini |
| `test_rag.py` | Checks the answers and the search |
| `web/` | The chat page (`index.html`, `style.css`, `app.js`) |
| `data/act.pdf` | The Act |
| `data/index.json` | Ready-made search index of the 36 sections |
| `docs/project-document.pdf` | The guide PDF (read it first) |
| `docs/images/` | Screenshots and the feature icons used in this page |
| `docs/` | Other project documents |
| `brand/` | Logo, favicon, social card, brand sheet and image prompts |
| `vercel.json` | Settings for Vercel (Vercel runs `app.py` directly) |
| `run.bat`, `run.sh` | Start scripts for Windows and Mac / Linux |
| `.env.example` | Settings template. Your key goes in `.env`, which you never share |

## Troubleshooting

| Problem | Fix |
|---|---|
| The app says the key is invalid | Check `GEMINI_API_KEY` in `.env`. Remove any spaces or quotes, save, and start the app again. |
| Error 429 or "rate limit" | The free quota is used up for now. Wait a minute and ask again. |
| "Model not found" | Set `CHAT_MODEL` in `.env` to a Flash model your key offers (I use `gemini-3.5-flash-lite`; `gemini-flash-latest` was not available on my key), then start the app again. |
| "You've asked a lot in a short time" | The app allows 8 questions a minute and 60 a day per person, and 5 voice notes a minute. Wait the number of seconds shown. |
| Microphone blocked | Click the lock icon in the address bar, allow the microphone, and reload. Use Chrome or Edge. |
| Port 8000 is in use | Close the other program on port 8000, or close an old copy of the app, then start it again. |
