# Asset check and recovery

- 69 asset file(s) checked, 66 verified, 3 repaired
- 32 KB fetched; 474 ms
- Every file is checked by its own bytes: magic number for a PNG/JPEG/WebP/KTX2/GLB/WOFF2/wasm/EXR/MP3/MP4, a JSON parse for .json, UTF-8 without an HTML error page for code and shaders.
- A file shorter than 60% of the size the network reported counts as truncated, even when its head is right.

| file | status | bytes | what happened |
|---|---|---|---|
| assets/network/048-bg.png | recovered | 1803 | 0 bytes; fetched again without cache (1803 bytes, image) |
| assets/network/053-advect.png | recovered | 27467 | 0 bytes; fetched again without cache (27467 bytes, image) |
| assets/network/054-perlin-datatexture.png | recovered | 3500 | 0 bytes; fetched again without cache (3500 bytes, image) |
