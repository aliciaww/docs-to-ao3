/**
 * Runs when a user installs the Editor Add-on so the menu appears immediately.
 *
 * @param {Object} e The install event object.
 */
function onInstall(e) {
  onOpen(e);
}

/**
 * Adds the AO3 Formatter menu under Extensions when the Google Doc is opened.
 *
 * @param {Object} [e] The open event object.
 */
function onOpen(e) {
  DocumentApp.getUi()
    .createAddonMenu()
    .addItem('Open Sidebar', 'showSidebar')
    .addToUi();
}

/**
 * Displays the 300px AO3 Formatter sidebar without modifying the document.
 */
function showSidebar() {
  const html = HtmlService.createHtmlOutputFromFile('Sidebar')
    .setTitle('AO3 Formatter');
  DocumentApp.getUi().showSidebar(html);
}

/**
 * Reads the active Google Doc and returns AO3-formatted HTML chapters, word counts,
 * saved per-chapter status tags, and the active settings.
 *
 * @param {Object} [settings] Formatting and chapter-splitting options. Omit or pass null to use saved document settings.
 * @param {string} [settings.splitMode='HEADING1'] 'TITLE', 'SUBTITLE', 'HEADING1', 'HEADING2', 'HEADING3', or 'TABS'.
 * @param {boolean} [settings.convertDividers=true] Convert standalone *** / --- / ~~~ lines to <hr />.
 * @param {string} [settings.customDivider=''] Custom line-break divider text to convert to <hr />.
 * @param {boolean} [settings.dividerSpacing=false] Add blank lines before and after <hr /> dividers.
 * @param {boolean} [settings.stripBlankLines=true] Drop empty paragraphs.
 * @param {boolean} [settings.smartSpacing=true] Trim stray spaces inside formatting tags around punctuation.
 * @returns {{docTitle: string, totalWords: number, chapters: Array<{key: string, title: string, html: string, wordCount: number, status: string}>, settings: Object}}
 */
function getFormattedChapters(settings) {
  const opts = settings ? normalizeSettings_(settings) : getSavedSettings_();
  if (settings) {
    saveSettings_(opts);
  }

  const doc = DocumentApp.getActiveDocument();
  const docTitle = doc.getName() || 'Untitled';

  let chapters = [];
  if (opts.splitMode === 'TABS') {
    chapters = extractChaptersByTabs_(doc, opts);
  } else {
    const body = doc.getBody();
    chapters = extractChaptersByHeading_(body, docTitle, opts);
  }

  const savedMeta = getAllChapterMeta_();
  let totalWords = 0;
  chapters.forEach(function(ch) {
    totalWords += ch.wordCount;
    const meta = savedMeta[ch.key] || {};
    ch.status = normalizeStatus_(meta.status);
  });

  return {
    docTitle: docTitle,
    totalWords: totalWords,
    chapters: chapters,
    settings: opts
  };
}

/**
 * Saves a status tag for a specific chapter in DocumentProperties
 * without modifying the Google Doc content.
 *
 * @param {string} chapterKey Stable identifier for the chapter.
 * @param {string} status Status tag ('outline', 'draft', 'complete', or 'posted').
 * @returns {{key: string, status: string}}
 */
function saveChapterStatus(chapterKey, status) {
  if (!chapterKey) {
    throw new Error('Missing chapterKey when saving chapter status.');
  }

  const cleanStatus = normalizeStatus_(status);
  const props = PropertiesService.getDocumentProperties();
  const allMeta = getAllChapterMeta_();

  allMeta[chapterKey] = {
    status: cleanStatus
  };

  props.setProperty('AO3_CHAPTER_META', JSON.stringify(allMeta));

  return {
    key: chapterKey,
    status: cleanStatus
  };
}

/**
 * Normalizes legacy or empty status values to one of the four supported statuses.
 *
 * @param {string} [status]
 * @returns {string}
 */
