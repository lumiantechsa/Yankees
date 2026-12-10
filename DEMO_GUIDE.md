# Demo Guide — Yankees Projects Operations Portal

A script for presenting the portal in a live sales meeting. Allow about 20–25 minutes for the full story, or 10 minutes for steps 1–14 only.

## Before the meeting

1. Open the portal and click **Enter Demo** as **Office Administrator**.
2. Go to **Settings → Demo** and click **Reset all data**. You now start from a clean, known dataset: the date is 10 Dec 2026, there are about 90 enquiries, and Sarah Mitchell's enquiry has just arrived.
3. Use a desktop browser at 1280px wide or more, zoom 100%.
4. Open `https://<your-domain>/api/ai/status?check=1` in another tab. It must show `"ok": true`. If it does not, check `OPENAI_API_KEY` (and `OPENAI_MODEL`) in Railway → Variables.
5. Click **Demo Mode** in the top bar to open the guide panel (bottom right). The **hide** icon tucks it away while you share your screen; the small round button at the bottom right brings it back.

Every step in the guide has **Next / Back**. Clicking Next opens the screen for that step. If the current role cannot see that screen, the guide switches to Managing Director and tells you.

## The story (16 steps)

| # | Step | What to do and what to say |
|---|---|---|
| 1 | Business dashboard | KPIs, enquiry volume, pipeline value and the **Action centre**. Every number is calculated from the records and drills down when clicked. |
| 2 | Receive a new enquiry | In the guide, click **Simulate website enquiry** (or open the **Enquiry Inbox**). It shows the central inbox for website, email, WhatsApp, phone and referrals. |
| 3 | Run AI qualification | Open Sarah Mitchell → **Run AI Assessment**. OpenAI reviews the enquiry against the 13 criteria (a few seconds); the portal applies the configured weights. The breakdown explains each criterion, and the badge shows the model used. |
| 4 | Missing information | Budget, full address, timeline, ownership, photographs and the **load-bearing wall** question are flagged. |
| 5 | Customer response | Click **AI Draft Response → Suggest best response** for an AI-drafted information request. Edit it if you wish, choose Email or WhatsApp, and click **Send** (simulated; nothing leaves the browser). |
| 6 | Simulate the reply | Click **Simulate Customer Reply**. The fictional customer's scripted reply arrives and OpenAI extracts the details; the fields appear highlighted under *Project information*. |
| 7 | Reassess | Run the assessment again. The score rises to **Qualified** (typically in the 80s; the exact number can vary slightly between runs because the model judges each criterion). A structural assessment is still recommended. |
| 8 | Allocate the department | **Approve qualification**. The recommendation is **Residential Renovations**, supported by **Architectural Design and Assessment** (because of the wall). |
| 9 | Assign a project manager | The AI recommendation (usually Daniel van Wyk) gives its reasons and current utilisation. Approve it, or choose someone else. |
| 10 | Book the site visit | **Book Site Visit**. It shows availability, conflict detection, and a checklist with the structural item added. |
| 11 | Prevent an unnecessary visit | Open **Michael Adams** and try to book a visit. A **qualification warning** offers *Request information*, *Save as tentative* or *Override with a recorded reason*. Point out that it saves half a day of PM time. Nothing is rejected automatically. |
| 12 | Draft the quotation | Open Sarah's visit → **Complete Site Visit** → **Write up findings with AI** (turns the rough notes into findings) → **Prepare Quotation** → **AI Draft Quotation**. OpenAI selects catalogue items and quantities (about 10–20 seconds); prices come from the catalogue. Markup, discount and VAT are live, and internal margin is shown only to staff. |
| 13 | Acceptance | **Save** → **Submit for approval** → switch to Managing Director → **Approve** → **Send** → **Simulate customer acceptance**. Use **Preview** or **Print / PDF** to show the customer document. |
| 14 | Create the project | **Create project**. Customer, scope, site findings, quotation, budget and milestones carry across. Open the **Budget** and **Milestones** tabs. |
| 15 | Management reporting | **Reports and Analytics** and **Financial Overview** now include the new project. Change the date range and export to CSV. |
| 16 | AI receptionist | **AI Receptionist** → choose a caller → **Start call**. With *Simulated caller* the AI receptionist talks to an AI-played customer; with *I will play the caller* you type the caller's lines (good for letting the client try it). Details are captured at the end; **Save** creates a telephone enquiry and notifies the team. |

## Other things worth showing if there is time

- **Lead Pipeline**: drag a card between stages. Dropping on *Won* offers to create a project; dropping on *Lost* asks for a reason. Every move can be undone.
- **AI Business Assistant**: ask "Which projects are at risk?" or "How busy are the project managers?". Answers are generated by OpenAI from the current records, link to those records and say what data they used. Ask your own questions too.
- **Role switching** (profile menu): a **Team Member** sees only the dashboard, their projects, tasks and calendar. Finance figures are hidden from roles without finance access.
- **Settings → Qualification**: change the weights or thresholds and re-run an assessment to see the effect.
- **Background automation results**: open an enquiry's **Activity** tab (automatic acknowledgement, missing-information request), **Notifications** (new enquiries, assignments, visit reminders, overdue tasks, management summaries) and **Communications**. There is nothing for the client to configure; Lumina Tech manages the automations.

## Points to state clearly

- All data is fictional. The AI is real (OpenAI); messaging, telephony, customer replies and other integrations are simulated. In production these would connect to the business's real systems.
- AI steps take a few seconds each, and wording varies between runs.
- AI recommends and the team decides: qualification, allocation, quotations and rejections all need human approval.
- Login is simulated for the demonstration only.

## Recovering during the meeting

- If something has been clicked out of order: **Settings → Demo → Load primary scenario** (or the guide's **reset** icon) restores Sarah's and Michael's starting state without touching anything else.
- Reset everything: **Settings → Demo → Reset all data**.
- Every destructive action shows an **Undo** toast.
