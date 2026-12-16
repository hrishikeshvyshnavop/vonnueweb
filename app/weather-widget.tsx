import { connection } from "next/server";

async function getTemperature(apiKey: string | undefined) {
  const host = apiKey ? "customer-api" : "api";
  const query = new URLSearchParams({
    latitude: "11.6103",
    longitude: "76.0828",
    current: "temperature_2m",
  });
  if (apiKey) query.set("apikey", apiKey);

  try {
    const response = await fetch(
      `https://${host}.open-meteo.com/v1/forecast?${query}`,
      { next: { revalidate: 600 }, signal: AbortSignal.timeout(3500) },
    );
    if (!response.ok) return null;

    const data = (await response.json()) as { current?: { temperature_2m?: unknown } };
    const value = data?.current?.temperature_2m;
    return typeof value === "number" && Number.isFinite(value)
      ? Math.round(value)
      : null;
  } catch {
    return null;
  }
}

export default async function WeatherWidget() {
  await connection();

  const apiKey = process.env.OPEN_METEO_API_KEY;
  if (!apiKey && process.env.NODE_ENV === "production") return null;

  const temperature = await getTemperature(apiKey);
  if (temperature === null) return null;

  return (
    <a
      href="https://open-meteo.com/"
      title="Kalpetta, Wayanad · Weather by Open-Meteo"
      aria-label={`${temperature} degrees Celsius in Kalpetta, Wayanad. Weather by Open-Meteo.`}
      className="absolute bottom-4 left-4 text-lg font-medium text-white tabular-nums hover:underline sm:bottom-6 sm:left-6"
    >
      {temperature} °C
    </a>
  );
}