function normalizeStatus_(status) {
  const s = (status || '').trim().toLowerCase();
  if (s === 'outline' || s === 'draft' || s === 'complete' || s === 'posted') {
    return s;
  }
  if (s === 'drafted' || s === 'in_progress') {
    return 'draft';
  }
  if (s === 'completed') {
    return 'complete';
  }
  return 'outline';
}

/**
 * Loads saved formatting and chapter-splitting settings from DocumentProperties.
 *
 * @returns {Object}
 */
function getSavedSettings_() {
  const raw = PropertiesService.getDocumentProperties().getProperty('AO3_SETTINGS');
  if (!raw) return normalizeSettings_({});
  try {
    const parsed = JSON.parse(raw);
    return normalizeSettings_(parsed && typeof parsed === 'object' ? parsed : {});
  } catch (err) {
    console.warn('Could not parse saved settings: ' + err.message);
    return normalizeSettings_({});
  }
}

/**
 * Persists formatting and chapter-splitting settings in DocumentProperties.
 *
 * @param {Object} opts
 */
function saveSettings_(opts) {
  PropertiesService.getDocumentProperties().setProperty('AO3_SETTINGS', JSON.stringify(opts));
}

/**
 * Loads all saved chapter metadata from DocumentProperties.
 *
 * @returns {Object<string, {status: string}>}
 */
function getAllChapterMeta_() {
  const raw = PropertiesService.getDocumentProperties().getProperty('AO3_CHAPTER_META');
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return (parsed && typeof parsed === 'object') ? parsed : {};
  } catch (err) {
    console.warn('Could not parse saved chapter metadata: ' + err.message);
    return {};
  }
}

/**
 * Builds a deterministic key for a heading-based chapter, disambiguating duplicate titles.
 *
 * @param {string} title
 * @param {Object<string, number>} seenCounts
 * @returns {string}
 */
function buildHeadingChapterKey_(title, seenCounts) {
  const base = (title || 'untitled').trim().toLowerCase();
  const count = (seenCounts[base] || 0) + 1;
  seenCounts[base] = count;
  return 'h:' + base + (count > 1 ? '#' + count : '');
}

/**
 * Normalizes incoming settings with safe defaults.
 *
 * @param {Object} [settings]
 * @returns {Object}
 */
function normalizeSettings_(settings) {
  const s = settings || {};
  const allowedModes = ['TITLE', 'SUBTITLE', 'HEADING1', 'HEADING2', 'HEADING3', 'TABS'];
  const splitMode = allowedModes.indexOf(s.splitMode) !== -1 ? s.splitMode : 'HEADING1';
  return {
    splitMode: splitMode,
    convertDividers: s.convertDividers !== false,
    customDivider: typeof s.customDivider === 'string' ? s.customDivider.trim() : '',
    dividerSpacing: s.dividerSpacing === true,
    stripBlankLines: s.stripBlankLines !== false,
    smartSpacing: s.smartSpacing !== false
  };
}

/**
 * Splits a document Body into chapters based on Title, Subtitle, or Heading 1–3 boundaries.
 *
 * @param {GoogleAppsScript.Document.Body} body
 * @param {string} docTitle
 * @param {Object} opts
 * @returns {Array<{key: string, title: string, html: string, wordCount: number}>}
 */
