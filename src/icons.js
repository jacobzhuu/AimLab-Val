const drawings = {
  energy: '<path d="M4 5L12 2L20 5V13Q20 18 12 22Q4 18 4 13Z"/>',
  scan: '<path d="M12 2Q4 6 4 13a8 8 0 1016 0Q20 6 12 2Z"/><path stroke="none" fill="currentColor" d="M6 15q5-7 12-5-3 1-4 4t-8 1Z"/>',
  focus: '<path d="M3 13l9-10 9 10M5 18l7-8 7 8M10 21l2-3 2 3"/>',
  return: '<path stroke="none" fill="currentColor" d="M1 10h13L9 4l4-1 10 9-10 9-4-1 5-6H1l4-2Z"/>',
  speed: '<path d="m3 6 5 8-1-6m14-2-5 8 1-6M12 2v13M4 18h16m-14 3h12"/>',
  logo: '<path fill="currentColor" stroke="none" d="M0 26 21 0l5.5 6.8L11 26zm14.6 0L28.7 8.7 43.2 26H32.6l-4-5-4 5zm19.9-15.3L39 5l11.6 14.4H42z"/>',
  target:
    '<circle cx="12" cy="12" r="8.3"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>',
  accuracy:
    '<circle cx="11" cy="13" r="9"/><circle cx="11" cy="13" r="5"/><path d="m11 13 9-9m-3 3V4l3-2v3h3l-3 3z"/>',
  timer: '<circle cx="12" cy="14" r="8.5"/><path d="M12 9v5l3 2M9 2h6m-3 0v3m6 3 2-2"/>',
  bolt: '<path d="m14 1-11 13h8l-1 9 11-14h-8z"/>',
  move: '<path d="M2 12h20M7 7l-5 5 5 5m10-10 5 5-5 5M9 3h6m0 18H9"/>',
  settings:
    '<path d="m9.4 3.2.7-1.4h3.8l.7 2.1 2.2 1.3 2.2-.4 2 3.4-1.4 1.7v3.9l1.5 1.9-2.1 3.5-2.2-.4-2.2 1.3-.7 2.1h-3.8l-.7-2.1-2.2-1.3-2.2.4-2.1-3.5 1.5-1.9V9.9L3 8.2l2-3.4 2.2.4 2.2-1.3z"/><circle cx="12" cy="12" r="3.6"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',
  expand: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5M4 15v5h5"/>',
  collapse: '<path d="M9 4v5H4m11-5v5h5m0 6h-5v5M4 15h5v5"/>',
  close: '<path d="M5 5l14 14m0-14L5 19"/>',
  arrow: '<path d="m9 5 7 7-7 7"/>',
  play: '<path fill="currentColor" stroke="none" d="M4 2.8q0-1.5 1.5-.8L21 11q1.5 1 0 2L5.5 22Q4 23 4 21.2z"/>',
  enter: '<path d="M21 5v10H3l5-5m-5 5 5 5"/>',
  check: '<path d="m4 13 5 5L20 6"/>',
  mouse:
    '<rect x="5.5" y="1" width="13" height="22" rx="6.5"/><path d="M12 1v9M6 10h12"/><path fill="currentColor" d="M12 1Q5 2 6 10h6z"/>',
  pause: '<path fill="currentColor" d="M6 4h3v16H6zm9 0h3v16h-3z"/>',
  reload: '<path d="M20 8a9 9 0 1 0 0 8M15 8h5V3"/>',
  aim: '<circle cx="12" cy="12" r="8"/><path d="M12 1v8m0 6v8M1 12h8m6 0h8"/>',
  jump: '<path d="m4 11 8-8 8 8m-8-8v16M4 22h16"/>',
  trophy:
    '<path d="M7 3h10v6a5 5 0 1 1-10 0zM7 5H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4m-5 3v6m-5 0h10"/>',
}
export const icon = (key, cls = '') =>
  `<svg class="${cls}" viewBox="0 0 ${key === 'logo' ? '51 26' : '24 24'}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">${drawings[key]}</svg>`
