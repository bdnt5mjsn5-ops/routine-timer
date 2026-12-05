import { activityFrom, clamp, MAX_DURATION, PREPARATION_SECONDS, routineSettingsFrom, SPOKEN_CUE_SECONDS, timerFrom, uid, validateRoutine } from './model.js';

const ms = (seconds) => seconds * 1000;
const MAX_MS = ms(MAX_DURATION);
const CUE_MS = ms(SPOKEN_CUE_SECONDS);

export function routineSession(routine) {
  const error = validateRoutine(routine);
  if (error) throw new Error(error);
  const duration = ms(PREPARATION_SECONDS);
  return {
    id: uid(), kind: 'routine', routineId: routine.id, name: routine.name, icon: routine.icon, color: routine.color,
    settings: routineSettingsFrom(routine.settings), plan: routine.items.map(activityFrom), index: 0, completed: [],
    phase: 'preparation', status: 'running', cuePlayed: false,
    originalMs: duration, phaseElapsed: 0, remaining: duration, elapsed: 0,
  };
}

export function timerSession(timer, duration) {
  if (!Number.isInteger(duration) || duration < 1 || duration > MAX_DURATION) throw new Error('Choose a duration greater than zero.');
  return {
    id: uid(), kind: 'timer', settings: { ...timerFrom(timer), favorites: [] },
    phase: 'activity', status: 'running', originalMs: ms(duration), phaseElapsed: 0, remaining: ms(duration), elapsed: 0,
  };
}

export class Countdown {
  constructor(state, now) {
    this.state = state;
    this.anchor = now;
    this.events = [];
  }

  get activity() { return this.state.plan?.[this.state.index]; }
  get next() { return this.state.plan?.[this.state.index + 1]; }
  get firstUpcoming() { return this.state.index + (this.state.phase === 'preparation' ? 0 : 1); }
  get rules() { return this.state.settings; }

  remainingTotal() {
    const s = this.state;
    if (s.status === 'done') return 0;
    if (s.kind === 'timer') return s.remaining;
    let remainder = s.remaining;
    if (s.phase === 'activity' && this.next) remainder += ms(s.settings.delay);
    if (s.phase === 'preparation') remainder += ms(this.activity.duration + (this.next ? s.settings.delay : 0));
    for (let index = s.index + 1; index < s.plan.length; index++) {
      remainder += ms(s.plan[index].duration);
      if (index < s.plan.length - 1) remainder += ms(s.settings.delay);
    }
    return remainder;
  }

  drainEvents() {
    const events = this.events;
    this.events = [];
    return events;
  }

  announce() {
    if (this.state.kind === 'routine') {
      const { phase, originalMs, remaining, cuePlayed } = this.state;
      const cue = !cuePlayed && remaining === CUE_MS && originalMs === CUE_MS;
      if (cue) this.state.cuePlayed = true;
      this.events.push({ type: 'start', phase, rules: this.rules, activity: this.activity, originalMs, cue });
    }
  }

  advance(now) {
    const s = this.state;
    let delta = Math.max(0, now - this.anchor);
    this.anchor = Math.max(this.anchor, now);
    if (s.status !== 'running') return;
    while (s.status === 'running') {
      const before = s.remaining;
      const used = Math.min(delta, before);
      s.elapsed += used;
      s.phaseElapsed += used;
      s.remaining -= used;
      delta -= used;
      if (s.remaining > 0) {
        if (s.kind === 'routine' && !s.cuePlayed && before > CUE_MS && s.remaining <= CUE_MS) {
          s.cuePlayed = true;
          if (s.settings.enableSounds && s.settings.speech && s.remaining > CUE_MS - 850) {
            this.events.push({ type: 'cue', cue: SPOKEN_CUE_SECONDS, rules: s.settings });
          }
        }
        break;
      }
      this.finishPhase();
      if (delta <= 0) break;
    }
  }

  phase(phase, duration) {
    Object.assign(this.state, { phase, originalMs: duration, remaining: duration, phaseElapsed: 0, cuePlayed: false });
  }

  finishPhase() {
    const s = this.state;
    if (s.kind === 'timer') {
      this.events.push({ type: 'boundary', rules: s.settings, elapsed: s.elapsed });
      this.finish();
      return;
    }
    if (s.phase === 'preparation') {
      this.go(0);
    } else if (s.phase === 'transition') {
      if (this.next) this.go(s.index + 1);
      else this.finish();
    } else {
      if (!s.completed.includes(s.index)) s.completed.push(s.index);
      this.events.push({ type: 'boundary', rules: this.rules, elapsed: s.elapsed });
      if (!this.next) this.finish();
      else this.startTransition();
    }
  }

  finish() {
    this.state.status = 'done';
    this.state.remaining = 0;
    this.events.push({ type: 'done', rules: this.state.settings });
  }

  startTransition() {
    const delay = this.rules.delay;
    if (delay) {
      this.phase('transition', ms(delay));
      this.announce();
    } else {
      this.go(this.state.index + 1);
    }
  }

  go(index) {
    this.state.index = index;
    this.phase('activity', ms(this.activity.duration));
    if (this.state.status === 'running') this.announce();
  }

  command(action, now, value) {
    this.advance(now);
    const s = this.state;
    if (s.status === 'done') return;
    switch (action) {
      case 'pause':
        if (s.status === 'running') {
          s.status = 'paused';
          s.recovered = false;
          this.events = [];
        }
        break;
      case 'resume':
        if (s.status === 'paused') {
          s.status = 'running';
          s.recovered = false;
          this.advance(now);
        }
        break;
      case 'adjust':
        if (s.phase === 'preparation' || !Number.isFinite(value)) break;
        s.remaining = clamp(s.remaining + ms(Math.trunc(value)), 0, MAX_MS);
        this.advance(now);
        break;
      case 'next':
        if (s.kind === 'routine' && s.phase === 'preparation') this.go(0);
        else if (this.next) this.go(s.index + 1);
        break;
      case 'previous':
        if (s.kind === 'routine' && s.phase !== 'preparation') {
          this.go(s.phase === 'transition' ? s.index : Math.max(0, s.index - 1));
        }
        break;
      case 'jump':
        if (Number.isInteger(value) && s.plan?.[value]) this.go(value);
        break;
      case 'restart':
        if (s.phase === 'transition') this.go(s.index);
        else {
          this.phase(s.phase, s.phase === 'preparation' ? ms(PREPARATION_SECONDS) : s.originalMs);
          if (s.status === 'running') this.announce();
        }
        break;
      case 'restart-routine':
        if (s.kind !== 'routine') break;
        s.index = 0;
        s.completed = [];
        this.phase('preparation', ms(PREPARATION_SECONDS));
        if (s.status === 'running') this.announce();
        break;
      case 'edit': {
        const index = value?.index;
        const changes = value?.activity;
        if (!Number.isInteger(index) || index < this.firstUpcoming || !s.plan?.[index] || !changes?.name?.trim() ||
          !Number.isInteger(changes.duration) || changes.duration < 1 || changes.duration > MAX_DURATION) break;
        const plan = [...s.plan];
        plan[index] = activityFrom({ ...changes, id: plan[index].id });
        s.plan = plan;
        break;
      }
    }
  }
}
