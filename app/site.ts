/** Where the site lives. Set NEXT_PUBLIC_SITE_URL to its address when it goes live: links shared elsewhere are made from it. */
export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
  ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://vonnue.com");

export const siteTitle = "Vonnue | Technology Partner";
export const siteDescription = "Advisory, design and engineering for startups and enterprises.";
