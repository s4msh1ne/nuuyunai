"""Build compact map datasets from the parliamentary subcommittee data.

Run from any directory with:

    python scripts/build-site-data.py
"""

from __future__ import annotations

import csv
import json
import math
import re
from collections import defaultdict
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent.parent
PEOPLE = ROOT / "backend" / "data" / "peoples_party"
CACHE = ROOT / "backend" / "data" / ".cache"
OUTPUT = ROOT / "public" / "map-data"
PROVINCES = ROOT / "lib" / "thailand-provinces.json"
PROVINCE_BOUNDARIES = ROOT / "public" / "thailand-province-boundaries.geojson"
ARSENIC = ROOT / "lib" / "thailand-arsenic-measurements.json"
STATION_REGISTRY = ROOT / "backend" / "data" / "station_registry.csv"

BOUNDARIES_URL = (
    "https://github.com/GeoThai/boundaries/releases/download/"
    "v2026.10.23/boundaries.topojson"
)
COUNTRIES_URL = (
    "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/"
    "v5.1.2/geojson/ne_10m_admin_0_countries.geojson"
)

MAP_X = (38.99711890882518, -0.01535891740650186, -3638.1498469201674)
MAP_Y = (-0.00043036298722000426, -42.99042570958861, 917.3853756382258)
SOURCE_LON = (0.010021147658175264, 96.63919018520097)
SOURCE_MERCATOR = (-0.010020679602264982, 23.04562086235193)

COUNTRY_NAMES = {
    "Indonesia": "อินโดนีเซีย",
    "Myanmar": "เมียนมา",
    "Laos": "ลาว",
    "Cambodia": "กัมพูชา",
    "Vietnam": "เวียดนาม",
    "China": "จีน",
    "Malaysia": "มาเลเซีย",
    "India": "อินเดีย",
    "Bangladesh": "บังกลาเทศ",
    "Bhutan": "ภูฏาน",
    "Nepal": "เนปาล",
    "Philippines": "ฟิลิปปินส์",
    "Brunei": "บรูไน",
    "Taiwan": "ไต้หวัน",
    "Sri Lanka": "ศรีลังกา",
    "Singapore": "สิงคโปร์",
}

RIVER_BASINS = {
    "water_north": "north",
    "water_salween": "salween",
    "water_khongne": "khongne",
    "sediment_north": "north",
    "sediment_salween": "salween",
}


def read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(name: str, data) -> None:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    (OUTPUT / name).write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )


def download_if_missing(name: str, url: str) -> Path:
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / name
    if not path.exists():
        request = Request(url, headers={"User-Agent": "map-data-builder/1.0"})
        with urlopen(request, timeout=120) as response:
            path.write_bytes(response.read())
    return path


def project(longitude: float, latitude: float) -> tuple[float, float]:
    x = MAP_X[0] * longitude + MAP_X[1] * latitude + MAP_X[2]
    y = MAP_Y[0] * longitude + MAP_Y[1] * latitude + MAP_Y[2]
    return x, y


def source_to_lonlat(x: float, y: float) -> tuple[float, float]:
    longitude = SOURCE_LON[0] * x + SOURCE_LON[1]
    mercator_degrees = SOURCE_MERCATOR[0] * y + SOURCE_MERCATOR[1]
    latitude = math.degrees(
        2 * math.atan(math.exp(math.radians(mercator_degrees))) - math.pi / 2
    )
    return longitude, latitude


def rounded_point(point: tuple[float, float]) -> list[float]:
    return [round(point[0], 2), round(point[1], 2)]


def svg_number(value: float) -> str:
    return f"{round(value, 2):.2f}".rstrip("0").rstrip(".")


def point_in_ring(point, ring) -> bool:
    x, y = point
    inside = False
    previous_x, previous_y = ring[-1]
    for next_x, next_y in ring:
        if (
            (next_y > y) != (previous_y > y)
            and x
            < next_x
            + (previous_x - next_x) * (y - next_y) / (previous_y - next_y)
        ):
            inside = not inside
        previous_x, previous_y = next_x, next_y
    return inside


def point_in_polygon(point, rings) -> bool:
    return bool(rings) and point_in_ring(point, rings[0]) and not any(
        point_in_ring(point, ring) for ring in rings[1:]
    )


