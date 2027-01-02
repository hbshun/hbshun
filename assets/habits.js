const root = document.getElementById('charts');
const today = new Date();
const year = today.getFullYear();
const start = new Date(Date.UTC(year, 0, 1));
const end = new Date(Date.UTC(year, 11, 31));
const firstSunday = new Date(start);
firstSunday.setUTCDate(firstSunday.getUTCDate() - firstSunday.getUTCDay());

function dateKey(date) {
  return date.toISOString().slice(0, 10);
}

function weeks() {
  const result = [];
  const cursor = new Date(firstSunday);
  while (cursor <= end) {
    const week = [];
    for (let day = 0; day < 7; day += 1) {
      const cell = new Date(cursor);
      const key = dateKey(cell);
      const isFuture = cell > today || cell < start || cell > end;
      week.push({ key, isFuture });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    result.push(week);
  }
  return result;
}

function renderTask(task, days) {
  const section = document.createElement('section');
  section.innerHTML = `<h2>${task.name}</h2><div class="heatmap"><div class="grid"></div></div>`;
  const grid = section.querySelector('.grid');
  const label = document.createElement('div');
  label.className = 'label';
  label.textContent = task.name;
  grid.appendChild(label);

  for (const week of weeks()) {
    for (const day of week) {
      const cell = document.createElement('div');
      const done = !day.isFuture && days[day.key] && days[day.key][task.key];
      cell.className = `cell${done ? ' done' : ''}${day.isFuture ? ' future' : ''}`;
      cell.title = `${day.key}${done ? '：已完成' : day.isFuture ? '' : '：未记录'}`;
      grid.appendChild(cell);
    }
  }
  return section;
}

fetch('assets/habits.json')
  .then((response) => response.json())
  .then((data) => {
    for (const task of data.tasks) root.appendChild(renderTask(task, data.days));
  })
  .catch(() => {
    root.textContent = '习惯数据还没有生成。';
  });
