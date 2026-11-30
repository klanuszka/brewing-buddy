# Brewing Buddy

Build a polished, portfolio-ready, mobile-first web app called "Brewing Buddy" — a real-time voice assistant for specialty coffee and gongfu tea powered by an EXISTING public ElevenLabs Agent.

CRITICAL TECHNICAL REQUIREMENTS:

1. Bilingual UI (EN / PL toggle):
   - Add a clean `EN | PL` language toggle in the header, defaulting to **EN** (so international reviewers can test immediately) with full Polish translation when switched to **PL**.
   - Note in a subtle subtitle that the voice agent automatically responds in whichever language you speak (English or Polish).

2. ElevenLabs Voice SDK (`@elevenlabs/react`):
   - Install and use `@elevenlabs/react` (`useConversation` hook).
   - Connect directly to my EXISTING public agent using `agentId: "agent_8001m8cpm7hjey99r30skzmaf2hg". Do NOT ask for an ElevenLabs API key or create a new agent.
   - Pass `dynamicVariables: { current_label: labelText.trim() || "None" }` on `startSession`.
   - Include a prominent "Start Conversation" / "End Call" button with an animated audio-reactive status pill (Disconnected / Connecting / Listening / Agent Speaking).
   - Include a collapsible "SDK Event Log" drawer at the bottom showing live connection events, tool calls, and context updates.

3. Client Tool `start_timer`:
   - Register a client tool named `start_timer` accepting `{ seconds: number, label: string }`.
   - When triggered by the agent, immediately display and start a high-contrast countdown timer card with a progress ring/bar and a "Stop" button, returning `"Timer started on screen"`.
   - Unlock Web Audio API on the "Start Conversation" click (so sound works reliably on iOS Safari) and play a gentle chime when the timer hits 00:00.
   - When the countdown reaches 00:00, notify the active session via `sendUserMessage` (e.g. "The timer just finished for: [label]") so the agent alerts the user by voice.

4. Label Scanner via Lovable Cloud (Secure Backend) + Sample Labels for Desktop Testing:
   - Enable Lovable Cloud and create a backend Edge Function named `scan-label` that accepts a base64 JPEG image, validates payload size (max 2MB), and calls Gemini API (`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent`) using a backend secret `GEMINI_API_KEY` (never expose the key to the frontend).
   - Instruct Gemini to extract the coffee/tea name (with pinyin if Chinese), type, origin, roast/processing, flavor notes, and any brewing instructions printed on the label into 2 concise English sentences.
   - In the UI, provide:
     a) Primary button "Scan Label (Camera)" (`<input type="file" accept="image/*" capture="environment" />`) and secondary button "Upload Photo" (`accept="image/*"`). Resize/compress images client-side on an HTML canvas to max 1024px width (JPEG 0.8) before sending to `scan-label`.
     b) Two one-click demo chips labeled "Try sample label (for desktop testing)" right below the upload buttons:
        - Sample 1 ("Milan Xiang Oolong — Override Test"): fills textarea with `"Milan Xiang Fenix Oolong (Dan Cong), Guangdong, China. Honey orchid notes. Producer recommends 100°C water for 1 minute."`
        - Sample 2 ("Kenya Filter Coffee"): fills textarea with `"Washed Kenya Gakuyu-ini, light filter roast, blackcurrant and hibiscus notes. Producer recommends V60 at 96°C, 1:16 ratio."`
     c) An editable "Scanned Label Context" textarea. If a voice call is already active when a scan completes or a sample chip is clicked, immediately push the text to the agent using `sendContextualUpdate` and show a confirmation toast.

5. Recruiter-Friendly "How It Works / Architecture" Modal:
   - Add a clean "Architecture" button in the header that opens a concise modal explaining the stack behind this demo:
     - **Voice Orchestration:** ElevenAgents (`@elevenlabs/react` SDK) with multilingual switching (EN/PL)
     - **RAG Override Layer:** Personal equipment (Chemex, Moccamaster, Melitta Molino, Gaiwan) & anti-astringency taste rules overriding producer recipes
     - **Bidirectional REST API:** Webhook tools (`log_brew` POST & `get_last_brew` GET with 302 redirect handling) synced to Google Sheets
     - **Client-Side Tooling:** Real-time browser `start_timer` + multimodal Gemini Vision label scanner via Edge Function (`sendContextualUpdate`)
   - Leave a subtle placeholder link in the modal footer for my GitHub repo URL so I can update it once synced.

6. Visual Design:
   - Warm specialty-coffee aesthetic: deep espresso charcoal background (`#14110F`), warm card surfaces (`#1F1A17`), copper/amber accents (`#D4944C`), crisp cream text, large touch-friendly controls built mobile-first yet balanced in a centered card layout on desktop.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://brewing-buddy.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/78ca2922-9307-48cd-a9a8-06c7fab91572).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
