<template>
  <dialog ref="viewer" class="entry-viewer" :class="{ 'is-mono': mono }" aria-labelledby="viewer-title" @click="closeOnBackdrop" @close="$emit('close')">
    <div class="viewer-panel">
      <header class="viewer-header">
        <div class="viewer-nav" role="group" aria-label="Browse entries">
          <button class="icon-button" type="button" aria-label="Previous entry" title="Previous entry (←)" :disabled="previousId === null" @click="$emit('navigate', previousId)">
            <i class="bi bi-chevron-left" aria-hidden="true"></i>
          </button>
          <span v-if="position" class="viewer-position">{{ position }}</span>
          <button class="icon-button" type="button" aria-label="Next entry" title="Next entry (→)" :disabled="nextId === null" @click="$emit('navigate', nextId)">
            <i class="bi bi-chevron-right" aria-hidden="true"></i>
          </button>
        </div>
        <h2 id="viewer-title" class="viewer-title">Entry #{{ id }}</h2>
        <time v-if="formattedDate" class="entry-time" :datetime="createdAt">{{ formattedDate }}</time>
        <button v-if="!missing" class="mono-toggle" type="button" :aria-pressed="mono" :title="mono ? 'Monospace on: click for normal text' : 'Show as monospace (CLI output)'" @click="$emit('toggleMono', id, !mono)">
          <i class="bi bi-terminal" aria-hidden="true"></i> Mono
        </button>
        <span class="viewer-spacer"></span>
        <span v-if="linkCopied" class="meta-flash" aria-hidden="true">link copied</span>
        <button class="icon-button" type="button" aria-label="Copy link to this entry" :title="linkCopied ? 'Link copied' : 'Copy link to this entry'" @click="copyLink">
          <i :class="linkCopied ? 'bi bi-check-lg' : 'bi bi-link-45deg'" aria-hidden="true"></i>
        </button>
        <a v-if="!missing" class="icon-button" :href="`api/messages/${id}.txt`" :download="`clippy-${id}.txt`" aria-label="Download as text file" title="Download as .txt">
          <i class="bi bi-download" aria-hidden="true"></i>
        </a>
        <button v-if="seen" class="icon-button copy-button" type="button" aria-label="Copy entry" :title="copied ? 'Copied' : 'Copy entry'" @click="copyToClipboard">
          <i :class="copied ? 'bi bi-check-lg' : 'bi bi-copy'" aria-hidden="true"></i>
        </button>
        <button class="icon-button viewer-close" type="button" aria-label="Close full view" title="Close (Esc)" @click="close">
          <i class="bi bi-x-lg" aria-hidden="true"></i>
        </button>
      </header>
      <p v-if="missing" class="viewer-notice" role="status">
        <i class="bi bi-exclamation-triangle" aria-hidden="true"></i>
        {{ seen ? `Entry #${id} has been deleted. This is the last version shown here.` : `Entry #${id} does not exist: it was deleted or has expired.` }}
      </p>
      <div ref="content" class="entry-content viewer-content" role="region" aria-label="Entry content" tabindex="0" autofocus v-html="displayHtml"></div>
      <ul v-if="files.length && !missing" class="entry-files viewer-files" aria-label="Attached files">
        <li v-for="file in files" :key="file.id" class="file-chip">
          <img v-if="isInlineImage(file.type)" class="file-thumb" :src="file.url" alt="" loading="lazy">
          <i v-else :class="['bi', 'file-icon', fileIcon(file.type, file.name)]" aria-hidden="true"></i>
          <a class="file-name" :href="`${file.url}?download`" download :title="`Download ${file.name}`">{{ file.name }}</a>
          <span class="file-size">{{ formatBytes(file.size) }}</span>
        </li>
      </ul>
      <span class="visually-hidden" role="status" aria-live="polite">{{ copied ? 'Entry copied to clipboard' : linkCopied ? 'Link copied' : '' }}</span>
    </div>
  </dialog>
</template>

<script>
import ChatMessage from './ChatMessage.vue';

