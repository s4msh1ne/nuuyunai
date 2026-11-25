from collections import Counter, defaultdict
from calendar import monthrange
from decimal import Decimal, InvalidOperation
from pathlib import Path
from statistics import mean
from typing import Literal
import csv
import json
import os
import re
import secrets
import unicodedata

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field, model_validator

DATA = Path(os.environ.get("ARSENIC_DATA_DIR", Path(__file__).parent / "data"))
REFERENCE = Decimal("10")
REFERENCE_URL = "https://www.who.int/news-room/fact-sheets/detail/arsenic"
MATRICES = {"surface_water": "น้ำผิวดิน", "tap_water": "น้ำประปา"}
STATUS = {
    "measured": "ตรวจวัดได้เป็นตัวเลข",
    "left_censored": "ค่าจริงต่ำกว่าขอบเขตที่รายงาน",
    "right_censored": "ค่าจริงสูงกว่าขอบเขตที่รายงาน",
    "not_detected_limit_unknown": "ตรวจไม่พบและไม่ทราบขีดตรวจวัด",
    "not_reported": "ไม่มีการรายงานผล",
    "unit_unresolved": "ยืนยันหน่วยไม่ได้",
}
SCREEN = {
    "below_guideline": "ต่ำกว่าค่าอ้างอิง",
    "at_guideline": "เท่าค่าอ้างอิง",
    "above_guideline": "สูงกว่าค่าอ้างอิง",
    "at_or_below_guideline": "อยู่ที่หรือต่ำกว่าค่าอ้างอิงตามข้อมูลต้นทาง",
    "insufficient_data": "ข้อมูลไม่พอเปรียบเทียบ",
}
GLYPHS = {"left_censored": "<", "right_censored": ">"}


def load_csv(name):
    with (DATA / name).open(encoding="utf-8-sig", newline="") as file:
        return list(csv.DictReader(file))


ROWS = load_csv("arsenic_dataset.csv")
STATIONS = {r["station_key"]: r for r in load_csv("station_registry.csv")}
SOURCES = {r["source_id"]: r for r in load_csv("source_inventory.csv")}
PLACE_NAMES_PATH = DATA / "arsenic_place_names.json"
PLACE_NAMES = json.loads(PLACE_NAMES_PATH.read_text(encoding="utf-8")) if PLACE_NAMES_PATH.is_file() else {}


def authorize(authorization: str = Header(default="")):
    token = os.environ.get("ARSENIC_API_TOKEN", "")
    if token and not secrets.compare_digest(authorization.encode(), ("Bearer " + token).encode()):
        raise HTTPException(401, "Invalid API token")


app = FastAPI(dependencies=[Depends(authorize)])


class Place(BaseModel, extra="forbid"):
    province: str = Field(default="", max_length=100)
    district: str = Field(default="", max_length=100)
    subdistrict: str = Field(default="", max_length=100)
    waterbody: str = Field(default="", max_length=120)
    station: str = Field(default="", max_length=100)


class Query(BaseModel, extra="forbid"):
    intent: Literal["lookup", "maximum", "exceedances", "summary", "trend", "compare"]
    places: list[Place] = Field(default_factory=list, max_length=5)
    matrix: Literal["surface_water", "tap_water"] = "surface_water"
    year_from: int | None = Field(default=None, ge=1900, le=2200)
    year_to: int | None = Field(default=None, ge=1900, le=2200)
    month: int | None = Field(default=None, ge=1, le=12)
    limit: int = Field(default=5, ge=1, le=50)
    offset: int = Field(default=0, ge=0, le=10000)

    @model_validator(mode="after")
    def validate_query(self):
        if self.year_from and self.year_to and self.year_from > self.year_to:
            raise ValueError("year_from must be at or before year_to")
        if self.intent == "compare" and len(self.places) < 2:
            raise ValueError("compare requires at least two places")
        return self


class PredictionRequest(BaseModel, extra="forbid"):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    sample_year: int = Field(ge=1900, le=2200)
    sample_month: int = Field(ge=1, le=12)
    sample_matrix: Literal["surface_water", "tap_water"]
    province: str | None = Field(default=None, max_length=100)


def normalize(value):
    name = unicodedata.normalize("NFC", value or "").replace("ํา", "ำ")
    return "".join(name.casefold().split())


def station_key(row):
    return row["station_key"]


