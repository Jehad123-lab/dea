;; motion.wat — the frame-by-frame motion and similarity kernel of DEA's playback check.
;;
;; Two RGBA8 frames of the same size go in, numbers come out: how alike they are (SSIM), how much of the picture moved
;; (% of pixels that changed), and how much movement a step carries (mean luma delta). The work is a few loop nests over
;; hundreds of thousands of pixels per frame pair, which is what WebAssembly is for; the aggregation over a whole playback
;; sequence (per-frame similarity over time, motion ratio, temporal drift) is in extract/motion.ts, where it can be read.
;;
;; Built with `node scripts/build-motion-wasm.mjs` (wabt, dev-only) into motion.wasm beside this file; Node loads the
;; binary directly, so nothing here needs a toolchain at run time. Free tools only: wabt is Apache-2.0, no service.

(module
  ;; 2 pages (128 KiB) to start and room to grow; `alloc` hands out from the top so a caller can place two frames and go
  (memory (export "memory") 2 1024)
  (global $bump (mut i32) (i32.const 8))

  ;; SSIM's stability constants for 0..255 samples (C1 = (0.01·255)², C2 = (0.03·255)²), as in the TypeScript scorer
  (global $C1 f64 (f64.const 6.5025))
  (global $C2 f64 (f64.const 58.5225))

  (func (export "reset")
    (global.set $bump (i32.const 8)))

  ;; alloc(n): the next free 4-byte aligned address, `n` bytes on
  (func (export "alloc") (param $n i32) (result i32)
    (local $p i32)
    (local.set $p (global.get $bump))
    (global.set $bump
      (i32.add (global.get $bump)
        (i32.and (i32.add (local.get $n) (i32.const 7)) (i32.const -4))))
    (local.get $p))

  ;; luminance of the pixel at `p`, Rec.709, 0..255
  (func $lum (param $p i32) (result f64)
    (f64.add
      (f64.add
        (f64.mul (f64.convert_i32_u (i32.load8_u (local.get $p))) (f64.const 0.2126))
        (f64.mul (f64.convert_i32_u (i32.load8_u (i32.add (local.get $p) (i32.const 1)))) (f64.const 0.7152)))
      (f64.mul (f64.convert_i32_u (i32.load8_u (i32.add (local.get $p) (i32.const 2)))) (f64.const 0.0722))))

  ;; mean luma of a w×h RGBA8 frame, 0..255 (a flat or blank frame reads low or high at once)
  (func (export "mean_luma") (param $w i32) (param $h i32) (param $a i32) (result f32)
    (local $n i32) (local $i i32) (local $s f64) (local $p i32)
    (local.set $n (i32.mul (local.get $w) (local.get $h)))
    (if (i32.le_s (local.get $n) (i32.const 0)) (then (return (f32.const 0))))
    (local.set $p (local.get $a))
    (block $done (loop $px
      (br_if $done (i32.ge_u (local.get $i) (local.get $n)))
      (local.set $s (f64.add (local.get $s) (call $lum (local.get $p))))
      (local.set $p (i32.add (local.get $p) (i32.const 4)))
      (local.set $i (i32.add (local.get $i) (i32.const 1)))
      (br $px)))
    (f32.demote_f64 (f64.div (local.get $s) (f64.convert_i32_u (local.get $n)))))

  ;; changed(w, h, a, b, tol): how many pixels differ in any channel by more than `tol` (0..255)
  (func (export "changed") (param $w i32) (param $h i32) (param $a i32) (param $b i32) (param $tol i32) (result i32)
    (local $n i32) (local $i i32) (local $k i32) (local $cnt i32) (local $pa i32) (local $pb i32) (local $d i32) (local $e i32)
    (local.set $n (i32.mul (local.get $w) (local.get $h)))
    (if (i32.le_s (local.get $n) (i32.const 0)) (then (return (i32.const 0))))
    (local.set $pa (local.get $a))
    (local.set $pb (local.get $b))
    (block $done (loop $px
      (br_if $done (i32.ge_u (local.get $i) (local.get $n)))
      ;; the largest channel difference of this pixel
      (local.set $d (i32.const 0))
      (local.set $k (i32.const 0))
      (block $chn (loop $c
        (br_if $chn (i32.ge_u (local.get $k) (i32.const 3)))
        (local.set $e
          (i32.sub
            (i32.load8_u (i32.add (local.get $pa) (local.get $k)))
            (i32.load8_u (i32.add (local.get $pb) (local.get $k)))))
        (if (i32.lt_s (local.get $e) (i32.const 0)) (then (local.set $e (i32.sub (i32.const 0) (local.get $e)))))
        (if (i32.gt_s (local.get $e) (local.get $d)) (then (local.set $d (local.get $e))))
        (local.set $k (i32.add (local.get $k) (i32.const 1)))
        (br $c)))
      (if (i32.gt_s (local.get $d) (local.get $tol))
        (then (local.set $cnt (i32.add (local.get $cnt) (i32.const 1)))))
      (local.set $pa (i32.add (local.get $pa) (i32.const 4)))
      (local.set $pb (i32.add (local.get $pb) (i32.const 4)))
      (local.set $i (i32.add (local.get $i) (i32.const 1)))
      (br $px)))
    (local.get $cnt))

  ;; motion(w, h, a, b): mean absolute luma difference between two frames, 0..255 — how much the picture moved
  (func (export "motion") (param $w i32) (param $h i32) (param $a i32) (param $b i32) (result f32)
    (local $n i32) (local $i i32) (local $s f64) (local $pa i32) (local $pb i32) (local $d f64)
    (local.set $n (i32.mul (local.get $w) (local.get $h)))
    (if (i32.le_s (local.get $n) (i32.const 0)) (then (return (f32.const 0))))
    (local.set $pa (local.get $a))
    (local.set $pb (local.get $b))
    (block $done (loop $px
      (br_if $done (i32.ge_u (local.get $i) (local.get $n)))
      (local.set $d (f64.sub (call $lum (local.get $pa)) (call $lum (local.get $pb))))
      (local.set $s (f64.add (local.get $s) (f64.abs (local.get $d))))
      (local.set $pa (i32.add (local.get $pa) (i32.const 4)))
      (local.set $pb (i32.add (local.get $pb) (i32.const 4)))
      (local.set $i (i32.add (local.get $i) (i32.const 1)))
      (br $px)))
    (f32.demote_f64 (f64.div (local.get $s) (f64.convert_i32_u (local.get $n)))))

  ;; ssim(w, h, a, b, win, stride): mean structural similarity over square windows that fit the frame, 0..1.
  ;; One pass per window over its pixels gives Σa, Σb, Σa², Σb² and Σab; the means and variances come from those.
  (func (export "ssim") (param $w i32) (param $h i32) (param $a i32) (param $b i32) (param $win i32) (param $stride i32) (result f32)
    (local $y i32) (local $x i32) (local $i i32) (local $j i32) (local $pa i32) (local $pb i32)
    (local $n f64) (local $sa f64) (local $sb f64) (local $saa f64) (local $sbb f64) (local $sab f64)
    (local $la f64) (local $lb f64) (local $ma f64) (local $mb f64) (local $va f64) (local $vb f64) (local $cv f64)
    (local $sum f64) (local $count i32)
    (if (i32.lt_u (local.get $w) (local.get $win)) (then (return (f32.const 0))))
    (if (i32.lt_u (local.get $h) (local.get $win)) (then (return (f32.const 0))))
    (local.set $y (i32.const 0))
    (block $doneY (loop $ly
      (br_if $doneY (i32.gt_u (i32.add (local.get $y) (local.get $win)) (local.get $h)))
      (local.set $x (i32.const 0))
      (block $doneX (loop $lx
        (br_if $doneX (i32.gt_u (i32.add (local.get $x) (local.get $win)) (local.get $w)))
        (local.set $sa (f64.const 0)) (local.set $sb (f64.const 0))
        (local.set $saa (f64.const 0)) (local.set $sbb (f64.const 0)) (local.set $sab (f64.const 0))
        (local.set $i (i32.const 0))
        (block $doneI (loop $li
          (br_if $doneI (i32.ge_u (local.get $i) (local.get $win)))
          (local.set $pa (i32.add (local.get $a) (i32.mul (i32.const 4) (i32.add (i32.mul (i32.add (local.get $y) (local.get $i)) (local.get $w)) (local.get $x)))))
          (local.set $pb (i32.add (local.get $b) (i32.mul (i32.const 4) (i32.add (i32.mul (i32.add (local.get $y) (local.get $i)) (local.get $w)) (local.get $x)))))
          (local.set $j (i32.const 0))
          (block $doneJ (loop $lj
            (br_if $doneJ (i32.ge_u (local.get $j) (local.get $win)))
            (local.set $la (call $lum (local.get $pa)))
            (local.set $lb (call $lum (local.get $pb)))
            (local.set $sa (f64.add (local.get $sa) (local.get $la)))
            (local.set $sb (f64.add (local.get $sb) (local.get $lb)))
            (local.set $saa (f64.add (local.get $saa) (f64.mul (local.get $la) (local.get $la))))
            (local.set $sbb (f64.add (local.get $sbb) (f64.mul (local.get $lb) (local.get $lb))))
            (local.set $sab (f64.add (local.get $sab) (f64.mul (local.get $la) (local.get $lb))))
            (local.set $pa (i32.add (local.get $pa) (i32.const 4)))
            (local.set $pb (i32.add (local.get $pb) (i32.const 4)))
            (local.set $j (i32.add (local.get $j) (i32.const 1)))
            (br $lj)))
          (local.set $i (i32.add (local.get $i) (i32.const 1)))
          (br $li)))
        (local.set $n (f64.convert_i32_u (i32.mul (local.get $win) (local.get $win))))
        (local.set $ma (f64.div (local.get $sa) (local.get $n)))
        (local.set $mb (f64.div (local.get $sb) (local.get $n)))
        (local.set $va (f64.sub (f64.div (local.get $saa) (local.get $n)) (f64.mul (local.get $ma) (local.get $ma))))
        (local.set $vb (f64.sub (f64.div (local.get $sbb) (local.get $n)) (f64.mul (local.get $mb) (local.get $mb))))
        (local.set $cv (f64.sub (f64.div (local.get $sab) (local.get $n)) (f64.mul (local.get $ma) (local.get $mb))))
        (local.set $sum
          (f64.add (local.get $sum)
            (f64.div
              (f64.mul
                (f64.add (f64.mul (f64.const 2) (f64.mul (local.get $ma) (local.get $mb))) (global.get $C1))
                (f64.add (f64.mul (f64.const 2) (local.get $cv)) (global.get $C2)))
              (f64.mul
                (f64.add (f64.add (f64.mul (local.get $ma) (local.get $ma)) (f64.mul (local.get $mb) (local.get $mb))) (global.get $C1))
                (f64.add (f64.add (local.get $va) (local.get $vb)) (global.get $C2))))))
        (local.set $count (i32.add (local.get $count) (i32.const 1)))
        (local.set $x (i32.add (local.get $x) (local.get $stride)))
        (br $lx)))
      (local.set $y (i32.add (local.get $y) (local.get $stride)))
      (br $ly)))
    (if (i32.eqz (local.get $count)) (then (return (f32.const 0))))
    (f32.demote_f64 (f64.max (f64.const 0) (f64.div (local.get $sum) (f64.convert_i32_u (local.get $count))))))
)
