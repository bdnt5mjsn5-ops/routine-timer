import { clamp, compileRoutine, effectiveRules, MAX_DURATION, uid } from './model.js';

const ms = (seconds) => seconds * 1000;
const MAX_MS = ms(MAX_DURATION);

export function routineSession(routine) {
  const plan = compileRoutine(routine);
  const duration = ms(routine.settings.preparation || plan[0].duration);
  return {
    id: uid(), kind: 'routine', routineId: routine.id, name: routine.name, icon: routine.icon, color: routine.color,
    settings: structuredClone(routine.settings), plan, index: 0, round: 1, completed: [],
    phase: routine.settings.preparation ? 'preparation' : 'activity', status: 'running',
    originalMs: duration, phaseElapsed: 0, remaining: duration, elapsed: 0,
  };
}

export function timerSession(timer, duration) {
  if (!Number.isInteger(duration) || duration < 1 || duration > MAX_DURATION) throw new Error('Choose a duration greater than zero.');
  return {
    id: uid(), kind: 'timer', settings: { ...timer, favorites: [] }, round: 1, index: 0, completed: [],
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
  get rules() {
    return this.state.phase === 'preparation' ? this.state.settings : effectiveRules(this.state.settings, this.activity);
  }

  remainingTotal() {
    const s = this.state;
    if (s.status === 'done') return 0;
    if (s.kind === 'timer') {
      if (s.settings.repeat === 'forever') return Infinity;
      const rounds = s.settings.repeat === 'fixed' ? s.settings.count - s.round : 0;
      return s.remaining + s.originalMs * rounds;
    }
    let remainder = s.remaining;
    if ((s.phase === 'activity' || s.phase === 'waiting') && this.next) remainder += ms(this.rules.delay);
    if (s.phase === 'preparation') remainder += ms(this.activity.duration + (this.next ? effectiveRules(s.settings, this.activity).delay : 0));
    for (let index = s.index + 1; index < s.plan.length; index++) {
      const activity = s.plan[index];
      remainder += ms(activity.duration);
      if (index < s.plan.length - 1) remainder += ms(activity.overrides.delay ?? s.settings.delay);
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
      this.events.push({ type: 'start', phase: this.state.phase, rules: this.rules, activity: this.activity, originalMs: this.state.originalMs });
    }
  }

  advance(now) {
    const s = this.state;
    let delta = Math.max(0, now - this.anchor);
    this.anchor = Math.max(this.anchor, now);
    if (s.status !== 'running') return;
    while (s.status === 'running') {
      if (s.phase === 'waiting') {
        s.elapsed += delta;
        break;
      }
      const before = s.remaining;
      const used = Math.min(delta, before);
      s.elapsed += used;
      s.phaseElapsed += used;
      s.remaining -= used;
      delta -= used;
      if (s.remaining > 0) {
        if (s.kind === 'routine' && this.rules.speech) {
          const cue = this.rules.cues.filter((seconds) => before > ms(seconds) && s.remaining <= ms(seconds)).at(-1);
          if (cue !== undefined && s.remaining > ms(cue) - 850) this.events.push({ type: 'cue', cue, rules: this.rules });
        }
        break;
      }
      this.finishPhase();
      if (s.kind === 'timer' && s.settings.repeat === 'forever' && delta >= s.originalMs) {
        const extraRounds = Math.floor(delta / s.originalMs);
        const extraTime = extraRounds * s.originalMs;
        s.round += extraRounds;
        s.elapsed += extraTime;
        delta -= extraTime;
      }
      if (delta <= 0) break;
    }
  }

  phase(phase, duration) {
    Object.assign(this.state, { phase, originalMs: duration, remaining: duration, phaseElapsed: 0 });
  }

  finishPhase() {
    const s = this.state;
    if (s.kind === 'timer') {
      this.events.push({ type: 'boundary', rules: s.settings });
      if (s.settings.repeat === 'forever' || (s.settings.repeat === 'fixed' && s.round < s.settings.count)) {
        s.round++;
        this.phase('activity', s.originalMs);
      } else {
        this.finish();
      }
      return;
    }
    if (s.phase === 'preparation') {
      this.go(0);
    } else if (s.phase === 'transition') {
      this.go(s.index + 1);
    } else {
      if (!s.completed.includes(s.index)) s.completed.push(s.index);
      this.events.push({ type: 'boundary', rules: this.rules });
      if (!this.next) this.finish();
      else if (this.rules.mode === 'manual') this.phase('waiting', 0);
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
        if (s.phase === 'waiting' || !Number.isFinite(value)) break;
        s.remaining = clamp(s.remaining + ms(Math.trunc(value)), 0, MAX_MS);
        this.advance(now);
        break;
      case 'next':
        if (s.kind === 'routine' && s.phase === 'preparation') this.go(0);
        else if (this.next) this.go(s.index + 1);
        break;
      case 'confirm':
        if (s.phase === 'waiting' && s.status === 'running') this.startTransition();
        break;
      case 'previous':
        if (s.kind === 'routine' && s.phase !== 'preparation') {
          this.go(s.phase === 'waiting' || s.phase === 'transition' ? s.index : Math.max(0, s.index - 1));
        }
        break;
      case 'jump':
        if (Number.isInteger(value) && s.plan?.[value]) this.go(value);
        break;
      case 'restart':
        if (s.phase === 'waiting' || s.phase === 'transition') this.go(s.index);
        else {
          this.phase(s.phase, s.originalMs);
          if (s.status === 'running') this.announce();
        }
        break;
      case 'restart-routine':
        if (s.kind !== 'routine') break;
        s.index = 0;
        s.completed = [];
        if (s.settings.preparation) {
          this.phase('preparation', ms(s.settings.preparation));
          if (s.status === 'running') this.announce();
        } else this.go(0);
        break;
      case 'edit': {
        const index = value?.index;
        const changes = value?.activity;
        if (!Number.isInteger(index) || index < this.firstUpcoming || !s.plan?.[index] || !changes?.name?.trim() ||
          !Number.isInteger(changes.duration) || changes.duration < 1 || changes.duration > MAX_DURATION) break;
        const plan = [...s.plan];
        plan[index] = { ...plan[index], name: changes.name, duration: changes.duration,
          notes: changes.notes, color: changes.color, overrides: structuredClone(changes.overrides) };
        s.plan = plan;
        break;
      }
    }
  }
}

export function historyEntry(session, result, endedAt) {
  return {
    id: session.id, name: session.name, icon: session.icon, color: session.color,
    endedAt, elapsed: session.elapsed, count: session.completed.length, result,
  };
}

export function conclude(db, session, result, endedAt) {
  if (session.kind === 'routine' && !db.history.some((entry) => entry.id === session.id)) {
    db.history.unshift(historyEntry(session, result, endedAt));
  }
  db.active = null;
}
