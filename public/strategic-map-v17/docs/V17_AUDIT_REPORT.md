# V17 Audit Report — Archive inspection stage
Date: 2026-12-25. Source: world-dominion-map-v16.zip (44710391 bytes; 245 archive entries; 162794953 uncompressed bytes).

## Verified inventory
- Country DB records: 201
- Country GeoJSON features: 201
- Province records/features: 54158
- Province geometry valid (GEOS): 36962
- Province geometry invalid (GEOS): 16994
- Province null/missing geometry: 202
- Cities: 7342
- Capital entries: 215
- SVG flags: 200; flag manifest records: 200
- Roads: 56600; railways: 25413
- Ports: 1081; airports: 893
- Power plants: 34936

## Defects/validation
- Existing `provinces_fixed.geojson` is also incomplete: valid 37144, invalid 16812, null/missing 202.
- City country references not found in `countries_db.json`: 38 (recomputed, prior audit said 42).
- Manifest path missing in ZIP: 1.
- Feature IDs in province GeoJSON are unique except 54157 missing/blank IDs (one blank ID; no actual duplicate among nonblank IDs). The raw prior ID count needs accurate interpretation.
- Geometry validity does not certify real-world boundary accuracy.

## ADM2 check
No ADM2/admin-boundary dataset appears in this uploaded ZIP (no matching filename). None was used. If the owner-added ADM2 is a separate file, it is not attached here and must be uploaded before matching.

## Work status
This is an audit-stage V17 package. No missing polygons were fabricated and no original geographic records were deleted or rewritten. No broad geometry repair or UI feature validation has been completed.