def find_province_code(position, boundaries) -> str | None:
    for feature in boundaries["features"]:
        geometry = feature["geometry"]
        polygons = (
            [geometry["coordinates"]]
            if geometry["type"] == "Polygon"
            else geometry["coordinates"]
        )
        for rings in polygons:
            if point_in_polygon(position, rings):
                return str(feature["properties"]["code"])
    return None


def nearby_province_code(position, boundaries) -> str | None:
    point_x, point_y = position
    nearest = (math.inf, None)
    for feature in boundaries["features"]:
        geometry = feature["geometry"]
        polygons = (
            [geometry["coordinates"]]
            if geometry["type"] == "Polygon"
            else geometry["coordinates"]
        )
        for rings in polygons:
            for ring in rings:
                for first, second in zip(ring, ring[1:]):
                    dx, dy = second[0] - first[0], second[1] - first[1]
                    ratio = (
                        0
                        if dx == dy == 0
                        else max(
                            0,
                            min(
                                1,
                                ((point_x - first[0]) * dx + (point_y - first[1]) * dy)
                                / (dx * dx + dy * dy),
                            ),
                        )
                    )
                    distance = math.hypot(
                        point_x - first[0] - ratio * dx,
                        point_y - first[1] - ratio * dy,
                    )
                    if distance < nearest[0]:
                        nearest = distance, str(feature["properties"]["code"])
    return nearest[1] if nearest[0] <= 0.001 else None


def province_from_name(source_name: str, province_names) -> str | None:
    marker = source_name.rfind("จ.")
    if marker < 0:
        return None
    suffix = source_name[marker + 2 :].strip()
    matches = [
        province_names[name]
        for name in province_names
        if suffix.startswith(name) or (len(suffix) >= 3 and name.startswith(suffix))
    ]
    return matches[0] if len(matches) == 1 else None


def province_from_district(source_name: str, district_lookup) -> str | None:
    provinces = set()
    for match in re.finditer(r"อ\.\s*([^อจ]+)", source_name):
        district = re.sub(r"^(?:อำเภอ|เขต)", "", match.group(1).strip())
        candidates = {district, district.removeprefix("เมือง")}
        candidates.update(f"เมือง{name}" for name in tuple(candidates) if name)
        provinces.update(
            code
            for name, codes in district_lookup.items()
            if any(name.startswith(candidate) for candidate in candidates if candidate)
            for code in codes
        )
    return next(iter(provinces)) if len(provinces) == 1 else None


def cleaned_station_name(source_name: str, max_name_length: int) -> str:
    value = source_name
    if len(value) == max_name_length and " " in value:
        value = value.rsplit(" ", 1)[0] + "…"
    value = value.split(" · ", 1)[-1]
    return re.sub(r"\s*(?:จ\..*|จ)$", "", value).strip()


def parameter_rows(rows):
    return [
        {
            "name": row.get("name"),
            "value": row.get("value"),
            "num": row.get("num"),
            "unit": row.get("unit"),
            "std": row.get("std"),
            "exceed": row.get("exceed", False),
            "nd": bool(
                row.get("bdl")
                or row.get("nd")
                or str(row.get("value", "")).lower() == "nd"
            ),
        }
        for row in rows
    ]


def six_significant(value):
    return float(f"{value:.6g}") if value is not None else None


def clean_value_string(value) -> str:
    raw = str(value)
    decimal = raw.partition(".")[2].partition("e")[0].partition("E")[0]
    if len(decimal.rstrip("0")) <= 12:
        return raw
    try:
        number = float(raw)
    except (TypeError, ValueError):
        return raw
    rounded = float(f"{number:.6g}")
    if abs(number - rounded) <= max(1e-12, abs(number) * 1e-12):
        return f"{rounded:g}"
    return raw


def clip_ring(ring, bounds=(78, -2, 122, 35)):
    min_x, min_y, max_x, max_y = bounds
    points = [tuple(point[:2]) for point in ring]
    if len(points) > 1 and points[0] == points[-1]:
        points.pop()

    def clip(points, inside, intersect):
        if not points:
            return []
        result = []
        previous = points[-1]
        previous_inside = inside(previous)
        for current in points:
            current_inside = inside(current)
            if current_inside != previous_inside:
                result.append(intersect(previous, current))
            if current_inside:
                result.append(current)
            previous, previous_inside = current, current_inside
        return result

    def vertical(boundary):
        def intersection(a, b):
            ratio = (boundary - a[0]) / (b[0] - a[0])
            return (boundary, a[1] + ratio * (b[1] - a[1]))

        return intersection

    def horizontal(boundary):
        def intersection(a, b):
            ratio = (boundary - a[1]) / (b[1] - a[1])
            return (a[0] + ratio * (b[0] - a[0]), boundary)

        return intersection

    points = clip(points, lambda p: p[0] >= min_x, vertical(min_x))
    points = clip(points, lambda p: p[0] <= max_x, vertical(max_x))
    points = clip(points, lambda p: p[1] >= min_y, horizontal(min_y))
    points = clip(points, lambda p: p[1] <= max_y, horizontal(max_y))
    return points if len(points) >= 3 else []


