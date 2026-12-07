<script lang="ts">
  const description =
    'Natural numbers are inside integers, which are inside rationals. Rational and irrational numbers are disjoint subsets of the reals. The reals are inside the complex numbers.';
</script>

<figure class="number-systems" aria-label={description}>
  <div class="number-system complex">
    <strong>ℂ Complex numbers</strong>
    <div class="number-system real">
      <strong>ℝ Real numbers</strong>
      <div class="real-subsets">
        <div class="number-system rational">
          <strong>ℚ Rational numbers</strong>
          <div class="number-system integers">
            <strong>ℤ Integers</strong>
            <div class="number-system natural"><strong>ℕ Natural numbers</strong></div>
          </div>
        </div>
        <div class="irrational">
          <strong>Irrational numbers</strong>
          <span>√2</span>
          <span>π</span>
          <span>e</span>
        </div>
      </div>
    </div>
  </div>
</figure>
