import json

with open('output/crops_catalog.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

print('Total crops:', len(data))
for cid, c in sorted(data.items()):
    tips = c.get('tips_advice', [])
    print(cid + ': ' + str(len(t)) + ' tips')
    for t in tips:
        print('  [' + t['category'] + '] ' + t['text'][:80])