// Full view of one entry. It extends ChatMessage, so sanitising, link icons and copying are the very same code
// as in the list; only the layout differs. App.vue keeps the open entry in the page address (…/#42).
export default {
  name: 'EntryViewer',
  extends: ChatMessage,
  props: {
    missing: { type: Boolean, default: false }, // deleted or expired: no longer on the server
    seen: { type: Boolean, default: true }, // false when a link points to an entry this page never had
    position: { type: String, default: '' },
    previousId: { type: Number, default: null },
    nextId: { type: Number, default: null },
  },
  emits: ['close', 'navigate'],
  data() { return { linkCopied: false }; },
  watch: {
    id() {
      if (this.$refs.content) this.$refs.content.scrollTop = 0;
      this.copied = false;
      this.linkCopied = false;
    },
  },
  mounted() {
    this.$refs.viewer.showModal();
    // On the window: a browse button that just became disabled (first or last entry) loses the focus.
    window.addEventListener('keydown', this.onKeydown);
  },
  beforeUnmount() {
    window.removeEventListener('keydown', this.onKeydown);
  },
  methods: {
    // Render the off-screen copy inside the modal dialog: the page behind it is inert.
    copyHost() {
      return this.$refs.viewer || document.body;
    },
    close() {
      this.$refs.viewer.close();
    },
    closeOnBackdrop(event) {
      if (event.target === this.$refs.viewer) this.close();
    },
    // ← / → browse entries, unless the keys are needed to scroll a wide entry sideways.
    onKeydown(event) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const content = this.$refs.content;
      if (event.target === content && content.scrollWidth > content.clientWidth) return;
      const target = event.key === 'ArrowLeft' ? this.previousId : this.nextId;
      if (target === null) return;
      event.preventDefault();
      this.$emit('navigate', target);
    },
    async copyLink() {
      const url = new URL(window.location.href);
      url.hash = String(this.id);
      try {
        if (navigator.clipboard?.writeText && window.isSecureContext) {
          await navigator.clipboard.writeText(url.href);
        } else {
          const area = document.createElement('textarea');
          area.value = url.href;
          area.setAttribute('readonly', '');
          area.style.position = 'fixed';
          area.style.opacity = '0';
          this.$refs.viewer.appendChild(area);
          area.select();
          const done = document.execCommand('copy');
          area.remove();
          if (!done) throw new Error('the browser did not copy the link');
        }
        this.linkCopied = true;
        window.setTimeout(() => { this.linkCopied = false; }, 1600);
      } catch (error) { console.error('Unable to copy link:', error); }
    },
  },
};
</script>

<style>
/* Full view: the entry fills the browser window, with its own scroll. */
.entry-viewer { width: calc(100vw - 32px); max-width: none; height: calc(100dvh - 32px); max-height: none; padding: 0; overflow: hidden; border: 1px solid var(--border); border-radius: 18px; color: var(--text); background: var(--surface); text-align: left; overflow-wrap: anywhere; box-shadow: 0 30px 80px rgba(18,51,46,.35); }
.entry-viewer::backdrop { background: rgba(18,51,46,.45); backdrop-filter: blur(2px); }
.viewer-panel { display: flex; flex-direction: column; height: 100%; }
.viewer-header { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; padding: 10px 12px; border-bottom: 1px solid var(--border); background: linear-gradient(90deg, var(--surface), var(--surface-soft)); }
.viewer-nav { display: flex; align-items: center; gap: 6px; }
.viewer-nav .icon-button:disabled { opacity: .4; cursor: default; transform: none; color: var(--muted); background: var(--surface-soft); }
.viewer-position { min-width: 4.5em; color: var(--muted); font-size: 12px; font-weight: 700; text-align: center; font-variant-numeric: tabular-nums; }
.viewer-title { margin: 0 0 0 6px; color: var(--h1-color); font-size: 16px; font-weight: 740; letter-spacing: -.2px; }
.viewer-spacer { flex: 1; }
.entry-viewer a.icon-button { text-decoration: none; }
.viewer-notice { display: flex; align-items: center; gap: 8px; margin: 0; padding: 9px 20px; border-bottom: 1px solid var(--border); color: var(--danger); background: var(--surface-soft); font-size: 13px; font-weight: 600; }
.viewer-content { flex: 1; min-height: 0; overflow: auto; padding: 18px 22px; font-size: 15px; }
.viewer-content:focus-visible { outline: 2px solid var(--primary); outline-offset: -4px; }
.viewer-files { margin: 0; padding: 12px 22px 14px; border-top: 1px solid var(--border); }
@media (max-width: 760px) {
  .entry-viewer { width: 100vw; height: 100dvh; border-radius: 0; }
  .viewer-position { min-width: 0; }
}
</style>
