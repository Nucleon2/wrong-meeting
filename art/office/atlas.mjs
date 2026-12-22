// Renders all printed matter for the office into two atlases plus a uv table. node art/office/atlas.mjs
import { chromium } from 'playwright';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
const here = import.meta.dirname, root = path.resolve(here, '../..');
const ff = (pkg, file, name, w) => `@font-face{font-family:'${name}';font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(root, 'node_modules/@fontsource', pkg, 'files', file)).toString('base64')})}`;
const fonts = [ff('caveat', 'caveat-latin-500-normal.woff2', 'Hand', 500), ff('caveat', 'caveat-latin-700-normal.woff2', 'Hand', 700),
  ff('libre-caslon-display', 'libre-caslon-display-latin-400-normal.woff2', 'Caslon', 400), ff('libre-franklin', 'libre-franklin-latin-400-normal.woff2', 'Frank', 400),
  ff('libre-franklin', 'libre-franklin-latin-700-normal.woff2', 'Frank', 700), ff('special-elite', 'special-elite-latin-400-normal.woff2', 'Elite', 400), ff('courier-prime', 'courier-prime-latin-400-normal.woff2', 'Cour', 400)].join('\n');
const G = '#17352B', W = '#5A3A22', B = '#B08D4C', K = '#EFE6D2', I = '#14181C', RED = '#C8402F';
const D = []; const S = [];
const add = (id, w, h, html, css = '') => D.push({ id, w, h, html, css });
const scr = (id, w, h, html, css = '') => S.push({ id, w, h, html, css });
const note = (id, txt, bg = '#E8C95A', size = 34, ink = '#22303c') => add(id, 190, 190, `<div style="transform:rotate(-3deg);padding:14px 12px;font:700 ${size}px/0.98 Hand;color:${ink}">${txt}</div>`, `background:linear-gradient(172deg,${bg} 60%,color-mix(in srgb,${bg},#000 9%));`);
note('n_pass', 'password is <u>password</u><br><br>DO NOT SHARE');
note('n_kevin', 'Kevin.<br>No.', '#E8C95A', 58);
note('n_syn', 'find out what "synergy" is before 9am', '#E3A06A');
note('n_mon', 'Monday:<br>look busy', '#A9C3A0', 42);
note('n_ok', 'you are<br>doing fine<br>(probably)', '#E8C95A', 38);
note('n_call', 'call mum back!!', '#D9A5A0', 44);
note('n_who', 'who is<br>Harlow??', '#E8C95A', 46);
note('n_smile', '<div style="font-size:120px;line-height:1;text-align:center;transform:rotate(90deg);margin-top:18px">:)</div>', '#E8C95A');
const para = (n, w = 100) => Array.from({ length: n }, (_, i) => `<i style="width:${(60 + ((i * 37) % 40)) * w / 100}%"></i>`).join('');
const doc = (id, t, body) => add(id, 300, 424, `<div class="doc"><h4>${t}</h4>${body}</div>`, `background:${K === '' ? '' : '#F4EEE0'};color:${I}`);
doc('doc1', 'Q3 Alignment Pre-Read', `${para(5)}<br>${para(7)}<br>${para(4)}`);
doc('doc2', 'Agenda', `<ol><li>Welcome</li><li>Agenda</li><li>Review of agenda</li><li>AOB</li><li>Next agenda</li></ol>${para(5)}`);
doc('doc3', 'Headcount', `<div style="display:flex;gap:10px;align-items:end;height:130px;border-bottom:3px solid ${I};margin:14px 0">${[60, 90, 74, 40, 22].map(h => `<b style="flex:1;height:${h}%;background:${G}"></b>`).join('')}</div>${para(8)}`);
const memo = (id, w, h, txt, by, bg, size, ink = '#20262b', font = 'Hand') => add(id, w, h, `<div style="padding:16px;font:700 ${size}px/1.02 ${font};color:${ink}">${txt}<div style="text-align:right;font-size:.85em;margin-top:6px">${by}</div></div>`, `background:${bg}`);
memo('f_yog', 260, 220, 'To whoever ate my yoghurt:<br><u>I know.</u>', 'D.', '#F4EEE0', 40);
memo('f_dem', 240, 200, 'This is a fridge, not a democracy', '', '#E8C95A', 40);
memo('f_label', 260, 170, 'LABEL YOUR FOOD', 'or lose it', '#A9C3A0', 42, G);
memo('f_mylast', 250, 150, 'per my last note', 'D.', '#F4EEE0', 42);
memo('f_milk', 200, 200, 'the milk is NOT communal', '', '#E3A06A', 40);
memo('f_reply', 210, 150, 'ok Dale', '', '#D9A5A0', 56);
memo('f_photo', 230, 170, '', '', 'linear-gradient(#7fa3b5 55%,#c9b27a 55%,#b48f55)', 20);
add('incident', 560, 420, `<div style="height:100%;box-sizing:border-box;border:12px solid ${K};margin:0;text-align:center;color:${K};font-family:Frank"><div style="font:700 47px/1.05 Frank;padding:20px 10px 8px;letter-spacing:.5px">DAYS SINCE<br>LAST INCIDENT</div><div style="display:inline-block;background:${K};color:${I};font:400 170px/178px Caslon;width:190px;border-radius:8px">0</div><div style="font:400 24px Frank;padding-top:10px">previous record: 3</div></div>`, `background:${G}`);
add('wet', 300, 500, `<div style="text-align:center;color:${I};font:700 46px/1 Frank;padding-top:34px">CAUTION<svg viewBox="0 0 200 200" width="250" style="display:block;margin:10px auto"><path d="M100 14 188 176H12Z" fill="${I}"/><g stroke="#E2B53A" stroke-width="13" stroke-linecap="round" fill="none"><path d="M96 88 L112 118 L88 138 M112 118 L142 128 M92 96 L66 112 M96 90 L124 84"/><circle cx="88" cy="72" r="7" fill="#E2B53A"/></g></svg><span style="font-size:40px">WET FLOOR</span><div style="font:700 34px/1 Hand;margin-top:14px">since 2019</div></div>`, 'background:#E2B53A');
add('back5', 330, 230, `<div style="text-align:center;color:${G};padding-top:20px"><div style="font:400 48px/1 Caslon">Back in<br>5 minutes</div><div style="border-top:2px solid ${B};margin:14px 40px 8px"></div><div style="font:700 34px/1 Hand;color:${I}">(it has been longer)</div></div>`, `background:${K}`);
add('nameplate', 420, 90, `<div style="font:400 58px/90px Caslon;text-align:center;letter-spacing:5px;color:${I}">J. HARLOW</div>`, `background:linear-gradient(#cdaa66,${B})`);
add('badge', 200, 280, `<div style="text-align:center;color:${G};font-family:Frank"><div style="background:${G};color:${K};font:400 26px/44px Caslon">Vantage &amp; Pell</div><div style="width:92px;height:104px;margin:16px auto 10px;background:#c9bfa8"></div><div style="font:700 30px/1.1 Frank">VISITOR</div><div style="font-size:18px">please return</div></div>`, `background:${K}`);
add('stockphoto', 420, 300, `<svg viewBox="0 0 420 300" width="420" height="300"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#9fc0c6"/><stop offset="1" stop-color="#e6d6b0"/></linearGradient></defs><rect width="420" height="300" fill="url(#g)"/><path d="M0 210 Q110 170 220 205 T420 190V300H0Z" fill="#8ba36c"/>${[[95, 118, 30, '#355a6b', '#5b3a22'], [178, 104, 33, '#C8402F', '#2b1c12'], [255, 150, 23, '#e0b64f', '#7a4a20'], [318, 164, 20, '#5b8a6a', '#3a2412']].map(([x, y, r, c, h]) => `<path d="M${x - r * 1.55} 300 Q${x - r * 1.6} ${y + r * 1.15} ${x} ${y + r * 1.05} T${x + r * 1.55} 300Z" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r}" fill="#e3b892"/><path d="M${x - r * 1.04} ${y - r * .1} A${r * 1.04} ${r * 1.08} 0 0 1 ${x + r * 1.04} ${y - r * .1} Q${x} ${y - r * .7} ${x - r * 1.04} ${y - r * .1}Z" fill="${h}"/><path d="M${x - r * .5} ${y + r * .3} Q${x} ${y + r * 1} ${x + r * .5} ${y + r * .3}Z" fill="#fff"/><circle cx="${x - r * .36}" cy="${y}" r="3" fill="#222"/><circle cx="${x + r * .36}" cy="${y}" r="3" fill="#222"/>`).join('')}<g transform="translate(338 14) rotate(7)"><rect width="74" height="50" fill="#fff"/><text x="37" y="23" font-family="Frank" font-weight="700" font-size="19" text-anchor="middle" fill="#C8402F">$4.99</text><text x="37" y="41" font-family="Frank" font-size="13" text-anchor="middle">10 x 15 cm</text></g></svg>`);
const plate = (id, a, b) => add(id, 260, 90, `<div style="text-align:center;color:${I};font:400 32px/1.05 Caslon;padding-top:12px">${a}<div style="font:400 19px Frank;padding-top:5px">${b}</div></div>`, `background:linear-gradient(#cdaa66,${B})`);
plate('p_1', 'THIRD PLACE', 'Regional Synergy, 2009'); plate('p_2', 'PARTICIPANT', 'Table Tennis (Remote)'); plate('p_3', 'BEST EFFORT', 'Office Bake-Off'); plate('p_4', 'MOST MEETINGS', 'Colin, 7 years running');
plate('p_bust', 'AUGUSTUS PELL', '"Let us circle back." 1887');
const poster = (id, big, small, art, bg, fg) => add(id, 360, 500, `<div style="color:${fg};height:100%;text-align:center">${art}<div style="font:400 58px/1 Caslon;letter-spacing:3px;margin-top:14px">${big}</div><div style="font:400 21px/1.25 Frank;padding:12px 34px">${small}</div></div>`, `background:${bg}`);
poster('po_syn', 'SYNERGY', 'Nobody knows. Nod.', `<svg width="360" height="310" viewBox="0 0 360 310"><circle cx="140" cy="165" r="98" fill="${B}"/><circle cx="222" cy="165" r="98" fill="${G}" opacity=".85"/></svg>`, K, I);
poster('po_team', 'TEAMWORK', 'This could have been an email.', `<svg width="360" height="310" viewBox="0 0 360 310"><path d="M0 250 90 120 150 190 230 70 360 250Z" fill="#dcd0b4"/><path d="M230 70 262 118 244 112 226 124 206 108Z" fill="#fff"/><circle cx="292" cy="72" r="30" fill="${B}"/><path d="M0 250h360v60H0z" fill="#0f241d"/></svg>`, G, K);
poster('po_grow', 'GROWTH', 'Up and to the right, mostly.', `<svg width="360" height="310" viewBox="0 0 360 310"><path d="M40 270V40M40 270H330" stroke="${K}" stroke-width="6"/><path d="M50 250 120 200 160 225 225 130 250 160 318 60" stroke="${B}" stroke-width="12" fill="none" stroke-linejoin="round"/></svg>`, W, K);
const lab = (id, t) => add(id, 100, 190, `<div style="writing-mode:vertical-rl;height:190px;text-align:center;font:400 30px/100px Elite;color:${I}">${t}</div>`, 'background:#F4EEE0');
lab('l_1', 'MISC'); lab('l_2', 'MISC (2)'); lab('l_3', 'URGENT!'); lab('l_4', 'DO NOT OPEN'); lab('l_5', 'PLANS B-F'); lab('l_6', 'RECEIPTS??');
const tag = (id, t, bg, fg, s = 34) => add(id, 180, 150, `<div style="display:flex;height:150px;align-items:center;justify-content:center;text-align:center;font:700 ${s}px/1 Frank;color:${fg}">${t}</div>`, `background:${bg}`);
tag('m_boss', 'OKAY-EST BOSS', K, G, 38); tag('m_vp', '<span style="font:400 74px Caslon">V&amp;P</span>', G, B); tag('m_not', 'NOT KEVIN\'S', K, RED, 34); tag('m_mon', 'I ♥ MONDAYS<br>(lie)', K, I, 28); tag('m_1', '#1 INTERN', '#D9A5A0', I, 36);
add('logo_small', 200, 30, `<div style="font:400 18px/30px Caslon;letter-spacing:1px;white-space:nowrap;text-align:center;color:${W}">VANTAGE &amp; PELL</div>`, 'background:#d9cba9');
const mag = (id, t, sub, bg, fg) => add(id, 240, 310, `<div style="padding:14px;color:${fg}"><div style="font:400 50px/1 Caslon">${t}</div><div style="font:700 20px/1.2 Frank;margin-top:150px">${sub}</div></div>`, `background:${bg}`);
mag('g_1', 'Lobbies', '40 chairs nobody<br>has ever sat in', '#C9A65A', I); mag('g_2', 'Pivot', 'We pivoted.<br>Then we un-pivoted.', G, K); mag('g_3', 'Grey', 'The beige issue', '#c9bfa8', I);
add('cooler', 240, 150, `<div style="text-align:center;padding-top:16px;font:700 36px/1 Hand;color:${I}">gossip is limited to 4 minutes</div>`, 'background:#F4EEE0');
add('cof_note', 220, 170, `<div style="text-align:center;padding-top:14px;font:700 38px/1 Hand;color:${I}">it screams.<br>this is normal</div>`, 'background:#E8C95A');
add('prn_note', 260, 170, `<div style="text-align:center;padding-top:14px;font:700 38px/1 Hand;color:${I}">do NOT look it in the eye</div>`, 'background:#E8C95A');
add('dir_head', 520, 120, `<div style="text-align:center;font:400 58px/120px Caslon;letter-spacing:6px;color:${B}">DIRECTORY</div>`, 'background:#101a16');
add('cereal', 200, 280, `<div style="text-align:center;padding-top:26px;color:${K};font:400 52px/1 Caslon">Beige Flakes<div style="font:700 19px Frank;margin-top:90px">NOW WITH FLAVOUR*</div></div>`, `background:${W}`);
add('tea', 220, 150, `<div style="text-align:center;padding-top:30px;color:${G};font:400 48px/1 Caslon">Tea<div style="font:700 18px Frank;margin-top:8px">STRONG &amp; DISAPPOINTED</div></div>`, `background:#C9A65A`);
add('liftrules', 260, 340, `<div style="padding:20px;color:${I};text-align:center"><div style="font:400 34px/1 Caslon">Lift Etiquette</div><div style="border-top:2px solid ${I};margin:12px 0"></div><div style="font:400 23px/1.35 Frank">Face forward.<br>Say nothing.<br>Watch the numbers.<br>Max. 8 persons<br>or 1 awkward silence.</div></div>`, `background:linear-gradient(120deg,#cdaa66,${B})`);
add('emp', 300, 380, `<div style="text-align:center;color:${I}"><div style="font:400 30px/1.1 Caslon;padding:16px 8px 10px">Employee of the Month</div><svg width="200" height="210" viewBox="0 0 200 210"><rect width="200" height="210" fill="#c9bfa8"/><path d="M60 210Q60 140 100 140T140 210Z" fill="#2c4a40"/><rect x="66" y="50" width="68" height="84" rx="10" fill="#e6e2d6"/><rect x="74" y="58" width="52" height="30" rx="4" fill="#23302c"/><path d="M78 104h44M78 116h44" stroke="#8b8778" stroke-width="5"/></svg><div style="font:700 28px/1 Hand;padding-top:12px">The Printer (again)</div></div>`, `background:${K}`);
for (const n of ['A', 'B', 'C']) add('book' + n, 60, 300, `<div style="writing-mode:vertical-rl;height:300px;text-align:center;font:400 30px/60px Caslon;color:${n === 'B' ? I : K}">${{ A: 'Leading Leaders', B: 'Who Moved My Desk', C: 'The Lean Lean' }[n]}</div>`, `background:${{ A: G, B: '#C9A65A', C: RED }[n]}`);

