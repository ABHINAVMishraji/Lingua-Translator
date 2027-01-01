'use strict';

const $ = selector => document.querySelector(selector);
const input = $('#input');
const output = $('#output');
const submit = $('#translate');
const picker = $('#languages');
const filter = $('#filter');
const details = $('#details');
const content = $('#content');
const limit = 1000;
const records = [];
let from = 'en', to = 'es';
let pending, speaking, noticeTimer, choosing;

function notify(message) {
  clearTimeout(noticeTimer);
  $('#notice').textContent = message;
  noticeTimer = setTimeout(() => $('#notice').textContent = '', 4200);
}

function setIcon(button, name, label) {
  button.querySelector('use').setAttribute('href', '#' + name);
  button.title = label;
  button.setAttribute('aria-label', label);
}

function refreshControls() {
  const length = Array.from(input.value).length;
  $('#count').textContent = length.toLocaleString('en-US') + ' / 1,000';
  $('#clear').hidden = !length;
  document.querySelectorAll('.source .tools button').forEach(b => b.disabled = !input.value.trim());
  document.querySelectorAll('.target .tools button').forEach(b => b.disabled = !output.textContent);
  submit.disabled = !!pending;
  submit.firstChild.nodeValue = pending ? 'Translating ' : 'Translate ';
  $('#placeholder').textContent = pending ? 'Translating…' : 'Translation';
}

function resetOutput() {
  stopSpeech();
  pending?.abort();
  pending = null;
  output.textContent = '';
  notify('');
  refreshControls();
}

input.addEventListener('input', () => {
  const chars = Array.from(input.value);
  resetOutput();
  if (chars.length > limit) {
    input.value = chars.slice(0, limit).join('');
    notify('Only the first 1,000 characters fit. Translate the rest separately.');
    refreshControls();
  }
});
$('#clear').onclick = () => {
  input.value = '';
  resetOutput();
  input.focus();
};

async function translate() {
  const text = input.value;
  if (pending) return;
  if (!text.trim()) {
    input.focus();
    notify('Enter some text to translate.');
    return;
  }
  if (Array.from(text).length > limit) {
    notify('Shorten your text to 1,000 characters to translate it.');
    return;
  }
  resetOutput();
  const request = pending = new AbortController();
  const timer = setTimeout(() => request.abort(), 30000);
  refreshControls();
  try {
    const result = await translateText(text, from, to, request.signal);
    if (pending !== request) return;
    output.textContent = result;
    output.scrollTop = 0;
    const index = records.findIndex(r => r.from === from && r.to === to && r.text === text);
    if (index >= 0) records.splice(index, 1);
    records.unshift({ from, to, text, result });
    if (records.length > 20) records.pop();
  } catch (error) {
    if (pending !== request) return;
    if (request.signal.aborted) notify('Translation timed out. Please try again.');
    else if (error instanceof TypeError) notify('Translation connection failed. Check your internet connection or use Start Lingua.cmd.');
    else notify(error.message);
  } finally {
    clearTimeout(timer);
    if (pending === request) {
      pending = null;
      refreshControls();
    }
  }
}

submit.onclick = translate;
if (/Mac|iPhone|iPad/.test(navigator.platform)) $('#modifier').textContent = '⌘';
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !$('dialog[open]')) {
    e.preventDefault();
    translate();
  }
});

function renderPair() {
  for (const [id, code, label] of [['#from', from, 'Source'], ['#to', to, 'Target']]) {
    const [name, country] = languages[code];
    $(id + ' img').src = 'assets/flags/' + country + '.svg';
    $(id + ' span').textContent = name;
    $(id).setAttribute('aria-label', label + ' language, ' + name);
  }
  input.lang = from;
  output.lang = to;
  $('#phrases').replaceChildren();
  for (const phrase of languages[from].slice(3)) {
    const button = document.createElement('button');
    button.textContent = phrase;
    button.lang = from;
    button.dir = 'auto';
    button.onclick = () => {
      input.value = phrase;
      resetOutput();
      input.focus();
    };
    $('#phrases').append(button);
  }
  refreshControls();
}

function swap() {
  const original = input.value, result = output.textContent;
  resetOutput();
  [from, to] = [to, from];
  if (result) {
    input.value = result;
    output.textContent = original;
  }
  renderPair();
}
$('#switch').onclick = swap;

