/* "Anladım mı?" oyunları: dokunarak oynanır; süre, puan ya da kırmızı çarpı yoktur.
   Her seçimin açıklaması gösterilir, yanlış seçim de öğretir ve her zaman yeniden denenebilir.
   İlerleme yalnızca bu cihazda (localStorage) tutulur. Betik yoksa her oyunun cevabı <details> içinde görünür. */
(function () {
  var box = document.querySelector('.anladim');
  if (!box) return;
  document.documentElement.classList.add('games-js');
  var games = Array.prototype.slice.call(box.querySelectorAll('.game'));
  var key = 'games:' + box.dataset.lesson;
  var saved = [];
  try { saved = JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) { saved = []; }
  var dots = box.querySelectorAll('.anladim-dots i');
  var txt = box.querySelector('.anladim-txt');
  var doneBox = box.querySelector('.anladim-done');

  function why(el) { var w = el.querySelector('.why'); return w ? w.innerHTML : ''; }
  function say(fb, tone, lead, body, extra) {
    fb.className = fb.className.replace(/\s*tone-\w+/g, '') + ' tone-' + tone;
    fb.innerHTML = '<b>' + lead + '</b> ' + body + (extra ? ' <span class="fb-extra">' + extra + '</span>' : '');
  }
  function progress(celebrate) {
    var n = games.filter(function (g) { return g.classList.contains('is-done'); }).length;
    for (var i = 0; i < dots.length; i++) dots[i].classList.toggle('on', i < n);
    txt.textContent = 'Tamamlanan: ' + n + ' / ' + games.length;
    if (n === games.length) {
      if (doneBox.hidden) { doneBox.hidden = false; if (celebrate) doneBox.classList.add('is-new'); }
    }
  }
  function finish(game, i, celebrate) {
    if (game.classList.contains('is-done')) return;
    game.classList.add('is-done');
    if (saved.indexOf(i) < 0) { saved.push(i); try { localStorage.setItem(key, JSON.stringify(saved)); } catch (e) {} }
    progress(celebrate);
  }

  games.forEach(function (game, gi) {
    var type = game.dataset.game;

    if (type === 'choice') {
      var fb = game.querySelector('.game-fb');
      var opts = Array.prototype.slice.call(game.querySelectorAll('.opt'));
      opts.forEach(function (o) {
        o.addEventListener('click', function () {
          opts.forEach(function (x) { x.classList.remove('picked'); x.setAttribute('aria-pressed', 'false'); });
          o.classList.add('picked', 'seen');
          o.setAttribute('aria-pressed', 'true');
          var g = o.dataset.grade;
          if (g === 'best') {
            say(fb, 'best', 'Evet!', why(o));
            opts.forEach(function (x) { if (x !== o) x.classList.add('dim'); });
            finish(game, gi, true);
          } else if (g === 'ok') {
            say(fb, 'ok', 'Olabilir.', why(o), 'Daha iyisi var mı, bir daha bakın.');
          } else {
            say(fb, 'no', 'Pek değil.', why(o), 'Başka bir seçeneği deneyin.');
          }
        });
      });
    }

    if (type === 'sort') {
      var items = Array.prototype.slice.call(game.querySelectorAll('.sort-item'));
      items.forEach(function (it) {
        var fbi = it.querySelector('.sort-fb');
        var picks = Array.prototype.slice.call(it.querySelectorAll('.sort-pick'));
        picks.forEach(function (b) {
          b.addEventListener('click', function () {
            if (it.classList.contains('is-right')) return;
            if (b.dataset.pick === it.dataset.bin) {
              it.classList.remove('is-retry');
              it.classList.add('is-right');
              b.classList.add('chosen');
              say(fbi, 'best', 'Doğru.', why(it));
              // Düğmeler kapanmadan önce odağı sıradaki cümleye taşı; klavye kullanan sayfanın başına düşmesin
              var nextItem = items.filter(function (x) { return !x.classList.contains('is-right'); })[0];
              if (nextItem) nextItem.querySelector('.sort-pick').focus();
              else { fbi.setAttribute('tabindex', '-1'); fbi.focus(); }
              picks.forEach(function (x) { x.disabled = true; });
              if (!nextItem) finish(game, gi, true);
            } else {
              it.classList.remove('is-retry'); void it.offsetWidth; it.classList.add('is-retry');
              say(fbi, 'ok', 'Bir daha düşünün.', 'Bu cümle öbür tarafa daha uygun olabilir.');
            }
          });
        });
      });
    }

    if (type === 'order') {
      var slots = game.querySelector('.order-slots');
      var pool = Array.prototype.slice.call(game.querySelectorAll('.order-pick'));
      var fbo = game.querySelector('.game-fb');
      var next = 0, n = Number(game.dataset.n);
      pool.forEach(function (b) {
        b.addEventListener('click', function () {
          if (Number(b.dataset.pos) === next) {
            var li = document.createElement('li');
            li.textContent = b.textContent;
            slots.appendChild(li);
            b.hidden = true;
            next += 1;
            fbo.innerHTML = '';
            var rest = pool.filter(function (x) { return !x.hidden; });
            if (next === n) { say(fbo, 'best', 'Harika, sıra doğru!', 'Bu sırayı evde de aynı şekilde kullanabilirsiniz.'); finish(game, gi, true); }
            else if (rest[0]) rest[0].focus();
          } else {
            b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge');
            say(fbo, 'ok', 'Bu adım biraz sonra geliyor.', 'Önce hangisi yapılır, bir daha bakın.');
          }
        });
      });
    }

    if (saved.indexOf(gi) >= 0) {
      game.classList.add('is-done', 'was-done');
      var mark = document.createElement('p');
      mark.className = 'game-again';
      mark.textContent = 'Bunu daha önce tamamladınız. İsterseniz yeniden oynayabilirsiniz.';
      game.querySelector('.game-q').insertAdjacentElement('afterend', mark);
    }
  });
  progress(false);
})();