def perpendicular_distance(point, start, end) -> float:
    dx, dy = end[0] - start[0], end[1] - start[1]
    if dx == 0 and dy == 0:
        return math.hypot(point[0] - start[0], point[1] - start[1])
    ratio = max(
        0,
        min(
            1,
            ((point[0] - start[0]) * dx + (point[1] - start[1]) * dy)
            / (dx * dx + dy * dy),
        ),
    )
    return math.hypot(
        point[0] - (start[0] + ratio * dx),
        point[1] - (start[1] + ratio * dy),
    )


def simplify_line(points, tolerance: float):
    if len(points) <= 2:
        return points
    keep = {0, len(points) - 1}
    stack = [(0, len(points) - 1)]
    while stack:
        first, last = stack.pop()
        distance, index = 0.0, first
        for current in range(first + 1, last):
            candidate = perpendicular_distance(
                points[current], points[first], points[last]
            )
            if candidate > distance:
                distance, index = candidate, current
        if distance > tolerance:
            keep.add(index)
            stack.extend(((first, index), (index, last)))
    return [point for index, point in enumerate(points) if index in keep]


def simplify_ring(points, tolerance: float):
    if len(points) > 1 and points[0] == points[-1]:
        points = points[:-1]
    if len(points) <= 3:
        return points
    farthest = max(
        range(1, len(points)),
        key=lambda index: math.hypot(
            points[index][0] - points[0][0], points[index][1] - points[0][1]
        ),
    )
    first = simplify_line(points[: farthest + 1], tolerance)
    second = simplify_line(points[farthest:] + [points[0]], tolerance)
    result = first + second[1:-1]
    return result if len(result) >= 3 else points


def ring_path(points, close: bool = False) -> str:
    if not points:
        return ""
    path = "M" + svg_number(points[0][0]) + "," + svg_number(points[0][1])
    path += "".join(
        "L" + svg_number(x) + "," + svg_number(y) for x, y in points[1:]
    )
    return path + ("Z" if close else "")


def topo_decode_arcs(topology):
    scale = topology["transform"]["scale"]
    translate = topology["transform"]["translate"]
    decoded = []
    for arc in topology["arcs"]:
        x = y = 0
        points = []
        for dx, dy in arc:
            x += dx
            y += dy
            points.append(
                (x * scale[0] + translate[0], y * scale[1] + translate[1])
            )
        decoded.append(points)
    return decoded


def arc_points(reference: int, arcs):
    points = arcs[~reference] if reference < 0 else arcs[reference]
    return list(reversed(points)) if reference < 0 else points


def join_arc_refs(references, arcs):
    points = []
    for reference in references:
        segment = arc_points(reference, arcs)
        points.extend(segment if not points else segment[1:])
    return points


def polygon_arc_rings(geometry):
    if geometry["type"] == "Polygon":
        yield from geometry["arcs"]
    else:
        for polygon in geometry["arcs"]:
            yield from polygon


def geometry_polygons(geometry, arcs):
    polygons = (
        [geometry["arcs"]]
        if geometry["type"] == "Polygon"
        else geometry["arcs"]
    )
    for polygon in polygons:
        yield [join_arc_refs(ring, arcs) for ring in polygon]


def ring_area_centroid(ring):
    area_twice = cx = cy = 0.0
    for first, second in zip(ring, ring[1:] + ring[:1]):
        cross = first[0] * second[1] - second[0] * first[1]
        area_twice += cross
        cx += (first[0] + second[0]) * cross
        cy += (first[1] + second[1]) * cross
    if not area_twice:
        return 0.0, (0.0, 0.0)
    return abs(area_twice) / 2, (cx / (3 * area_twice), cy / (3 * area_twice))


