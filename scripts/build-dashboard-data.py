"""Build lib/dashboard-data.json, report-data.json and vulnerability-indicators.json from the raw survey workbook.

    python scripts/build-dashboard-data.py "path/to/Final Raw Data v_Final.xlsx"

The raw workbook holds respondent names, phone numbers and GPS positions. Keep it
OUTSIDE this repository: only the columns named below are read, and nothing that
identifies a household is written.

Formulas follow chapter 5 of the Final Report. The run fails unless all 54 wards
reproduce the report's published scores.
"""
import json
import re
import sys
from collections import Counter
from pathlib import Path

import openpyxl

LIB = Path(__file__).resolve().parent.parent / "lib"

# key in source: (id, name, shapefile PALIKA, district, area km2, population 2021 (report Table 2.1))
PLACES = {
    "kepilasgadhi": ("kepilasagadhi", "Kepilasgadhi Rural Municipality", "Kepilasagadhi", "KHOTANG", 191.55, 13231),
    "halesi tuwachung": ("halesituwachung", "Halesi Tuwachung Municipality", "Halesi Tuwachung", "KHOTANG", 280.17, 27078),
    "belaka": ("belaka", "Belaka Municipality", "Belaka", "UDAYAPUR", 344.73, 51043),
    "hanuman nagar kankalini": ("hanumannagarkankalani", "Hanumannagar Kankalini Municipality", "Hanumannagar Kankalani", "SAPTARI", 118.19, 52796),
    "gadhi": ("gadhi", "Gadhi Rural Municipality", "Gadhi", "SUNSARI", 67.70, 38739),
    "sunkoshi": ("sunkoshi", "Sunkoshi Rural Municipality", "Sunkoshi", "SINDHULI", 154.68, 18375),
}

# Final Report, "Composite SPI and Ward Ranking" tables: ward: (EI%, MPI%, VI%, SPI)
EXPECTED = {
    "kepilasagadhi": {
        1: (49.7, 16.4, 47.4, 62.2),
        2: (49.2, 14.4, 48.2, 62.7),
        3: (49.0, 4.0, 48.8, 66.1),
        4: (37.9, 17.5, 45.7, 66.3),
        5: (45.5, 10.8, 52.1, 63.9),
        6: (47.8, 21.6, 44.0, 62.2),
        7: (46.9, 22.4, 49.0, 60.6),
    },
    "halesituwachung": {
        1: (16.6, 17.2, 45.2, 73.7),
        2: (21.7, 9.7, 50.2, 72.8),
        3: (12.4, 23.9, 45.9, 72.6),
        4: (18.2, 5.3, 47.2, 76.4),
        5: (13.7, 4.2, 41.0, 80.4),
        6: (14.7, 1.8, 40.9, 80.8),
        7: (7.0, 4.0, 37.7, 83.7),
        8: (14.4, 13.5, 40.2, 77.3),
        9: (7.0, 9.7, 39.7, 81.2),
        10: (12.7, 16.9, 43.1, 75.8),
        11: (13.0, 7.3, 39.8, 80.0),
    },
    "sunkoshi": {
        1: (34.7, 4.2, 36.4, 74.9),
        2: (39.3, 6.1, 39.6, 71.7),
        3: (17.5, 8.9, 48.7, 75.0),
        4: (26.5, 1.0, 56.9, 71.9),
        5: (20.2, 6.1, 52.6, 73.7),
        6: (29.4, 7.0, 41.0, 74.2),
        7: (36.6, 4.5, 36.9, 74.0),
    },
    "belaka": {
        1: (38.6, 14.3, 45.1, 67.3),
        2: (41.3, 13.3, 46.5, 66.3),
        3: (38.2, 15.5, 42.8, 67.9),
        4: (31.6, 19.3, 44.4, 68.2),
        5: (41.1, 22.8, 49.0, 62.4),
        6: (43.7, 19.4, 50.1, 62.2),
        7: (53.1, 23.7, 54.7, 56.1),
        8: (42.1, 9.9, 45.1, 67.6),
        9: (35.2, 14.6, 41.8, 69.5),
    },
    "gadhi": {
        1: (54.0, 5.2, 47.0, 64.6),
        2: (49.5, 17.4, 46.3, 62.3),
        3: (49.2, 11.7, 45.6, 64.5),
        4: (54.3, 27.2, 48.2, 56.8),
        5: (59.0, 19.7, 45.5, 58.6),
        6: (56.3, 22.4, 45.2, 58.7),
    },
    "hanumannagarkankalani": {
        1: (18.2, 31.4, 52.2, 66.1),
        2: (26.4, 23.1, 41.2, 69.8),
        3: (38.3, 13.8, 45.4, 67.5),
        4: (20.4, 36.8, 48.7, 64.7),
        5: (26.6, 17.6, 52.2, 67.9),
        6: (31.5, 28.0, 64.6, 58.6),
        7: (35.2, 13.2, 50.9, 66.9),
        8: (42.0, 22.8, 59.3, 58.6),
        9: (27.0, 12.8, 46.9, 71.1),
        10: (30.5, 6.8, 49.2, 71.2),
        11: (59.1, 25.6, 70.7, 48.2),
        12: (45.1, 13.3, 65.4, 58.7),
        13: (62.8, 49.4, 80.3, 35.8),
        14: (30.4, 32.8, 59.4, 59.1),
    },
}
EXPECTED_ALL = {"exclusion": 34.5, "poverty": 15.6, "vulnerability": 48.2, "spi": 67.2}  # averages of the 54 wards
EXPECTED_HOUSEHOLDS = 3151
EXPECTED_ATTENDANCE_CORRECTIONS = 119  # Final Report, Table 18.3

