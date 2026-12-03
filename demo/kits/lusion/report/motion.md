# Motion: what the kit moves and what it holds

- site: https://lusion.co · kit: react · 2 recorded frame(s)
- **19** held at the scored frame · 0 clock(s) · 0 ramp(s) (0 looping) · **54** matrix channel(s) on the time tape · 0 per-draw channel(s) · 1 live feedback pass(es) · 241 live input(s) · pointer tape 0 frame(s) · scroll tape 0 stop(s)
- every value says where it came from: **captured** (the recording), **measured** (a second load of the page, or computed from samples), **decoded** (the site's own code), **glue** (DEA's wiring).

## Held at the scored frame (19)

These differ between the recorded frames and nothing in the kit moves them: they keep the value of the frame DEA scored. This is the list that used to be invisible.

| channel | program | where | source | what it does |
|---|---|---|---|--- |
| `viewMatrix` | 176 | program #176 | captured | the camera moved between frame 1 and the scored frame 2; no matrix channel covers it, so it is held |
| `viewMatrix` | 178 | program #178 | captured | the camera moved between frame 1 and the scored frame 2; no matrix channel covers it, so it is held |
| `viewMatrix` | 179 | program #179 | captured | the camera moved between frame 1 and the scored frame 2; no matrix channel covers it, so it is held |
| `u_selfPositionRadius` | 179 | program #179 | captured | differs between frame 1 and the scored frame 2 ([-1.321, 2.995, -0.385, 1] → [-1.177, 3.076, -0.332, 1]); held at the scored value |
| `u_selfRotation` | 179 | program #179 | captured | differs between frame 1 and the scored frame 2 ([-0.235, 0.454, -0.533, 0.674] → [-0.157, 0.499, -0.589, 0.616]); held at the scored value |
| `u_nearPositionRadiusList` | 179 | program #179 | captured | differs between frame 1 and the scored frame 2 ([-2.922, 2.259, -1.465, 1, -1.98, 2.061, 1.378, 1, -1.006, 0.923, -0.227, 1, 0.833, 2.847, -0.735, 1, 0.08, 2.172, 1.088, 1, 0.875, 1.295, -2.156, 1, -2.817, -0.101, 0.01, 1, 1.751, 1.005, -0.32, 1, -1.606, -0.345, 1.705, 1, 0.455, -0.073, 1.776, 1, -0.947, -0.934, -2.276, 1, 1.038, -0.67, -1.575, 1, 0.405, -1.476, 0.265, 1, 2.408, 0.611, 1.767, 1, 3.159, -0.531, -0.078, 1, 0.136, -2.518, -1.449, 1, 2.09, -1.472, 1.493, 1, 0.238, -2.28, 2.184, 1, 2.149, -2.241, -0.743, 1, 1.267, -3.59, 0.573, 1, -0.367, -4.282, -0.515, 1, -0.96, -7.74, 0.882, 1, 0.089, -7.999, 2.662, 1] → [0.834, 2.859, -0.731, 1, -2.803, 2.318, -1.391, 1, -1.916, 2.084, 1.361, 1, -0.969, 0.981, -0.221, 1, 0.153, 2.176, 1.118, 1, 0.997, 1.329, -2.183, 1, -2.786, -0.046, -0.015, 1, 1.852, 1.05, -0.31, 1, -1.52, -0.294, 1.619, 1, 0.537, -0.083, 1.796, 1, -0.951, -0.868, -2.238, 1, 1.035, -0.65, -1.548, 1, 0.39, -1.446, 0.24, 1, 2.47, 0.633, 1.764, 1, 3.191, -0.539, -0.047, 1, 0.143, -2.492, -1.501, 1, 2.056, -1.441, 1.493, 1, 0.183, -2.219, 2.173, 1, 2.159, -2.221, -0.747, 1, 1.29, -3.522, 0.613, 1, -0.365, -4.208, -0.454, 1, -0.951, -7.656, 0.819, 1, 0.177, -7.935, 2.549, 1]); held at the scored value |
| `u_nearRotationList` | 179 | program #179 | captured | differs between frame 1 and the scored frame 2 ([0.023, -0.417, -0.651, 0.634, -0.012, 0.077, -0.995, -0.07, -0.111, -0.662, 0.168, 0.722, 0.422, 0.045, -0.042, 0.905, 0.662, 0.184, -0.386, 0.616, 0.32, 0.482, 0.597, -0.556, 0.379, -0.271, 0.257, -0.847, -0.223, 0.333, -0.111, 0.91, 0.407, 0.101, -0.486, -0.767, -0.753, -0.463, 0.429, -0.184, 0.677, -0.028, 0.592, 0.436, -0.215, -0.769, 0.286, 0.529, -0.448, -0.464, -0.595, 0.48, -0.294, 0.151, -0.303, -0.894, 0.529, -0.356, 0.203, -0.743, 0.04, -0.129, 0.26, 0.956, -0.2, -0.716, -0.665, 0.066, -0.312, 0.532, 0.122, -0.777, 0.234, -0.025, 0.284, 0.929, -0.29, -0.404, 0.352, 0.793, 0.556, -0.214, -0.803, -0.024, 0.072, -0.167, 0.633, -0.753, 0.105, 0.742, -0.641, 0.163] → [0.426, 0.045, -0.04, 0.902, 0.009, -0.366, -0.745, 0.558, -0.022, 0.06, -0.991, -0.117, -0.122, -0.661, 0.15, 0.725, 0.668, 0.176, -0.415, 0.592, 0.296, 0.502, 0.639, -0.502, 0.364, -0.271, 0.294, -0.841, -0.219, 0.329, -0.116, 0.911, 0.416, 0.086, -0.48, -0.767, -0.74, -0.469, 0.452, -0.171, 0.691, -0.044, 0.58, 0.429, -0.209, -0.775, 0.284, 0.525, -0.447, -0.46, -0.597, 0.482, -0.294, 0.132, -0.301, -0.898, 0.526, -0.34, 0.218, -0.749, 0.06, -0.135, 0.261, 0.954, -0.192, -0.723, -0.661, 0.057, -0.283, 0.564, 0.121, -0.766, 0.24, -0.023, 0.297, 0.924, -0.303, -0.408, 0.396, 0.765, 0.555, -0.243, -0.796, 0.002, 0.004, -0.211, 0.612, -0.762, -0.019, 0.862, -0.466, 0.198]); held at the scored value |
| `u_nearColorList` | 179 | program #179 | captured | differs between frame 1 and the scored frame 2 ([0.024, 0.114, 0.984, 1, 1, 1, 0.616, 0.651, 0.992, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 0.024, 0.114, 0.984, 1, 1, 1, 0.067, 0.067, 0.067, 1, 1, 1, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 1, 1, 1, 0.024, 0.114, 0.984, 1, 1, 1, 0.933, 0.933, 0.933, 0.024, 0.114, 0.984, 0.067, 0.067, 0.067, 0.024, 0.114, 0.984, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067] → [0.067, 0.067, 0.067, 0.024, 0.114, 0.984, 1, 1, 1, 0.616, 0.651, 0.992, 0.067, 0.067, 0.067, 0.024, 0.114, 0.984, 1, 1, 1, 0.067, 0.067, 0.067, 1, 1, 1, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 1, 1, 1, 0.024, 0.114, 0.984, 1, 1, 1, 0.933, 0.933, 0.933, 0.024, 0.114, 0.984, 0.067, 0.067, 0.067, 0.024, 0.114, 0.984, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067]); held at the scored value |
| `u_nearTransparencyLumaList` | 179 | program #179 | captured | differs between frame 1 and the scored frame 2 ([0, 0.186, 0, 1, 1, 0.679, 0, 0.067, 0, 0.067, 0, 0.186, 0, 1, 0, 0.067, 0, 1, 0, 0.067, 0, 0.067, 0, 1, 0, 0.186, 0, 1, 1, 0.933, 0, 0.186, 0, 0.067, 0, 0.186, 0, 1, 0, 1, 0, 1, 0, 0.067, 0, 0.067] → [0, 0.067, 0, 0.186, 0, 1, 1, 0.679, 0, 0.067, 0, 0.186, 0, 1, 0, 0.067, 0, 1, 0, 0.067, 0, 0.067, 0, 1, 0, 0.186, 0, 1, 1, 0.933, 0, 0.186, 0, 0.067, 0, 0.186, 0, 1, 0, 1, 0, 1, 0, 0.067, 0, 0.067]); held at the scored value |
| `viewMatrix` | 182 | program #182 | captured | the camera moved between frame 1 and the scored frame 2; no matrix channel covers it, so it is held |
| `viewMatrix` | 191 | program #191 | captured | the camera moved between frame 1 and the scored frame 2; no matrix channel covers it, so it is held |
| `u_selfPositionRadius` | 182 | program #182 | captured | differs between frame 1 and the scored frame 2 ([3.159, -0.531, -0.078, 1] → [3.191, -0.539, -0.047, 1]); held at the scored value |
| `u_selfRotation` | 182 | program #182 | captured | differs between frame 1 and the scored frame 2 ([0.529, -0.356, 0.203, -0.743] → [0.526, -0.34, 0.218, -0.749]); held at the scored value |
| `u_nearPositionRadiusList` | 182 | program #182 | captured | differs between frame 1 and the scored frame 2 ([2.149, -2.241, -0.743, 1, 1.751, 1.005, -0.32, 1, 2.09, -1.472, 1.493, 1, 2.408, 0.611, 1.767, 1, 1.038, -0.67, -1.575, 1, 0.405, -1.476, 0.265, 1, 0.455, -0.073, 1.776, 1, 0.875, 1.295, -2.156, 1, 1.267, -3.59, 0.573, 1, 0.136, -2.518, -1.449, 1, 0.238, -2.28, 2.184, 1, 0.833, 2.847, -0.735, 1, 0.08, 2.172, 1.088, 1, -1.006, 0.923, -0.227, 1, -0.947, -0.934, -2.276, 1, -1.606, -0.345, 1.705, 1, -0.367, -4.282, -0.515, 1, -1.321, 2.995, -0.385, 1, -1.98, 2.061, 1.378, 1, -2.817, -0.101, 0.01, 1, -2.922, 2.259, -1.465, 1, -0.96, -7.74, 0.882, 1, 0.089, -7.999, 2.662, 1] → [2.159, -2.221, -0.747, 1, 1.852, 1.05, -0.31, 1, 2.056, -1.441, 1.493, 1, 2.47, 0.633, 1.764, 1, 1.035, -0.65, -1.548, 1, 0.39, -1.446, 0.24, 1, 0.537, -0.083, 1.796, 1, 0.997, 1.329, -2.183, 1, 1.29, -3.522, 0.613, 1, 0.143, -2.492, -1.501, 1, 0.183, -2.219, 2.173, 1, 0.834, 2.859, -0.731, 1, 0.153, 2.176, 1.118, 1, -0.969, 0.981, -0.221, 1, -0.951, -0.868, -2.238, 1, -1.52, -0.294, 1.619, 1, -0.365, -4.208, -0.454, 1, -1.177, 3.076, -0.332, 1, -1.916, 2.084, 1.361, 1, -2.786, -0.046, -0.015, 1, -2.803, 2.318, -1.391, 1, -0.951, -7.656, 0.819, 1, 0.177, -7.935, 2.549, 1]); held at the scored value |
| `u_nearRotationList` | 182 | program #182 | captured | differs between frame 1 and the scored frame 2 ([0.234, -0.025, 0.284, 0.929, -0.223, 0.333, -0.111, 0.91, -0.2, -0.716, -0.665, 0.066, -0.294, 0.151, -0.303, -0.894, -0.215, -0.769, 0.286, 0.529, -0.448, -0.464, -0.595, 0.48, -0.753, -0.463, 0.429, -0.184, 0.32, 0.482, 0.597, -0.556, -0.29, -0.404, 0.352, 0.793, 0.04, -0.129, 0.26, 0.956, -0.312, 0.532, 0.122, -0.777, 0.422, 0.045, -0.042, 0.905, 0.662, 0.184, -0.386, 0.616, -0.111, -0.662, 0.168, 0.722, 0.677, -0.028, 0.592, 0.436, 0.407, 0.101, -0.486, -0.767, 0.556, -0.214, -0.803, -0.024, -0.235, 0.454, -0.533, 0.674, -0.012, 0.077, -0.995, -0.07, 0.379, -0.271, 0.257, -0.847, 0.023, -0.417, -0.651, 0.634, 0.072, -0.167, 0.633, -0.753, 0.105, 0.742, -0.641, 0.163] → [0.24, -0.023, 0.297, 0.924, -0.219, 0.329, -0.116, 0.911, -0.192, -0.723, -0.661, 0.057, -0.294, 0.132, -0.301, -0.898, -0.209, -0.775, 0.284, 0.525, -0.447, -0.46, -0.597, 0.482, -0.74, -0.469, 0.452, -0.171, 0.296, 0.502, 0.639, -0.502, -0.303, -0.408, 0.396, 0.765, 0.06, -0.135, 0.261, 0.954, -0.283, 0.564, 0.121, -0.766, 0.426, 0.045, -0.04, 0.902, 0.668, 0.176, -0.415, 0.592, -0.122, -0.661, 0.15, 0.725, 0.691, -0.044, 0.58, 0.429, 0.416, 0.086, -0.48, -0.767, 0.555, -0.243, -0.796, 0.002, -0.157, 0.499, -0.589, 0.616, -0.022, 0.06, -0.991, -0.117, 0.364, -0.271, 0.294, -0.841, 0.009, -0.366, -0.745, 0.558, 0.004, -0.211, 0.612, -0.762, -0.019, 0.862, -0.466, 0.198]); held at the scored value |
| `u_selfPositionRadius` | 191 | program #191 | captured | differs between frame 1 and the scored frame 2 ([3.159, -0.531, -0.078, 1] → [3.191, -0.539, -0.047, 1]); held at the scored value |
| `u_selfRotation` | 191 | program #191 | captured | differs between frame 1 and the scored frame 2 ([0.529, -0.356, 0.203, -0.743] → [0.526, -0.34, 0.218, -0.749]); held at the scored value |
| `u_nearPositionRadiusList` | 191 | program #191 | captured | differs between frame 1 and the scored frame 2 ([2.149, -2.241, -0.743, 1, 1.751, 1.005, -0.32, 1, 2.09, -1.472, 1.493, 1, 2.408, 0.611, 1.767, 1, 1.038, -0.67, -1.575, 1, 0.405, -1.476, 0.265, 1, 0.455, -0.073, 1.776, 1, 0.875, 1.295, -2.156, 1, 1.267, -3.59, 0.573, 1, 0.136, -2.518, -1.449, 1, 0.238, -2.28, 2.184, 1, 0.833, 2.847, -0.735, 1, 0.08, 2.172, 1.088, 1, -1.006, 0.923, -0.227, 1, -0.947, -0.934, -2.276, 1, -1.606, -0.345, 1.705, 1, -0.367, -4.282, -0.515, 1, -1.321, 2.995, -0.385, 1, -1.98, 2.061, 1.378, 1, -2.817, -0.101, 0.01, 1, -2.922, 2.259, -1.465, 1, -0.96, -7.74, 0.882, 1, 0.089, -7.999, 2.662, 1] → [2.159, -2.221, -0.747, 1, 1.852, 1.05, -0.31, 1, 2.056, -1.441, 1.493, 1, 2.47, 0.633, 1.764, 1, 1.035, -0.65, -1.548, 1, 0.39, -1.446, 0.24, 1, 0.537, -0.083, 1.796, 1, 0.997, 1.329, -2.183, 1, 1.29, -3.522, 0.613, 1, 0.143, -2.492, -1.501, 1, 0.183, -2.219, 2.173, 1, 0.834, 2.859, -0.731, 1, 0.153, 2.176, 1.118, 1, -0.969, 0.981, -0.221, 1, -0.951, -0.868, -2.238, 1, -1.52, -0.294, 1.619, 1, -0.365, -4.208, -0.454, 1, -1.177, 3.076, -0.332, 1, -1.916, 2.084, 1.361, 1, -2.786, -0.046, -0.015, 1, -2.803, 2.318, -1.391, 1, -0.951, -7.656, 0.819, 1, 0.177, -7.935, 2.549, 1]); held at the scored value |
| `u_nearRotationList` | 191 | program #191 | captured | differs between frame 1 and the scored frame 2 ([0.234, -0.025, 0.284, 0.929, -0.223, 0.333, -0.111, 0.91, -0.2, -0.716, -0.665, 0.066, -0.294, 0.151, -0.303, -0.894, -0.215, -0.769, 0.286, 0.529, -0.448, -0.464, -0.595, 0.48, -0.753, -0.463, 0.429, -0.184, 0.32, 0.482, 0.597, -0.556, -0.29, -0.404, 0.352, 0.793, 0.04, -0.129, 0.26, 0.956, -0.312, 0.532, 0.122, -0.777, 0.422, 0.045, -0.042, 0.905, 0.662, 0.184, -0.386, 0.616, -0.111, -0.662, 0.168, 0.722, 0.677, -0.028, 0.592, 0.436, 0.407, 0.101, -0.486, -0.767, 0.556, -0.214, -0.803, -0.024, -0.235, 0.454, -0.533, 0.674, -0.012, 0.077, -0.995, -0.07, 0.379, -0.271, 0.257, -0.847, 0.023, -0.417, -0.651, 0.634, 0.072, -0.167, 0.633, -0.753, 0.105, 0.742, -0.641, 0.163] → [0.24, -0.023, 0.297, 0.924, -0.219, 0.329, -0.116, 0.911, -0.192, -0.723, -0.661, 0.057, -0.294, 0.132, -0.301, -0.898, -0.209, -0.775, 0.284, 0.525, -0.447, -0.46, -0.597, 0.482, -0.74, -0.469, 0.452, -0.171, 0.296, 0.502, 0.639, -0.502, -0.303, -0.408, 0.396, 0.765, 0.06, -0.135, 0.261, 0.954, -0.283, 0.564, 0.121, -0.766, 0.426, 0.045, -0.04, 0.902, 0.668, 0.176, -0.415, 0.592, -0.122, -0.661, 0.15, 0.725, 0.691, -0.044, 0.58, 0.429, 0.416, 0.086, -0.48, -0.767, 0.555, -0.243, -0.796, 0.002, -0.157, 0.499, -0.589, 0.616, -0.022, 0.06, -0.991, -0.117, 0.364, -0.271, 0.294, -0.841, 0.009, -0.366, -0.745, 0.558, 0.004, -0.211, 0.612, -0.762, -0.019, 0.862, -0.466, 0.198]); held at the scored value |

