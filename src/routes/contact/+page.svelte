<script lang="ts">
  import ContactForm from '$lib/components/ContactForm.svelte';
  import { goHref } from '$lib/go-targets';

  let { data } = $props();
</script>

<section class="page container">
  <div class="intro">
    <h1>Say hello</h1>
    <p class="lede">
      Projects, talks, a question about something I wrote, or a dive trip that needs one more diver
      — all welcome. I usually answer within a day or two.
    </p>
    <ul class="methods">
      <li><a href={goHref('linkedin', 'contact')} data-sveltekit-reload>LinkedIn</a></li>
      <li><a href={goHref('github', 'contact')} data-sveltekit-reload>GitHub</a></li>
    </ul>
  </div>
  <div class="card form-card">
    <ContactForm data={data.form} />
  </div>
</section>

<style>
  .page {
    padding-top: 64px;
    padding-bottom: var(--space-section);
    display: grid;
    gap: 48px;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    align-items: start;
  }
  h1 {
    font-size: var(--text-h1);
    text-wrap: balance;
  }
  .lede {
    color: var(--color-text-muted);
    font-size: var(--text-lede);
    max-width: 44ch;
    text-wrap: pretty;
  }
  .methods {
    list-style: none;
    padding: 0;
    margin: 24px 0 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .methods a {
    display: inline-block;
    padding: 6px 0;
  }
  .form-card {
    padding: 28px;
  }
  @media (max-width: 800px) {
    .page {
      grid-template-columns: 1fr;
      gap: 28px;
    }
  }
</style>