EXCLUSION = {
    "socioEconomic": [1, 2, 3, 4],
    "institutional": [5, 6, 7, 8],
    "political": [9, 10, 11],
    "cultural": [12, 13, 14, 15],
    "spatial": [16, 17, 18, 19],
}
# component: {source column: label}. Every item is rated 1 (least vulnerable) to 5 (most), so labels name the problem.
VULNERABILITY = {
    "environmental": {
        "Question: E-A2": "Often hit by hazards", "Question: E-A3": "House close to hazard areas",
        "Question: E-A4": "Several kinds of hazard", "Question: E-A5": "Damage in the latest disaster",
    },
    "social": {
        "Question: E-S1": "Weak house structure", "agri_wage_score": "Income from farming and daily wages",
        "Question: E-S3": "Little food from own farm", "Question: E-S4": "Poor drinking water access",
        "Question: E-S5": "Illness and medical costs", "dependency_score": "Many dependents in household",
    },
    "climate": {
        "Question: E-C1": "Weak early warning", "Question: E-C2": "No emergency plan",
        "Question: E-C3": "No emergency money", "Question: E-C4": "Little banking or savings",
        "Question: E-C5": "No insurance", "livelihood_score": "Few income sources",
        "Question: E-C7": "Low education of household head",
    },
}
# group: [(label, source column, weight in eighteenths)]
POVERTY = {
    "health": [("Nutrition", "D1.1", 3), ("Child Mortality", "D1.2", 3)],
    "education": [("Years of Schooling", "D2.1", 3), ("School Attendance", "D2.2", 3)],
    "livingStandards": [
        ("Cooking Fuel", "fuel_status", 1), ("Sanitation", "sanit_status", 1), ("Drinking Water", "water_status", 1),
        ("Electricity", "D3.4", 1), ("Housing", "housing_status", 1), ("Assets", "asset_status", 1),
    ],
}
POOR_AT = 6  # eighteenths, i.e. one third