def polygon_area_centroid(rings):
    area, weighted_x, weighted_y = 0.0, 0.0, 0.0
    for index, ring in enumerate(rings):
        ring_area, center = ring_area_centroid(ring)
        sign = 1 if index == 0 else -1
        area += sign * ring_area
        weighted_x += sign * ring_area * center[0]
        weighted_y += sign * ring_area * center[1]
    if area <= 0:
        return 0.0, (0.0, 0.0)
    return area, (weighted_x / area, weighted_y / area)


def horizontal_interior_midpoint(rings, bounds):
    min_x, min_y, max_x, max_y = bounds
    y = (min_y + max_y) / 2
    intersections = []
    for ring in rings:
        for first, second in zip(ring, ring[1:] + ring[:1]):
            x1, y1 = first
            x2, y2 = second
            if (y1 <= y < y2) or (y2 <= y < y1):
                intersections.append(x1 + (y - y1) * (x2 - x1) / (y2 - y1))
    intersections.sort()
    spans = []
    for first, second in zip(intersections, intersections[1:]):
        middle = (first + second) / 2
        if point_in_polygon((middle, y), rings):
            spans.append((second - first, middle))
    if spans:
        return max(spans)[1], y
    return (min_x + max_x) / 2, (min_y + max_y) / 2


def polygon_label_and_size(rings):
    outer = rings[0]
    if len(outer) > 1 and outer[0] == outer[-1]:
        outer = outer[:-1]
    min_x = min(point[0] for point in outer)
    max_x = max(point[0] for point in outer)
    min_y = min(point[1] for point in outer)
    max_y = max(point[1] for point in outer)
    bounds = min_x, min_y, max_x, max_y
    _, centroid = polygon_area_centroid(rings)
    if point_in_polygon(centroid, rings):
        label = centroid
    else:
        average = (
            sum(point[0] for point in outer) / len(outer),
            sum(point[1] for point in outer) / len(outer),
        )
        label = (
            average
            if point_in_polygon(average, rings)
            else horizontal_interior_midpoint(rings, bounds)
        )
    return rounded_point(label), rounded_point((max_x - min_x, max_y - min_y))


def svg_geometry_path(geometry, arcs, tolerance: float) -> str:
    segments = []
    for rings in geometry_polygons(geometry, arcs):
        for ring in rings:
            points = simplify_ring([project(*point) for point in ring], tolerance)
            if len(points) >= 3:
                segments.append(ring_path(points, close=True))
    return "".join(segments)


def build_river_stations(
    points, province_names, district_lookup, province_boundaries
):
    grouped = defaultdict(list)
    for point in points:
        if point.get("cat") in RIVER_BASINS:
            grouped[point["station"]].append(point)

    max_name_length = max(len(point.get("name", "")) for point in points)
    result, null_ids, name_examples = [], [], []
    for station_id in sorted(grouped):
        rows = grouped[station_id]
        representative = rows[0]
        longitude, latitude = representative["lon"], representative["lat"]
        x, y = project(longitude, latitude)
        province_code = find_province_code(
            (longitude, latitude), province_boundaries
        )
        if province_code is None:
            for row in rows:
                province_code = province_from_name(row.get("name", ""), province_names)
                if province_code is not None:
                    break
        if province_code is None:
            for row in rows:
                province_code = province_from_district(
                    row.get("name", ""), district_lookup
                )
                if province_code is not None:
                    break
        if province_code is None:
            province_code = nearby_province_code(
                (longitude, latitude), province_boundaries
            )
        if province_code is None:
            null_ids.append(station_id)

        names = [cleaned_station_name(row.get("name", ""), max_name_length) for row in rows]
        longest_name = max(names, key=len) if names else ""
        before = max((row.get("name", "") for row in rows), key=len)
        if before.split(" · ", 1)[-1] != longest_name and len(name_examples) < 5:
            name_examples.append((before, longest_name))

        def samples(prefix):
            selected = [row for row in rows if row["cat"].startswith(prefix)]
            return [
                {
                    "round": row.get("round"),
                    "date": row.get("rdate"),
                    "label": row.get("rlabel"),
                    "params": parameter_rows(row.get("params", [])),
                }
                for row in sorted(
                    selected,
                    key=lambda row: (
                        row.get("rdate") or "",
                        row.get("round") or 0,
                    ),
                )
            ]

        result.append(
            {
                "id": station_id,
                "name": longest_name,
                "river": representative.get("river"),
                "basin": RIVER_BASINS[representative["cat"]],
                "provinceCode": province_code,
                "x": round(x, 2),
                "y": round(y, 2),
                "lat": latitude,
                "lon": longitude,
                "water": samples("water_"),
                "sediment": samples("sediment_"),
            }
        )
    return result, null_ids, name_examples


