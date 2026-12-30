/** Small deterministic random generator, so a product always gets the same drawing. */
export function random(seed: string): () => number {
  let state = 2166136261;
  for (const character of seed) state = Math.imul(state ^ character.charCodeAt(0), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Shape {
  d: string;
  opacity: number;
  /** 0 is the accent colour, 1 the deep shade, 2 white. */
  tone: 0 | 1 | 2;
}

const n = (value: number) => Math.round(value * 10) / 10;

function polygon(points: [number, number][]): string {
  return `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`;
}

function ellipse(x: number, y: number, rx: number, ry: number, angle: number): string {
  const dx = rx * Math.cos(angle);
  const dy = rx * Math.sin(angle);
  const rotation = n((angle * 180) / Math.PI);
  const arc = `A${n(rx)} ${n(ry)} ${rotation} 1 1`;
  return `M${n(x - dx)} ${n(y - dy)}${arc} ${n(x + dx)} ${n(y + dy)}${arc} ${n(x - dx)} ${n(y - dy)}Z`;
}

/** Close-packed texture for a 400 by 300 frame, in the character of the material. */
export function texture(kind: string, seed: string): Shape[] {
  const r = random(seed);
  const shapes: Shape[] = [];
  const grid = (step: number, draw: (x: number, y: number) => void) => {
    let row = 0;
    for (let y = -step / 2; y < 300 + step; y += step * 0.82) {
      row++;
      for (let x = row % 2 ? 0 : step / 2; x < 400 + step; x += step) {
        draw(x + (r() - 0.5) * step * 0.45, y + (r() - 0.5) * step * 0.45);
      }
    }
  };
  const pick = (): Shape['tone'] => (r() < 0.55 ? 0 : r() < 0.6 ? 1 : 2);
  const facet = (x: number, y: number, size: number, sides: number) => {
    const start = r() * Math.PI;
    const points = Array.from({ length: sides }, (_, i): [number, number] => {
      const angle = start + (i / sides) * Math.PI * 2;
      const radius = size * (0.75 + r() * 0.45);
      return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
    });
    const tone = pick();
    shapes.push({ d: polygon(points), opacity: 0.35 + r() * 0.5, tone });
    // A lit face gives each stone some weight.
    const half = points.slice(0, Math.ceil(sides / 2) + 1);
    shapes.push({ d: polygon([...half, [x, y]]), opacity: 0.22, tone: 2 });
  };

  switch (kind) {
    case 'rock':
      grid(74, (x, y) => facet(x, y, 42, 6));
      break;
    case 'crystal':
      grid(46, (x, y) => facet(x, y, 25, 4));
      break;
    case 'slab':
      for (let i = 0; i < 9; i++) {
        const y = i * 38 - 10;
        const wave = () => (r() - 0.5) * 46;
        const [a, b, c, d] = [wave(), wave(), wave(), wave()];
        shapes.push({
          d: `M0 ${n(y)}C130 ${n(y + a)} 260 ${n(y + b)} 400 ${n(y + c)}V${n(y + c + 14 + r() * 14)}C260 ${n(y + d + 20)} 130 ${n(y + a + 24)} 0 ${n(y + 16)}Z`,
          opacity: 0.18 + r() * 0.5,
          tone: pick(),
        });
      }
      break;
    case 'powder':
      for (let i = 0; i < 6; i++) {
        const y = 60 + i * 46;
        const peak = 60 + r() * 280;
        shapes.push({
          d: `M-20 330V${n(y + 50)}Q${n(peak / 2)} ${n(y + 34)} ${n(peak)} ${n(y)}T420 ${n(y + 46)}V330Z`,
          opacity: 0.2 + i * 0.05,
          tone: i % 3 === 1 ? 2 : i % 3 === 2 ? 1 : 0,
        });
      }
      break;
    case 'fibre':
      grid(84, (x, y) => {
        shapes.push({ d: ellipse(x, y, 54, 46, r() * 3), opacity: 0.55, tone: 2 });
        shapes.push({ d: ellipse(x + 10, y + 12, 34, 28, r() * 3), opacity: 0.12, tone: 0 });
      });
      break;
    case 'dairy':
      for (let i = 0; i < 6; i++) {
        shapes.push({
          d: ellipse(200 + (r() - 0.5) * 30, 150 + (r() - 0.5) * 20, 250 - i * 42, 190 - i * 32, 0.2),
          opacity: 0.28,
          tone: i % 2 ? 2 : 0,
        });
      }
      break;
    case 'fruit':
      grid(104, (x, y) => {
        const size = 50 + r() * 8;
        shapes.push({ d: ellipse(x, y, size, size, 0), opacity: 0.55 + r() * 0.3, tone: r() < 0.7 ? 0 : 1 });
        shapes.push({ d: ellipse(x - 14, y - 16, size * 0.42, size * 0.3, -0.7), opacity: 0.35, tone: 2 });
      });
      break;
    case 'stalk':
      grid(52, (x, y) =>
        shapes.push({ d: ellipse(x, y, 58, 11, -0.6 + r() * 0.7), opacity: 0.4 + r() * 0.45, tone: pick() }),
      );
      break;
    case 'seed':
      grid(27, (x, y) =>
        shapes.push({ d: ellipse(x, y, 16, 6, r() * Math.PI), opacity: 0.4 + r() * 0.5, tone: pick() }),
      );
      break;
    default:
      grid(25, (x, y) =>
        shapes.push({ d: ellipse(x, y, 13, 9.5, r() * Math.PI), opacity: 0.4 + r() * 0.5, tone: pick() }),
      );
  }
  return shapes;
}