HOUSEHOLD_LABELS = [  # first match wins
    ("Janajati", "Janajati"), ("Chhetri", "Chhetri"), ("Madhesi", "Madhesi"), ("Dalit", "Dalit"), ("Brahmin", "Brahmin"),
    ("Muslim", "Muslim"), ("Single woman", "Single woman"), ("Landless", "Landless"),
    ("Household with PWD", "PWD|disabilit"), ("Remote/isolated", "Remote|isolated"), ("Tharu", "Tharu"),
]
# Report groups count a household under every type it ticked (unlike the single label above).
GROUPS = [
    ("Dalit", "Dalit"), ("Landless", "Landless"), ("Janajati", "/ Janajati"), ("Highly marginalized Janajati", "Highly marginalized"),
    ("Madhesi", "Madhesi"), ("Muslim", "Muslim"), ("Tharu", "Tharu"), ("Brahmin", "Brahmin"), ("Chhetri", "Chhetri"),
    ("Single woman", "Single woman"), ("Household with PWD", "Household with PWD"),
]
MIN_GROUP = 15  # same cut-off as the report's charts
HAZARDS = [
    ("Flood and river erosion", "Flood"), ("Landslide", "Landslide"), ("Drought and water scarcity", "Drought"),
    ("Storm and heavy rain", "Storm"), ("Heatwave and coldwave", "Heatwave"), ("Forest fire", "Fire|Wildfire"),
]
BARRIERS = {
    2: {"Cost": "Cost of health care", "Distance": "Distance to health facility", "Lack of transport": "Lack of transport (health access)",
        "Discrimination": "Discrimination (health access)", "Disability": "Disability-related barrier (health access)", "Lack of information": "Lack of information (health)"},
    3: {"Cost": "Cost of education", "Distance": "Distance to school", "Lack of transport": "Lack of transport (education access)",
        "Discrimination": "Discrimination (education access)", "Disability": "Disability-related barrier (education access)"},
    4: {"Savings": "Access to savings", "Credit": "Access to credit and loans", "Banking": "Banking access", "Insurance": "Access to insurance",
        "Markets": "Market access (financial services)", "Agricultural": "Access to agricultural inputs", "Fair": "Access to fair prices"},
    6: {"Complex": "Complex procedures", "Required": "Required documents", "Language": "Language barrier", "Lack of information": "Lack of information"},
    10: {"Local committees": "Participation in local committees", "User groups": "Participation in user groups"},
    12: {"Gender": "Unfair treatment: gender", "Caste": "Unfair treatment: caste or ethnicity", "Religion": "Unfair treatment: religion",
         "Disability": "Unfair treatment: disability", "Poverty": "Unfair treatment: poverty", "Social": "Unfair treatment: social status"},
    13: {"Women": "Barriers specific to women", "Girls": "Barriers specific to girls", "Elderly": "Barriers specific to elderly people",
         "Persons": "Barriers specific to persons with disabilities"},
    14: {"Language": "Difficulty because of language", "Culture": "Difficulty because of culture", "Religion": "Difficulty because of religion",
         "Social": "Difficulty because of social status"},
    16: {"Schools": "Access to schools", "Health": "Access to health posts", "Markets": "Access to markets", "Banks": "Access to banks",
         "Government": "Access to government offices"},
    17: {"Poor": "Poor roads", "Lack of transport": "Lack of transport", "High": "High travel cost", "Seasonal": "Seasonal road blockage"},
    18: {"Public": "Access to public services", "Infrastructure": "Infrastructure gaps", "Development": "Reach of development programs",
         "Disaster": "Access to disaster support"},
}


def mean(values):
    values = list(values)
    return sum(values) / len(values)


def scale(score):
    """1-5 rating to 0-100."""
    return (score - 1) * 25


def deprived(value):
    return str(value).strip().lower() in ("yes", "deprived")


class Sheet:
    def __init__(self, path):
        rows = openpyxl.load_workbook(path, read_only=True, data_only=True).worksheets[0].iter_rows(values_only=True)
        self.header = [str(cell or "") for cell in next(rows)]
        self.rows = [row for row in rows if any(cell is not None for cell in row)]

    def col(self, prefix, contains=""):
        found = [i for i, name in enumerate(self.header) if name.startswith(prefix) and re.search(contains, name, re.I)]
        if not found:
            sys.exit(f"Column not found: {prefix!r} {contains!r}")
        return found[0]

    def ticks(self, question, options):
        """{label: column} for the 0/1 columns of a select-all question."""
        found = {}
        for label, pattern in options:
            hits = [i for i, name in enumerate(self.header)
                    if name.startswith(question) and "/" in name and re.search(pattern, name[len(question):], re.I)]
            if len(hits) != 1:
                sys.exit(f"{question!r} option {label!r}: expected 1 column, found {len(hits)}")
            found[label] = hits[0]
        return found


