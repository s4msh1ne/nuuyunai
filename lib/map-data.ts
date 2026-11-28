"use client";

import { useEffect, useState } from "react";

export type MapParameter = {
  name: string;
  value: string;
  num: number | null;
  unit: string;
  std: number;
  exceed: boolean;
  nd: boolean;
};

export type RiverRound = {
  round: number;
  date: string;
  label: string;
  params: MapParameter[];
};

export type RiverStation = {
  id: string;
  name: string;
  river: string;
  basin: "north" | "salween" | "khongne";
  provinceCode: string | null;
  x: number;
  y: number;
  lat: number;
  lon: number;
  water: RiverRound[];
  sediment: RiverRound[];
};

export type Mine = {
  x: number;
  y: number;
  lat: number;
  lon: number;
  method: "in-situ" | "heap" | "alluvial" | "unknown";
  metal: string | null;
  year: number | string | null;
  country: string | null;
  state: string | null;
  basin: string | null;
  subBasin: string | null;
};

export type MapContext = {
  countries: { name: string; path: string; label: [number, number] }[];
  thailandLand: string;
  thailandBorder: string;
  neighborBorders: string;
  rivers: { id: string; name: string; path: string }[];
};

export type PeopleProvince = {
  tested: number;
  totalExceed: number;
  inorganicExceed: number;
  max: number;
  basin: string;
  date: string;
  note: string | null;
  values: number[];
};

export type ProduceSample = {
  provinceCode: string;
  district: string;
  sample: string;
  date: string;
  values: Record<"As" | "Cd" | "Pb" | "Hg", string>;
  thStd: Record<"As" | "Cd" | "Pb" | "Hg", number | null>;
  euStd: Record<"As" | "Cd" | "Pb" | "Hg", number | null>;
  thExceed: Record<"As" | "Cd" | "Pb" | "Hg", boolean>;
  euExceed: Record<"As" | "Cd" | "Pb" | "Hg", boolean>;
  thFail: boolean;
  euFail: boolean;
};

export type SoilRiceStation = {
  id: string;
  river: string;
  crop: string;
  x: number;
  y: number;
  lat: number;
  lon: number;
  provinceCode: string | null;
  soil: MapParameter[];
  rice: MapParameter[];
  soilExceed: boolean;
  riceExceed: boolean;
};

export type MineralTrade = {
  nodes: {
    id: string;
    name: string;
    type: "border" | "port";
    x: number;
    y: number;
    lat: number;
    lon: number;
  }[];
  records: {
    node: string;
    mineral: string;
    form: string;
    year: number;
    direction: "import" | "export";
    country: string;
    value: number;
    weight: number;
  }[];
};

export type Districts = {
  borders: { provinceCode: string; path: string }[];
  districts: {
    code: string;
    provinceCode: string;
    name: string;
    label: [number, number];
    size: [number, number];
  }[];
};

export type ArsenicStation = {
  stationKey: string;
  provinceCode: string;
  x: number;
  y: number;
};

export type MapData = {
  "river-stations": RiverStation[];
  mines: Mine[];
  context: MapContext;
  people: Record<string, PeopleProvince>;
  produce: ProduceSample[];
  "soil-rice": SoilRiceStation[];
  "mineral-trade": MineralTrade;
  districts: Districts;
  "arsenic-stations": ArsenicStation[];
};

export type MapDataName = keyof MapData;

const cache = new Map<MapDataName, Promise<MapData[MapDataName]>>();

function loadMapData<K extends MapDataName>(name: K): Promise<MapData[K]> {
  let request = cache.get(name);
  if (!request) {
    request = fetch(`/map-data/${name}.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`Could not load ${name}`);
        return response.json() as Promise<MapData[K]>;
      })
      .catch((error: unknown) => {
        cache.delete(name);
        throw error;
      });
    cache.set(name, request as Promise<MapData[MapDataName]>);
  }
  return request as Promise<MapData[K]>;
}

export function useMapData<K extends MapDataName>(
  name: K,
  enabled = true,
): MapData[K] | undefined {
  const [result, setResult] = useState<{
    name: MapDataName;
    data: MapData[MapDataName];
  }>();

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void loadMapData(name)
      .then((data) => {
        if (active) setResult({ name, data });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [enabled, name]);

  return enabled && result?.name === name
    ? (result.data as MapData[K])
    : undefined;
}
