import Image from "next/image";

export default function Home() {
  return (
    <main className="relative isolate flex min-h-svh flex-col bg-[#10190f] font-sans text-[#faf5e8]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[60svh] min-h-72 md:inset-0 md:h-full"
      >
        <Image
          src="/vonnue-forest-hero.png"
          alt=""
          fill
          preload
          sizes="100vw"
          className="object-cover object-[51%_center]"
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,#0b130bbd,transparent_25%,transparent_54%,#10190f)] md:bg-[linear-gradient(180deg,#0b130bbd,transparent_24%,transparent_51%,#0b130be8),linear-gradient(90deg,#0b130b66,transparent_58%)]" />
      </div>

      <header className="mx-[6vw] flex items-center justify-between gap-4 border-b border-[#faf5e840] py-5 md:py-7">
        <Image
          src="/vonnue-logo.svg"
          alt="Vonnue"
          width={418}
          height={68}
          className="h-6 w-auto md:h-8"
        />
        <span className="text-xs font-medium text-[#faf5e8] sm:text-sm">
          Wayanad, Kerala
        </span>
      </header>

      <section
        aria-labelledby="hero-title"
        className="mt-auto px-[6vw] pb-9 pt-[max(17rem,34svh)] md:pb-[7vh] md:pt-[33vh]"
      >
        <p className="mb-3 text-xs font-semibold tracking-[0.14em] text-[#d9e6ae] uppercase">
          Technology partner
        </p>
        <h1
          id="hero-title"
          className="max-w-[10ch] font-serif text-[clamp(3.5rem,6.8vw,7rem)] leading-[0.94] tracking-[-0.055em] text-balance"
        >
          Build what comes next.
        </h1>
        <p className="mt-5 max-w-sm text-base leading-relaxed text-[#f1ebdc] sm:text-lg">
          Advisory, design and engineering for startups and enterprises.
        </p>
      </section>
    </main>
  );
}
