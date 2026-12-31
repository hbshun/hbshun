#!/usr/bin/env node
// 从 hbshun.journal 的每日记录中生成习惯热力图数据。
import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';

const TASKS = [
  { key: 'exercise', name: '强身健体', pattern: /^- \[[xX]\]\s*五分钟运动/m },
  { key: 'english', name: '语言练习', pattern: /^- \[[xX]\]\s*英语十分钟（朗读或对话）/m },
  { key: 'expression', name: '所见所思', pattern: /^- \[[xX]\]\s*(?:30～60 秒表达录音|3～5 分钟所见所思)/m },
];

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const journalDir = path.resolve(arg('journal', '../hbshun.journal'));
const outFile = path.resolve(arg('out', 'assets/habits.json'));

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

console.log(`Built habit heatmap data for ${Object.keys(days).length} days into ${outFile}`);
