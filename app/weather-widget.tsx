import { connection } from "next/server";

const location = { latitude: "11.6103", longitude: "76.0828" };

async function getReading(
  service: "weather" | "air",
  apiKey: string | undefined,
) {
  const field = service === "weather" ? "temperature_2m" : "us_aqi";
  const host = service === "weather" ? "api" : "air-quality-api";
  const path = service === "weather" ? "forecast" : "air-quality";
  const query = new URLSearchParams({ ...location, current: field });
  if (apiKey) query.set("apikey", apiKey);

  try {
    const response = await fetch(
      `https://${apiKey ? "customer-" : ""}${host}.open-meteo.com/v1/${path}?${query}`,
      { next: { revalidate: 600 }, signal: AbortSignal.timeout(3500) },
    );
    if (!response.ok) return null;

    const data = (await response.json()) as { current?: Record<string, unknown> };
    const value = data?.current?.[field];
    return typeof value === "number" && Number.isFinite(value)
      ? Math.round(value)
      : null;
  } catch {
    return null;
  }
}

export function WeatherCard({
  temperature,
  aqi,
}: {
  temperature?: number | null;
  aqi?: number | null;
}) {
  return (
    <aside
      aria-label="Weather and air quality for Kalpetta, Wayanad"
      className="absolute right-4 bottom-4 rounded-lg border border-white/20 bg-[#10190f]/80 px-3.5 py-2.5 text-white backdrop-blur-md sm:right-6 sm:bottom-6"
    >
      <p className="text-xs font-medium text-[#d9e6ae]">Kalpetta, Wayanad</p>
      <dl className="mt-1.5 flex text-sm tabular-nums">
        <div className="pr-3">
          <dt className="text-[11px] text-white/75">Temperature</dt>
          <dd>{temperature == null ? "—" : `${temperature} °C`}</dd>
        </div>
        <div className="border-l border-white/20 pl-3">
          <dt className="text-[11px] text-white/75">US AQI</dt>
          <dd>{aqi ?? "—"}</dd>
        </div>
      </dl>
      {temperature === undefined ? (
        <p className="mt-1.5 text-[10px] text-white/75">Loading readings…</p>
      ) : (
        <p className="mt-1.5 text-[10px] text-white/75">
          {temperature === null && aqi === null && "Readings unavailable · "}
          <a href="https://open-meteo.com/" className="underline underline-offset-2">Open-Meteo</a>
          {" / "}
          <a href="https://atmosphere.copernicus.eu/" className="underline underline-offset-2">CAMS</a>
        </p>
      )}
    </aside>
  );
}

export default async function WeatherWidget() {
  await connection();

  const apiKey = process.env.OPEN_METEO_API_KEY;
  if (!apiKey && process.env.NODE_ENV === "production") {
    return <WeatherCard temperature={null} aqi={null} />;
  }

  const [temperature, aqi] = await Promise.all([
    getReading("weather", apiKey),
    getReading("air", apiKey),
  ]);
  return <WeatherCard temperature={temperature} aqi={aqi} />;
}