def place_name(row):
    if row["sample_matrix"] != "surface_water":
        return {}
    key = station_key(row)
    source_key = f'{row["source_id"]}:{key}'
    return PLACE_NAMES.get("stationsBySource", {}).get(source_key) or PLACE_NAMES.get("stations", {}).get(key, {})


def station_value(row, field):
    names = place_name(row)
    if field in names:
        return names[field]
    station = STATIONS.get(station_key(row), {})
    value = row.get(field) or station.get(field) or ""
    if field == "district":
        province = names.get("province") or row.get("province") or station.get("province")
        value = PLACE_NAMES.get("districtsByProvince", {}).get(province, {}).get(value.strip(), value)
    return value


def waterbody(row):
    if row["sample_matrix"] == "surface_water":
        name = place_name(row).get("water")
        if name:
            return name
        agency_names = PLACE_NAMES.get("watersByStationPrefix", {}).get(row["agency"], {})
        prefix = re.match(r"^[A-Z]+", row["station_code"])
        if prefix and (name := agency_names.get(prefix[0])):
            return name
    return row.get("waterbody_raw") or ""


def matches(row, place):
    for field, prefix in (("province", "จังหวัด"), ("district", "อำเภอ"), ("subdistrict", "ตำบล")):
        value = normalize(getattr(place, field)).removeprefix(prefix)
        if value and normalize(station_value(row, field)) != value:
            return False
    body = normalize(place.waterbody)
    if body:
        name = normalize(waterbody(row))
        aliases = {name}
        if name.startswith("แม่น้ำ"):
            aliases.add(name.removeprefix("แม่น้ำ"))
        if body not in aliases and body.removeprefix("แม่น้ำ") not in aliases:
            return False
    station = normalize(place.station)
    if station:
        names = {normalize(row["station_code"]), normalize(station_key(row)), normalize(place_name(row).get("site"))}
        if station not in names and not any(
            station in normalize(value) for value in (row["location_raw"], station_value(row, "location_raw"))
        ):
            return False
    return True


def number(value):
    try:
        result = Decimal(value)
    except (InvalidOperation, TypeError):
        return None
    return result if result.is_finite() and result >= 0 else None


def exact(row):
    return number(row["arsenic_ug_l"]) if row["result_status"] == "measured" else None


def coordinate(row):
    lat = number(row["latitude"])
    lon = number(row["longitude"])
    if lat is None or lon is None or lat > 90 or lon > 180:
        return None
    crs = row["coordinate_crs"]
    verified = normalize(crs) in {"wgs84", "epsg:4326"}
    return {"latitude": float(lat), "longitude": float(lon), "crs": crs or None, "map_ready": verified}


def evidence(row):
    value = exact(row)
    status = row["result_status"]
    limit = number(row["censor_limit_ug_l"]) if status in GLYPHS else None
    return {
        "record_id": row["record_id"], "source_id": row["source_id"],
        "document": SOURCES.get(row["source_id"], {}).get("filename") or row["source_file"],
        "page": row["source_page"] or None,
        "waterbody": waterbody(row) or None, "province": station_value(row, "province") or None,
        "district": station_value(row, "district") or None, "subdistrict": station_value(row, "subdistrict") or None,
        "station": row["station_code"] or station_key(row) or None, "site": place_name(row).get("site"), "coordinate": coordinate(row),
        "sample_matrix": row["sample_matrix"], "sampling_period": row["sampling_period"] or None,
        "date_precision": row["date_precision"], "sampling_date_raw": row["sampling_date_raw"] or None,
        "raw": row["arsenic_raw"] or None, "original_unit": row["original_unit"] or None,
        "unit": "µg/L", "value": value, "censor_limit": limit,
        "result_status": status, "screening_class": row["arsenic_screening_class"] or "insufficient_data",
        "reference": REFERENCE, "exceedance_ratio": value / REFERENCE if value is not None else None,
        "quality_flags": row["quality_flags"] or None,
    }


def measured_summary(rows):
    values = [value for row in rows if (value := exact(row)) is not None]
    stations = {station_key(row) for row in rows if row["arsenic_screening_class"] == "above_guideline" and station_key(row)}
    return {
        "records": len(rows), "by_status": dict(Counter(row["result_status"] for row in rows)),
        "by_screening": dict(Counter(row["arsenic_screening_class"] or "insufficient_data" for row in rows)),
        "stations_above_reference": len(stations), "exact_n": len(values), "unit": "µg/L",
        "minimum": min(values) if values else None, "maximum": max(values) if values else None,
        "mean": round(mean(values), 3) if values else None,
        "years": sorted({int(row["sample_year"]) for row in rows if row["sample_year"].isdigit()}),
    }


