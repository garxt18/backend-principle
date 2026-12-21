import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';

/**
 * A project taken apart: five plates that start as one closed block and move away from each other. A request goes down
 * through them and comes back up, and the plate it is at turns to ink. Pointing at a plate holds the request there.
 */
interface Plate { name: string; does: string; art: ReactNode }

const cells = [0, 1, 2, 3];
const PLATES: Plate[] = [
  {
    name: 'Page', does: 'asks for order 7',
    art: <><rect x="16" y="16" width="198" height="198" rx="6" /><path d="M16 42h198" /><path d="M32 66h92M32 84h64" /><rect x="32" y="108" width="74" height="54" rx="4" /><rect x="122" y="108" width="74" height="54" rx="4" /><rect className="solid" x="32" y="178" width="66" height="22" rx="11" /><circle className="solid" cx="28" cy="29" r="3" /><circle className="solid" cx="39" cy="29" r="3" /></>,
  },
  {
    name: 'Controller', does: 'checks the request',
    art: <><text x="14" y="182">GET /orders/7</text><text x="14" y="206">POST /orders</text>{cells.map((i) => <g key={i}><rect x="164" y={14 + i * 34} width="42" height="20" rx="10" /><circle className="solid" cx={i % 2 ? 174 : 196} cy={24 + i * 34} r="5" /></g>)}</>,
  },
  {
    name: 'Service', does: 'applies the rules',
    art: <><text x="14" y="182">if (order.paid())</text><text x="14" y="206">  addDiscount()</text><path d="M185 14v18M185 58v18M185 102v18" /><rect x="164" y="32" width="42" height="26" rx="4" /><path d="m185 74 21 14-21 14-21-14z" /><rect x="164" y="120" width="42" height="26" rx="4" /></>,
  },
  {
    name: 'Repository', does: 'writes the query',
    art: <><text x="14" y="182">SELECT * FROM</text><text x="14" y="206">orders WHERE id=7</text>{cells.map((i) => <path key={i} d={`M164 ${20 + i * 32}h42M164 ${30 + i * 32}h26`} />)}</>,
  },
  {
    name: 'Database', does: 'keeps the row',
    art: <><rect x="14" y="14" width="202" height="202" /><rect className="solid" x="14" y="164" width="202" height="26" /><path d="M14 138h202M14 164h202M14 190h202M54 14v202M130 14v202M176 14v202M130 40h86M130 66h86M130 92h86" /></>,
  },
];
const TOUR = [0, 1, 2, 3, 4, 3, 2, 1];
const GAP = 92;

export function Layers() {
  const [step, setStep] = useState(0);
  const [held, setHeld] = useState<number | null>(null);
  useEffect(() => {
    if (held !== null || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let id = 0;
    // First the block opens, then the request starts.
    const wait = window.setTimeout(() => { id = window.setInterval(() => !document.hidden && setStep((s) => s + 1), 1150); }, step ? 0 : 1500);
    return () => {
      window.clearTimeout(wait);
      window.clearInterval(id);
    };
  }, [held]); // eslint-disable-line react-hooks/exhaustive-deps -- "step" only decides about the first wait
  const at = held ?? TOUR[step % TOUR.length]!;
  return (
    <svg className="layers" viewBox="-206 -6 560 624" role="img" aria-label="A request goes from the page through the controller, the service and the repository to the database, and back.">
      <g aria-hidden="true">
        {[...PLATES.keys()].reverse().map((i) => {
          const p = PLATES[i]!;
          return (
            <g key={p.name} className={`plate ${i === at ? 'on' : ''}`} style={{ '--i': i } as CSSProperties} onPointerEnter={() => setHeld(i)} onPointerLeave={() => setHeld(null)}>
              <path className="plate-side" d="M-199.2 115v10L0 240l199.2-115v-10L0 230z" />
              <path className="plate-top" d="M0 0 199.2 115 0 230-199.2 115z" />
              <g className="plate-art" transform="matrix(.866 .5 -.866 .5 0 0)">{p.art}</g>
              <path className="plate-lead" d="M203 115h18" />
              <text className="plate-name" x="229" y="113">{p.name}</text>
              <text className="plate-does" x="229" y="132">{p.does}</text>
            </g>
          );
        })}
        <path className="request-line" d={`M0 240v${GAP * 4}`} pathLength="1" />
        <circle className="request" r="7" cy="235" style={{ transform: `translateY(${at * GAP}px)` }} />
      </g>
    </svg>
  );
}
