<script lang="ts">
  const handler = () => {}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div id="click" onclick={handler}><span id="child">Click</span></div>
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div id="mouse-down" onmousedown={handler}>Press</div>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions, a11y_no_noninteractive_tabindex -->
<div id="tabindex" tabindex="0" onclick={handler}>Click</div>
<!-- svelte-ignore a11y_click_events_have_key_events -->
<div id="role" role="button" tabindex="0" onclick={handler}>Click</div>
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div id="keyboard" onclick={handler} onkeydown={handler}>Click</div>
<button id="button" onclick={handler}>Click</button>
