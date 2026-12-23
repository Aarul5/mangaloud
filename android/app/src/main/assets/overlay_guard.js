// Removes the ad layers that host blocking cannot stop: invisible full-screen links that turn
// any tap into a pop-under, blur screens that hide the comic behind a "bonus" prompt, and fake
// "confirm you are not a robot" boxes drawn by the page to look like a phone dialog (real page
// dialogs are closed by the app itself).
(function () {
  if (window.__mrGuard) return;
  window.__mrGuard = true;

  var MAX_Z = 2147483000;

  function isTrap(el) {
    var style = getComputedStyle(el);
    if (style.position !== "fixed") return false;
    var rect = el.getBoundingClientRect();
    var coversScreen =
      rect.width >= innerWidth * 0.6 && rect.height >= innerHeight * 0.6;
    var invisible = parseFloat(style.opacity) < 0.2;
    var blurs =
      (style.backdropFilter || style.webkitBackdropFilter || "").indexOf(
        "blur",
      ) >= 0;
    if (coversScreen && (invisible || blurs)) return true;
    return (parseInt(style.zIndex, 10) || 0) >= MAX_Z;
  }

  // Words a fake robot check uses. A real check (Cloudflare and the like) is a whole page or a
  // frame, never a small box floating over the comic, so only small floating boxes are removed.
  var FAKE_CHECK =
    /not\s+a\s+(ro)?bot|are\s+(a\s+)?human|verify\s+(that\s+)?you\s+are|confirm\s+(that\s+)?you\s+are/i;

  function floats(el) {
    var position = getComputedStyle(el).position;
    return position === "fixed" || position === "sticky";
  }

  function coversScreen(el) {
    var rect = el.getBoundingClientRect();
    return rect.width >= innerWidth * 0.6 && rect.height >= innerHeight * 0.6;
  }

  function removeFakeChecks() {
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var boxes = [];
    for (var node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!FAKE_CHECK.test(node.nodeValue)) continue;
      // The outermost floating layer around the text is the box (or its dimmed backdrop).
      var box = null;
      for (var el = node.parentElement; el && el !== document.body; el = el.parentElement) {
        if (floats(el)) box = el;
      }
      // Never the comic itself: some sites put the whole reader in a floating layer.
      if (box && box.textContent.length < 400 && box.querySelectorAll("img, canvas").length <= 2)
        boxes.push(box);
    }
    for (var i = 0; i < boxes.length; i++) {
      var box = boxes[i];
      var parent = box.parentElement;
      if (!parent) continue;
      // A dimmed full-screen backdrop next to the box goes too, if it holds nothing.
      for (var c = 0; c < parent.children.length; c++) {
        var other = parent.children[c];
        if (other !== box && floats(other) && coversScreen(other) &&
            other.textContent.trim().length === 0 && !other.querySelector("img"))
          other.remove();
      }
      box.remove();
      unlockScroll();
    }
  }

  // The page often stops scrolling while its box is up; let the reader scroll again.
  function unlockScroll() {
    [document.documentElement, document.body].forEach(function (el) {
      if (getComputedStyle(el).overflowY === "hidden")
        el.style.setProperty("overflow", "auto", "important");
    });
  }

  function unblur(el) {
    if (getComputedStyle(el).filter.indexOf("blur") >= 0)
      el.style.setProperty("filter", "none", "important");
  }

  function sweep() {
    if (!document.body) return;
    unblur(document.documentElement);
    unblur(document.body);
    removeFakeChecks();
    var candidates = document.querySelectorAll("body > *, body > * > *");
    for (var i = 0; i < candidates.length; i++) {
      var el = candidates[i];
      if (isTrap(el)) el.remove();
      else unblur(el);
    }
  }

  var queued = false;
  function sweepSoon() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () {
      queued = false;
      sweep();
    });
  }

  new MutationObserver(sweepSoon).observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
  setInterval(sweep, 1500);
  sweep();
})();
