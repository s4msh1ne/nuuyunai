"""Build the map's measurement JSON from the supplied arsenic dataset.

The map is province based, so each observation carries a province code and a
Thai display period.  Values are normalised to micrograms per litre to match
the dataset and the WHO 10 ug/L screening guideline.

Run from the repository root:

    python scripts/build-arsenic-map-data.py
"""

from __future__ import annotations

import csv
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATASET = ROOT / "arsenic_dataset" / "arsenic_dataset.csv"
PROVINCES = ROOT / "lib" / "thailand-provinces.json"
OUTPUT = ROOT / "lib" / "thailand-arsenic-measurements.json"

THAI_MONTHS = (
    "ม.ค.",
    "ก.พ.",
    "มี.ค.",
    "เม.ย.",
    "พ.ค.",
    "มิ.ย.",
    "ก.ค.",
    "ส.ค.",
    "ก.ย.",
    "ต.ค.",
    "พ.ย.",
    "ธ.ค.",
)

QUALIFIERS = {"<=": "≤", ">=": "≥"}


def clean_thai(value: str | None) -> str:
    """Remove PDF font artifacts and repair common Thai OCR sequences."""

    text_value = "".join(
        char
        for char in (value or "")
        if not (0xF700 <= ord(char) <= 0xF8FF) and char != "\x00"
    )
    # OCR often splits a tone mark from its consonant, e.g. "น ้ํา".
    text_value = re.sub(
        r"(?<=[\u0E00-\u0E2E])\s+(?=[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E])",
        "",
        text_value,
    )
    text_value = text_value.replace("ํา", "ำ")
    text_value = " ".join(text_value.split()).strip()
    return THAI_FIXES.get(text_value, text_value)


def text(value: str | None) -> str:
    return clean_thai(value)


def number(value: str | None) -> float | None:
    value = (value or "").strip()
    if not value:
        return None
    try:
        return float(value)
    except ValueError:
        return None


def integer(value: str | None) -> int | None:
    value = (value or "").strip()
    if not value:
        return None
    try:
        return int(float(value))
    except ValueError:
        return None


def display_number(value: float) -> str:
    return f"{value:g}"


def display_result(row: dict[str, str]) -> str:
    status = row["result_status"]
    value = number(row.get("arsenic_ug_l"))
    censor = number(row.get("censor_limit_ug_l"))
    qualifier = QUALIFIERS.get(row.get("qualifier", ""), row.get("qualifier", ""))

    if status == "measured" and value is not None:
        return f"{display_number(value)} µg/L"
    if status in {"left_censored", "right_censored"} and censor is not None:
        default_qualifier = ">" if status == "right_censored" else "<"
        return (
            f"{qualifier or default_qualifier}{display_number(censor)} µg/L"
        )
    if status == "not_detected_limit_unknown":
        return "ตรวจไม่พบ (ไม่ทราบขีดจำกัด)"
    if status == "not_reported":
        return "ไม่มีผลรายงาน"
    if status == "unit_unresolved":
        return "หน่วยไม่ชัดเจน"

    raw = text(row.get("arsenic_raw"))
    unit = text(row.get("original_unit"))
    return f"{raw} {unit}".strip() or "ไม่มีผลรายงาน"


WATERBODY_KEYWORDS = (
    "แม่น้ำ",
    "คลอง",
    "ลำน้ำ",
    "ลำ",
    "ห้วย",
    "หนอง",
    "บึง",
    "ทะเล",
    "เขื่อน",
    "อ่าง",
    "ฝาย",
    "กว๊าน",
)

