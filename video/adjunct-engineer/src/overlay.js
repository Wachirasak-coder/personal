// Text layer: cover, labels and burned-in Thai subtitles.
import { clamp } from './kit.js';

const EMPHASIS = ['ไฟฟ้า','หลายปี','ยังไม่มี','กว.','ยื่นขอได้','ได้ครับ','ชื่อ','พิเศษ','ใบนี้','ข้อจำกัด','หนึ่งข้อ','ก่อนยื่น','ท้ายคลิป',
  'นับปี','ผลงาน','ตรงกับ','งานที่ขอ','ปริญญาตรี','2 ปี','ปวส.','4 ปี','ปวช.','6 ปี','วุฒิอื่น','10 ปี',
  'ทุกผลงาน','ต้องมี','สามัญ','ขึ้นไป','สาขา','เซ็นรับรอง','เลือก','ผลงานเด่น','อย่างน้อย','2 งาน',
  'พอถึง','สัมภาษณ์','อย่า','หลายปี','หนึ่งงาน','ให้จบ',
  'ผมขอ','ควบคุม','ติดตั้ง','ไฟฟ้า','ช่วย','ผู้ควบคุม','ตรวจ','สายป้อน','เจอสาย','ไม่ตรงแบบ','แจ้งวิศวกร','ให้ตรง','ทดสอบซ้ำ','ก่อนจ่ายไฟ',
  'ข้อจำกัด','ค้างไว้','ตู้ไฟ','ให้คุณ','วงจรเดียว','เฉพาะงาน','ในใบ','งานอื่น','ยื่นใหม่',
  'คุณ','วุฒิ','กี่ปี','พิมพ์'];
const QUOTE_FROM = 41, QUOTE_TO = 54;

export function makeOverlay(timing) {
  const $ = id => document.getElementById(id);
  const cues = timing.cues;
  const subSpan = $('sub').firstElementChild;
  const labels = new Map();
  let used = new Set();
  // every subtitle stays up for at least 0.45 s; very short cues push the next one back a little
  const shown = [];
  cues.forEach((c, i) => shown.push(i ? Math.max(c.start, shown[i - 1] + 0.45) : c.start));

  function subtitle(t) {
    let i = -1;
    for (let k = 0; k < cues.length; k++) if (shown[k] <= t + 1e-6) i = k; else break;
    const next = shown[i + 1] ?? timing.duration + 1;
    const show = i >= 0 && t < Math.min(next, Math.max(cues[i].end + 0.6, shown[i] + 0.45));
    const key = show ? String(i) : '';
    if (subSpan.dataset.i === key) return;
    subSpan.dataset.i = key;
    if (!show) { subSpan.textContent = ''; return; }
    const text = cues[i].text, e = EMPHASIS[i];
    const at = e ? text.indexOf(e) : -1;
    subSpan.innerHTML = at < 0 ? text : `${text.slice(0, at)}<em>${e}</em>${text.slice(at + e.length)}`;
    subSpan.className = i >= QUOTE_FROM && i <= QUOTE_TO ? 'quote' : '';
  }

  /** opts: {x, y, size, html, cls, align:'center'|'left', a:0..1} */
  function label(id, { x = 540, y, size = 64, html, cls = '', align = 'center', a = 1 }) {
    if (a <= 0.001) return;
    let el = labels.get(id);
    if (!el) { el = document.createElement('div'); $('labels').appendChild(el); labels.set(id, el); }
    if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
    el.className = 'label ' + cls;
    const k = clamp(a);
    el.style.cssText = `display:block;font-size:${size}px;left:${x}px;top:${y}px;opacity:${k};` +
      `transform:translate(${align === 'center' ? '-50%' : '0'},${(1 - k) * 24}px);text-align:${align}`;
    used.add(id);
  }

  return {
    label,
    begin() { used = new Set(); },
    end(t, { cover = 0, flash = 0 } = {}) {
      for (const [id, el] of labels) if (!used.has(id)) el.style.display = 'none';
      $('cover').style.opacity = cover; $('cover').style.display = cover > 0.001 ? 'flex' : 'none';
      $('flash').style.opacity = flash;
      subtitle(t);
    },
  };
}