function extractChaptersByHeading_(body, docTitle, opts) {
  const headingMap = {
    TITLE: DocumentApp.ParagraphHeading.TITLE,
    SUBTITLE: DocumentApp.ParagraphHeading.SUBTITLE,
    HEADING1: DocumentApp.ParagraphHeading.HEADING1,
    HEADING2: DocumentApp.ParagraphHeading.HEADING2,
    HEADING3: DocumentApp.ParagraphHeading.HEADING3
  };
  const targetHeading = headingMap[opts.splitMode] || DocumentApp.ParagraphHeading.HEADING1;

  const chapters = [];
  const seenCounts = {};
  let currentTitle = docTitle;
  let currentHtmlParts = [];
  let currentWordCount = 0;
  let hasSeenHeading = false;

  const numChildren = body.getNumChildren();
  for (let i = 0; i < numChildren; i++) {
    const child = body.getChild(i);
    const type = child.getType();

    if (type === DocumentApp.ElementType.PARAGRAPH) {
      const para = child.asParagraph();
      if (para.getHeading() === targetHeading) {
        const headingText = cleanPlainText_(para.getText());
        if (hasSeenHeading || currentHtmlParts.length > 0) {
          chapters.push({
            key: buildHeadingChapterKey_(currentTitle, seenCounts),
            title: currentTitle,
            html: currentHtmlParts.join('\n'),
            wordCount: currentWordCount
          });
        }
        hasSeenHeading = true;
        currentTitle = headingText || ('Chapter ' + (chapters.length + 1));
        currentHtmlParts = [];
        currentWordCount = 0;
        continue;
      }
    }

    const rendered = renderBodyChild_(child, opts);
    if (rendered.html) {
      currentHtmlParts.push(rendered.html);
      currentWordCount += rendered.wordCount;
    }
  }

  if (hasSeenHeading || currentHtmlParts.length > 0) {
    chapters.push({
      key: buildHeadingChapterKey_(currentTitle, seenCounts),
      title: currentTitle,
      html: currentHtmlParts.join('\n'),
      wordCount: currentWordCount
    });
  }

  return chapters;
}

/**
 * Extracts each Google Docs Tab (including nested child tabs) as a separate chapter.
 *
 * @param {GoogleAppsScript.Document.Document} doc
 * @param {Object} opts
 * @returns {Array<{key: string, title: string, html: string, wordCount: number}>}
 */
function extractChaptersByTabs_(doc, opts) {
  if (typeof doc.getTabs !== 'function') {
    const fallback = renderBodyAsSingleChapter_(doc.getBody(), doc.getName() || 'Chapter 1', opts);
    fallback.key = 'tab:default';
    return [fallback];
  }

  const allTabs = [];
  collectTabsRecursive_(doc.getTabs(), allTabs);

  if (allTabs.length === 0) {
    const fallback = renderBodyAsSingleChapter_(doc.getBody(), doc.getName() || 'Chapter 1', opts);
    fallback.key = 'tab:default';
    return [fallback];
  }

  return allTabs.map(function(tab, idx) {
    const docTab = tab.asDocumentTab();
    const title = (typeof tab.getTitle === 'function' ? tab.getTitle() : '') || ('Tab ' + (idx + 1));
    const tabId = (typeof tab.getId === 'function' ? tab.getId() : ('idx_' + idx));
    const rendered = renderBodyAsSingleChapter_(docTab.getBody(), title, opts);
    rendered.key = 'tab:' + tabId;
    return rendered;
  });
}

/**
 * Recursively flattens top-level and child tabs in document order.
 *
 * @param {Array} tabs
 * @param {Array} out
 */
function collectTabsRecursive_(tabs, out) {
  for (let i = 0; i < tabs.length; i++) {
    const tab = tabs[i];
    out.push(tab);
    if (typeof tab.getChildTabs === 'function') {
      const children = tab.getChildTabs();
      if (children && children.length > 0) {
        collectTabsRecursive_(children, out);
      }
    }
  }
}

/**
 * Renders an entire Body into a single chapter object.
 *
 * @param {GoogleAppsScript.Document.Body} body
 * @param {string} title
 * @param {Object} opts
 * @returns {{title: string, html: string, wordCount: number}}
 */
function renderBodyAsSingleChapter_(body, title, opts) {
  const parts = [];
  let wordCount = 0;
  const numChildren = body.getNumChildren();

  for (let i = 0; i < numChildren; i++) {
    const rendered = renderBodyChild_(body.getChild(i), opts);
    if (rendered.html) {
      parts.push(rendered.html);
      wordCount += rendered.wordCount;
    }
  }

  return {
    title: title,
    html: parts.join('\n'),
    wordCount: wordCount
  };
}

