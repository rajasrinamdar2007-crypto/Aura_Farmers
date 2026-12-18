import json

with open('output/crops_catalog.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

# Check for any remaining 'batch' keys in source_refs
issues = []
for crop_id, crop in data.items():
    for ref in crop.get('source_refs', []):
        if 'batch' in ref:
            issues.append(f'{crop_id}: batch key still present: {ref}')
        if 'source_title' not in ref:
            issues.append(f'{crop_id}: missing source_title: {ref}')

if issues:
    print('ISSUES FOUND:')
    for i in issues:
        print(f'  {i}')
else:
    print('All source_refs are clean and correct!')

print()
print(f'Total crops: {len(data)}')
for cid, c in data.items():
    print(f'  {cid}: {len(c.get("tips_advice", []))} tips_advice, {len(c.get("source_refs", []))} source_refs')