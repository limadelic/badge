module Knobs
  HTML = <<~HTML.freeze
    <details class="calm" open>
    <summary>Motion</summary>
    <div class="panel">
    <label>letters <input type="range" min="0.7" max="2.5" step="0.1" value="1"></label>
    <div role="group" aria-label="motion">
    <button type="button" data-move="off" aria-pressed="false">off</button>
    <button type="button" data-move="calm" aria-pressed="false">calm</button>
    <button type="button" data-move="full" aria-pressed="false">full</button>
    </div>
    </div>
    </details>
  HTML
end