const win = (t, body, bg = '#dfe9ee') => `<div style="height:100%;background:${bg};font-family:Frank;color:#1b2a33"><div style="background:#26485a;color:#e9f3f7;font:700 15px/26px Frank;padding:0 10px">${t}</div>${body}</div>`;
scr('s_sheet', 500, 310, win('FINAL_final_v9 (2).xls', `<table style="border-collapse:collapse;width:100%;font:400 13px Frank">${Array.from({ length: 13 }, (_, r) => `<tr>${Array.from({ length: 7 }, (_, c) => `<td style="border:1px solid #b3c5cd;height:19px;padding:0 5px;background:${r === 0 ? '#c3d6de' : (r * c) % 11 === 5 ? '#e7b7a5' : 'transparent'}">${r === 0 ? 'ABCDEFG'[c] : c === 0 ? ['', 'Rent', 'Pens', 'Lunch', 'Regret', 'Pens', 'Misc', 'Misc 2', 'Kevin', 'Tax', 'Glue', 'Pens', 'Total'][r] : (r * 37 + c * 91) % 83 * 12}</td>`).join('')}</tr>`).join('')}</table>`));
add('btn', 256, 640, `<div style="display:grid;grid-template-columns:repeat(4,64px);grid-auto-rows:64px">${Array.from({ length: 40 }, (_, k) => { const n = (9 - Math.floor(k / 4)) * 4 + (k % 4) + 1; return `<div style="font:700 27px/64px Frank;text-align:center;color:#2b2119">${n}</div>`; }).join('')}</div>`, 'background:#ece3cf;');
scr('s_mail', 500, 310, win('Inbox (4,182 unread)', ['RE: RE: RE: Fwd: cake', 'Reminder: reminder', 'Who parked in Harlow\'s spot', 'URGENT: not urgent', 'Your calendar is full of calendars', 'RE: the smell', 'Out of office (I am at my desk)'].map((t, i) => `<div style="padding:9px 14px;border-bottom:1px solid #b9cbd3;font:${i < 5 ? 700 : 400} 17px Frank">${t}</div>`).join('')));
scr('s_saver', 500, 310, `<div style="height:100%;background:radial-gradient(circle at 60% 40%,#1c5a49,#0d2a22);color:#d9bd7e;text-align:center"><div style="font:400 48px/1.1 Caslon;padding-top:100px;letter-spacing:3px">Vantage<br>&amp; Pell</div></div>`);
scr('s_login', 500, 310, `<div style="height:100%;background:#5f8296;color:#eef5f8;text-align:center;font-family:Frank"><div style="padding-top:62px;font:400 40px Caslon">J. Harlow</div><div style="font-size:18px;margin:10px">last signed in: never</div><div style="width:240px;height:38px;border:2px solid #26485a;margin:18px auto;background:#fff"></div></div>`);
scr('s_lcd', 220, 80, `<div style="height:100%;background:#b9d79a;color:#1d2b14;font:400 26px/38px Cour;padding:2px 8px">PAPER JAM?<br>no. (yes)</div>`);
scr('s_coffee', 220, 80, `<div style="height:100%;background:#f0b45a;color:#2b1505;font:700 26px/40px Cour;text-align:center">DESCALE ME<br>I BEG YOU</div>`);
scr('s_exit', 300, 110, `<div style="height:100%;background:#1b6b4a;color:#eafff0;font:700 74px/108px Frank;text-align:center;letter-spacing:8px">EXIT</div>`);
scr('s_white', 32, 32, `<div style="height:100%;background:#fff"></div>`);

