module Knobs
  HTML = <<~HTML.freeze
    <details class="calm" open>
    <summary>motion</summary>
    <div class="panel">
    <label>letters <input type="range" min="0.7" max="2.5" step="0.1" value="1"></label>
    <div role="group" aria-label="motion"></div>
    </div>
    </details>
  HTML
end
