/* KeptDesk website assistant.
   On a client's site, before </body>:
   <script src="https://app.keptdesk.com.au/embed.js" data-bot="BOT_ID" data-colour="#0e1b2c" async></script>
*/
(function () {
  var s = document.currentScript;
  if (!s || window.__keptdesk) return;
  window.__keptdesk = true;
  var bot = s.getAttribute("data-bot");
  var api = s.getAttribute("data-api") || s.src.replace(/\/embed\.js.*$/, "");
  var colour = s.getAttribute("data-colour") || "#0e1b2c";
  if (!/^#[0-9a-fA-F]{6}$/.test(colour)) colour = "#0e1b2c";
  if (!bot || !/^[0-9a-fA-F-]{36}$/.test(bot)) return;

  var open = false, loaded = false;
  var small = function () { return window.innerWidth < 520; };

  var bubble = document.createElement("button");
  bubble.setAttribute("aria-label", "Open chat");
  bubble.style.cssText = "position:fixed;bottom:20px;right:20px;width:60px;height:60px;border-radius:50%;border:none;" +
    "background:" + colour + ";color:#fff;cursor:pointer;z-index:2147483000;display:flex;align-items:center;justify-content:center;" +
    "box-shadow:0 10px 30px -8px rgba(0,0,0,.45);transition:transform .15s";
  var chatIcon = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.6c-.5.4-1.3.1-1.3-.6V16A2.5 2.5 0 0 1 4 13.5z" fill="#fff"/></svg>';
  var closeIcon = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>';
  bubble.innerHTML = chatIcon;

  var teaser = document.createElement("div");
  teaser.style.cssText = "position:fixed;bottom:92px;right:20px;max-width:240px;background:#fff;color:#0e1b2c;font:14px/1.4 -apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;" +
    "padding:11px 14px;border-radius:12px;box-shadow:0 12px 30px -10px rgba(0,0,0,.35);z-index:2147483000;display:none;cursor:pointer";
  teaser.textContent = "Questions? Ask here and get an answer straight away.";

  var frame = document.createElement("iframe");
  frame.title = "Chat";
  frame.setAttribute("allow", "clipboard-write");
  function place() {
    frame.style.cssText = small()
      ? "position:fixed;inset:0;width:100%;height:100%;border:none;z-index:2147483001;background:#fff;display:" + (open ? "block" : "none")
      : "position:fixed;bottom:92px;right:20px;width:380px;height:620px;max-height:calc(100vh - 110px);border:none;border-radius:16px;" +
        "z-index:2147483000;box-shadow:0 20px 50px -16px rgba(0,0,0,.5);background:#fff;display:" + (open ? "block" : "none");
  }

  function toggle(v) {
    open = typeof v === "boolean" ? v : !open;
    if (open && !loaded) { frame.src = api + "/c/" + bot; loaded = true; }
    teaser.style.display = "none";
    place();
    bubble.innerHTML = open ? closeIcon : chatIcon;
    bubble.setAttribute("aria-label", open ? "Close chat" : "Open chat");
  }
  bubble.addEventListener("click", function () { toggle(); });
  teaser.addEventListener("click", function () { toggle(true); });
  window.addEventListener("message", function (e) {
    if (e.source === frame.contentWindow && e.data && e.data.keptdesk === "close") toggle(false);
  });
  window.addEventListener("resize", place);

  place();
  document.body.appendChild(frame);
  document.body.appendChild(teaser);
  document.body.appendChild(bubble);

  try {
    if (!sessionStorage.getItem("keptdesk_teased")) {
      setTimeout(function () { if (!open) { teaser.style.display = "block"; sessionStorage.setItem("keptdesk_teased", "1"); } }, 8000);
    }
  } catch (e) {}
})();