const css = `${fonts}*{box-sizing:border-box}body{margin:0;background:#777}.it{position:absolute;overflow:hidden}.doc{padding:26px 24px;font:400 17px/1.35 Cour}.doc h4{font:400 30px/1 Caslon;margin:0 0 16px}.doc i{display:block;height:5px;margin:9px 0;background:#5b5e5e;opacity:.55}.doc ol{padding-left:26px;font:400 20px/1.5 Cour;margin:0 0 14px}`;
function pack(items, W) { const g = 6; const s = [...items].sort((a, b) => b.h - a.h); let x = g, y = g, row = 0; for (const i of s) { if (x + i.w + g > W) { x = g; y += row + g; row = 0; } i.x = x; i.y = y; x += i.w + g; row = Math.max(row, i.h); } return y + row + g; }
const exe = path.join(os.homedir(), '.cache/ms-playwright/chromium-1248/', fs.existsSync(path.join(os.homedir(), '.cache/ms-playwright/chromium-1248/chrome-linux64')) ? 'chrome-linux64' : 'chrome-linux', 'chrome');
const b = await chromium.launch({ executablePath: exe }); const uvs = {};
for (const [name, items, W, H] of [['decals', D, 2560, 2560], ['screens', S, 1024, 1024]]) {
  const used = pack(items, W); console.log(name, items.length, 'used height', used, 'of', H); if (used > H) throw new Error('atlas full');
  const p = await b.newPage({ viewport: { width: W, height: H } });
  await p.setContent(`<style>${css}</style>` + items.map(i => `<div class="it" style="left:${i.x - 3}px;top:${i.y - 3}px;width:${i.w + 6}px;height:${i.h + 6}px;${i.css}"></div><div class="it" style="left:${i.x}px;top:${i.y}px;width:${i.w}px;height:${i.h}px;${i.css}">${i.html}</div>`).join(''));
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(here, 'data', name + '.png') });
  for (const i of items) uvs[i.id] = [i.x / W, 1 - (i.y + i.h) / H, (i.x + i.w) / W, 1 - i.y / H, i.w / i.h];
}
await b.close();
fs.writeFileSync(path.join(here, 'atlas_uv.py'), 'UVR = ' + JSON.stringify(uvs, null, 1) + '\n');
