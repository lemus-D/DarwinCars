// The practice-drive tutorial: a card that asks for one move at a time and moves on when you do it.
// Every step can be passed with Next, and the whole thing can be skipped.
const DONE_KEY = 'darwincars.tutorial';
export const tutorialDone = () => { try { return localStorage.getItem(DONE_KEY) === 'done'; } catch { return true; } };
export const markTutorialDone = () => { try { localStorage.setItem(DONE_KEY, 'done'); } catch {} };

const PRAISE_S = 0.9; // how long "Nice!" shows before the next step

// what each touch steering mode asks of your hands
const STEER_HOW = { wheel: 'Put your left thumb on the wheel and turn it.', slide: 'Drag left and right with your left thumb.', tilt: 'Tilt your phone left and right.' };

/** Step list for this device. `text` can be a function of the current steering mode. `done(m, dt)` gets {input, me, hud, phase} plus a scratch object `m.s`, fresh for each step. */
export function tutorialSteps({ touch = false } = {}) {
  const key = (...k) => k.map((x) => `<kbd>${x}</kbd>`).join('');
  const heldFor = (seconds, { s }, dt) => (s.t = (s.t || 0) + dt) >= seconds; // adds up over several tries
  const steps = [
    { title: 'Practice drive', text: 'A quick lesson with no rivals. Skip it any time.', done: (m) => m.phase === 'race' },
  ];
  // the choice is live, so you can try each one on the road; only Next moves on
  if (touch) steps.push({ title: 'Pick your steering', text: (mode) => 'The kart goes by itself. ' + STEER_HOW[mode], pickSteer: true, done: () => false });
  else steps.push({ title: 'Drive', text: `Hold ${key('↑')} or ${key('W')} to go.`, done: (m) => m.me.speed > 120 });
  steps.push(
    { title: 'Steer', text: touch ? (mode) => STEER_HOW[mode] : `Use ${key('←', '→')} or ${key('A', 'D')}.`, target: '#wheel',
      done: (m, dt) => Math.abs(m.input.steer) > 0.25 && heldFor(0.8, m, dt) },
    { title: 'Drift for a boost', text: `${touch ? 'Hold <b>Drift</b>' : `Hold ${key('Space')}`} while you turn. Let go when the sparks turn <b class="spark-b">blue</b>.`, target: '.t-drift',
      done: ({ me, s }) => {
        if (me.drifting) { s.charged = me.driftCharge > 0.7; return false; }
        const ok = s.charged && me.boost > 0;
        s.charged = false;
        return ok;
      } },
    { title: 'Grab an item', text: 'Drive through a floating <b>? box</b>.', done: (m) => !!m.hud.item || m.hud.rolling },
    { title: 'Use it', text: touch ? 'Tap the round item button.' : `Press ${key('E')} to use your item.`, target: '.t-item',
      done: ({ hud, s }) => {
        const n = hud.item ? (hud.item === 'triple' ? hud.triple : 1) : 0;
        const used = s.n > 0 && n < s.n && !hud.rolling;
        s.n = n;
        return used;
      } },
    { title: 'Brake', text: touch ? 'Hold <b>Brake</b> to slow down, or to back up.' : `Hold ${key('↓')} to slow down, or to back up.`, target: '.t-brake',
      done: (m, dt) => m.input.brake && heldFor(0.35, m, dt) },
    { title: 'You’re ready!', text: 'Finish all the laps first to win. Have fun!', last: true, done: () => false },
  );
  return steps;
}

export class Coach {
  /** steerModes: [[id, name], ...] to choose from; onSteer(id) applies one, and setSteerMode() reports it back. */
  constructor(root, { touch, steerMode, steerModes = [], onSteer, onStep, onEnd }) {
    this.root = root;
    this.touch = touch;
    this.steerMode = steerMode;
    this.steps = tutorialSteps({ touch });
    this.onStep = onStep;
    this.onEnd = onEnd;
    this.praise = 0;
    this.card = root.querySelector('.coach-card');
    root.querySelector('.coach-dots').innerHTML = this.steps.map(() => '<i></i>').join('');
    this.picks = root.querySelector('.coach-picks');
    this.picks.innerHTML = steerModes.map(([id, name]) => `<button class="btn" data-mode="${id}">${name}</button>`).join('');
    this.picks.querySelectorAll('button').forEach((b) => { b.onclick = () => onSteer(b.dataset.mode); });
    root.querySelector('.coach-skip').onclick = () => this.onEnd();
    root.querySelector('.coach-next').onclick = () => this.next();
    root.classList.remove('hidden');
    this.go(0);
  }

  go(i) {
    this.i = i;
    this.praise = 0;
    this.s = {};
    const st = this.steps[i], $ = (q) => this.root.querySelector(q);
    const label = (text, k) => text + (this.touch ? '' : ` <kbd>${k}</kbd>`);
    $('.coach-title').textContent = st.title;
    this.picks.classList.toggle('hidden', !st.pickSteer);
    this.showSteer();
    $('.coach-skip').innerHTML = label('Skip tutorial', 'Esc');
    $('.coach-skip').style.display = st.last ? 'none' : '';
    $('.coach-next').innerHTML = label(st.last ? 'Start playing' : 'Next', 'Enter');
    $('.coach-next').classList.toggle('primary', !!st.last);
    this.root.querySelectorAll('.coach-dots i').forEach((d, n) => { d.className = n < i ? 'past' : n === i ? 'now' : ''; });
    this.card.classList.remove('ok', 'enter'); void this.card.offsetWidth; this.card.classList.add('enter');
    this.highlight(st.target);
  }

  /** The steering mode changed (picked here, or tilt was refused and fell back to the wheel). */
  setSteerMode(mode) {
    this.steerMode = mode;
    this.showSteer();
  }

  showSteer() {
    const { text } = this.steps[this.i];
    this.root.querySelector('.coach-text').innerHTML = typeof text === 'function' ? text(this.steerMode) : text;
    this.picks.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === this.steerMode));
  }

  highlight(sel) {
    this.lit?.classList.remove('coach-hl');
    this.lit = sel && this.touch ? document.querySelector(sel) : null;
    this.lit?.classList.add('coach-hl');
  }

  next() {
    if (this.steps[this.i].last) this.onEnd(); else this.go(this.i + 1);
  }

  /** m: { input, me, hud, phase } */
  update(dt, m) {
    if (this.praise > 0) {
      this.praise -= dt;
      if (this.praise <= 0) this.next();
      return;
    }
    if (!this.steps[this.i].done({ ...m, s: this.s }, dt)) return;
    if (this.i === 0) return this.next(); // the countdown ended: nothing to praise yet
    this.praise = PRAISE_S;
    this.card.classList.add('ok');
    this.root.querySelector('.coach-title').textContent = 'Nice!';
    this.highlight(null);
    this.onStep?.();
  }

  close() {
    this.highlight(null);
    this.root.classList.add('hidden');
  }
}
