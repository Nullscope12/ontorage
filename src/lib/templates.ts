import type { FormField, PageBlock } from '../types';
import { makeId } from './platforms';

export interface BlockTemplate {
  id: string;
  category: 'table' | 'form' | 'page' | 'html';
  name: string;
  desc: string;
  icon: string;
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
  /* ===== TABLE TEMPLATES ===== */
  {
    id: 'tbl-project-tracker',
    category: 'table',
    name: 'Project Tracker',
    desc: 'Milestones, owners, status, priority & target dates',
    icon: '📋',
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
    icon: '🎬',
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
    icon: '🤝',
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
    id: 'tbl-habit-grid',
    category: 'table',
    name: 'Weekly Habit Tracker',
    desc: 'Daily Mon–Sun grid for routines & consistency',
    icon: '✅',
    buildBlocks: (pid) => [
      mk(pid, 'table', '', {
        hasHeader: true,
        rows: [
          ['Habit', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
          ['Deep Work (90m)', '✓', '✓', '', '', '', '', ''],
          ['Exercise', '✓', '', '✓', '', '', '', ''],
          ['Read 20 pages', '', '✓', '', '', '', '', ''],
        ],
      }),
    ],
  },
  {
    id: 'tbl-bug-triage',
    category: 'table',
    name: 'Bug Triage Log',
    desc: 'Severity, reproduction steps, owner & fix state',
    icon: '🐞',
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
    icon: '💰',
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
    icon: '📚',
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

  /* ===== FORM TEMPLATES ===== */
  {
    id: 'frm-feedback',
    category: 'form',
    name: 'User Feedback Form',
    desc: 'Collect ratings, comments & email submissions inline',
    icon: '📝',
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
    icon: '🚀',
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
    icon: '☀️',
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
    icon: '🧾',
    buildBlocks: (pid) => [
      formBlock(pid, 'Project Intake Brief', 'Capture client requirements in one place.', [
        { id: 'client', label: 'Client / Brand', type: 'text', required: true },
        { id: 'goal', label: 'Primary Goal', type: 'textarea', required: true },
        { id: 'budget', label: 'Estimated Budget', type: 'select', options: ['< $1K', '$1K - $5K', '$5K - $15K', '$15K+'] },
        { id: 'deadline', label: 'Target Launch Date', type: 'date' },
      ]),
    ],
  },

  /* ===== PAGE TEMPLATES ===== */
  {
    id: 'pg-weekly-sprint',
    category: 'page',
    name: 'Weekly Sprint Plan',
    desc: 'Scoped headings, goals, task table & reflection',
    icon: '🗓️',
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
          ['Mon', '9:00 - 11:00', '', '☐'],
          ['Wed', '9:00 - 11:00', '', '☐'],
          ['Fri', '9:00 - 11:00', 'Weekly review', '☐'],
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
    icon: '🎞️',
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
    icon: '🧩',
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
    id: 'pg-meeting-notes',
    category: 'page',
    name: 'Meeting Notes',
    desc: 'Agenda, decisions, attendees & action items',
    icon: '🗒️',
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
    name: 'SWOT Analysis',
    desc: 'Two stacked 2-column grids for strategy evaluation',
    icon: '🧭',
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

  /* ===== HTML WIDGET TEMPLATES ===== */
  {
    id: 'html-countdown',
    category: 'html',
    name: 'Interactive Countdown Card',
    desc: 'Live styled HTML/JS countdown widget embedded inline',
    icon: '⏱️',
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
];
