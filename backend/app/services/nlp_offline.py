"""On-device deterministic vernacular NLP extractor (Python port of index.html).

Handles Hindi, Marathi, Odia, and Tamil transliterated/codemixed clinical field notes
without requiring any external API keys.
"""

import re
from app.schemas import ClinicalExtractionSchema, MappedTerm

ORDINAL_MONTHS: dict[str, int] = {
    "pehla": 1, "pahila": 1, "pratham": 1, "ondraam": 1,
    "doosra": 2, "dusra": 2, "dwitiya": 2, "irandaam": 2,
    "teesra": 3, "tisra": 3, "tritiya": 3, "moondraam": 3,
    "chautha": 4, "choutha": 4, "chaturtha": 4, "naangaam": 4,
    "paanchwan": 5, "panchwa": 5, "pachva": 5, "pancham": 5, "aindhaam": 5,
    "chhatha": 6, "chhatwan": 6, "sahava": 6, "shashtha": 6, "aaraam": 6,
    "saatwan": 7, "satwan": 7, "satva": 7, "saatam": 7, "saptam": 7, "ezhaam": 7,
    "aathwan": 8, "athwan": 8, "athva": 8, "astam": 8, "ettaam": 8,
    "nauwan": 9, "navva": 9, "nabam": 9, "onbadhaam": 9,
    "daswan": 10, "dahava": 10, "dasam": 10,
}

SPOKEN_COUNT_WORDS: dict[str, int] = {
    "ek": 1, "do": 2, "teen": 3, "char": 4, "chaar": 4, "paanch": 5, "panch": 5,
    "chhe": 6, "saat": 7, "aath": 8, "nau": 9, "das": 10, "chaudah": 14,
}

SYMPTOM_RULES: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"pairon\s+mein\s+sujan|pair\s+sujan|sujan|payala\s+suj|pada\s+phula|kaal\s+veekkam|edema|swelling", re.I), "Pedal Edema"),
    (re.compile(r"chakkar|matha\s+ghura|mayakkam|dizziness|giddiness", re.I), "Dizziness"),
    (re.compile(r"sar\s+dard|sir\s+dard|doke\s+dukhi|thalai\s+vali|headache", re.I), "Headache"),
    (re.compile(r"dhundhla|andhera|blurred\s+vision", re.I), "Blurred Vision"),
    (re.compile(r"dast|loose\s+motion|diarrhea|diarrhoea|jhada", re.I), "Acute Diarrhea"),
    (re.compile(r"thand\s+lag|kampkampi|chills|rigors", re.I), "Chills / Rigors"),
    (re.compile(r"tez\s+saans|saans\s+phool|fast\s+breathing|breathless", re.I), "Fast Breathing"),
    (re.compile(r"doodh\s+nahi\s+pee|unable\s+to\s+feed|not\s+feeding", re.I), "Unable to Feed"),
    (re.compile(r"susti|lethargy|behoshi", re.I), "Lethargy"),
    (re.compile(r"dehydration|paani\s+ki\s+kami", re.I), "Dehydration"),
    (re.compile(r"rash|daane|red\s+spots", re.I), "Skin Rash"),
    (re.compile(r"vaginal\s+bleeding|khoon\s+behna|rakta\s*srab|bleeding", re.I), "Vaginal Bleeding"),
    (re.compile(r"khansi|cough", re.I), "Persistent Cough"),
]

STOCK_RULES: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"laal\s+goli|lal\s+goli|iron\s+ki\s+goli|iron\s+tablet|ifa\b", re.I), "IFA Iron Tablets"),
    (re.compile(r"ors\s*(?:diya|packet|chahiye)?", re.I), "ORS Provided / Needed"),
    (re.compile(r"zinc", re.I), "Zinc Tablets"),
    (re.compile(r"calcium|safed\s+goli", re.I), "Calcium Tablets"),
    (re.compile(r"paracetamol|pcm", re.I), "Paracetamol"),
]


