import type { Folder, Note, NoteTemplate } from '../types/note';

const now = Date.now();
const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();
const hoursAgo = (h: number) => new Date(now - h * 3_600_000).toISOString();
const daysAgo = (d: number) => new Date(now - d * 86_400_000).toISOString();

export const INITIAL_FOLDERS: Folder[] = [
  { id: 'personal', name: 'Personal' },
  { id: 'work', name: 'Work' },
  { id: 'reading', name: 'Reading' },
  { id: 'journal', name: 'Journal' },
];

export const INITIAL_NOTES: Note[] = [
  {
    id: 'note-welcome',
    title: 'Welcome to Folio',
    folderId: 'personal',
    tags: ['guide', 'workflow'],
    pinned: true,
    trashed: false,
    createdAt: daysAgo(5),
    updatedAt: minsAgo(12),
    content: `Folio brings together the calmest parts of modern note-taking—fast Markdown writing, bi-directional links, daily journals, task rollups, and grounded AI assistance—without visual clutter.

## Essential shortcuts & gestures
- Type \`/\` on any empty line to insert headings, checklists, callouts, or run an AI action.
- Type \`[[\` to link any note in your library—like [[Q4 Product Roadmap]] or [[Notes on Calm Software]].
- Press \`Cmd+K\` (or \`Ctrl+K\`) anytime to jump between notes, switch views, or create from a template.
- Open **Ask AI** in the top bar to synthesize ideas across your entire notebook, or click **Organize** to auto-tag and discover hidden links.

## Try a quick checklist
- [x] Explore the 3-pane workspace or toggle Focus Mode
- [ ] Run **Organize** on a rough note to auto-suggest tags and links
- [ ] Open the **Graph** view to see how your ideas connect
- [ ] Capture a thought in **Today's Journal**`,
  },
  {
    id: 'note-roadmap',
    title: 'Q4 Product Roadmap',
    folderId: 'work',
    tags: ['product', 'strategy', 'q4'],
    pinned: true,
    trashed: false,
    createdAt: daysAgo(4),
    updatedAt: hoursAgo(2),
    content: `Focused on tightening core craft before expanding scope. Reference [[Weekly Design Sync]] for recent decisions and [[Notes on Calm Software]] for our visual restraint principles.

## Key Themes
1. **Speed & Tactile Polish** — Sub-50ms search, instant view switching, and keyboard-first navigation.
2. **Connected Knowledge** — Automatic backlinks and light-touch graph visualization without forcing folder bureaucracy.
3. **Quiet Intelligence** — AI tools that stay out of the way until invited: summarization, task extraction, and cross-note Q&A.

## Open Milestones
- [x] Finalize typographic hierarchy and dark mode contrast audit
- [ ] Draft onboarding email sequence for beta testers
- [ ] Run usability sessions with 6 daily writers
- [ ] Review retention metrics from October cohort

> "Simplicity is about subtracting the obvious and adding the meaningful." — John Maeda`,
  },
  {
    id: 'note-design-sync',
    title: 'Weekly Design Sync',
    folderId: 'work',
    tags: ['meetings', 'design'],
    pinned: false,
    trashed: false,
    createdAt: daysAgo(2),
    updatedAt: hoursAgo(5),
    content: `Attendees: Maya, Devon, Priya

## Agenda & Decisions
- Reviewed the editor toolbar; agreed to keep formatting actions subtle and collapse secondary options.
- Aligned on [[Q4 Product Roadmap]] priorities—shipping search speed improvements ahead of integrations.
- Typography check: serif titles paired with clean sans body give long-form notes an editorial feel while keeping lists scannable.

## Action Items
- [ ] Share updated keyboard shortcut sheet with engineering
- [ ] Audit mobile drawer spacing on smaller screens
- [x] Archive deprecated color tokens from design system`,
  },
  {
    id: 'note-calm-software',
    title: 'Notes on Calm Software',
    folderId: 'reading',
    tags: ['design', 'essays', 'craft'],
    pinned: false,
    trashed: false,
    createdAt: daysAgo(6),
    updatedAt: daysAgo(1),
    content: `Reading notes inspired by *The Design of Everyday Things*, Bear, iA Writer, and Craft.

## Principles worth keeping
- **Whitespace is structural** — Breathing room separates ideas more cleanly than heavy boxes or borders.
- **Metadata should whisper** — Dates, word counts, and tags belong as quiet supporting text, never competing with the writing itself.
- **Progressive disclosure** — Keep the canvas minimal on first glance; reveal power features like slash commands, backlinks, and AI synthesis right when needed.

Related thoughts in [[Welcome to Folio]] and [[Q4 Product Roadmap]].

## Books to pick up next
- [ ] *How to Take Smart Notes* by Sönke Ahrens
- [ ] *The Elements of Typographic Style* by Robert Bringhurst`,
  },
  {
    id: 'note-weekend-trip',
    title: 'Kyoto Autumn Packing & Spots',
    folderId: 'personal',
    tags: ['travel', 'japan'],
    pinned: false,
    trashed: false,
    createdAt: daysAgo(3),
    updatedAt: daysAgo(2),
    content: `Slow 5-day itinerary focused on quiet mornings, coffee roasters, and temple gardens.

## Neighborhoods & Stops
- **Higashiyama** — Walk early around 6:30am before crowds arrive.
- **Philosopher's Path** — Stop at a small kissaten along the canal for pour-over coffee.
- **Arashiyama** — Rent bicycles and head north toward Otagi Nenbutsu-ji.

## Packing Checklist
- [x] Book Shinkansen seats from Tokyo Station
- [ ] Pack lightweight merino layers and rain shell
- [ ] Download offline maps and transit IC card
- [ ] Bring pocket notebook and fountain pen`,
  },
  {
    id: 'note-daily-sample',
    title: 'Nov 23, 2026',
    folderId: 'journal',
    tags: ['daily', 'reflection'],
    pinned: false,
    trashed: false,
    isDaily: true,
    dailyDate: '2026-11-23',
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
    content: `## Morning Intention
Protect two uninterrupted hours before noon to finish writing and review [[Q4 Product Roadmap]].

## Highlights & Notes
- Long walk without headphones helped untangle the folder vs. tag organization question—tags work best for cross-cutting themes, folders for clear life areas.
- Re-read my [[Notes on Calm Software]] highlights before sketching the new sidebar.

## End-of-Day Check
- [x] Clear inbox to zero before 5pm
- [x] 30-minute evening run
- [ ] Outline three priorities for tomorrow morning`,
  },
];

