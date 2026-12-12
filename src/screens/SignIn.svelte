<script lang="ts">
  import Anvil from '../components/Anvil.svelte';
  import { signInWithGoogle } from '../lib/data/auth';

  let { refused }: { refused: boolean } = $props();

  let busy = $state(false);
  let message = $state('');

  // Only in local test mode; the production build drops this branch.
  const signInLocal =
    import.meta.env.MODE === 'emulator'
      ? async () => {
          const { signInAsLocalOwner } = await import('../lib/data/localOwner');
          await signInAsLocalOwner();
        }
      : null;

  async function signIn() {
    busy = true;
    message = '';
    message = await signInWithGoogle();
    busy = false;
  }
</script>

<main>
  <Anvil width={200} live={localStorage.getItem('forge.embers') !== 'off'} />
  <h1>Forge</h1>
  <p class="muted">Protein, training and progress, for one lifter.</p>

  {#if refused}
    <p role="alert" class="card">This app is private. That Google account has no access.</p>
  {/if}

  <button type="button" class="primary" disabled={busy} onclick={signIn}>
    {busy ? 'Waiting for Google' : 'Sign in with Google'}
  </button>

  {#if signInLocal}
    <button type="button" onclick={signInLocal}>Sign in as the owner (local test)</button>
  {/if}

  {#if message}
    <p role="alert">{message}</p>
  {/if}
</main>

<style>
  main {
    display: grid;
    align-content: center;
    justify-items: start;
    gap: 16px;
    min-height: 100dvh;
    max-width: 420px;
    margin: 0 auto;
    padding: 24px;
  }

  h1 {
    font-size: clamp(4rem, 26vw, 6rem);
  }

  button {
    justify-self: stretch;
  }

  button.primary {
    margin-top: 24px;
  }
</style>
