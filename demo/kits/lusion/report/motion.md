# Motion: what the kit moves and what it holds

- site: https://lusion.co · kit: react · 2 recorded frame(s)
- **11** held at the scored frame · 0 clock(s) · 0 ramp(s) (0 looping) · **99** matrix channel(s) on the time tape · 4 per-draw channel(s) · 1 live feedback pass(es) · 2 live input(s) · pointer tape 0 frame(s) · scroll tape 0 stop(s)
- every value says where it came from: **captured** (the recording), **measured** (a second load of the page, or computed from samples), **decoded** (the site's own code), **glue** (DEA's wiring).

## Held at the scored frame (11)

These differ between the recorded frames and nothing in the kit moves them: they keep the value of the frame DEA scored. This is the list that used to be invisible.

| channel | program | where | source | what it does |
|---|---|---|---|--- |
| `u_nearPositionRadiusList` | 87 | program #87 | captured | differs between frame 1 and the scored frame 2 ([1.03, 0.421, -0.894, 1, 1.767, -1.853, -1.397, 1, 2.155, 1.239, 0.656, 1, 0.974, -1.291, 0.454, 1, 1.815, 2.123, -1.826, 1, 0.905, 0.589, -2.938, 1, 1.272, 0.002, 2.095, 1, -0.104, -1.027, -1.823, 1, 0.329, 2.129, 0.104, 1, -0.744, -0.157, 0.077, 1, 0.716, -1.994, 2.402, 1, 0.146, -3.085, -1.887, 1, -0.413, 2.043, -1.866, 1, -0.103, -3.151, 0.208, 1, -1.09, -1.718, 1.392, 1, -1.554, -1.913, -0.646, 1, -0.798, -0.393, -3.682, 1, -1.718, 0.312, -1.72, 1, -1.708, 1.796, -0.241, 1, -1.496, 0.183, 2.138, 1, -0.643, -1.009, 3.635, 1, -2.785, -0.412, 0.23, 1, -3.043, -1.35, 2.075, 1] → [1.029, 0.42, -0.882, 1, 1.778, -1.863, -1.391, 1, 2.162, 1.249, 0.656, 1, 0.969, -1.305, 0.454, 1, 1.786, 2.146, -1.795, 1, 1.27, -0.012, 2.07, 1, 0.919, 0.598, -2.928, 1, -0.092, -1.035, -1.81, 1, 0.322, 2.121, 0.123, 1, -0.743, -0.153, 0.095, 1, 0.711, -2.005, 2.4, 1, 0.157, -3.087, -1.878, 1, -0.07, -3.113, 0.217, 1, -0.417, 2.021, -1.852, 1, -1.105, -1.734, 1.398, 1, -1.559, -1.912, -0.643, 1, -0.792, -0.372, -3.654, 1, -1.712, 0.299, -1.711, 1, -1.712, 1.775, -0.227, 1, -1.444, 0.208, 2.094, 1, -0.65, -0.997, 3.612, 1, -2.786, -0.435, 0.22, 1, -3.046, -1.309, 2.093, 1]); held at the scored value |
| `u_nearRotationList` | 87 | program #87 | captured | differs between frame 1 and the scored frame 2 ([-0.298, 0.497, 0.007, 0.815, 0.703, 0.34, 0.277, 0.56, -0.29, 0.807, -0.274, 0.436, -0.349, -0.567, -0.374, 0.645, -0.415, -0.21, -0.554, 0.69, 0.809, 0.489, 0.062, -0.32, -0.556, -0.445, 0.673, -0.202, -0.206, -0.386, 0.195, 0.878, 0.507, 0.097, -0.473, 0.714, 0.022, -0.593, 0.419, 0.687, -0.253, 0.023, -0.094, -0.962, 0.164, -0.177, 0.328, 0.913, -0.695, -0.345, -0.081, 0.625, -0.394, -0.022, -0.859, 0.327, -0.402, -0.24, -0.592, 0.656, -0.515, -0.057, 0.539, -0.664, 0.677, -0.581, 0.398, -0.213, -0.552, -0.55, 0.602, 0.175, -0.139, -0.115, 0.03, 0.983, -0.505, 0.753, -0.414, 0.077, 0.068, -0.922, -0.335, 0.18, 0.52, -0.2, 0.002, -0.83, -0.081, 0.661, -0.534, -0.52] → [-0.298, 0.496, 0.007, 0.815, 0.698, 0.338, 0.278, 0.567, -0.294, 0.808, -0.275, 0.431, -0.35, -0.565, -0.379, 0.643, -0.393, -0.207, -0.544, 0.712, -0.553, -0.449, 0.675, -0.192, 0.805, 0.491, 0.069, -0.325, -0.21, -0.39, 0.199, 0.874, 0.512, 0.1, -0.47, 0.712, 0.023, -0.591, 0.42, 0.688, -0.256, 0.032, -0.089, -0.962, 0.163, -0.18, 0.336, 0.91, -0.397, -0.035, -0.851, 0.342, -0.695, -0.346, -0.074, 0.626, -0.401, -0.24, -0.596, 0.652, -0.515, -0.058, 0.537, -0.665, 0.673, -0.585, 0.395, -0.22, -0.55, -0.55, 0.606, 0.169, -0.135, -0.112, 0.039, 0.984, -0.504, 0.754, -0.416, 0.061, 0.068, -0.923, -0.335, 0.174, 0.522, -0.189, -0.012, -0.832, -0.05, 0.646, -0.533, -0.544]); held at the scored value |
| `u_nearColorList` | 87 | program #87 | captured | differs between frame 1 and the scored frame 2 ([0.067, 0.067, 0.067, 1, 1, 1, 0.933, 0.933, 0.933, 0.024, 0.114, 0.984, 0.067, 0.067, 0.067, 0.024, 0.114, 0.984, 0.067, 0.067, 0.067, 1, 1, 1, 1, 1, 1, 0.616, 0.651, 0.992, 0.024, 0.114, 0.984, 0.024, 0.114, 0.984, 0.067, 0.067, 0.067, 1, 1, 1, 0.067, 0.067, 0.067, 1, 1, 1, 0.067, 0.067, 0.067, 0.024, 0.114, 0.984, 0.024, 0.114, 0.984, 1, 1, 1, 0.067, 0.067, 0.067, 1, 1, 1, 1, 1, 1] → [0.067, 0.067, 0.067, 1, 1, 1, 0.933, 0.933, 0.933, 0.024, 0.114, 0.984, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 0.024, 0.114, 0.984, 1, 1, 1, 1, 1, 1, 0.616, 0.651, 0.992, 0.024, 0.114, 0.984, 0.024, 0.114, 0.984, 1, 1, 1, 0.067, 0.067, 0.067, 0.067, 0.067, 0.067, 1, 1, 1, 0.067, 0.067, 0.067, 0.024, 0.114, 0.984, 0.024, 0.114, 0.984, 1, 1, 1, 0.067, 0.067, 0.067, 1, 1, 1, 1, 1, 1]); held at the scored value |
| `u_nearTransparencyLumaList` | 87 | program #87 | captured | differs between frame 1 and the scored frame 2 ([0, 0.067, 0, 1, 1, 0.933, 0, 0.186, 0, 0.067, 0, 0.186, 0, 0.067, 0, 1, 0, 1, 1, 0.679, 0, 0.186, 0, 0.186, 0, 0.067, 0, 1, 0, 0.067, 0, 1, 0, 0.067, 0, 0.186, 0, 0.186, 0, 1, 0, 0.067, 0, 1, 0, 1] → [0, 0.067, 0, 1, 1, 0.933, 0, 0.186, 0, 0.067, 0, 0.067, 0, 0.186, 0, 1, 0, 1, 1, 0.679, 0, 0.186, 0, 0.186, 0, 1, 0, 0.067, 0, 0.067, 0, 1, 0, 0.067, 0, 0.186, 0, 0.186, 0, 1, 0, 0.067, 0, 1, 0, 1]); held at the scored value |
| `u_color` | 87 | program #87 | captured | differs between frame 1 and the scored frame 2 ([1, 1, 1] → [0.067, 0.067, 0.067]); held at the scored value |
| `u_selfRotation` | 90 | program #90 | captured | differs between frame 1 and the scored frame 2 ([-0.29, 0.807, -0.274, 0.436] → [-0.294, 0.808, -0.275, 0.431]); held at the scored value |
| `u_nearPositionRadiusList` | 90 | program #90 | captured | differs between frame 1 and the scored frame 2 ([1.03, 0.421, -0.894, 1, 1.272, 0.002, 2.095, 1, 0.329, 2.129, 0.104, 1, 2.977, -0.265, -0.644, 1, 1.815, 2.123, -1.826, 1, 0.974, -1.291, 0.454, 1, -0.744, -0.157, 0.077, 1, -0.413, 2.043, -1.866, 1, 1.767, -1.853, -1.397, 1, 0.905, 0.589, -2.938, 1, 0.716, -1.994, 2.402, 1, -1.708, 1.796, -0.241, 1, -0.104, -1.027, -1.823, 1, -1.496, 0.183, 2.138, 1, -1.09, -1.718, 1.392, 1, -1.718, 0.312, -1.72, 1, -0.643, -1.009, 3.635, 1, -0.103, -3.151, 0.208, 1, -1.554, -1.913, -0.646, 1, -2.785, -0.412, 0.23, 1, 0.146, -3.085, -1.887, 1, -0.798, -0.393, -3.682, 1, -3.043, -1.35, 2.075, 1] → [1.029, 0.42, -0.882, 1, 1.27, -0.012, 2.07, 1, 0.322, 2.121, 0.123, 1, 2.959, -0.311, -0.611, 1, 1.786, 2.146, -1.795, 1, 0.969, -1.305, 0.454, 1, -0.743, -0.153, 0.095, 1, -0.417, 2.021, -1.852, 1, 1.778, -1.863, -1.391, 1, 0.919, 0.598, -2.928, 1, 0.711, -2.005, 2.4, 1, -1.712, 1.775, -0.227, 1, -1.444, 0.208, 2.094, 1, -0.092, -1.035, -1.81, 1, -1.105, -1.734, 1.398, 1, -1.712, 0.299, -1.711, 1, -0.65, -0.997, 3.612, 1, -0.07, -3.113, 0.217, 1, -1.559, -1.912, -0.643, 1, -2.786, -0.435, 0.22, 1, 0.157, -3.087, -1.878, 1, -0.792, -0.372, -3.654, 1, -3.046, -1.309, 2.093, 1]); held at the scored value |
| `u_nearRotationList` | 90 | program #90 | captured | differs between frame 1 and the scored frame 2 ([-0.298, 0.497, 0.007, 0.815, -0.556, -0.445, 0.673, -0.202, 0.507, 0.097, -0.473, 0.714, -0.036, 0.217, 0.44, 0.87, -0.415, -0.21, -0.554, 0.69, -0.349, -0.567, -0.374, 0.645, 0.022, -0.593, 0.419, 0.687, -0.695, -0.345, -0.081, 0.625, 0.703, 0.34, 0.277, 0.56, 0.809, 0.489, 0.062, -0.32, -0.253, 0.023, -0.094, -0.962, -0.139, -0.115, 0.03, 0.983, -0.206, -0.386, 0.195, 0.878, -0.505, 0.753, -0.414, 0.077, -0.402, -0.24, -0.592, 0.656, -0.552, -0.55, 0.602, 0.175, 0.068, -0.922, -0.335, 0.18, -0.394, -0.022, -0.859, 0.327, -0.515, -0.057, 0.539, -0.664, 0.52, -0.2, 0.002, -0.83, 0.164, -0.177, 0.328, 0.913, 0.677, -0.581, 0.398, -0.213, -0.081, 0.661, -0.534, -0.52] → [-0.298, 0.496, 0.007, 0.815, -0.553, -0.449, 0.675, -0.192, 0.512, 0.1, -0.47, 0.712, -0.044, 0.207, 0.411, 0.887, -0.393, -0.207, -0.544, 0.712, -0.35, -0.565, -0.379, 0.643, 0.023, -0.591, 0.42, 0.688, -0.695, -0.346, -0.074, 0.626, 0.698, 0.338, 0.278, 0.567, 0.805, 0.491, 0.069, -0.325, -0.256, 0.032, -0.089, -0.962, -0.135, -0.112, 0.039, 0.984, -0.504, 0.754, -0.416, 0.061, -0.21, -0.39, 0.199, 0.874, -0.401, -0.24, -0.596, 0.652, -0.55, -0.55, 0.606, 0.169, 0.068, -0.923, -0.335, 0.174, -0.397, -0.035, -0.851, 0.342, -0.515, -0.058, 0.537, -0.665, 0.522, -0.189, -0.012, -0.832, 0.163, -0.18, 0.336, 0.91, 0.673, -0.585, 0.395, -0.22, -0.05, 0.646, -0.533, -0.544]); held at the scored value |
| `u_selfRotation` | 99 | program #99 | captured | differs between frame 1 and the scored frame 2 ([-0.29, 0.807, -0.274, 0.436] → [-0.294, 0.808, -0.275, 0.431]); held at the scored value |
| `u_nearPositionRadiusList` | 99 | program #99 | captured | differs between frame 1 and the scored frame 2 ([1.03, 0.421, -0.894, 1, 1.272, 0.002, 2.095, 1, 0.329, 2.129, 0.104, 1, 2.977, -0.265, -0.644, 1, 1.815, 2.123, -1.826, 1, 0.974, -1.291, 0.454, 1, -0.744, -0.157, 0.077, 1, -0.413, 2.043, -1.866, 1, 1.767, -1.853, -1.397, 1, 0.905, 0.589, -2.938, 1, 0.716, -1.994, 2.402, 1, -1.708, 1.796, -0.241, 1, -0.104, -1.027, -1.823, 1, -1.496, 0.183, 2.138, 1, -1.09, -1.718, 1.392, 1, -1.718, 0.312, -1.72, 1, -0.643, -1.009, 3.635, 1, -0.103, -3.151, 0.208, 1, -1.554, -1.913, -0.646, 1, -2.785, -0.412, 0.23, 1, 0.146, -3.085, -1.887, 1, -0.798, -0.393, -3.682, 1, -3.043, -1.35, 2.075, 1] → [1.029, 0.42, -0.882, 1, 1.27, -0.012, 2.07, 1, 0.322, 2.121, 0.123, 1, 2.959, -0.311, -0.611, 1, 1.786, 2.146, -1.795, 1, 0.969, -1.305, 0.454, 1, -0.743, -0.153, 0.095, 1, -0.417, 2.021, -1.852, 1, 1.778, -1.863, -1.391, 1, 0.919, 0.598, -2.928, 1, 0.711, -2.005, 2.4, 1, -1.712, 1.775, -0.227, 1, -1.444, 0.208, 2.094, 1, -0.092, -1.035, -1.81, 1, -1.105, -1.734, 1.398, 1, -1.712, 0.299, -1.711, 1, -0.65, -0.997, 3.612, 1, -0.07, -3.113, 0.217, 1, -1.559, -1.912, -0.643, 1, -2.786, -0.435, 0.22, 1, 0.157, -3.087, -1.878, 1, -0.792, -0.372, -3.654, 1, -3.046, -1.309, 2.093, 1]); held at the scored value |
| `u_nearRotationList` | 99 | program #99 | captured | differs between frame 1 and the scored frame 2 ([-0.298, 0.497, 0.007, 0.815, -0.556, -0.445, 0.673, -0.202, 0.507, 0.097, -0.473, 0.714, -0.036, 0.217, 0.44, 0.87, -0.415, -0.21, -0.554, 0.69, -0.349, -0.567, -0.374, 0.645, 0.022, -0.593, 0.419, 0.687, -0.695, -0.345, -0.081, 0.625, 0.703, 0.34, 0.277, 0.56, 0.809, 0.489, 0.062, -0.32, -0.253, 0.023, -0.094, -0.962, -0.139, -0.115, 0.03, 0.983, -0.206, -0.386, 0.195, 0.878, -0.505, 0.753, -0.414, 0.077, -0.402, -0.24, -0.592, 0.656, -0.552, -0.55, 0.602, 0.175, 0.068, -0.922, -0.335, 0.18, -0.394, -0.022, -0.859, 0.327, -0.515, -0.057, 0.539, -0.664, 0.52, -0.2, 0.002, -0.83, 0.164, -0.177, 0.328, 0.913, 0.677, -0.581, 0.398, -0.213, -0.081, 0.661, -0.534, -0.52] → [-0.298, 0.496, 0.007, 0.815, -0.553, -0.449, 0.675, -0.192, 0.512, 0.1, -0.47, 0.712, -0.044, 0.207, 0.411, 0.887, -0.393, -0.207, -0.544, 0.712, -0.35, -0.565, -0.379, 0.643, 0.023, -0.591, 0.42, 0.688, -0.695, -0.346, -0.074, 0.626, 0.698, 0.338, 0.278, 0.567, 0.805, 0.491, 0.069, -0.325, -0.256, 0.032, -0.089, -0.962, -0.135, -0.112, 0.039, 0.984, -0.504, 0.754, -0.416, 0.061, -0.21, -0.39, 0.199, 0.874, -0.401, -0.24, -0.596, 0.652, -0.55, -0.55, 0.606, 0.169, 0.068, -0.923, -0.335, 0.174, -0.397, -0.035, -0.851, 0.342, -0.515, -0.058, 0.537, -0.665, 0.522, -0.189, -0.012, -0.832, 0.163, -0.18, 0.336, 0.91, 0.673, -0.585, 0.395, -0.22, -0.05, 0.646, -0.533, -0.544]); held at the scored value |

