// Video 1: what Mindbridge is for and how to use it, for people who don't code.
// Each scene is HTML (theme.css); each beat reveals its data-step elements, and
// each sentence of a beat is a caption and a line of narration.
//
//   pnpm video:ui && node scripts/video/render.mjs docs/videos/what-is-mindbridge.mjs

export default {
  name: 'what-is-mindbridge',
  voice: 'Samantha',
  rate: 168,
  requires: ['ui/login-filled.png', 'ui/memories.png', 'ui/memory.png', 'ui/new-memory.png'],
  requiresHint: 'run pnpm video:ui first (screenshots of the web UI).',
  scenes: [
    {
      html: `
<div class="hero">
  <span class="logo"></span>
  <h1>Mindbridge</h1>
  <p>One memory for all your AI assistants</p>
</div>`,
      beats: [
        [
          'This is Mindbridge.',
          'It gives all the AI assistants you use one shared memory.',
          'Here is what that means, and how to use it.',
        ],
      ],
    },

    {
      chapter: 'The problem',
      html: `
<div class="row">
  <div class="chat grow green">
    <div class="who">Assistant A · Monday</div>
    <div class="msg you">We use pnpm, production is frozen until the 14th, and the client demo is on Thursday.</div>
    <div class="msg ai">Got it! I'll keep all of that in mind.</div>
  </div>
  <div class="chat grow purple" data-step="1">
    <div class="who">Assistant B · Tuesday</div>
    <div class="msg ai">Hi! What are we working on today?</div>
    <div class="msg you" data-step="2">We use pnpm, production is frozen until the 14th… again. 😩</div>
  </div>
</div>`,
      beats: [
        [
          'AI assistants are great at helping you work.',
          'But each one forgets everything when the conversation ends.',
        ],
        [
          'And when you switch tools, say from Claude to Copilot, you start from zero.',
          'The new one knows nothing about your project, your rules, or the decisions you already made.',
        ],
        ['So you explain the same things, over and over again.'],
      ],
    },

    {
      chapter: 'The idea',
      html: `
<div class="row center" style="justify-content: center; gap: 44px; zoom: 1.25">
  <div class="col">
    <div class="node blue">Claude</div>
    <div class="node blue">Copilot</div>
    <div class="node blue">Cursor</div>
    <div class="node blue">ChatGPT</div>
  </div>
  <div class="arrow">⇄</div>
  <div class="node fill orange" style="padding: 64px 80px; font-size: 56px">Mindbridge<small>one shared memory</small></div>
  <div class="arrow" data-step="2">⇄</div>
  <div class="col" data-step="2">
    <div class="node green">Web page<small>see and edit everything</small></div>
    <div class="node green">Terminal<small>the mindbridge command</small></div>
  </div>
</div>
<div class="row center" data-step="1" style="justify-content: center; gap: 22px">
  <span class="tag blue" style="font-size: 30px">You tell one assistant, once</span>
  <span class="arrow" style="font-size: 36px">→</span>
  <span class="tag orange" style="font-size: 30px">Mindbridge keeps it</span>
  <span class="arrow" style="font-size: 36px">→</span>
  <span class="tag purple" style="font-size: 30px">The next assistant already knows</span>
</div>`,
      beats: [
        ['Mindbridge fixes that with a single memory that every assistant can read and write.'],
        [
          'You tell one assistant something important, once.',
          'Mindbridge keeps it, and the next assistant already knows.',
        ],
        [
          'And you stay in control: you can see and change everything yourself, in a web page or in the terminal.',
        ],
      ],
    },

    {
      chapter: 'What it remembers',
      html: `
<h2>Each memory is one short fact</h2>
<div class="row">
  <div class="card blue" data-step="1"><span class="tag">user</span><h3>Who you are</h3><p>“Prefers short answers, with one example”</p></div>
  <div class="card orange" data-step="2"><span class="tag">feedback</span><h3>How to work</h3><p>“Use pnpm, never npm”</p></div>
  <div class="card green" data-step="3"><span class="tag">project</span><h3>What's going on</h3><p>“No production deploys until Monday the 14th”</p></div>
  <div class="card purple" data-step="4"><span class="tag">reference</span><h3>Where things are</h3><p>“The on-call runbook is in the team wiki”</p></div>
</div>
<div class="row" data-step="5">
  <div class="card cyan"><span class="tag">project memory</span><p><span class="mono">github.com/acme/widgets</span>: only this project sees it</p></div>
  <div class="card ink"><span class="tag">global memory</span><p>Every project sees it</p></div>
</div>`,
      beats: [
        ['Each memory is one short fact, of one of four kinds.'],
        ['Who you are, and how you like to work. For example: prefers short answers.'],
        ['How the assistant should behave. For example: use pnpm, never npm.'],
        ['What is happening in a project. For example: no production deploys until Monday.'],
        ["And where to find things, like the team's on-call runbook."],
        [
          'A memory belongs to one project, so your projects never get mixed up.',
          'Or it can be global, for everything you do.',
        ],
      ],
    },

    {
      chapter: 'How it works',
      html: `
<div class="chat green" style="width: 1400px; align-self: center">
  <div class="who">Your assistant · in the widgets project</div>
  <div class="msg you">Can we ship the new checkout to production today?</div>
  <div class="tool" data-step="1">Mindbridge › memory_index · 6 memories for this project</div>
  <div class="tool" data-step="2">Mindbridge › get_memory deploy-freeze</div>
  <div class="msg ai" data-step="2">Not today. Production is frozen until Monday the 14th, while the client tests release 2.4. Only approved hotfixes can go out, through the release/2.4 branch.</div>
</div>`,
      beats: [
        ['Here is what it looks like. You ask your assistant a simple question.'],
        [
          'Before it answers, the assistant checks Mindbridge for what it should know about this project.',
        ],
        [
          'It finds the deploy freeze, reads it, and answers with the details.',
          'You did not have to explain anything.',
        ],
      ],
    },

    {
      chapter: 'How it works',
      html: `
<div class="chat green" style="width: 1400px; align-self: center">
  <div class="who">Your assistant</div>
  <div class="msg you">Remember: the client demo is on Thursday at 3 PM.</div>
  <div class="tool" data-step="1">Mindbridge › save_memory demo-day · project github.com/acme/widgets</div>
  <div class="msg ai" data-step="1">Saved. Every assistant connected to Mindbridge will know about the demo.</div>
</div>`,
      beats: [
        ['Saving works the same way. Just tell the assistant something worth remembering.'],
        ['It saves a new memory for this project, and from now on, every assistant knows it too.'],
      ],
    },

    {
      chapter: 'Switching assistants',
      html: `
<div class="row center">
  <div class="chat grow purple">
    <div class="who">Claude · running out of room</div>
    <div class="msg you">Let's continue this in Copilot.</div>
    <div class="tool">Mindbridge › save_handoff</div>
    <div class="code" style="font-size: 25px">goal:  move the app to the new login
state: done, two tests still failing
next:  fix those tests, then release</div>
  </div>
  <div class="arrow" data-step="1">→</div>
  <div class="chat grow blue" data-step="1">
    <div class="who">Copilot · a minute later</div>
    <div class="tool">Mindbridge › get_memory handoff</div>
    <div class="msg ai">I've read the handoff: the new login is done and two tests are failing. Shall I fix them, then release?</div>
  </div>
</div>`,
      beats: [
        [
          'When you move to another assistant, or one runs out of room, it leaves a handoff.',
          'The goal, where things stand, and the next steps.',
        ],
        ['The next assistant reads it, and carries on right where the last one stopped.'],
      ],
    },

    {
      chapter: 'See it yourself',
      html: `
<div class="row center">
  <div class="browser" style="width: 1180px; flex: none">
    <div class="bar"><i></i><i></i><i></i><span class="url" style="display: grid">
      <span style="grid-area: 1 / 1" data-until="0">127.0.0.1:3000/login</span>
      <span style="grid-area: 1 / 1" data-step="1" data-until="1">127.0.0.1:3000/memories?project=github.com/acme/widgets</span>
      <span style="grid-area: 1 / 1" data-step="2" data-until="2">127.0.0.1:3000/memories/0b6f6d2e-4c1a-…</span>
      <span style="grid-area: 1 / 1" data-step="3">127.0.0.1:3000/memories/new</span>
    </span></div>
    <div class="view">
      <img src="ui/login-filled.png" alt="" data-until="0" />
      <img src="ui/memories.png" alt="" data-step="1" data-until="1" />
      <img src="ui/memory.png" alt="" data-step="2" data-until="2" />
      <img src="ui/new-memory.png" alt="" data-step="3" />
      <div class="spot" data-step="1" data-until="1" style="left: 30.6%; top: 21.6%; width: 19.2%; height: 10.4%"></div>
    </div>
  </div>
  <ul class="points grow">
    <li data-dim="1 2 3">Sign in with your own key</li>
    <li data-step="1" data-dim="2 3">Every memory of a project, filtered by type</li>
    <li data-step="2" data-dim="3">Read, edit or delete one</li>
    <li data-step="3">Write your own</li>
  </ul>
</div>`,
      beats: [
        ['Everything is also in a simple web page. You sign in with your own key.'],
        ['You see every memory of a project, and you can filter them by type.'],
        ['Open one to read it in full, edit it, or delete it when it is no longer true.'],
        ['And you can write new memories yourself.'],
      ],
    },

    {
      chapter: 'Or from the terminal',
      html: `
<div class="terminal"><span class="p">~/widgets $</span> mindbridge index
Project github.com/acme/widgets (4)
  [project] deploy-freeze: No production deploys until Monday the 14th
  [project] staging-reset: The staging database is reset every Monday
  [feedback] pull-request-notes: Every pull request says how it was tested
  [reference] on-call-runbook: The on-call runbook is in the team wiki

Global (2)
  [feedback] use-pnpm: Use pnpm, never npm
  [user] prefers-short-answers: Prefers short answers, with one example
<span data-step="1"><span class="p">~/widgets $</span> mindbridge handoff | pbcopy   <span class="c"># a note to paste into any chat</span></span></div>`,
      beats: [
        ['If you prefer the terminal, the mindbridge command does the same.'],
        [
          "It can even turn a handoff into a note you can paste into any chat that can't connect to Mindbridge.",
        ],
      ],
    },

    {
      chapter: 'Safe by design',
      html: `
<div class="row">
  <div class="card blue" data-step="1"><span class="icon">🔑</span><h3>One key per assistant</h3><p>Turn one off, and the others keep working.</p></div>
  <div class="card red" data-step="2"><span class="icon">🚫</span><h3>No secrets</h3><p>An assistant can't save a password or an API key: every assistant would read it.</p></div>
  <div class="card green" data-step="3"><span class="icon">🏠</span><h3>Yours</h3><p>It runs on your own computer or server. Open source, MIT license.</p></div>
</div>`,
      beats: [
        ['A few things keep it safe.'],
        ['Each assistant gets its own key, so you can turn one off without touching the others.'],
        [
          'When an assistant tries to save a password or a key, Mindbridge refuses, because every assistant would be able to read it.',
        ],
        ['And it runs on your own computer, or your own server. The code is open source.'],
      ],
    },

    {
      chapter: 'Getting started',
      html: `
<div class="steps">
  <div>Start Mindbridge <code>pnpm dev</code></div>
  <div>Create a key for each assistant <code>pnpm keys:create --name claude</code></div>
  <div>Add Mindbridge to your assistant <code>claude mcp add mindbridge …</code></div>
  <div data-step="2">Just work: your assistants remember</div>
</div>
<p class="lead" data-step="1">Step-by-step setup for Claude Code, Copilot, Cursor and ChatGPT: the project's README.</p>`,
      beats: [
        [
          'To get started, run Mindbridge, create a key for each assistant, and add Mindbridge to its settings.',
        ],
        ["The steps for Claude Code, Copilot, Cursor and ChatGPT are in the project's README."],
        ['Then just work. Your assistants will remember.'],
      ],
    },

    {
      html: `
<div class="hero">
  <span class="logo"></span>
  <h1>Mindbridge</h1>
  <p>Tell it once. Every assistant remembers.</p>
  <p class="mono" style="font-size: 36px; color: var(--blue)">github.com/RaphaelFGomes/Mindbridge</p>
</div>`,
      beats: [['Mindbridge. Tell it once, and every assistant remembers.']],
    },
  ],
};