function showOptions() {
  const list = $('#options');
  const query = filter.value.toLowerCase().trim();
  list.replaceChildren();
  for (const [code, [name, flag]] of Object.entries(languages)) {
    if (!name.toLowerCase().includes(query) && !code.toLowerCase().startsWith(query)) continue;
    const selected = code === (choosing === 'from' ? from : to);
    const option = document.createElement('button');
    option.setAttribute('aria-pressed', selected);
    const img = new Image();
    img.className = 'flag';
    img.src = 'assets/flags/' + flag + '.svg';
    img.alt = '';
    option.append(img, name);
    if (selected) option.insertAdjacentHTML('beforeend','<svg><use href="#check"/></svg>');
    option.onclick = () => {
      picker.close();
      if (selected) return;
      if (code === (choosing === 'from' ? to : from)) return swap();
      if (choosing === 'from') from = code;
      else to = code;
      resetOutput();
      renderPair();
    };
    list.append(option);
  }
  if (!list.childElementCount) list.append('No languages found.');
  list.scrollTop = 0;
}

for (const id of ['from','to']) {
  $('#' + id).onclick = () => {
    choosing = id;
    $('#language-title').textContent = id === 'from' ? 'Source language' : 'Target language';
    filter.value = '';
    showOptions();
    picker.showModal();
  };
}
filter.oninput = showOptions;
filter.onkeydown = event => {
  if (event.key !== 'Enter' || event.isComposing) return;
  event.preventDefault();
  event.stopPropagation();
  $('#options button')?.click();
};

function stopSpeech() {
  if (!speaking) return;
  const { button, label } = speaking;
  speaking = null;
  speechSynthesis.cancel();
  setIcon(button, 'sound', label);
}
function readAloud(button, text, locale) {
  const same = speaking?.button === button;
  stopSpeech();
  if (same) return;
  if (!window.speechSynthesis) return notify('Read-aloud is unavailable in this browser.');
  const speech = new SpeechSynthesisUtterance(text);
  speech.lang = locale;
  const voices = speechSynthesis.getVoices();
  const voice = voices.find(v => v.lang === locale) ||
    voices.find(v => v.lang.split('-')[0] === locale.split('-')[0]);
  if (voice) speech.voice = voice;
  else if (voices.length) return notify('No voice is installed for this language.');
  speaking = { button, speech, label: button.title };
  setIcon(button, 'stop', 'Stop listening');
  speech.onend = speech.onerror = e => {
    if (speaking?.speech !== speech) return;
    if (e.type === 'error') notify('Could not play audio for this language.');
    setIcon(button, 'sound', speaking.label);
    speaking = null;
  };
  speechSynthesis.speak(speech);
}
window.addEventListener('pagehide', stopSpeech);
for (const side of ['.source', '.target']) {
  const source = side === '.source';
  const value = () => source ? input.value : output.textContent;
  const listen = $(side + ' .listen');
  listen.onclick = () => readAloud(listen, value(), languages[source ? from : to][2]);
  $(side + ' .clipboard').onclick = async () => {
    try {
      await navigator.clipboard.writeText(value());
      notify('Copied to clipboard');
    } catch {
      if (source) input.select();
      else window.getSelection().selectAllChildren(output);
      notify('Text selected. Use your device’s copy command.');
    }
  };
}

document.querySelectorAll('dialog').forEach(dialog => {
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.onclick = event => {
    if (event.target === dialog && !dialog.matches(':hover')) dialog.close();
  };
});

function openDetail(title, text = '', expanded = false) {
  $('#detail-title').textContent = title;
  content.classList.toggle('large', expanded);
  content.textContent = text;
  content.dir = expanded ? 'auto' : 'ltr';
  content.lang = expanded ? to : 'en';
  details.showModal();
  content.scrollTop = 0;
}
$('#expand-output').onclick = () => openDetail(languages[to][0] + ' translation', output.textContent, true);
$('#privacy').onclick = () => openDetail('Privacy',
  'When you select Translate, Lingua sends your text and language pair to Google Translate. Avoid entering sensitive information.\n\nThis page keeps the last 20 translations in memory until you clear history, refresh, or close the page. Your browser provides read-aloud and may use an online voice service.');

$('#open-history').onclick = () => {
  const empty = 'Your translations will appear here until you refresh or close this page.';
  openDetail('Translation history', records.length ? '' : empty);
  if (!records.length) return;
  for (const record of records) {
    const row = document.createElement('button');
    row.className = 'record';
    const pair = languages[record.from][0] + ' → ' + languages[record.to][0];
    for (const text of [pair, record.text, record.result]) {
      const line = document.createElement('span');
      line.dir = 'auto';
      line.textContent = text;
      row.append(line);
    }
    row.onclick = () => {
      resetOutput();
      ({ from, to } = record);
      input.value = record.text;
      output.textContent = record.result;
      renderPair();
      details.close();
    };
    content.append(row);
  }
  const erase = document.createElement('button');
  erase.className = 'erase';
  erase.textContent = 'Clear history';
  erase.onclick = () => {
    records.length = 0;
    content.textContent = empty;
  };
  content.append(erase);
};

$('#theme').onclick = () => {
  const dark = document.documentElement.classList.toggle('dark');
  setIcon($('#theme'), dark ? 'sun' : 'moon', dark ? 'Use light theme' : 'Use dark theme');
};
renderPair();
