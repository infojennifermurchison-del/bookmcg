// Shared engine for the member tools that do their work in the browser.
// Each page calls RISE.tool({...}) with its questions and a build() function.
// Nothing here talks to a server or an AI. Answers stay in this browser.
//
// Field types: text, area, money, num, pct, date, select, choice, checks, rows, codes
//   req        message shown when it is empty       show(v)  hide the field unless true
//   min, max   limits for numbers                   def      starting value (or a function)
//              rows: def may return a list of rows
//   own        choice/checks: label for a "my own words" option
// build(v, x) gets clean values (numbers as numbers, blank numbers as null) and returns
//   {error, field}                       stop and point at a field, or
//   {sections:[{title, step, doc, screen, blocks:[...]}]}
//     doc: the part a client sees. When a tool has one, only it is printed or copied.
//     screen: never printed or copied.
//   blocks: ["p",text] ["h",text] ["big",label,value] ["list",items,"ol"|"boxes"]
//           ["table",head,rows,{total:true}] ["kv",rows] ["note",title,items] ["say",label,text]
//           ["prompt",text] or ["prompt",text,button label,message after copying] for words that are not for an AI
//           ["link",label,href]  a button to another tool. It is never printed or copied.
(function(){
"use strict";
var $ = function(id){ return document.getElementById(id); };
function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
/* "$1,250.50" becomes 1250.5. Anything that is not a plain number becomes NaN. */
function num(s){
  s = String(s == null ? "" : s).trim().replace(/^\$\s*/, "").replace(/\s*%$/, "");
  if(s === "") return null;
  if(!/^(\d+|\d{1,3}(,\d{3})+)?(\.\d*)?$/.test(s) || s === ".") return NaN;
  return parseFloat(s.replace(/,/g, ""));
}
function cents(n){ return Math.round((n + Number.EPSILON) * 100) / 100; }
function money(n, whole){ var d = whole ? 0 : 2; return "$" + Math.abs(n).toLocaleString("en-US", {minimumFractionDigits:d, maximumFractionDigits:d}); }
function pct(n){ return (Math.round(n * 10) / 10).toLocaleString("en-US") + "%"; }
function lines(s){ return String(s || "").split(/\n/).map(function(x){ return x.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim(); }).filter(Boolean); }
function dot(s){ s = String(s || "").trim(); return !s || /[.!?]["']?$/.test(s) ? s : s + "."; }
function bare(s){ return String(s || "").trim().replace(/[.\s]+$/, ""); }
function plural(n, one, many){ return n.toLocaleString("en-US") + " " + (n === 1 ? one : many || one + "s"); }
function today(){ var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
function day(s, add){ var p = String(s || "").split("-").map(Number); if(p.length !== 3 || !p[0]) return ""; var d = new Date(p[0], p[1] - 1, p[2] + (add || 0)); return d.toLocaleDateString("en-US", {year:"numeric", month:"long", day:"numeric"}); }

/* What the member already typed in another tool on this device, or null. Read only. Use it inside def. */
function saved(key){ try { var s = JSON.parse(localStorage.getItem("rise_" + key + "_v1")); return s && s.v || null; } catch(e){ return null; } }

/* Goes at the end of every prompt, so the member's AI does not make things up. */
var RULES = "Rules:\n1. Use only what I gave you. Do not make up statistics, testimonials, results, prices, credentials, or stories.\n2. Mark every guess with (check this) so I know to confirm it with real people.\n3. If something is missing, ask me up to three questions before you start.\n4. Do not promise or guarantee results.\n5. Write in plain, warm words at a fifth grade reading level.";

function tool(T){
  var KEY = "rise_" + T.key + "_v1", fields = [], byId = {}, shown = null;
  T.steps.forEach(function(s){ s.fields.forEach(function(f){ fields.push(f); byId[f.id] = f; }); });
  function start(f){ var d = typeof f.def === "function" ? f.def() : f.def; return f.type === "rows" ? (Array.isArray(d) && d.length ? d : Array.from({length:f.start || 1}, function(){ return {}; })) : f.type === "checks" || f.type === "codes" ? [] : d == null ? "" : String(d); }
  function blank(){ var s = {v:{}, out:false}; fields.forEach(function(f){ s.v[f.id] = start(f); }); return s; }
  var state = blank();
  try {
    var saved = JSON.parse(localStorage.getItem(KEY));
    if(saved && saved.v) fields.forEach(function(f){ var a = saved.v[f.id], b = state.v[f.id]; if(a != null && Array.isArray(a) === Array.isArray(b)) state.v[f.id] = a; if(saved.v[f.id + "_own"]) state.v[f.id + "_own"] = saved.v[f.id + "_own"]; });
    if(saved) state.out = saved.out;
  } catch(e){}
  function save(){ try { localStorage.setItem(KEY, JSON.stringify(state)); } catch(e){} }

  document.title = T.title + " | RISEhigHER Network";
  document.body.innerHTML = '<div class="wrap"><header class="masthead">'+
    '<p class="no-print" style="margin:0 0 8px;font-size:15px"><a href="/members" style="color:var(--blue);font-weight:600">Back to my tools</a></p>'+
    '<div class="brand">RISEhigHER Network</div><h1>'+esc(T.title)+'</h1><p>'+esc(T.intro)+'</p><p class="print-only" id="printDate"></p>'+
    '<div class="howto no-print"><b>How this works</b><ol>'+T.how.map(function(h){ return '<li>'+esc(h)+'</li>'; }).join("")+'</ol></div><hr class="lemon"></header>'+
    '<main><form id="form" class="no-print" novalidate></form><div id="out" class="out" tabindex="-1"></div></main>'+
    '<p class="foot-note"><span class="v">'+esc(T.verse[0])+'</span> '+esc(T.verse[1])+'<br><span class="no-print">Your answers save on this device only. <a href="#" id="clear">Start over</a><br>'+
    '<a href="/privacy">Privacy</a> &nbsp;·&nbsp; <a href="#" id="signOut">Sign out</a> &nbsp;·&nbsp; </span>RISEhigHER Network by <a href="/">Murchison Consulting Group</a></p></div>';

  function control(f, id, val, attrs){
    var a = ' id="'+id+'" '+attrs+' aria-describedby="'+id+'_e"', ph = f.ph ? ' placeholder="'+esc(f.ph)+'"' : "";
    if(f.type === "area") return '<textarea'+a+ph+' maxlength="'+(f.len || 2000)+'"'+(f.tall ? ' style="min-height:'+f.tall+'px"' : "")+'>'+esc(val)+'</textarea>';
    if(f.type === "select") return '<select'+a+'><option value="">Choose one</option>'+f.options.map(function(o){ var k = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o; return '<option value="'+esc(k)+'"'+(String(val) === String(k) ? " selected" : "")+'>'+esc(t)+'</option>'; }).join("")+'</select>';
    if(f.type === "date") return '<input type="date"'+a+' value="'+esc(val)+'">';
    if(f.type === "money" || f.type === "num" || f.type === "pct"){
      var i = '<input type="text" inputmode="decimal" autocomplete="off" maxlength="16"'+a+ph+' value="'+esc(val)+'">';
      return '<div class="unit">'+(f.type === "money" ? "<span>$</span>" : "")+i+(f.type === "pct" ? "<span>%</span>" : f.unit ? "<span>"+esc(f.unit)+"</span>" : "")+'</div>';
    }
    return '<input type="text"'+a+ph+' maxlength="'+(f.len || 300)+'" value="'+esc(val)+'">';
  }
  function labelText(f){ return esc(f.label)+(f.req || f.need ? "" : ' <span class="opt">Optional</span>'); }
  function field(f){
    var v = state.v[f.id], h = f.hint ? '<p class="fh">'+esc(f.hint)+'</p>' : "", e = '<p class="err" id="'+f.id+'_e"></p>';
    if(f.type === "choice" || f.type === "checks"){
      var t = f.type === "choice" ? "radio" : "checkbox", on = function(k){ return Array.isArray(v) ? v.indexOf(k) > -1 : v === k; };
      var opts = f.options.map(function(o, i){ var k = String(i); return '<label class="ch"><input type="'+t+'" name="'+f.id+'" value="'+k+'"'+(on(k) ? " checked" : "")+'><span>'+esc(o.t || o)+'</span></label>'; });
      if(f.own) opts.push('<label class="ch"><input type="'+t+'" name="'+f.id+'" value="own"'+(on("own") ? " checked" : "")+'><span>'+esc(f.own)+'</span></label><div class="own'+(on("own") ? "" : " hide")+'"><input type="text" id="'+f.id+'_own" data-own="'+f.id+'" maxlength="300" aria-label="'+esc(f.own)+'" value="'+esc(state.v[f.id + "_own"] || "")+'"></div>');
      return '<fieldset><legend>'+labelText(f)+'</legend>'+h+opts.join("")+'</fieldset>'+e;
    }
    if(f.type === "rows"){
      return '<span class="lab">'+labelText(f)+'</span>'+h+v.map(function(r, i){
        return '<div class="rowbox"><div class="rowtop"><b>'+esc(f.each)+' '+(i + 1)+'</b>'+(v.length > 1 ? '<button type="button" class="x" data-del="'+f.id+'" data-i="'+i+'" aria-label="Remove '+esc(f.each)+' '+(i + 1)+'">&times;</button>' : "")+'</div>'+
          f.cols.map(function(c){ var id = f.id+"_"+i+"_"+c.id; return '<div class="f" style="margin-top:6px"><label for="'+id+'">'+labelText(c)+'</label>'+control(c, id, r[c.id] == null ? "" : r[c.id], 'data-row="'+f.id+'" data-i="'+i+'" data-c="'+c.id+'"')+'<p class="err" id="'+id+'_e"></p></div>'; }).join("")+'</div>';
      }).join("")+(v.length < f.max ? '<button type="button" class="ghost-btn" data-add="'+f.id+'">Add another</button>' : "")+e;
    }
    if(f.type === "codes"){
      return '<label for="'+f.id+'_q">'+labelText(f)+'</label>'+h+'<input type="text" id="'+f.id+'_q" data-q="'+f.id+'" placeholder="'+esc(f.ph)+'" autocomplete="off"><div id="'+f.id+'_list"></div>'+e;
    }
    return '<label for="'+f.id+'">'+labelText(f)+'</label>'+h+control(f, f.id, v, 'data-f="'+f.id+'"')+e;
  }
  function paintCodes(f){
    var q = $(f.id+"_q").value.toLowerCase().split(/[^a-z0-9]+/).filter(function(w){ return w.length > 1 && ["and","the","for","of","or","to","in","my"].indexOf(w) < 0; });
    var picked = state.v[f.id], hit = q.length ? f.list.map(function(c){
      var words = (c[0]+" "+c[1]+" "+c[2]).toLowerCase().split(/[^a-z0-9]+/);
      return {c:c, n:q.filter(function(w){ return words.some(function(x){ return x.indexOf(w) === 0 || (x.length > 3 && w.indexOf(x) === 0); }); }).length};
    }).filter(function(x){ return x.n; }).sort(function(a, b){ return b.n - a.n; }).slice(0, 12).map(function(x){ return x.c; }) : [];
    var chosen = f.list.filter(function(c){ return picked.indexOf(c[0]) > -1; });
    var box = function(c){ return '<label class="ch"><input type="checkbox" data-code="'+f.id+'" value="'+c[0]+'"'+(picked.indexOf(c[0]) > -1 ? " checked" : "")+'><span><b>'+c[0]+'</b> '+esc(c[1])+'</span></label>'; };
    $(f.id+"_list").innerHTML = (chosen.length ? '<div class="picked"><b>You picked</b>'+chosen.map(box).join("")+'</div>' : "")+
      (q.length ? (hit.length ? '<div class="picks" role="group" aria-label="Matches">'+hit.map(box).join("")+'</div>' : '<p class="fh" style="margin-top:8px">Nothing on our short list matches. Try another word, or look it up on the official site and type it below.</p>') : "");
  }
  function paintForm(){
    $("form").innerHTML = T.steps.map(function(s, i){
      return '<section class="card" data-step="'+i+'"><div class="step">Step '+(i + 1)+'</div><h2>'+esc(s.title)+'</h2>'+(s.hint ? '<p class="hint">'+esc(s.hint)+'</p>' : "")+
        s.fields.map(function(f){ return '<div class="f" id="wrap_'+f.id+'">'+field(f)+'</div>'; }).join("")+
        (i === T.steps.length - 1 ? '<div class="btn-row"><button type="submit" id="go" class="btn-primary">'+esc(T.button)+'</button></div><p class="msg" id="msg" role="status" aria-live="polite"></p><p class="small">'+esc(T.small || "Your answers stay on this device. Nothing is sent anywhere.")+'</p>' : "")+'</section>';
    }).join("");
    fields.forEach(function(f){ if(f.type === "codes") paintCodes(f); });
    paintShow();
  }
  function repaint(id, focus){ $("wrap_"+id).innerHTML = field(byId[id]); if(focus && $(focus)) $(focus).focus(); }
  function visible(f){ return !f.show || f.show(state.v); }
  function paintShow(){ fields.forEach(function(f){ $("wrap_"+f.id).classList.toggle("hide", !visible(f)); }); }
  function paintStale(){ var s = $("stale"); if(s) s.classList.toggle("hide", shown === JSON.stringify(state.v)); }
  function changed(){ save(); paintShow(); paintStale(); }

  /* Checks every answer and turns it into clean values. Stops at the first problem. */
  function read(){
    var v = {}, bad = null;
    function fail(field, focus, text){ if(!bad) bad = {field:field, focus:focus, text:text}; }
    function one(f, raw, id, top){
      if(f.type === "money" || f.type === "num" || f.type === "pct"){
        var n = num(raw);
        if(n !== n){ fail(top, id, "Use numbers only here, like 25 or 1,250.50."); return null; }
        if(n === null){ if(f.req) fail(top, id, f.req); return null; }
        if(f.min != null && n < f.min) fail(top, id, f.low || "This needs to be "+f.min+" or more.");
        if(f.max != null && n > f.max) fail(top, id, f.high || "This needs to be "+f.max.toLocaleString("en-US")+" or less.");
        return n;
      }
      raw = String(raw == null ? "" : raw).trim();
      if(!raw && f.req) fail(top, id, f.req);
      return raw;
    }
    fields.forEach(function(f){
      var raw = state.v[f.id];
      if(!visible(f)){ v[f.id] = f.type === "rows" || f.type === "checks" || f.type === "codes" ? [] : f.type === "money" || f.type === "num" || f.type === "pct" ? null : ""; return; }
      if(f.type === "rows"){
        v[f.id] = [];
        raw.forEach(function(r, i){
          if(!f.cols.some(function(c){ return c.def == null && String(r[c.id] || "").trim(); })) return;
          var o = {}; f.cols.forEach(function(c){ o[c.id] = one(c, r[c.id], f.id+"_"+i+"_"+c.id, f.id); }); v[f.id].push(o);
        });
        if(f.req && v[f.id].length < (f.least || 1)) fail(f.id, f.id+"_"+Math.min(v[f.id].length, raw.length - 1)+"_"+f.cols[0].id, f.req);
      } else if(f.type === "choice" || f.type === "checks"){
        var own = String(state.v[f.id + "_own"] || "").trim(), list = (Array.isArray(raw) ? raw : raw === "" ? [] : [raw]);
        var words = list.map(function(k){ return k === "own" ? own : f.options[+k] && (f.options[+k].v || f.options[+k]); }).filter(Boolean);
        if(list.indexOf("own") > -1 && !own) fail(f.id, f.id+"_own", "Type your own answer, or pick another one.");
        else if(f.req && !words.length) fail(f.id, null, f.req);
        v[f.id] = f.type === "checks" ? words : words[0] || "";
      } else if(f.type === "codes"){
        v[f.id] = f.list.filter(function(c){ return raw.indexOf(c[0]) > -1; });
        if(f.req && !raw.length) fail(f.id, f.id+"_q", f.req);
      } else v[f.id] = one(f, raw, f.id, f.id);
    });
    return {v:v, bad:bad};
  }
  function clearErr(){ document.querySelectorAll(".bad").forEach(function(x){ x.classList.remove("bad"); }); document.querySelectorAll(".err").forEach(function(x){ x.textContent = ""; }); $("msg").textContent = ""; }
  function point(b){
    var w = $("wrap_"+b.field), e = (b.focus && $(b.focus+"_e")) || $(b.field+"_e"), t = (b.focus && $(b.focus)) || w.querySelector("input,textarea,select");
    (e.parentNode || w).classList.add("bad"); e.textContent = b.text; $("msg").textContent = "One answer needs a fix before we can go on.";
    if(t) t.focus({preventScroll:true}); w.scrollIntoView({block:"center"}); if(t) t.scrollIntoView({block:"center"});
  }
  function run(jump){
    clearErr();
    var r = read(), res = r.bad ? null : T.build(r.v);
    if(r.bad || res.error){ if(jump) point(r.bad || {field:res.field, focus:res.field, text:res.error}); else { state.out = false; } return; }
    state.out = true; shown = JSON.stringify(state.v); save(); render(res);
    if(jump){ $("out").focus({preventScroll:true}); $("out").scrollIntoView({behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth"}); }
  }

  function html(b, forCopy){
    var br = function(s){ return esc(s).replace(/\n/g, "<br>"); };
    switch(b[0]){
      case "p": return '<p>'+br(b[1])+'</p>';
      case "h": return '<h3 class="sub">'+esc(b[1])+'</h3>';
      case "big": return forCopy ? '<p><b>'+esc(b[1])+': '+esc(b[2])+'</b></p>' : '<div class="big"><div class="l">'+esc(b[1])+'</div><div class="n">'+esc(b[2])+'</div></div>';
      case "list": var tag = b[2] === "ol" ? "ol" : "ul"; return '<'+tag+(b[2] === "boxes" ? ' class="boxes"' : "")+'>'+b[1].map(function(x){ return '<li>'+(b[2] === "boxes" ? '<span>'+(forCopy ? "☐ " : "")+br(x)+'</span>' : br(x))+'</li>'; }).join("")+'</'+tag+'>';
      case "kv": return '<dl class="facts">'+b[1].filter(function(r){ return r[1]; }).map(function(r){ return forCopy ? '<p><b>'+esc(r[0])+':</b> '+br(r[1])+'</p>' : '<div><dt>'+esc(r[0])+'</dt><dd>'+br(r[1])+'</dd></div>'; }).join("")+'</dl>';
      case "table": var n = b[3] || {}, right = function(i){ return i && !n.left ? ' class="r"' : ""; };
        return '<div class="tw"><table'+(forCopy ? ' border="1"' : "")+'>'+(b[1] ? '<thead><tr>'+b[1].map(function(c, i){ return '<th'+right(i)+'>'+esc(c)+'</th>'; }).join("")+'</tr></thead>' : "")+'<tbody>'+b[2].map(function(r, k){ return '<tr'+(n.total && k === b[2].length - 1 ? ' class="total"' : "")+'>'+r.map(function(c, i){ return '<td'+right(i)+'>'+br(c)+'</td>'; }).join("")+'</tr>'; }).join("")+'</tbody></table></div>';
      case "note": return '<div class="note"><p class="nt">'+esc(b[1])+'</p><ul>'+b[2].map(function(x){ return '<li>'+br(x)+'</li>'; }).join("")+'</ul></div>';
      case "link": return forCopy ? "" : '<div class="btn-row no-print"><a class="btn-quiet" style="text-align:center;text-decoration:none" href="'+esc(b[2])+'">'+esc(b[1])+'</a></div>';
      case "say": return '<p class="say"><b>'+esc(b[1])+'</b>'+br(b[2])+'</p>';
      case "prompt": return forCopy ? '<p>'+br(b[1])+'</p>' : '<div class="prompt'+(b[2] ? " full" : "")+'" tabindex="0">'+esc(b[1])+'</div><div class="btn-row no-print"><button type="button" class="btn-quiet" data-act="prompt">'+esc(b[2] || "Copy the prompt")+'</button></div><p class="msg no-print" role="status" aria-live="polite"></p>';
    }
    return "";
  }
  function plain(b){
    switch(b[0]){
      case "link": return "";
      case "h": return "\n"+b[1].toUpperCase();
      case "big": return b[1]+": "+b[2];
      case "list": return b[1].map(function(x, i){ return (b[2] === "ol" ? (i + 1)+". " : b[2] === "boxes" ? "☐ " : "• ")+x; }).join("\n");
      case "kv": return b[1].filter(function(r){ return r[1]; }).map(function(r){ return r[0]+": "+r[1]; }).join("\n");
      case "table": return (b[1] ? [b[1]] : []).concat(b[2]).map(function(r){ return r.join(" | "); }).join("\n");
      case "note": return b[1]+"\n"+b[2].map(function(x){ return "• "+x; }).join("\n");
      case "say": return b[1]+": "+b[2];
      default: return b[1];
    }
  }
  var live = [];
  function render(res){
    live = res.sections; var isDoc = live.some(function(s){ return s.doc; });
    live.forEach(function(s){ s.keep = !s.screen && (!isDoc || s.doc); });
    document.body.classList.toggle("isdoc", isDoc);
    var last = live.reduce(function(a, s, i){ return s.keep ? i : a; }, 0);
    $("out").innerHTML = '<div class="note hide no-print" id="stale"><p>You changed your answers. Press the button above to update this.</p></div>'+
      live.map(function(s, i){
        return '<section class="card'+(s.doc ? " doc" : "")+(s.keep ? "" : " no-print")+'" data-s="'+i+'">'+(s.step ? '<div class="step no-print">'+esc(s.step)+'</div>' : "")+(s.title ? '<h2>'+esc(s.title)+'</h2>' : "")+s.blocks.filter(Boolean).map(function(b){ return html(b); }).join("")+
          (i === last ? '<div class="btn-row no-print"><button type="button" class="btn-quiet" data-act="copy">Copy</button><button type="button" class="btn-quiet" data-act="pdf">Save as PDF</button></div><p class="msg no-print" id="copyMsg" role="status" aria-live="polite"></p>' : "")+'</section>';
      }).join("");
  }
  function put(rich, text, done, fail){
    var old = function(){
      var t = document.createElement("textarea"); t.value = text; t.style.cssText = "position:fixed;top:0;opacity:0"; document.body.appendChild(t); t.select();
      var ok = false; try { ok = document.execCommand("copy"); } catch(e){} t.remove(); (ok ? done : fail)();
    };
    if(!navigator.clipboard) return old();
    var go = rich && window.ClipboardItem ? navigator.clipboard.write([new ClipboardItem({"text/html":new Blob([rich],{type:"text/html"}), "text/plain":new Blob([text],{type:"text/plain"})})]).catch(function(){ return navigator.clipboard.writeText(text); }) : navigator.clipboard.writeText(text);
    go.then(done, old);
  }

  var form = $("form");
  form.addEventListener("submit", function(e){ e.preventDefault(); run(true); });
  form.addEventListener("input", function(e){
    var d = e.target.dataset;
    if(d.f) state.v[d.f] = e.target.value;
    else if(d.row) state.v[d.row][+d.i][d.c] = e.target.value;
    else if(d.own) state.v[d.own + "_own"] = e.target.value;
    else if(d.q){ paintCodes(byId[d.q]); return; }
    else return;
    changed();
  });
  form.addEventListener("change", function(e){
    var t = e.target, id = t.name;
    if(t.dataset.code){
      var list = state.v[t.dataset.code].filter(function(c){ return c !== t.value; }); if(t.checked) list.push(t.value);
      state.v[t.dataset.code] = list; paintCodes(byId[t.dataset.code]);
      var again = form.querySelector('[data-code="'+t.dataset.code+'"][value="'+t.value+'"]') || $(t.dataset.code+"_q"); again.focus({preventScroll:true}); changed(); return;
    }
    if(t.type !== "radio" && t.type !== "checkbox") return;
    if(t.type === "radio") state.v[id] = t.value;
    else state.v[id] = Array.from(form.querySelectorAll('input[name="'+id+'"]:checked')).map(function(x){ return x.value; });
    var own = $(id+"_own"); if(own){ var on = [].concat(state.v[id]).indexOf("own") > -1; own.parentNode.classList.toggle("hide", !on); if(on && t.value === "own") own.focus(); }
    changed();
  });
  form.addEventListener("click", function(e){
    var b = e.target.closest("button"); if(!b) return;
    if(b.dataset.add){ var f = byId[b.dataset.add]; state.v[f.id].push({}); repaint(f.id, f.id+"_"+(state.v[f.id].length - 1)+"_"+f.cols[0].id); changed(); }
    if(b.dataset.del){ state.v[b.dataset.del].splice(+b.dataset.i, 1); repaint(b.dataset.del, b.dataset.del+"_0_"+byId[b.dataset.del].cols[0].id); changed(); }
  });
  $("out").addEventListener("click", function(e){
    var b = e.target.closest("button"); if(!b) return;
    if(b.dataset.act === "pdf"){ $("printDate").textContent = day(today()); window.print(); return; }
    var msg = b.closest(".btn-row").nextElementSibling, no = function(){ msg.textContent = "Your browser blocked the copy. Select the words and copy them by hand."; };
    if(b.dataset.act === "prompt"){
      var s = live[+b.closest("[data-s]").dataset.s], p = s.blocks.filter(function(x){ return x && x[0] === "prompt"; }), i = Array.from(b.closest("[data-s]").querySelectorAll('[data-act="prompt"]')).indexOf(b);
      put(null, p[i][1], function(){ msg.textContent = p[i][3] || "Copied. Paste it into ChatGPT, Claude, Gemini, or whichever AI you use."; }, no);
    } else {
      var keep = live.filter(function(s){ return s.keep; });
      put(keep.map(function(s){ return (s.title ? '<h2>'+esc(s.title)+'</h2>' : "")+s.blocks.filter(Boolean).map(function(x){ return html(x, true); }).join(""); }).join(""),
        keep.map(function(s){ return (s.title ? s.title.toUpperCase()+"\n" : "")+s.blocks.filter(Boolean).map(plain).join("\n"); }).join("\n\n"),
        function(){ msg.textContent = "Copied. Paste it into an email or a Google Doc."; }, no);
    }
  });
  /* Two taps to start over, so a stray thumb does not erase the work. */
  $("clear").addEventListener("click", function(e){
    e.preventDefault(); var l = $("clear");
    if(l.dataset.sure){ delete l.dataset.sure; l.textContent = "Start over"; state = blank(); save(); shown = null; $("out").innerHTML = ""; document.body.classList.remove("isdoc"); paintForm(); window.scrollTo(0, 0); }
    else { l.dataset.sure = "1"; l.textContent = "Tap again to erase everything here"; setTimeout(function(){ if(l.dataset.sure){ delete l.dataset.sure; l.textContent = "Start over"; } }, 5000); }
  });
  $("signOut").addEventListener("click", function(e){ e.preventDefault(); fetch("/api/rise", {method:"POST", headers:{"Content-Type":"application/json"}, body:'{"signout":true}'}).then(function(){ location.reload(); }); });
  paintForm(); if(state.out) run(false);
}
window.RISE = {tool:tool, money:money, pct:pct, cents:cents, lines:lines, dot:dot, bare:bare, plural:plural, today:today, day:day, RULES:RULES, saved:saved};
})();
