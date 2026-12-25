// Everything the journey says, in reading order. Each beat is tied to a stretch of the journey,
// measured the way the scene measures it: `walk` on the ground, `river` for the drone flight,
// `outro` for the closing flight to space. Stretches of the walk are named in story-timeline.js.
//
// The story: the forest is Vonnue's client base. Every tree is a client, the giants are
// enterprise accounts and the saplings are startups. See VONNUE_THE_FOREST.md.
//
// TODO(content): the three giant case studies are written from the brief without naming a
// client. Replace them with approved case studies (client name, start year and the engagements
// that make up each ring) once Vonnue has sign-off.

export type Measure = "lake" | "walk" | "river" | "outro";

export type Beat = {
  measure: Measure;
  range: [number, number];
  /** caption: short text over the scene; panel: a readable card with a list; case: a giant's case study; contact: the closing call to action. */
  kind?: "caption" | "panel" | "case" | "contact";
  eyebrow?: string;
  title: string;
  body?: string;
  items?: { title: string; body: string }[];
  /** For a case: the relationship's growth rings, innermost (first engagement) first. */
  rings?: string[];
};

export const contactEmail = "hello@vonnue.com";

export const beats: Beat[] = [
  // The trail.
  {
    measure: "walk",
    range: [0.075, 0.155],
    eyebrow: "Our forest",
    title: "Every tree here is a client.",
    body: "The tallest are the enterprises that rely on us most. Many came back for the next piece of work, and the next.",
  },
  {
    measure: "walk",
    range: [0.155, 0.285],
    eyebrow: "Where we work",
    title: "Systems the world depends on.",
    body: "Financial services, insurance, mobility, logistics, media and streaming, satellite communications and video surveillance.",
  },
  // The river flight.
  {
    measure: "river",
    range: [0.04, 0.36],
    eyebrow: "How we work · Care",
    title: "We learn what the system must withstand.",
    body: "How people use it, what it connects to, and what has to keep working while it changes.",
  },
  {
    measure: "river",
    range: [0.36, 0.66],
    eyebrow: "How we work · Own",
    title: "A named lead owns the result.",
    body: "We report progress, raise risks early, and bring the evidence you need to decide.",
  },
  {
    measure: "river",
    range: [0.66, 0.96],
    eyebrow: "How we work · Stay",
    title: "We stay after launch.",
    body: "Documentation, knowledge transfer and ongoing support, so the system keeps improving.",
  },
  // The giants on the far bank.
  {
    measure: "walk",
    range: [0.295, 0.37],
    eyebrow: "Enterprise",
    title: "The giants.",
    body: "Enterprises that trusted us with one decision, then with the systems behind it.",
  },
  {
    measure: "walk",
    range: [0.372, 0.46],
    kind: "case",
    eyebrow: "Satellite communications and media",
    title: "A first question became a long partnership.",
    body: "It began with advice on what to change first. We went on to build the platform, and now run and improve it around the clock.",
    rings: ["Advisory", "Platform build", "Managed services"],
  },
  {
    measure: "walk",
    range: [0.472, 0.56],
    kind: "case",
    eyebrow: "Mobility and logistics",
    title: "Moving fast without losing control.",
    body: "Specialists joined the client's team, then a dedicated Vonnue team took a whole workstream. The client set priorities and approved every release.",
    rings: ["Embedded specialists", "Dedicated team", "Ongoing improvement"],
  },
  {
    measure: "walk",
    range: [0.572, 0.66],
    kind: "case",
    eyebrow: "Financial services and insurance",
    title: "Changing a critical system without breaking it.",
    body: "We mapped what the business still relied on, modernised it feature by feature, and validated each change before it went live.",
    rings: ["Assessment", "Modernisation", "Support"],
  },
  // Below ground: the root network.
  {
    measure: "walk",
    range: [0.665, 0.705],
    eyebrow: "Below the surface",
    title: "One root system feeds every tree.",
    body: "The same people, standards and delivery model sit under every engagement.",
  },
  {
    measure: "walk",
    range: [0.705, 0.757],
    kind: "panel",
    eyebrow: "What we do",
    title: "Seven ways we help.",
    items: [
      {
        title: "Technology advisory",
        body: "Decide what to change, where to start and how to sequence the work while operations continue.",
      },
      {
        title: "Software engineering",
        body: "Design, build, integrate and modernise products, platforms, cloud systems and APIs.",
      },
      {
        title: "Data engineering",
        body: "Connect sources, build reliable pipelines and governed access for reporting, analytics and AI.",
      },
      {
        title: "Applied AI",
        body: "Scoped pilots for defined tasks, integrated once proven, with people reviewing what matters.",
      },
      {
        title: "Customer experience",
        body: "Find where journeys break down, test better designs with real users, and measure the effect.",
      },
      {
        title: "Product development",
        body: "Take products from idea to launch, and keep improving the ones people already depend on.",
      },
      {
        title: "Managed services",
        body: "Run and improve applications, infrastructure and data platforms, with 24/7 monitoring.",
      },
    ],
  },
  {
    measure: "walk",
    range: [0.757, 0.795],
    kind: "panel",
    eyebrow: "Built into how we deliver",
    title: "You can see how the work was done.",
    items: [
      {
        title: "Vonnue Harness Engine",
        body: "Governed AI-assisted delivery that links each requirement to its specification, code and recorded review.",
      },
      {
        title: "Legacy Modernisation Framework",
        body: "Maps an existing system feature by feature, then validates each replacement against what the business must keep.",
      },
    ],
  },
  // Climbing the middle giant: the delivery stages.
  {
    measure: "walk",
    range: [0.795, 0.822],
    eyebrow: "01 · Agree the plan",
    title: "Start from the outcome.",
    body: "We learn who relies on the system and its constraints, and name a delivery lead. You set priorities and approve the architecture.",
  },
  {
    measure: "walk",
    range: [0.822, 0.849],
    eyebrow: "02 · Build and test in increments",
    title: "Working software, early and often.",
    body: "Prototypes and working builds for your review. You approve scope changes; we recommend what to build next.",
  },
  {
    measure: "walk",
    range: [0.849, 0.875],
    eyebrow: "03 · Approve the release",
    title: "Evidence before go-live.",
    body: "Test results, security and operational checks against agreed acceptance criteria. Your owners decide.",
  },
  {
    measure: "walk",
    range: [0.875, 0.902],
    eyebrow: "04 · Move into operations",
    title: "A system your team can own.",
    body: "Documentation, knowledge transfer and the support we agreed, with improvements prioritised together.",
  },
  // The clearing: saplings and working models.
  {
    measure: "walk",
    range: [0.905, 0.945],
    eyebrow: "Room to grow",
    title: "Startups grow here too.",
    body: "Founders get the same senior team and delivery model, at the speed a young product needs.",
  },
  {
    measure: "walk",
    range: [0.945, 1.0],
    kind: "panel",
    eyebrow: "Ways to work together",
    title: "Start where it makes sense.",
    items: [
      { title: "Focused advisory", body: "Settle a decision or define the first scope before committing to delivery." },
      { title: "Defined project", body: "Agreed deliverables, milestones and acceptance criteria for a clear outcome." },
      { title: "Dedicated team or specialists", body: "A team that owns a workstream, or specialists who join yours." },
      { title: "Ongoing support", body: "Maintenance, incident response and an improvement backlog for a live system." },
    ],
  },
  // The outro: up out of the canopy, over Wayanad, out to the globe, past the station and away.
  {
    measure: "outro",
    range: [0.02, 0.27],
    eyebrow: "11.61° N, 76.08° E",
    title: "Rooted in Wayanad, Kerala.",
    body: "Our solar-powered headquarters brings demanding technology careers close to home. 45% of our engineers are women.",
  },
  {
    measure: "outro",
    range: [0.29, 0.52],
    eyebrow: "From Wayanad to the world",
    title: "Trusted by enterprises across three continents.",
    body: "SES, Grab, The Economist, GIC, Eagle Eye Networks, Manulife and Bosch. Offices in Singapore, Luxembourg and the United States.",
  },
  {
    measure: "outro",
    range: [0.6, 0.8],
    eyebrow: "Vonnue",
    title: "A technology partner for enterprises.",
    body: "Advisory, design and engineering, from the first decision to the systems people rely on every day.",
  },
  {
    measure: "outro",
    range: [0.8, 1.08],
    kind: "contact",
    title: "Let’s build something that lasts.",
    body: "Tell us what you want to change. In a first conversation we clarify the outcome, what is in place and the constraints, then suggest an assessment, a pilot or a defined scope.",
  },
];
