// toolbar.js — the build toolbar, challenge panel and HUD.
// All UI is plain DOM over the canvas so the screenshots show the real game:
// the toolbar, the challenge list and the score, exactly as the player sees it.

export const TOOLS = [
  { id: 'beam', label: 'Beam', hint: 'Drag to lay a wooden beam', key: '1' },
  { id: 'plank', label: 'Plank', hint: 'Drag to lay a strong plank', key: '2' },
  { id: 'rope', label: 'Rope', hint: 'Drag to tie a rope', key: '3' },
  { id: 'balloon', label: 'Balloon', hint: 'Click a joint to tie a balloon', key: '4' },
  { id: 'wheel', label: 'Wheel', hint: 'Click near a joint to bolt a motor wheel on', key: '5' },
  { id: 'weight', label: 'Weight', hint: 'Click to drop an iron weight', key: '6' },
  { id: 'bomb', label: 'Bomb', hint: 'Click to plant a bomb (2.5 s fuse)', key: '7' },
  { id: 'gust', label: 'Gust', hint: 'Drag to shove the air', key: '8' },
  { id: 'erase', label: 'Erase', hint: 'Click a part to remove it', key: '9' },
];

export function buildToolbar(root, onSelect) {
  root.innerHTML = '';
  const bar = document.createElement('div');
  bar.className = 'tools';
  for (const t of TOOLS) {
    const b = document.createElement('button');
    b.className = 'tool';
    b.dataset.tool = t.id;
    b.title = `${t.hint}  [${t.key}]`;
    b.innerHTML = `<span class="tool-name">${t.label}</span><span class="tool-key">${t.key}</span>`;
    b.addEventListener('click', () => onSelect(t.id));
    bar.appendChild(b);
  }
  root.appendChild(bar);
  return bar;
}

export function setActiveTool(bar, toolId) {
  for (const b of bar.querySelectorAll('.tool')) {
    b.classList.toggle('active', b.dataset.tool === toolId);
  }
}

export function buildPanel(root, challenges, onAction) {
  root.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'panel-head';
  head.innerHTML = '<h2>Challenges</h2><p>Build it. Break it. Prove it.</p>';
  root.appendChild(head);

  const list = document.createElement('div');
  list.className = 'challenge-list';
  for (const c of challenges) {
    const item = document.createElement('div');
    item.className = 'challenge';
    item.id = `challenge-${c.id}`;
    item.innerHTML = `
      <div class="challenge-top">
        <span class="challenge-name">${c.name}</span>
        <span class="challenge-reward">+${c.reward}</span>
      </div>
      <div class="challenge-short">${c.short}</div>
      <div class="challenge-bar"><div class="challenge-fill"></div></div>
      <div class="challenge-note"></div>`;
    list.appendChild(item);
  }
  root.appendChild(list);

  const actions = document.createElement('div');
  actions.className = 'panel-actions';
  actions.innerHTML = `
    <button id="btn-test" class="action">▶ Test the bridge</button>
    <button id="btn-storm" class="action">⛈ Call the storm</button>
    <button id="btn-clear" class="action quiet">Clear my build</button>
    <button id="btn-sound" class="action quiet">Sound: on</button>`;
  root.appendChild(actions);

  actions.querySelector('#btn-test').addEventListener('click', () => onAction('test'));
  actions.querySelector('#btn-storm').addEventListener('click', () => onAction('storm'));
  actions.querySelector('#btn-clear').addEventListener('click', () => onAction('clear'));
  actions.querySelector('#btn-sound').addEventListener('click', (e) => {
    onAction('sound');
    e.currentTarget.textContent =
      e.currentTarget.textContent === 'Sound: on' ? 'Sound: off' : 'Sound: on';
  });
  return root;
}

export function updatePanel(root, state) {
  for (const [id, s] of Object.entries(state)) {
    const el = root.querySelector(`#challenge-${id}`);
    if (!el) continue;
    el.classList.toggle('done', s.done);
    el.querySelector('.challenge-fill').style.width = `${Math.round(s.progress * 100)}%`;
    el.querySelector('.challenge-note').textContent = s.done ? '✓ Done!' : s.note;
  }
}

export function updateHud(hud, { score, parts, wind, storm, stormLeft, mode }) {
  hud.querySelector('#hud-score').textContent = `Score ${score}`;
  hud.querySelector('#hud-parts').textContent = `${parts} parts`;
  const w = hud.querySelector('#hud-wind');
  const dir = wind > 30 ? '→' : wind < -30 ? '←' : '·';
  w.textContent = storm
    ? `⛈ Storm ${dir} ${Math.abs(Math.round(wind))} — ${stormLeft.toFixed(0)}s`
    : `Wind ${dir} ${Math.abs(Math.round(wind))}`;
  hud.querySelector('#hud-mode').textContent = mode;
}
