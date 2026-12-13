<script lang="ts">
  import type { Snippet } from 'svelte';
  import './reference-article.css';

  const {
    title,
    category,
    actions,
    children,
  }: {
    title: string;
    category?: string | undefined;
    actions?: Snippet;
    children: Snippet;
  } = $props();
  const headingId = $props.id();
</script>

<article class="reference-article" aria-labelledby={headingId}>
  <header class="reference-article-header">
    <div>
      <p class="type-metadata">{category ?? 'Mathematical reference'}</p>
      <h1 class="type-reading-title" id={headingId}>{title}</h1>
    </div>
    {@render actions?.()}
  </header>
  {@render children()}
</article>
