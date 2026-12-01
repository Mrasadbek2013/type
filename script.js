const WORD_LISTS = {
  uz: [
    "va", "bu", "uchun", "bilan", "ham", "bir", "esa", "har", "yangi", "katta",
    "kichik", "yaxshi", "odam", "vaqt", "kun", "yil", "ish", "so'z", "kitob", "maktab",
    "dastur", "kompyuter", "dunyo", "hayot", "ilm", "bilim", "xalq", "davlat", "shahar", "uy",
    "bola", "ota", "ona", "do'st", "yo'l", "suv", "non", "quyosh", "osmon", "yer",
    "kitobxon", "tezlik", "klaviatura", "harf", "matn", "fikr", "maqsad", "natija", "harakat", "muvaffaqiyat",
    "bugun", "ertaga", "kecha", "hozir", "doim", "ba'zan", "albatta", "lekin", "chunki", "agar",
    "ko'p", "oz", "tez", "sekin", "baland", "past", "oq", "qora", "qizil", "ko'k",
    "yashil", "sariq", "go'zal", "kuchli", "aqlli", "mehnat", "tinchlik", "baxt", "quvonch", "umid",
    "texnologiya", "internet", "tarmoq", "kod", "tizim", "ekran", "oyna", "eshik", "stol", "stul"
  ],
  en: [
    "the", "be", "of", "and", "a", "to", "in", "he", "have", "it",
    "that", "for", "they", "with", "as", "not", "on", "she", "at", "by",
    "this", "we", "you", "do", "but", "from", "or", "which", "one", "would",
    "all", "will", "there", "say", "who", "make", "when", "can", "more", "if",
    "no", "man", "out", "other", "so", "what", "time", "up", "go", "about",
    "than", "into", "could", "state", "only", "new", "year", "some", "take", "come",
    "these", "know", "see", "use", "get", "like", "then", "first", "any", "work",
    "now", "may", "such", "give", "over", "think", "most", "even", "find", "day",
    "system", "program", "keyboard", "speed", "typing", "focus", "clean", "modern", "code", "world"
  ]
};

// Holat (State)
let config = {
  lang: 'uz',
  mode: 'time', // 'time' | 'words'
  amount: 30,
  punctuation: false,
  numbers: false,
  sound: true
};

let words = [];
let currentWordIndex = 0;
let currentInput = "";
let timer = null;
let timeLeft = 30;
let timeElapsed = 0;
let isRunning = false;
let isFinished = false;

// Statistika
let correctChars = 0;
let incorrectChars = 0;
let totalTypedChars = 0;
let wpmHistory = [];
let rawHistory = [];

// DOM elementlar
const wordsEl = document.getElementById('words');
const wordsWrapper = document.getElementById('words-wrapper');
const hiddenInput = document.getElementById('hidden-input');
const caretEl = document.getElementById('caret');
const timerDisplay = document.getElementById('timer-display');
const liveWpmEl = document.getElementById('live-wpm');
const typingScreen = document.getElementById('typing-screen');
const resultsScreen = document.getElementById('results-screen');

// Web Audio API orqali klaviatura ovozi
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playClickSound(isError = false) {
  if (!config.sound) return;
  if (audioCtx.state === 'suspended') audioCtx.resume();

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = isError ? 'sawtooth' : 'triangle';
  osc.frequency.setValueAtTime(isError ? 150 : 520 + Math.random() * 80, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(80, audioCtx.currentTime + 0.03);

  gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.03);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.035);
}

// So'zlarni generatsiya qilish
function generateWords(count) {
  const list = WORD_LISTS[config.lang];
  const puncts = ['.', ',', '!', '?', ';', ':'];
  const result = [];

  for (let i = 0; i < count; i++) {
    if (config.numbers && Math.random() < 0.15) {
      result.push(String(Math.floor(Math.random() * 999) + 1));
      continue;
    }
    let w = list[Math.floor(Math.random() * list.length)];
    if (config.punctuation) {
      if (i === 0 || Math.random() < 0.2) {
        w = w.charAt(0).toUpperCase() + w.slice(1);
      }
      if (Math.random() < 0.22) {
        w += puncts[Math.floor(Math.random() * puncts.length)];
      }
    }
    result.push(w);
  }
  return result;
}

function renderWords() {
  wordsEl.innerHTML = '';
  wordsEl.style.transform = 'translateY(0px)';

  words.forEach((wordStr, wIdx) => {
    const wordDiv = document.createElement('div');
    wordDiv.className = 'word';
    wordDiv.dataset.index = wIdx;

    for (let char of wordStr) {
      const span = document.createElement('span');
      span.className = 'letter';
      span.textContent = char;
      wordDiv.appendChild(span);
    }
    wordsEl.appendChild(wordDiv);
  });

  updateCaret();
}

