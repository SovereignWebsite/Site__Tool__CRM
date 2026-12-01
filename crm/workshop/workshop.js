// The workshop's one page script (org-task0061), for /workshop/ and /workshop/<id>/ only: the index's "Show" filter, and
// an experiment's control bar (Width sets the frame's width; Try it as: sets the frame's address from fixed lists). No
// network, no storage: the controls hold their own state. Served as a file, so the site's CSP (script-src 'self') holds.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
(function () {
  'use strict';
  var STATUSES = ['trying', 'ready', 'moved', 'dropped', 'all'];
  var WIDTHS = ['fit', '390', '820', '1440'];
  var LISTS = { design: ['day', 'board'], theme: ['auto', 'day', 'board', 'ledger', 'map', 'night'], mode: ['light', 'dark'] };
  var NAMES = { trying: 'Trying', ready: 'Ready to move', moved: 'Moved', dropped: 'Dropped' };
  var pick = function (v, list) { return list.indexOf(v) >= 0 ? v : list[0]; };

  // The index: show the cards of one status, or all.
  var cards = document.querySelectorAll('.ws-card');
  var count = document.querySelector('.ws-count');
  function show(status) {
    status = pick(status, STATUSES);
    var n = 0;
    for (var i = 0; i < cards.length; i++) {
      var on = status === 'all' || cards[i].getAttribute('data-status') === status;
      cards[i].hidden = !on; if (on) n++;
    }
    if (count) count.textContent = status === 'all' ? 'Showing all ' + n + ' experiments.' : 'Showing ' + n + ' ' + NAMES[status] + '.';
  }
  var showRadios = document.querySelectorAll('input[name="show"]');
  for (var i = 0; i < showRadios.length; i++) showRadios[i].addEventListener('change', function (e) { show(e.target.value); });
  var checked = document.querySelector('input[name="show"]:checked');
  if (checked) show(checked.value);

  // An experiment: the control bar drives the frame.
  var bar = document.querySelector('.ws-bar');
  var frame = bar && document.getElementById(bar.getAttribute('data-frame'));
  if (!bar || !frame) return;
  // Fit: the frame as wide as the stage. A width wider than the stage keeps the sideways scroll and says so (walk 13).
  var stage = frame.parentNode, wider = document.getElementById('ws-wider');
  function width() {
    var r = bar.querySelector('input[name="width"]:checked');
    var w = pick(r && r.value, WIDTHS);
    if (w === 'fit') { frame.removeAttribute('width'); frame.style.width = '100%'; }
    else { frame.setAttribute('width', w); frame.style.width = w + 'px'; }
    if (wider) wider.hidden = w === 'fit' || Number(w) <= stage.clientWidth;
  }
  window.addEventListener('resize', width);
  function as() {
    var q = new URLSearchParams();
    var theme = pick(bar.querySelector('#theme').value, LISTS.theme);
    var mode = bar.querySelector('#mode');
    // A theme other than Auto sets its own light or dark.
    mode.disabled = theme !== 'auto';
    q.set('design', pick(bar.querySelector('#design').value, LISTS.design));
    q.set('theme', theme);
    q.set('mode', pick(mode.value, LISTS.mode));
    var path = new URL(frame.getAttribute('src'), location.href).pathname;
    var next = path + '?' + q.toString();
    if (frame.getAttribute('src') !== next) frame.setAttribute('src', next);
  }
  bar.addEventListener('change', function (e) { if (e.target.name === 'width') width(); else as(); });
  width(); as();
})();
