// data-over — таблица шире экрана, data-more — справа ещё есть столбцы
export function scrollHint(boxes: Iterable<HTMLElement>) {
  const update = (b: HTMLElement) => {
    const rest = b.scrollWidth - b.clientWidth;
    b.toggleAttribute('data-over', rest > 2);
    b.toggleAttribute('data-more', rest - b.scrollLeft > 2);
  };
  const ro = new ResizeObserver((es) => es.forEach((e) => update(e.target as HTMLElement)));
  for (const b of boxes) {
    ro.observe(b);
    b.addEventListener('scroll', () => update(b), { passive: true });
  }
}