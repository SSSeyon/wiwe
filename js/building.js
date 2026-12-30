/* =========================================================
   ROOM BOARD: the Wiwe block as a picture, in 3D, or as a plain list
   Picture (always the one that opens): img/board-day.webp, a render of
   the block seen from the road, with a card for each room:
   - front rooms (positions 1 and 2) are solid, on their own windows on
     the side wings
   - back rooms are see-through: 3 and 5 tipped back behind the front
     ones, 4 just behind the balcony railing (img/board-rail.webp, a
     cut-out of the railings laid over the cards)
   The middle of the front is the staircase, balconies and walkway.
   3D: js/3d/, loaded only when someone opens it. Turn the compound from
   above, or walk from the gate to every room.
   Rooms map to positions 1-5 by their order within the floor
   (Admin settings, Rooms, Floor and Position).
   Each card shows the room number and who is in it (or its status), with
   a red ! when they owe money, are due out today or have overstayed.
   Tapping a colour in the key shows only the rooms in that state.
   Colours come from the --t-* tokens in styles.css.
   ========================================================= */
var BP = { focus: null, scrolled: null, filter: null, view: null };
var BP_WHERE = ['front left', 'front right', 'back left', 'back middle', 'back right'];
var BP_FLOORS = 3; // the picture and the 3D model have three floors of five rooms
var BP_STATES = [['ready', 'Ready'], ['occupied', 'Occupied'], ['reserved', 'Reserved today'], ['dirty', 'Dirty'], ['cleaning', 'Cleaning / inspection'], ['ooo', 'Out of order']];