/**
 * Returns the AO3 HTML for a horizontal divider, optionally padded with blank lines.
 *
 * @param {Object} opts
 * @returns {string}
 */
function renderDividerHtml_(opts) {
  if (opts && opts.dividerSpacing) {
    return '<p><br /></p>\n<hr />\n<p><br /></p>';
  }
  return '<hr />';
}

/**
 * Converts a top-level Body child element into AO3 HTML and a word count.
 *
 * @param {GoogleAppsScript.Document.Element} child
 * @param {Object} opts
 * @returns {{html: string, wordCount: number}}
 */
function renderBodyChild_(child, opts) {
  const type = child.getType();

  if (type === DocumentApp.ElementType.HORIZONTAL_RULE) {
    return { html: renderDividerHtml_(opts), wordCount: 0 };
  }

  if (type === DocumentApp.ElementType.PARAGRAPH) {
    return renderParagraph_(child.asParagraph(), opts);
  }

  if (type === DocumentApp.ElementType.LIST_ITEM) {
    return renderParagraph_(child.asListItem(), opts, true);
  }

  if (type === DocumentApp.ElementType.TABLE) {
    const table = child.asTable();
    const rowsHtml = [];
    let words = 0;
    for (let r = 0; r < table.getNumRows(); r++) {
      const row = table.getRow(r);
      for (let c = 0; c < row.getNumCells(); c++) {
        const cell = row.getCell(c);
        for (let k = 0; k < cell.getNumChildren(); k++) {
          const res = renderBodyChild_(cell.getChild(k), opts);
          if (res.html) {
            rowsHtml.push(res.html);
            words += res.wordCount;
          }
        }
      }
    }
    return { html: rowsHtml.join('\n'), wordCount: words };
  }

  return { html: '', wordCount: 0 };
}

/**
 * Renders a Paragraph or ListItem into AO3-safe HTML.
 *
 * @param {GoogleAppsScript.Document.Paragraph|GoogleAppsScript.Document.ListItem} para
 * @param {Object} opts
 * @param {boolean} [isListItem=false]
 * @returns {{html: string, wordCount: number}}
 */
function renderParagraph_(para, opts, isListItem) {
  let hasHorizontalRule = false;
  let hasTextContent = false;
  const numChildren = para.getNumChildren();

  for (let i = 0; i < numChildren; i++) {
    const child = para.getChild(i);
    if (child.getType() === DocumentApp.ElementType.HORIZONTAL_RULE) {
      hasHorizontalRule = true;
    } else if (child.getType() === DocumentApp.ElementType.TEXT) {
      if (child.asText().getText().trim().length > 0) {
        hasTextContent = true;
      }
    }
  }

  if (hasHorizontalRule && !hasTextContent) {
    return { html: renderDividerHtml_(opts), wordCount: 0 };
  }

  const rawText = para.getText();
  const trimmedPlain = cleanPlainText_(rawText);

  if (!trimmedPlain) {
    if (opts.stripBlankLines) {
      return { html: '', wordCount: 0 };
    }
    return { html: '<p><br /></p>', wordCount: 0 };
  }

  if (opts.convertDividers && isSceneDivider_(trimmedPlain, opts.customDivider)) {
    return { html: renderDividerHtml_(opts), wordCount: 0 };
  }

  const innerHtml = renderInlineChildren_(para, opts);
  if (!innerHtml) {
    return opts.stripBlankLines
      ? { html: '', wordCount: 0 }
      : { html: '<p><br /></p>', wordCount: 0 };
  }

  const prefix = isListItem ? '&bull; ' : '';
  const headingTag = getHeadingTag_(para);
  if (headingTag) {
    return {
      html: '<' + headingTag + '>' + prefix + innerHtml + '</' + headingTag + '>',
      wordCount: countWords_(trimmedPlain)
    };
  }

  const alignAttr = getAlignAttribute_(para.getAlignment());
  const openTag = alignAttr ? '<p align="' + alignAttr + '">' : '<p>';

  return {
    html: openTag + prefix + innerHtml + '</p>',
    wordCount: countWords_(trimmedPlain)
  };
}

