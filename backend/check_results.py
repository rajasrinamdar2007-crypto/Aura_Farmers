import json
import sys
sys.stdout.reconfigure(encoding="utf-8")

with open("output/crops_catalog.json", "r", encoding="utf-8") as f:
    catalog = json.load(f)

with open("output/crops_catalog.json.bak", "r", encoding="utf-8") as f:
    catalog_bak = json.load(f)

new_crop_ids = set(catalog.keys()) - set(catalog_bak.keys())
print(f"=== NEW CROPS ADDED ({len(new_crop_ids)}) ===")
for cid in sorted(new_crop_ids):
    crop = catalog[cid]
    print(f"  {cid}: {crop['crop_name_en']} (varieties: {crop.get('varieties', [])}, tips: {len(crop.get('tips_advice', []))}, pests: {crop.get('associated_pests', [])}, diseases: {crop.get('associated_diseases', [])})")

print(f"\n=== CHANGES TO EXISTING CROPS ===")
for crop_id in sorted(set(catalog.keys()) & set(catalog_bak.keys())):
    crop = catalog[crop_id]
    crop_bak = catalog_bak[crop_id]
    
    var_new = crop.get("varieties", [])
    var_old = crop_bak.get("varieties", [])
    tips_new = crop.get("tips_advice", [])
    tips_old = crop_bak.get("tips_advice", [])
    pests_new = crop.get("associated_pests", [])
    pests_old = crop_bak.get("associated_pests", [])
    dis_new = crop.get("associated_diseases", [])
    dis_old = crop_bak.get("associated_diseases", [])
    
    var_added = [v for v in var_new if v not in var_old]
    tips_added_count = len(tips_new) - len(tips_old)
    pests_added = [p for p in pests_new if p not in pests_old]
    dis_added = [d for d in dis_new if d not in dis_old]
    
    if var_added or tips_added_count > 0 or pests_added or dis_added:
        print(f"\n{crop_id} ({crop['crop_name_en']}):")
        if var_added:
            print(f"  Varieties added ({len(var_added)}): {var_added}")
        if tips_added_count > 0:
            print(f"  Tips added: {tips_added_count}")
            for t in tips_new[len(tips_old):]:
                cat = t.get("category", "?")
                txt = t.get("text", "")
                print(f"    - [{cat}] {txt[:90]}")
        if pests_added:
            print(f"  Pests added: {pests_added}")
        if dis_added:
            print(f"  Diseases added: {dis_added}")

print(f"\n=== SUMMARY ===")
total_tips_new = sum(len(c.get("tips_advice", [])) for c in catalog.values())
total_tips_old = sum(len(c.get("tips_advice", [])) for c in catalog_bak.values())
total_var_new = sum(len(c.get("varieties", [])) for c in catalog.values())
total_var_old = sum(len(c.get("varieties", [])) for c in catalog_bak.values())
print(f"Total crops: {len(catalog_bak)} -> {len(catalog)} (+{len(catalog)-len(catalog_bak)})")
print(f"Total varieties: {total_var_old} -> {total_var_new} (+{total_var_new-total_var_old})")
print(f"Total tips_advice: {total_tips_old} -> {total_tips_new} (+{total_tips_new-total_tips_old})")
