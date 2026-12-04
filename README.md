# CrisisPulse — Gemini Community Dispatch Agent

Built for **DevFest Pakistan 2026 Buildathon ("Agents of Change")** using the **Gemini API (`@google/genai`)**.

During urban monsoon floods, feeder blackouts, and extreme heatwaves across Pakistani cities, neighborhood WhatsApp groups and local hotlines flood with unstructured messages. **CrisisPulse** puts an autonomous Gemini dispatch agent at the core to turn messy text, voice notes, and street photos into verified, prioritized neighborhood relief dispatches.

## Key Capabilities
- **Local Pakistan Crisis Scenarios:** Pre-configured with real coordinates and landmarks for **Karachi Monsoon Flood** (Shahrah-e-Faisal, Nursery, Saddar, Clifton), **Lahore Grid Blackout** (Liberty Chowk, Gulberg III, Mall Road, Model Town), and **Islamabad Extreme Heatwave** (Blue Area, G-9 Markaz, F-6).
- **Autonomous Gemini Tool-Calling Agent:** Uses `gemini-4-hydrogen` with 4 live tools (`check_hazard_zone`, `find_nearest_volunteers`, `check_supply_inventory`, `commit_dispatch_plan`) and displays a live **Agent Trace**.
- **Multimodal + Voice Intake:** Supports citizen text messages, uploaded street photos (Gemini Vision), browser Voice-to-Text, and 1-click sample scenarios.
- **Persistent Backend + Interactive Map:** Server-side state persistence (`/api/state` + `/api/dispatch`), Leaflet/OpenStreetMap street map with hazard circles & route lines, and role views (**Coordinator**, **Citizen**, **Volunteer**).
- **Zero-Failure Demo Fallback:** Works with either a **Google Cloud Express Mode API key** (from project `gdp-event-6yjaek`) or a standard **Google AI Studio** key, with automatic fallback to a local Agent Simulator if offline or credits expire.

## Quick Start
1. Install dependencies:
   ```bash
   npm install
   ```
2. Add your API key (optional) in `.env.local` based on `.env.example`, or paste it directly in the **Demo Mode / Gemini Live** settings modal in the top-right navbar.
3. Run locally:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000).