## Animated (0)

Nothing moves on its own: the kit is the scored frame (no clock, ramp, input or matrix channel was found).

## Looping ramps (0)

No ramp repeats: each one plays once and holds its last value.

## Matrix time tape (99)

Camera and model matrices recorded over time and played on the kit's clock (measured: the live trace's own series; captured: the recording's timed frames). The recorded matrix anchors each channel, so the scored frame is unchanged.

| channel | program | where | source | what it does |
|---|---|---|---|--- |
| `viewMatrix` | 87 | program #87 | measured | view matrix of camera 3 over 25 samples from the recorded moment (68.0 s), 4x4, fit 1 |
| `viewMatrix` | 90 | program #90 | measured | view matrix of camera 3 over 25 samples from the recorded moment (68.0 s), 4x4, fit 1 |
| `modelMatrix` | 90 | program #90 | measured | model matrix of camera 3 of draw 42 over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.981 |
| `viewMatrix` | 99 | program #99 | measured | view matrix of camera 3 over 25 samples from the recorded moment (68.0 s), 4x4, fit 1 |
| `modelMatrix` | 99 | program #99 | measured | model matrix of camera 3 of draw 52 over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.981 |
| `projectionMatrix` | 85 | program #85 | captured | projection matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `projectionMatrix` | 113 | program #113 | captured | projection matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `projectionMatrix` | 87 | program #87 | captured | projection matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `projectionMatrix` | 90 | program #90 | captured | projection matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `projectionMatrix` | 99 | program #99 | captured | projection matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 85 | program #85 | captured | model matrix of draw 5 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 85 | program #85 | captured | model matrix of draw 6 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 85 | program #85 | captured | model matrix of draw 7 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 85 | program #85 | captured | model matrix of draw 8 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 85 | program #85 | captured | model matrix of draw 9 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 85 | program #85 | captured | model matrix of draw 10 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 85 | program #85 | captured | model matrix of draw 11 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 85 | program #85 | captured | model matrix of draw 12 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 85 | program #85 | captured | model matrix of draw 13 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 85 | program #85 | captured | model matrix of draw 14 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 85 | program #85 | captured | model matrix of draw 15 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 85 | program #85 | captured | model matrix of draw 16 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 85 | program #85 | captured | model matrix of draw 17 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 85 | program #85 | captured | model matrix of draw 18 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 85 | program #85 | captured | model matrix of draw 19 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 85 | program #85 | captured | model matrix of draw 20 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 85 | program #85 | captured | model matrix of draw 21 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 85 | program #85 | captured | model matrix of draw 22 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 85 | program #85 | captured | model matrix of draw 23 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 85 | program #85 | captured | model matrix of draw 24 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 85 | program #85 | captured | model matrix of draw 25 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 85 | program #85 | captured | model matrix of draw 26 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 113 | program #113 | captured | model matrix of draw 27 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 113 | program #113 | captured | model matrix of draw 28 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | captured | model matrix of draw 29 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | captured | model matrix of draw 30 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | captured | model matrix of draw 31 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | captured | model matrix of draw 32 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | captured | model matrix of draw 33 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | captured | model matrix of draw 34 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | captured | model matrix of draw 35 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | captured | model matrix of draw 36 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | captured | model matrix of draw 37 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | captured | model matrix of draw 38 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | captured | model matrix of draw 39 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | captured | model matrix of draw 40 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | captured | model matrix of draw 53 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | captured | model matrix of draw 54 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | captured | model matrix of draw 55 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | captured | model matrix of draw 56 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | captured | model matrix of draw 69 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | captured | model matrix of draw 70 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | captured | model matrix of draw 71 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | captured | model matrix of draw 72 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | captured | model matrix of draw 73 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | captured | model matrix of draw 74 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 87 | program #87 | measured | model matrix of draw 2 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.998 |
| `modelMatrix` | 87 | program #87 | measured | model matrix of draw 3 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.992 |
| `modelMatrix` | 87 | program #87 | measured | model matrix of draw 4 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.997 |
| `modelMatrix` | 87 | program #87 | measured | model matrix of draw 5 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.983 |
| `modelMatrix` | 87 | program #87 | measured | model matrix of draw 6 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.987 |
| `modelMatrix` | 87 | program #87 | measured | model matrix of draw 7 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.994 |
| `modelMatrix` | 87 | program #87 | measured | model matrix of draw 8 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.99 |
| `modelMatrix` | 87 | program #87 | measured | model matrix of draw 9 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.998 |
| `modelMatrix` | 87 | program #87 | measured | model matrix of draw 10 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.983 |
| `modelMatrix` | 87 | program #87 | measured | model matrix of draw 11 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.986 |
| `modelMatrix` | 87 | program #87 | measured | model matrix of draw 12 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.994 |
| `modelMatrix` | 87 | program #87 | measured | model matrix of draw 14 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.989 |
| `modelMatrix` | 87 | program #87 | measured | model matrix of draw 15 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.988 |
| `modelMatrix` | 87 | program #87 | measured | model matrix of draw 16 in its program over 27 samples from the recorded moment (74.3 s), 4x4, fit 0.999 |
| `modelMatrix` | 87 | program #87 | measured | model matrix of draw 17 in its program over 27 samples from the recorded moment (74.3 s), 4x4, fit 0.997 |
| `modelMatrix` | 87 | program #87 | measured | model matrix of draw 20 in its program over 27 samples from the recorded moment (74.3 s), 4x4, fit 0.993 |
| `modelMatrix` | 87 | program #87 | measured | model matrix of draw 21 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.992 |
| `modelMatrix` | 90 | program #90 | measured | model matrix over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.974 |
| `modelMatrix` | 90 | program #90 | measured | model matrix of draw 1 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.965 |
| `modelMatrix` | 99 | program #99 | measured | model matrix over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.974 |
| `modelMatrix` | 99 | program #99 | measured | model matrix of draw 1 in its program over 27 samples from the recorded moment (74.3 s), 4x4, fit 0.965 |
| `viewMatrix` | 85 | program #85 | measured | view matrix of camera 2 over 25 samples from the recorded moment (68.0 s), 4x4, fit 1; the same camera as program #3, which draws it in a space one translation away: carried so both move together |
| `viewMatrix` | 113 | program #113 | measured | view matrix of camera 2 over 25 samples from the recorded moment (68.0 s), 4x4, fit 1; the same camera as program #3, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 85 | program #85 | measured | model matrix of draw 14 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.998; the same object as program #87, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 85 | program #85 | measured | model matrix of draw 19 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.992; the same object as program #87, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 85 | program #85 | measured | model matrix of draw 16 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.997; the same object as program #87, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 85 | program #85 | measured | model matrix of draw 11 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.983; the same object as program #87, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 85 | program #85 | measured | model matrix of draw 9 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.987; the same object as program #87, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 85 | program #85 | measured | model matrix of draw 4 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.994; the same object as program #87, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 85 | program #85 | measured | model matrix of draw 7 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.99; the same object as program #87, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 85 | program #85 | measured | model matrix of draw 1 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.998; the same object as program #87, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 85 | program #85 | measured | model matrix of draw 13 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.983; the same object as program #87, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 85 | program #85 | measured | model matrix of draw 20 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.986; the same object as program #87, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 85 | program #85 | measured | model matrix of draw 2 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.994; the same object as program #87, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 85 | program #85 | measured | model matrix of draw 3 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.989; the same object as program #87, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 85 | program #85 | measured | model matrix of draw 15 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.988; the same object as program #87, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 85 | program #85 | measured | model matrix of draw 21 in its program over 27 samples from the recorded moment (74.3 s), 4x4, fit 0.999; the same object as program #87, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 85 | program #85 | measured | model matrix over 27 samples from the recorded moment (74.3 s), 4x4, fit 0.997; the same object as program #87, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 85 | program #85 | measured | model matrix of draw 10 in its program over 27 samples from the recorded moment (74.3 s), 4x4, fit 0.993; the same object as program #87, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 85 | program #85 | measured | model matrix of draw 8 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.992; the same object as program #87, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 113 | program #113 | measured | model matrix of draw 1 in its program over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.974; the same object as program #90, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 113 | program #113 | measured | model matrix over 27 samples from the recorded moment (74.2 s), 4x4, fit 0.965; the same object as program #90, which draws it in a space one translation away: carried so both move together |
| `modelMatrix` | 85 | program #85 | measured | model matrix of draw 6 in its program over 27 samples from the recorded moment (74.3 s), 4x4, fit 0.993; the same object as program #87, which draws it in a space one translation away: carried so both move together |