def ticked(row, column):
    return str(row[column]) in ("1", "1.0")


def household_label(text):
    for label, pattern in HOUSEHOLD_LABELS:
        if re.search(pattern, str(text or ""), re.I):
            return label
    return "Other"


def load(path):
    sheet = Sheet(path)
    municipality, ward = sheet.col("A3."), sheet.col("A4.")
    head, religion, kind = sheet.col("B1."), sheet.col("B2."), sheet.col("B3.")
    child = sheet.col("B4.", "/Child upto 16")
    exclusion = {key: [sheet.col(f"Question: C{n}.") for n in questions] for key, questions in EXCLUSION.items()}
    vulnerability = {key: [sheet.col(name) for name in names] for key, names in VULNERABILITY.items()}
    poverty = {key: [(label, sheet.col(name), weight) for label, name, weight in items] for key, items in POVERTY.items()}
    group_columns = sheet.ticks(sheet.header[kind], GROUPS)
    hazard_columns = sheet.ticks(sheet.header[sheet.col("E-A1.")], HAZARDS)
    no_hazard = sheet.col("E-A1.", "/No climate hazard")
    barrier_columns = {}
    for question, options in BARRIERS.items():
        prefix = sheet.header[sheet.col(f"C{question} (Detail)")]
        for start, label in options.items():
            column = [i for i, name in enumerate(sheet.header) if name.startswith(f"{prefix}/{start}")]
            assert len(column) == 1, (question, start, column)
            barrier_columns[label] = column[0]

    corrections, households = 0, []
    for row in sheet.rows:
        weights, total = {}, 0
        for key, items in poverty.items():
            weights[key] = []
            for label, column, weight in items:
                is_deprived = deprived(row[column])
                # Attendance only applies to households with children (Final Report, Table 18.3).
                if label == "School Attendance" and is_deprived and not ticked(row, child):
                    is_deprived = False
                    corrections += 1
                weights[key].append({"name": label, "value": round(weight * is_deprived / 18, 6)})
                total += weight * is_deprived
        ei = {key: mean(float(row[c]) for c in columns) for key, columns in exclusion.items()}
        items = {key: [float(row[c]) for c in columns] for key, columns in vulnerability.items()}
        vi = {key: mean(ratings) for key, ratings in items.items()}
        place = re.sub(r"\s*\(.*", "", row[municipality]).strip().lower()
        households.append({
            "place": PLACES[place][0], "ward": int(row[ward]),
            "sex": "female" if "female" in row[head].lower() else "male",
            "religion": "Other" if row[religion].startswith("Other") else row[religion],
            "type": household_label(row[kind]),
            "ei": ei, "vi": vi, "vi_items": items, "weights": weights, "score": total,
            "groups": [label for label, column in group_columns.items() if ticked(row, column)],
            "hazards": [label for label, column in hazard_columns.items() if ticked(row, column)],
            "barriers": [label for label, column in barrier_columns.items() if ticked(row, column)],
        })
        assert bool(households[-1]["hazards"]) != ticked(row, no_hazard), "hazard answers contradict each other"
    return households, corrections


def score(households):
    """The three pillars and SPI for any set of households."""
    poor = [h["score"] / 18 for h in households if h["score"] >= POOR_AT]
    ei = mean(scale(mean(h["ei"].values())) for h in households)
    mpi = 100 * sum(poor) / len(households)
    vi = mean(scale(mean(h["vi"].values())) for h in households)
    return {"exclusion": ei, "poverty": mpi, "vulnerability": vi, "spi": 100 - (ei + mpi + vi) / 3}


def contributions(households):
    poor = [h for h in households if h["score"] >= POOR_AT]
    total = sum(h["score"] for h in poor) / 18
    return {
        key: [
            {"name": label, "value": 100 * sum(h["weights"][key][i]["value"] for h in poor) / total if poor else 0}
            for i, (label, _, _) in enumerate(items)
        ]
        for key, items in POVERTY.items()
    }