/**
 * Walks all inline children of a paragraph and converts character runs to nested HTML tags.
 *
 * @param {GoogleAppsScript.Document.Paragraph|GoogleAppsScript.Document.ListItem} para
 * @param {Object} opts
 * @returns {string}
 */
function renderInlineChildren_(para, opts) {
  const runs = [];
  const numChildren = para.getNumChildren();

  for (let i = 0; i < numChildren; i++) {
    const child = para.getChild(i);
    if (child.getType() !== DocumentApp.ElementType.TEXT) {
      continue;
    }
    const textElem = child.asText();
    const fullText = textElem.getText();
    if (!fullText) continue;

    const indices = textElem.getTextAttributeIndices();
    for (let j = 0; j < indices.length; j++) {
      const start = indices[j];
      const end = (j + 1 < indices.length) ? indices[j + 1] : fullText.length;
      const segment = fullText.substring(start, end);
      if (!segment) continue;

      runs.push({
        text: segment,
        strong: Boolean(textElem.isBold(start)),
        em: Boolean(textElem.isItalic(start)),
        u: Boolean(textElem.isUnderline(start)),
        s: Boolean(textElem.isStrikethrough(start))
      });
    }
  }

  return buildFormattedHtml_(runs, opts);
}

/**
 * Builds clean, properly nested inline HTML from style runs.
 *
 * @param {Array<{text: string, strong: boolean, em: boolean, u: boolean, s: boolean}>} runs
 * @param {Object} opts
 * @returns {string}
 */
function buildFormattedHtml_(runs, opts) {
  if (runs.length === 0) return '';

  const normalized = runs.map(function(r) {
    let t = r.text.replace(/\r\n|\r|\n/g, '\u0000');
    t = t.replace(/[ \t]+/g, ' ');
    return {
      text: t,
      strong: r.strong,
      em: r.em,
      u: r.u,
      s: r.s
    };
  });

  if (opts.smartSpacing) {
    applySmartSpacing_(normalized);
  }

  const tagOrder = ['strong', 'em', 'u', 's'];
  let openTags = [];
  let html = '';

  for (let i = 0; i < normalized.length; i++) {
    const run = normalized[i];
    if (!run.text) continue;

    let closeFrom = openTags.length;
    for (let t = 0; t < openTags.length; t++) {
      const tag = openTags[t];
      if (!run[tag]) {
        closeFrom = t;
        break;
      }
    }

    for (let t = 0; t < tagOrder.length; t++) {
      const tag = tagOrder[t];
      if (run[tag] && openTags.indexOf(tag) === -1) {
        for (let k = 0; k < openTags.length; k++) {
          if (tagOrder.indexOf(openTags[k]) > t && k < closeFrom) {
            closeFrom = k;
          }
        }
      }
    }

    for (let t = openTags.length - 1; t >= closeFrom; t--) {
      html += '</' + openTags[t] + '>';
    }
    openTags = openTags.slice(0, closeFrom);

    for (let t = 0; t < tagOrder.length; t++) {
      const tag = tagOrder[t];
      if (run[tag] && openTags.indexOf(tag) === -1) {
        html += '<' + tag + '>';
        openTags.push(tag);
      }
    }

    let escaped = escapeHtml_(run.text);
    escaped = escaped.replace(/ *\u0000 */g, '<br />\n');
    html += escaped;
  }

  for (let t = openTags.length - 1; t >= 0; t--) {
    html += '</' + openTags[t] + '>';
  }

  return html
    .replace(/^(?: )+|(?: )+$/g, '')
    .replace(/ {2,}/g, ' ');
}