export const NOTE_TEMPLATES: NoteTemplate[] = [
  {
    id: 'blank',
    name: 'Blank Note',
    description: 'Start fresh on a clean canvas',
    folderId: 'personal',
    tags: [],
    title: '',
    content: '',
  },
  {
    id: 'meeting',
    name: 'Meeting Notes',
    description: 'Agenda, decisions, and action items',
    folderId: 'work',
    tags: ['meetings'],
    title: 'Meeting Notes',
    content: `Attendees: 

## Agenda
- 

## Key Decisions
- 

## Action Items
- [ ] 
- [ ] `,
  },
  {
    id: 'reading',
    name: 'Reading & Highlights',
    description: 'Capture takeaways and quotes',
    folderId: 'reading',
    tags: ['reading'],
    title: 'Reading Notes: ',
    content: `Author / Source: 

## Core Idea


## Key Takeaways
- 
- 

## Memorable Quotes
> 

## Related Notes
- `,
  },
  {
    id: 'project',
    name: 'Project Brief',
    description: 'Goals, milestones, and open questions',
    folderId: 'work',
    tags: ['project'],
    title: 'Project Brief: ',
    content: `## Objective


## Scope & Deliverables
- 

## Milestones
- [ ] Define success criteria
- [ ] Draft initial prototype
- [ ] Review and iterate

## Open Questions
- `,
  },
  {
    id: 'daily',
    name: 'Daily Reflection',
    description: 'Intentions, log, and gratitude',
    folderId: 'journal',
    tags: ['daily'],
    title: 'Daily Reflection',
    content: `## Morning Intention


## Today's Priorities
- [ ] 
- [ ] 
- [ ] 

## Notes & Thoughts


## Evening Review
- What went well today?
- What deserves attention tomorrow?`,
  },
];
