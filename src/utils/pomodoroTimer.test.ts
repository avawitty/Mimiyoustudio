import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createPomodoroState,
  setPomodoroFocusDuration,
  startPomodoro,
  pausePomodoro,
  resetPomodoro,
  switchPomodoroPhase,
  tickPomodoro,
  formatRemainingTime,
  computeProgressRatio,
  parseCustomMinutesInput,
  didSessionJustComplete,
  clampPomodoroMinutes,
} from './pomodoroTimer';

test('createPomodoroState initializes 25m focus session by default', () => {
  const state = createPomodoroState();
  assert.equal(state.phase, 'focus');
  assert.equal(state.status, 'idle');
  assert.equal(state.focusMinutes, 25);
  assert.equal(state.totalSeconds, 1500);
  assert.equal(state.remainingSeconds, 1500);
  assert.equal(formatRemainingTime(state.remainingSeconds), '25:00');
});

test('clampPomodoroMinutes and parseCustomMinutesInput enforce valid 1-180 minute bounds', () => {
  assert.equal(clampPomodoroMinutes(0), 1);
  assert.equal(clampPomodoroMinutes(-5), 1);
  assert.equal(clampPomodoroMinutes(250), 180);
  assert.equal(clampPomodoroMinutes(Number.NaN), null);

  assert.equal(parseCustomMinutesInput('12'), 12);
  assert.equal(parseCustomMinutesInput(' 45 '), 45);
  assert.equal(parseCustomMinutesInput('200'), 180);
  assert.equal(parseCustomMinutesInput('0'), null);
  assert.equal(parseCustomMinutesInput('-10'), null);
  assert.equal(parseCustomMinutesInput('abc'), null);
  assert.equal(parseCustomMinutesInput(''), null);
});

test('setPomodoroFocusDuration updates duration cleanly and resets to idle focus phase', () => {
  const initial = createPomodoroState(25);
  const running = startPomodoro(initial, 10_000);
  const updated = setPomodoroFocusDuration(running, 45);
  assert.equal(updated.phase, 'focus');
  assert.equal(updated.status, 'idle');
  assert.equal(updated.focusMinutes, 45);
  assert.equal(updated.remainingSeconds, 2700);
  assert.equal(updated.endTimeMs, null);
  assert.equal(formatRemainingTime(updated.remainingSeconds), '45:00');
});

test('start, tick, pause, resume, and complete transitions follow drift-free timestamps', () => {
  const t0 = 1_000_000;
  let state = createPomodoroState(1); // 60 seconds
  state = startPomodoro(state, t0);
  assert.equal(state.status, 'running');
  assert.equal(state.endTimeMs, t0 + 60_000);

  // Advance 15.2 seconds -> 45s remaining
  state = tickPomodoro(state, t0 + 15_200);
  assert.equal(state.remainingSeconds, 45);
  assert.equal(formatRemainingTime(state.remainingSeconds), '00:45');

  // Pause at +20.0s -> 40s remaining
  state = pausePomodoro(state, t0 + 20_000);
  assert.equal(state.status, 'paused');
  assert.equal(state.remainingSeconds, 40);
  assert.equal(state.endTimeMs, null);

  // Resume at t1 = 2_000_000
  const t1 = 2_000_000;
  state = startPomodoro(state, t1);
  assert.equal(state.status, 'running');
  assert.equal(state.endTimeMs, t1 + 40_000);

  // Tick past completion
  const prevState = state;
  state = tickPomodoro(state, t1 + 40_500);
  assert.equal(state.status, 'completed');
  assert.equal(state.remainingSeconds, 0);
  assert.equal(state.completedSessions, 1);
  assert.equal(didSessionJustComplete(prevState, state), true);
  assert.equal(computeProgressRatio(state), 1);
});

test('reset and break phase transitions work cleanly without incrementing focus count', () => {
  let state = createPomodoroState(25, 5);
  state = startPomodoro(state, 10_000);
  state = tickPomodoro(state, 10_000 + 25 * 60_000);
  assert.equal(state.status, 'completed');
  assert.equal(state.completedSessions, 1);

  const onBreak = switchPomodoroPhase(state, 'break', true, 2_000_000);
  assert.equal(onBreak.phase, 'break');
  assert.equal(onBreak.status, 'running');
  assert.equal(onBreak.totalSeconds, 300);
  assert.equal(formatRemainingTime(onBreak.remainingSeconds), '05:00');

  const breakDone = tickPomodoro(onBreak, 2_000_000 + 300_000);
  assert.equal(breakDone.status, 'completed');
  assert.equal(breakDone.completedSessions, 1); // Break does not increment focus sessions

  const backToFocus = resetPomodoro(switchPomodoroPhase(breakDone, 'focus'));
  assert.equal(backToFocus.phase, 'focus');
  assert.equal(backToFocus.status, 'idle');
  assert.equal(backToFocus.remainingSeconds, 1500);
});

test('formatRemainingTime handles zero, single-digit, and >= 100 minute durations', () => {
  assert.equal(formatRemainingTime(0), '00:00');
  assert.equal(formatRemainingTime(9), '00:09');
  assert.equal(formatRemainingTime(65), '01:05');
  assert.equal(formatRemainingTime(5999), '99:59');
  assert.equal(formatRemainingTime(6000), '100:00');
});
