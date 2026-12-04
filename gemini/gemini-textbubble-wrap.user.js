// ==UserScript==
// @name         Gemini User Bubble Shrink-Wrap
// @namespace    github.com/synkathairo/userscripts
// @version      1.0.2
// @license      MIT
// @description  Shrink-wraps multiline user message bubbles on gemini.google.com to the tightest wrapped line width so wrapped words don't leave a wide right-hand gap.
// @author       synkathairo
// @match        https://gemini.google.com/*
// @run-at       document-idle
// @grant        none
// @updateURL    https://raw.githubusercontent.com/synkathairo/userscripts/refs/heads/main/gemini/gemini-textbubble-wrap.user.js
// ==/UserScript==

(function () {
  'use strict';

  const BUBBLE_SELECTOR = '.user-query-bubble-with-background';
  let rafId = null;

  function shrinkWrapBubble(bubble) {
    if (!bubble || !bubble.isConnected) return;
    if (
      bubble.classList.contains('edit-mode') ||
      bubble.classList.contains('luminous-collapsed')
    ) {
      bubble.style.removeProperty('width');
      return;
    }

    const queryText = bubble.querySelector('.query-text');
    if (!queryText || queryText.classList.contains('collapsed')) {
      bubble.style.removeProperty('width');
      return;
    }

    // Reset inline width so the browser computes the natural wrapped layout first
    bubble.style.removeProperty('width');

    const naturalBorderBoxWidth = bubble.getBoundingClientRect().width;
    if (naturalBorderBoxWidth <= 0) return;

    const queryTextRect = queryText.getBoundingClientRect();

    // Walk visible text nodes (excluding screen-reader-only labels) and measure wrapped line rects
    const walker = document.createTreeWalker(queryText, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) {
          return NodeFilter.FILTER_REJECT;
        }
        const parent = node.parentElement;
        if (!parent || parent.closest('.cdk-visually-hidden')) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });

    const range = document.createRange();
    let minLeft = Infinity;
    let maxRight = -Infinity;
    let lineCount = 0;
    let lastTop = null;

    let textNode;
    while ((textNode = walker.nextNode())) {
      range.selectNodeContents(textNode);
      const rects = range.getClientRects();
      for (let i = 0; i < rects.length; i++) {
        const r = rects[i];
        if (r.width <= 0 || r.height <= 0) continue;
        if (r.left < minLeft) minLeft = r.left;
        if (r.right > maxRight) maxRight = r.right;
        if (lastTop === null || Math.abs(r.top - lastTop) > 4) {
          lineCount++;
          lastTop = r.top;
        }
      }
    }

    // Only shrink-wrap multiline bubbles where wrapped text leaves excess width
    if (lineCount < 2 || !isFinite(minLeft) || !isFinite(maxRight)) return;

    const style = getComputedStyle(bubble);
    const isBorderBox = style.boxSizing === 'border-box';
    const padAndBorderX =
      parseFloat(style.paddingLeft) +
      parseFloat(style.paddingRight) +
      parseFloat(style.borderLeftWidth) +
      parseFloat(style.borderRightWidth);

    // Preserve room if Gemini's collapse/expand button gutter is present
    const gutter = bubble.querySelector('.button-gutter, .luminous-toggle-container');
    const gutterW = gutter ? gutter.getBoundingClientRect().width : 0;

    // Anchor to queryText's left edge so indented bulleted/numbered lists keep their left padding
    const textSpanWidth = Math.max(maxRight - minLeft, maxRight - queryTextRect.left);

    // +2px subpixel safety margin so the tightest line never re-wraps onto an extra line
    const contentWidth = Math.ceil(textSpanWidth + gutterW + 2);
    const targetBorderBoxWidth = contentWidth + Math.ceil(padAndBorderX);

    if (targetBorderBoxWidth > 0 && targetBorderBoxWidth < naturalBorderBoxWidth - 2) {
      const cssWidth = isBorderBox ? targetBorderBoxWidth : contentWidth;
      bubble.style.setProperty('width', `${cssWidth}px`, 'important');
    }
  }

  function shrinkWrapAll() {
    rafId = null;
    const bubbles = document.querySelectorAll(BUBBLE_SELECTOR);
    for (let i = 0; i < bubbles.length; i++) {
      shrinkWrapBubble(bubbles[i]);
    }
  }

  function scheduleUpdate() {
    if (rafId !== null) return;
    rafId = requestAnimationFrame(shrinkWrapAll);
  }

  const observer = new MutationObserver(scheduleUpdate);
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class'],
  });

  window.addEventListener('resize', scheduleUpdate, { passive: true });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(scheduleUpdate);
  }

  scheduleUpdate();
})();
