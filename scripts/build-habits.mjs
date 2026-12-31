#!/usr/bin/env node
// 从 hbshun.journal 的每日记录中生成习惯热力图数据。
import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';

const TASKS = [
  { key: 'exercise', name: '运动', pattern: /^- \[[xX]\]\s*五分钟运动/m },
  { key: 'english', name: '英语', pattern: /^- \[[xX]\]\s*英语十分钟（朗读或对话）/m },
  { key: 'expression', name: '表达', pattern: /^- \[[xX]\]\s*30～60 秒表达录音/m },
];

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const journalDir = path.resolve(arg('journal', '../hbshun.journal'));
const outFile = path.resolve(arg('out', 'assets/habits.json'));
const pageDir = path.resolve(arg('pages', '.'));

const config = parseYaml(fs.readFileSync(path.join(journalDir, 'gfbook.yaml'), 'utf8'));
const entries = Array.isArray(config.chapters) ? config.chapters : [];
const days = {};

for (const entry of entries) {
  if (!entry.date || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) continue;
  const file = path.join(journalDir, 'chapters', `${entry.id}.md`);
  if (!fs.existsSync(file)) continue;
  const markdown = fs.readFileSync(file, 'utf8');
  const checks = {};
  for (const task of TASKS) checks[task.key] = task.pattern.test(markdown);
  if (Object.values(checks).some(Boolean)) days[entry.date] = checks;
}

const data = {
  generatedAt: new Date().toISOString(),
  tasks: TASKS.map(({ key, name }) => ({ key, name })),
  days,
};

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(data, null, 2));

const page = (task) => `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${task.name}打卡 · 邦邦PaL</title>
  <link rel="stylesheet" href="assets/css/main.css">
  <style>
    body { padding: 3rem 1rem; }
    .habits { width: min(1100px, 100%); margin: 0 auto; }
    .calendar { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1rem; }
    .month { border: 1px solid #e3e3e3; border-radius: 8px; padding: .8rem; background: #fff; }
    .month h3 { margin: 0 0 .6rem; font-size: 1rem; }
    .weekdays, .days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; }
    .weekdays span { font-size: 11px; color: #888; text-align: center; }
    .day { aspect-ratio: 1; min-height: 24px; display: flex; align-items: center; justify-content: center; border: 1px solid #ddd; border-radius: 4px; background: #fff; font-size: 12px; color: #555; }
    .day.empty { border-color: transparent; background: transparent; }
    .day.done { background: #40c463; border-color: #30a14e; color: #fff; font-weight: 600; }
    .day.future { background: #fafafa; color: #bbb; }
    .legend { color: #777; font-size: 12px; margin-top: .5rem; }
  </style>
</head>
<body>
  <main class="habits">
    <header><h1>${task.name}打卡</h1><p>绿色表示当天完成了${task.name}，白色表示没有记录。</p></header>
    <section id="chart"></section>
    <p class="legend">数据来自 hbshun.journal 的每日记录。</p>
  </main>
  <script>
    const task = ${JSON.stringify(task)};
    const root = document.getElementById('chart');
    const today = new Date();
    const year = today.getFullYear();
    const start = new Date(Date.UTC(year, 0, 1));
    const end = new Date(Date.UTC(year, 11, 31));
    const firstSunday = new Date(start);
    firstSunday.setUTCDate(firstSunday.getUTCDate() - firstSunday.getUTCDay());
    const dateKey = (date) => date.toISOString().slice(0, 10);
    fetch('assets/habits.json')
      .then((response) => response.json())
      .then((data) => {
        const grid = document.createElement('div');
        grid.className = 'grid';
        const label = document.createElement('div');
        label.className = 'label';
        label.textContent = task.name;
        grid.appendChild(label);
        const cursor = new Date(firstSunday);
        while (cursor <= end) {
          for (let day = 0; day < 7; day += 1) {
            const key = dateKey(cursor);
            const isFuture = cursor > today || cursor < start || cursor > end;
            const done = !isFuture && data.days[key] && data.days[key][task.key];
            const cell = document.createElement('div');
            cell.className = \`cell\${done ? ' done' : ''}\${isFuture ? ' future' : ''}\`;
            cell.title = \`\${key}\${done ? '：已完成' : ''}\`;
            grid.appendChild(cell);
            cursor.setUTCDate(cursor.getUTCDate() + 1);
          }
        }
        root.appendChild(grid);
      });
  </script>
</body>
</html>`;

fs.mkdirSync(pageDir, { recursive: true });
for (const task of TASKS) {
  fs.writeFileSync(path.join(pageDir, `habit-${task.key}.html`), page(task));
}

console.log(`Built habit heatmap data for ${Object.keys(days).length} days into ${outFile}`);