def parse_universal_deterministic(raw_transcript: str) -> ClinicalExtractionSchema:
    """Parse vernacular clinical field transcript into structured schema deterministically."""
    text = (raw_transcript or "").strip()
    lower = text.lower()
    mapped_terms: list[MappedTerm] = []
    symptoms: list[str] = []
    stock_needed: list[str] = []
    vaccines: list[str] = []

    # 1. Patient Name
    patient_name = None
    explicit_name = re.search(
        r"(?:naam|name|patient)\s*(?:hai|is|aahe|:)?\s*([A-Za-z]+(?:\s+[A-Za-z]+)?)",
        text,
        re.I,
    )
    if explicit_name:
        patient_name = re.sub(r"\b(hai|aahe|ward|umar|bp)\b", "", explicit_name.group(1), flags=re.I).strip()
    else:
        lead = re.split(r",|\bward\b|\bumar\b|\bage\b|\bbp\b|\bsugar\b", text, maxsplit=1, flags=re.I)[0].strip()
        cleaned = re.sub(r"^(patient|naam|mrs\.?|mr\.?|smt\.?)\s+", "", lead, flags=re.I).strip()
        if cleaned and len(cleaned) >= 2 and not re.search(r"\d", cleaned) and len(cleaned.split()) <= 3:
            patient_name = cleaned
    if patient_name:
        patient_name = patient_name.title()

    # 2. Ward
    ward = None
    ward_match = re.search(r"ward\s*(?:no\.?|number)?\s*(\d+[A-Za-z]?)", text, re.I)
    if ward_match:
        ward = f"Ward {ward_match.group(1)}"

    # 3. Age vs Gestation Months vs Postnatal Days
    gestation_months = None
    postnatal_days = None
    age_text = None

    child_age_match = re.search(
        r"(\d{1,2})\s*(?:mahine|mahina|month|months)\s*(?:ka|ki|ke)?\s*(?:bacha|baccha|bachchi|baby|child|shishu)",
        lower,
    )
    if child_age_match:
        age_text = f"{child_age_match.group(1)} months"
        mapped_terms.append(
            MappedTerm(raw=child_age_match.group(0), clinical=f"Infant Age {child_age_match.group(1)} months")
        )

    age_years_match = re.search(r"(?:umar|age|vay|bayasa|vayadhu)\s*(\d{1,3})\b", lower) or re.search(
        r"(\d{1,2})\s*(?:saal|sal|years|yrs|varsha)\s*(?:ka|ki|ke)?", lower
    )
    if age_years_match and not age_text:
        age_text = f"{int(age_years_match.group(1))} yrs"

    pnc_match = re.search(r"(?:delivery|prasav|postnatal|pnc)[^,\n]{0,20}?(\d{1,2})\s*(?:din|day|days)", lower)
    if pnc_match:
        postnatal_days = int(pnc_match.group(1))
        mapped_terms.append(MappedTerm(raw=pnc_match.group(0), clinical=f"Postnatal Day {postnatal_days}"))

    if not child_age_match:
        for word, num in ORDINAL_MONTHS.items():
            if re.search(rf"\b{word}\b(?:\s+(?:mahina|mahine|month|masa|maatham))?", lower):
                gestation_months = num
                mapped_terms.append(MappedTerm(raw=f"{word} mahina", clinical=f"{num} Months Gestation"))
                break
        if gestation_months is None:
            gm = re.search(
                r"(?:garbh\w*|pregnan\w*|anc)?\s*(\d{1,2})\s*(?:th|wan|va)?\s*"
                r"(?:mahina|mahine|month|months|masa|maatham)(?!\s*(?:ka|ki)\s*(?:bacha|baccha|child|baby))",
                lower,
            )
            if gm and not re.search(r"bacha|baccha|baby|tika|vaccine", lower):
                gestation_months = int(gm.group(1))

    # 4. Blood Pressure
    bp_systolic = None
    bp_diastolic = None
    bp_match = re.search(
        r"(?:bp|blood\s*pressure|b\.p\.?)\s*(?:hai|is|aahe|:)?\s*(\d{2,3})\s*(?:by|\/|over|bata|-|\s)\s*(\d{2,3})",
        text,
        re.I,
    ) or re.search(r"\b(\d{2,3})\s*(?:by|\/|over)\s*(\d{2,3})\b", text, re.I)
    if bp_match:
        bp_systolic = int(bp_match.group(1))
        bp_diastolic = int(bp_match.group(2))

    # 5. Blood Sugar
    rbs = None
    sugar_match = re.search(r"(?:sugar|rbs|fbs|glucose|madhumeh)\s*(?:hai|is|aaya|aayi|:)?\s*(\d{2,3})", text, re.I)
    if sugar_match:
        rbs = int(sugar_match.group(1))
        mapped_terms.append(MappedTerm(raw=f"sugar {rbs}", clinical=f"RBS {rbs} mg/dL"))

    # 6. Hemoglobin
    hb = None
    hb_match = re.search(r"(?:hb|hemoglobin|haemoglobin|khoon)\s*(?:hai|is|:)?\s*(\d{1,2}(?:\.\d)?)", text, re.I)
    if hb_match:
        val = float(hb_match.group(1))
        if 2.0 <= val <= 20.0:
            hb = val

    # 7. Weight
    weight_kg = None
    wt_match = re.search(
        r"(?:wazan|vajan|weight|bhar)\s*(?:hai|is|:)?\s*(\d{1,3}(?:\.\d{1,2})?)\s*(?:kilo|kg|kilogram)?",
        text,
        re.I,
    ) or re.search(r"(\d{1,2}(?:\.\d{1,2})?)\s*(?:kilo|kg)\b", text, re.I)
    if wt_match:
        weight_kg = float(wt_match.group(1))
        mapped_terms.append(MappedTerm(raw=f"{weight_kg} kilo", clinical=f"Weight {weight_kg} kg"))

    # 8. Temperature
    temp_f = None
    temp_match = re.search(
        r"(?:bukhar|bukhaar|fever|taap|temperature|temp|jwara|kaichal)\s*(?:hai|is|:)?\s*(\d{2,3}(?:\.\d)?)",
        text,
        re.I,
    ) or re.search(r"(\d{2,3}\.\d)\s*(?:degree|f|°f)?", text, re.I)
    if temp_match:
        t_val = float(temp_match.group(1))
        if 94.0 <= t_val <= 108.0:
            temp_f = t_val
            mapped_terms.append(MappedTerm(raw=f"bukhar {t_val}", clinical=f"Temp {t_val} °F"))

    # 9. SpO2
    spo2_pct = None
    spo2_match = re.search(r"(?:oxygen|spo2|sp02|saturation|o2)\s*(?:hai|is|:)?\s*(\d{2,3})\s*(?:percent|%)?", text, re.I)
    if spo2_match:
        spo2_pct = int(spo2_match.group(1))
        mapped_terms.append(MappedTerm(raw=f"oxygen {spo2_pct}%", clinical=f"SpO2 {spo2_pct}%"))

    # 10. Fever Duration
    fever_days = None
    days_num_match = re.search(r"(\d{1,2})\s*(?:din|day|days)\s*(?:se|since)?", lower)
    if days_num_match and not pnc_match:
        fever_days = int(days_num_match.group(1))
    else:
        for word, num in SPOKEN_COUNT_WORDS.items():
            if re.search(rf"\b{word}\s+(?:din|day|days)\b", lower):
                fever_days = num
                mapped_terms.append(MappedTerm(raw=f"{word} din", clinical=f"{num} Days Duration"))
                break

    # 11. Vaccine Status
    vaccine_status = None
    if re.search(r"mr\s*(?:1|one)?\s*(?:tika|teeka|vaccine)?\s*(?:baki|baaki|due|pending)", lower):
        vaccine_status = "MR-1 Due"
        vaccines.append("MR-1 Due")
        mapped_terms.append(MappedTerm(raw="MR tika baki hai", clinical="MR-1 Immunization Due"))
    elif re.search(r"penta(?:valent)?[-\s]*([123])\s*(?:diya|laga|given)", lower):
        m = re.search(r"penta(?:valent)?[-\s]*([123])", lower)
        if m:
            vaccine_status = f"Pentavalent-{m.group(1)} Given"
            vaccines.append(vaccine_status)
    elif re.search(r"(?:tika|teeka|vaccine)\s*(?:baki|baaki|due)", lower):
        vaccine_status = "Routine Vaccine Due"
        vaccines.append(vaccine_status)
        mapped_terms.append(MappedTerm(raw="tika baki", clinical="Immunization Due"))
    elif re.search(r"(?:tika|teeka|vaccine)\s*(?:laga|diya|given|complete)", lower):
        vaccine_status = "Immunization Administered"
        vaccines.append(vaccine_status)

    # 12. Medication Adherence
    med_adherence = None
    med_out = re.search(
        r"(metformin|amlodipine|telmisartan|insulin|bp\s+ki\s+goli|sugar\s+ki\s+goli)\s*"
        r"(?:khatam|samapt|out\s+of\s+stock|nahi\s+hai|band)",
        text,
        re.I,
    )
    if med_out:
        drug = med_out.group(1).title()
        med_adherence = f"{drug} out of stock"
        stock_needed.append(f"{drug} Refill")
        mapped_terms.append(MappedTerm(raw=med_out.group(0), clinical=f"{drug} Out of Stock"))

    # 13. Symptoms Dictionary
    for pattern, clinical in SYMPTOM_RULES:
        m = pattern.search(text)
        if m:
            symptoms.append(clinical)
            mapped_terms.append(MappedTerm(raw=m.group(0), clinical=clinical))

    # 14. Stock Dictionary
    for pattern, clinical in STOCK_RULES:
        m = pattern.search(text)
        if m and clinical not in stock_needed:
            stock_needed.append(clinical)
            mapped_terms.append(MappedTerm(raw=m.group(0), clinical=clinical))

    # 15. Auto-Category Routing
    age_num = int(age_years_match.group(1)) if age_years_match else None
    if (
        gestation_months is not None
        or postnatal_days is not None
        or re.search(r"garbh|pregnan|anc\b|pnc\b|laal\s+goli|iron\s+ki\s+goli|pairon\s+mein\s+sujan", lower)
    ):
        category = "maternal"
    elif (
        child_age_match
        or vaccine_status is not None
        or weight_kg is not None
        or re.search(r"bacha|baccha|baby|shishu|child|tika|teeka|ors\b", lower)
        or (age_num is not None and age_num <= 5)
    ):
        category = "child"
    elif (
        rbs is not None
        or med_adherence is not None
        or re.search(r"sugar|diabetes|metformin|amlodipine|insulin|hypertension", lower)
        or (bp_systolic is not None and age_num is not None and age_num >= 30)
    ):
        category = "ncd"
    else:
        category = "general"

    # Deduplicate mapped_terms by clinical label
    seen: set[str] = set()
    unique_mapped: list[MappedTerm] = []
    for item in mapped_terms:
        key = item.clinical.lower()
        if key not in seen:
            seen.add(key)
            unique_mapped.append(item)

    return ClinicalExtractionSchema(
        category=category,
        patient_name=patient_name,
        ward=ward,
        age_text=age_text,
        gestation_months=gestation_months,
        postnatal_days=postnatal_days,
        bp_systolic=bp_systolic,
        bp_diastolic=bp_diastolic,
        hb=hb,
        rbs=rbs,
        weight_kg=weight_kg,
        temp_f=temp_f,
        spo2_pct=spo2_pct,
        fever_days=fever_days,
        vaccine_status=vaccine_status,
        med_adherence=med_adherence,
        vaccines=vaccines,
        symptoms=symptoms,
        stock_needed=stock_needed,
        mapped_terms=unique_mapped,
    )