def build_mines(points):
    result = []
    for row in points:
        if row.get("cat") != "mine":
            continue
        longitude, latitude = row["lon"], row["lat"]
        x, y = project(longitude, latitude)
        details = row.get("det", {})
        result.append(
            {
                "x": round(x, 2),
                "y": round(y, 2),
                "lat": latitude,
                "lon": longitude,
                "method": {
                    "In-situ Leaching": "in-situ",
                    "Heap Leach": "heap",
                    "Alluvial Mining": "alluvial",
                }.get(details.get("Method"), "unknown"),
                "metal": details.get("Metal"),
                "year": details.get("Year"),
                "country": details.get("Country"),
                "state": details.get("State/Province"),
                "basin": details.get("Basin"),
                "subBasin": details.get("Sub-Basin"),
            }
        )
    return result


def build_context(countries_path, geo):
    source = read_json(countries_path)
    countries = []
    for feature in source["features"]:
        properties = feature.get("properties", {})
        english_name = properties.get("NAME", "")
        if english_name == "Thailand" or properties.get("ADMIN") == "Thailand":
            continue
        geometry = feature.get("geometry")
        if not geometry:
            continue
        polygons = (
            [geometry["coordinates"]]
            if geometry["type"] == "Polygon"
            else geometry["coordinates"]
        )
        paths = []
        labels = []
        for polygon in polygons:
            projected_rings = []
            for ring in polygon:
                clipped = clip_ring(ring)
                if len(clipped) < 3:
                    continue
                projected = simplify_ring([project(*point) for point in clipped], 0.15)
                if len(projected) >= 3:
                    paths.append(ring_path(projected, close=True))
                    projected_rings.append(projected)
            if projected_rings:
                labels.append(
                    (
                        ring_area_centroid(projected_rings[0])[0],
                        polygon_label_and_size(projected_rings)[0],
                    )
                )
        if paths:
            countries.append(
                {
                    "name": COUNTRY_NAMES.get(english_name, english_name),
                    "path": "".join(paths),
                    "label": max(labels, key=lambda item: item[0])[1],
                }
            )

    rivers = []
    for river_id, river in geo["rivers"].items():
        points = [
            project(*source_to_lonlat(x, y)) for x, y in river.get("pts", [])
        ]
        if len(points) >= 2:
            rivers.append(
                {
                    "id": river_id,
                    "name": river["th"],
                    "path": ring_path(points),
                }
            )
    return {"countries": countries, "rivers": rivers}


def build_people(source, province_codes):
    result = {}
    for name in source["order"]:
        row = source["prov"][name]
        code = province_codes.get(name)
        if code is None:
            raise ValueError(f"Unknown province in arsp.json: {name}")
        result[code] = {
            "tested": row["u"],
            "totalExceed": row["e"],
            "inorganicExceed": row["i"],
            "max": row["mx"],
            "basin": row["b"],
            "date": row["d"],
            "note": row.get("note"),
            "values": row["vals"],
        }
    assert sum(row["totalExceed"] for row in result.values()) == 94
    return result


def build_produce(source, province_codes):
    result = []
    for row in source:
        code = province_codes.get(row["prov"])
        if code is None:
            raise ValueError(f"Unknown produce province: {row['prov']}")
        result.append(
            {
                "provinceCode": code,
                "district": row.get("dist"),
                "sample": row.get("samp"),
                "date": row.get("date"),
                "values": {
                    name: clean_value_string(row.get("val", {}).get(name, ""))
                    for name in ("As", "Cd", "Pb", "Hg")
                },
                "thStd": {
                    name: six_significant(value)
                    for name, value in row.get("phStd", {}).items()
                },
                "euStd": {
                    name: six_significant(value)
                    for name, value in row.get("euStd", {}).items()
                },
                "thExceed": row.get("phBad"),
                "euExceed": row.get("euBad"),
                "thFail": row.get("phFail"),
                "euFail": row.get("euFail"),
            }
        )
    return result


