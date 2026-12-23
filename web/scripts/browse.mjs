import { esc } from '../src/html.js';

// The result links are static HTML. Only show the filters once they're usable.
export function browseTools(label, filter, choices) {
  return `<div class="browse-tools" role="search" aria-label="${esc(label)}" hidden>
  <label class="browse-input">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5" stroke-linecap="round"/></svg>
    <input type="search" id="productSearch" aria-label="${esc(label)}" placeholder="Search by brand or model" maxlength="100" autocomplete="off" spellcheck="false">
  </label>
  <select id="productFilter" name="${filter}" aria-label="${filter === 'category' ? 'Product category' : 'Fit result'}">
    ${choices.map(([value, name]) => `<option value="${esc(value)}">${esc(value === 'pad' ? 'Pads & mats' : name)}</option>`).join('\n    ')}
  </select>
  ${filter === 'category' ? `<select id="productSort" name="sort" aria-label="Sort within categories">
    <option value="">Sort by</option>
    <option value="width">Narrowest first</option>
    <option value="depth">Shallowest first</option>
    <option value="name">Name A–Z</option>
  </select>` : ''}
  <div class="browse-info">
    <span id="resultCount" role="status"></span>
    <button type="button" id="clearSearch" hidden>Clear filters</button>
  </div>
</div>
<div class="browse-empty" id="emptyResults" hidden>
  <strong>No matches</strong>
  <p>Try a different brand, model or filter. <a href="/builder#request">Request a missing product</a>.</p>
</div>`;
}
