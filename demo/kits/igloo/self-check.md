# Frame check

- 8 frame(s) checked: 8 with a picture, 0 blank, 3 stuck, 0 failed
- every frame is a picture

| frame | issue | what |
|---|---|---|
| MousePosProgressProgress2Shader (module preview) | flat (warn) | one flat colour (luma spread 0.00): a shader module drawn alone with null samplers and the trace's last uniform values, not a graph pass |
| __replay (module preview) | stuck (warn) | the same picture as __replay (module preview) (1 of 64 bits differ): a frozen clock, a still scene or a frame that did not advance |
| __rebuild (module preview) | stuck (warn) | the same picture as __rebuild (module preview) (0 of 64 bits differ): a frozen clock, a still scene or a frame that did not advance |
| __rebuild (module preview) | stuck (warn) | the same picture as __rebuild (module preview) (0 of 64 bits differ): a frozen clock, a still scene or a frame that did not advance |

## Rebuild: no

- quick run: the self-check reports but never rebuilds
