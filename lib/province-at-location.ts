type Position = [longitude: number, latitude: number];
type Polygon = Position[][];
type ProvinceBoundaries = {
  features: {
    properties: { code: string };
    geometry:
      | { type: "Polygon"; coordinates: Polygon }
      | { type: "MultiPolygon"; coordinates: Polygon[] };
  }[];
};

function isInsideRing([longitude, latitude]: Position, ring: Position[]) {
  let inside = false;
  let [previousLongitude, previousLatitude] = ring[ring.length - 1];

  for (const [nextLongitude, nextLatitude] of ring) {
    if (
      nextLatitude > latitude !== previousLatitude > latitude &&
      longitude <
        nextLongitude +
          ((previousLongitude - nextLongitude) * (latitude - nextLatitude)) /
            (previousLatitude - nextLatitude)
    ) {
      inside = !inside;
    }
    previousLongitude = nextLongitude;
    previousLatitude = nextLatitude;
  }

  return inside;
}

export function findProvinceCode(
  position: Position,
  boundaries: ProvinceBoundaries,
) {
  for (const { properties, geometry } of boundaries.features) {
    const polygons =
      geometry.type === "Polygon"
        ? [geometry.coordinates]
        : geometry.coordinates;
    for (const [outer, ...holes] of polygons) {
      if (
        isInsideRing(position, outer) &&
        !holes.some((hole) => isInsideRing(position, hole))
      ) {
        return properties.code;
      }
    }
  }

  return null;
}

export async function getProvinceCodeAtLocation({
  longitude,
  latitude,
}: GeolocationCoordinates) {
  // GeoThai v2026.10.23 province boundaries, from OCHA COD-AB and the Royal
  // Thai Survey Department (CC BY 3.0 IGO). Only the boundaries are fetched.
  const response = await fetch("/thailand-province-boundaries.geojson");
  if (!response.ok) throw new Error("Could not load Thai province boundaries");
  const boundaries: ProvinceBoundaries = await response.json();
  return findProvinceCode([longitude, latitude], boundaries);
}
