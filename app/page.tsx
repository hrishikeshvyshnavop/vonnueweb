import Image from "next/image";
import { Poppins } from "next/font/google";
import Link from "next/link";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const navigation = [
  { label: "Services", href: "https://vonnue.com/service/our-approach" },
  { label: "Our Work", href: "https://vonnue.com/case-studies" },
  { label: "About", href: "https://vonnue.com/about" },
  { label: "Careers", href: "https://vonnue.com/career" },
];

export default function Home() {
  return (
    <main className="relative isolate flex min-h-svh flex-col bg-[#10190f] font-sans text-[#faf5e8]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <Image
          src="/vonnue-forest-hero.png"
          alt=""
          fill
          preload
          sizes="100vw"
          className="object-cover object-[51%_center]"
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,#0b130b70,transparent_28%,#0b130b80_50%,transparent_78%,#0b130ba6)]" />
      </div>

      <header className={`${poppins.className} mx-[4vw] mt-4 grid grid-cols-[1fr_auto] items-center rounded-lg border border-white/20 bg-[#172014]/55 p-1.5 text-sm font-medium text-white backdrop-blur-xl md:grid-cols-[1fr_auto_1fr]`}>
        <Link href="/" className="ml-3 w-fit md:ml-5">
          <Image
            src="/vonnue-logo.svg"
            alt="Vonnue"
            width={418}
            height={68}
            className="h-5 w-auto md:h-7"
          />
        </Link>
        <nav aria-label="Main navigation" className="order-last col-span-2 flex flex-wrap items-center justify-center gap-y-1 border-t border-white/15 py-1 md:order-none md:col-span-1 md:border-0 md:p-0">
          {navigation.map(({ label, href }) => (
            <div key={label} className="border-white/20 px-2.5 [&+div]:border-l md:px-5">
              <a href={href} className="block py-2 transition-colors hover:text-[#d9e6ae]">
                {label}
              </a>
            </div>
          ))}
        </nav>
        <a href="https://vonnue.com/contact" className="mb-1.5 justify-self-end rounded-md bg-[#11190f] px-4 py-2.5 transition-colors hover:bg-[#263523] md:mb-0 md:px-6 md:py-3">
          Let’s talk
        </a>
      </header>

      <section
        aria-labelledby="hero-title"
        className={`${poppins.className} flex flex-1 flex-col items-center justify-center px-5 py-12 text-center`}
      >
        <h1
          id="hero-title"
          className="max-w-[15ch] text-[clamp(2.75rem,7vw,7rem)] leading-[1.02] font-semibold tracking-[-0.055em] text-balance"
        >
          Build what comes next.
        </h1>
        <p className="mt-5 max-w-md text-base leading-relaxed text-[#f1ebdc] sm:text-lg">
          Advisory, design and engineering for startups and enterprises.
        </p>
      </section>
    </main>
  );
}
