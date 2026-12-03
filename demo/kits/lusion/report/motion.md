# Motion: what the kit moves and what it holds

- site: https://lusion.co · kit: react · 2 recorded frame(s)
- **17** held at the scored frame · 0 clock(s) · 0 ramp(s) (0 looping) · **68** matrix channel(s) on the time tape · 1 per-draw channel(s) · 1 live feedback pass(es) · 2 live input(s) · pointer tape 0 frame(s) · scroll tape 0 stop(s)
- every value says where it came from: **captured** (the recording), **measured** (a second load of the page, or computed from samples), **decoded** (the site's own code), **glue** (DEA's wiring).

## Held at the scored frame (17)

These differ between the recorded frames and nothing in the kit moves them: they keep the value of the frame DEA scored. This is the list that used to be invisible.

| channel | program | where | source | what it does |
|---|---|---|---|--- |
| `u_selfRotation` | 141 | program #141 | captured | differs between frame 1 and the scored frame 2 ([-0.276, 0.425, 0.074, 0.859] → [-0.275, 0.424, 0.074, 0.86]); held at the scored value |
| `u_nearPositionRadiusList` | 141 | program #141 | captured | differs between frame 1 and the scored frame 2 ([0.132, -0.788, -1.398, 1, 0.827, 1.121, -2.421, 1, 2.183, 1.808, 0.994, 1, 2.372, -0.409, 0.692, 1, 1.092, 2.744, -1.127, 1, 0.181, 2.382, 0.719, 1, -1.038, 0.257, 0.03, 1, 0.387, -1.063, 0.802, 1, -0.795, 1.856, -1.307, 1, 1.071, 0.421, 2.111, 1, 1.691, -1.915, -0.596, 1, -0.789, 1.384, 2.273, 1, -1.889, 2.273, 0.41, 1, -0.734, -0.075, -3.161, 1, -2.191, 0.347, -1.721, 1, -1.348, -1.973, -0.566, 1, -1.599, -1.246, 1.399, 1, 0.19, -2.831, -1.735, 1, -0.531, -0.541, 3.059, 1, 0.175, -3.093, 0.345, 1, -2.566, 0.611, 1.48, 1, -2.958, -0.715, -0.095, 1, -0.111, -2.438, 2.308, 1] → [0.132, -0.784, -1.387, 1, 0.827, 1.12, -2.415, 1, 2.185, 1.815, 0.999, 1, 2.367, -0.408, 0.695, 1, 0.185, 2.39, 0.725, 1, 1.088, 2.749, -1.126, 1, -1.04, 0.27, 0.035, 1, 0.383, -1.054, 0.808, 1, -0.799, 1.862, -1.312, 1, 1.073, 0.427, 2.115, 1, 1.684, -1.918, -0.584, 1, -0.792, 1.387, 2.272, 1, -1.885, 2.289, 0.408, 1, -0.733, -0.075, -3.152, 1, -2.193, 0.349, -1.717, 1, -1.344, -1.97, -0.554, 1, -1.602, -1.236, 1.403, 1, 0.189, -2.823, -1.741, 1, -0.528, -0.536, 3.063, 1, 0.193, -3.081, 0.339, 1, -2.566, 0.623, 1.464, 1, -2.964, -0.72, -0.095, 1, -0.141, -2.435, 2.299, 1]); held at the scored value |
| `u_nearRotationList` | 141 | program #141 | captured | differs between frame 1 and the scored frame 2 ([-0.208, -0.507, 0.233, 0.803, 0.468, 0.445, 0.098, -0.757, -0.516, 0.695, -0.239, 0.441, -0.346, -0.549, -0.026, 0.76, 0.24, 0.022, -0.002, 0.97, 0.702, 0.238, -0.334, 0.583, -0.011, -0.589, 0.365, 0.72, -0.459, -0.637, -0.46, 0.415, -0.444, -0.303, 0.145, 0.83, -0.557, -0.392, 0.65, -0.335, 0.259, 0.116, 0.247, 0.926, -0.359, 0.652, -0.431, -0.511, -0.004, 0.008, -0.148, 0.989, 0.577, -0.637, 0.352, -0.372, -0.408, -0.533, 0.691, 0.269, -0.583, -0.107, 0.379, -0.711, -0.457, -0.296, -0.789, 0.286, 0.302, -0.231, 0.34, 0.86, 0.017, -0.936, -0.228, 0.267, -0.42, -0.293, -0.664, 0.545, 0.856, -0.052, 0.348, -0.38, 0.521, 0.001, -0.107, -0.847, -0.195, 0.68, 0.244, -0.664] → [-0.208, -0.508, 0.233, 0.803, 0.467, 0.443, 0.095, -0.76, -0.519, 0.693, -0.238, 0.44, -0.347, -0.552, -0.028, 0.758, 0.704, 0.238, -0.334, 0.58, 0.243, 0.025, 0.003, 0.97, -0.011, -0.588, 0.364, 0.722, -0.46, -0.638, -0.459, 0.412, -0.442, -0.303, 0.147, 0.832, -0.557, -0.391, 0.65, -0.337, 0.252, 0.112, 0.242, 0.93, -0.358, 0.652, -0.432, -0.51, -0.009, 0.004, -0.157, 0.988, 0.575, -0.636, 0.353, -0.375, -0.405, -0.532, 0.692, 0.272, -0.581, -0.108, 0.378, -0.712, -0.459, -0.297, -0.789, 0.28, 0.309, -0.234, 0.338, 0.858, 0.016, -0.936, -0.227, 0.27, -0.416, -0.296, -0.657, 0.555, 0.854, -0.054, 0.36, -0.371, 0.521, 0.002, -0.109, -0.847, -0.187, 0.694, 0.253, -0.647]); held at the scored value |
| `u_nearColorList` | 141 | program #141 | captured | differs between frame 1 and the scored frame 2 ([1, 1, 1, 0.024, 0.114, 0.984, 0.933, 0.933, 0.933, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 1, 1, 1, 0.616, 0.651, 0.992, 0.024, 0.114, 0.984, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 1, 1, 1, 1, 1, 1, 0.024, 0.114, 0.984, 0.067, 0.067, 0.067, 0.024, 0.114, 0.984, 1, 1, 1, 0.067, 0.067, 0.067, 0.024, 0.114, 0.984, 0.067, 0.067, 0.067, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.024, 0.114, 0.984] → [1, 1, 1, 0.024, 0.114, 0.984, 0.933, 0.933, 0.933, 0.067, 0.067, 0.067, 1, 1, 1, 0.067, 0.067, 0.067, 0.616, 0.651, 0.992, 0.024, 0.114, 0.984, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 1, 1, 1, 1, 1, 1, 0.024, 0.114, 0.984, 0.067, 0.067, 0.067, 0.024, 0.114, 0.984, 1, 1, 1, 0.067, 0.067, 0.067, 0.024, 0.114, 0.984, 0.067, 0.067, 0.067, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.024, 0.114, 0.984]); held at the scored value |
| `u_nearTransparencyLumaList` | 141 | program #141 | captured | differs between frame 1 and the scored frame 2 ([0, 1, 0, 0.186, 1, 0.933, 0, 0.067, 0, 0.067, 0, 1, 1, 0.679, 0, 0.186, 0, 0.067, 0, 0.067, 0, 1, 0, 1, 0, 0.186, 0, 0.067, 0, 0.186, 0, 1, 0, 0.067, 0, 0.186, 0, 0.067, 0, 1, 0, 1, 0, 1, 0, 0.186] → [0, 1, 0, 0.186, 1, 0.933, 0, 0.067, 0, 1, 0, 0.067, 1, 0.679, 0, 0.186, 0, 0.067, 0, 0.067, 0, 1, 0, 1, 0, 0.186, 0, 0.067, 0, 0.186, 0, 1, 0, 0.067, 0, 0.186, 0, 0.067, 0, 1, 0, 1, 0, 1, 0, 0.186]); held at the scored value |
| `u_selfPositionRadius` | 144 | program #144 | captured | differs between frame 1 and the scored frame 2 ([2.183, 1.808, 0.994, 1] → [2.185, 1.815, 0.999, 1]); held at the scored value |
| `u_selfRotation` | 144 | program #144 | captured | differs between frame 1 and the scored frame 2 ([-0.516, 0.695, -0.239, 0.441] → [-0.519, 0.693, -0.238, 0.44]); held at the scored value |
| `u_nearPositionRadiusList` | 144 | program #144 | captured | differs between frame 1 and the scored frame 2 ([0.998, 0.777, -0.377, 1, 1.071, 0.421, 2.111, 1, 0.181, 2.382, 0.719, 1, 2.372, -0.409, 0.692, 1, 1.092, 2.744, -1.127, 1, -0.789, 1.384, 2.273, 1, 0.387, -1.063, 0.802, 1, -1.038, 0.257, 0.03, 1, 0.827, 1.121, -2.421, 1, -0.795, 1.856, -1.307, 1, 1.691, -1.915, -0.596, 1, 0.132, -0.788, -1.398, 1, -1.889, 2.273, 0.41, 1, -0.531, -0.541, 3.059, 1, -1.599, -1.246, 1.399, 1, -2.566, 0.611, 1.48, 1, -0.111, -2.438, 2.308, 1, 0.175, -3.093, 0.345, 1, -2.191, 0.347, -1.721, 1, -1.348, -1.973, -0.566, 1, -0.734, -0.075, -3.161, 1, 0.19, -2.831, -1.735, 1, -2.958, -0.715, -0.095, 1] → [0.999, 0.781, -0.369, 1, 0.185, 2.39, 0.725, 1, 1.073, 0.427, 2.115, 1, 2.367, -0.408, 0.695, 1, 1.088, 2.749, -1.126, 1, -0.792, 1.387, 2.272, 1, 0.383, -1.054, 0.808, 1, -1.04, 0.27, 0.035, 1, 0.827, 1.12, -2.415, 1, -0.799, 1.862, -1.312, 1, 0.132, -0.784, -1.387, 1, 1.684, -1.918, -0.584, 1, -1.885, 2.289, 0.408, 1, -0.528, -0.536, 3.063, 1, -1.602, -1.236, 1.403, 1, -2.566, 0.623, 1.464, 1, -0.141, -2.435, 2.299, 1, 0.193, -3.081, 0.339, 1, -2.193, 0.349, -1.717, 1, -1.344, -1.97, -0.554, 1, -0.733, -0.075, -3.152, 1, 0.189, -2.823, -1.741, 1, -2.964, -0.72, -0.095, 1]); held at the scored value |
| `u_nearRotationList` | 144 | program #144 | captured | differs between frame 1 and the scored frame 2 ([-0.276, 0.425, 0.074, 0.859, -0.557, -0.392, 0.65, -0.335, 0.702, 0.238, -0.334, 0.583, -0.346, -0.549, -0.026, 0.76, 0.24, 0.022, -0.002, 0.97, -0.359, 0.652, -0.431, -0.511, -0.459, -0.637, -0.46, 0.415, -0.011, -0.589, 0.365, 0.72, 0.468, 0.445, 0.098, -0.757, -0.444, -0.303, 0.145, 0.83, 0.259, 0.116, 0.247, 0.926, -0.208, -0.507, 0.233, 0.803, -0.004, 0.008, -0.148, 0.989, 0.017, -0.936, -0.228, 0.267, -0.457, -0.296, -0.789, 0.286, 0.856, -0.052, 0.348, -0.38, -0.195, 0.68, 0.244, -0.664, -0.42, -0.293, -0.664, 0.545, -0.408, -0.533, 0.691, 0.269, -0.583, -0.107, 0.379, -0.711, 0.577, -0.637, 0.352, -0.372, 0.302, -0.231, 0.34, 0.86, 0.521, 0.001, -0.107, -0.847] → [-0.275, 0.424, 0.074, 0.86, 0.704, 0.238, -0.334, 0.58, -0.557, -0.391, 0.65, -0.337, -0.347, -0.552, -0.028, 0.758, 0.243, 0.025, 0.003, 0.97, -0.358, 0.652, -0.432, -0.51, -0.46, -0.638, -0.459, 0.412, -0.011, -0.588, 0.364, 0.722, 0.467, 0.443, 0.095, -0.76, -0.442, -0.303, 0.147, 0.832, -0.208, -0.508, 0.233, 0.803, 0.252, 0.112, 0.242, 0.93, -0.009, 0.004, -0.157, 0.988, 0.016, -0.936, -0.227, 0.27, -0.459, -0.297, -0.789, 0.28, 0.854, -0.054, 0.36, -0.371, -0.187, 0.694, 0.253, -0.647, -0.416, -0.296, -0.657, 0.555, -0.405, -0.532, 0.692, 0.272, -0.581, -0.108, 0.378, -0.712, 0.575, -0.636, 0.353, -0.375, 0.309, -0.234, 0.338, 0.858, 0.521, 0.002, -0.109, -0.847]); held at the scored value |
| `u_nearColorList` | 144 | program #144 | captured | differs between frame 1 and the scored frame 2 ([0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 1, 1, 1, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 1, 1, 1, 0.024, 0.114, 0.984, 0.616, 0.651, 0.992, 0.024, 0.114, 0.984, 0.067, 0.067, 0.067, 1, 1, 1, 1, 1, 1, 0.024, 0.114, 0.984, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 1, 1, 1, 0.024, 0.114, 0.984, 1, 1, 1, 0.024, 0.114, 0.984, 1, 1, 1, 0.067, 0.067, 0.067, 0.024, 0.114, 0.984, 1, 1, 1] → [0.067, 0.067, 0.067, 1, 1, 1, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 1, 1, 1, 0.024, 0.114, 0.984, 0.616, 0.651, 0.992, 0.024, 0.114, 0.984, 0.067, 0.067, 0.067, 1, 1, 1, 1, 1, 1, 0.024, 0.114, 0.984, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 1, 1, 1, 0.024, 0.114, 0.984, 1, 1, 1, 0.024, 0.114, 0.984, 1, 1, 1, 0.067, 0.067, 0.067, 0.024, 0.114, 0.984, 1, 1, 1]); held at the scored value |
| `u_nearTransparencyLumaList` | 144 | program #144 | captured | differs between frame 1 and the scored frame 2 ([0, 0.067, 0, 0.067, 0, 1, 0, 0.067, 0, 0.067, 0, 1, 0, 0.186, 1, 0.679, 0, 0.186, 0, 0.067, 0, 1, 0, 1, 0, 0.186, 0, 0.067, 0, 0.067, 0, 1, 0, 0.186, 0, 1, 0, 0.186, 0, 1, 0, 0.067, 0, 0.186, 0, 1] → [0, 0.067, 0, 1, 0, 0.067, 0, 0.067, 0, 0.067, 0, 1, 0, 0.186, 1, 0.679, 0, 0.186, 0, 0.067, 0, 1, 0, 1, 0, 0.186, 0, 0.067, 0, 0.067, 0, 1, 0, 0.186, 0, 1, 0, 0.186, 0, 1, 0, 0.067, 0, 0.186, 0, 1]); held at the scored value |
| `u_selfPositionRadius` | 153 | program #153 | captured | differs between frame 1 and the scored frame 2 ([2.183, 1.808, 0.994, 1] → [2.185, 1.815, 0.999, 1]); held at the scored value |
| `u_selfRotation` | 153 | program #153 | captured | differs between frame 1 and the scored frame 2 ([-0.516, 0.695, -0.239, 0.441] → [-0.519, 0.693, -0.238, 0.44]); held at the scored value |
| `u_nearPositionRadiusList` | 153 | program #153 | captured | differs between frame 1 and the scored frame 2 ([0.998, 0.777, -0.377, 1, 1.071, 0.421, 2.111, 1, 0.181, 2.382, 0.719, 1, 2.372, -0.409, 0.692, 1, 1.092, 2.744, -1.127, 1, -0.789, 1.384, 2.273, 1, 0.387, -1.063, 0.802, 1, -1.038, 0.257, 0.03, 1, 0.827, 1.121, -2.421, 1, -0.795, 1.856, -1.307, 1, 1.691, -1.915, -0.596, 1, 0.132, -0.788, -1.398, 1, -1.889, 2.273, 0.41, 1, -0.531, -0.541, 3.059, 1, -1.599, -1.246, 1.399, 1, -2.566, 0.611, 1.48, 1, -0.111, -2.438, 2.308, 1, 0.175, -3.093, 0.345, 1, -2.191, 0.347, -1.721, 1, -1.348, -1.973, -0.566, 1, -0.734, -0.075, -3.161, 1, 0.19, -2.831, -1.735, 1, -2.958, -0.715, -0.095, 1] → [0.999, 0.781, -0.369, 1, 0.185, 2.39, 0.725, 1, 1.073, 0.427, 2.115, 1, 2.367, -0.408, 0.695, 1, 1.088, 2.749, -1.126, 1, -0.792, 1.387, 2.272, 1, 0.383, -1.054, 0.808, 1, -1.04, 0.27, 0.035, 1, 0.827, 1.12, -2.415, 1, -0.799, 1.862, -1.312, 1, 0.132, -0.784, -1.387, 1, 1.684, -1.918, -0.584, 1, -1.885, 2.289, 0.408, 1, -0.528, -0.536, 3.063, 1, -1.602, -1.236, 1.403, 1, -2.566, 0.623, 1.464, 1, -0.141, -2.435, 2.299, 1, 0.193, -3.081, 0.339, 1, -2.193, 0.349, -1.717, 1, -1.344, -1.97, -0.554, 1, -0.733, -0.075, -3.152, 1, 0.189, -2.823, -1.741, 1, -2.964, -0.72, -0.095, 1]); held at the scored value |
| `u_nearRotationList` | 153 | program #153 | captured | differs between frame 1 and the scored frame 2 ([-0.276, 0.425, 0.074, 0.859, -0.557, -0.392, 0.65, -0.335, 0.702, 0.238, -0.334, 0.583, -0.346, -0.549, -0.026, 0.76, 0.24, 0.022, -0.002, 0.97, -0.359, 0.652, -0.431, -0.511, -0.459, -0.637, -0.46, 0.415, -0.011, -0.589, 0.365, 0.72, 0.468, 0.445, 0.098, -0.757, -0.444, -0.303, 0.145, 0.83, 0.259, 0.116, 0.247, 0.926, -0.208, -0.507, 0.233, 0.803, -0.004, 0.008, -0.148, 0.989, 0.017, -0.936, -0.228, 0.267, -0.457, -0.296, -0.789, 0.286, 0.856, -0.052, 0.348, -0.38, -0.195, 0.68, 0.244, -0.664, -0.42, -0.293, -0.664, 0.545, -0.408, -0.533, 0.691, 0.269, -0.583, -0.107, 0.379, -0.711, 0.577, -0.637, 0.352, -0.372, 0.302, -0.231, 0.34, 0.86, 0.521, 0.001, -0.107, -0.847] → [-0.275, 0.424, 0.074, 0.86, 0.704, 0.238, -0.334, 0.58, -0.557, -0.391, 0.65, -0.337, -0.347, -0.552, -0.028, 0.758, 0.243, 0.025, 0.003, 0.97, -0.358, 0.652, -0.432, -0.51, -0.46, -0.638, -0.459, 0.412, -0.011, -0.588, 0.364, 0.722, 0.467, 0.443, 0.095, -0.76, -0.442, -0.303, 0.147, 0.832, -0.208, -0.508, 0.233, 0.803, 0.252, 0.112, 0.242, 0.93, -0.009, 0.004, -0.157, 0.988, 0.016, -0.936, -0.227, 0.27, -0.459, -0.297, -0.789, 0.28, 0.854, -0.054, 0.36, -0.371, -0.187, 0.694, 0.253, -0.647, -0.416, -0.296, -0.657, 0.555, -0.405, -0.532, 0.692, 0.272, -0.581, -0.108, 0.378, -0.712, 0.575, -0.636, 0.353, -0.375, 0.309, -0.234, 0.338, 0.858, 0.521, 0.002, -0.109, -0.847]); held at the scored value |
| `u_nearColorList` | 153 | program #153 | captured | differs between frame 1 and the scored frame 2 ([0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 1, 1, 1, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 1, 1, 1, 0.024, 0.114, 0.984, 0.616, 0.651, 0.992, 0.024, 0.114, 0.984, 0.067, 0.067, 0.067, 1, 1, 1, 1, 1, 1, 0.024, 0.114, 0.984, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 1, 1, 1, 0.024, 0.114, 0.984, 1, 1, 1, 0.024, 0.114, 0.984, 1, 1, 1, 0.067, 0.067, 0.067, 0.024, 0.114, 0.984, 1, 1, 1] → [0.067, 0.067, 0.067, 1, 1, 1, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 1, 1, 1, 0.024, 0.114, 0.984, 0.616, 0.651, 0.992, 0.024, 0.114, 0.984, 0.067, 0.067, 0.067, 1, 1, 1, 1, 1, 1, 0.024, 0.114, 0.984, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 1, 1, 1, 0.024, 0.114, 0.984, 1, 1, 1, 0.024, 0.114, 0.984, 1, 1, 1, 0.067, 0.067, 0.067, 0.024, 0.114, 0.984, 1, 1, 1]); held at the scored value |
| `u_nearTransparencyLumaList` | 153 | program #153 | captured | differs between frame 1 and the scored frame 2 ([0, 0.067, 0, 0.067, 0, 1, 0, 0.067, 0, 0.067, 0, 1, 0, 0.186, 1, 0.679, 0, 0.186, 0, 0.067, 0, 1, 0, 1, 0, 0.186, 0, 0.067, 0, 0.067, 0, 1, 0, 0.186, 0, 1, 0, 0.186, 0, 1, 0, 0.067, 0, 0.186, 0, 1] → [0, 0.067, 0, 1, 0, 0.067, 0, 0.067, 0, 0.067, 0, 1, 0, 0.186, 1, 0.679, 0, 0.186, 0, 0.067, 0, 1, 0, 1, 0, 0.186, 0, 0.067, 0, 0.067, 0, 1, 0, 0.186, 0, 1, 0, 0.186, 0, 1, 0, 0.067, 0, 0.186, 0, 1]); held at the scored value |