function updateCaret() {
  const wordEls = wordsEl.querySelectorAll('.word');
  const activeWordEl = wordEls[currentWordIndex];
  if (!activeWordEl) return;

  const letters = activeWordEl.querySelectorAll('.letter');
  const charIdx = currentInput.length;

  let targetLeft = 0;
  let targetTop = activeWordEl.offsetTop;

  if (charIdx < letters.length) {
    targetLeft = activeWordEl.offsetLeft + letters[charIdx].offsetLeft;
  } else if (letters.length > 0) {
    const lastLetter = letters[letters.length - 1];
    targetLeft = activeWordEl.offsetLeft + lastLetter.offsetLeft + lastLetter.offsetWidth;
  }

  // Qatorlarni yuqoriga surish
  const lineHeight = 48;
  if (targetTop >= lineHeight * 2) {
    const shift = targetTop - lineHeight;
    wordsEl.style.transform = `translateY(-${shift}px)`;
    targetTop = lineHeight;
  }

  caretEl.style.left = `${targetLeft}px`;
  caretEl.style.top = `${targetTop + 10}px`;
}

function startTimer() {
  if (isRunning) return;
  isRunning = true;
  caretEl.classList.add('typing');

  timer = setInterval(() => {
    timeElapsed++;
    if (config.mode === 'time') {
      timeLeft--;
      timerDisplay.textContent = timeLeft;
    } else {
      timerDisplay.textContent = `${currentWordIndex}/${config.amount}`;
    }

    const currentWpm = Math.round((correctChars / 5) / (timeElapsed / 60)) || 0;
    const currentRaw = Math.round((totalTypedChars / 5) / (timeElapsed / 60)) || 0;
    wpmHistory.push(currentWpm);
    rawHistory.push(currentRaw);
    liveWpmEl.textContent = `${currentWpm} wpm`;

    if (config.mode === 'time' && timeLeft <= 0) {
      finishTest();
    }
  }, 1000);
}

function handleInput() {
  if (isFinished) return;
  if (!isRunning) startTimer();

  const val = hiddenInput.value;

  // Bo'sh joy (Space) bosilganda keyingi so'zga o'tish
  if (val.endsWith(' ')) {
    const typedWord = val.trim();
    if (typedWord.length === 0) {
      hiddenInput.value = '';
      return;
    }

    const targetWord = words[currentWordIndex];
    const wordDiv = wordsEl.children[currentWordIndex];

    if (typedWord !== targetWord) {
      wordDiv.classList.add('error-word');
    } else {
      correctChars++;
    }
    totalTypedChars++;

    currentWordIndex++;
    currentInput = '';
    hiddenInput.value = '';
    playClickSound(false);

    if (config.mode === 'words') {
      timerDisplay.textContent = `${currentWordIndex}/${config.amount}`;
      if (currentWordIndex >= config.amount) {
        finishTest();
        return;
      }
    } else if (currentWordIndex >= words.length - 15) {
      // Vaqt rejimida yangi so'zlarni avtomatik qo'shib borish
      const more = generateWords(30);
      words.push(...more);
      more.forEach(w => {
        const wordDiv = document.createElement('div');
        wordDiv.className = 'word';
        for (let c of w) {
          const s = document.createElement('span');
          s.className = 'letter';
          s.textContent = c;
          wordDiv.appendChild(s);
        }
        wordsEl.appendChild(wordDiv);
      });
    }

    updateCaret();
    return;
  }

  // Harf kiritish yoki o'chirish (Backspace)
  const prevLen = currentInput.length;
  currentInput = val;
  const targetWord = words[currentWordIndex];
  const wordDiv = wordsEl.children[currentWordIndex];

  wordDiv.querySelectorAll('.extra').forEach(el => el.remove());
  const baseLetters = wordDiv.querySelectorAll('.letter');

  for (let i = 0; i < Math.max(targetWord.length, currentInput.length); i++) {
    if (i < targetWord.length) {
      const letterEl = baseLetters[i];
      if (i < currentInput.length) {
        letterEl.className = currentInput[i] === targetWord[i] ? 'letter correct' : 'letter incorrect';
      } else {
        letterEl.className = 'letter';
      }
    } else {
      const extraSpan = document.createElement('span');
      extraSpan.className = 'letter extra';
      extraSpan.textContent = currentInput[i];
      wordDiv.appendChild(extraSpan);
    }
  }

  if (currentInput.length > prevLen) {
    totalTypedChars++;
    const lastIdx = currentInput.length - 1;
    if (lastIdx < targetWord.length && currentInput[lastIdx] === targetWord[lastIdx]) {
      correctChars++;
      playClickSound(false);
    } else {
      incorrectChars++;
      playClickSound(true);
    }
  } else {
    playClickSound(false);
  }

  updateCaret();

  // So'zlar rejimida oxirgi so'z to'g'ri tugatilishi bilan testni yakunlash
  if (config.mode === 'words' && currentWordIndex === config.amount - 1 && currentInput === targetWord) {
    finishTest();
  }
}

