import json

with open('output/crops_catalog.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

# Cotton: specific source
data['cotton']['source_refs'] = [
    {
        'source_title': 'DCD Package of Practices of Cotton Cultivation',
        'pages': [2, 3]
    }
]

# Soybean: specific source
data['soybean']['source_refs'] = [
    {
        'source_title': 'ICAR-IISR Recommendations for Maximizing Soybean Productivity (Extension Bulletin 18, 2023)',
        'pages': []
    }
]

# All other crops: collect all pages, deduplicate, sort
for crop_id, crop in data.items():
    if crop_id in ('cotton', 'soybean'):
        continue

    all_pages = []
    for ref in crop.get('source_refs', []):
        pages = ref.get('pages', [])
        all_pages.extend(pages)

    # Deduplicate and sort
    unique_pages = sorted(set(all_pages))

    crop['source_refs'] = [
        {
            'source_title': 'MPKV Krishidarshani 2026',
            'pages': unique_pages
        }
    ]

with open('output/crops_catalog.json', 'w', encoding='utf-8') as f:
    json.dump(data, f, ensure_ascii=False, indent=2)

print('Done!')
print(f'Total crops: {len(data)}')
print()
print('Cotton source_refs:', data['cotton']['source_refs'])
print()
print('Soybean source_refs:', data['soybean']['source_refs'])
print()
# Check a few others
for crop_id in ['bajra', 'brinjal', 'chilli']:
    if crop_id in data:
        print(f'{crop_id} source_refs:', data[crop_id]['source_refs'])
