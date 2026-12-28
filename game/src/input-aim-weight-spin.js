// Player input: mouse aims the delivery line, the wheel (or arrow keys)
// sets the weight, Q/E choose the turn, Space delivers, and scrubbing the
// mouse side to side while the stone slides is the sweeping.
import { HACK, VIEW, pxToWorld } from './rink-config.js';

export function attachInput(canvas, game) {
  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (VIEW.width / rect.width),
      y: (event.clientY - rect.top) * (VIEW.height / rect.height),
    };
  };
  canvas.addEventListener('mousemove', (event) => {
    const p = toCanvas(event);
    game.onMouseMove(p);
    if (game.state.phase === 'aim' && game.isHumanTurn()) {
      const w = pxToWorld(p.x, p.y);
      if (w.x > HACK.x + 0.6) {
        game.state.aim = Math.max(-0.16, Math.min(0.16, Math.atan2(w.y - HACK.y, w.x - HACK.x)));
        game.refreshPreview();
      }
    }
    if (game.state.phase === 'sliding' && game.isHumanTurn()) {
      game.state.sweeping.scrub(p.x);
    }
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (game.state.phase === 'aim' && game.isHumanTurn()) {
      game.adjustWeight(event.deltaY < 0 ? 0.07 : -0.07);
    }
  }, { passive: false });
  canvas.addEventListener('mousedown', (event) => {
    const p = toCanvas(event);
    game.audio.ensure();
    if (game.clickButton(p)) return;
    if (game.state.phase === 'aim' && game.isHumanTurn() && p.y < 640) game.deliver();
    else if (game.state.phase === 'endScore' || game.state.phase === 'matchOver') game.advance();
  });
  window.addEventListener('keydown', (event) => {
    const s = game.state;
    game.audio.ensure();
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      if (s.phase === 'sliding' && game.isHumanTurn()) s.sweeping.keyMash();
      else if (s.phase === 'aim' && game.isHumanTurn()) {
        s.aim += event.key === 'ArrowLeft' ? -0.0016 : 0.0016;
        game.refreshPreview();
      }
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      if (s.phase === 'aim' && game.isHumanTurn()) game.adjustWeight(event.key === 'ArrowUp' ? 0.05 : -0.05);
    } else if (event.key === 'q' || event.key === 'Q') {
      if (s.phase === 'aim') { s.spin = -1; game.refreshPreview(); }
    } else if (event.key === 'e' || event.key === 'E') {
      if (s.phase === 'aim') { s.spin = 1; game.refreshPreview(); }
    } else if (event.key === ' ') {
      event.preventDefault();
      if (s.phase === 'aim' && game.isHumanTurn()) game.deliver();
      else if (s.phase === 'endScore' || s.phase === 'matchOver') game.advance();
    } else if (event.key === 'm' || event.key === 'M') {
      game.toggleSound();
    } else if (event.key === 'n' || event.key === 'N') {
      game.newMatch();
    }
  });
}