def average_items(members):
    """Average rating of each vulnerability item, over households or over wards."""
    return {k: [mean(column) for column in zip(*(m["vi_items"][k] for m in members))] for k in VULNERABILITY}


def area_record(scores, ei, vi, h_ratio, intensity, contribution, spi_key):
    for pillar, components in (("exclusion", ei), ("vulnerability", vi)):
        assert abs(mean(scale(v) for v in components.values()) - scores[pillar]) < 1e-6, f"{pillar} components do not average to the index"
    # Four decimals: the page rounds again to one, and rounding twice can shift a score by 0.1.
    return {
        spi_key: round(scores["spi"], 4),
        "exclusionIndex": round(mean(ei.values()), 2),
        "exclusionPercent": round(scores["exclusion"], 4),
        "exclusionComponents": {k: round(v, 4) for k, v in ei.items()},
        "povertyIndex": round(scores["poverty"] / 100, 3),
        "povertyPercent": round(scores["poverty"], 4),
        "povertyComponents": {
            "headcountRatio": round(h_ratio, 3), "intensity": round(intensity, 3),
            **{k: [{"name": i["name"], "value": round(i["value"], 2)} for i in items] for k, items in contribution.items()},
        },
        "vulnerabilityIndex": round(mean(vi.values()), 2),
        "vulnerabilityPercent": round(scores["vulnerability"], 4),
        "vulnerabilityComponents": {k: round(v, 4) for k, v in vi.items()},
    }


def ward_values(households):
    poor = [h["score"] / 18 for h in households if h["score"] >= POOR_AT]
    return {
        "scores": score(households),
        "ei": {k: mean(h["ei"][k] for h in households) for k in EXCLUSION},
        "vi": {k: mean(h["vi"][k] for h in households) for k in VULNERABILITY},
        "h_ratio": len(poor) / len(households),
        "intensity": mean(poor) if poor else 0,
        "contribution": contributions(households),
    }


def municipality_values(wards, households):
    """Plain average of the wards, as in the report. Only the indicator shares pool all poor households."""
    keyed = lambda field: {k: mean(w[field][k] for w in wards) for k in wards[0][field]}
    return {
        "scores": keyed("scores"), "ei": keyed("ei"), "vi": keyed("vi"),
        "h_ratio": mean(w["h_ratio"] for w in wards), "intensity": mean(w["intensity"] for w in wards),
        "contribution": contributions(households),
    }


def report_record(households, averaged, extra):
    rounded = lambda members: {"households": len(members), **{k: round(v, 1) for k, v in score(members).items()}}
    count = lambda field: Counter(label for h in households for label in h[field])
    members = {label: [h for h in households if label in h["groups"]] for label, _ in GROUPS}
    members["Female-headed"] = [h for h in households if h["sex"] == "female"]
    members["Male-headed"] = [h for h in households if h["sex"] == "male"]
    top = lambda counter, limit=None: [{"name": name, "households": n} for name, n in counter.most_common(limit)]
    return {
        **extra,
        "average": rounded(households),
        "groups": sorted(({"name": k, **rounded(v)} for k, v in members.items() if len(v) >= MIN_GROUP), key=lambda g: g["spi"]),
        "barriers": top(count("barriers"), 5),
        "hazards": top(count("hazards")),
        # Components on the survey's 1-5 scale; poverty as each indicator's share (%) of measured poverty.
        "exclusion": {k: round(mean(w["ei"][k] for w in averaged), 4) for k in EXCLUSION},
        "vulnerability": {k: round(mean(w["vi"][k] for w in averaged), 4) for k in VULNERABILITY},
        "poverty": sorted(
            ({"name": i["name"], "value": round(i["value"], 1)} for items in contributions(households).values() for i in items),
            key=lambda i: -i["value"],
        ),
    }