## Animated (0)

Nothing moves on its own: the kit is the scored frame (no clock, ramp, input or matrix channel was found).

## Looping ramps (0)

No ramp repeats: each one plays once and holds its last value.

## Matrix time tape (54)

Camera and model matrices recorded over time and played on the kit's clock (measured: the live trace's own series; captured: the recording's timed frames). The recorded matrix anchors each channel, so the scored frame is unchanged.

| channel | program | where | source | what it does |
|---|---|---|---|--- |
| `projectionMatrix` | 176 | program #176 | captured | projection matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `projectionMatrix` | 178 | program #178 | captured | projection matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `projectionMatrix` | 179 | program #179 | captured | projection matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `projectionMatrix` | 182 | program #182 | captured | projection matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `projectionMatrix` | 191 | program #191 | captured | projection matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 176 | program #176 | captured | model matrix of draw 5 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 176 | program #176 | captured | model matrix of draw 6 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 176 | program #176 | captured | model matrix of draw 7 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 176 | program #176 | captured | model matrix of draw 8 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 176 | program #176 | captured | model matrix of draw 9 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 176 | program #176 | captured | model matrix of draw 10 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 176 | program #176 | captured | model matrix of draw 11 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 176 | program #176 | captured | model matrix of draw 12 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 176 | program #176 | captured | model matrix of draw 13 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 176 | program #176 | captured | model matrix of draw 14 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 176 | program #176 | captured | model matrix of draw 15 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 176 | program #176 | captured | model matrix of draw 16 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 176 | program #176 | captured | model matrix of draw 17 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 176 | program #176 | captured | model matrix of draw 18 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 176 | program #176 | captured | model matrix of draw 19 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 176 | program #176 | captured | model matrix of draw 20 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 176 | program #176 | captured | model matrix of draw 21 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 176 | program #176 | captured | model matrix of draw 22 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 178 | program #178 | captured | model matrix of draw 23 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 178 | program #178 | captured | model matrix of draw 24 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | captured | model matrix of draw 25 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | captured | model matrix of draw 26 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | captured | model matrix of draw 27 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | captured | model matrix of draw 28 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | captured | model matrix of draw 29 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | captured | model matrix of draw 30 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | captured | model matrix of draw 31 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | captured | model matrix of draw 32 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | captured | model matrix of draw 33 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | captured | model matrix of draw 34 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 182 | program #182 | captured | model matrix of draw 36 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 191 | program #191 | captured | model matrix of draw 46 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 182 | program #182 | captured | model matrix of draw 48 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 191 | program #191 | captured | model matrix of draw 58 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | captured | model matrix of draw 59 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | captured | model matrix of draw 60 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | captured | model matrix of draw 61 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | captured | model matrix of draw 62 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | captured | model matrix of draw 63 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | captured | model matrix of draw 64 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | captured | model matrix of draw 65 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | captured | model matrix of draw 66 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | captured | model matrix of draw 67 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | captured | model matrix of draw 68 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | captured | model matrix of draw 69 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | captured | model matrix of draw 70 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 179 | program #179 | measured | model matrix of draw 7 in its program over 9 samples from the recorded moment (22.2 s), 4x4, fit 0.989 |
| `modelMatrix` | 179 | program #179 | measured | model matrix of draw 14 in its program over 6 samples from the recorded moment (15.0 s), 4x4, fit 0.975 |
| `modelMatrix` | 179 | program #179 | measured | model matrix of draw 20 in its program over 9 samples from the recorded moment (22.2 s), 4x4, fit 0.974 |

