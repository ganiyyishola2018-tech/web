// What happens in each film. Times are seconds.
const ease = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);

/** Scroll position over time from [start, end, y] moves. */
const scroller = (moves) => (t) => {
  let y = 0;
  for (const [start, end, to] of moves) {
    if (t >= end) y = to;
    else if (t > start) return y + (to - y) * ease((t - start) / (end - start));
    else break;
  }
  return y;
};

/** A smooth path through [t, x, y] points; the pointer rests at points marked with a fourth value. */
const path = (points) => {
  const slope = (i, axis) => {
    if (points[i][3] || i === 0 || i === points.length - 1) return 0;
    return (points[i + 1][axis] - points[i - 1][axis]) / (points[i + 1][0] - points[i - 1][0]);
  };
  return (t) => {
    const last = points.length - 1;
    if (t <= points[0][0]) return points[0].slice(1, 3);
    if (t >= points[last][0]) return points[last].slice(1, 3);
    const i = points.findIndex((p) => p[0] > t) - 1;
    const h = points[i + 1][0] - points[i][0];
    const s = (t - points[i][0]) / h;
    return [1, 2].map((axis) =>
      (2 * s ** 3 - 3 * s ** 2 + 1) * points[i][axis] + (s ** 3 - 2 * s ** 2 + s) * h * slope(i, axis) +
      (3 * s ** 2 - 2 * s ** 3) * points[i + 1][axis] + (s ** 3 - s ** 2) * h * slope(i + 1, axis));
  };
};

/** Where an element rests on the page, ignoring the shift it still has before its reveal. */
const measure = (page, selector) => page.evaluate((s) => {
  const element = document.querySelector(s);
  const box = element.getBoundingClientRect();
  let shift = 0;
  for (let e = element; e; e = e.parentElement) shift += new DOMMatrix(getComputedStyle(e).transform).f;
  const top = box.top + scrollY - shift;
  return { x: box.left + box.width / 2, y: top + box.height / 2, top };
}, selector);
const REST = true;

export const SCENES = {
  wide: {
    duration: 45,
    device: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 },
    async direct(page) {
      const click = (t) => ({ t, run: async (p) => { await p.mouse.down(); await p.mouse.up(); } });
      const H = 1080;
      const menu = await measure(page, "[aria-controls=menu]");
      const link = async (n) => measure(page, `#menu a:nth-child(${n})`);
      const [statement, release, tour] = [await link(1), await link(2), await link(3)];
      const play = async (n) => { const p = await measure(page, `[aria-label=Tracklist] [role=row]:nth-child(${n + 1}) button`); return [p.x, p.y - 3 * H]; };
      const row = async (n) => (await measure(page, `#tour [role=table] > :nth-child(${n + 1})`)).y - 4 * H;
      const ticket = await measure(page, "#tour [role=table] > :nth-child(3) button");
      const first = await play(3);
      const second = await play(6);
      const rows = [await row(1), await row(2), await row(3), await row(4), await row(5)];
      return {
        scroll: scroller([[11.5, 12.8, H], [17.4, 18.7, 2 * H], [25.4, 26.7, 3 * H], [33.6, 34.9, 4 * H], [41.6, 43.2, 0]]),
        enters: 2.5,
        pointer: path([
          [2.5, 1919, 760, REST], [3.4, 1420, 560], [4.1, 1080, 720], [4.8, 700, 600], [5.5, 620, 430], [6.2, 960, 420], [6.9, 1300, 520], [7.4, 1180, 260],
          [8.0, menu.x, menu.y, REST], [8.3, menu.x, menu.y, REST],
          [9.0, statement.x - 60, statement.y, REST], [9.4, statement.x - 40, statement.y, REST], [9.8, release.x + 40, release.y, REST], [10.2, release.x + 30, release.y, REST],
          [10.6, tour.x, tour.y, REST], [10.7, tour.x, tour.y, REST], [11.1, statement.x + 30, statement.y, REST], [11.5, statement.x + 30, statement.y, REST],
          [13.0, 500, 330], [14.0, 860, 520], [14.9, 1300, 340], [15.8, 1480, 520], [16.7, 980, 610], [17.6, 1240, 760],
          [19.2, 1330, 420], [20.3, 1010, 600, REST], [20.7, 1010, 600, REST], [21.6, 1130, 470], [22.4, 1090, 820], [23.3, 800, 780], [24.2, 840, 480], [25.2, 1100, 560, REST],
          [27.0, 700, 640], [28.0, ...first, REST], [28.5, ...first, REST], [29.3, first[0] + 260, first[1] + 70], [30.6, ...second, REST], [30.9, ...second, REST], [31.8, second[0] + 330, second[1] + 60], [33.4, 900, 560, REST],
          [35.2, 760, rows[0] - 40], [36.0, 740, rows[0], REST], [36.6, 740, rows[0], REST], [36.9, 750, rows[1], REST], [37.5, 750, rows[1], REST], [37.8, 760, rows[2], REST], [38.4, 760, rows[2], REST],
          [38.7, 770, rows[3], REST], [39.3, 770, rows[3], REST], [39.6, 780, rows[4], REST], [40.2, 780, rows[4], REST], [40.9, ticket.x, ticket.y - 4 * H, REST], [41.6, ticket.x, ticket.y - 4 * H, REST],
          [42.8, 1400, 640], [43.6, 1220, 560], [44.3, 760, 640], [45, 640, 480],
        ]),
        actions: [click(8.15), click(11.35), click(20.5), click(28.2), click(30.75)],
      };
    },
  },
  tall: {
    duration: 32,
    device: { viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5, isMobile: true, hasTouch: true },
    async direct(page) {
      const menu = await measure(page, "[aria-controls=menu]");
      const link = await measure(page, "#menu a:nth-child(1)");
      const album = await measure(page, "[data-cursor=hide]");
      const track = await measure(page, "[aria-label=Tracklist] [role=row]:nth-child(3) button");
      const top = async (selector) => Math.round((await measure(page, selector)).top);
      const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      const [statement, release, tracks, tour] = [await top("#statement"), (await top("#release")) - 70, await top("[aria-label=Tracklist]"), await top("#tour")];
      const scroll = scroller([[5.7, 7.0, statement], [9.6, 10.9, release], [16.2, 17.5, tracks], [22.6, 23.9, tour], [25.4, 27.4, end], [28.6, 30.2, 0]]);
      const tap = (t, point) => ({
        t,
        run: async (p) => {
          const [x, y] = [point.x, point.y - scroll(t)];
          await p.evaluate(([x, y]) => { // a touch mark, only in the film
            const mark = document.createElement("div");
            mark.style.cssText = `position:fixed;z-index:999;left:${x - 22}px;top:${y - 22}px;width:44px;height:44px;border-radius:50%;border:1px solid #fff;background:rgba(255,255,255,.35);pointer-events:none;opacity:0`;
            document.body.append(mark);
            mark.animate([{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(.8)", offset: 0.25 }, { opacity: 0, transform: "scale(1.5)" }], 550);
          }, [x, y]);
          await p.touchscreen.tap(x, y);
        },
      });
      return { scroll, actions: [tap(3.6, menu), tap(5.4, link), tap(12.7, album), tap(19.0, track)] };
    },
  },
};
