(function () {
  "use strict";

  var $ = function (s) { return document.querySelector(s); };
  var AR = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/;

  var el = {
    body: document.body, stage: $("#stage"), scroller: $("#scroller"), thread: $("#thread"), input: $("#input"),
    send: $("#sendBtn"), mic: $("#micBtn"), recTime: $("#recTime"), jump: $("#jump"), history: $("#history"),
    browse: $("#browse"), secList: $("#secList"), browseSearch: $("#browseSearch"), suggest: $("#suggest"),
    greeting: $("#greeting"), tagline: $("#tagline"), uiBtn: $("#uiBtn"), uiLabel: $("#uiLabel"), uiMenu: $("#uiMenu"),
    sheet: $("#sheet"), sheetNum: $("#sheetNum"), sheetTitle: $("#sheetTitle"), sheetText: $("#sheetText"),
    toast: $("#toast"), toastMsg: $("#toastMsg"), toastAct: $("#toastAct"), banner: $("#banner"), setup: $("#setup")
  };

  var store = {
    get: function (k, d) { try { var v = localStorage.getItem("rpa." + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("rpa." + k, JSON.stringify(v)); } catch (e) {} }
  };

  var chats = store.get("chats", []);
  var curId = null;
  var secMap = new Map();
  var sections = [];
  var streaming = false;
  var ctrl = null;
  var stick = true;
  var rec = null;

  var A = '<a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a>';
  var T = {
    en: {
      tagline: "Your rights as a tenant, straight from the Act.", ph: "Ask about the Punjab Rented Premises Act",
      gm: "Good morning", ga: "Good afternoon", ge: "Good evening",
      newChat: "New chat", browse: "Browse the Act", searchPh: "Search sections", searchAria: "Search sections", browseTitle: "The Act, by section",
      back: "Back to chats", closeSb: "Close sidebar", openSb: "Open sidebar", export: "Export chat", themeL: "Switch to light theme", themeD: "Switch to dark theme",
      gov: "Government of the Punjab · Punjab Rented Premises Act 2009", foot: "General information from the Act, not legal advice.",
      banner: "Getting the Act ready. This takes a moment the first time.", send: "Send", stop: "Stop generating", mic: "Record a voice question", micStop: "Stop recording",
      sources: "Sources", retry: "Retry", copy: "Copy answer", regen: "Regenerate answer", speak: "Read aloud", stopSpeak: "Stop reading",
      copyFail: "Could not copy. Select the text and copy it by hand.", delChat: "Delete chat", deleted: "Chat deleted", undo: "Undo",
      today: "Today", earlier: "Earlier", histEmpty: "Your questions will appear here.", noMatch: "No section matches that search.", notLoaded: "The Act is not loaded yet.",
      exportEmpty: "Ask a question first, then export the chat.", unsupported: "Voice input is not supported in this browser. Type your question instead.",
      micBlocked: "Microphone access is blocked. Allow it in your browser settings, then try again.", tooShort: "That was too short. Hold on a little longer while you speak.",
      nothing: "Nothing was heard. Try again a little closer to the microphone.", voiceFail: "Could not turn your voice into text. Type your question instead.",
      transcribing: "Turning your voice into text…", limit: "Recordings are limited to one minute.",
      net: "Could not reach the server. Check that the app is running, then try again.", wrong: "Something went wrong. Please try again.",
      noSection: "That section is not available.", jump: "Jump to latest", close: "Close", qAria: "Your question", chatsAria: "Chats", histAria: "Chat history",
      uiLang: "Interface language", thinking: "Thinking", secAria: "Section",
      setupH: "Add your free Google AI Studio key to the .env file, then restart", setupP: "The assistant needs a key to read the Act and write answers. It takes about two minutes.",
      s1: "Create a free key at " + A + ".", s2: "Open the <code>.env</code> file in the project folder and set <code>GEMINI_API_KEY=</code> to your key.",
      s3: "Stop the app, start it again, then check below.", check: "Check again",
      sugg: ["Can my landlord cut off my electricity?", "What happens if I pay my rent late?", "Can my landlord evict me without notice?", "My landlord sold the house. Do I have to leave?"]
    },
    ur: {
      tagline: "کرایہ دار کے حقوق، براہِ راست قانون سے", ph: "پنجاب رینٹڈ پریمائسز ایکٹ کے بارے میں پوچھیں",
      gm: "صبح بخیر", ga: "دوپہر بخیر", ge: "شام بخیر",
      newChat: "نئی گفتگو", browse: "ایکٹ دیکھیں", searchPh: "دفعات تلاش کریں", searchAria: "دفعات تلاش کریں", browseTitle: "ایکٹ، دفعہ وار",
      back: "گفتگو پر واپس", closeSb: "سائیڈ بار بند کریں", openSb: "سائیڈ بار کھولیں", export: "گفتگو برآمد کریں", themeL: "روشن تھیم پر جائیں", themeD: "تاریک تھیم پر جائیں",
      gov: "حکومتِ پنجاب · پنجاب رینٹڈ پریمائسز ایکٹ 2009", foot: "یہ ایکٹ سے عمومی معلومات ہیں، قانونی مشورہ نہیں۔",
      banner: "ایکٹ تیار ہو رہا ہے۔ پہلی بار کچھ وقت لگتا ہے۔", send: "بھیجیں", stop: "جواب روکیں", mic: "آواز میں سوال ریکارڈ کریں", micStop: "ریکارڈنگ روکیں",
      sources: "حوالہ جات", retry: "دوبارہ کوشش کریں", copy: "جواب کاپی کریں", regen: "جواب دوبارہ بنائیں", speak: "پڑھ کر سنائیں", stopSpeak: "پڑھنا بند کریں",
      copyFail: "کاپی نہیں ہو سکا۔ متن منتخب کر کے خود کاپی کریں۔", delChat: "گفتگو حذف کریں", deleted: "گفتگو حذف ہو گئی", undo: "واپس کریں",
      today: "آج", earlier: "پہلے", histEmpty: "آپ کے سوالات یہاں نظر آئیں گے۔", noMatch: "اس تلاش سے کوئی دفعہ نہیں ملی۔", notLoaded: "ایکٹ ابھی لوڈ نہیں ہوا۔",
      exportEmpty: "پہلے سوال پوچھیں، پھر گفتگو برآمد کریں۔", unsupported: "اس براؤزر میں آواز کی سہولت نہیں ہے۔ اپنا سوال لکھیں۔",
      micBlocked: "مائیکروفون کی اجازت بند ہے۔ براؤزر کی سیٹنگز میں اجازت دے کر دوبارہ کوشش کریں۔", tooShort: "ریکارڈنگ بہت مختصر تھی۔ بولتے وقت ذرا زیادہ دیر رکیں۔",
      nothing: "کچھ سنائی نہیں دیا۔ مائیکروفون کے قریب ہو کر دوبارہ کوشش کریں۔", voiceFail: "آواز کو متن میں نہیں بدلا جا سکا۔ اپنا سوال لکھیں۔",
      transcribing: "آپ کی آواز کو متن میں بدلا جا رہا ہے…", limit: "ریکارڈنگ ایک منٹ تک محدود ہے۔",
      net: "سرور سے رابطہ نہیں ہو سکا۔ دیکھیں کہ ایپ چل رہی ہے، پھر دوبارہ کوشش کریں۔", wrong: "کچھ غلط ہو گیا۔ براہِ کرم دوبارہ کوشش کریں۔",
      noSection: "یہ دفعہ دستیاب نہیں۔", jump: "تازہ ترین پر جائیں", close: "بند کریں", qAria: "آپ کا سوال", chatsAria: "گفتگو", histAria: "گفتگو کی فہرست",
      uiLang: "انٹرفیس کی زبان", thinking: "سوچ رہا ہے", secAria: "دفعہ",
      setupH: "اپنی مفت Google AI Studio کی کلید .env فائل میں ڈالیں، پھر دوبارہ چلائیں", setupP: "اسسٹنٹ کو ایکٹ پڑھنے اور جواب لکھنے کے لیے کلید چاہیے۔ اس میں تقریباً دو منٹ لگتے ہیں۔",
      s1: A + " سے مفت کلید بنائیں۔", s2: "پروجیکٹ فولڈر میں <code>.env</code> فائل کھولیں اور <code>GEMINI_API_KEY=</code> کے آگے اپنی کلید لکھیں۔",
      s3: "ایپ بند کریں، دوبارہ چلائیں، پھر نیچے جانچیں۔", check: "دوبارہ جانچیں",
      sugg: ["کیا مالک مکان میری بجلی کاٹ سکتا ہے؟", "کرایہ دیر سے دینے پر کیا ہوتا ہے؟", "کیا مالک مکان بغیر نوٹس کے مجھے نکال سکتا ہے؟", "مالک مکان نے مکان بیچ دیا، کیا مجھے گھر خالی کرنا ہوگا؟"]
    },
    roman: {
      tagline: "Kirayadar ke haqooq, seedha qanoon se.", ph: "Punjab Rented Premises Act ke bare mein poochein",
      gm: "Subah bakhair", ga: "Dopahar bakhair", ge: "Shaam bakhair",
      newChat: "Nayi guftagu", browse: "Act dekhein", searchPh: "Dafaat talash karein", searchAria: "Dafaat talash karein", browseTitle: "Act, dafa ke hisab se",
      back: "Guftagu par wapas", closeSb: "Sidebar band karein", openSb: "Sidebar kholein", export: "Guftagu export karein", themeL: "Roshan theme lagayein", themeD: "Tareek theme lagayein",
      gov: "Government of the Punjab · Punjab Rented Premises Act 2009", foot: "Ye Act se aam maloomat hain, qanooni mashwara nahi.",
      banner: "Act tayyar ho raha hai. Pehli baar thora waqt lagta hai.", send: "Bhejein", stop: "Jawab rokein", mic: "Awaaz mein sawal record karein", micStop: "Recording rokein",
      sources: "Hawale", retry: "Dobara koshish karein", copy: "Jawab copy karein", regen: "Jawab dobara banayein", speak: "Parh kar sunayein", stopSpeak: "Parhna band karein",
      copyFail: "Copy nahi ho saka. Matn select karke khud copy karein.", delChat: "Guftagu delete karein", deleted: "Guftagu delete ho gayi", undo: "Wapas karein",
      today: "Aaj", earlier: "Pehle", histEmpty: "Aap ke sawal yahan nazar aayenge.", noMatch: "Is talash se koi dafa nahi mili.", notLoaded: "Act abhi load nahi hua.",
      exportEmpty: "Pehle sawal poochein, phir guftagu export karein.", unsupported: "Is browser mein awaaz ki sahulat nahi hai. Apna sawal likhein.",
      micBlocked: "Microphone ki ijazat band hai. Browser settings mein ijazat dekar dobara koshish karein.", tooShort: "Recording bohat mukhtasar thi. Bolte waqt zara der rukein.",
      nothing: "Kuch sunai nahi diya. Microphone ke qareeb ho kar dobara koshish karein.", voiceFail: "Awaaz ko text mein nahi badla ja saka. Apna sawal likhein.",
      transcribing: "Aap ki awaaz ko text mein badla ja raha hai…", limit: "Recording ek minute tak mehdood hai.",
      net: "Server se rabta nahi ho saka. Dekhein ke app chal rahi hai, phir dobara koshish karein.", wrong: "Kuch ghalat ho gaya. Dobara koshish karein.",
      noSection: "Ye dafa dastiyab nahi.", jump: "Taza tareen par jayein", close: "Band karein", qAria: "Aap ka sawal", chatsAria: "Guftagu", histAria: "Guftagu ki fehrist",
      uiLang: "Interface ki zaban", thinking: "Soch raha hai", secAria: "Dafa",
      setupH: "Free Google AI Studio key .env file mein daalein, phir app dobara chalayein", setupP: "Assistant ko Act parhne aur jawab likhne ke liye key chahiye. Taqreeban do minute lagte hain.",
      s1: A + " se free key banayein.", s2: "Project folder mein <code>.env</code> file kholein aur <code>GEMINI_API_KEY=</code> ke aage apni key likhein.",
      s3: "App band karein, dobara chalayein, phir neeche check karein.", check: "Dobara check karein",
      sugg: ["Kya landlord meri bijli kaat sakta hai?", "Kiraya der se dene par kya hota hai?", "Kya landlord bina notice ke mujhe nikal sakta hai?", "Landlord ne ghar bech diya. Kya mujhe ghar khali karna hoga?"]
    }
  };
  var UI_SHORT = { en: "EN", ur: "اردو", roman: "RU" };
  var ui = store.get("ui", null);
  if (!T[ui]) ui = (navigator.language || "").toLowerCase().indexOf("ur") === 0 ? "ur" : "en";
  function t(k) { return T[ui][k]; }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function ic(n, cls) { return '<svg class="i' + (cls ? " " + cls : "") + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }
  function urCls(t) { return AR.test(t) ? " ur" : ""; }
  function cur() { return chats.find(function (c) { return c.id === curId; }); }
  function save() { store.set("chats", chats); }

  function chip(n) { return '<button class="chip" data-sec="' + n + '" aria-label="' + t("secAria") + ' ' + n + '">§&#8239;' + n + "</button>"; }

  function inline(s) {
    s = s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    var W = "(?:Sections?|سیکشنز?|دفعہ|دفعات)", D = "[0-9\u0660-\u0669\u06F0-\u06F9]+";
    var re = new RegExp("\\(\\s*" + W + "\\s*" + D + "(?:\\s*(?:,|،|and|اور|aur|&amp;|و)\\s*(?:" + W + "\\s*)?" + D + ")*\\s*\\)", "gi");
    return s.replace(re, function (m) {
      var nums = (m.match(new RegExp(D, "g")) || []).map(function (d) {
        return parseInt(d.replace(/[\u0660-\u0669]/g, function (c) { return c.charCodeAt(0) - 0x660; }).replace(/[\u06F0-\u06F9]/g, function (c) { return c.charCodeAt(0) - 0x6F0; }), 10);
      });
      if (!nums.length || nums.some(function (n) { return n < 1 || n > 36; })) return m;
      return nums.map(chip).join(" ");
    });
  }

  function md(text) {
    var lines = esc(text).split("\n"), out = "", list = null, para = [];
    function flushP() {
      if (para.length) {
        var raw = para.join("\n");
        out += '<p dir="auto" class="' + urCls(raw).trim() + '">' + inline(para.join("<br>")) + "</p>";
        para = [];
      }
    }
    function flushL() {
      if (list) {
        out += "<" + list.t + ' dir="auto">' + list.items.map(function (i) {
          return '<li class="' + urCls(i).trim() + '">' + inline(i) + "</li>";
        }).join("") + "</" + list.t + ">";
        list = null;
      }
    }
    lines.forEach(function (l) {
      var m;
      if ((m = l.match(/^\s*[-*•]\s+(.*)/))) {
        flushP();
        if (!list || list.t !== "ul") { flushL(); list = { t: "ul", items: [] }; }
        list.items.push(m[1]);
      } else if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) {
        flushP();
        if (!list || list.t !== "ol") { flushL(); list = { t: "ol", items: [] }; }
        list.items.push(m[1]);
      } else if (!l.trim()) { flushP(); flushL(); }
      else { flushL(); para.push(l); }
    });
    flushP(); flushL();
    return out;
  }

  function withCaret(html) {
    var caret = '<span class="caret"></span>';
    var re = /(<\/(?:p|li)>)(?![\s\S]*<\/(?:p|li)>)/;
    return re.test(html) ? html.replace(re, caret + "$1") : html + caret;
  }

  function toast(msg, actLabel, act) {
    el.toastMsg.textContent = msg;
    el.toastAct.hidden = !act;
    el.toastAct.textContent = actLabel || "";
    el.toastAct.onclick = function () { hideToast(); if (act) act(); };
    el.toast.hidden = false;
    el.toast.style.bottom = Math.max(24, innerHeight - $("#dock").getBoundingClientRect().top + 12) + "px";
    el.toast.style.animation = "none";
    void el.toast.offsetWidth;
    el.toast.style.animation = "";
    clearTimeout(toast.t);
    toast.t = setTimeout(hideToast, act ? 6000 : 4000);
  }
  function hideToast() { el.toast.hidden = true; }

  function applyTheme(t, animate) {
    var root = document.documentElement;
    if (animate) { root.classList.add("theming"); setTimeout(function () { root.classList.remove("theming"); }, 320); }
    root.dataset.theme = t;
    $("#themeBtn").setAttribute("aria-label", t === "dark" ? T[ui].themeL : T[ui].themeD);
  }
  applyTheme(document.documentElement.dataset.theme, false);
  $("#themeBtn").addEventListener("click", function () {
    var t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(t, true);
    try { localStorage.setItem("rpa.theme", t); } catch (e) {}
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function (e) {
    var saved = null;
    try { saved = localStorage.getItem("rpa.theme"); } catch (x) {}
    if (!saved) applyTheme(e.matches ? "dark" : "light", true);
  });

  var wide = matchMedia("(min-width: 1100px)");
  function setSidebar(open) { el.body.classList.toggle("sb-open", open); $("#sbOpen").setAttribute("aria-expanded", String(open)); }
  setSidebar(wide.matches);
  $("#sbOpen").addEventListener("click", function () { setSidebar(true); });
  $("#sbClose").addEventListener("click", function () { setSidebar(false); });
  $("#scrim").addEventListener("click", function () { setSidebar(false); });
  wide.addEventListener("change", function (e) { setSidebar(e.matches); });
  function closeDrawerIfOverlay() { if (!wide.matches) setSidebar(false); }

  function greet() {
    var h = new Date().getHours();
    el.greeting.textContent = t(h < 5 ? "ge" : h < 12 ? "gm" : h < 18 ? "ga" : "ge");
  }

  function renderSuggest() {
    el.suggest.innerHTML = "";
    t("sugg").forEach(function (q) {
      var b = document.createElement("button");
      b.textContent = q;
      b.dir = "auto";
      if (AR.test(q)) b.className = "ur";
      b.addEventListener("click", function () { send(q); });
      el.suggest.appendChild(b);
    });
  }

  function applyUi() {
    var root = document.documentElement;
    root.lang = ui === "ur" ? "ur" : ui === "roman" ? "ur-Latn" : "en";
    root.dir = ui === "ur" ? "rtl" : "ltr";
    document.querySelectorAll("[data-i18n]").forEach(function (n) { n.textContent = t(n.dataset.i18n); });
    document.querySelectorAll("[data-html]").forEach(function (n) { n.innerHTML = t(n.dataset.html); });
    document.querySelectorAll("[data-ph]").forEach(function (n) { n.placeholder = t(n.dataset.ph); });
    document.querySelectorAll("[data-aria]").forEach(function (n) { n.setAttribute("aria-label", t(n.dataset.aria)); });
    el.tagline.textContent = t("tagline");
    el.uiLabel.textContent = UI_SHORT[ui];
    el.uiMenu.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-checked", String(b.dataset.ui === ui)); });
    applyTheme(document.documentElement.dataset.theme, false);
    greet(); renderSuggest(); renderHistory();
    if (!streaming) renderThread(Infinity);
    if (!el.browse.hidden) renderSecList(el.browseSearch.value);
    if (rec) el.mic.setAttribute("aria-label", t("micStop"));
    syncSend();
  }
  function closeUiMenu() { el.uiMenu.hidden = true; el.uiBtn.setAttribute("aria-expanded", "false"); }
  el.uiBtn.addEventListener("click", function () {
    var open = el.uiMenu.hidden;
    el.uiMenu.hidden = !open;
    el.uiBtn.setAttribute("aria-expanded", String(open));
    if (open) { var c = el.uiMenu.querySelector('[aria-checked="true"]'); if (c) c.focus(); }
  });
  el.uiMenu.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    ui = b.dataset.ui;
    store.set("ui", ui);
    applyUi();
    closeUiMenu();
    el.uiBtn.focus();
  });
  document.addEventListener("pointerdown", function (e) {
    if (!el.uiMenu.hidden && !e.target.closest(".menu-wrap")) closeUiMenu();
  });

  function autosize() {
    el.input.style.height = "auto";
    el.input.style.height = Math.min(el.input.scrollHeight, 200) + "px";
    el.input.style.overflowY = el.input.scrollHeight > 200 ? "auto" : "hidden";
    el.input.classList.toggle("ur", AR.test(el.input.value));
    syncSend();
  }
  function syncSend() {
    el.send.classList.toggle("stop", streaming);
    el.send.setAttribute("aria-label", streaming ? t("stop") : t("send"));
    el.send.disabled = !streaming && !el.input.value.trim();
  }
  el.input.addEventListener("input", autosize);
  el.input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      if (!streaming && el.input.value.trim()) send(el.input.value);
    }
  });
  el.send.addEventListener("click", function () {
    if (streaming) { if (ctrl) ctrl.abort(); return; }
    if (el.input.value.trim()) send(el.input.value);
  });

  function nearBottom() { var s = el.scroller; return s.scrollHeight - s.scrollTop - s.clientHeight < 80; }
  function scrollEnd(smooth) {
    el.scroller.scrollTo({ top: el.scroller.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }
  el.scroller.addEventListener("scroll", function () {
    stick = nearBottom();
    el.jump.hidden = stick || !el.thread.children.length;
  });
  el.jump.addEventListener("click", function () { stick = true; scrollEnd(true); el.jump.hidden = true; });

  function speakVoice(text) {
    if (!window.speechSynthesis) return null;
    var vs = speechSynthesis.getVoices(), want = AR.test(text) ? ["ur", "hi"] : ["en"];
    for (var i = 0; i < want.length; i++) {
      var v = vs.find(function (x) { return x.lang.toLowerCase().indexOf(want[i]) === 0; });
      if (v) return v;
    }
    return null;
  }
  function plain(t) { return t.replace(/\*\*/g, "").replace(/\((?:Sections?)\s+[\d,\sand&]+\)/gi, ""); }
  var speakingBtn = null;
  function stopSpeech() {
    if (window.speechSynthesis) speechSynthesis.cancel();
    if (speakingBtn) { speakingBtn.innerHTML = ic("volume"); speakingBtn.setAttribute("aria-label", t("speak")); speakingBtn = null; }
  }
  if (window.speechSynthesis) {
    speechSynthesis.addEventListener("voiceschanged", function () {
      document.querySelectorAll(".btn-speak").forEach(function (b) { b.hidden = !speakVoice(b._text || ""); });
    });
  }

  function iconBtn(name, label, fn) {
    var b = document.createElement("button");
    b.className = "icon-btn";
    b.setAttribute("aria-label", label);
    b.innerHTML = ic(name);
    b.addEventListener("click", function () { fn(b); });
    return b;
  }

  function buildMsg(m, isLast, fresh) {
    var d = document.createElement("div");
    d.className = "msg " + m.role + (fresh ? " rise" : "");
    if (m.role === "user") {
      d.innerHTML = '<div class="bubble' + urCls(m.content) + '" dir="auto">' + esc(m.content) + "</div>";
      return d;
    }
    d.innerHTML = ic("mark", "mark") + '<div class="mbody"><div class="prose"></div><div class="sources"></div><div class="err"></div><div class="actions"></div><div class="follow"></div></div>';
    paintAssistant(d, m, isLast, false);
    return d;
  }

  function paintProse(d, m, live) {
    var p = d.querySelector(".prose");
    if (!m.content) { p.innerHTML = live ? '<div class="typing" aria-label="' + t("thinking") + '"><span></span><span></span><span></span></div>' : ""; return; }
    var h = md(m.content);
    p.innerHTML = live ? withCaret(h) : h;
  }

  function paintAssistant(d, m, isLast, live) {
    paintProse(d, m, live);
    var src = d.querySelector(".sources");
    src.innerHTML = "";
    if (m.sources && m.sources.length) {
      var l = document.createElement("span");
      l.className = "lbl"; l.textContent = t("sources");
      src.appendChild(l);
      m.sources.forEach(function (s) {
        var b = document.createElement("button");
        b.className = "chip"; b.dataset.sec = s.number;
        b.innerHTML = '<span class="sn">§&#8239;' + esc(s.number) + '</span><span class="st' + urCls(s.title) + '" dir="auto">' + esc(s.title) + "</span>";
        src.appendChild(b);
      });
    }
    var err = d.querySelector(".err");
    err.innerHTML = "";
    if (m.error) {
      var et = document.createElement("span"); et.textContent = m.error; err.appendChild(et);
      if (isLast && !live) {
        var r = document.createElement("button"); r.textContent = t("retry");
        r.addEventListener("click", function () { var c = cur(); c.messages.pop(); run(); });
        err.appendChild(r);
      }
    }
    var act = d.querySelector(".actions");
    act.innerHTML = "";
    if (!live && m.content) {
      act.appendChild(iconBtn("copy", t("copy"), function (b) {
        var done = function () { b.innerHTML = ic("check"); setTimeout(function () { b.innerHTML = ic("copy"); }, 1200); };
        if (navigator.clipboard) navigator.clipboard.writeText(m.content).then(done, function () { toast(t("copyFail")); });
        else toast(t("copyFail"));
      }));
      if (isLast) act.appendChild(iconBtn("refresh", t("regen"), function () {
        if (streaming) return;
        var c = cur(); c.messages.pop(); run();
      }));
      var sp = iconBtn("volume", t("speak"), function (b) {
        if (speakingBtn === b) { stopSpeech(); return; }
        stopSpeech();
        var v = speakVoice(m.content);
        if (!v) return;
        var u = new SpeechSynthesisUtterance(plain(m.content));
        u.voice = v; u.lang = v.lang;
        u.onend = u.onerror = function () { if (speakingBtn === b) stopSpeech(); };
        speakingBtn = b;
        b.innerHTML = ic("stop"); b.setAttribute("aria-label", t("stopSpeak"));
        speechSynthesis.speak(u);
      });
      sp.classList.add("btn-speak");
      sp._text = m.content;
      sp.hidden = !speakVoice(m.content);
      act.appendChild(sp);
    }
    var f = d.querySelector(".follow");
    f.innerHTML = "";
    if (isLast && !live && !m.error && m.followups && m.followups.length) {
      m.followups.forEach(function (q) {
        var b = document.createElement("button");
        b.textContent = q; b.dir = "auto";
        if (AR.test(q)) b.className = "ur";
        b.addEventListener("click", function () { if (!streaming) send(q); });
        f.appendChild(b);
      });
    }
  }

  function renderThread(freshFrom) {
    var c = cur(), msgs = c ? c.messages : [];
    el.thread.innerHTML = "";
    msgs.forEach(function (m, i) {
      var last = i === msgs.length - 1;
      el.thread.appendChild(buildMsg(m, last, i >= freshFrom));
    });
    el.stage.classList.toggle("empty", !msgs.length);
    if (!msgs.length) { stick = true; el.jump.hidden = true; }
  }

  function renderHistory() {
    el.history.innerHTML = "";
    if (!chats.length) { el.history.innerHTML = '<p class="empty-note">' + t("histEmpty") + "</p>"; return; }
    var today = new Date().toDateString();
    var groups = [[t("today"), []], [t("earlier"), []]];
    chats.slice().sort(function (a, b) { return b.ts - a.ts; }).forEach(function (c) {
      groups[new Date(c.ts).toDateString() === today ? 0 : 1][1].push(c);
    });
    groups.forEach(function (g) {
      if (!g[1].length) return;
      var h = document.createElement("div");
      h.className = "grp"; h.textContent = g[0];
      el.history.appendChild(h);
      g[1].forEach(function (c) {
        var row = document.createElement("div");
        row.className = "chat-row" + (c.id === curId ? " cur" : "");
        var pick = document.createElement("button");
        pick.className = "pick" + urCls(c.title); pick.textContent = c.title; pick.dir = "auto";
        pick.addEventListener("click", function () { openChat(c.id); });
        var del = document.createElement("button");
        del.className = "del"; del.setAttribute("aria-label", t("delChat")); del.innerHTML = ic("trash");
        del.addEventListener("click", function () { removeChat(c.id); });
        row.appendChild(pick); row.appendChild(del);
        el.history.appendChild(row);
      });
    });
  }

  function stopAll() { if (ctrl) ctrl.abort(); stopSpeech(); }
  function openChat(id) {
    if (id === curId) { closeDrawerIfOverlay(); return; }
    stopAll();
    curId = id;
    renderThread(Infinity); renderHistory();
    stick = true;
    requestAnimationFrame(function () { scrollEnd(false); });
    closeDrawerIfOverlay();
  }
  function newChat() {
    stopAll();
    curId = null;
    greet(); renderThread(Infinity); renderHistory();
    el.input.value = ""; autosize();
    closeDrawerIfOverlay();
    el.input.focus();
  }
  $("#newChat").addEventListener("click", newChat);

  function removeChat(id) {
    var i = chats.findIndex(function (c) { return c.id === id; });
    if (i < 0) return;
    var gone = chats.splice(i, 1)[0];
    save();
    if (id === curId) { stopAll(); curId = null; renderThread(Infinity); }
    renderHistory();
    toast(t("deleted"), t("undo"), function () {
      chats.splice(Math.min(i, chats.length), 0, gone);
      save(); renderHistory();
    });
  }

  function send(text) {
    text = String(text).trim();
    if (!text || streaming) return;
    if (!cur()) {
      var c = { id: String(Date.now()) + Math.random().toString(36).slice(2, 6), title: text.length > 60 ? text.slice(0, 60) + "…" : text, ts: Date.now(), messages: [] };
      chats.push(c); curId = c.id;
    }
    cur().messages.push({ role: "user", content: text });
    cur().ts = Date.now();
    el.input.value = ""; autosize();
    save();
    run();
  }

  function sse(res) {
    var reader = res.body.getReader(), dec = new TextDecoder(), buf = "";
    return {
      next: async function () {
        for (;;) {
          var i = buf.indexOf("\n\n");
          if (i >= 0) {
            var blk = buf.slice(0, i); buf = buf.slice(i + 2);
            var ev = "message", data = "";
            blk.split("\n").forEach(function (l) {
              if (l.indexOf("event:") === 0) ev = l.slice(6).trim();
              else if (l.indexOf("data:") === 0) data += l.slice(5).replace(/^ /, "");
            });
            if (!data) continue;
            try { return { ev: ev, data: JSON.parse(data) }; } catch (e) { continue; }
          }
          var r = await reader.read();
          if (r.done) return null;
          buf += dec.decode(r.value, { stream: true }).replace(/\r\n/g, "\n");
        }
      }
    };
  }

  async function run() {
    var c = cur();
    var am = { role: "assistant", content: "", sources: null, followups: [], error: null };
    var from = c.messages.length;
    c.messages.push(am);
    streaming = true; ctrl = new AbortController(); syncSend();
    stopSpeech();
    renderThread(from - 1); renderHistory();
    stick = true; scrollEnd(false);
    var node = el.thread.lastElementChild;
    var payload = c.messages.slice(0, -1).filter(function (m) { return m.content; }).map(function (m) { return { role: m.role, content: m.content }; });
    var raf = 0;
    function paintLive() {
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        paintProse(node, am, true);
        if (stick) scrollEnd(false);
      });
    }
    try {
      var res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: payload, lang: "auto", ui: ui }), signal: ctrl.signal });
      if (!res.ok || !res.body) {
        var msg = t("wrong");
        try { var j = await res.json(); if (j && j.message) msg = j.message; else if (j && j.detail && typeof j.detail === "string") msg = j.detail; } catch (e) {}
        throw { friendly: msg };
      }
      var s = sse(res), ev;
      while ((ev = await s.next())) {
        var d = ev.data;
        if (ev.ev === "sources") {
          am.sources = d.sections || [];
          am.sources.forEach(function (x) { secMap.set(String(x.number), x); });
          paintAssistant(node, am, false, true);
        } else if (ev.ev === "token") { am.content += d.text || ""; paintLive(); }
        else if (ev.ev === "followups") am.followups = d.questions || [];
        else if (ev.ev === "error") { am.error = d.message || t("wrong"); break; }
        else if (ev.ev === "done") break;
      }
    } catch (e) {
      if (!e || e.name !== "AbortError") am.error = (e && e.friendly) || t("net");
    }
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    streaming = false; ctrl = null; syncSend();
    if (am.error) el.banner.hidden = true;
    if (!am.content && !am.error) { var cc = cur(); if (cc) cc.messages.pop(); }
    var idx = chats.indexOf(c);
    if (idx >= 0) save();
    if (cur() === c) {
      renderThread(Infinity);
      if (stick) scrollEnd(false);
      renderHistory();
    }
  }

  function openSheetAt(num, trigger) {
    var s = secMap.get(String(num));
    if (!s) { toast(t("noSection")); return; }
    el.sheetNum.textContent = "§ " + s.number;
    el.sheetTitle.textContent = s.title;
    el.sheetTitle.className = "sheet-title" + urCls(s.title);
    el.sheetText.textContent = s.text;
    el.sheetText.className = "sheet-text" + urCls(s.text);
    $("#sheetBody").scrollTop = 0;
    sheetTrigger = trigger || document.activeElement;
    el.sheet.removeAttribute("inert");
    el.sheet.style.transition = "";
    el.sheet.style.transform = "";
    el.sheet.classList.add("open");
    el.body.classList.add("sheet-open");
    setTimeout(function () { $("#sheetClose").focus({ preventScroll: true }); }, 60);
  }
  var sheetTrigger = null;
  function closeSheet() {
    if (!el.sheet.classList.contains("open")) return;
    el.sheet.classList.remove("open");
    el.body.classList.remove("sheet-open");
    el.sheet.setAttribute("inert", "");
    if (sheetTrigger && document.contains(sheetTrigger)) sheetTrigger.focus({ preventScroll: true });
  }
  $("#sheetClose").addEventListener("click", closeSheet);
  $("#sheetScrim").addEventListener("click", closeSheet);

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-sec]");
    if (b) openSheetAt(b.dataset.sec, b);
  });

  (function dragSheet() {
    var grab = $("#sheetGrab"), hist = [], startY = 0, y = 0, on = false, mobile = matchMedia("(max-width: 720px)");
    function rubber(o, dim) { var k = 0.55; return (o * dim * k) / (dim + k * Math.abs(o)); }
    grab.addEventListener("pointerdown", function (e) {
      if (!mobile.matches || e.target.closest("button")) return;
      on = true; startY = e.clientY; y = 0;
      hist = [{ y: e.clientY, t: performance.now() }];
      grab.setPointerCapture(e.pointerId);
      var m = new DOMMatrix(getComputedStyle(el.sheet).transform);
      y = m.m42; startY = e.clientY - y;
      el.sheet.style.transition = "none";
      el.sheet.style.transform = "translateY(" + y + "px)";
    });
    grab.addEventListener("pointermove", function (e) {
      if (!on) return;
      var dy = e.clientY - startY;
      y = dy < 0 ? -rubber(-dy, el.sheet.offsetHeight) : dy;
      el.sheet.style.transform = "translateY(" + y + "px)";
      hist.push({ y: e.clientY, t: performance.now() });
      if (hist.length > 6) hist.shift();
    });
    function end(e) {
      if (!on) return;
      on = false;
      var a = hist[0], z = hist[hist.length - 1], v = z.t > a.t ? ((z.y - a.y) / (z.t - a.t)) * 1000 : 0;
      var proj = y + (v / 1000) * 0.998 / (1 - 0.998);
      var close = v > 0 ? proj > el.sheet.offsetHeight * 0.45 || v > 700 : proj > el.sheet.offsetHeight * 0.6 && v >= 0;
      if (v < -300) close = false;
      el.sheet.style.transition = "";
      el.sheet.style.transform = "";
      if (close) closeSheet();
      else { el.sheet.classList.add("open"); }
    }
    grab.addEventListener("pointerup", end);
    grab.addEventListener("pointercancel", end);
  })();

  $("#browseBtn").addEventListener("click", function () {
    el.browse.hidden = false;
    renderSecList("");
    el.browseSearch.value = "";
    el.browseSearch.focus();
  });
  $("#browseBack").addEventListener("click", function () { el.browse.hidden = true; });
  function renderSecList(q) {
    q = q.trim().toLowerCase();
    el.secList.innerHTML = "";
    var list = sections.filter(function (s) {
      return !q || String(s.number) === q || String(s.number).indexOf(q) === 0 || s.title.toLowerCase().indexOf(q) >= 0 || s.text.toLowerCase().indexOf(q) >= 0;
    });
    if (!list.length) {
      el.secList.innerHTML = '<li class="empty-note">' + (sections.length ? t("noMatch") : t("notLoaded")) + "</li>";
      return;
    }
    list.forEach(function (s) {
      var li = document.createElement("li"), b = document.createElement("button");
      b.innerHTML = '<span class="n">§&#8239;' + esc(s.number) + '</span><span class="t' + urCls(s.title) + '" dir="auto">' + esc(s.title) + "</span>";
      b.addEventListener("click", function () { openSheetAt(s.number, b); });
      li.appendChild(b); el.secList.appendChild(li);
    });
  }
  el.browseSearch.addEventListener("input", function () { renderSecList(el.browseSearch.value); });

  $("#exportBtn").addEventListener("click", function () {
    if (!el.thread.children.length) { toast(t("exportEmpty")); return; }
    window.print();
  });

  function fmt(s) { return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
  var tick = 0;
  el.mic.addEventListener("click", async function () {
    if (rec) { rec.stop(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      toast(t("unsupported"));
      return;
    }
    var stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (e) { toast(t("micBlocked")); return; }
    var mime = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"].find(function (t) { return MediaRecorder.isTypeSupported(t); });
    var chunks = [], t0 = Date.now(), capped = false, cap = setTimeout(function () { if (rec) { capped = true; rec.stop(); } }, 60000);
    rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
    rec.onstop = function () {
      stream.getTracks().forEach(function (t) { t.stop(); });
      clearInterval(tick); clearTimeout(cap);
      var type = rec.mimeType || mime || "audio/webm";
      rec = null;
      el.mic.classList.remove("rec");
      el.mic.setAttribute("aria-label", t("mic"));
      el.recTime.hidden = true;
      if (Date.now() - t0 < 600 || !chunks.length) { toast(t("tooShort")); return; }
      if (capped) toast(t("limit"));
      transcribe(new Blob(chunks, { type: type }));
    };
    rec.start();
    el.mic.classList.add("rec");
    el.mic.setAttribute("aria-label", t("micStop"));
    el.recTime.hidden = false; el.recTime.textContent = "0:00";
    tick = setInterval(function () { el.recTime.textContent = fmt(Math.floor((Date.now() - t0) / 1000)); }, 250);
  });

  async function transcribe(blob) {
    var ext = blob.type.indexOf("ogg") >= 0 ? "ogg" : blob.type.indexOf("mp4") >= 0 ? "mp4" : blob.type.indexOf("wav") >= 0 ? "wav" : "webm";
    var fd = new FormData();
    fd.append("audio", blob, "voice." + ext);
    fd.append("ui", ui);
    var ph = el.input.placeholder;
    el.input.placeholder = t("transcribing");
    el.mic.disabled = true;
    try {
      var res = await fetch("/api/transcribe", { method: "POST", body: fd });
      var j = await res.json().catch(function () { return {}; });
      if (!res.ok) throw new Error(j.error || j.message || "");
      var text = (j.text || "").trim();
      if (!text) { toast(t("nothing")); }
      else { el.input.value = (el.input.value ? el.input.value.trim() + " " : "") + text; autosize(); el.input.focus(); }
    } catch (e) {
      toast(e && e.message ? e.message : t("voiceFail"));
    } finally {
      el.input.placeholder = ph;
      el.mic.disabled = false;
    }
  }

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (el.sheet.classList.contains("open")) { closeSheet(); return; }
    if (!el.uiMenu.hidden) { closeUiMenu(); el.uiBtn.focus(); return; }
    if (!el.browse.hidden && !wide.matches) { el.browse.hidden = true; return; }
    if (!wide.matches && el.body.classList.contains("sb-open")) setSidebar(false);
  });

  async function health() {
    try {
      var r = await fetch("/api/health", { cache: "no-store" });
      return await r.json();
    } catch (e) { return null; }
  }
  async function loadSections() {
    try {
      var r = await fetch("/api/sections");
      sections = await r.json();
      sections.forEach(function (s) { secMap.set(String(s.number), s); });
    } catch (e) {}
  }
  async function boot() {
    var h = await health();
    if (h && !h.has_key) { el.setup.hidden = false; return; }
    el.setup.hidden = true;
    if (!sections.length) loadSections();
    if (h && !h.ready) {
      el.banner.hidden = false;
      var poll = setInterval(async function () {
        var x = await health();
        if (x && x.ready) { clearInterval(poll); el.banner.hidden = true; if (!sections.length) loadSections(); }
      }, 2000);
    }
  }
  $("#recheck").addEventListener("click", boot);

  applyUi();
  autosize();
  boot();
  if (matchMedia("(pointer: fine)").matches) el.input.focus();
})();