## Animated (0)

Nothing moves on its own: the kit is the scored frame (no clock, ramp, input or matrix channel was found).

## Looping ramps (0)

No ramp repeats: each one plays once and holds its last value.

## Matrix time tape (68)

Camera and model matrices recorded over time and played on the kit's clock (measured: the live trace's own series; captured: the recording's timed frames). The recorded matrix anchors each channel, so the scored frame is unchanged.

| channel | program | where | source | what it does |
|---|---|---|---|--- |
| `viewMatrix` | 141 | program #141 | measured | view matrix of camera 1 over 31 samples from the recorded moment (88.4 s), 4x4, fit 0.959 |
| `viewMatrix` | 144 | program #144 | measured | view matrix of camera 1 over 31 samples from the recorded moment (88.4 s), 4x4, fit 0.959 |
| `viewMatrix` | 153 | program #153 | measured | view matrix of camera 1 over 31 samples from the recorded moment (88.4 s), 4x4, fit 0.959 |
| `modelMatrix` | 138 | program #138 | captured | model matrix of draw 5 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 138 | program #138 | captured | model matrix of draw 6 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 138 | program #138 | captured | model matrix of draw 7 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 138 | program #138 | captured | model matrix of draw 8 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 138 | program #138 | captured | model matrix of draw 9 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 138 | program #138 | captured | model matrix of draw 10 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 138 | program #138 | captured | model matrix of draw 11 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 138 | program #138 | captured | model matrix of draw 12 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 138 | program #138 | captured | model matrix of draw 13 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 138 | program #138 | captured | model matrix of draw 14 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 138 | program #138 | captured | model matrix of draw 15 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 138 | program #138 | captured | model matrix of draw 16 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 138 | program #138 | captured | model matrix of draw 17 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 138 | program #138 | captured | model matrix of draw 18 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 138 | program #138 | captured | model matrix of draw 19 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 138 | program #138 | captured | model matrix of draw 20 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 138 | program #138 | captured | model matrix of draw 21 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 138 | program #138 | captured | model matrix of draw 22 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 138 | program #138 | captured | model matrix of draw 23 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 138 | program #138 | captured | model matrix of draw 24 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 138 | program #138 | captured | model matrix of draw 25 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 138 | program #138 | captured | model matrix of draw 26 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 140 | program #140 | captured | model matrix of draw 27 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 140 | program #140 | captured | model matrix of draw 28 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | captured | model matrix of draw 29 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | captured | model matrix of draw 30 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | captured | model matrix of draw 31 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | captured | model matrix of draw 32 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | captured | model matrix of draw 33 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | captured | model matrix of draw 34 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | captured | model matrix of draw 35 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | captured | model matrix of draw 36 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | captured | model matrix of draw 37 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | captured | model matrix of draw 38 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | captured | model matrix of draw 39 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 144 | program #144 | captured | model matrix of draw 41 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 153 | program #153 | captured | model matrix of draw 51 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | captured | model matrix of draw 52 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | captured | model matrix of draw 53 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | captured | model matrix of draw 54 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | captured | model matrix of draw 55 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | captured | model matrix of draw 56 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 144 | program #144 | captured | model matrix of draw 58 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 153 | program #153 | captured | model matrix of draw 68 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | captured | model matrix of draw 69 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | captured | model matrix of draw 70 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | captured | model matrix of draw 71 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | captured | model matrix of draw 72 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | captured | model matrix of draw 73 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | captured | model matrix of draw 74 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 141 | program #141 | measured | model matrix of draw 2 in its program over 26 samples from the recorded moment (71.1 s), 4x4, fit 0.981 |
| `modelMatrix` | 141 | program #141 | measured | model matrix of draw 8 in its program over 26 samples from the recorded moment (71.1 s), 4x4, fit 0.953 |
| `modelMatrix` | 141 | program #141 | measured | model matrix of draw 11 in its program over 26 samples from the recorded moment (71.1 s), 4x4, fit 0.942 |
| `modelMatrix` | 141 | program #141 | measured | model matrix of draw 15 in its program over 26 samples from the recorded moment (71.1 s), 4x4, fit 0.971 |
| `modelMatrix` | 141 | program #141 | measured | model matrix of draw 4 in its program over 2 samples from the recorded moment (3.2 s), 4x4, fit 0.953 |
| `modelMatrix` | 141 | program #141 | measured | model matrix of draw 8 in its program over 2 samples from the recorded moment (3.2 s), 4x4, fit 0.955 |
| `modelMatrix` | 141 | program #141 | measured | model matrix of draw 9 in its program over 2 samples from the recorded moment (3.2 s), 4x4, fit 0.976 |
| `viewMatrix` | 138 | program #138 | measured | view matrix of camera 0 over 31 samples from the recorded moment (88.4 s), 4x4, fit 0.959; the same camera as program #1, which draws it in a space one translation away: carried so both move together |
| `viewMatrix` | 140 | program #140 | measured | view matrix of camera 0 over 31 samples from the recorded moment (88.4 s), 4x4, fit 0.959; the same camera as program #1, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 138 | program #138 | measured | model matrix of draw 14 in its program over 26 samples from the recorded moment (71.1 s), 4x4, fit 0.981; the same object as program #141, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 138 | program #138 | measured | model matrix of draw 1 in its program over 26 samples from the recorded moment (71.1 s), 4x4, fit 0.953; the same object as program #141, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 138 | program #138 | measured | model matrix of draw 2 in its program over 26 samples from the recorded moment (71.1 s), 4x4, fit 0.942; the same object as program #141, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 138 | program #138 | measured | model matrix of draw 3 in its program over 26 samples from the recorded moment (71.1 s), 4x4, fit 0.971; the same object as program #141, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 138 | program #138 | measured | model matrix of draw 9 in its program over 2 samples from the recorded moment (3.2 s), 4x4, fit 0.953; the same object as program #141, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 138 | program #138 | measured | model matrix of draw 13 in its program over 2 samples from the recorded moment (3.2 s), 4x4, fit 0.976; the same object as program #141, which draws it in a space one translation away: carried so both move together |

