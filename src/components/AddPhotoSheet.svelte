<script lang="ts">
  import { untrack } from 'svelte';
  import { askToKeepStorage, POSES, preparePhoto, savePhoto, type Pose } from '../lib/device/photos';
  import Sheet from './Sheet.svelte';

  let {
    file,
    today,
    onsaved,
    onclose,
  }: { file: File; today: string; onsaved: () => void; onclose: () => void } = $props();

  const id = $props.id();
  type Prepared = Awaited<ReturnType<typeof preparePhoto>>;
  let prepared = $state.raw<Prepared | null>(null);
  let preview = $state('');
  let problem = $state('');
  let saving = $state(false);
  let pose = $state<Pose>('front');
  let date = $state(untrack(() => today));
  const dateOk = $derived(/^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today);

  $effect(() => {
    let url = '';
    preparePhoto(untrack(() => file))
      .then((result) => {
        prepared = result;
        url = URL.createObjectURL(result.image);
        preview = url;
      })
      .catch((error: Error) => {
        problem =
          error.message === 'not-image' ? "That file isn't a photo. Pick a photo instead."
          : error.message === 'too-big' ? 'That file is over 40 MB. Pick a smaller photo.'
          : "Forge couldn't read this photo. Try another one.";
      });
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  });

  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (!prepared || !dateOk) return;
    saving = true;
    try {
      await savePhoto({ id: crypto.randomUUID(), date, pose, createdAt: Date.now(), ...prepared });
      await askToKeepStorage();
      onsaved();
    } catch {
      problem = 'This phone has no room left to store the photo. Free up some space and try again.';
      saving = false;
    }
  }
</script>

<Sheet title="Add a photo" {onclose}>
  {#if problem}
    <p class="error" role="alert">{problem}</p>
  {:else if !prepared}
    <p role="status">Shrinking the photo and removing its location data.</p>
  {:else}
    <form class="stack" novalidate onsubmit={save}>
      <img class="preview" src={preview} width={prepared.width} height={prepared.height} alt="Preview of the shrunk copy" />
      <p class="muted">
        Saved at {prepared.width} × {prepared.height}, with no location or camera details. It stays on this phone only.
      </p>

      <fieldset>
        <legend>Pose</legend>
        <div class="choices">
          {#each POSES as option (option.key)}
            <label class="choice"><input type="radio" name="{id}-pose" value={option.key} bind:group={pose} /> {option.label}</label>
          {/each}
        </div>
      </fieldset>

      <div class="field">
        <label for="{id}-date">Date taken</label>
        <input id="{id}-date" type="date" max={today} aria-invalid={!dateOk} bind:value={date} />
        {#if !dateOk}<p class="error">Pick a date that is not in the future.</p>{/if}
      </div>

      <button type="submit" class="primary" disabled={saving || !dateOk}>{saving ? 'Saving' : 'Save photo'}</button>
    </form>
  {/if}
</Sheet>

<style>
  .preview {
    display: block;
    width: 100%;
    height: auto;
    max-height: 50dvh;
    object-fit: contain;
    border-radius: var(--radius);
    background: var(--bg);
  }
</style>
