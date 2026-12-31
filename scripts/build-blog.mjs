#!/usr/bin/env node
// 把 gfbook 日记仓库（hbshun/hbshun.journal）生成到站点产物目录。
// 用法：node scripts/build-blog.mjs --journal .journal --out _site
import fs from 'node:fs';
import path from 'node:path';
import { Marked } from 'marked';
import { parse as parseYaml } from 'yaml';

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
const EXCERPT_LENGTH = 120;

const marked = new Marked({ gfm: true, breaks: true });

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const journalDir = path.resolve(arg('journal', '.journal'));
const outDir = path.resolve(arg('out', '_site'));
const siteDir = process.cwd();

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function parseDate(value) {
  const [y, m, d] = String(value).split('-').map(Number);
  return { y, m, d };
}

function formatDate({ y, m, d }) {
  return `${y}年${m}月${d}日`;
}

function weekday({ y, m, d }) {
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

const updatedFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

function plainText(markdown) {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function excerpt(markdown) {
  const text = plainText(markdown);
  return text.length > EXCERPT_LENGTH ? `${text.slice(0, EXCERPT_LENGTH)}…` : text;
}

function renderMarkdown(markdown) {
  return marked
    .parse(markdown)
    .replace(/<a href="/g, '<a target="_blank" rel="noopener noreferrer nofollow" href="');
}

function copyRecursive(from, to) {
  if (!fs.existsSync(from)) return;
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const source = path.join(from, entry.name);
    const target = path.join(to, entry.name);
    if (entry.isDirectory()) {
      copyRecursive(source, target);
    } else if (entry.isFile()) {
      fs.copyFileSync(source, target);
    }
  }
}

function layout({ title, toc, activeId, content }) {
  const tocHtml = toc
    .map((chapter) => {
      const active = chapter.id === activeId;
      const attrs = active ? ' class="depth-0 active" aria-current="page"' : ' class="depth-0"';
      return `<a${attrs} href="ch-${chapter.id}.html">${escapeHtml(chapter.title)}</a>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} · 邦邦PaL</title>
<link rel="stylesheet" href="style.css">
<link rel="icon" href="/images/logo.jpg">

</head>
<body>
<header class="topbar">
<a class="brand" href="/">邦邦PaL</a>
<a class="book" href="index.html">${escapeHtml(title)}</a>
</header>
<div class="layout">
<aside class="sidebar">
<input id="toc-toggle" class="toc-toggle" type="checkbox">
<label for="toc-toggle" class="toc-toggle-label">目录</label>
<a class="book-link" href="index.html">${escapeHtml(title)}</a>
<nav class="toc">
${tocHtml}
</nav>
</aside>
<main class="content">
${content}
</main>
</div>
</body>
</html>
`;
}

function indexPage(book) {
  const items = [...book.chapters].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const rows = [];
  let currentMonth = null;

  for (const chapter of items) {
    const month = `${chapter.date.y}年${chapter.date.m}月`;
    if (month !== currentMonth) {
      currentMonth = month;
      rows.push(`<li class="timeline-month">${month}</li>`);
    }
    rows.push(
      `<li class="timeline-item"><a class="timeline-link" href="ch-${chapter.id}.html">` +
        `<span class="timeline-title">${escapeHtml(chapter.title)}</span>` +
        `<span class="timeline-date-inline">${formatDate(chapter.date)} ${weekday(chapter.date)}</span>` +
        `<span class="timeline-excerpt">${escapeHtml(chapter.excerpt)}</span></a></li>`,
    );
  }

  const meta = `${book.chapters.length} 篇 · 更新于 ${book.updatedAt}`;
  const content =
    `<div class="book-intro"><h1>${escapeHtml(book.title)}</h1><div class="meta">${meta}</div></div>\n` +
    `<ol class="timeline">\n${rows.join('\n')}\n</ol>`;

  return layout({ title: book.title, toc: book.chapters, activeId: null, content });
}

function chapterPage(book, chapter, index) {
  const prev = book.chapters[index - 1];
  const next = book.chapters[index + 1];

  const prevHtml = prev
    ? `<a class="pager-prev" href="ch-${prev.id}.html"><span>上一篇</span>${escapeHtml(prev.title)}</a>`
    : '<span></span>';
  const nextHtml = next
    ? `<a class="pager-next" href="ch-${next.id}.html"><span>下一篇</span>${escapeHtml(next.title)}</a>`
    : '<span></span>';

  const content =
    `<article>\n<h1 class="entry-title">${escapeHtml(chapter.title)}</h1>\n` +
    `<p class="entry-date">${formatDate(chapter.date)} ${weekday(chapter.date)}</p>\n` +
    `${chapter.html}\n</article>\n` +
    `<nav class="pager">${prevHtml}${nextHtml}</nav>`;

  return layout({ title: book.title, toc: book.chapters, activeId: chapter.id, content });
}

function readBook() {
  const config = parseYaml(fs.readFileSync(path.join(journalDir, 'gfbook.yaml'), 'utf8'));
  const entries = Array.isArray(config.chapters) ? config.chapters : [];

  const chapters = entries.map((entry) => {
    const markdownPath = path.join(journalDir, 'chapters', `${entry.id}.md`);
    const markdown = fs.existsSync(markdownPath) ? fs.readFileSync(markdownPath, 'utf8') : '';
    return {
      id: entry.id,
      title: entry.title || '无标题',
      date: parseDate(entry.date || '1970-01-01'),
      excerpt: excerpt(markdown),
      html: renderMarkdown(markdown),
    };
  });

  const latest = entries.reduce((max, entry) => Math.max(max, Number(entry.updated_time) || 0), 0);

  return {
    title: config.title || '日记',
    chapters,
    updatedAt: updatedFormatter.format(new Date(latest || Date.now())),
  };
}

function build() {
  const book = readBook();

  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  // 站点静态源码
  fs.copyFileSync(path.join(siteDir, 'index.html'), path.join(outDir, 'index.html'));
  fs.copyFileSync(path.join(siteDir, 'habits.html'), path.join(outDir, 'habits.html'));
  for (const task of ['exercise', 'english', 'expression']) {
    fs.copyFileSync(path.join(siteDir, `habit-${task}.html`), path.join(outDir, `habit-${task}.html`));
  }
  copyRecursive(path.join(siteDir, 'images'), path.join(outDir, 'images'));
  copyRecursive(path.join(siteDir, 'assets'), path.join(outDir, 'assets'));

  const cname = path.join(siteDir, 'CNAME');
  if (fs.existsSync(cname)) fs.copyFileSync(cname, path.join(outDir, 'CNAME'));

  fs.writeFileSync(path.join(outDir, '.nojekyll'), '');

  // 日记页面
  const blogDir = path.join(outDir, 'blog');
  fs.mkdirSync(blogDir, { recursive: true });
  fs.copyFileSync(path.join(siteDir, 'blog', 'style.css'), path.join(blogDir, 'style.css'));
  copyRecursive(path.join(journalDir, 'assets'), path.join(blogDir, 'assets'));

  fs.writeFileSync(path.join(blogDir, 'index.html'), indexPage(book));
  book.chapters.forEach((chapter, index) => {
    fs.writeFileSync(
      path.join(blogDir, `ch-${chapter.id}.html`),
      chapterPage(book, chapter, index),
    );
  });

  console.log(`Built ${book.chapters.length} diary entries into ${outDir}`);
}

build();
