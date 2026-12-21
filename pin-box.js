/* 🔒 خانة الرقم السري جوه الصفحة — بدل نافذة prompt() بتاعة المتصفح،
   اللي مبتظهرش في بعض المتصفحات (زي المتصفح اللي جوه تطبيق Claude على الآيفون).
   pinBox({ title, msg, err }) → Promise بالرقم اللي اتكتب (أرقام إنجليزي)، أو '' لو اتلغى.
   لو الخانة مفتوحة بالفعل، أي طلب تاني بيستنى نفس الخانة (مفيش خانتين فوق بعض).
   الملف ده مفيهوش أي رقم سري — بيعرض الخانة بس، والتحقق زي ما هو على السيرفر. */
(function(){
  var cur = null;
  function digits(s){
    return String(s == null ? '' : s)
      .replace(/[\u0660-\u0669]/g, function(c){ return String(c.charCodeAt(0) - 0x660); })
      .replace(/[\u06F0-\u06F9]/g, function(c){ return String(c.charCodeAt(0) - 0x6F0); })
      .trim();
  }
  function style(){
    if (document.getElementById('pinBoxCss')) return;
    var s = document.createElement('style'); s.id = 'pinBoxCss';
    s.textContent =
      '.pinbox-wrap{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(10,14,20,.62);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}' +
      '.pinbox{width:100%;max-width:340px;box-sizing:border-box;background:var(--surface,var(--card,#fff));color:var(--ink,#14181f);border:1px solid var(--line,#d9dee6);border-radius:18px;padding:22px 18px 18px;box-shadow:0 18px 50px rgba(0,0,0,.35);font-family:inherit;text-align:center;direction:rtl}' +
      '.pinbox h2{margin:0 0 6px;font-size:19px;font-weight:700}' +
      '.pinbox p{margin:0 0 14px;font-size:14px;line-height:1.6;opacity:.8}' +
      '.pinbox input{display:block;width:100%;box-sizing:border-box;height:52px;border-radius:12px;border:1.5px solid var(--line,#c9d0da);background:var(--surface-2,var(--soft,#f4f6f9));color:inherit;font-size:24px;letter-spacing:6px;text-align:center;direction:ltr;outline:none;font-family:inherit}' +
      '.pinbox input:focus{border-color:var(--brand,#2563eb)}' +
      '.pinbox .pinbox-err{min-height:20px;margin:8px 0 4px;font-size:14px;color:var(--bad,#c0392b);font-weight:600}' +
      '.pinbox .pinbox-row{display:flex;gap:8px;margin-top:6px}' +
      '.pinbox button{flex:1;height:48px;border-radius:12px;font-size:16px;font-weight:700;font-family:inherit;cursor:pointer;border:1.5px solid var(--line,#c9d0da);background:transparent;color:inherit}' +
      '.pinbox button.pinbox-ok{flex:2;border-color:var(--brand,#2563eb);background:var(--brand,#2563eb);color:#fff}';
    (document.head || document.documentElement).appendChild(s);
  }
  function open(opts){
    style();
    var res, wrap = document.createElement('div');
    wrap.className = 'pinbox-wrap';
    wrap.innerHTML = '<form class="pinbox" role="dialog" aria-modal="true" aria-labelledby="pinBoxTitle" autocomplete="off" novalidate>' +
      '<h2 id="pinBoxTitle"></h2><p></p>' +
      '<input type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="الرقم السري">' +
      '<div class="pinbox-err" role="alert"></div>' +
      '<div class="pinbox-row"><button type="submit" class="pinbox-ok">دخول</button><button type="button" class="pinbox-no">إلغاء</button></div></form>';
    var form = wrap.querySelector('form'), inp = wrap.querySelector('input'), err = wrap.querySelector('.pinbox-err');
    wrap.querySelector('h2').textContent = opts.title || '🔒 الرقم السري';
    wrap.querySelector('p').textContent = opts.msg || 'اكتب الرقم السري علشان تفتح البيانات';
    var box = {
      promise: new Promise(function(r){ res = r; }),
      setErr: function(t){ err.textContent = t || ''; if (t){ inp.value = ''; try { inp.focus(); } catch (e) {} } }
    };
    box.setErr(opts.err || '');
    function done(v){
      if (cur !== box) return;
      cur = null;
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      res(v);
    }
    form.addEventListener('submit', function(e){
      e.preventDefault();
      var v = digits(inp.value);
      if (!v){ box.setErr('اكتب الرقم السري الأول'); return; }
      done(v);
    });
    wrap.querySelector('.pinbox-no').addEventListener('click', function(){ done(''); });
    inp.addEventListener('keydown', function(e){ if (e.key === 'Escape') done(''); });
    (document.body || document.documentElement).appendChild(wrap);
    setTimeout(function(){ try { inp.focus(); } catch (e) {} }, 30);
    return box;
  }
  window.pinBox = function(opts){
    opts = opts || {};
    if (cur){ if (opts.err) cur.setErr(opts.err); return cur.promise; }
    if (!document.body){
      return new Promise(function(r){ document.addEventListener('DOMContentLoaded', function(){ window.pinBox(opts).then(r); }); });
    }
    cur = open(opts);
    return cur.promise;
  };
})();