def build_soil_rice(source, province_boundaries):
    result = []
    for row in source:
        longitude, latitude = source_to_lonlat(row["x"], row["y"])
        x, y = project(longitude, latitude)
        result.append(
            {
                "id": row["station"],
                "river": row.get("river"),
                "crop": row.get("crop"),
                "x": round(x, 2),
                "y": round(y, 2),
                "lat": latitude,
                "lon": longitude,
                "provinceCode": find_province_code(
                    (longitude, latitude), province_boundaries
                ),
                "soil": parameter_rows(row.get("soil", [])),
                "rice": parameter_rows(row.get("rice", [])),
                "soilExceed": row.get("soilEx"),
                "riceExceed": row.get("riceEx"),
            }
        )
    return result


def build_mineral_trade(source):
    nodes = []
    for node_id, node in source["nodes"].items():
        longitude, latitude = source_to_lonlat(node["x"], node["y"])
        x, y = project(longitude, latitude)
        nodes.append(
            {
                "id": node_id,
                "name": node["disp"],
                "type": node["type"],
                "x": round(x, 2),
                "y": round(y, 2),
                "lat": latitude,
                "lon": longitude,
            }
        )
    node_ids = {node["id"] for node in nodes}
    records = []
    for row in source["recs"]:
        direction = {"นำเข้า": "import", "ส่งออก": "export"}.get(row["d"])
        if direction is None:
            raise ValueError(f"Unknown mineral-trade direction: {row['d']}")
        records.append(
            {
                "node": row["k"],
                "mineral": row["m"],
                "form": row["s"],
                "year": row["y"],
                "direction": direction,
                "country": row["c"],
                "value": row["v"],
                "weight": row["w"],
            }
        )
    assert all(row["node"] in node_ids for row in records)
    return {"nodes": nodes, "records": records}


def build_districts(topology, province_lookup):
    arcs = topo_decode_arcs(topology)
    geometries = topology["objects"]["districts"]["geometries"]
    arc_users = defaultdict(lambda: defaultdict(set))
    for geometry in geometries:
        props = geometry["properties"]
        province_code = str(props["province_code"])
        district_code = str(props["code"])
        for ring in polygon_arc_rings(geometry):
            for reference in set(ring):
                arc_id = ~reference if reference < 0 else reference
                arc_users[arc_id][province_code].add(district_code)

    internal_by_province = defaultdict(list)
    for arc_id, province_users in arc_users.items():
        districts = [
            (province, district)
            for province, codes in province_users.items()
            for district in codes
        ]
        if len(districts) == 2 and districts[0][0] == districts[1][0]:
            internal_by_province[districts[0][0]].append(arc_id)

    borders = []
    for province_code in sorted(internal_by_province):
        paths = []
        for arc_id in sorted(internal_by_province[province_code]):
            points = [project(*point) for point in arcs[arc_id]]
            simplified = simplify_line(points, 0.03)
            if len(simplified) >= 2:
                paths.append(ring_path(simplified))
        if paths:
            borders.append(
                {"provinceCode": province_code, "path": "".join(paths)}
            )

    districts = []
    for geometry in geometries:
        props = geometry["properties"]
        projected_polygons = [
            [[project(*point) for point in ring] for ring in rings]
            for rings in geometry_polygons(geometry, arcs)
        ]
        candidates = [
            (polygon_area_centroid(rings)[0], rings)
            for rings in projected_polygons
            if rings and rings[0]
        ]
        if not candidates:
            continue
        _, largest = max(candidates, key=lambda candidate: candidate[0])
        label, size = polygon_label_and_size(largest)
        province_code = str(props["province_code"])
        districts.append(
            {
                "code": str(props["code"]),
                "provinceCode": province_code,
                "name": props["name_th"],
                "label": label,
                "size": size,
            }
        )
    borders.sort(key=lambda row: row["provinceCode"])
    districts.sort(key=lambda row: row["code"])
    missing = sorted(
        (code, province["name"])
        for code, province in province_lookup.items()
        if code not in internal_by_province
    )
    return {"borders": borders, "districts": districts}, missing


