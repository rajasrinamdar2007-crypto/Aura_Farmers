"""Unit tests for the structured-to-sentence inference engine."""

from ingest.sentence_inference import format_catalog_tips, infer_sentences, split_multistep_advisory


def test_kv_block_bitter_gourd():
    raw = (
        "Crop: Bitter gourd\n"
        "Variety: Phule Green Gold (Selection 2004)\n"
        "Spacing: 1.5 x 1.0 meters (pandal system)\n"
        "Seed rate: 2.0 to 2.5 kg per hectare."
    )
    out = infer_sentences(raw, crop_name="Bitter gourd")
    assert "\n" not in out
    assert out.startswith("For Bitter gourd,")
    assert "Phule Green Gold (Selection 2004)" in out
    assert "1.5 x 1.0 meters (pandal system)" in out
    assert "2.0 to 2.5 kg per hectare" in out


def test_general_info_bulleted_kv():
    raw = (
        "General Information:\n"
        "- Scientific Name: Capsicum annuum\n"
        "- Family: Solanaceae\n"
        "- Origin: Tropical America\n"
        "- Seed Rate: 600 to 800 g per acre\n"
        "- Spacing: 60 x 45 cm, 45 x 30 cm\n"
        "- Manures and Fertilizers: 15 tonnes FYM, N:P:K 50:32:32 kg/ha."
    )
    out = infer_sentences(raw, crop_name="Capsicum")
    assert "\n" not in out
    assert "Capsicum annuum" in out
    assert "Solanaceae" in out
    assert "600 to 800 g per acre" in out


def test_variety_table_block():
    raw = (
        "Variety: Hirkani\n"
        "Release year\n1991\n"
        "Name of Institute /\nUniversity\nAICRP on Vegetable Crops, MPKV, Rahuri\n"
        "Soil type\nSandy loam rich in organic matter\n"
        "Climate\nModerate warm temperature\n"
        "Sowing Time  /\nPlanting  period\nKharif : June-July first week\nSummer : January-February\n"
        "Seed Rate\n(Per acre)\n1 kg\n"
        "Crop duration\n180 days\n"
        "Productivity\n140 q/ha\n"
        "Characters /\nfeatures\nFruits are dark green, 15-20 cm long"
    )
    out = infer_sentences(raw, crop_name="Bitter gourd")
    assert "\n" not in out
    assert "Hirkani is a Bitter gourd variety released in 1991 by AICRP on Vegetable Crops, MPKV, Rahuri." in out
    assert "1 kg per acre" in out
    assert "180 days" in out
    assert "140 q/ha" in out
    assert "Key features: Fruits are dark green, 15-20 cm long." in out


def test_management_block():
    raw = (
        "Management of Onion Thrips\n"
        "Management:\n"
        "A) Seed treatment: Treat seeds with Trichoderma viride @ 4 g/kg seed before sowing."
    )
    out = infer_sentences(raw, crop_name="Onion")
    assert "\n" not in out
    assert out.startswith("For management of onion thrips:")
    assert "Trichoderma viride @ 4 g/kg seed" in out


def test_plain_prose_unchanged():
    prose = "Recommended Fertilizer Dose for Bitter Gourd (per hectare): 100:50:50 kg NPK."
    assert infer_sentences(prose, crop_name="Bitter gourd") == prose


def test_format_catalog_tips_counts_conversions():
    catalog = {
        "bitter_gourd": {
            "crop_name_en": "Bitter gourd",
            "tips_advice": [
                {
                    "category": "variety_and_sowing",
                    "text": "Crop: Bitter gourd\nVariety: Phule Green Gold\nSeed rate: 2 kg/ha.",
                },
                {
                    "category": "nutrient_management",
                    "text": "Apply 100:50:50 kg NPK/ha.",
                },
            ],
        }
    }
    updated, count = format_catalog_tips(catalog)
    assert count == 1
    assert "\n" not in updated["bitter_gourd"]["tips_advice"][0]["text"]


def test_split_multistep_advisory_stages():
    raw = (
        "B. Nutrient Management:\n"
        "I. Orchards in Flowering stage:\n"
        "1. Foliar spray of ZnSO4.\n"
        "II. Orchards with 100% fruit set:\n"
        "1. Two foliar applications of GA."
    )
    parts = split_multistep_advisory(raw, "pomegranate_nutrient_management")
    assert len(parts) == 2
    assert all("\n" not in txt for _, txt in parts)
    assert "Flowering stage" in parts[0][1]
    assert "100% fruit set" in parts[1][1]
