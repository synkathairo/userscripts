// ==UserScript==
// @name         Wikipedia with MathJax 4
// @namespace    github.com/synkathairo/userscripts
// @version      2.0
// @license      MIT
// @description  Replaces Wikipedia math images with MathJax 4 CHTML rendering.
// @author       synkathairo
// @match        https://*.wikipedia.org/wiki/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @run-at       document-end
// @updateURL    https://raw.githubusercontent.com/synkathairo/userscripts/refs/heads/main/wiki/wikipedia-mathjax4.user.js
// ==/UserScript==

(function() {
    'use strict';

    // --- Settings -------------------------------------------------------------
    const DEFAULT_SETTINGS = { semantic: false };
    const SETTINGS_KEY = 'wikiMathJaxSettings';

    function loadSettings() {
        try {
            const stored = GM_getValue(
                SETTINGS_KEY,
                JSON.stringify(DEFAULT_SETTINGS)
            );

            return {
                ...DEFAULT_SETTINGS,
                ...JSON.parse(stored)
            };
        } catch (e) {
            console.error('Could not load settings:', e);
            return { ...DEFAULT_SETTINGS };
        }
    }

    function saveSettings(settings) {
        GM_setValue(SETTINGS_KEY, JSON.stringify(settings));
    }

    const settings = loadSettings();

    // --- Menu command ---------------------------------------------------------
    GM_registerMenuCommand(
        `Semantic Enrichment: ${settings.semantic ? 'ON' : 'OFF'}`,
        () => {
            settings.semantic = !settings.semantic;
            saveSettings(settings);
            location.reload();
        },
        {
            title: 'Toggle semantic enrichment (applies after reload)'
        }
    );

    // --- Find Wikipedia math --------------------------------------------------

    const mathImages = document.querySelectorAll(
        'img.mwe-math-fallback-image-inline, img.mwe-math-fallback-image-display'
    );

    // If there is no math, the menu still remains available.
    if (mathImages.length === 0) {
        return;
    }

    // --- Adjust MathJax math sizing -------------------------------------------

    const style = document.createElement('style');

    style.textContent = `
        mjx-container[jax="CHTML"] {
            /*font-size-adjust: ex-height from-font;*/
            font-size-adjust: 0.5;
        }
    `;

    document.head.appendChild(style);

    // --- Configure MathJax 4 --------------------------------------------------

    const mathJaxConfig = {
        loader: {
            load: ['[tex]/autoload']
        },

        tex: {
            inlineMath: [
                ['$', '$'],
                ['\\(', '\\)']
            ],

            displayMath: [
                ['$$', '$$'],
                ['\\[', '\\]']
            ]
        },

        chtml: {
            matchFontHeight: true
        },

        options: {
            enableEnrichment: settings.semantic
        }
    };

    window.MathJax = mathJaxConfig;

    // --- Load MathJax 4 -------------------------------------------------------

    const script = document.createElement('script');

    script.src = 'https://cdn.jsdelivr.net/npm/mathjax@4/tex-mml-chtml.js';
    script.id = 'MathJax-script';
    script.async = true;

    // script.onload = () => {
    //     console.log(
    //         `MathJax loaded (semantic: ${settings.semantic})`
    //     );
    // };

    document.head.appendChild(script);

    // --- Replace images with MathJax source ----------------------------------

    mathImages.forEach(img => {
        const container = img.closest('.mwe-math-element');

        const annotation = container?.querySelector(
            'annotation[encoding="application/x-tex"]'
        );

        // Prefer Wikipedia's original TeX annotation.
        // Fall back to alt text for math without an annotation.
        const latex = annotation?.textContent || img.alt;

        const isInline = img.classList.contains(
            'mwe-math-fallback-image-inline'
        );

        const mathElement = document.createElement(
            isInline ? 'span' : 'div'
        );

        mathElement.textContent = isInline
            ? `\\(${latex}\\)`
            : `\\[${latex}\\]`;

        img.parentNode.replaceChild(mathElement, img);
    });
})();