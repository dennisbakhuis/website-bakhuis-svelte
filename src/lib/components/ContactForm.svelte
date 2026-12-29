<script lang="ts">
  import { onMount } from 'svelte';
  import { fromAction } from 'svelte/attachments';
  import { superForm } from 'sveltekit-superforms';
  import { zod4Client as zodClient } from 'sveltekit-superforms/adapters';
  import type { SuperValidated } from 'sveltekit-superforms';
  import { PUBLIC_CAP_API_ENDPOINT, PUBLIC_CAP_ENABLED } from '$app/env/public';
  import {
    contactSchema,
    type ContactFormData,
    type FormFailureCode,
  } from '#lib/forms/contact-schema.js';
  import { capWidgetI18nProps } from '#lib/forms/cap-widget-i18n.js';
  import { goHref } from '#lib/go-targets.js';

  type Props = { data: SuperValidated<ContactFormData> };

  let { data }: Props = $props();

  let submitAttempted = $state(false);
  let failure = $state<FormFailureCode | undefined>();
  let sentTo = $state<string | null>(null);
  let thanks = $state<HTMLElement>();

  const FAILURES: Record<FormFailureCode, string> = {
    rate_limited: 'Too many messages in a row — please try again later, or message me on ',
    cap_failed: 'The human check expired. Tick it again and resend.',
    submission_failed: 'Sending failed. Try again in a minute, or message me on ',
  };

  // svelte-ignore state_referenced_locally
  const { form, errors, enhance, submitting, allErrors } = superForm(data, {
    validators: zodClient(contactSchema),
    onSubmit() {
      submitAttempted = true;
      failure = undefined;
    },
    // After the update has settled, move focus to the confirmation so it is read out and
    // Tab continues from there.
    onUpdated() {
      if (sentTo) thanks?.focus();
    },
    onResult({ result }) {
      if (result.type === 'success') {
        submitAttempted = false;
        sentTo = $form.name.trim().split(/\s+/)[0] || 'you';
      } else if (result.type === 'failure') {
        failure = (result.data as { code?: FormFailureCode } | undefined)?.code;
      }
    },
    // The default handler throws, which leaves the form on "Sending" for good.
    onError() {
      failure = 'submission_failed';
    },
  });

  const apiEndpoint = PUBLIC_CAP_API_ENDPOINT ?? '';
  const capEnabled = (PUBLIC_CAP_ENABLED ?? '').toLowerCase() === 'true';
  const showCapWidget = capEnabled && !!apiEndpoint;

  if (!showCapWidget && !$form.capToken) {
    $form.capToken = 'disabled';
  }

  const messageLength = $derived($form.message?.length ?? 0);

  function writeAnother() {
    sentTo = null;
    (capWidget as (HTMLElement & { reset?: () => void }) | undefined)?.reset?.();
    requestAnimationFrame(() => document.getElementById('name')?.focus());
  }

  const showErrorSummary = $derived(submitAttempted && $allErrors.length > 0);

  let capWidget: HTMLElement | undefined = $state();

  onMount(() => {
    if (!capWidget || !showCapWidget) return;
    void import('#lib/cap-widget-loader.js').then((m) => m.loadCapWidget());
    const onSolve = (e: Event) => {
      $form.capToken = (e as CustomEvent<{ token: string }>).detail.token;
    };
    const onReset = () => {
      $form.capToken = '';
    };
    capWidget.addEventListener('solve', onSolve);
    capWidget.addEventListener('reset', onReset);
    return () => {
      capWidget?.removeEventListener('solve', onSolve);
      capWidget?.removeEventListener('reset', onReset);
    };
  });
</script>