Still held (no channel covers them): `viewMatrix` on program 176, `viewMatrix` on program 178, `viewMatrix` on program 179, `viewMatrix` on program 182, `viewMatrix` on program 191

## Per-draw time tape (0)

No per-draw channel: a uniform set once per draw keeps the recorded value (the trace matched no draw of it).

## Live feedback (1)

A feedback loop runs forward on the kit's live render targets every frame, and its pointer uniforms follow the live pointer; with no pointer movement yet it keeps the recorded values (the scored picture).

| channel | program | where | source | what it does |
|---|---|---|---|--- |
| `pass 38 (pingpong)` | 158 | program #158 | measured | ping-pong between framebuffers 207 and 237, 5 uniform(s) move per frame; runs live on the live targets, its pointer uniforms follow the live pointer |

## Live inputs (241)

| channel | program | where | source | what it does |
|---|---|---|---|--- |
| `u_delta.1` | 162 | program #162 | measured | viewport (width): value = recorded + 0 x (live − recorded) |
| `modelViewMatrix#6.10` | 176 | program #176 | measured | pointer (x): value = recorded + -2.376 x (live − recorded) |
| `modelViewMatrix#13.8` | 176 | program #176 | measured | pointer (x): value = recorded + -1.942 x (live − recorded) |
| `modelViewMatrix#14.0` | 176 | program #176 | measured | pointer (x): value = recorded + -6.856 x (live − recorded) |
| `modelViewMatrix#16.9` | 176 | program #176 | measured | pointer (x): value = recorded + 5.76 x (live − recorded) |
| `modelViewMatrix#16.12` | 176 | program #176 | measured | pointer (x): value = recorded + 9.927 x (live − recorded) |
| `modelViewMatrix#22.12` | 176 | program #176 | measured | pointer (x): value = recorded + 7.217 x (live − recorded) |
| `modelViewMatrix#38.1` | 179 | program #179 | measured | pointer (x): value = recorded + -3.071 x (live − recorded) |
| `modelViewMatrix#38.4` | 179 | program #179 | measured | pointer (x): value = recorded + 0.079 x (live − recorded) |
| `modelViewMatrix#38.6` | 179 | program #179 | measured | pointer (x): value = recorded + -2.011 x (live − recorded) |
| `modelViewMatrix#38.8` | 179 | program #179 | measured | pointer (x): value = recorded + 2.02 x (live − recorded) |
| `normalMatrix#38.1` | 179 | program #179 | measured | pointer (x): value = recorded + -3.071 x (live − recorded) |
| `normalMatrix#38.3` | 179 | program #179 | measured | pointer (x): value = recorded + 0.079 x (live − recorded) |
| `normalMatrix#38.5` | 179 | program #179 | measured | pointer (x): value = recorded + -2.011 x (live − recorded) |
| `normalMatrix#38.6` | 179 | program #179 | measured | pointer (x): value = recorded + 2.02 x (live − recorded) |
| `modelMatrix#38.1` | 179 | program #179 | measured | pointer (x): value = recorded + -3.071 x (live − recorded) |
| `modelMatrix#38.4` | 179 | program #179 | measured | pointer (x): value = recorded + 0.079 x (live − recorded) |
| `modelMatrix#38.6` | 179 | program #179 | measured | pointer (x): value = recorded + -2.011 x (live − recorded) |
| `modelMatrix#38.8` | 179 | program #179 | measured | pointer (x): value = recorded + 2.02 x (live − recorded) |
| `u_blurredTextureSizes[0].0` | 191 | program #191 | measured | viewport (width): value = recorded + 0.444 x (live − recorded) |
| `u_blurredTextureSizes[0].1` | 191 | program #191 | measured | viewport (width): value = recorded + 0.278 x (live − recorded) |
| `u_blurredTextureSizes[0].2` | 191 | program #191 | measured | viewport (width): value = recorded + 0.222 x (live − recorded) |
| `u_blurredTextureSizes[0].3` | 191 | program #191 | measured | viewport (width): value = recorded + 0.14 x (live − recorded) |
| `u_paintTexelSize.0` | 158 | program #158 | measured | viewport (width): value = recorded + 0 x (live − recorded) |
| `u_paintTexelSize.1` | 158 | program #158 | measured | viewport (width): value = recorded + 0 x (live − recorded) |
| `u_drawTo.1` | 158 | program #158 | measured | pointer (y): value = recorded + -210.781 x (live − recorded) |
| `u_clipScale.0` | 173 | program #173 | measured | viewport (width): value = recorded + 0 x (live − recorded) |
| `u_clipScale.1` | 173 | program #173 | measured | viewport (width): value = recorded + 0.001 x (live − recorded) |
| `u_clipOffset.0` | 173 | program #173 | measured | viewport (width): value = recorded + 0 x (live − recorded) |
| `u_clipOffset.1` | 173 | program #173 | measured | viewport (width): value = recorded + 0 x (live − recorded) |
| `u_viewportResolution.0` | 193 | program #193 | measured | viewport (width): value = recorded + 0.889 x (live − recorded) |
| `u_viewportResolution.1` | 193 | program #193 | measured | viewport (width): value = recorded + 0.556 x (live − recorded) |
| `u_domXY.0` | 193 | program #193 | measured | viewport (width): value = recorded + 0.058 x (live − recorded) |
| `u_domXY.1` | 193 | program #193 | measured | viewport (width): value = recorded + -0.05 x (live − recorded) |
| `u_domWH.0` | 193 | program #193 | measured | viewport (width): value = recorded + 0.773 x (live − recorded) |
| `u_domWH.1` | 193 | program #193 | measured | viewport (width): value = recorded + 0.637 x (live − recorded) |
| `u_globalRadius.0` | 193 | program #193 | measured | viewport (width): value = recorded + 0.012 x (live − recorded) |
| `u_screenPaintTexelSize.0` | 195 | program #195 | measured | viewport (width): value = recorded + 0 x (live − recorded) |
| `u_screenPaintTexelSize.1` | 195 | program #195 | measured | viewport (width): value = recorded + 0 x (live − recorded) |
| `u_texelSize.0` | 199 | program #199 | measured | viewport (width): value = recorded + 0 x (live − recorded) |
| `u_texelSize.1` | 199 | program #199 | measured | viewport (width): value = recorded + 0 x (live − recorded) |
| `u_texelSize.0` | 201 | program #201 | measured | viewport (width): value = recorded + 0 x (live − recorded) |
| `u_texelSize.1` | 201 | program #201 | measured | viewport (width): value = recorded + 0 x (live − recorded) |
| `u_texelSize.0` | 204 | program #204 | measured | viewport (width): value = recorded + 0 x (live − recorded) |
| `u_texelSize.1` | 204 | program #204 | measured | viewport (width): value = recorded + 0 x (live − recorded) |
| `u_drawFrom.1` | 158 | program #158 | measured | pointer (y): value = recorded + -242.75 x (live − recorded) |
| `modelViewMatrix#39.0` | 182 | program #182 | measured | pointer (x): value = recorded + -2.259 x (live − recorded) |
| `modelViewMatrix#39.2` | 182 | program #182 | measured | pointer (x): value = recorded + 4.64 x (live − recorded) |
| `modelViewMatrix#39.4` | 182 | program #182 | measured | pointer (x): value = recorded + -0.595 x (live − recorded) |
| `modelViewMatrix#39.6` | 182 | program #182 | measured | pointer (x): value = recorded + 0.735 x (live − recorded) |
| `modelViewMatrix#39.9` | 182 | program #182 | measured | pointer (x): value = recorded + -6.263 x (live − recorded) |
| `modelViewMatrix#39.12` | 182 | program #182 | measured | pointer (x): value = recorded + -17.859 x (live − recorded) |
| `normalMatrix#39.0` | 182 | program #182 | measured | pointer (x): value = recorded + -2.259 x (live − recorded) |
| `normalMatrix#39.2` | 182 | program #182 | measured | pointer (x): value = recorded + 4.64 x (live − recorded) |
| `normalMatrix#39.3` | 182 | program #182 | measured | pointer (x): value = recorded + -0.595 x (live − recorded) |
| `normalMatrix#39.5` | 182 | program #182 | measured | pointer (x): value = recorded + 0.735 x (live − recorded) |
| `normalMatrix#39.7` | 182 | program #182 | measured | pointer (x): value = recorded + -6.263 x (live − recorded) |
| `modelMatrix#39.0` | 182 | program #182 | measured | pointer (x): value = recorded + -2.259 x (live − recorded) |
| `modelMatrix#39.2` | 182 | program #182 | measured | pointer (x): value = recorded + 4.64 x (live − recorded) |
| `modelMatrix#39.4` | 182 | program #182 | measured | pointer (x): value = recorded + -0.595 x (live − recorded) |
| `modelMatrix#39.6` | 182 | program #182 | measured | pointer (x): value = recorded + 0.735 x (live − recorded) |
| `modelMatrix#39.9` | 182 | program #182 | measured | pointer (x): value = recorded + -6.263 x (live − recorded) |
| `modelMatrix#39.12` | 182 | program #182 | measured | pointer (x): value = recorded + -17.859 x (live − recorded) |
| `modelViewMatrix#49.0` | 191 | program #191 | measured | pointer (x): value = recorded + -2.259 x (live − recorded) |
| `modelViewMatrix#49.2` | 191 | program #191 | measured | pointer (x): value = recorded + 4.64 x (live − recorded) |
| `modelViewMatrix#49.4` | 191 | program #191 | measured | pointer (x): value = recorded + -0.595 x (live − recorded) |
| `modelViewMatrix#49.6` | 191 | program #191 | measured | pointer (x): value = recorded + 0.735 x (live − recorded) |
| `modelViewMatrix#49.9` | 191 | program #191 | measured | pointer (x): value = recorded + -6.263 x (live − recorded) |
| `modelViewMatrix#49.12` | 191 | program #191 | measured | pointer (x): value = recorded + -17.859 x (live − recorded) |
| `normalMatrix#49.0` | 191 | program #191 | measured | pointer (x): value = recorded + -2.259 x (live − recorded) |
| `normalMatrix#49.2` | 191 | program #191 | measured | pointer (x): value = recorded + 4.64 x (live − recorded) |
| `normalMatrix#49.3` | 191 | program #191 | measured | pointer (x): value = recorded + -0.595 x (live − recorded) |
| `normalMatrix#49.5` | 191 | program #191 | measured | pointer (x): value = recorded + 0.735 x (live − recorded) |
| `normalMatrix#49.7` | 191 | program #191 | measured | pointer (x): value = recorded + -6.263 x (live − recorded) |
| `modelMatrix#49.0` | 191 | program #191 | measured | pointer (x): value = recorded + -2.259 x (live − recorded) |
| `modelMatrix#49.2` | 191 | program #191 | measured | pointer (x): value = recorded + 4.64 x (live − recorded) |
| `modelMatrix#49.4` | 191 | program #191 | measured | pointer (x): value = recorded + -0.595 x (live − recorded) |
| `modelMatrix#49.6` | 191 | program #191 | measured | pointer (x): value = recorded + 0.735 x (live − recorded) |
| `modelMatrix#49.9` | 191 | program #191 | measured | pointer (x): value = recorded + -6.263 x (live − recorded) |
| `modelMatrix#49.12` | 191 | program #191 | measured | pointer (x): value = recorded + -17.859 x (live − recorded) |
| `modelViewMatrix#55.4` | 182 | program #182 | measured | pointer (x): value = recorded + 2.672 x (live − recorded) |
| `modelViewMatrix#55.6` | 182 | program #182 | measured | pointer (x): value = recorded + -1.94 x (live − recorded) |
| `modelViewMatrix#55.12` | 182 | program #182 | measured | pointer (x): value = recorded + 11.941 x (live − recorded) |
| `normalMatrix#55.3` | 182 | program #182 | measured | pointer (x): value = recorded + 2.672 x (live − recorded) |
| `normalMatrix#55.5` | 182 | program #182 | measured | pointer (x): value = recorded + -1.94 x (live − recorded) |
| `modelMatrix#55.4` | 182 | program #182 | measured | pointer (x): value = recorded + 2.672 x (live − recorded) |
| `modelMatrix#55.6` | 182 | program #182 | measured | pointer (x): value = recorded + -1.94 x (live − recorded) |
| `modelMatrix#55.12` | 182 | program #182 | measured | pointer (x): value = recorded + 11.941 x (live − recorded) |
| `modelViewMatrix#65.4` | 191 | program #191 | measured | pointer (x): value = recorded + 2.672 x (live − recorded) |
| `modelViewMatrix#65.6` | 191 | program #191 | measured | pointer (x): value = recorded + -1.94 x (live − recorded) |
| `modelViewMatrix#65.12` | 191 | program #191 | measured | pointer (x): value = recorded + 11.941 x (live − recorded) |
| `normalMatrix#65.3` | 191 | program #191 | measured | pointer (x): value = recorded + 2.672 x (live − recorded) |
| `normalMatrix#65.5` | 191 | program #191 | measured | pointer (x): value = recorded + -1.94 x (live − recorded) |
| `modelMatrix#65.4` | 191 | program #191 | measured | pointer (x): value = recorded + 2.672 x (live − recorded) |
| `modelMatrix#65.6` | 191 | program #191 | measured | pointer (x): value = recorded + -1.94 x (live − recorded) |
| `modelMatrix#65.12` | 191 | program #191 | measured | pointer (x): value = recorded + 11.941 x (live − recorded) |
| `projectionMatrix#65.0` | 179 | program #179 | measured | pointer (x): value = recorded + 0.46 x (live − recorded) |
| `projectionMatrix#65.5` | 179 | program #179 | measured | pointer (x): value = recorded + 0.736 x (live − recorded) |
| `projectionMatrix#65.9` | 179 | program #179 | measured | pointer (x): value = recorded + 0.212 x (live − recorded) |
| `projectionMatrix#64.0` | 179 | program #179 | measured | pointer (x): value = recorded + 0.263 x (live − recorded) |
| `projectionMatrix#64.5` | 179 | program #179 | measured | pointer (x): value = recorded + 0.42 x (live − recorded) |
| `projectionMatrix#64.9` | 179 | program #179 | measured | pointer (x): value = recorded + 0.157 x (live − recorded) |
| `modelViewMatrix#64.4` | 179 | program #179 | measured | pointer (x): value = recorded + -2.069 x (live − recorded) |
| `normalMatrix#64.3` | 179 | program #179 | measured | pointer (x): value = recorded + -2.069 x (live − recorded) |
| `modelMatrix#64.4` | 179 | program #179 | measured | pointer (x): value = recorded + -2.069 x (live − recorded) |
| `modelViewMatrix#38.0` | 182 | program #182 | measured | pointer (x): value = recorded + -3.561 x (live − recorded) |
| `modelViewMatrix#38.2` | 182 | program #182 | measured | pointer (x): value = recorded + 2.943 x (live − recorded) |
| `modelViewMatrix#38.5` | 182 | program #182 | measured | pointer (x): value = recorded + 1.584 x (live − recorded) |
| `modelViewMatrix#38.6` | 182 | program #182 | measured | pointer (x): value = recorded + 1.773 x (live − recorded) |
| `modelViewMatrix#38.9` | 182 | program #182 | measured | pointer (x): value = recorded + -5.225 x (live − recorded) |
| `modelViewMatrix#38.12` | 182 | program #182 | measured | pointer (x): value = recorded + -16.758 x (live − recorded) |
| `normalMatrix#38.0` | 182 | program #182 | measured | pointer (x): value = recorded + -3.561 x (live − recorded) |
| `normalMatrix#38.2` | 182 | program #182 | measured | pointer (x): value = recorded + 2.943 x (live − recorded) |
| `normalMatrix#38.4` | 182 | program #182 | measured | pointer (x): value = recorded + 1.584 x (live − recorded) |
| `normalMatrix#38.5` | 182 | program #182 | measured | pointer (x): value = recorded + 1.773 x (live − recorded) |
| `normalMatrix#38.7` | 182 | program #182 | measured | pointer (x): value = recorded + -5.225 x (live − recorded) |
| `modelMatrix#38.0` | 182 | program #182 | measured | pointer (x): value = recorded + -3.561 x (live − recorded) |
| `modelMatrix#38.2` | 182 | program #182 | measured | pointer (x): value = recorded + 2.943 x (live − recorded) |
| `modelMatrix#38.5` | 182 | program #182 | measured | pointer (x): value = recorded + 1.584 x (live − recorded) |
| `modelMatrix#38.6` | 182 | program #182 | measured | pointer (x): value = recorded + 1.773 x (live − recorded) |
| `modelMatrix#38.9` | 182 | program #182 | measured | pointer (x): value = recorded + -5.225 x (live − recorded) |
| `modelMatrix#38.12` | 182 | program #182 | measured | pointer (x): value = recorded + -16.758 x (live − recorded) |
| `modelViewMatrix#48.0` | 191 | program #191 | measured | pointer (x): value = recorded + -3.561 x (live − recorded) |
| `modelViewMatrix#48.2` | 191 | program #191 | measured | pointer (x): value = recorded + 2.943 x (live − recorded) |
| `modelViewMatrix#48.5` | 191 | program #191 | measured | pointer (x): value = recorded + 1.584 x (live − recorded) |
| `modelViewMatrix#48.6` | 191 | program #191 | measured | pointer (x): value = recorded + 1.773 x (live − recorded) |
| `modelViewMatrix#48.9` | 191 | program #191 | measured | pointer (x): value = recorded + -5.225 x (live − recorded) |
| `modelViewMatrix#48.12` | 191 | program #191 | measured | pointer (x): value = recorded + -16.758 x (live − recorded) |
| `normalMatrix#48.0` | 191 | program #191 | measured | pointer (x): value = recorded + -3.561 x (live − recorded) |
| `normalMatrix#48.2` | 191 | program #191 | measured | pointer (x): value = recorded + 2.943 x (live − recorded) |
| `normalMatrix#48.4` | 191 | program #191 | measured | pointer (x): value = recorded + 1.584 x (live − recorded) |
| `normalMatrix#48.5` | 191 | program #191 | measured | pointer (x): value = recorded + 1.773 x (live − recorded) |
| `normalMatrix#48.7` | 191 | program #191 | measured | pointer (x): value = recorded + -5.225 x (live − recorded) |
| `modelMatrix#48.0` | 191 | program #191 | measured | pointer (x): value = recorded + -3.561 x (live − recorded) |
| `modelMatrix#48.2` | 191 | program #191 | measured | pointer (x): value = recorded + 2.943 x (live − recorded) |
| `modelMatrix#48.5` | 191 | program #191 | measured | pointer (x): value = recorded + 1.584 x (live − recorded) |
| `modelMatrix#48.6` | 191 | program #191 | measured | pointer (x): value = recorded + 1.773 x (live − recorded) |
| `modelMatrix#48.9` | 191 | program #191 | measured | pointer (x): value = recorded + -5.225 x (live − recorded) |
| `modelMatrix#48.12` | 191 | program #191 | measured | pointer (x): value = recorded + -16.758 x (live − recorded) |
| `projectionMatrix#52.0` | 182 | program #182 | measured | pointer (x): value = recorded + -0.134 x (live − recorded) |
| `projectionMatrix#52.5` | 182 | program #182 | measured | pointer (x): value = recorded + -0.214 x (live − recorded) |
| `projectionMatrix#52.9` | 182 | program #182 | measured | pointer (x): value = recorded + -0.08 x (live − recorded) |
| `modelViewMatrix#52.0` | 182 | program #182 | measured | pointer (x): value = recorded + -0.251 x (live − recorded) |
| `modelViewMatrix#52.1` | 182 | program #182 | measured | pointer (x): value = recorded + -0.126 x (live − recorded) |
| `modelViewMatrix#52.2` | 182 | program #182 | measured | pointer (x): value = recorded + 0.231 x (live − recorded) |
| `modelViewMatrix#52.4` | 182 | program #182 | measured | pointer (x): value = recorded + -0.355 x (live − recorded) |
| `modelViewMatrix#52.5` | 182 | program #182 | measured | pointer (x): value = recorded + 0.124 x (live − recorded) |
| `modelViewMatrix#52.6` | 182 | program #182 | measured | pointer (x): value = recorded + 0.14 x (live − recorded) |
| `modelViewMatrix#52.8` | 182 | program #182 | measured | pointer (x): value = recorded + 0.047 x (live − recorded) |
| `modelViewMatrix#52.9` | 182 | program #182 | measured | pointer (x): value = recorded + -0.367 x (live − recorded) |
| `modelViewMatrix#52.10` | 182 | program #182 | measured | pointer (x): value = recorded + 0.124 x (live − recorded) |
| `modelViewMatrix#52.12` | 182 | program #182 | measured | pointer (x): value = recorded + -2.167 x (live − recorded) |
| `modelViewMatrix#52.13` | 182 | program #182 | measured | pointer (x): value = recorded + 0.055 x (live − recorded) |
| `modelViewMatrix#52.14` | 182 | program #182 | measured | pointer (x): value = recorded + 0.069 x (live − recorded) |
| `normalMatrix#52.0` | 182 | program #182 | measured | pointer (x): value = recorded + -0.251 x (live − recorded) |
| `normalMatrix#52.1` | 182 | program #182 | measured | pointer (x): value = recorded + -0.126 x (live − recorded) |
| `normalMatrix#52.2` | 182 | program #182 | measured | pointer (x): value = recorded + 0.231 x (live − recorded) |
| `normalMatrix#52.3` | 182 | program #182 | measured | pointer (x): value = recorded + -0.355 x (live − recorded) |
| `normalMatrix#52.4` | 182 | program #182 | measured | pointer (x): value = recorded + 0.124 x (live − recorded) |
| `normalMatrix#52.5` | 182 | program #182 | measured | pointer (x): value = recorded + 0.14 x (live − recorded) |
| `normalMatrix#52.6` | 182 | program #182 | measured | pointer (x): value = recorded + 0.047 x (live − recorded) |
| `normalMatrix#52.7` | 182 | program #182 | measured | pointer (x): value = recorded + -0.367 x (live − recorded) |
| `normalMatrix#52.8` | 182 | program #182 | measured | pointer (x): value = recorded + 0.124 x (live − recorded) |
| `modelMatrix#52.0` | 182 | program #182 | measured | pointer (x): value = recorded + -0.251 x (live − recorded) |
| `modelMatrix#52.1` | 182 | program #182 | measured | pointer (x): value = recorded + -0.126 x (live − recorded) |
| `modelMatrix#52.2` | 182 | program #182 | measured | pointer (x): value = recorded + 0.231 x (live − recorded) |
| `modelMatrix#52.4` | 182 | program #182 | measured | pointer (x): value = recorded + -0.355 x (live − recorded) |
| `modelMatrix#52.5` | 182 | program #182 | measured | pointer (x): value = recorded + 0.124 x (live − recorded) |
| `modelMatrix#52.6` | 182 | program #182 | measured | pointer (x): value = recorded + 0.14 x (live − recorded) |
| `modelMatrix#52.8` | 182 | program #182 | measured | pointer (x): value = recorded + 0.047 x (live − recorded) |
| `modelMatrix#52.9` | 182 | program #182 | measured | pointer (x): value = recorded + -0.367 x (live − recorded) |
| `modelMatrix#52.10` | 182 | program #182 | measured | pointer (x): value = recorded + 0.124 x (live − recorded) |
| `modelMatrix#52.12` | 182 | program #182 | measured | pointer (x): value = recorded + -2.167 x (live − recorded) |
| `modelMatrix#52.13` | 182 | program #182 | measured | pointer (x): value = recorded + 0.055 x (live − recorded) |
| `modelMatrix#52.14` | 182 | program #182 | measured | pointer (x): value = recorded + 0.069 x (live − recorded) |
| `projectionMatrix#62.0` | 191 | program #191 | measured | pointer (x): value = recorded + -0.134 x (live − recorded) |
| `projectionMatrix#62.5` | 191 | program #191 | measured | pointer (x): value = recorded + -0.214 x (live − recorded) |
| `projectionMatrix#62.9` | 191 | program #191 | measured | pointer (x): value = recorded + -0.08 x (live − recorded) |
| `modelViewMatrix#62.0` | 191 | program #191 | measured | pointer (x): value = recorded + -0.251 x (live − recorded) |
| `modelViewMatrix#62.1` | 191 | program #191 | measured | pointer (x): value = recorded + -0.126 x (live − recorded) |
| `modelViewMatrix#62.2` | 191 | program #191 | measured | pointer (x): value = recorded + 0.231 x (live − recorded) |
| `modelViewMatrix#62.4` | 191 | program #191 | measured | pointer (x): value = recorded + -0.355 x (live − recorded) |
| `modelViewMatrix#62.5` | 191 | program #191 | measured | pointer (x): value = recorded + 0.124 x (live − recorded) |
| `modelViewMatrix#62.6` | 191 | program #191 | measured | pointer (x): value = recorded + 0.14 x (live − recorded) |
| `modelViewMatrix#62.8` | 191 | program #191 | measured | pointer (x): value = recorded + 0.047 x (live − recorded) |
| `modelViewMatrix#62.9` | 191 | program #191 | measured | pointer (x): value = recorded + -0.367 x (live − recorded) |
| `modelViewMatrix#62.10` | 191 | program #191 | measured | pointer (x): value = recorded + 0.124 x (live − recorded) |
| `modelViewMatrix#62.12` | 191 | program #191 | measured | pointer (x): value = recorded + -2.167 x (live − recorded) |
| `modelViewMatrix#62.13` | 191 | program #191 | measured | pointer (x): value = recorded + 0.055 x (live − recorded) |
| `modelViewMatrix#62.14` | 191 | program #191 | measured | pointer (x): value = recorded + 0.069 x (live − recorded) |
| `normalMatrix#62.0` | 191 | program #191 | measured | pointer (x): value = recorded + -0.251 x (live − recorded) |
| `normalMatrix#62.1` | 191 | program #191 | measured | pointer (x): value = recorded + -0.126 x (live − recorded) |
| `normalMatrix#62.2` | 191 | program #191 | measured | pointer (x): value = recorded + 0.231 x (live − recorded) |
| `normalMatrix#62.3` | 191 | program #191 | measured | pointer (x): value = recorded + -0.355 x (live − recorded) |
| `normalMatrix#62.4` | 191 | program #191 | measured | pointer (x): value = recorded + 0.124 x (live − recorded) |
| `normalMatrix#62.5` | 191 | program #191 | measured | pointer (x): value = recorded + 0.14 x (live − recorded) |
| `normalMatrix#62.6` | 191 | program #191 | measured | pointer (x): value = recorded + 0.047 x (live − recorded) |
| `normalMatrix#62.7` | 191 | program #191 | measured | pointer (x): value = recorded + -0.367 x (live − recorded) |
| `normalMatrix#62.8` | 191 | program #191 | measured | pointer (x): value = recorded + 0.124 x (live − recorded) |
| `modelMatrix#62.0` | 191 | program #191 | measured | pointer (x): value = recorded + -0.251 x (live − recorded) |
| `modelMatrix#62.1` | 191 | program #191 | measured | pointer (x): value = recorded + -0.126 x (live − recorded) |
| `modelMatrix#62.2` | 191 | program #191 | measured | pointer (x): value = recorded + 0.231 x (live − recorded) |
| `modelMatrix#62.4` | 191 | program #191 | measured | pointer (x): value = recorded + -0.355 x (live − recorded) |
| `modelMatrix#62.5` | 191 | program #191 | measured | pointer (x): value = recorded + 0.124 x (live − recorded) |
| `modelMatrix#62.6` | 191 | program #191 | measured | pointer (x): value = recorded + 0.14 x (live − recorded) |
| `modelMatrix#62.8` | 191 | program #191 | measured | pointer (x): value = recorded + 0.047 x (live − recorded) |
| `modelMatrix#62.9` | 191 | program #191 | measured | pointer (x): value = recorded + -0.367 x (live − recorded) |
| `modelMatrix#62.10` | 191 | program #191 | measured | pointer (x): value = recorded + 0.124 x (live − recorded) |
| `modelMatrix#62.12` | 191 | program #191 | measured | pointer (x): value = recorded + -2.167 x (live − recorded) |
| `modelMatrix#62.13` | 191 | program #191 | measured | pointer (x): value = recorded + 0.055 x (live − recorded) |
| `modelMatrix#62.14` | 191 | program #191 | measured | pointer (x): value = recorded + 0.069 x (live − recorded) |
| `projectionMatrix#63.0` | 179 | program #179 | measured | pointer (x): value = recorded + -0.134 x (live − recorded) |
| `projectionMatrix#63.5` | 179 | program #179 | measured | pointer (x): value = recorded + -0.214 x (live − recorded) |
| `projectionMatrix#63.9` | 179 | program #179 | measured | pointer (x): value = recorded + -0.08 x (live − recorded) |
| `modelViewMatrix#63.4` | 179 | program #179 | measured | pointer (x): value = recorded + -0.257 x (live − recorded) |
| `normalMatrix#63.3` | 179 | program #179 | measured | pointer (x): value = recorded + -0.257 x (live − recorded) |
| `modelMatrix#63.4` | 179 | program #179 | measured | pointer (x): value = recorded + -0.257 x (live − recorded) |
| `modelViewMatrix#62.2` | 179 | program #179 | measured | pointer (x): value = recorded + -1.964 x (live − recorded) |
| `modelViewMatrix#62.6` | 179 | program #179 | measured | pointer (x): value = recorded + 0.609 x (live − recorded) |
| `modelViewMatrix#62.8` | 179 | program #179 | measured | pointer (x): value = recorded + 0.878 x (live − recorded) |
| `normalMatrix#62.2` | 179 | program #179 | measured | pointer (x): value = recorded + -1.964 x (live − recorded) |
| `normalMatrix#62.5` | 179 | program #179 | measured | pointer (x): value = recorded + 0.609 x (live − recorded) |
| `normalMatrix#62.6` | 179 | program #179 | measured | pointer (x): value = recorded + 0.878 x (live − recorded) |
| `modelMatrix#62.2` | 179 | program #179 | measured | pointer (x): value = recorded + -1.964 x (live − recorded) |
| `modelMatrix#62.6` | 179 | program #179 | measured | pointer (x): value = recorded + 0.609 x (live − recorded) |
| `modelMatrix#62.8` | 179 | program #179 | measured | pointer (x): value = recorded + 0.878 x (live − recorded) |
| `modelViewMatrix#50.5` | 182 | program #182 | measured | pointer (x): value = recorded + -2.294 x (live − recorded) |
| `modelViewMatrix#50.12` | 182 | program #182 | measured | pointer (x): value = recorded + 24.496 x (live − recorded) |
| `normalMatrix#50.4` | 182 | program #182 | measured | pointer (x): value = recorded + -2.294 x (live − recorded) |
| `modelMatrix#50.5` | 182 | program #182 | measured | pointer (x): value = recorded + -2.294 x (live − recorded) |
| `modelMatrix#50.12` | 182 | program #182 | measured | pointer (x): value = recorded + 24.496 x (live − recorded) |
| `modelViewMatrix#60.5` | 191 | program #191 | measured | pointer (x): value = recorded + -2.294 x (live − recorded) |
| `modelViewMatrix#60.12` | 191 | program #191 | measured | pointer (x): value = recorded + 24.496 x (live − recorded) |
| `normalMatrix#60.4` | 191 | program #191 | measured | pointer (x): value = recorded + -2.294 x (live − recorded) |
| `modelMatrix#60.5` | 191 | program #191 | measured | pointer (x): value = recorded + -2.294 x (live − recorded) |
| `modelMatrix#60.12` | 191 | program #191 | measured | pointer (x): value = recorded + 24.496 x (live − recorded) |
| `modelViewMatrix#61.5` | 179 | program #179 | measured | pointer (x): value = recorded + -0.003 x (live − recorded) |
| `modelViewMatrix#61.13` | 179 | program #179 | measured | pointer (x): value = recorded + 0.06 x (live − recorded) |
| `normalMatrix#61.4` | 179 | program #179 | measured | pointer (x): value = recorded + -0.003 x (live − recorded) |
| `modelMatrix#61.5` | 179 | program #179 | measured | pointer (x): value = recorded + -0.003 x (live − recorded) |
| `modelMatrix#61.13` | 179 | program #179 | measured | pointer (x): value = recorded + 0.06 x (live − recorded) |

---

Source: `pipeline.json` of this run (frames, `ramps`, `matrixTape`, `feedback`, `clocks`, `inputs`, `tape`, `scroll`, `domBoxes`), read back after the kit was built.