def label(place):
    parts = [getattr(place, key) for key in ("province", "district", "subdistrict", "waterbody", "station")]
    return " / ".join(part for part in parts if part) or "ทุกพื้นที่ที่มีข้อมูล"


def date_key(row):
    period_end = row["sampling_period"].rsplit("/", maxsplit=1)[-1]
    if len(period_end) == 7:
        year, month = map(int, period_end.split("-"))
        period_end += f"-{monthrange(year, month)[1]:02d}"
    return (period_end, row["record_id"])


def select_rows(intent, rows):
    if intent == "maximum":
        values = [(value, row) for row in rows if (value := exact(row)) is not None]
        if not values:
            return []
        maximum = max(value for value, _ in values)
        return [row for value, row in values if value == maximum]
    if intent == "exceedances":
        return [row for row in rows if row["arsenic_screening_class"] == "above_guideline"]
    return rows


def group_data(query, rows, place):
    matched = [row for row in rows if matches(row, place)]
    chosen = sorted(select_rows(query.intent, matched), key=date_key, reverse=True)
    monthly = defaultdict(list)
    if query.intent == "trend":
        for row in matched:
            if row["sample_year"] and row["sample_month"]:
                monthly[(int(row["sample_year"]), int(row["sample_month"]))].append(row)
    return {
        "location": label(place), "summary": measured_summary(matched),
        "by_month": [
            {"year": year, "month": month, **measured_summary(items)}
            for (year, month), items in sorted(monthly.items())
        ],
        "total_selected": len(chosen),
        "next_offset": query.offset + query.limit if query.offset + query.limit < len(chosen) else None,
        "records": [evidence(row) for row in chosen[query.offset:query.offset + query.limit]],
    }


def format_measurement(row):
    if row["value"] is not None:
        return f'{row["value"]:f} µg/L'
    if row["censor_limit"] is not None:
        return f'{GLYPHS[row["result_status"]]}{row["censor_limit"]:f} µg/L'
    if row["raw"] and row["result_status"] == "unit_unresolved":
        return f'{row["raw"]} (หน่วยยังยืนยันไม่ได้)'
    return "—"