{#if sentTo}
  <div class="sent" role="status" tabindex="-1" bind:this={thanks}>
    <svg class="sent-mark" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="21" />
      <path d="M14 25 L21 32 L34 17" />
    </svg>
    <h2>Message sent</h2>
    <p>Thanks, {sentTo}. It is in my inbox now; I usually answer within a day or two.</p>
    <button type="button" class="btn btn-ghost" onclick={writeAnother}>Write another</button>
  </div>
{/if}

<form method="POST" {@attach fromAction(enhance)} class="contact-form" hidden={!!sentTo} novalidate>
  <div class="form-row">
    <div class="field">
      <label for="name">Your name</label>
      <input
        id="name"
        name="name"
        type="text"
        autocomplete="name"
        bind:value={$form.name}
        aria-invalid={!!$errors.name}
        aria-describedby={$errors.name ? 'name-error' : undefined}
        required
      />
      {#if $errors.name}<p class="form-error" id="name-error">{$errors.name[0]}</p>{/if}
    </div>
    <div class="field">
      <label for="email">E-mail <span class="hint">so I can reply</span></label>
      <input
        id="email"
        name="email"
        type="email"
        autocomplete="email"
        inputmode="email"
        bind:value={$form.email}
        aria-invalid={!!$errors.email}
        aria-describedby={$errors.email ? 'email-error' : undefined}
        required
      />
      {#if $errors.email}<p class="form-error" id="email-error">{$errors.email[0]}</p>{/if}
    </div>
  </div>

  <div class="field">
    <label for="message">Message</label>
    <textarea
      id="message"
      name="message"
      rows={7}
      maxlength={4000}
      bind:value={$form.message}
      aria-invalid={!!$errors.message}
      aria-describedby="message-count{$errors.message ? ' message-error' : ''}"
      required></textarea>
    <div class="under">
      {#if $errors.message}<p class="form-error" id="message-error">{$errors.message[0]}</p>{/if}
      <p class={['count num', { near: messageLength > 3600 }]} id="message-count">
        {messageLength} / 4000
      </p>
    </div>
  </div>

  <div class="form-group hp-field" aria-hidden="true">
    <label for="website">Website</label>
    <input
      id="website"
      name="website"
      type="text"
      tabindex="-1"
      autocomplete="off"
      bind:value={$form.website}
    />
  </div>

  {#if showErrorSummary}
    <p class="form-summary" role="alert" aria-live="polite">
      Check the highlighted fields and try again.
    </p>
  {/if}

  {#if failure}
    <p class="form-summary" role="alert">
      {FAILURES[failure]}{#if failure === 'rate_limited' || failure === 'submission_failed'}
        <a href={goHref('linkedin', 'contact-error')} data-sveltekit-reload>LinkedIn</a>.{/if}
    </p>
  {/if}

  <div class="send-row">
    {#if showCapWidget}
      <div class="cap">
        <cap-widget
          bind:this={capWidget}
          data-cap-api-endpoint={apiEndpoint}
          {...capWidgetI18nProps()}
          style="--cap-widget-height:44px;--cap-widget-padding:8px 12px;--cap-checkbox-size:18px;--cap-gap:10px;--cap-border-radius:var(--radius-sm);--cap-background:var(--color-bg);--cap-border-color:var(--color-border-control);--cap-color:var(--color-text);--cap-checkbox-border:1px solid var(--color-border-control);"
        ></cap-widget>
        <input type="hidden" name="capToken" bind:value={$form.capToken} />
        {#if $errors.capToken}<p class="form-error">{$errors.capToken[0]}</p>{/if}
      </div>
    {:else}
      <input type="hidden" name="capToken" value="disabled" />
    {/if}

    <button type="submit" class="btn btn-solid send" disabled={$submitting}>
      {$submitting ? 'Sending…' : 'Send message'}
      <svg class="send-arrow" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M2 8 H13 M9 4 L13 8 L9 12" />
      </svg>
    </button>
  </div>
</form>

<style>
  .contact-form {
    display: flex;
    flex-direction: column;
    gap: 28px;
  }
  .contact-form[hidden] {
    display: none;
  }
  .form-row {
    display: grid;
    gap: 28px;
  }
  @media (min-width: 640px) {
    .form-row {
      grid-template-columns: 1fr 1fr;
      gap: 32px;
    }
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  label {
    font-size: var(--text-label);
    font-weight: 600;
    color: var(--color-text);
  }
  .hint {
    font-weight: 400;
    color: var(--color-text-muted);
  }
  /* Fill-in lines, as on a logbook page: one ink rule under each entry. */
  input,
  textarea {
    font: inherit;
    font-size: 18px;
    color: var(--color-text);
    caret-color: var(--color-accent2);
    background: transparent;
    border: 0;
    border-bottom: var(--rule-ink) solid var(--color-border-control);
    border-radius: 0;
    padding: 0 2px;
    min-height: 44px;
    transition: border-color 0.15s ease;
  }
  textarea {
    --line: 32px;
    padding: 6px 2px 0;
    line-height: var(--line);
    min-height: calc(var(--line) * 6 + 8px);
    resize: vertical;
    background-image: linear-gradient(
      to bottom,
      transparent calc(var(--line) - 1px),
      var(--color-border) calc(var(--line) - 1px)
    );
    background-size: 100% var(--line);
    background-position: 0 6px;
    background-attachment: local;
  }
  input:hover,
  textarea:hover {
    border-bottom-color: var(--color-text);
  }
  /* Focus is "you are here": the entry line turns magenta and doubles, like the focus ring. */
  input:focus,
  textarea:focus {
    outline: none;
    border-bottom-color: var(--color-focus-ring);
    box-shadow: 0 var(--rule-ink) 0 0 var(--color-focus-ring);
  }
  input[aria-invalid='true'],
  textarea[aria-invalid='true'] {
    border-bottom-color: var(--color-error);
  }
  .under {
    display: flex;
    gap: 16px;
    justify-content: space-between;
    align-items: baseline;
    min-height: 22px;
    margin-top: 6px;
  }
  .count {
    margin: 0 0 0 auto;
    font-size: var(--text-label);
    color: var(--color-text-muted);
    white-space: nowrap;
  }
  .count.near {
    color: var(--color-accent2-ink);
  }
  .form-error {
    margin: 6px 0 0;
    font-size: var(--text-label);
    color: var(--color-error);
  }
  .under .form-error {
    margin: 0;
  }
  .form-summary {
    margin: 0;
    padding: 12px 16px;
    border: var(--rule-hair) solid var(--color-error);
    background: var(--color-danger-soft);
    border-radius: var(--radius);
    color: var(--color-text);
    font-size: var(--text-sm);
  }
  .hp-field {
    position: absolute;
    left: -9999px;
    width: 1px;
    height: 1px;
    overflow: hidden;
  }
  .send-row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
  }
  .send {
    margin-left: auto;
  }
  .send-arrow {
    width: 16px;
    height: 16px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.75;
    transition: translate 0.2s cubic-bezier(0.2, 0.7, 0.2, 1);
  }
  .send:hover:not(:disabled) .send-arrow {
    translate: 3px 0;
  }
  button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
  @media (max-width: 480px) {
    .send-row {
      flex-direction: column;
      align-items: stretch;
    }
    .send {
      margin-left: 0;
    }
  }

  .sent {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
    padding: 24px 0 8px;
    outline: none;
  }
  .sent h2 {
    margin: 0;
    font-size: var(--text-h2);
  }
  .sent p {
    margin: 0 0 12px;
    max-width: 44ch;
    color: var(--color-text-muted);
    text-wrap: pretty;
  }
  .sent-mark {
    width: 48px;
    height: 48px;
    fill: none;
    stroke: var(--color-accent);
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .sent-mark path {
    stroke-dasharray: 32;
    stroke-dashoffset: 32;
    animation: tick 0.5s 0.15s cubic-bezier(0.2, 0.7, 0.2, 1) forwards;
  }
  @keyframes tick {
    to {
      stroke-dashoffset: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .sent-mark path {
      animation: none;
      stroke-dashoffset: 0;
    }
    .send-arrow {
      transition: none;
    }
  }
</style>