# The source PDFs sometimes swap "า" for "ำ". These are the affected names
# that pass the other checks.
THAI_FIXES = {
    "ชัยบำดำล": "ชัยบาดาล",
    "บ้ำนหมี่": "บ้านหมี่",
    "พัฒนำนิคม": "พัฒนานิคม",
    "เขื่อนป่ำสักชลสิทธิ์": "เขื่อนป่าสักชลสิทธิ์",
    "แม่น้ำนครนำยก": "แม่น้ำนครนายก",
    "แม่น้ำน้ำอูน": "แม่น้ำอูน",
    "แม่น้ำบำงขำม": "แม่น้ำบางขาม",
    "แม่น้ำปรำจีนบุรี": "แม่น้ำปราจีนบุรี",
    "แม่น้ำป่ำสกั": "แม่น้ำป่าสัก",
    "แม่น้ำป่ำสัก": "แม่น้ำป่าสัก",
    "ทะเลนอย": "ทะเลน้อย",
    "ทาใหม": "ท่าใหม่",
    "ท่ำหลวง": "ท่าหลวง",
    "ทุงเบญจา": "ทุ่งเบญจา",
    "ปาพะยอม": "ป่าพะยอม",
    "ชางขาม": "ช้างขาม",
    "ฝังตะวันออก": "ฝั่งตะวันออก",
}


def clean_waterbody(raw: str, district: str, subdistrict: str) -> str:
    """Pick a short waterbody name and fall back to the district.

    ``waterbody_raw`` is OCR output for some sources and can contain whole
    paragraphs, NUL characters, station codes, or broken Thai combining marks.
    Only values that still look like a waterbody name are kept.
    """

    fallback = district or subdistrict or "ไม่ระบุแหล่งน้ำ"
    if not raw or any(char in raw for char in ("\x00", "\n", "\r")):
        return fallback

    name = clean_thai(raw).strip(" *")
    name = THAI_FIXES.get(name, name)
    if (
        not name
        or len(name) > 40
        or " " in name
        or any(not ("\u0E00" <= char <= "\u0E7F") for char in name)
        or not any(keyword in name for keyword in WATERBODY_KEYWORDS)
    ):
        return fallback
    return name


def thai_month(row: dict[str, str]) -> str:
    month = integer(row.get("sample_month"))
    if month is not None and 1 <= month <= 12:
        return THAI_MONTHS[month - 1]

    date = row.get("sampling_period", "")
    if len(date) >= 7 and date[4] == "-":
        month = integer(date[5:7])
        if month is not None and 1 <= month <= 12:
            return THAI_MONTHS[month - 1]

    quarter = integer(row.get("sample_quarter"))
    if quarter is not None and 1 <= quarter <= 4:
        return f"ไตรมาส {quarter}"
    return ""


def buddhist_year(row: dict[str, str]) -> int:
    year = integer(row.get("sample_year"))
    if year is None:
        date = row.get("sampling_period", "")
        if len(date) >= 4 and date[:4].isdigit():
            year = int(date[:4])
    return (year + 543) if year else 0


def main() -> None:
    province_codes = {
        province["name"]: province["code"]
        for province in json.loads(PROVINCES.read_text(encoding="utf-8"))
    }

    with DATASET.open(encoding="utf-8-sig", newline="") as handle:
        source_rows = list(csv.DictReader(handle))

    observations = []
    for row in source_rows:
        if row.get("sample_matrix") != "surface_water":
            continue

        province = text(row.get("province"))
        station_key = text(row.get("station_key"))
        station = text(row.get("station_code")) or station_key or "ไม่ทราบสถานี"
        district = text(row.get("district"))
        subdistrict = text(row.get("subdistrict"))
        value = number(row.get("arsenic_ug_l"))

        observations.append(
            {
                "id": row["record_id"],
                "provinceCode": province_codes.get(province),
                "district": district,
                "station": station,
                "stationKey": station_key,
                "river": clean_waterbody(
                    row.get("waterbody_raw", ""), district, subdistrict
                ),
                "latitude": number(row.get("latitude")),
                "longitude": number(row.get("longitude")),
                "date": text(row.get("sampling_period")),
                "year": buddhist_year(row),
                "month": thai_month(row),
                "round": integer(row.get("sampling_round")) or 0,
                "raw": display_result(row),
                "value": value,
            }
        )

    OUTPUT.write_text(
        json.dumps(observations, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    print(f"Wrote {len(observations):,} surface-water observations to {OUTPUT}")


if __name__ == "__main__":
    main()