def build_arsenic_stations(measurements, registry):
    province_by_station = {}
    for row in measurements:
        province_by_station.setdefault(row["stationKey"], row["provinceCode"])
    locations = {}
    for row in registry:
        if row.get("latitude") and row.get("longitude"):
            locations[row["station_key"]] = (
                float(row["longitude"]),
                float(row["latitude"]),
            )

    result = []
    for station_key in sorted(province_by_station):
        position = locations.get(station_key)
        if position is None:
            continue
        longitude, latitude = position
        x, y = project(longitude, latitude)
        result.append(
            {
                "stationKey": station_key,
                "provinceCode": province_by_station[station_key],
                "x": round(x, 2),
                "y": round(y, 2),
            }
        )
    return result, len(province_by_station)


def main() -> None:
    provinces = read_json(PROVINCES)
    province_codes = {row["name"]: row["code"] for row in provinces}
    province_lookup = {row["code"]: row for row in provinces}
    province_boundaries = read_json(PROVINCE_BOUNDARIES)
    people_files = {
        name: PEOPLE / name
        for name in (
            "monitor.json",
            "geo.json",
            "arsp.json",
            "agri.json",
            "agrisoil.json",
            "mineral.json",
        )
    }
    monitor = read_json(people_files["monitor.json"])["points"]
    geo = read_json(people_files["geo.json"])
    topology = read_json(download_if_missing("boundaries.topojson", BOUNDARIES_URL))
    district_lookup = defaultdict(set)
    for geometry in topology["objects"]["districts"]["geometries"]:
        properties = geometry["properties"]
        name = properties["name_th"].removeprefix("อำเภอ")
        district_lookup[name].add(str(properties["province_code"]))
        district_lookup[name.removeprefix("เมือง")].add(
            str(properties["province_code"])
        )
        district_lookup[f"เมือง{name}"].add(str(properties["province_code"]))

    river_stations, null_station_ids, station_name_examples = build_river_stations(
        monitor, province_codes, district_lookup, province_boundaries
    )
    assert not null_station_ids, f"River stations without province: {null_station_ids}"
    mines = build_mines(monitor)
    context = build_context(download_if_missing("ne_10m_admin_0_countries.geojson", COUNTRIES_URL), geo)
    people = build_people(read_json(people_files["arsp.json"]), province_codes)
    produce = build_produce(read_json(people_files["agri.json"]), province_codes)
    soil_rice = build_soil_rice(
        read_json(people_files["agrisoil.json"]), province_boundaries
    )
    mineral_trade = build_mineral_trade(read_json(people_files["mineral.json"]))
    districts, provinces_without_borders = build_districts(topology, province_lookup)

    with STATION_REGISTRY.open(encoding="utf-8-sig", newline="") as handle:
        registry = list(csv.DictReader(handle))
    arsenic_stations, arsenic_key_count = build_arsenic_stations(
        read_json(ARSENIC), registry
    )
    assert arsenic_key_count == 204
    assert len(arsenic_stations) == 134

    outputs = {
        "river-stations.json": river_stations,
        "mines.json": mines,
        "context.json": context,
        "people.json": people,
        "produce.json": produce,
        "soil-rice.json": soil_rice,
        "mineral-trade.json": mineral_trade,
        "districts.json": districts,
        "arsenic-stations.json": arsenic_stations,
    }
    for name, data in outputs.items():
        write_json(name, data)

    xs = [row["x"] for row in mines]
    ys = [row["y"] for row in mines]
    bbox = [round(min(xs), 2), round(min(ys), 2), round(max(xs), 2), round(max(ys), 2)]
    print("Counts:")
    for name, data in outputs.items():
        if name == "context.json":
            count = f'{len(data["countries"])} countries, {len(data["rivers"])} rivers'
        elif name == "people.json":
            count = len(data)
        elif name == "districts.json":
            count = f'{len(data["districts"])} districts, {len(data["borders"])} provinces with borders'
        elif name == "mineral-trade.json":
            count = f'{len(data["nodes"])} nodes, {len(data["records"])} records'
        else:
            count = len(data)
        print(f"  {name}: {count}")
    print("Mine bbox (minX, minY, maxX, maxY):", bbox)
    print("River stations with null provinceCode:", null_station_ids)
    print("Station name cleanup (before → after):")
    for before, after in station_name_examples:
        print(f"  {before} → {after}")
    print(
        "Provinces without district borders:",
        [f"{code} {name}" for code, name in provinces_without_borders],
    )
    print("File sizes:")
    for name in outputs:
        print(f"  {name}: {(OUTPUT / name).stat().st_size} bytes")


if __name__ == "__main__":
    main()