function bpFloorCount() { var m = 2; roomsSorted().forEach(function (r) { m = Math.max(m, roomFloor(r)); }); return m + 1; }
function bpByFloor() { var by = {}; roomsSorted().forEach(function (r) { var f = roomFloor(r); (by[f] = by[f] || []).push(r); }); return by; }
function bpPlace(room) { var f = roomFloor(room), same = bpByFloor()[f] || []; return { floor: f, pos: same.indexOf(room) }; }
function roomWhere(room) { var p = bpPlace(room); return floorName(p.floor) + (BP_WHERE[p.pos] ? ', ' + BP_WHERE[p.pos] : ''); }
function bpCut(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
function bpGroup(st) { return st === 'inspect' ? 'cleaning' : st; }

/* What a room needs flagged, most urgent first */
function roomFlags(r) {
  var s = stayOf(r), out = [];
  if (!s || displayStatus(r) !== 'occupied') return out;
  if (isOverstay(s)) out.push('Overstay'); else if (dueOutToday(s)) out.push('Due out');
  if ((s.balance || 0) > 0) out.push('Owes ' + money(s.balance));
  return out;
}
/* The short line under the room number */
function roomLine(r, short) {
  var st = displayStatus(r), s = stayOf(r);
  if (st === 'occupied' && s) return s.guestName.split(' ')[0] + (dueOutToday(s) ? ' · out today' : ' · to ' + (short ? DOW[parseDate(s.checkOutDate).getDay()] : fmtDate(s.checkOutDate)));
  if (st === 'reserved') { var rv = reservationToday(r); return rv ? rv.guestName.split(' ')[0] + (rv.arrivalTime ? ' · ' + rv.arrivalTime : '') : 'Reserved'; }
  if (st === 'ooo') return r.oooReason ? 'Repair: ' + r.oooReason : 'Out of order';
  if (st === 'cleaning') { var tk = S.data.tasks.find(function (t) { return t.roomId === r.id && t.status === 'in_progress'; }); return tk && tk.assigneeName ? 'Cleaning · ' + tk.assigneeName.split(' ')[0] : 'Cleaning'; }
  if (st === 'inspect') return 'Needs inspection';
  return ROOM_STATUS[st].label;
}
function bpMatch(r) {
  if (!BP.filter) return true;
  if (BP.filter === 'attn') return roomFlags(r).length > 0;
  return bpGroup(displayStatus(r)) === BP.filter;
}

/* Just the name or a word, for the small cards on the building */
function bpShort(r) {
  var st = displayStatus(r), s = stayOf(r), rv;
  if (st === 'occupied' && s) return bpCut(s.guestName.split(' ')[0], 9);
  if (st === 'reserved' && (rv = reservationToday(r))) return bpCut(rv.guestName.split(' ')[0], 9);
  return { ooo: 'Repair', inspect: 'Inspect' }[st] || ROOM_STATUS[st].label;
}
// One room card. The picture spans 23.6 m by 17.8 m with the ground 1.4 m above its bottom edge, so cards are placed in metres:
// middle, height above the floor, width, height, for positions 1 to 5
var BP_AT = [[-7.7, 0.3, 3.2, 1.3], [7.9, 0.3, 3.2, 1.3], [-7.7, 1.3, 4.1, 1.6], [0.12, 0.82, 2.75, 1.84], [7.9, 1.3, 4.1, 1.6]];
function bpCard(r, f, pos, in3d) {
  var st = displayStatus(r), stay = stayOf(r), flags = roomFlags(r), line = bpShort(r), q = BP_AT[pos];
  var aria = 'Room ' + r.number + ', ' + ROOM_STATUS[st].label + (stay && st === 'occupied' ? ', ' + stay.guestName + ', leaves ' + fmtDate(stay.checkOutDate) : '') + (flags.length ? ', ' + flags.join(', ') : '') + ', ' + roomWhere(r);
  return '<button type="button" ' + (in3d ? 'data-o="' + bpSlot(f, pos) + '"' : 'id="bp-' + r.id + '" data-p="' + pos + '" style="left:' + ((q[0] - q[2] / 2 + 11.6) / 23.6 * 100).toFixed(2) + '%;top:' + ((16.4 - f * 3.4 - q[1] - q[3]) / 17.8 * 100).toFixed(2) + '%;width:' + (q[2] / 23.6 * 100).toFixed(2) + '%;height:' + (q[3] / 17.8 * 100).toFixed(2) + '%"') +
    ' data-st="' + st + '" class="wr' + (bpMatch(r) ? '' : ' dim') + (line.length > 6 ? ' lg-t' : '') + (BP.focus === r.id ? ' focus' : '') + '" aria-label="' + esc(aria) + '" title="' + esc(aria) + '" onclick="openRoom(\'' + r.id + '\')">' +
    '<b>' + esc(r.number) + '</b><span>' + esc(line) + '</span>' + (flags.length ? '<u aria-hidden="true">!</u>' : '') + '</button>';
}
function bpBuilding(by) {
  var s = '<div class="wb" role="group" aria-label="The Wiwe building seen from the road, with its rooms"><img src="img/board-day.webp" width="1400" height="1246" alt=""><div class="wb-rail"></div>';
  for (var f = BP_FLOORS - 1; f >= 0; f--) {
    s += '<i class="wb-fl" style="top:' + ((16.4 - f * 3.4 - 2.6) / 17.8 * 100).toFixed(2) + '%">' + (f || 'G') + '</i>';
    (by[f] || []).slice(0, 5).forEach(function (r, pos) { s += bpCard(r, f, pos); });
  }
  return s + '</div>';
}

/* ---------- 3D ----------
   The page is redrawn whenever live data changes, so the 3D view lives in its own element
   (B3.el) that is put back after each redraw. Someone walking through is not sent back to the gate. */
var B3 = { el: null, ready: false, walk: false, tour: false, html: '', last: null };
function bpSlot(f, pos) { return 101 + f * 5 + pos; }
function bpAtSlot(slot) { var i = slot - 101; return (bpByFloor()[Math.floor(i / 5)] || [])[i % 5]; }
function b3Rooms() { var by = bpByFloor(), out = []; for (var f = 0; f < BP_FLOORS; f++) (by[f] || []).slice(0, 5).forEach(function (r, p) { out.push({ no: bpSlot(f, p), f: f, p: p, r: r }); }); return out; }
function b3Script(u) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = function () { s.remove(); no(new Error(u)); }; document.head.appendChild(s); }); }
function b3Build() {
  var d = document.createElement('div'), b = function (attr, label, text) { return '<button type="button" ' + attr + (label ? ' aria-label="' + label + '"' : '') + '>' + text + '</button>'; };
  d.className = 'wb3';
  d.innerHTML = '<div class="wb3-bar"><div class="seg" role="group" aria-label="3D view">' + b('data-w="" class="on" aria-pressed="true"', '', 'From above') + b('data-w="1" aria-pressed="false"', '', 'Walk through') + '</div>' +
    '<div class="wb3-to" hidden><select class="search" aria-label="Take me to"></select>' + b('class="btn" data-tour', '', 'Tour all rooms') + '</div></div>' +
    '<div class="wb3-box"><div class="wb3-tags"></div><p class="wb3-msg" role="status">Loading the 3D building…</p><p class="wb3-cap" role="status" hidden></p>' +
    '<div class="wb3-z" role="group" aria-label="Zoom">' + b('data-z="1.35"', 'Closer', '+') + b('data-z=".74"', 'Further away', '−') + '</div>' +
    '<div class="wb3-p" role="group" aria-label="Walk" hidden>' + b('data-h="l"', 'Turn left', '↶') + b('data-h="f"', 'Walk forward', '↑') + b('data-h="r"', 'Turn right', '↷') + b('data-h="b"', 'Walk back', '↓') + '</div>' +
    '<div class="wb3-v" role="group" aria-label="Turn the building">' + b('data-a="0.15"', '', 'Road') + b('data-a="1.57"', '', 'Right') + b('data-a="3.14"', '', 'Back') + b('data-a="-1.57"', '', 'Left') + '</div></div>';
  d.addEventListener('focusin', function (e) { B3.last = e.target; }); d.addEventListener('focusout', function (e) { if (e.relatedTarget) B3.last = null; });
  d.addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t || !B3.ready) return;
    if (t.dataset.w !== undefined) b3Walk(!!t.dataset.w); else if (t.dataset.z) Board3D.zoomBy(+t.dataset.z); else if (t.dataset.a) Board3D.face(+t.dataset.a);
    else if (t.dataset.tour !== undefined) Board3D.tour(B3.tour ? null : ['reception'].concat(b3Rooms().map(function (q) { return q.no; })));
  });
  d.querySelector('select').addEventListener('change', function (e) { var v = e.target.value; e.target.value = ''; if (v && B3.ready) Board3D.send(v); });
  d.querySelectorAll('[data-h]').forEach(function (t) { // hold to walk
    var set = function (on) { t.classList.toggle('on', on); if (B3.ready) Board3D.hold(t.dataset.h, on); };
    t.addEventListener('pointerdown', function (e) { e.preventDefault(); t.setPointerCapture(e.pointerId); set(true); });
    ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach(function (n) { t.addEventListener(n, function () { set(false); }); });
    t.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    t.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); set(true); } }); t.addEventListener('keyup', function () { set(false); });
  });
  return d;
}
function b3Q(sel) { return B3.el.querySelector(sel); }
function b3Caption(name, slot, touring) {
  B3.tour = touring; b3Q('[data-tour]').textContent = touring ? 'Stop tour' : 'Tour all rooms';
  var r = slot && bpAtSlot(slot), room = /^(Room|Kitchen)/.test(name);
  B3.where = [name, slot, touring]; b3Q('.wb3-cap').textContent = !room ? name : !r ? 'Empty room' : /^Kitchen/.test(name) ? 'Kitchen, Room ' + r.number : 'Room ' + r.number + ' · ' + bpShort(r);
}
function b3Walk(on) {
  B3.walk = on; b3Q('.wb3-box').classList.toggle('in', on);
  B3.el.querySelectorAll('[data-w]').forEach(function (t) { var me = !!t.dataset.w === on; t.classList.toggle('on', me); t.setAttribute('aria-pressed', me); });
  b3Q('.wb3-z').hidden = b3Q('.wb3-v').hidden = on; b3Q('.wb3-p').hidden = b3Q('.wb3-to').hidden = b3Q('.wb3-cap').hidden = !on;
  Board3D.go(on ? 'walk' : 'compound', b3Caption);
  if (on) B3.el.scrollIntoView({ block: 'center' }); // keep the arrows clear of the bottom bar
}
function b3Fill() { // room cards and the list of places, from the live data
  var rooms = b3Rooms(), html = rooms.map(function (q) { return bpCard(q.r, q.f, q.p, true); });
  if (html.join('') !== B3.html) { B3.html = html.join(''); Board3D.rooms(rooms, function (q) { return html[rooms.indexOf(q)]; }); }
  var v = Board3D.plan().view, places = [['gate', 'The gate'], ['reception', 'Reception'], ['stairs', 'The stairs'], ['walkway', 'Walkway, first floor'], ['kitchen', 'A kitchen']].filter(function (q) { return v[q[0]]; });
  var opt = '<option value="">Take me to…</option>' + places.map(function (q) { return '<option value="' + q[0] + '">' + q[1] + '</option>'; }).join('') + rooms.map(function (q) { return '<option value="' + q.no + '">Room ' + esc(q.r.number) + '</option>'; }).join('');
  if (opt !== B3.opt) { B3.opt = opt; b3Q('select').innerHTML = opt; }
  if (B3.walk && B3.where) b3Caption.apply(null, B3.where);
}
function b3Attach(host) {
  if (!B3.el) B3.el = b3Build();
  host.appendChild(B3.el);
  if (B3.last && document.activeElement === document.body && B3.el.contains(B3.last)) B3.last.focus({ preventScroll: true });
  if (B3.ready) { b3Fill(); Board3D.ask(); return; }
  if (B3.busy) return; B3.busy = true;
  (window.Board3D ? Promise.resolve() : b3Script('js/3d/inside3d.js').then(function () { return b3Script('js/3d/board3d.js'); }))
    .then(function () { return Board3D.show(b3Q('.wb3-box'), b3Q('.wb3-tags'), function (f, p) { var r = (bpByFloor()[f] || [])[p]; return !!(r && roomType(r).hasKitchen); }); })
    .then(function () { B3.busy = false; B3.ready = true; b3Q('.wb3-msg').hidden = true; b3Fill(); })
    .catch(function (e) { console.warn('3D view', e); B3.busy = false; B3.el = null; if (BP.view === '3d') { BP.view = 'building'; if (S.view === 'board') render(); toast('3D could not open on this device or connection, so this is the picture', 'bad'); } });
}