def main(path):
    households, corrections = load(path)
    assert len(households) == EXPECTED_HOUSEHOLDS, f"{len(households)} households"
    assert corrections == EXPECTED_ATTENDANCE_CORRECTIONS, f"{corrections} attendance corrections"

    municipalities, report, items, all_wards = [], {}, {}, []
    for place, name, palika, district, area, population in PLACES.values():
        own = [h for h in households if h["place"] == place]
        numbers = sorted({h["ward"] for h in own})
        assert set(numbers) == set(EXPECTED[place]), f"{place}: wards {numbers}"
        values = {n: ward_values([h for h in own if h["ward"] == n]) for n in numbers}
        all_wards += values.values()
        for n, value in values.items():
            for pillar, expected in zip(("exclusion", "poverty", "vulnerability", "spi"), EXPECTED[place][n]):
                got = value["scores"][pillar]
                assert abs(got - expected) <= 0.0501, f"{place} ward {n} {pillar}: got {got:.3f}, report says {expected}"
        ward_items = {n: average_items([h for h in own if h["ward"] == n]) for n in numbers}
        items[place] = average_items([{"vi_items": v} for v in ward_items.values()])
        items.update({f"{place}-ward-{n}": v for n, v in ward_items.items()})
        for area_id, components in [(place, municipality_values(list(values.values()), own)["vi"])] + [(f"{place}-ward-{n}", v["vi"]) for n, v in values.items()]:
            assert all(abs(mean(items[area_id][k]) - components[k]) < 1e-9 for k in VULNERABILITY), f"{area_id}: items do not average to component"
        municipalities.append({
            "id": place, "name": name, "mapPalika": palika, "district": district,
            **area_record(**municipality_values(list(values.values()), own), spi_key="overallSpi"),
            "wards": [
                {"id": f"{place}-ward-{n}", "name": f"Ward {n}", "wardNumber": n, **area_record(**value, spi_key="spiScore")}
                for n, value in values.items()
            ],
        })
        report[place] = report_record(own, list(values.values()), {"areaKm2": area, "population": population})
    overall = municipality_values(all_wards, households)
    for pillar, expected in EXPECTED_ALL.items():
        assert round(overall["scores"][pillar], 1) == expected, f"all {pillar}: {overall['scores'][pillar]:.3f}"
    report["all"] = report_record(households, all_wards, {
        "areaKm2": round(sum(p[4] for p in PLACES.values()), 2), "population": sum(p[5] for p in PLACES.values()),
    })

    items["all"] = average_items([{"vi_items": v} for area, v in items.items() if "-ward-" in area])
    assert all(abs(mean(items["all"][k]) - overall["vi"][k]) < 1e-9 for k in VULNERABILITY), "all: items do not average to component"

    records = [{
        "municipalityId": h["place"], "wardId": f"{h['place']}-ward-{h['ward']}",
        "headSex": h["sex"], "religion": h["religion"], "householdType": h["type"],
        "deprivationSum": round(h["score"] / 18, 6), "ifExceeds033": int(h["score"] >= POOR_AT),
        "exclusionPercent": round(scale(mean(h["ei"].values())), 2),
        "vulnerabilityPercent": round(scale(mean(h["vi"].values())), 2),
        "exclusionComponents": {k: round(v, 3) for k, v in h["ei"].items()},
        "povertyWeights": h["weights"],
        "vulnerabilityComponents": {k: round(v, 3) for k, v in h["vi"].items()},
        "hazards": h["hazards"],
    } for h in households]

    def write(name, data, **options):
        (LIB / name).write_text(json.dumps(data, ensure_ascii=False, **options) + "\n", encoding="utf-8", newline="\n")

    write("dashboard-data.json", {"all": area_record(**overall, spi_key="overallSpi"), "municipalities": municipalities, "households": records}, separators=(",", ":"))
    write("report-data.json", report, indent=1)
    # Area averages only: single households' answers on health and money must not reach the public site.
    write("vulnerability-indicators.json", {
        "labels": {k: list(columns.values()) for k, columns in VULNERABILITY.items()},
        "areas": {area: {k: [round(x, 3) for x in ratings] for k, ratings in v.items()} for area, v in items.items()},
    }, separators=(",", ":"))
    print(f"{len(households)} households, {corrections} attendance corrections, all {sum(map(len, EXPECTED.values()))} wards match the Final Report")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) == 2 else sys.exit(__doc__))