function finishTest() {
  clearInterval(timer);
  isRunning = false;
  isFinished = true;
  caretEl.classList.remove('typing');

  const minutes = Math.max(timeElapsed, 1) / 60;
  const wpm = Math.round((correctChars / 5) / minutes);
  const raw = Math.round((totalTypedChars / 5) / minutes);
  const acc = totalTypedChars > 0 ? Math.round((correctChars / totalTypedChars) * 100) : 0;

  document.getElementById('res-wpm').textContent = wpm;
  document.getElementById('res-acc').textContent = `${acc}%`;
  document.getElementById('res-raw').textContent = raw;
  document.getElementById('res-chars').textContent = `${correctChars}/${incorrectChars}`;

  typingScreen.style.display = 'none';
  resultsScreen.style.display = 'flex';
  drawChart();
}

function drawChart() {
  const canvas = document.getElementById('wpm-chart');
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  ctx.scale(dpr, dpr);

  const width = rect.width - 40;
  const height = rect.height - 40;
  const styles = getComputedStyle(document.body);
  const mainColor = styles.getPropertyValue('--main-color').trim();
  const subColor = styles.getPropertyValue('--sub-color').trim();

  const data = wpmHistory.length > 1 ? wpmHistory : [0, parseInt(document.getElementById('res-wpm').textContent)];
  const raw = rawHistory.length > 1 ? rawHistory : data;
  const maxVal = Math.max(...data, ...raw, 40) + 10;

  ctx.clearRect(0, 0, rect.width, rect.height);

  // Setka chiziqlari
  ctx.strokeStyle = subColor + '33';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = 20 + (height / 4) * i;
    ctx.beginPath();
    ctx.moveTo(30, y);
    ctx.lineTo(width + 20, y);
    ctx.stroke();
  }

  function plotLine(arr, color, dashed = false) {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.setLineDash(dashed ? [5, 5] : []);

    arr.forEach((val, idx) => {
      const x = 30 + (idx / Math.max(arr.length - 1, 1)) * (width - 10);
      const y = 20 + height - (val / maxVal) * height;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  plotLine(raw, subColor, true);
  plotLine(data, mainColor, false);
}

function resetTest() {
  clearInterval(timer);
  isRunning = false;
  isFinished = false;
  currentWordIndex = 0;
  currentInput = '';
  timeElapsed = 0;
  timeLeft = config.amount;
  correctChars = 0;
  incorrectChars = 0;
  totalTypedChars = 0;
  wpmHistory = [];
  rawHistory = [];

  hiddenInput.value = '';
  liveWpmEl.textContent = '';
  timerDisplay.textContent = config.mode === 'time' ? config.amount : `0/${config.amount}`;

  typingScreen.style.display = 'block';
  resultsScreen.style.display = 'none';

  const initialCount = config.mode === 'words' ? config.amount : 60;
  words = generateWords(initialCount);
  renderWords();
  focusInput();
}

function focusInput() {
  hiddenInput.focus();
  wordsWrapper.classList.remove('blurred');
}

// Hodisalar (Event Listeners)
hiddenInput.addEventListener('input', handleInput);
hiddenInput.addEventListener('blur', () => {
  if (!isFinished) wordsWrapper.classList.add('blurred');
  caretEl.classList.remove('typing');
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    e.preventDefault();
    resetTest();
  } else if (document.activeElement !== hiddenInput && !isFinished && e.key.length === 1) {
    focusInput();
  }
});

// Til tanlash
document.querySelectorAll('#lang-group .config-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#lang-group .config-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    config.lang = btn.dataset.lang;
    resetTest();
  });
});

// Rejim tanlash (Vaqt / So'zlar)
document.querySelectorAll('#mode-group .config-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#mode-group .config-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    config.mode = btn.dataset.mode;

    const amounts = config.mode === 'time' ? [15, 30, 60, 120] : [10, 25, 50, 100];
    const amountGroup = document.getElementById('amount-group');
    amountGroup.innerHTML = amounts.map((amt, i) =>
      `<button class="config-btn ${i === 1 ? 'active' : ''}" data-amount="${amt}">${amt}</button>`
    ).join('');
    config.amount = amounts[1];

    bindAmountButtons();
    resetTest();
  });
});

function bindAmountButtons() {
  document.querySelectorAll('#amount-group .config-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#amount-group .config-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      config.amount = parseInt(btn.dataset.amount);
      resetTest();
    });
  });
}
bindAmountButtons();

// Qo'shimcha sozlamalar
document.getElementById('toggle-punct').addEventListener('click', (e) => {
  config.punctuation = !config.punctuation;
  e.target.classList.toggle('active', config.punctuation);
  resetTest();
});

document.getElementById('toggle-num').addEventListener('click', (e) => {
  config.numbers = !config.numbers;
  e.target.classList.toggle('active', config.numbers);
  resetTest();
});

document.getElementById('toggle-sound').addEventListener('click', (e) => {
  config.sound = !config.sound;
  e.target.classList.toggle('active', config.sound);
  focusInput();
});

// Mavzularni almashtirish
document.querySelectorAll('.theme-selector .config-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.theme-selector .config-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const theme = btn.dataset.theme;
    if (theme === 'default') document.body.removeAttribute('data-theme');
    else document.body.setAttribute('data-theme', theme);
    if (isFinished) drawChart();
  });
});

// Boshlash
resetTest();