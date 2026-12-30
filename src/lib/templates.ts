import type { FormField, PageBlock } from '../types';
import { makeId } from './platforms';

export type TemplateCategory = 'table' | 'form' | 'page' | 'html' | 'visual' | 'deck';

export interface BlockTemplate {
  id: string;
  category: TemplateCategory;
  name: string;
  desc: string;
  icon: string; // Lucide icon key rendered by <TemplateIcon />
  buildBlocks: (pageId: string) => PageBlock[];
}

const mk = (pageId: string, type: PageBlock['type'], content: string, props: PageBlock['props'] = {}): PageBlock => ({
  id: makeId('blk'),
  pageId,
  type,
  content,
  props,
  sortOrder: 0,
});

const formBlock = (
  pageId: string,
  title: string,
  description: string,
  fields: FormField[]
): PageBlock =>
  mk(pageId, 'form', '', {
    formTitle: title,
    formDescription: description,
    formFields: fields,
    formSubmissions: [],
  });

export const TEMPLATES: BlockTemplate[] = [
  /* ===== TABLE TEMPLATES (10) ===== */
  {
    id: 'tbl-project-tracker',
    category: 'table',
    name: 'Project Tracker',
    desc: 'Milestones, owners, status, priority & target dates',
    icon: 'layoutGrid',
    buildBlocks: (pid) => [
      mk(pid, 'table', '', {
        hasHeader: true,
        rows: [
          ['Deliverable', 'Owner', 'Status', 'Priority', 'Due Date'],
          ['Landing page copy', 'You', 'In Progress', 'High', '2026-01-05'],
          ['Demo video cut', 'You', 'To Do', 'Medium', '2026-01-09'],
          ['Beta feedback review', 'Team', 'Backlog', 'Low', '2026-01-14'],
        ],
      }),
    ],
  },
  {
    id: 'tbl-content-calendar',
    category: 'table',
    name: 'Content Calendar (X / YT)',
    desc: 'Track hooks, formats, platforms & publish dates',
    icon: 'film',
    buildBlocks: (pid) => [
      mk(pid, 'table', '', {
        hasHeader: true,
        rows: [
          ['Post / Video Idea', 'Platform', 'Format', 'Status', 'Publish Date', 'Reference Link'],
          ['Breakdown of viral animation', 'X / Twitter', 'Thread + Video', 'Scripting', 'Mon', 'https://x.com'],
          ['5-minute workflow tour', 'YouTube', 'Tutorial', 'Idea', 'Thu', 'https://youtube.com'],
          ['Quick tip clip', 'TikTok / Reels', 'Short', 'Ready', 'Sat', ''],
        ],
      }),
    ],
  },
  {
    id: 'tbl-crm',
    category: 'table',
    name: 'CRM / Leads Pipeline',
    desc: 'Contacts, company, stage, deal size & next step',
    icon: 'handshake',
    buildBlocks: (pid) => [
      mk(pid, 'table', '', {
        hasHeader: true,
        rows: [
          ['Contact', 'Company', 'Stage', 'Value', 'Next Action'],
          ['Alex Rivera', 'Northstar Labs', 'Discovery', '$2,500', 'Send proposal PDF'],
          ['Maya Chen', 'Studio Nine', 'Negotiation', '$6,000', 'Follow-up call'],
        ],
      }),
    ],
  },
  {
    id: 'tbl-okr',
    category: 'table',
    name: 'Quarterly OKR Tracker',
    desc: 'Objectives, measurable key results, confidence & progress',
    icon: 'target',
    buildBlocks: (pid) => [
      mk(pid, 'table', '', {
        hasHeader: true,
        rows: [
          ['Objective', 'Key Result', 'Target', 'Current', 'Confidence'],
          ['Grow Audience', 'Publish weekly breakdowns', '12 posts', '5 posts', 'High'],
          ['Ship Product', 'Reduce load time', '< 1.2s', '1.8s', 'Medium'],
          ['Revenue', 'Reach monthly recurring target', '$5,000', '$2,400', 'On Track'],
        ],
      }),
    ],
  },
  {
    id: 'tbl-feature-matrix',
    category: 'table',
    name: 'Pricing & Feature Matrix',
    desc: 'Compare Free, Pro, and Team tiers side by side',
    icon: 'creditCard',
    buildBlocks: (pid) => [
      mk(pid, 'table', '', {
        hasHeader: true,
        rows: [
          ['Capability', 'Free', 'Pro', 'Team'],
          ['Local Workspace', 'Included', 'Included', 'Included'],
          ['AI Visuals & Decks', '10 / mo', 'Unlimited', 'Unlimited'],
          ['MCP API Access', 'Local', 'Local + Remote', 'Shared Hub'],
          ['Priority Support', 'Community', 'Email', 'Dedicated'],
        ],
      }),
    ],
  },
  {
    id: 'tbl-repurpose',
    category: 'table',
    name: 'Content Repurposing Matrix',
    desc: 'Turn one long-form asset into X threads, Reels & newsletter',
    icon: 'megaphone',
    buildBlocks: (pid) => [
      mk(pid, 'table', '', {
        hasHeader: true,
        rows: [
          ['Core Asset', 'YouTube Short', 'X Thread', 'LinkedIn Post', 'Newsletter'],
          ['Product Launch Video', 'Drafted', 'Scheduled', 'Idea', 'Done'],
          ['Case Study Deep Dive', 'Idea', 'In Progress', 'Ready', 'Planned'],
        ],
      }),
    ],
  },
  {
    id: 'tbl-habit-grid',
    category: 'table',
    name: 'Weekly Habit Tracker',
    desc: 'Daily Mon–Sun grid for routines & consistency',
    icon: 'checkSquare',
    buildBlocks: (pid) => [
      mk(pid, 'table', '', {
        hasHeader: true,
        rows: [
          ['Habit', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
          ['Deep Work (90m)', 'Done', 'Done', '', '', '', '', ''],
          ['Exercise', 'Done', '', 'Done', '', '', '', ''],
          ['Read 20 pages', '', 'Done', '', '', '', '', ''],
        ],
      }),
    ],
  },
  {
    id: 'tbl-bug-triage',
    category: 'table',
    name: 'Bug Triage Log',
    desc: 'Severity, reproduction steps, owner & fix state',
    icon: 'bug',
    buildBlocks: (pid) => [
      mk(pid, 'table', '', {
        hasHeader: true,
        rows: [
          ['Issue', 'Severity', 'Area', 'Status', 'Notes'],
          ['Button wraps on narrow viewport', 'Low', 'UI', 'Open', 'Check 360px'],
          ['Slow video load on Wi-Fi', 'Medium', 'Media', 'Investigating', 'Test proxy cache'],
        ],
      }),
    ],
  },
  {
    id: 'tbl-budget',
    category: 'table',
    name: 'Budget & Expenses',
    desc: 'Income, fixed costs, tools & net savings tracker',
    icon: 'wallet',
    buildBlocks: (pid) => [
      mk(pid, 'table', '', {
        hasHeader: true,
        rows: [
          ['Item', 'Category', 'Planned', 'Actual', 'Status'],
          ['Software & Tools', 'Ops', '$40', '$0', 'Paid'],
          ['Hardware Upgrade', 'Gear', '$200', '$0', 'Planned'],
          ['Reserve / Savings', 'Savings', '$300', '$0', 'Pending'],
        ],
      }),
    ],
  },
  {
    id: 'tbl-reading-list',
    category: 'table',
    name: 'Reading & Watch List',
    desc: 'Books, essays, X threads & films with ratings',
    icon: 'bookOpen',
    buildBlocks: (pid) => [
      mk(pid, 'table', '', {
        hasHeader: true,
        rows: [
          ['Title', 'Type', 'Status', 'Rating', 'Key Takeaway'],
          ['Creative Selection', 'Book', 'Reading', '5/5', 'Demo-driven iteration'],
          ['Design of Everyday Things', 'Book', 'Queue', '-', 'Affordances & signifiers'],
        ],
      }),
    ],
  },

  /* ===== FORM TEMPLATES (6) ===== */
  {
    id: 'frm-feedback',
    category: 'form',
    name: 'User Feedback Form',
    desc: 'Collect ratings, comments & email submissions inline',
    icon: 'messageSquare',
    buildBlocks: (pid) => [
      formBlock(pid, 'Feedback Form', 'Share thoughts, bugs, or feature ideas directly inside this page.', [
        { id: 'name', label: 'Name', type: 'text', placeholder: 'Your name', required: true },
        { id: 'email', label: 'Email', type: 'email', placeholder: 'you@example.com' },
        { id: 'rating', label: 'Overall Experience', type: 'select', options: ['5 - Amazing', '4 - Good', '3 - Okay', '2 - Needs work', '1 - Broken'], required: true },
        { id: 'details', label: 'What should we improve?', type: 'textarea', placeholder: 'Write details here…', required: true },
      ]),
    ],
  },
  {
    id: 'frm-feature-req',
    category: 'form',
    name: 'Feature Request Intake',
    desc: 'Prioritize requests with impact & urgency',
    icon: 'rocket',
    buildBlocks: (pid) => [
      formBlock(pid, 'Feature Request', 'Propose a new capability or workflow improvement.', [
        { id: 'title', label: 'Feature Title', type: 'text', required: true, placeholder: 'Short title' },
        { id: 'priority', label: 'Impact', type: 'select', options: ['High Impact', 'Medium Impact', 'Nice to Have'] },
        { id: 'problem', label: 'Problem it solves', type: 'textarea', required: true },
        { id: 'subscribe', label: 'Notify me when shipped', type: 'checkbox' },
      ]),
    ],
  },
  {
    id: 'frm-daily-checkin',
    category: 'form',
    name: 'Daily Standup Check-In',
    desc: 'Log focus, wins, blockers & energy daily',
    icon: 'sun',
    buildBlocks: (pid) => [
      formBlock(pid, 'Daily Check-In', 'Quick 60-second reflection saved right below.', [
        { id: 'date', label: 'Date', type: 'date', required: true },
        { id: 'top1', label: 'Top priority today', type: 'text', required: true },
        { id: 'wins', label: 'Yesterday’s win', type: 'textarea' },
        { id: 'blocker', label: 'Any blockers?', type: 'text', placeholder: 'None' },
        { id: 'energy', label: 'Energy (1-10)', type: 'number', placeholder: '8' },
      ]),
    ],
  },
  {
    id: 'frm-client-intake',
    category: 'form',
    name: 'Client Project Brief',
    desc: 'Scope goals, budget, timeline & references',
    icon: 'briefcase',
    buildBlocks: (pid) => [
      formBlock(pid, 'Project Intake Brief', 'Capture client requirements in one place.', [
        { id: 'client', label: 'Client / Brand', type: 'text', required: true },
        { id: 'goal', label: 'Primary Goal', type: 'textarea', required: true },
        { id: 'budget', label: 'Estimated Budget', type: 'select', options: ['< $1K', '$1K - $5K', '$5K - $15K', '$15K+'] },
        { id: 'deadline', label: 'Target Launch Date', type: 'date' },
      ]),
    ],
  },
  {
    id: 'frm-event-rsvp',
    category: 'form',
    name: 'Event RSVP & Registration',
    desc: 'Collect attendance, session tracks & questions',
    icon: 'ticket',
    buildBlocks: (pid) => [
      formBlock(pid, 'Event RSVP', 'Confirm attendance and select your session preference.', [
        { id: 'name', label: 'Full Name', type: 'text', required: true },
        { id: 'email', label: 'Email', type: 'email', required: true },
        { id: 'attendance', label: 'Attendance Mode', type: 'select', options: ['In Person', 'Live Stream', 'Recording Only'] },
        { id: 'question', label: 'Question for speakers', type: 'textarea' },
      ]),
    ],
  },
  {
    id: 'frm-support',
    category: 'form',
    name: 'Support Ticket Form',
    desc: 'Capture bug details, urgency & contact info',
    icon: 'shield',
    buildBlocks: (pid) => [
      formBlock(pid, 'Support Ticket', 'Log an issue with reproducible steps and severity.', [
        { id: 'subject', label: 'Issue Summary', type: 'text', required: true },
        { id: 'severity', label: 'Urgency', type: 'select', options: ['Critical', 'High', 'Normal', 'Low'] },
        { id: 'steps', label: 'Steps to Reproduce', type: 'textarea', required: true },
        { id: 'env', label: 'OS / Browser Version', type: 'text' },
      ]),
    ],
  },

  /* ===== PAGE TEMPLATES (8) ===== */
  {
    id: 'pg-weekly-sprint',
    category: 'page',
    name: 'Weekly Sprint Plan',
    desc: 'Scoped headings, goals, task table & reflection',
    icon: 'calendarRange',
    buildBlocks: (pid) => [
      mk(pid, 'h1', 'Weekly Objectives', { linked: true }),
      mk(pid, 'callout', 'Pick 3 non-negotiable outcomes for this week. Use the Linked checkbox on headings to fold sections cleanly.', { icon: 'target', color: 'amber' }),
      mk(pid, 'todo', 'Outcome #1: ', { checked: false }),
      mk(pid, 'todo', 'Outcome #2: ', { checked: false }),
      mk(pid, 'todo', 'Outcome #3: ', { checked: false }),
      mk(pid, 'h2', 'Schedule & Deliverables', { linked: true }),
      mk(pid, 'table', '', {
        hasHeader: true,
        rows: [
          ['Day', 'Deep Work Block', 'Deliverable', 'Done'],
          ['Mon', '9:00 - 11:00', '', 'No'],
          ['Wed', '9:00 - 11:00', '', 'No'],
          ['Fri', '9:00 - 11:00', 'Weekly review', 'No'],
        ],
      }),
      mk(pid, 'h2', 'Friday Retrospective', { linked: true }),
      mk(pid, 'columns', '', {
        cols: [
          { title: 'What went well', text: '' },
          { title: 'What to improve next week', text: '' },
        ],
      }),
    ],
  },
  {
    id: 'pg-video-breakdown',
    category: 'page',
    name: 'Video / X Thread Breakdown',
    desc: 'Hook, visual notes, timestamps & reusable takeaways',
    icon: 'playCircle',
    buildBlocks: (pid) => [
      mk(pid, 'h1', 'Reference Breakdown', { linked: true }),
      mk(pid, 'paragraph', 'Run /link below to drop the X.com / YouTube clip directly inside this note.', {}),
      mk(pid, 'h2', 'Hook & Pacing Analysis', { linked: true }),
      mk(pid, 'bullet', 'First 3 seconds: What stopped the scroll?', {}),
      mk(pid, 'bullet', 'Visual rhythm & transitions:', {}),
      mk(pid, 'bullet', 'Call to action:', {}),
      mk(pid, 'h2', 'Shot / Timestamp Table', { linked: true }),
      mk(pid, 'table', '', {
        hasHeader: true,
        rows: [
          ['Timestamp', 'Visual / Action', 'Why it works'],
          ['0:00', 'Opening hook', ''],
          ['0:15', 'Core reveal', ''],
        ],
      }),
    ],
  },
  {
    id: 'pg-prd',
    category: 'page',
    name: 'Product Spec / PRD',
    desc: 'Problem, scope, architecture, milestones & open questions',
    icon: 'layers',
    buildBlocks: (pid) => [
      mk(pid, 'toc', '', {}),
      mk(pid, 'h1', '1. Problem & Goal', { linked: true }),
      mk(pid, 'paragraph', 'Describe the user pain point and measurable outcome.', {}),
      mk(pid, 'h1', '2. Requirements & Scope', { linked: true }),
      mk(pid, 'h2', 'Must Have (V1)', { linked: true }),
      mk(pid, 'todo', 'Core user flow', { checked: false }),
      mk(pid, 'h2', 'Out of Scope', { linked: true }),
      mk(pid, 'bullet', 'Deferred items', {}),
      mk(pid, 'h1', '3. Milestones', { linked: true }),
      mk(pid, 'table', '', {
        hasHeader: true,
        rows: [
          ['Milestone', 'Target Date', 'Owner', 'Status'],
          ['Prototype', '', '', 'Planned'],
          ['Ship V1', '', '', 'Planned'],
        ],
      }),
    ],
  },
  {
    id: 'pg-launch-checklist',
    category: 'page',
    name: 'Product Launch Checklist',
    desc: 'Pre-launch QA, marketing assets, announcement & post-launch',
    icon: 'checkList',
    buildBlocks: (pid) => [
      mk(pid, 'h1', 'Launch Readiness', { linked: true }),
      mk(pid, 'todo', 'Verify production build & installer signatures', { checked: false }),
      mk(pid, 'todo', 'Record 60-second demo video clip', { checked: false }),
      mk(pid, 'todo', 'Draft X / Twitter announcement thread', { checked: false }),
      mk(pid, 'h2', 'Post-Launch Follow-Up', { linked: true }),
      mk(pid, 'todo', 'Monitor feedback form & crash logs', { checked: false }),
      mk(pid, 'todo', 'Publish changelog release notes', { checked: false }),
    ],
  },
  {
    id: 'pg-research-notes',
    category: 'page',
    name: 'Research & Study Synthesis',
    desc: 'Sources, key findings, experiments & open hypotheses',
    icon: 'flask',
    buildBlocks: (pid) => [
      mk(pid, 'h1', 'Executive Summary', { linked: true }),
      mk(pid, 'callout', 'Capture the single most actionable takeaway in 2 sentences.', { color: 'sky' }),
      mk(pid, 'h2', 'Evidence & Sources', { linked: true }),
      mk(pid, 'table', '', {
        hasHeader: true,
        rows: [
          ['Source', 'Key Finding', 'Confidence', 'Link'],
          ['Paper / Video A', '', 'High', ''],
          ['Experiment B', '', 'Medium', ''],
        ],
      }),
      mk(pid, 'h2', 'Open Questions', { linked: true }),
      mk(pid, 'bullet', 'What remains untested?', {}),
    ],
  },
  {
    id: 'pg-meeting-notes',
    category: 'page',
    name: 'Meeting Notes',
    desc: 'Agenda, decisions, attendees & action items',
    icon: 'users',
    buildBlocks: (pid) => [
      mk(pid, 'h2', 'Meeting Details', { linked: true }),
      mk(pid, 'columns', '', {
        cols: [
          { title: 'Date & Attendees', text: new Date().toLocaleDateString() + '\n- ' },
          { title: 'Key Objective', text: '' },
        ],
      }),
      mk(pid, 'h2', 'Discussion Notes', { linked: true }),
      mk(pid, 'bullet', '', {}),
      mk(pid, 'h2', 'Action Items', { linked: true }),
      mk(pid, 'todo', 'Follow up with…', { checked: false }),
    ],
  },
  {
    id: 'pg-swot',
    category: 'page',
    name: 'SWOT Strategy Page',
    desc: 'Two stacked 2-column grids for strategy evaluation',
    icon: 'compass',
    buildBlocks: (pid) => [
      mk(pid, 'h2', 'SWOT Matrix', { linked: true }),
      mk(pid, 'columns', '', {
        cols: [
          { title: 'Strengths', text: '- ' },
          { title: 'Weaknesses', text: '- ' },
        ],
      }),
      mk(pid, 'columns', '', {
        cols: [
          { title: 'Opportunities', text: '- ' },
          { title: 'Threats', text: '- ' },
        ],
      }),
    ],
  },
  {
    id: 'pg-decision-log',
    category: 'page',
    name: 'Architecture Decision Record',
    desc: 'Context, options considered, final choice & trade-offs',
    icon: 'gitBranch',
    buildBlocks: (pid) => [
      mk(pid, 'h1', 'ADR: Title of Decision', { linked: true }),
      mk(pid, 'callout', 'Status: Proposed  |  Date: ' + new Date().toLocaleDateString(), { color: 'emerald' }),
      mk(pid, 'h2', 'Context', { linked: true }),
      mk(pid, 'paragraph', 'Explain the constraints and goals forcing this decision.', {}),
      mk(pid, 'h2', 'Options Evaluated', { linked: true }),
      mk(pid, 'table', '', {
        hasHeader: true,
        rows: [
          ['Option', 'Pros', 'Cons', 'Decision'],
          ['Approach A', 'Fast', 'Limited scale', 'Rejected'],
          ['Approach B', 'Extensible', 'More setup', 'Selected'],
        ],
      }),
    ],
  },

  /* ===== VISUAL / DIAGRAM PRESETS (4) ===== */
  {
    id: 'vis-swot-preset',
    category: 'visual',
    name: 'SWOT Quadrant Visual',
    desc: 'Ready-to-edit 2×2 vector SWOT diagram',
    icon: 'compass',
    buildBlocks: (pid) => [
      mk(pid, 'visual', '', {
        visualData: {
          id: makeId('vis'),
          title: 'Strategic SWOT Analysis',
          subtitle: 'Edit each quadrant inline or switch visual style anytime',
          type: 'swot',
          palette: 'ocean',
          items: [
            { id: 's1', label: 'Fast Local-First Engine', detail: 'Instant edits offline', quadrant: 'tl', icon: 'bolt' },
            { id: 's2', label: 'Playable Media Vault', detail: 'Native X & YT video', quadrant: 'tl', icon: 'star' },
            { id: 'w1', label: 'Desktop Packaging', detail: 'Signed binaries needed', quadrant: 'tr', icon: 'clock' },
            { id: 'w2', label: 'Mobile Companion', detail: 'Not launched yet', quadrant: 'tr', icon: 'layers' },
            { id: 'o1', label: 'AI Visual Workflows', detail: 'Slides & diagrams built-in', quadrant: 'bl', icon: 'rocket' },
            { id: 'o2', label: 'MCP Ecosystem', detail: 'Claude & Codex agents', quadrant: 'bl', icon: 'target' },
            { id: 't1', label: 'Incumbent Lock-In', detail: 'Notion switching cost', quadrant: 'br', icon: 'shield' },
          ],
        },
      }),
    ],
  },
  {
    id: 'vis-roadmap-preset',
    category: 'visual',
    name: 'Product Roadmap Lanes',
    desc: 'Horizontal phased Now / Next / Later delivery roadmap',
    icon: 'trendingUp',
    buildBlocks: (pid) => [
      mk(pid, 'visual', '', {
        visualData: {
          id: makeId('vis'),
          title: 'Q1–Q3 Product Roadmap',
          subtitle: 'Phased milestones across Core, Growth & Scale',
          type: 'roadmap',
          palette: 'amber',
          items: [
            { id: 'r1', label: 'Core Editor v1.2', detail: 'WYSIWYG + comments', group: 'Now', value: 90, icon: 'check' },
            { id: 'r2', label: 'Bezier & Pencil Canvas', detail: 'Movable vector ink', group: 'Now', value: 85, icon: 'bolt' },
            { id: 'r3', label: 'AI Slides & Charts', detail: 'Gamma + Napkin flow', group: 'Next', value: 55, icon: 'rocket' },
            { id: 'r4', label: 'Team Sync', detail: 'Optional cloud relay', group: 'Later', value: 20, icon: 'users' },
            { id: 'r5', label: 'Mobile Capture App', detail: 'Share links from phone', group: 'Later', value: 15, icon: 'star' },
          ],
        },
      }),
    ],
  },
  {
    id: 'vis-growth-funnel',
    category: 'visual',
    name: 'Growth Conversion Funnel',
    desc: 'Track acquisition, activation, retention & conversion drop-off',
    icon: 'barChart3',
    buildBlocks: (pid) => [
      mk(pid, 'visual', '', {
        visualData: {
          id: makeId('vis'),
          title: 'Acquisition to Paid Funnel',
          subtitle: 'Monthly funnel metrics — click Edit to plug in your numbers',
          type: 'funnel',
          palette: 'emerald',
          unit: '',
          items: [
            { id: 'f1', label: 'Impressions', detail: 'Social & search reach', value: 12000 },
            { id: 'f2', label: 'Site Visits', detail: 'Landing page traffic', value: 3400 },
            { id: 'f3', label: 'Trials Started', detail: 'First workspace created', value: 920 },
            { id: 'f4', label: 'Active Users', detail: 'Returned week 2', value: 410 },
            { id: 'f5', label: 'Paid Customers', detail: 'Converted plan', value: 118 },
          ],
        },
      }),
    ],
  },
  {
    id: 'vis-kpi-radar',
    category: 'visual',
    name: 'Capability Radar Chart',
    desc: 'Compare balanced scores across 5–6 dimensions',
    icon: 'award',
    buildBlocks: (pid) => [
      mk(pid, 'visual', '', {
        visualData: {
          id: makeId('vis'),
          title: 'Product Capability Scorecard',
          subtitle: 'Self-assessment across core UX pillars (0–100)',
          type: 'radar',
          palette: 'midnight',
          unit: '%',
          items: [
            { id: 'k1', label: 'Speed', value: 94 },
            { id: 'k2', label: 'Design', value: 88 },
            { id: 'k3', label: 'AI Studio', value: 91 },
            { id: 'k4', label: 'Media Vault', value: 96 },
            { id: 'k5', label: 'Collaboration', value: 64 },
            { id: 'k6', label: 'Extensibility', value: 85 },
          ],
        },
      }),
    ],
  },

  /* ===== SLIDE DECK TEMPLATES (2) ===== */
  {
    id: 'dck-pitch',
    category: 'deck',
    name: 'Startup Pitch Deck',
    desc: '6-slide editable pitch deck with stats, visual & PPTX export',
    icon: 'presentation',
    buildBlocks: (pid) => [
      mk(pid, 'deck', '', {
        deckData: {
          id: makeId('dck'),
          title: 'Investor Pitch Deck',
          subtitle: 'Problem, solution, traction & roadmap',
          theme: 'midnight_pitch',
          slides: [
            { id: 'ps1', layout: 'title', kicker: 'SEED DECK', title: 'Your Product Name', subtitle: 'One-line value proposition for your audience', speakerNotes: 'Open with a crisp 15-second hook.' },
            { id: 'ps2', layout: 'two_column', title: 'Problem vs Solution', columns: [{ heading: 'The Pain', items: ['Fragmented notes & video links', 'No native visual storytelling', 'Slow multi-tool workflows'] }, { heading: 'Our Solution', items: ['Unified doc + playable vault', 'Instant AI diagrams & slides', 'Local-first privacy & speed'] }] },
            { id: 'ps3', layout: 'stats', title: 'Early Traction', stats: [{ label: 'Active Users', value: '2.4K', delta: '+42% MoM' }, { label: 'Clips Saved', value: '18K', delta: 'This quarter' }, { label: 'Retention', value: '68%', delta: '30-day cohort' }] },
            { id: 'ps4', layout: 'timeline', title: 'Go-to-Market Roadmap', bullets: ['Private Beta Launch', 'Creator Template Hub', 'MCP Agent Ecosystem', 'Team Collaboration Tier'] },
            { id: 'ps5', layout: 'summary', title: 'The Ask & Next Steps', bullets: ['Raising seed round to scale engineering', 'Expand cross-platform desktop + mobile', 'Demo & partnership inquiries open'] },
          ],
        },
      }),
    ],
  },
  {
    id: 'dck-kickoff',
    category: 'deck',
    name: 'Project Kickoff Deck',
    desc: 'Align goals, scope, risks & sprint schedule in 4 cards',
    icon: 'sparkles',
    buildBlocks: (pid) => [
      mk(pid, 'deck', '', {
        deckData: {
          id: makeId('dck'),
          title: 'Project Kickoff',
          subtitle: 'Goals, roles & milestones',
          theme: 'emerald_exec',
          slides: [
            { id: 'ks1', layout: 'title', kicker: 'KICKOFF', title: 'Project Kickoff Deck', subtitle: 'Shared scope, owners & timeline' },
            { id: 'ks2', layout: 'bullets', title: 'Core Objectives', bullets: ['Define v1 success criteria', 'Clarify owners & decision rights', 'Confirm first 2-week sprint deliverables'] },
            { id: 'ks3', layout: 'table', title: 'Key Roles', table: [['Role', 'Owner', 'Responsibility'], ['Lead', 'You', 'Architecture & delivery'], ['Design', 'Team', 'UI & polish'], ['QA', 'Team', 'Verification & release']] },
            { id: 'ks4', layout: 'summary', title: 'Week 1 Action Plan', bullets: ['Set up shared repo & milestones', 'Publish design mockups', 'Schedule Friday demo checkpoint'] },
          ],
        },
      }),
    ],
  },

  /* ===== HTML WIDGET TEMPLATES (3) ===== */
  {
    id: 'html-countdown',
    category: 'html',
    name: 'Interactive Countdown Card',
    desc: 'Live styled HTML/JS countdown widget embedded inline',
    icon: 'timer',
    buildBlocks: (pid) => [
      mk(
        pid,
        'html',
        `<div style="font-family:Inter,sans-serif;padding:24px;border-radius:14px;background:linear-gradient(135deg,#1b1b22,#241f18);color:#f3f3f5;text-align:center;border:1px solid rgba(255,255,255,.1)">
  <div style="font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#e8a84b;margin-bottom:8px">Launch Countdown</div>
  <div id="clock" style="font-size:32px;font-weight:700;font-variant-numeric:tabular-nums">--d --h --m --s</div>
</div>
<script>
  const target = Date.now() + 7 * 86400000;
  function tick() {
    const diff = Math.max(0, target - Date.now());
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    document.getElementById('clock').textContent = d + 'd ' + h + 'h ' + m + 'm ' + s + 's';
  }
  tick(); setInterval(tick, 1000);
</script>`,
        { htmlMode: 'preview', htmlHeight: 'compact' }
      ),
    ],
  },
  {
    id: 'html-pomodoro',
    category: 'html',
    name: 'Pomodoro Focus Timer',
    desc: 'Start / pause / reset 25-minute deep work timer',
    icon: 'clock',
    buildBlocks: (pid) => [
      mk(
        pid,
        'html',
        `<div style="font-family:Inter,sans-serif;padding:22px;border-radius:14px;background:#16181f;color:#ececef;border:1px solid rgba(255,255,255,.1);display:flex;align-items:center;justify-content:space-between;gap:12px">
  <div>
    <div style="font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:#4cc38a">Focus Session</div>
    <div id="t" style="font-size:34px;font-weight:700;font-variant-numeric:tabular-nums;margin-top:2px">25:00</div>
  </div>
  <div style="display:flex;gap:8px">
    <button id="go" style="padding:8px 14px;border-radius:10px;border:0;background:#e8a84b;color:#1a140a;font-weight:600;cursor:pointer">Start</button>
    <button id="rs" style="padding:8px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:transparent;color:#ececef;cursor:pointer">Reset</button>
  </div>
</div>
<script>
  let left = 25 * 60, iv = null;
  const t = document.getElementById('t'), go = document.getElementById('go');
  const draw = () => t.textContent = String(Math.floor(left/60)).padStart(2,'0') + ':' + String(left%60).padStart(2,'0');
  go.onclick = () => {
    if (iv) { clearInterval(iv); iv = null; go.textContent = 'Start'; return; }
    go.textContent = 'Pause';
    iv = setInterval(() => { if (left > 0) { left--; draw(); } else { clearInterval(iv); iv = null; go.textContent = 'Done'; } }, 1000);
  };
  document.getElementById('rs').onclick = () => { clearInterval(iv); iv = null; left = 25*60; go.textContent = 'Start'; draw(); };
</script>`,
        { htmlMode: 'preview', htmlHeight: 'compact' }
      ),
    ],
  },
  {
    id: 'html-pricing-toggle',
    category: 'html',
    name: 'Interactive Billing Toggle',
    desc: 'Monthly vs Annual pricing card with live savings switch',
    icon: 'code2',
    buildBlocks: (pid) => [
      mk(
        pid,
        'html',
        `<div style="font-family:Inter,sans-serif;padding:20px;border-radius:14px;background:#18181d;color:#ececef;border:1px solid rgba(255,255,255,.1)">
  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
    <strong style="font-size:15px">Pro Plan</strong>
    <button id="sw" style="padding:5px 10px;border-radius:999px;border:1px solid #e8a84b;background:rgba(232,168,75,.15);color:#e8a84b;font-size:11px;cursor:pointer">Switch to Annual (-20%)</button>
  </div>
  <div style="display:flex;align-items:baseline;gap:6px">
    <span id="price" style="font-size:34px;font-weight:750">$12</span>
    <span id="unit" style="font-size:13px;opacity:.65">/ month</span>
  </div>
</div>
<script>
  let annual = false;
  const sw = document.getElementById('sw'), pr = document.getElementById('price'), un = document.getElementById('unit');
  sw.onclick = () => {
    annual = !annual;
    pr.textContent = annual ? '$96' : '$12';
    un.textContent = annual ? '/ year ($8/mo)' : '/ month';
    sw.textContent = annual ? 'Switch to Monthly' : 'Switch to Annual (-20%)';
  };
</script>`,
        { htmlMode: 'preview', htmlHeight: 'compact' }
      ),
    ],
  },
];
