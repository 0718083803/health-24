// Health 24 Medical Center concept. Nothing on this page sends, dials or stores anything.
const DAY = 24 * 60;
const PHARMACY = { open: 8 * 60, close: 20 * 60 };
const DIAL_CENTRE = 220;
const TOAST_MS = 3500;
const TOUCH_SLOP = 10; // px a finger must move sideways before it turns the dial
// The smallest possible WebP picture, used only to ask the browser whether it can open one.
const TINY_WEBP = 'data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA';

const $ = (id) => document.getElementById(id);
const clock = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

let followingNow = true;

function harareNow() {
  // iPhones before iOS 13 ignore hourCycle, so the language has to be one that counts to 24 by itself.
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Harare', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date());
  const get = (type) => parts.find((p) => p.type === type).value;
  return { min: Number(get('hour')) * 60 + Number(get('minute')), date: `${get('year')}-${get('month')}-${get('day')}` };
}

function drawTicks() {
  const NS = 'http://www.w3.org/2000/svg';
  for (let h = 0; h < 24; h += 1) {
    const big = h % 6 === 0;
    const tick = document.createElementNS(NS, 'path');
    tick.setAttribute('d', `M220 ${big ? 10 : 12}V${big ? 24 : 20}`);
    tick.setAttribute('class', big ? 'tick tick--big' : 'tick');
    tick.setAttribute('transform', `rotate(${h * 15} 220 220)`);
    $('dial-ticks').append(tick);
  }
  [['0', 220, 51], ['6', 398, 229], ['12', 220, 408], ['18', 40, 229]].forEach(([label, x, y]) => {
    const text = document.createElementNS(NS, 'text');
    Object.entries({ x, y, 'text-anchor': 'middle', class: 'dial__label' }).forEach(([k, v]) => text.setAttribute(k, v));
    text.textContent = label;
    $('dial-ticks').append(text);
  });
}

function pharmacyStatus(min) {
  if (min >= PHARMACY.open && min < PHARMACY.close) return { open: true, text: `Open until ${clock(PHARMACY.close)}` };
  return { open: false, text: `Closed, opens ${clock(PHARMACY.open)}` };
}

function showHour(min) {
  $('dial-hand').style.transform = `rotate(${(min / DAY) * 360}deg)`;
  $('dial-time').textContent = clock(min);
  $('clock-hour').textContent = followingNow ? `It’s ${clock(min)}.` : `At ${clock(min)}`;
  $('clock-open').textContent = followingNow ? 'We are open.' : 'we are open.';
  $('hour').value = min;
  $('hour').setAttribute('aria-valuetext', clock(min));
  $('now').style.visibility = followingNow ? 'hidden' : 'visible';

  const pharmacy = pharmacyStatus(min);
  document.querySelectorAll('#depts li').forEach((row) => {
    const status = row.dataset.dept === 'pharm' ? pharmacy : { open: true, text: 'Open' };
    row.classList.toggle('is-closed', !status.open);
    row.querySelector('b').textContent = status.text;
  });
}

function chooseHour(min) {
  followingNow = false;
  showHour(min);
}

function showNow() {
  followingNow = true;
  showHour(harareNow().min);
}