## Per-draw time tape (1)

A uniform a site sets once per draw (one value per object: a shape's own position and rotation, its neighbours' lists) carries a different value in every draw, so one series over the program would sweep through every object's value. Each draw ordinal inside its program has its own measured series here, matched to the recorded draw whose value it comes nearest, so every object moves the way the site moved it. A draw the trace did not see there keeps the recorded value.

| channel | program | where | source | what it does |
|---|---|---|---|--- |
| `u_selfPositionRadius` | 141 | program #141 | measured | per draw: 2 draws (of 20) each with its own measured series, 4 components, over 102.2 s from the recorded moment; each draw's recorded value is the anchor |

## Live feedback (1)

A feedback loop runs forward on the kit's live render targets every frame, and its pointer uniforms follow the live pointer; with no pointer movement yet it keeps the recorded values (the scored picture).

| channel | program | where | source | what it does |
|---|---|---|---|--- |
| `pass 38 (pingpong)` | 120 | program #120 | measured | ping-pong between framebuffers 169 and 199, 2 uniform(s) move per frame; runs live on the live targets, its pointer uniforms follow the live pointer |

## Live inputs (2)

| channel | program | where | source | what it does |
|---|---|---|---|--- |
| `u_viewportResolution.0` | 155 | program #155 | decoded | viewport (width): value = recorded + 1 x (live − recorded) |
| `u_viewportResolution.1` | 155 | program #155 | decoded | viewport (height): value = recorded + 1 x (live − recorded) |

---

Source: `pipeline.json` of this run (frames, `ramps`, `matrixTape`, `feedback`, `clocks`, `inputs`, `tape`, `scroll`, `domBoxes`), read back after the kit was built.
