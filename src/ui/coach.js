// The practice-drive tutorial: a card that asks for one move at a time and moves on when you do it.
// Every step can be passed with Next, and the whole thing can be skipped.
const DONE_KEY = 'darwincars.tutorial';
export const tutorialDone = () => { try { return localStorage.getItem(DONE_KEY) === 'done'; } catch { return true; } };
export const markTutorialDone = () => { try { localStorage.setItem(DONE_KEY, 'done'); } catch {} };

const PRAISE_S = 0.9; // how long "Nice!" shows before the next step

/** Step list for this device. `done(m, dt)` gets {input, me, hud, phase} plus a scratch object `m.s`, fresh for each step. */
export function tutorialSteps({ touch = false, steerMode = 'sides' } = {}) {
  const key = (...k) => k.map((x) => `<kbd>${x}</kbd>`).join('');
  const heldFor = (seconds, { s }, dt) => (s.t = (s.t || 0) + dt) >= seconds; // adds up over several tries
  const sides = touch && steerMode === 'sides';
  const steer = { sides: 'Hold the left or right side of the screen to turn.', wheel: 'Put your left thumb on the wheel and turn it.', slide: 'Drag left and right with your left thumb.', tilt: 'Tilt your phone left and right.' }[steerMode];
  const steps = [
    { title: 'Practice drive', text: 'A quick lesson with no rivals. Skip it any time.', done: (m) => m.phase === 'race' },
  ];
  if (!touch) steps.push({ title: 'Drive', text: `Hold ${key('↑')} or ${key('W')} to go.`, done: (m) => m.me.speed > 120 });
  steps.push(
    { title: 'Steer', text: (touch ? 'The kart goes by itself. ' + steer : `Use ${key('←', '→')} or ${key('A', 'D')}.`), target: sides ? '.side-arrows' : '#wheel',
      done: (m, dt) => Math.abs(m.input.steer) > 0.25 && heldFor(0.8, m, dt) },
    { title: 'Drift for a boost', text: `${touch ? 'Hold <b>Drift</b>' : `Hold ${key('Space')}`} ${sides ? 'with one thumb and a side with the other' : 'while you turn'}. Let go when the sparks turn <b class="spark-b">blue</b>.`, target: '.t-drift',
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
  constructor(root, { touch, steerMode, onStep, onEnd }) {
    this.root = root;
    this.touch = touch;
    this.steps = tutorialSteps({ touch, steerMode });
    this.onStep = onStep;
    this.onEnd = onEnd;
    this.praise = 0;
    this.card = root.querySelector('.coach-card');
    root.querySelector('.coach-dots').innerHTML = this.steps.map(() => '<i></i>').join('');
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
    $('.coach-text').innerHTML = st.text;
    $('.coach-skip').innerHTML = label('Skip tutorial', 'Esc');
    $('.coach-skip').style.display = st.last ? 'none' : '';
    $('.coach-next').innerHTML = label(st.last ? 'Start playing' : 'Next', 'Enter');
    $('.coach-next').classList.toggle('primary', !!st.last);
    this.root.querySelectorAll('.coach-dots i').forEach((d, n) => { d.className = n < i ? 'past' : n === i ? 'now' : ''; });
    this.card.classList.remove('ok', 'enter'); void this.card.offsetWidth; this.card.classList.add('enter');
    this.highlight(st.target);
  }

  highlight(sel) {
    this.lit?.forEach((el) => el.classList.remove('coach-hl'));
    this.lit = sel && this.touch ? [...document.querySelectorAll(sel)] : null;
    this.lit?.forEach((el) => el.classList.add('coach-hl'));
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
