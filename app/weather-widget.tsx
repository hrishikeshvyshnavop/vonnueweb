import { connection } from "next/server";

import DecryptedText from "./DecryptedText";

async function getReading(
  field: "temperature_2m" | "us_aqi",
  apiKey: string | undefined,
) {
  const isTemperature = field === "temperature_2m";
  const host = isTemperature ? "api" : "air-quality-api";
  const path = isTemperature ? "forecast" : "air-quality";
  const query = new URLSearchParams({
    latitude: "11.6103",
    longitude: "76.0828",
    current: field,
  });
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

export default async function WeatherWidget() {
  await connection();

  const apiKey = process.env.OPEN_METEO_API_KEY;
  if (!apiKey && process.env.NODE_ENV === "production") return null;

  const [temperature, aqi] = await Promise.all([
    getReading("temperature_2m", apiKey),
    getReading("us_aqi", apiKey),
  ]);
  if (temperature === null && aqi === null) return null;

  const readings = [
    temperature === null ? null : `${temperature} °C`,
    aqi === null ? null : `${aqi} US AQI`,
  ].filter(Boolean).join(" · ");

  return (
    <span
      title="Kalpetta, Wayanad · Open-Meteo and CAMS"
      className="tabular-nums"
    >
      <DecryptedText
        text={readings}
        animateOn="inViewHover"
        sequential
        speed={40}
        characters="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ!@#$%&*+"
      />
    </span>
  );
}
