<script lang="ts">
  import { DiveNav, DivelogProvider } from '@divelog/kit';
  import { divelogConfig, urls } from '#lib/divelog-config.js';

  let { children } = $props();
</script>

<DivelogProvider config={divelogConfig} skipLink={false}>
  {#snippet logIntro()}
    <figure class="logbook">
      <a href={urls.dive(11)}>
        <img
          src="/logbook/first-night-dive-w800.webp"
          srcset="/logbook/first-night-dive-w800.webp 800w, /logbook/first-night-dive-w1502.webp 1502w"
          sizes="(max-width: 1023px) 90vw, 380px"
          width="800"
          height="496"
          alt="Handwritten Dutch remarks on a paper logbook page about my first night dive, with a Lagona Divers stamp of a crocodile in dive gear."
        />
      </a>
      <figcaption>
        My first night dive, 4 August 2005 in Dahab. When we got in it was covered in jellyfish.
      </figcaption>
    </figure>
  {/snippet}
  <DiveNav />
  {@render children()}
</DivelogProvider>

<style>
  .logbook {
    margin: 0;
    max-width: 420px;
  }
  .logbook img {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 14 / 5;
    object-fit: cover;
    object-position: top;
  }
  .logbook figcaption {
    margin-top: 10px;
    font-size: var(--text-label);
    color: var(--color-text-muted);
  }
  @media (min-width: 1024px) {
    .logbook img {
      aspect-ratio: 20 / 9;
    }
  }
</style>