/* The same rooms as a plain list, floor by floor (easier on small phones and with a screen reader) */
function roomListHtml() {
  var rooms = roomsSorted().filter(bpMatch);
  if (!rooms.length) return emptyState('building', 'No rooms in this state', 'Tap the colour again to show every room.', 'Show all rooms', "bpFilter('')");
  rooms = sortBy(rooms, function (r) { var p = bpPlace(r); return p.floor * 10 + p.pos; });
  return '<div class="card room-list" role="list">' + rooms.map(function (r) {
    var st = displayStatus(r), flags = roomFlags(r), p = bpPlace(r);
    return '<button type="button" role="listitem" class="rl-row" data-st="' + st + '" onclick="openRoom(\'' + r.id + '\')">' +
      '<span class="rl-no">' + esc(r.number) + '<small>' + esc(p.floor === 0 ? 'Ground' : floorName(p.floor).replace(' floor', '')) + '</small></span>' +
      '<span class="rl-main"><strong>' + esc(roomLine(r)) + '</strong><span>' + esc(ROOM_STATUS[st].label + ' · ' + roomType(r).name) + '</span></span>' +
      '<span class="rl-side">' + flags.map(function (f) { return '<span class="tagb">' + esc(f) + '</span>'; }).join('') + '</span></button>';
  }).join('') + '</div>';
}