/**
 * Moves stray leading/trailing spaces outside inline formatting tags and
 * trims spaces before punctuation so punctuation sits flush against formatted words.
 *
 * @param {Array<{text: string, strong: boolean, em: boolean, u: boolean, s: boolean}>} runs
 */
function applySmartSpacing_(runs) {
  const punctRegex = /^[.,!?;:\)\]\u201D\u2019"'\u2014\u2013]/;

  for (let i = 0; i < runs.length; i++) {
    const run = runs[i];
    const hasFormat = run.strong || run.em || run.u || run.s;
    if (!hasFormat || !run.text) continue;

    if (run.text.charAt(0) === ' ') {
      run.text = run.text.substring(1);
      if (i > 0) {
        runs[i - 1].text += ' ';
      }
    }

    if (run.text.length > 0 && run.text.charAt(run.text.length - 1) === ' ') {
      run.text = run.text.substring(0, run.text.length - 1);
      const nextRun = (i + 1 < runs.length) ? runs[i + 1] : null;
      const nextStartsWithPunct = nextRun && punctRegex.test(nextRun.text.trim());
      if (nextRun && !nextStartsWithPunct && nextRun.text.charAt(0) !== ' ') {
        nextRun.text = ' ' + nextRun.text;
      }
    }
  }
}

/**
 * Checks whether a trimmed plain-text line is a standalone scene divider.
 *
 * @param {string} text
 * @param {string} [customDivider]
 * @returns {boolean}
 */
function isSceneDivider_(text, customDivider) {
  if (customDivider && cleanPlainText_(text) === cleanPlainText_(customDivider)) {
    return true;
  }
  return /^(\*(?:\s*\*){2,}|-{3,}|~{3,}|={3,}|_{3,})$/.test(text);
}

/**
 * Maps a Google Docs ParagraphHeading to an AO3-supported heading tag (h1-h6), or null.
 *
 * @param {GoogleAppsScript.Document.Paragraph|GoogleAppsScript.Document.ListItem} para
 * @returns {string|null}
 */
function getHeadingTag_(para) {
  if (typeof para.getHeading !== 'function') return null;
  const h = para.getHeading();
  if (h === DocumentApp.ParagraphHeading.HEADING1) return 'h1';
  if (h === DocumentApp.ParagraphHeading.HEADING2) return 'h2';
  if (h === DocumentApp.ParagraphHeading.HEADING3) return 'h3';
  if (h === DocumentApp.ParagraphHeading.HEADING4) return 'h4';
  if (h === DocumentApp.ParagraphHeading.HEADING5) return 'h5';
  if (h === DocumentApp.ParagraphHeading.HEADING6) return 'h6';
  return null;
}

/**
 * Maps DocumentApp.HorizontalAlignment to AO3's supported align attribute.
 *
 * @param {GoogleAppsScript.Document.HorizontalAlignment} alignment
 * @returns {string|null}
 */
function getAlignAttribute_(alignment) {
  if (alignment === DocumentApp.HorizontalAlignment.CENTER) return 'center';
  if (alignment === DocumentApp.HorizontalAlignment.RIGHT) return 'right';
  if (alignment === DocumentApp.HorizontalAlignment.JUSTIFY) return 'justify';
  return null;
}

/**
 * Collapses multiple spaces/tabs and trims leading/trailing whitespace.
 *
 * @param {string} text
 * @returns {string}
 */
function cleanPlainText_(text) {
  return (text || '').replace(/[\t ]+/g, ' ').trim();
}

/**
 * Counts words in cleaned plain text.
 *
 * @param {string} text
 * @returns {number}
 */
function countWords_(text) {
  const cleaned = (text || '').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

/**
 * Escapes HTML special characters in text content.
 *
 * @param {string} str
 * @returns {string}
 */
function escapeHtml_(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