def render(query, group):
    summary = group["summary"]
    records = group["records"]
    heading = f'### {group["location"]} · {MATRICES[query.matrix]}'
    if query.year_from and query.year_from == query.year_to:
        heading += f' · พ.ศ. {query.year_from + 543}'
    lines = [
        heading,
        "",
        "#### ผลตรวจสารหนู",
        f'ข้อมูลตรงเงื่อนไข {summary["records"]} รายการ · มีค่าตัวเลข {summary["exact_n"]} รายการ',
    ]
    if summary["exact_n"]:
        lines.extend(["", f'**ค่าสูงสุด {summary["maximum"]:f} µg/L** · ค่าเฉลี่ย {summary["mean"]:f} µg/L · ค่าต่ำสุด {summary["minimum"]:f} µg/L (คำนวณเฉพาะค่าที่ตรวจวัดได้เป็นตัวเลข)'])
    if summary["by_status"]:
        lines.extend(["", " · ".join(f'{STATUS.get(k, k)} {v}' for k, v in sorted(summary["by_status"].items()))])
    if query.intent == "maximum" and not group["total_selected"]:
        lines.append("ไม่มีค่าตรวจวัดเป็นตัวเลขสำหรับจัดอันดับค่าสูงสุด")
    if query.intent == "exceedances" and not group["total_selected"]:
        lines.append("ไม่พบรายการที่ยืนยันว่าเกินค่าอ้างอิงในผลที่ตรงเงื่อนไข")
    for row in records:
        lines.append(f'- {row["record_id"]} · {format_measurement(row)} · {STATUS.get(row["result_status"], row["result_status"])}')
    if group["by_month"]:
        lines.append("ค่าเฉลี่ยรายเดือนจากค่าตัวเลขที่รายงาน (µg/L) เปรียบเทียบโดยคำนึงถึงจำนวนและชุดสถานีที่อาจต่างกัน")
        for month in group["by_month"]:
            average = f'{month["mean"]:f}' if month["mean"] is not None else "ข้อมูลไม่พอ"
            lines.append(f'- {month["year"]}-{month["month"]:02d} · {average} · ค่าตัวเลข {month["exact_n"]} จาก {month["records"]} รายการ')
    elif query.intent == "trend":
        lines.append("ไม่มีช่วงเก็บตัวอย่างระดับเดือนสำหรับเทียบรายเดือน")
    lines.extend(["", "#### พื้นที่และช่วงเก็บตัวอย่าง",
        f'ปี ค.ศ. ที่มีข้อมูล {", ".join(map(str, summary["years"])) or "ไม่ทราบ"} · ผลตรวจย้อนหลังตามช่วงที่ระบุในรายงาน'])
    for row in records:
        position = " / ".join(row[k] for k in ("waterbody", "province", "district", "subdistrict", "station", "site") if row[k]) or "ไม่ระบุจุด"
        coord = row["coordinate"]
        location = "ไม่มีพิกัด"
        if coord:
            location = f'{coord["latitude"]}, {coord["longitude"]}'
            if not coord["map_ready"]:
                location += " (ยังยืนยัน CRS/datum ไม่ได้ งดปักหมุด)"
        lines.append(f'- {row["record_id"]} · {position} · {row["sampling_period"] or row["sampling_date_raw"] or "ไม่ระบุช่วงเก็บตัวอย่าง"} · {location}')
    lines.extend(["", "#### ผลคัดกรอง",
        f'ค่าอ้างอิงชั่วคราวของ WHO สำหรับน้ำดื่ม {REFERENCE:f} µg/L · พบสถานีที่มีผลสูงกว่าค่าอ้างอิง {summary["stations_above_reference"]} สถานี (นับเฉพาะสถานีที่ระบุรหัสได้)'])
    for row in records:
        ratio = f' · {row["exceedance_ratio"]:f} เท่าของค่าอ้างอิง' if row["exceedance_ratio"] is not None else ""
        lines.append(f'- {row["record_id"]} · {SCREEN.get(row["screening_class"], row["screening_class"])}{ratio}')
    lines.append("ผลคัดกรองครอบคลุมเฉพาะตัวอย่างและช่วงเวลาที่รายงาน ความเหมาะสมสำหรับการบริโภคต้องอาศัยผลตรวจน้ำที่จุดใช้งานและข้อมูลคุณภาพน้ำด้านอื่น")
    if not summary["records"]:
        lines.append("ไม่พบผลตรวจในชุดข้อมูลตามเงื่อนไขที่ระบุ")
    lines.extend(["", "#### แนวทางเฝ้าระวัง",
        "หากต้องประเมินแหล่งน้ำที่ใช้บริโภค ให้ประสานผู้ดูแลแหล่งน้ำหรือหน่วยงานสาธารณสุขเพื่อตรวจตัวอย่างที่จุดใช้งานและติดตามประกาศพื้นที่",
        "", "#### แหล่งข้อมูล"])
    for row in records:
        lines.append(f'- {row["record_id"]} / {row["source_id"]} / {row["document"]} / หน้า {row["page"] or "ไม่ระบุ"}')
    if not records:
        lines.append("- ไม่มีรายการผลตรวจให้แสดงในหน้าผลลัพธ์นี้")
    if group["next_offset"] is not None:
        lines.append(f'- แสดง {len(records)} จาก {group["total_selected"]} รายการในผลลัพธ์นี้')
    lines.append(f'- [ค่าอ้างอิง WHO]({REFERENCE_URL})')
    return "\n".join(lines)


@app.get("/health")
def health():
    return {"status": "ok", "water_records": len(ROWS), "prediction_status": "unavailable"}


@app.post("/query")
def search(query: Query):
    rows = [
        row for row in ROWS
        if row["sample_matrix"] == query.matrix
        and (query.year_from is None or (row["sample_year"].isdigit() and int(row["sample_year"]) >= query.year_from))
        and (query.year_to is None or (row["sample_year"].isdigit() and int(row["sample_year"]) <= query.year_to))
        and (query.month is None or row["sample_month"] == str(query.month))
    ]
    groups = [group_data(query, rows, place) for place in (query.places or [Place()])]
    return {
        "result_type": "historical_measurements", "query": query,
        "groups": groups, "reference_url": REFERENCE_URL,
        "answer_th": "\n\n".join(render(query, group) for group in groups),
    }


@app.post("/predict")
def predict(_request: PredictionRequest):
    return {
        "result_type": "prediction", "status": "unavailable", "probability_exceedance": None,
        "answer_th": "ยังไม่มีโมเดลที่ผ่านการตรวจสอบสำหรับพื้นที่และประเภทน้ำนี้ ใช้ผลตรวจย้อนหลังได้จากเมนูค้นหาผลตรวจ",
    }