/* ---------- page ---------- */
function boardView() { if (!BP.view) { try { BP.view = localStorage.getItem('wiwe_board_view') || ''; } catch (e) {} if (BP.view !== 'list' && BP.view !== 'building') BP.view = window.innerWidth < 360 ? 'list' : 'building'; } return BP.view; }
function setBoardView(v) { BP.view = v; if (v !== '3d') try { localStorage.setItem('wiwe_board_view', v); } catch (e) {} render(); } // 3D is never the one that opens
function bpFilter(k) { BP.filter = BP.filter === k || !k ? null : k; render(); }
function buildingHtml() {
  var nf = bpFloorCount(), by = bpByFloor(), over = [], view = boardView();
  for (var i = 0; i < nf; i++) if ((by[i] || []).length > (i < BP_FLOORS ? 5 : 0)) over.push(floorName(i));
  var cnt = { attn: 0 }; roomsSorted().forEach(function (r) { var g = bpGroup(displayStatus(r)); cnt[g] = (cnt[g] || 0) + 1; if (roomFlags(r).length) cnt.attn++; });
  var chip = function (k, label) { return '<button type="button" class="lg' + (cnt[k] ? '' : ' zero') + '" data-st="' + k + '" aria-pressed="' + (BP.filter === k) + '" onclick="bpFilter(\'' + k + '\')"><i></i>' + esc(label) + ' <b>' + (cnt[k] || 0) + '</b></button>'; };
  var fr = BP.focus && byId(S.data.rooms, BP.focus);
  return '<div class="bp-wrap">' +
    '<div class="board-tools"><div class="legend-f" role="group" aria-label="Show only rooms that are…">' + BP_STATES.map(function (l) { return chip(l[0], l[1]); }).join('') + chip('attn', 'Needs attention') +
    '</div>' +
    '<div class="right-tools"><div class="seg" role="group" aria-label="Show the rooms as">' + [['building', 'building', 'Building'], ['3d', 'cube', '3D'], ['list', 'list', 'List']].map(function (v) { return '<button type="button" id="bp-v-' + v[0] + '" class="' + (view === v[0] ? 'on' : '') + '" aria-pressed="' + (view === v[0]) + '" onclick="setBoardView(\'' + v[0] + '\')">' + icon(v[1], 15) + ' ' + v[2] + '</button>'; }).join('') + '</div>' +
    '<label class="sr-only" for="bp-find">Find a room</label><select id="bp-find" class="search bp-find" onchange="bpFocus(this.value)"><option value="">Find a room…</option>' +
    roomsSorted().map(function (r) { return '<option value="' + r.id + '"' + (BP.focus === r.id ? ' selected' : '') + '>Room ' + esc(r.number) + ' · ' + esc(floorName(roomFloor(r))) + '</option>'; }).join('') + '</select></div></div>' +
    (BP.filter ? '<div class="note row between"><span>Showing only: <strong>' + esc(BP.filter === 'attn' ? 'Needs attention' : (BP_STATES.find(function (l) { return l[0] === BP.filter; }) || ['', ''])[1]) + '</strong> (' + (cnt[BP.filter] || 0) + ')</span><button class="btn small" type="button" onclick="bpFilter(\'\')">Show all rooms</button></div>' : '') +
    (fr ? '<div class="note"><strong>Room ' + esc(fr.number) + '</strong>: ' + esc(roomWhere(fr)) + '. ' + pill(ROOM_STATUS[displayStatus(fr)].label, ROOM_STATUS[displayStatus(fr)].cls) + ' <button class="btn small" type="button" onclick="openRoom(\'' + fr.id + '\')">Open room</button> <button class="btn small" type="button" onclick="bpFocus(\'\')">Clear</button></div>' : '') +
    (view === 'list' ? roomListHtml() : view === '3d' ? '<div class="card bp-card" id="b3-host"></div>' : '<div class="card bp-card">' + bpBuilding(by) + '</div>') +
    (over.length ? '<div class="note warn">' + esc(over.join(', ')) + ': some rooms are not drawn, because the picture has three floors of five rooms. Use List to see them, or check floors in Admin settings → Rooms.</div>' : '') +
    '</div>';
}
function bpFocus(id) { BP.focus = id || null; BP.scrolled = null; if (id) BP.filter = null; if (S.view !== 'board') go('board'); else render(); }
// Called by core render() after every redraw
function afterRender() {
  var host = document.getElementById('b3-host'); if (host) b3Attach(host);
  if (host && B3.ready && B3.walk && BP.focus && BP.scrolled !== BP.focus) { var q = b3Rooms().find(function (x) { return x.r.id === BP.focus; }); BP.scrolled = BP.focus; if (q) Board3D.send(q.no); }
  if (BP.focus && BP.scrolled !== BP.focus) {
    var el = document.getElementById('bp-' + BP.focus);
    if (el) { BP.scrolled = BP.focus; el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  }
}
// Names used by the rest of the app
var building3dHtml = buildingHtml, b3dFocus = bpFocus;
