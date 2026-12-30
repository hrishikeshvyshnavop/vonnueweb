import Image from "next/image";
import type { CSSProperties } from "react";

/**
 * The clients shown on vonnue.com, in white, beside the giant tree. `width` and `height` are the size of each logo on a
 * picture of 1440 by 810, measured so that
 * all look the same size: the area each one spans, times the area of its ink, is the same for all.
 */
const clients = [
  { name: "Grab", file: "grab.svg", width: 103, height: 37 },
  { name: "The Economist", file: "economist.svg", width: 135, height: 42 },
  { name: "Bosch", file: "bosch.svg", width: 134, height: 31 },
  { name: "Manulife", file: "manulife.png", width: 155, height: 74 },
  { name: "Eagle Eye Networks", file: "eagleeye.svg", width: 143, height: 52 },
  { name: "SES", file: "ses.svg", width: 80, height: 52 },
  { name: "DBS", file: "dbs.svg", width: 109, height: 33 },
  { name: "Singtel", file: "singtel.svg", width: 87, height: 48 },
  { name: "DISH", file: "dish.svg", width: 92, height: 43 },
  { name: "Kearney", file: "atkearney.svg", width: 153, height: 28 },
  { name: "Rhino Energy", file: "rhino.svg", width: 124, height: 57 },
];

export default function Clients() {
  return (
    <ul className="clients" aria-label="Our clients">
      {clients.map(({ name, file, width, height }, index) => (
        <li key={name} style={{ "--w": width, "--turn": index } as CSSProperties}>
          <Image src={`/clients/${file}`} alt={name} width={width} height={height} unoptimized />
        </li>
      ))}
    </ul>
  );
}
