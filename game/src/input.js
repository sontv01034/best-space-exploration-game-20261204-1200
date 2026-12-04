// Keyboard and mouse for Starward Survey. The game reads this object and
// nothing else: W/Up thrust, A/D or Left/Right turn, S/Down brake,
// Space scan, E dock, F refuel, G sell, R repair, P pause, M mute.
// Clicking the map sets an autopilot waypoint.

export function createInput(canvas) {
  const input = {
    thrust: false,
    brake: false,
    left: false,
    right: false,
    scan: false,
    // A click the game has not consumed yet: {x, y} in canvas pixels.
    click: null,
    // The mouse position in canvas pixels, for hover hints.
    mouseX: 0,
    mouseY: 0,
  };

  const keyMap = {
    KeyW: 'thrust',
    ArrowUp: 'thrust',
    KeyS: 'brake',
    ArrowDown: 'brake',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
    Space: 'scan',
  };

  window.addEventListener('keydown', (event) => {
    const field = keyMap[event.code];
    if (field !== undefined) {
      input[field] = true;
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    const field = keyMap[event.code];
    if (field !== undefined) input[field] = false;
  });
  // Losing the window must not leave a key stuck down.
  window.addEventListener('blur', () => {
    input.thrust = false;
    input.brake = false;
    input.left = false;
    input.right = false;
    input.scan = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    input.mouseX = input.click.x;
    input.mouseY = input.click.y;
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  });

  return input;
}
