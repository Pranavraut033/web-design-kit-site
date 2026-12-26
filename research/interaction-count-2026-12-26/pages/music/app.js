(function () {
  'use strict';

  // Made-up data. Stands in for a server.
  var SEED = {
    songs: [
      { id: 's1', title: 'Paper Lanterns', artist: 'The Lowlights', album: 'Night Market', seconds: 214 },
      { id: 's2', title: 'Glass Harbor', artist: 'Mira Vale', album: 'Tidewater', seconds: 187 },
      { id: 's3', title: 'Static Bloom', artist: 'Neon Orchard', album: 'Signal Fields', seconds: 242 },
      { id: 's4', title: 'Low Orbit Lullaby', artist: 'Ada Quill', album: 'Stillwater', seconds: 199 },
      { id: 's5', title: 'Cinder Road', artist: 'The Lowlights', album: 'Night Market', seconds: 226 },
      { id: 's6', title: 'Velvet Index', artist: 'Kestrel & Co', album: 'Index', seconds: 173 },
      { id: 's7', title: 'Morning Fog', artist: 'Mira Vale', album: 'Tidewater', seconds: 205 },
      { id: 's8', title: 'Basement Choir', artist: 'Neon Orchard', album: 'Signal Fields', seconds: 158 },
      { id: 's9', title: 'Quiet Engine', artist: 'Ada Quill', album: 'Stillwater', seconds: 232 },
      { id: 's10', title: 'Tin Sparrow', artist: 'Kestrel & Co', album: 'Index', seconds: 191 },
      { id: 's11', title: 'Amber Hours', artist: 'The Lowlights', album: 'Night Market', seconds: 249 },
      { id: 's12', title: 'Driftwood Pulse', artist: 'Mira Vale', album: 'Tidewater', seconds: 180 }
    ],
    liked: ['s2', 's5'],
    playlists: [
      { id: 'p1', name: 'Late Drive', songIds: ['s1', 's5', 's11', 's3'] },
      { id: 'p2', name: 'Rainy Study', songIds: ['s4', 's7', 's9'] }
    ]
  };

  // Each call resolves after a short delay, as a server would.
  function delay(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }
  var api = {
    load: function () {
      return delay(600).then(function () { return JSON.parse(JSON.stringify(SEED)); });
    }
  };

  var state = {
    loading: true,
    note: '',           // short status line set by slow actions
    songs: [],
    liked: {},          // song id -> true
    playlists: [],      // { id, name, songIds }
    view: 'library',    // 'library' | 'liked' | 'playlist:<id>'
    query: '',
    queue: [],          // upcoming song ids
    current: null,      // song id
    playing: false,
    elapsed: 0,         // seconds into the current song
    shuffle: false,
    repeat: 'off'       // 'off' | 'all' | 'one'
  };

  var els = {
    nav: document.querySelectorAll('.nav-btn'),
    playlists: document.getElementById('playlist-list'),
    songs: document.getElementById('song-list'),
    title: document.getElementById('view-title'),
    deletePl: document.getElementById('delete-playlist'),
    status: document.getElementById('status'),
    search: document.getElementById('search'),
    queue: document.getElementById('queue-list'),
    nowTitle: document.getElementById('now-title'),
    nowArtist: document.getElementById('now-artist'),
    play: document.getElementById('play-btn'),
    shuffle: document.getElementById('shuffle-btn'),
    repeat: document.getElementById('repeat-btn'),
    like: document.getElementById('like-now'),
    seek: document.getElementById('seek'),
    timeNow: document.getElementById('time-now'),
    timeTotal: document.getElementById('time-total')
  };

  // Helpers

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmt(sec) {
    sec = Math.floor(sec);
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  }

  function songById(id) {
    return state.songs.find(function (s) { return s.id === id; });
  }

  function findPlaylist() {
    if (state.view.indexOf('playlist:') !== 0) return null;
    var id = state.view.slice('playlist:'.length);
    return state.playlists.find(function (p) { return p.id === id; }) || null;
  }

  // The songs the current view shows, after search. Next/prev walk this list.
  function visibleSongs() {
    var list;
    var pl = findPlaylist();
    if (state.view === 'liked') {
      list = state.songs.filter(function (s) { return state.liked[s.id]; });
    } else if (pl) {
      list = pl.songIds.map(songById).filter(Boolean);
    } else {
      list = state.songs.slice();
    }
    var q = state.query.trim().toLowerCase();
    if (q) {
      list = list.filter(function (s) {
        return (s.title + ' ' + s.artist + ' ' + s.album).toLowerCase().indexOf(q) !== -1;
      });
    }
    return list;
  }

  // Rendering

  function render() {
    renderNav();
    renderPlaylists();
    renderSongs();
    renderQueue();
    renderPlayer();
  }

  function renderNav() {
    Array.prototype.forEach.call(els.nav, function (b) {
      b.classList.toggle('active', b.dataset.view === state.view);
    });
  }

  function renderPlaylists() {
    els.playlists.innerHTML = state.playlists.map(function (p) {
      var v = 'playlist:' + p.id;
      return '<li><button class="nav-btn' + (state.view === v ? ' active' : '') +
        '" data-view="' + v + '">' + esc(p.name) +
        ' <span class="count">' + p.songIds.length + '</span></button></li>';
    }).join('');
  }

  function renderSongs() {
    var pl = findPlaylist();
    var title = state.view === 'library' ? 'All songs'
      : state.view === 'liked' ? 'Liked songs'
      : pl ? pl.name : 'Playlist not found';
    els.title.textContent = title;
    els.deletePl.hidden = !pl;

    if (state.loading) {
      els.status.textContent = 'Loading library...';
      els.songs.innerHTML = '';
      return;
    }

    var list = visibleSongs();
    var message = state.note;
    if (!message && !list.length) {
      message = state.query ? 'No songs match "' + state.query + '".' : 'Nothing here yet.';
    }
    els.status.textContent = message;
    els.songs.innerHTML = list.map(function (s) { return songRow(s, pl); }).join('');
  }

  function songRow(s, pl) {
    var liked = !!state.liked[s.id];
    var options = '<option value="">Add to playlist</option>' + state.playlists.map(function (p) {
      return '<option value="' + p.id + '">' + esc(p.name) + '</option>';
    }).join('');
    return '<li class="song-row' + (s.id === state.current ? ' current' : '') + '">' +
      '<button class="song-main" data-action="play" data-id="' + s.id + '">' +
        '<span class="song-title">' + esc(s.title) + '</span>' +
        '<span class="meta">' + esc(s.artist) + ' · ' + esc(s.album) + '</span>' +
      '</button>' +
      '<span class="dur">' + fmt(s.seconds) + '</span>' +
      '<button data-action="like" data-id="' + s.id + '" aria-pressed="' + liked + '">' +
        (liked ? 'Unlike' : 'Like') + '</button>' +
      '<button data-action="playnext" data-id="' + s.id + '">Play next</button>' +
      '<button data-action="queue" data-id="' + s.id + '">Queue</button>' +
      '<select data-action="add" data-id="' + s.id + '" aria-label="Add ' + esc(s.title) + ' to playlist">' +
        options + '</select>' +
      (pl ? '<button data-action="remove" data-id="' + s.id + '">Remove</button>' : '') +
      '</li>';
  }

  function renderQueue() {
    els.queue.innerHTML = state.queue.length
      ? state.queue.map(function (id, i) {
          var s = songById(id);
          return '<li><span>' + esc(s ? s.title : id) + '</span>' +
            '<button data-action="dequeue" data-index="' + i + '">Remove</button></li>';
        }).join('')
      : '<li class="meta">Queue is empty.</li>';
  }

  function renderPlayer() {
    var s = songById(state.current);
    els.nowTitle.textContent = s ? s.title : 'Nothing playing';
    els.nowArtist.textContent = s ? s.artist : '';
    els.play.textContent = state.playing ? 'Pause' : 'Play';
    els.play.setAttribute('aria-label', state.playing ? 'Pause' : 'Play');
    els.shuffle.textContent = 'Shuffle: ' + (state.shuffle ? 'on' : 'off');
    els.shuffle.setAttribute('aria-pressed', String(state.shuffle));
    els.repeat.textContent = 'Repeat: ' + state.repeat;
    var liked = !!(s && state.liked[s.id]);
    els.like.textContent = liked ? 'Liked' : 'Like';
    els.like.setAttribute('aria-pressed', String(liked));
    els.like.disabled = !s;
    els.seek.max = s ? s.seconds : 100;
    els.timeTotal.textContent = s ? fmt(s.seconds) : '0:00';
    updateProgress();
  }

  // Only the time display, so the one-second tick does not re-render the lists.
  function updateProgress() {
    els.seek.value = state.elapsed;
    els.timeNow.textContent = fmt(state.elapsed);
  }

  // Playback

  function playSong(id) {
    state.current = id;
    state.elapsed = 0;
    state.playing = true;
    render();
  }

  function togglePlay() {
    if (!state.current) {
      var first = visibleSongs()[0];
      if (first) playSong(first.id);
      return;
    }
    state.playing = !state.playing;
    render();
  }

  // Next (dir 1) or previous (dir -1) song in the visible list, or null at the end.
  function neighbour(dir) {
    var list = visibleSongs();
    if (!list.length) return null;
    var idx = list.findIndex(function (s) { return s.id === state.current; });
    if (dir > 0 && state.shuffle && list.length > 1) {
      var r;
      do { r = Math.floor(Math.random() * list.length); } while (r === idx);
      return list[r].id;
    }
    var n = idx + dir;
    if (n < 0 || n >= list.length) {
      if (state.repeat !== 'all') return null;
      n = (n + list.length) % list.length;
    }
    return list[n].id;
  }

  function next() {
    if (state.queue.length) return playSong(state.queue.shift());
    var id = neighbour(1);
    if (id) playSong(id);
    else {
      state.playing = false;
      state.elapsed = 0;
      render();
    }
  }

  function prev() {
    if (state.elapsed > 3 || !state.current) {
      state.elapsed = 0;
      render();
      return;
    }
    var id = neighbour(-1);
    if (id) playSong(id);
    else {
      state.elapsed = 0;
      render();
    }
  }

  // Simulated playback clock: one tick per second.
  setInterval(function () {
    var s = songById(state.current);
    if (!state.playing || !s) return;
    state.elapsed += 1;
    if (state.elapsed >= s.seconds) {
      if (state.repeat === 'one') state.elapsed = 0;
      else return next();
    }
    updateProgress();
  }, 1000);

  // Likes, queue, playlists

  function toggleLike(id) {
    if (state.liked[id]) delete state.liked[id];
    else state.liked[id] = true;
    render();
  }

  function queueAdd(id, front) {
    if (front) state.queue.unshift(id);
    else state.queue.push(id);
    render();
  }

  function setView(view) {
    state.view = view;
    render();
  }

  function setNote(msg) {
    state.note = msg;
    renderSongs();
  }

  function createPlaylist(name) {
    setNote('Saving playlist...');
    return delay(400).then(function () {
      var p = { id: 'p' + Date.now(), name: name, songIds: [] };
      state.playlists.push(p);
      state.note = '';
      state.view = 'playlist:' + p.id;
      render();
    });
  }

  function deletePlaylist() {
    var pl = findPlaylist();
    if (!pl || !window.confirm('Delete playlist "' + pl.name + '"?')) return;
    setNote('Deleting playlist...');
    delay(300).then(function () {
      state.playlists = state.playlists.filter(function (p) { return p.id !== pl.id; });
      state.note = '';
      state.view = 'library';
      render();
    });
  }

  function addToPlaylist(plId, songId) {
    var p = state.playlists.find(function (x) { return x.id === plId; });
    if (!p) return;
    if (p.songIds.indexOf(songId) === -1) p.songIds.push(songId);
    render();
  }

  function removeFromPlaylist(songId) {
    var pl = findPlaylist();
    if (!pl) return;
    pl.songIds = pl.songIds.filter(function (id) { return id !== songId; });
    render();
  }

  // Event wiring

  document.addEventListener('click', function (e) {
    var viewBtn = e.target.closest('[data-view]');
    if (viewBtn) return setView(viewBtn.dataset.view);

    var btn = e.target.closest('[data-action]');
    if (!btn) return;
    var id = btn.dataset.id;
    var act = btn.dataset.action;
    if (act === 'play') playSong(id);
    else if (act === 'like') toggleLike(id);
    else if (act === 'queue') queueAdd(id, false);
    else if (act === 'playnext') queueAdd(id, true);
    else if (act === 'dequeue') {
      state.queue.splice(Number(btn.dataset.index), 1);
      render();
    } else if (act === 'remove') removeFromPlaylist(id);
  });

  els.songs.addEventListener('change', function (e) {
    var sel = e.target;
    if (sel.dataset.action !== 'add' || !sel.value) return;
    addToPlaylist(sel.value, sel.dataset.id);
  });

  document.getElementById('play-btn').addEventListener('click', togglePlay);
  document.getElementById('next-btn').addEventListener('click', next);
  document.getElementById('prev-btn').addEventListener('click', prev);
  document.getElementById('shuffle-btn').addEventListener('click', function () {
    state.shuffle = !state.shuffle;
    render();
  });
  document.getElementById('repeat-btn').addEventListener('click', function () {
    state.repeat = { off: 'all', all: 'one', one: 'off' }[state.repeat];
    render();
  });
  els.like.addEventListener('click', function () {
    if (state.current) toggleLike(state.current);
  });
  els.seek.addEventListener('input', function () {
    if (!songById(state.current)) return;
    state.elapsed = Number(els.seek.value);
    updateProgress();
  });
  document.getElementById('clear-queue').addEventListener('click', function () {
    state.queue = [];
    render();
  });
  els.deletePl.addEventListener('click', deletePlaylist);
  els.search.addEventListener('input', function () {
    state.query = els.search.value;
    render();
  });
  document.getElementById('new-playlist-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var input = document.getElementById('new-playlist-name');
    var name = input.value.trim();
    if (!name) return;
    input.value = '';
    createPlaylist(name);
  });
  document.addEventListener('keydown', function (e) {
    if (e.code === 'Space' && e.target === document.body) {
      e.preventDefault();
      togglePlay();
    }
  });

  // Start: show the loading state, then fetch the data.
  render();
  api.load().then(function (data) {
    state.songs = data.songs;
    state.liked = {};
    data.liked.forEach(function (id) { state.liked[id] = true; });
    state.playlists = data.playlists;
    state.loading = false;
    render();
  });
})();