## Per-draw time tape (4)

A uniform a site sets once per draw (one value per object: a shape's own position and rotation, its neighbours' lists) carries a different value in every draw, so one series over the program would sweep through every object's value. Each draw ordinal inside its program has its own measured series here, matched to the recorded draw whose value it comes nearest, so every object moves the way the site moved it. A draw the trace did not see there keeps the recorded value.

| channel | program | where | source | what it does |
|---|---|---|---|--- |
| `u_selfPositionRadius` | 87 | program #87 | measured | per draw: 17 draws (of 22) each with its own measured series, 4 components, over 74.3 s from the recorded moment; each draw's recorded value is the anchor |
| `u_selfRotation` | 87 | program #87 | measured | per draw: 4 draws (of 22) each with its own measured series, 4 components, over 68.0 s from the recorded moment; each draw's recorded value is the anchor |
| `u_selfPositionRadius` | 90 | program #90 | measured | per draw: 2 draws (of 2) each with its own measured series, 4 components, over 74.2 s from the recorded moment; each draw's recorded value is the anchor |
| `u_selfPositionRadius` | 99 | program #99 | measured | per draw: 2 draws (of 2) each with its own measured series, 4 components, over 74.3 s from the recorded moment; each draw's recorded value is the anchor |

## Live feedback (1)

A feedback loop runs forward on the kit's live render targets every frame, and its pointer uniforms follow the live pointer; with no pointer movement yet it keeps the recorded values (the scored picture).

| channel | program | where | source | what it does |
|---|---|---|---|--- |
| `pass 38 (pingpong)` | 14 | program #14 | measured | ping-pong between framebuffers 115 and 145, 2 uniform(s) move per frame; runs live on the live targets, its pointer uniforms follow the live pointer |

## Live inputs (2)

| channel | program | where | source | what it does |
|---|---|---|---|--- |
| `u_viewportResolution.0` | 101 | program #101 | decoded | viewport (width): value = recorded + 1 x (live − recorded) |
| `u_viewportResolution.1` | 101 | program #101 | decoded | viewport (height): value = recorded + 1 x (live − recorded) |

---

Source: `pipeline.json` of this run (frames, `ramps`, `matrixTape`, `feedback`, `clocks`, `inputs`, `tape`, `scroll`, `domBoxes`), read back after the kit was built.
