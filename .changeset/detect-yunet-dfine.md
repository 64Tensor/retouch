---
"@64tensor/retouch-ml": minor
---

Detect and Track use better models: YuNet for faces and D-FINE-N for objects, in place of UltraFace and YOLOX-nano. Detect finds more faces with fewer false boxes (WIDER FACE medium recall 76% vs 61%), and objects are far more accurate (COCO AP 45.9 vs 27.4). The first download grows from 4.9 MB to 16 MB, and object detection is slower without WebGPU. UltraFace and YOLOX-nano files still work through `modelUrl`.