function setUpDial() {
  const dial = $('dial');
  const turnTo = (event) => {
    const box = dial.getBoundingClientRect();
    const scale = box.width / (DIAL_CENTRE * 2);
    const dx = event.clientX - box.left - DIAL_CENTRE * scale;
    const dy = event.clientY - box.top - DIAL_CENTRE * scale;
    const turn = (Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1;
    chooseHour((Math.round((turn * DAY) / 15) * 15) % DAY);
  };
  // A finger scrolling the page past the dial must not change the hour, so touch waits for a tap or a sideways drag.
  let startX = 0;
  let turning = false;
  dial.addEventListener('pointerdown', (event) => {
    startX = event.clientX;
    turning = event.pointerType !== 'touch' || event.target.classList.contains('hand__grip');
    dial.setPointerCapture(event.pointerId);
    if (turning) turnTo(event);
  });
  dial.addEventListener('pointermove', (event) => {
    if (!dial.hasPointerCapture(event.pointerId)) return;
    turning = turning || Math.abs(event.clientX - startX) > TOUCH_SLOP;
    if (turning) turnTo(event);
  });
  dial.addEventListener('pointerup', turnTo);
  dial.addEventListener('click', turnTo); // iPhones before iOS 13 send no pointer events, only this
  $('hour').addEventListener('input', () => chooseHour(Number($('hour').value)));
  $('now').addEventListener('click', () => {
    showNow();
    $('hour').focus();
  });
}

function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('is-on');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => $('toast').classList.remove('is-on'), TOAST_MS);
}

function checkDate() {
  const value = $('date').value;
  const now = harareNow();
  if (!value) return { error: 'Please choose a date.' };
  if (value < now.date) return { error: 'That date has passed. Please choose another.' };
  if (value === now.date && $('at').value <= clock(now.min)) return { error: 'That time has passed today. Please choose a later one.' };
  return {};
}

function dateText(value) {
  return new Date(`${value}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}

function updateSlip() {
  const kind = document.querySelector('input[name="kind"]:checked').value;
  const isStaff = kind === 'Services for companies';
  const count = `${$('count').value} people`;
  $('staff').hidden = !isStaff;
  $('count-out').textContent = count;
  $('slip-kind').textContent = kind;
  $('slip-count').textContent = isStaff ? count : '1 person';
  $('slip-date').textContent = $('date').value >= harareNow().date ? dateText($('date').value) : 'Choose a date';
  $('slip-at').textContent = $('at').value;
}

function setUpRequest() {
  for (let h = 0; h < 24; h += 1) $('at').add(new Option(clock(h * 60), clock(h * 60)));
  $('at').value = '08:00';
  $('date').min = harareNow().date;
  const form = $('request');
  form.addEventListener('submit', (event) => event.preventDefault());
  ['input', 'change'].forEach((type) => form.addEventListener(type, () => {
    updateSlip();
    // Typing 2027 passes through the years 0002, 0020 and 0202, so wait for all four digits before judging the day.
    if ($('date').value >= '1000') $('date-error').textContent = checkDate().error || '';
  }));
  $('send').addEventListener('click', () => {
    const { error } = checkDate();
    $('date-error').textContent = error || '';
    if (error) $('date').focus();
    toast(error ? 'Demo only. Nothing was sent. Please choose a date first.' : 'Demo only. Nothing was sent. On the finished site, the clinic gets this request.');
  });
}

// iPhones that stopped at iOS 12 or 13 cannot open WebP, so every photo has a JPG twin for them.
function setUpPhotos() {
  const test = new Image();
  test.onerror = () => document.querySelectorAll('img[src$=".webp"]').forEach((photo) => {
    photo.src = photo.src.replace('.webp', '.jpg');
  });
  test.src = TINY_WEBP;
}

function setUpDemoButtons() {
  const messages = {
    call: 'Demo only. No call was made. On the finished site, this rings the clinic.',
    ambulance: 'Demo only. No ambulance was called. This is not the clinic’s real website.',
    whatsapp: 'Demo only. Nothing was sent. On the finished site, this opens WhatsApp.',
  };
  document.querySelectorAll('[data-demo]').forEach((button) => {
    button.addEventListener('click', () => toast(messages[button.dataset.demo]));
  });
}

// One script serves all three pages: the dial is on the home page, the visit request on the visit page.
setUpPhotos();
setUpDemoButtons();
if ($('dial')) {
  drawTicks();
  setUpDial();
  showNow();
  setInterval(() => { if (followingNow) showNow(); }, 15000);
}
if ($('request')) {
  setUpRequest();
  updateSlip();
}
